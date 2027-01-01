// Cross-plugin integration with st-chatu8 (智绘姬) via SillyTavern's eventSource bus + non-blocking FIFO queue

import { getSTContext } from './mvu.js';
import { loadConfig, saveGalleryImage } from './storage.js';
import { ensureCrossoverTagInPrompt } from './worldbook.js';

const _imgQueue = [];
let _activeJob = null;
let _doneCount = 0;
let _failCount = 0;
const _queueListeners = new Set();

function notifyQueueListeners(ev = {}) {
  const snap = getImageQueueState();
  for (const fn of _queueListeners) {
    try { fn(snap, ev); } catch {}
  }
}

export function subscribeImageQueue(fn) {
  if (typeof fn !== 'function') return () => {};
  _queueListeners.add(fn);
  return () => _queueListeners.delete(fn);
}

export function getImageQueueState() {
  return {
    active: _activeJob ? 1 : 0,
    pending: _imgQueue.length,
    totalRemaining: (_activeJob ? 1 : 0) + _imgQueue.length,
    done: _doneCount,
    failed: _failCount,
    currentLabel: _activeJob ? _activeJob.label : '',
    pendingLabels: _imgQueue.map(j => j.label)
  };
}

export function clearPendingImageQueue() {
  const dropped = _imgQueue.length;
  while (_imgQueue.length) {
    const j = _imgQueue.shift();
    try { j.reject(new Error('已取消排队生图')); } catch {}
  }
  notifyQueueListeners({ type: 'cleared', dropped });
  return dropped;
}

async function pumpImageQueue() {
  if (_activeJob || !_imgQueue.length) return;
  const job = _imgQueue.shift();
  _activeJob = job;
  notifyQueueListeners({ type: 'start', job });
  try {
    const rec = await job.run();
    _doneCount++;
    if (typeof job.onDone === 'function') {
      try { await job.onDone(rec); } catch (cbErr) { console.warn('[DarkPhone] imgQueue onDone err:', cbErr); }
    }
    job.resolve(rec);
    notifyQueueListeners({ type: 'done', job, rec });
  } catch (err) {
    _failCount++;
    if (typeof job.onError === 'function') {
      try { await job.onError(err); } catch {}
    }
    job.reject(err);
    notifyQueueListeners({ type: 'error', job, error: err });
  } finally {
    _activeJob = null;
    if (_imgQueue.length > 0) {
      Promise.resolve().then(pumpImageQueue);
    } else {
      notifyQueueListeners({ type: 'idle' });
    }
  }
}

/**
 * Enqueue an image-generation task without locking the UI.
 * Each job runs sequentially against st-chatu8 so per-job 120s timeout only counts active generation time.
 */
export function enqueueChatu8Job({ label = '智绘姬生图', run, onDone, onError }) {
  const cfg = loadConfig();
  if (!cfg.chatu8Enabled) return Promise.reject(new Error('已在终端设置中关闭智绘姬生图联动'));
  const status = detectChatu8Status();
  if (!status.ready) return Promise.reject(new Error(status.reason));

  return new Promise((resolve, reject) => {
    const job = {
      id: 'iq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      label: String(label || '智绘姬生图'),
      run,
      onDone,
      onError,
      resolve,
      reject
    };
    _imgQueue.push(job);
    notifyQueueListeners({ type: 'enqueued', job });
    pumpImageQueue();
  });
}

export function detectChatu8Status() {
  const ctx = getSTContext();
  const es = ctx && ctx.eventSource;
  if (!es) return { ready: false, reason: '未检测到 SillyTavern eventSource' };
  const evMap = es.events || es._events || {};
  const listeners = evMap['generate-image-request'];
  const hasListener = Array.isArray(listeners) ? listeners.length > 0 : !!listeners;
  const extCfg = ctx.extensionSettings && (ctx.extensionSettings['st-chatu8'] || ctx.extensionSettings.chatu8);
  const mode = extCfg && extCfg.mode ? String(extCfg.mode) : '';
  if (!hasListener) {
    return {
      ready: false,
      mode,
      reason: extCfg
        ? `检测到智绘姬(当前模式:${mode || '未选'})，但未开启生图监听；请在智绘姬面板选择一个生图后端`
        : '未检测到 st-chatu8（智绘姬）扩展运行中'
    };
  }
  return { ready: true, mode: mode || '已就绪', reason: `已连接智绘姬 (${mode || '默认后端'})` };
}

export function getChatu8ActivePresetInfo() {
  const ctx = getSTContext();
  const extCfg = ctx && ctx.extensionSettings && (ctx.extensionSettings['st-chatu8'] || ctx.extensionSettings.chatu8);
  if (!extCfg || typeof extCfg !== 'object') {
    return { connected: false, mode: '', model: '', presetName: '', fixedPrompt: '', fixedPromptEnd: '', negativePrompt: '', ucp: '', aqt: '', warnComicUcp: false };
  }
  const mode = String(extCfg.mode || 'novelai');
  const yusheKey = 'yusheid_' + mode;
  const presetName = String(extCfg[yusheKey] || extCfg.yusheid_novelai || '默认');
  const yusheMap = extCfg.yushe && typeof extCfg.yushe === 'object' ? extCfg.yushe : {};
  const curPreset = (yusheMap[presetName] && typeof yusheMap[presetName] === 'object') ? yusheMap[presetName] : {};
  const ucp = String(extCfg.UCP_novelai || '');
  const aqt = String(extCfg.AQT_novelai || '');
  const ucpNorm = ucp.toLowerCase().replace(/[\s_-]+/g, '');
  const warnComicUcp = mode === 'novelai' && (ucpNorm === 'heavy' || ucpNorm === 'humanfocus' || ucpNorm === 'furryfocus');
  return {
    connected: true,
    mode,
    model: String(extCfg.novelaimode || ''),
    presetName,
    fixedPrompt: String(curPreset.fixedPrompt || '').trim(),
    fixedPromptEnd: String(curPreset.fixedPrompt_end || '').trim(),
    negativePrompt: String(curPreset.negativePrompt || '').trim(),
    ucp,
    aqt,
    warnComicUcp
  };
}

export function listChatu8Presets() {
  const ctx = getSTContext();
  const extCfg = ctx && ctx.extensionSettings && (ctx.extensionSettings['st-chatu8'] || ctx.extensionSettings.chatu8);
  if (!extCfg || typeof extCfg !== 'object') {
    return { connected: false, mode: '', activePresetName: '', presets: [] };
  }
  const mode = String(extCfg.mode || 'novelai');
  const yusheKey = 'yusheid_' + mode;
  const activePresetName = String(extCfg[yusheKey] || extCfg.yusheid_novelai || '默认');
  const yusheMap = extCfg.yushe && typeof extCfg.yushe === 'object' ? extCfg.yushe : {};
  const presets = Object.entries(yusheMap)
    .filter(([name, obj]) => name && obj && typeof obj === 'object')
    .map(([name, obj]) => ({
      name,
      fixedPrompt: String(obj.fixedPrompt || '').trim(),
      fixedPromptEnd: String(obj.fixedPrompt_end || '').trim(),
      negativePrompt: String(obj.negativePrompt || '').trim()
    }));
  return { connected: true, mode, activePresetName, presets };
}

export function switchChatu8ActivePreset(presetName) {
  const target = String(presetName || '').trim();
  if (!target) return false;
  const ctx = getSTContext();
  const extCfg = ctx && ctx.extensionSettings && (ctx.extensionSettings['st-chatu8'] || ctx.extensionSettings.chatu8);
  if (!extCfg || typeof extCfg !== 'object') return false;
  const yusheMap = extCfg.yushe && typeof extCfg.yushe === 'object' ? extCfg.yushe : {};
  if (!(target in yusheMap)) return false;
  const mode = String(extCfg.mode || 'novelai');
  extCfg['yusheid_' + mode] = target;
  if (mode === 'novelai') extCfg.yusheid_novelai = target;
  try {
    if (typeof document !== 'undefined') {
      const sel = document.getElementById('yusheid_' + mode) || document.getElementById('yusheid_novelai');
      if (sel && sel.value !== target) {
        sel.value = target;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  } catch {}
  try { if (typeof ctx.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced(); } catch {}
  return true;
}

async function normalizeToDataUrl(imageData) {
  if (!imageData || typeof imageData !== 'string') return null;
  if (imageData.startsWith('data:')) return imageData;
  if (/^(https?:|blob:)/i.test(imageData)) {
    const res = await fetch(imageData);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(typeof fr.result === 'string' ? fr.result : null);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  }
  const cleaned = imageData.replace(/[^A-Za-z0-9+/=]/g, '');
  return cleaned ? ('data:image/png;base64,' + cleaned) : null;
}

export async function generateViaChatu8(prompt, meta = {}) {
  const cfg = loadConfig();
  if (!cfg.chatu8Enabled) throw new Error('已在终端设置中关闭智绘姬生图联动');
  const status = detectChatu8Status();
  if (!status.ready) throw new Error(status.reason);

  const ctx = getSTContext();
  const es = ctx.eventSource;
  const reqId = 'dp-c8-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  const targetName = String(meta.target || '').trim();
  const basePrompt = (targetName && !meta.skipCrossover) ? ensureCrossoverTagInPrompt(prompt, targetName) : String(prompt || '').trim();
  const pref = String(cfg.imgPrefix || '').trim();
  const skipPrefix = !!meta.skipPrefix;
  const hasPrefAlready = pref && basePrompt.toLowerCase().includes('very aesthetic') && basePrompt.toLowerCase().includes('masterpiece');
  const fullPrompt = (!skipPrefix && !hasPrefAlready && pref ? pref + ' ' : '') + basePrompt;
  const hasOverrideNeg = meta.overrideNegative != null;
  const baseNeg = hasOverrideNeg ? '' : String(cfg.imgNegative || '').trim();
  const extraNeg = String(hasOverrideNeg ? meta.overrideNegative : (meta.negative || '')).trim();
  const negPrompt = extraNeg && baseNeg ? `${baseNeg}, ${extraNeg}` : (extraNeg || baseNeg);

  const dataUrl = await new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      try {
        if (typeof es.removeListener === 'function') es.removeListener('generate-image-response', onResp);
        else if (typeof es.off === 'function') es.off('generate-image-response', onResp);
      } catch {}
    };
    const onResp = async (res) => {
      if (settled || !res || String(res.id || '') !== reqId) return;
      settled = true;
      cleanup();
      if (res.success && res.imageData) {
        try {
          const url = await normalizeToDataUrl(res.imageData);
          if (url) resolve(url);
          else reject(new Error('智绘姬返回图片无法解析为 DataURL'));
        } catch (err) { reject(err); }
      } else {
        reject(new Error('智绘姬生图失败：' + String(res.error || '请查看智绘姬日志')));
      }
    };
    es.on('generate-image-response', onResp);

    try {
      const emitBody = negPrompt
        ? { id: reqId, prompt: fullPrompt, negative_prompt: negPrompt }
        : { id: reqId, prompt: fullPrompt };
      if (Number(meta.width) > 0 && Number(meta.height) > 0) {
        emitBody.width = Number(meta.width);
        emitBody.height = Number(meta.height);
      }
      es.emit('generate-image-request', emitBody);
    } catch (err) {
      settled = true;
      cleanup();
      reject(err);
    }
  });

  // Save directly into local IndexedDB Gallery
  return await saveGalleryImage({
    target: meta.target || '暗网藏品',
    tag: meta.tag || '智绘姬生图',
    prompt: fullPrompt,
    dataUrl
  });
}
