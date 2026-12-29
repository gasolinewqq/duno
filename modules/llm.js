// Independent OpenAI-compatible API engine (with Option-C Layered Jailbreak Wrapper, ACU bypass, 180s timeout, think-stripper, & ST fallback)

import { loadConfig, DEFAULT_JB_HEAD, DEFAULT_JB_TAIL } from './storage.js';
import { getTH, getSTContext } from './mvu.js';

const ACU_FETCH_MARK = Symbol.for('acu.internal-generation-fetch');
const API_TIMEOUT_MS = 180000;

let _activeAbort = null;

export function abortActiveRequest() {
  if (_activeAbort) {
    try { _activeAbort.abort(); } catch {}
    _activeAbort = null;
    return true;
  }
  return false;
}

function normalizeBaseUrl(url) {
  let u = String(url || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (u.endsWith('/chat/completions')) u = u.slice(0, -'/chat/completions'.length);
  if (!/\/v\d+$/i.test(u) && !u.includes('/v1')) u = u + '/v1';
  return u;
}

function getUserName() {
  try {
    const ctx = getSTContext();
    if (ctx && ctx.name1) return String(ctx.name1);
  } catch {}
  return '主角';
}

function substUser(tpl, userName) {
  return String(tpl || '').replace(/\{\{user\}\}/gi, userName || '主角');
}

export function normalizeMessages(arg1, arg2) {
  if (Array.isArray(arg1)) return arg1.map(m => ({ role: m.role || 'user', content: String(m.content || '') }));
  const sys = String(arg1 || '');
  const usr = typeof arg2 === 'string' ? arg2 : '';
  const out = [];
  if (sys) out.push({ role: 'system', content: sys });
  if (usr) out.push({ role: 'user', content: usr });
  return out;
}

// Option-C Layered Wrapper (inspired by story-oracle): wraps [HEAD] + ...taskMessages... + [TAIL] without overwriting task System Prompt or injecting <think> prefill
export function applyJailbreakWrapper(messages, cfgOverride = null) {
  const cfg = cfgOverride || loadConfig();
  const mode = cfg.jbMode || 'builtin';
  if (mode === 'off') return messages;
  const userName = getUserName();
  const head = mode === 'custom' ? (cfg.jbHead || DEFAULT_JB_HEAD) : DEFAULT_JB_HEAD;
  const tail = mode === 'custom' ? (cfg.jbTail || DEFAULT_JB_TAIL) : DEFAULT_JB_TAIL;
  const out = [];
  if (head.trim()) out.push({ role: 'system', content: substUser(head, userName) });
  out.push(...messages);
  if (tail.trim()) out.push({ role: 'system', content: substUser(tail, userName) });
  return out;
}

export function looksLikeRefusal(text) {
  const s = String(text || '').trim();
  if (!s || s.length > 600) return false;
  if (s.includes('{') && s.includes('}')) return false;
  return /^(?:i['’]?m sorry|sorry,|i cannot|i can't|i am unable|as an ai|抱歉|很抱歉|对不起.*无法|我不能|我无法|违反.*(?:政策|规范|准则)|安全准则|涉及色情|无法提供此类内容)/i.test(s);
}

export async function fetchModelList(apiUrl, apiKey) {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) throw new Error('请先填写 API 地址');
  const res = await fetch(base + '/models', {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      ...(apiKey ? { 'Authorization': 'Bearer ' + apiKey.trim() } : {})
    },
    [ACU_FETCH_MARK]: true
  });
  if (!res.ok) throw new Error(`拉取模型失败 (HTTP ${res.status})`);
  const data = await res.json();
  const list = Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []);
  return list.map(x => x.id || x.name || String(x)).filter(Boolean).sort();
}

export async function callDarknetLLM(systemOrMessages, userOrOpts = {}, maybeOpts = {}) {
  const cfg = loadConfig();
  let rawMessages;
  let opts;
  if (Array.isArray(systemOrMessages)) {
    rawMessages = normalizeMessages(systemOrMessages);
    opts = (userOrOpts && typeof userOrOpts === 'object') ? userOrOpts : {};
  } else {
    rawMessages = normalizeMessages(systemOrMessages, typeof userOrOpts === 'string' ? userOrOpts : '');
    opts = (typeof userOrOpts === 'object' && userOrOpts !== null) ? userOrOpts : (maybeOpts || {});
  }

  const messages = applyJailbreakWrapper(rawMessages, cfg);
  const useCustom = cfg.apiMode === 'custom' && cfg.apiUrl && cfg.apiModel;

  if (!useCustom) {
    const th = getTH();
    if (th && typeof th.generateRaw === 'function') {
      const promptText = messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n---\n\n');
      const out = await th.generateRaw({ user_input: promptText, should_stream: false });
      const txt = String(out || '').trim();
      if (looksLikeRefusal(txt)) throw new Error('模型触发拒答，请前往【终端设置】开启「内置分层破限」或切换模型');
      return txt;
    }
    throw new Error('未配置独立 API，且当前环境未检测到 TavernHelper.generateRaw；请前往【终端设置】填入 OpenAI 兼容 API。');
  }

  abortActiveRequest();
  const controller = new AbortController();
  _activeAbort = controller;
  const timeoutId = setTimeout(() => { try { controller.abort(); } catch {} }, API_TIMEOUT_MS);

  const base = normalizeBaseUrl(cfg.apiUrl);
  const endpoint = base + '/chat/completions';
  const payload = {
    model: cfg.apiModel.trim(),
    messages,
    temperature: opts.temperature ?? cfg.temperature ?? 0.85,
    max_tokens: opts.maxTokens ?? cfg.maxTokens ?? 3200,
    stream: false
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { 'Authorization': 'Bearer ' + cfg.apiKey.trim() } : {})
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      [ACU_FETCH_MARK]: true
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`API HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
    }
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content || json?.choices?.[0]?.text || '';
    const trimmed = String(content || '').trim();
    if (!trimmed) throw new Error('API 返回了空内容（请检查破限/模型额度或重试）');
    if (looksLikeRefusal(trimmed)) {
      throw new Error(`模型触发安全拒答（"${trimmed.slice(0, 50)}..."），请在【终端设置】确认已开启「内置分层破限」或更换反代节点`);
    }
    return trimmed;
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('请求已中止或超时（180秒）');
    throw err;
  } finally {
    clearTimeout(timeoutId);
    if (_activeAbort === controller) _activeAbort = null;
  }
}

export function extractJsonBlock(text) {
  let raw = String(text || '').trim();
  if (!raw) return null;
  // Strip <think>...</think> or <thinking>...</thinking> blocks from reasoning models before parsing JSON
  raw = raw.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').trim();
  const fenced = raw.match(/```(?:json|json_ops)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  try { return JSON.parse(candidate); } catch {}
  const firstObj = candidate.indexOf('{');
  const lastObj = candidate.lastIndexOf('}');
  if (firstObj >= 0 && lastObj > firstObj) {
    try { return JSON.parse(candidate.slice(firstObj, lastObj + 1)); } catch {}
  }
  const firstArr = candidate.indexOf('[');
  const lastArr = candidate.lastIndexOf(']');
  if (firstArr >= 0 && lastArr > firstArr) {
    try { return JSON.parse(candidate.slice(firstArr, lastArr + 1)); } catch {}
  }
  return null;
}
