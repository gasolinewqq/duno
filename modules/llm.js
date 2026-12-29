// Independent OpenAI-compatible API engine (zero chat pollution) + ST generateRaw fallback

import { loadConfig } from './storage.js';
import { getTH } from './mvu.js';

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

export async function fetchModelList(apiUrl, apiKey) {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) throw new Error('请先填写 API 地址');
  const res = await fetch(base + '/models', {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      ...(apiKey ? { 'Authorization': 'Bearer ' + apiKey.trim() } : {})
    }
  });
  if (!res.ok) throw new Error(`拉取模型失败 (HTTP ${res.status})`);
  const data = await res.json();
  const list = Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []);
  return list.map(x => x.id || x.name || String(x)).filter(Boolean).sort();
}

export async function callDarknetLLM(messages, opts = {}) {
  const cfg = loadConfig();
  const useCustom = cfg.apiMode === 'custom' && cfg.apiUrl && cfg.apiModel;

  if (!useCustom) {
    const th = getTH();
    if (th && typeof th.generateRaw === 'function') {
      const promptText = messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n---\n\n');
      const out = await th.generateRaw({ user_input: promptText, should_stream: false });
      return String(out || '').trim();
    }
    throw new Error('未配置独立 API，且当前环境未检测到 TavernHelper.generateRaw；请前往【终端设置】填入 OpenAI 兼容 API。');
  }

  abortActiveRequest();
  const controller = new AbortController();
  _activeAbort = controller;

  const base = normalizeBaseUrl(cfg.apiUrl);
  const endpoint = base + '/chat/completions';
  const payload = {
    model: cfg.apiModel.trim(),
    messages,
    temperature: opts.temperature ?? cfg.temperature ?? 0.85,
    max_tokens: opts.maxTokens ?? cfg.maxTokens ?? 2400,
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
      signal: controller.signal
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`API HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
    }
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content || json?.choices?.[0]?.text || '';
    if (!content) throw new Error('API 返回了空内容');
    return String(content).trim();
  } finally {
    if (_activeAbort === controller) _activeAbort = null;
  }
}

export function extractJsonBlock(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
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
