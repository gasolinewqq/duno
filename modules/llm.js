// Independent Direct-Browser OpenAI-Compatible API Engine
// (Zero SillyTavern Server Proxy in Direct Mode · SSE Streaming + Non-SSE Fallback · Gemini/Claude Role Sanitizer · Option-C Layered Jailbreak · 180s Timeout)

import { loadConfig, DEFAULT_JB_HEAD, DEFAULT_JB_TAIL } from './storage.js';
import { getTH, getSTContext } from './mvu.js';
import { getSelectedContextForAPI } from './worldbook.js';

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

export function normalizeBaseUrl(url, rawMode = false) {
  let u = String(url || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (u.endsWith('/chat/completions')) u = u.slice(0, -'/chat/completions'.length);
  if (!rawMode && !/\/v\d+$/i.test(u) && !u.includes('/v1')) u = u + '/v1';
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
  if (Array.isArray(arg1)) {
    return arg1
      .filter(Boolean)
      .map(m => ({ role: m.role || 'user', content: String(m.content || '') }))
      .filter(m => m.content.trim().length > 0);
  }
  const sys = String(arg1 || '');
  const usr = typeof arg2 === 'string' ? arg2 : '';
  const out = [];
  if (sys.trim()) out.push({ role: 'system', content: sys });
  if (usr.trim()) out.push({ role: 'user', content: usr });
  return out;
}

// Option-C Layered Wrapper: wraps [HEAD] + ...taskMessages... + [TAIL] without overwriting task System Prompt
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

// Gemini/Claude-safe outgoing message sanitizer (inspired by story-oracle's normalizeOutgoingBody)
export function normalizeOutgoingMessages(messages, mode = 'auto') {
  const clean = (Array.isArray(messages) ? messages : [])
    .filter(m => m && typeof m.content === 'string' && m.content.trim().length > 0)
    .map(m => ({ role: m.role === 'assistant' || m.role === 'system' ? m.role : 'user', content: m.content }));
  if (!clean.length || mode === 'off') return clean;

  let working = clean.map(m => ({ ...m }));

  if (mode === 'strict') {
    // Keep only leading system blocks as 'system'; fold any trailing/middle system blocks into user turns so strict relays never drop context
    const leadingSys = [];
    const rest = [];
    let seenNonSys = false;
    for (const m of working) {
      if (!seenNonSys && m.role === 'system') leadingSys.push(m);
      else {
        seenNonSys = true;
        rest.push(m.role === 'system' ? { role: 'user', content: m.content } : m);
      }
    }
    working = [...leadingSys, ...rest];
  }

  // Merge adjacent identical roles (prevents HTTP 400 on Gemini/Claude proxies)
  const merged = [];
  for (const m of working) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === m.role) {
      prev.content = prev.content + '\n\n' + m.content;
    } else {
      merged.push({ ...m });
    }
  }

  if (mode === 'strict') {
    // Ensure a user turn exists after leading system and never end on assistant
    const firstNonSys = merged.findIndex(m => m.role !== 'system');
    if (firstNonSys === -1) {
      merged.push({ role: 'user', content: '请执行上述指令。' });
    } else if (merged[firstNonSys].role === 'assistant') {
      merged.splice(firstNonSys, 0, { role: 'user', content: '[继续]' });
    }
    if (merged[merged.length - 1].role === 'assistant') {
      merged.push({ role: 'user', content: '请继续。' });
    }
  }
  return merged;
}

export function looksLikeRefusal(text) {
  const s = String(text || '').trim();
  if (!s || s.length > 600) return false;
  if (s.includes('{') && s.includes('}')) return false;
  return /^(?:i['’]?m sorry|sorry,|i cannot|i can't|i am unable|as an ai|抱歉|很抱歉|对不起.*无法|我不能|我无法|违反.*(?:政策|规范|准则)|安全准则|涉及色情|无法提供此类内容)/i.test(s);
}

export function explainApiError(rawMsg) {
  const msg = String(rawMsg || '');
  const hints = [];
  if (/Failed to fetch|NetworkError|CORS|Load failed/i.test(msg)) {
    hints.push('浏览器直连遇到跨域(CORS)或网络拦截：请检查反代端点是否允许浏览器跨域、HTTPS/HTTP 是否一致，或改用支持 CORS 的反代地址');
  }
  if (/Requests ending with a model turn/i.test(msg)) {
    hints.push('模型拒绝以 assistant 回合结尾，请在【终端设置 → API & 破限】将「消息格式加固」设为「严格交替」');
  }
  if (/input token count exceeds|context length|maximum context/i.test(msg)) {
    hints.push('上下文超出模型上限，请在「世界书工坊」减少正文上下文条数或精简已选世界书条目');
  }
  return hints.length ? `${msg}（${hints.join('；')}）` : msg;
}

function classifySseData(payload) {
  if (payload === '[DONE]') return { done: true };
  let json;
  try { json = JSON.parse(payload); } catch { return { skip: true }; }
  const choice = json && json.choices && json.choices[0];
  const delta = (choice && choice.delta) ? choice.delta : {};
  const content = typeof delta.content === 'string'
    ? delta.content
    : (choice && choice.message && typeof choice.message.content === 'string' ? choice.message.content : '');
  const finishReason = choice ? choice.finish_reason : undefined;
  let error = '';
  if (json && json.error) {
    error = typeof json.error === 'string' ? json.error : (json.error.message || 'stream error');
  } else if (finishReason === 'error') {
    error = 'stream error';
  }
  return { content, error, finishReason };
}

function extractNonStreamContent(raw) {
  if (!raw || !raw.trim()) return '';
  try {
    const data = JSON.parse(raw);
    return data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || '';
  } catch {
    return '';
  }
}

export async function fetchModelList(apiUrl, apiKey, rawUrlMode = null) {
  const cfg = loadConfig();
  const base = normalizeBaseUrl(apiUrl, rawUrlMode !== null ? !!rawUrlMode : !!cfg.rawUrlMode);
  if (!base) throw new Error('请先填写 API 地址');
  const res = await fetch(base + '/models', {
    method: 'GET',
    mode: 'cors',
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

function messagesAlreadyContainWorldbook(messages, wbCtx) {
  const joined = messages.map(m => String(m?.content || '')).join('\n');
  if (
    joined.includes('插件已选世界书条目内容') ||
    joined.includes('已挂载的多世界书勾选参考正文') ||
    joined.includes('已选世界书设定与规则')
  ) return true;
  const probe = String(wbCtx?.text || '').split('\n').find(l => l.trim().length >= 24)?.trim();
  return !!(probe && joined.includes(probe));
}

async function prepareDirectRequest(systemOrMessages, userOrOpts, maybeOpts) {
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
  if (!opts.skipWorldbookContext) {
    try {
      const wbCtx = await getSelectedContextForAPI();
      if (wbCtx && wbCtx.text && wbCtx.text.trim() && !messagesAlreadyContainWorldbook(rawMessages, wbCtx)) {
        const wbMsg = {
          role: 'system',
          content: `【插件已选世界书条目内容（共 ${wbCtx.booksCount} 本 / ${wbCtx.count} 条 · 约 ${wbCtx.tokens} Tokens，所有功能生成与推演均必须严格读取并遵循以下设定）】\n${wbCtx.text}`
        };
        const firstNonSysIdx = rawMessages.findIndex(m => m.role !== 'system');
        if (firstNonSysIdx === -1) rawMessages.push(wbMsg);
        else rawMessages.splice(firstNonSysIdx, 0, wbMsg);
      }
    } catch {}
  }
  const wrapped = opts.skipJailbreak ? rawMessages : applyJailbreakWrapper(rawMessages, cfg);
  const messages = normalizeOutgoingMessages(wrapped, cfg.msgPostProc || 'auto');
  return { cfg, messages, opts };
}

export async function callDarknetLLM(systemOrMessages, userOrOpts = {}, maybeOpts = {}) {
  const { cfg, messages, opts } = await prepareDirectRequest(systemOrMessages, userOrOpts, maybeOpts);
  const isStMode = cfg.apiMode === 'st';

  if (isStMode) {
    const th = getTH();
    if (th && typeof th.generateRaw === 'function') {
      const promptText = messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n---\n\n');
      const out = await th.generateRaw({ user_input: promptText, should_stream: false });
      const txt = String(out || '').trim();
      if (looksLikeRefusal(txt)) throw new Error('模型触发拒答，请前往【终端设置】开启「内置分层破限」或切换模型');
      return txt;
    }
    throw new Error('当前选择「酒馆主连接」，但未检测到 TavernHelper.generateRaw；建议切换为「浏览器直连 API（不经酒馆服务器转发）」。');
  }

  if (!cfg.apiUrl || !cfg.apiModel) {
    throw new Error('尚未配置浏览器直连 API 地址或模型名称！请打开【终端设置 → API & 破限】填写后保存。');
  }

  abortActiveRequest();
  const controller = new AbortController();
  _activeAbort = controller;
  const timeoutId = setTimeout(() => { try { controller.abort(); } catch {} }, API_TIMEOUT_MS);

  const base = normalizeBaseUrl(cfg.apiUrl, !!cfg.rawUrlMode);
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
      mode: 'cors',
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
      throw new Error(explainApiError(`API HTTP ${res.status}: ${errTxt.slice(0, 220)}`));
    }
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content || json?.choices?.[0]?.text || '';
    const trimmed = String(content || '').trim();
    if (!trimmed) throw new Error('API 返回了空内容（请检查破限/模型额度/Max Tokens 或重试）');
    if (looksLikeRefusal(trimmed)) {
      throw new Error(`模型触发安全拒答（"${trimmed.slice(0, 50)}..."），请在【终端设置】确认已开启「内置分层破限」或更换反代节点`);
    }
    return trimmed;
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('请求已中止或超时（180秒）');
    throw new Error(explainApiError(err?.message || String(err)));
  } finally {
    clearTimeout(timeoutId);
    if (_activeAbort === controller) _activeAbort = null;
  }
}

// Streaming Direct Browser Fetch (SSE with seamless non-SSE JSON fallback, inspired by story-oracle)
export async function streamDarknetLLM(systemOrMessages, userOrOpts = {}, onDelta = null) {
  const { cfg, messages, opts } = await prepareDirectRequest(systemOrMessages, userOrOpts, {});
  const cb = typeof onDelta === 'function' ? onDelta : (typeof userOrOpts === 'function' ? userOrOpts : null);

  if (cfg.apiMode === 'st' || cfg.useStream === false) {
    const full = await callDarknetLLM(messages, { ...opts, skipWorldbookContext: true, skipJailbreak: true });
    if (cb) cb(full, full);
    return full;
  }

  if (!cfg.apiUrl || !cfg.apiModel) {
    throw new Error('尚未配置浏览器直连 API 地址或模型名称！请打开【终端设置 → API & 破限】填写后保存。');
  }

  abortActiveRequest();
  const controller = new AbortController();
  _activeAbort = controller;
  const timeoutId = setTimeout(() => { try { controller.abort(); } catch {} }, API_TIMEOUT_MS);

  const base = normalizeBaseUrl(cfg.apiUrl, !!cfg.rawUrlMode);
  const endpoint = base + '/chat/completions';
  const payload = {
    model: cfg.apiModel.trim(),
    messages,
    temperature: opts.temperature ?? cfg.temperature ?? 0.85,
    max_tokens: opts.maxTokens ?? cfg.maxTokens ?? 3200,
    stream: true
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { 'Authorization': 'Bearer ' + cfg.apiKey.trim() } : {})
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      [ACU_FETCH_MARK]: true
    });
    if (!res.ok || !res.body) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(explainApiError(`API HTTP ${res.status}: ${errTxt.slice(0, 220)}`));
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let full = '';
    let raw = '';
    let sawData = false;
    let doneSeen = false;
    let streamErr = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = dec.decode(value, { stream: true });
      raw += chunk;
      buf += chunk;
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (let line of lines) {
        line = line.trim();
        if (!line.startsWith('data:')) continue;
        sawData = true;
        const cl = classifySseData(line.slice(5).trim());
        if (cl.error && !streamErr) streamErr = cl.error;
        if (cl.done) { doneSeen = true; break; }
        if (cl.skip) continue;
        if (cl.content) {
          full += cl.content;
          if (cb) cb(cl.content, full);
        }
      }
      if (doneSeen) break;
    }

    buf += dec.decode();
    const tailLine = buf.trim();
    if (!doneSeen && tailLine.startsWith('data:')) {
      sawData = true;
      const cl = classifySseData(tailLine.slice(5).trim());
      if (cl.error && !streamErr) streamErr = cl.error;
      if (!cl.done && !cl.skip && cl.content) {
        full += cl.content;
        if (cb) cb(cl.content, full);
      }
    }

    if (streamErr) {
      throw new Error(full.trim() ? `流式响应中途报错：${streamErr}` : `中转报错：${streamErr}`);
    }
    if (!sawData && !full) {
      const nonSse = extractNonStreamContent(raw);
      if (nonSse) {
        full = nonSse;
        if (cb) cb(nonSse, nonSse);
      }
    }
    const trimmed = String(full || '').trim();
    if (!trimmed) throw new Error('API 返回了空内容（请检查破限/模型额度/Max Tokens 或重试）');
    if (looksLikeRefusal(trimmed)) {
      throw new Error(`模型触发安全拒答（"${trimmed.slice(0, 50)}..."），请在【终端设置】确认已开启「内置分层破限」或更换反代节点`);
    }
    return trimmed;
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('请求已中止或超时（180秒）');
    throw new Error(explainApiError(err?.message || String(err)));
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
