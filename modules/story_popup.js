// Conflict-Free Story Paragraph Gesture Action Popup (Sakurain DarkPhone OS)
// Deliberately avoids dblclick & 3-tap used by st-chatu8:
// Triggers via stationary Long-Press (>=900ms, cancels on text selection), Alt/Ctrl+Click (desktop), or dedicated <button> chip.

import { esc } from './icons.js';
import { loadConfig, saveConfig } from './storage.js';
import { getSTContext } from './mvu.js';
import {
  getDialogueRecords, extractQuotes, resolveVoiceForSpeaker,
  playSingleTtsLine, stopTtsPlayback, getTtsPlayState, subscribeTtsPlayState,
  aiExtractDialogueFromParagraph, writeExtractedTalkEmoToMessage
} from './tts.js';
import { extractPureAiStoryText } from './builtin_regex.js';

const EXCLUDED_TRIGGER_TAGS = new Set(['IMG', 'BUTTON', 'SELECT', 'INPUT', 'TEXTAREA', 'A', 'VIDEO', 'AUDIO', 'CANVAS', 'SVG']);
const EXCLUDED_TRIGGER_SEL = [
  '.dp-tts-inline', '.dp-tts-para-bar', '.dp-tts-dock', '.dp-wx-inline', '.dp-mes-quick-btn',
  '#dp-story-popup-overlay', '#dp-shell', '#dp-fab',
  '.st-chatu8-image-container', '.st-chatu8-click-trigger-overlay', '.st-chatu8-click-trigger-bubble',
  '[data-dp-no-trigger]', '[data-st-chatu8]', 'pre', 'code'
].join(',');

let _hooks = {};
let _installed = false;
let _suppressCtxUntil = 0;
let _activeCtx = null; // { mesId, mesEl, paragraphText, fullText, primarySpeaker, speakers, lines, overrideSpeaker }
const _extractingJobs = new Map(); // mesId -> { startedAt }

function syncMesQuickBtnExtractingState(mesId) {
  if (typeof document === 'undefined' || !Number.isFinite(mesId) || mesId < 0) return;
  const mesEl = document.querySelector(`.mes[mesid="${mesId}"]`);
  const btn = mesEl?.querySelector?.('.dp-mes-quick-btn');
  if (!btn) return;
  if (_extractingJobs.has(mesId)) {
    btn.textContent = '⏳ 语音拆解中…';
    btn.title = '正在后台拆解本楼正文台词并写入段落语音按钮（可正常浏览正文，完成后自动插入）';
  } else {
    btn.textContent = '📱 暗网';
    btn.title = '打开 DarkPhone 正文快捷窗（正文生语音 / 正文生图 / 微信 / 档案，与三击完全不冲突）';
  }
}

function isExcludedEl(target) {
  if (!target || target.nodeType !== 1) return false;
  if (EXCLUDED_TRIGGER_TAGS.has(target.tagName?.toUpperCase())) return true;
  if (target.closest?.(EXCLUDED_TRIGGER_SEL)) return true;
  return false;
}

function cleanStorySnippet(raw) {
  return extractPureAiStoryText(String(raw || ''))
    .replace(/⟦DP(?:V|WX)\d+⟧/g, '')
    .replace(/\s+\n/g, '\n')
    .trim();
}

function extractParagraphAtTarget(mesTextEl, clickedEl) {
  try {
    const sel = typeof window !== 'undefined' && window.getSelection ? window.getSelection().toString().trim() : '';
    if (sel && sel.length >= 2) return sel.slice(0, 1400);
  } catch {}
  if (clickedEl && mesTextEl && clickedEl !== mesTextEl) {
    const block = clickedEl.closest('p, blockquote, li, h1, h2, h3, h4, div');
    if (block && block !== mesTextEl && mesTextEl.contains(block)) {
      const cloned = block.cloneNode(true);
      cloned.querySelectorAll?.('.dp-tts-inline, .dp-tts-dock, .dp-wx-inline, .dp-mes-quick-btn').forEach(n => n.remove());
      const txt = (cloned.textContent || '').trim();
      if (txt.length >= 2) return txt.slice(0, 1400);
    }
  }
  const clonedRoot = mesTextEl?.cloneNode?.(true);
  if (clonedRoot) {
    clonedRoot.querySelectorAll?.('.dp-tts-inline, .dp-tts-dock, .dp-wx-inline, .dp-mes-quick-btn').forEach(n => n.remove());
    return (clonedRoot.textContent || '').trim().slice(0, 1400);
  }
  return '';
}

function buildPopupContext(mesEl, clickedEl) {
  const mesId = Number(mesEl?.getAttribute?.('mesid'));
  const ctx = getSTContext();
  const msg = Number.isFinite(mesId) ? ctx?.chat?.[mesId] : null;
  const mesTextEl = mesEl?.querySelector?.('.mes_text');
  const fullText = String(msg?.mes || mesTextEl?.textContent || '');
  const pureFloorText = cleanStorySnippet(fullText);
  const rawParagraph = extractParagraphAtTarget(mesTextEl, clickedEl) || pureFloorText;
  const paragraphText = cleanStorySnippet(rawParagraph) || pureFloorText;

  const cfg = loadConfig();
  const allTalkEmo = getDialogueRecords(fullText, {
    fallbackQuotes: false,
    speaker: msg?.name || ctx?.name2 || ''
  }).filter(r => r.valid);

  // Narrow <Talk-Emo> records matching the pressed paragraph if possible; else show all in floor
  const normPara = paragraphText.replace(/\s+/g, '');
  let paraLines = allTalkEmo.filter(r => {
    const cleanLine = r.text.replace(/\[[^\]]+\]/g, '').replace(/\s+/g, '').trim();
    return cleanLine && normPara.includes(cleanLine.slice(0, Math.min(10, cleanLine.length)));
  });
  if (!paraLines.length) paraLines = allTalkEmo;
  if (!paraLines.length) {
    const quotes = extractQuotes(paragraphText);
    const fallbackSp = (msg && !msg.is_user ? msg.name : ctx?.name2) || '';
    paraLines = quotes.slice(0, 8).map((q, i) => ({
      block: i,
      speaker: fallbackSp || '角色',
      lang: cfg.fishTts?.language || 'zh',
      text: q,
      valid: true,
      protocol: 'plain'
    }));
  }

  const speakersSet = new Set();
  paraLines.forEach(l => { if (l.speaker && l.speaker !== '角色') speakersSet.add(l.speaker); });
  if (typeof _hooks.detectSpeakers === 'function') {
    for (const nm of (_hooks.detectSpeakers(paragraphText + '\n' + fullText) || [])) {
      if (nm) speakersSet.add(nm);
    }
  }
  if (msg && !msg.is_user && msg.name) speakersSet.add(msg.name);
  if (ctx?.name2) speakersSet.add(ctx.name2);

  const speakers = [...speakersSet];
  const primarySpeaker = speakers[0] || '';
  return {
    mesId: Number.isFinite(mesId) ? mesId : -1,
    mesEl,
    paragraphText,
    pureFloorText,
    fullText,
    primarySpeaker,
    speakers,
    lines: paraLines,
    overrideSpeaker: primarySpeaker
  };
}

function positionPopupAvoidingChatu8(bubble, point) {
  if (typeof window === 'undefined' || !bubble) return;
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const rect = bubble.getBoundingClientRect();
  const bw = rect.width || Math.min(340, vw - 20);
  const bh = rect.height || 300;
  const margin = 10;

  let left = Number.isFinite(point?.x) ? point.x + 8 : (vw - bw) / 2;
  let top = Number.isFinite(point?.y) ? point.y + 8 : (vh - bh) / 2;

  // Avoid overlapping st-chatu8 popup if somehow both are open
  const c8 = document.querySelector('.st-chatu8-click-trigger-bubble');
  if (c8) {
    const cr = c8.getBoundingClientRect();
    if (cr.width > 0 && cr.height > 0) {
      if (left < cr.right && left + bw > cr.left && top < cr.bottom && top + bh > cr.top) {
        top = cr.bottom + 10;
        if (top + bh > vh - margin) top = Math.max(margin, cr.top - bh - 10);
      }
    }
  }

  if (left + bw > vw - margin) left = vw - bw - margin;
  if (top + bh > vh - margin) top = vh - bh - margin;
  if (left < margin) left = margin;
  if (top < margin) top = margin;

  bubble.style.left = `${Math.round(left)}px`;
  bubble.style.top = `${Math.round(top)}px`;
  bubble.style.visibility = 'visible';
}

export function closeStoryActionPopup() {
  _activeCtx = null;
  if (typeof document === 'undefined') return;
  const ov = document.getElementById('dp-story-popup-overlay');
  if (ov) ov.remove();
}

function renderPopupContents(bubble) {
  if (!_activeCtx || !bubble) return;
  const st = _activeCtx;
  const cfg = loadConfig();
  const f = cfg.fishTts || {};
  const playSt = getTtsPlayState();
  const allSpeakers = new Set([...(st.speakers || []), ...Object.keys(f.voices || {})]);
  if (st.overrideSpeaker) allSpeakers.add(st.overrideSpeaker);
  const speakerOpts = [...allSpeakers].filter(Boolean);
  const activeVoiceId = resolveVoiceForSpeaker(st.overrideSpeaker, f);

  const excerpt = st.paragraphText.replace(/\s+/g, ' ').slice(0, 72) + (st.paragraphText.length > 72 ? '…' : '');
  const linesHtml = st.lines.length ? st.lines.slice(0, 10).map((l, idx) => {
    const sp = l.speaker && l.speaker !== '角色' ? l.speaker : (st.overrideSpeaker || '角色');
    const uiKey = `popup:${st.mesId}:${idx}`;
    const isActive = playSt.uiKey === uiKey && playSt.phase !== 'idle';
    const preview = l.text.replace(/\[[^\]]+\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22);
    const btnIcon = isActive ? (playSt.phase === 'generating' ? '⏳' : (playSt.phase === 'playing' ? '❚❚' : '▶')) : '▶';
    return `
      <div class="dp-sp-line ${isActive ? 'active' : ''}">
        <button type="button" class="dp-sp-line-play" data-sp-act="play-line" data-idx="${idx}" title="点击播放本句（单句点播，不自动连播）">
          <span>${btnIcon} <b>${esc(sp)}</b>：${esc(preview)}${l.text.length > 22 ? '…' : ''}</span>
        </button>
        <button type="button" class="dp-sp-line-replay" data-sp-act="replay-line" data-idx="${idx}" title="重播这句">↻</button>
      </div>
    `;
  }).join('') : `<div class="dp-sp-hint">这段暂无 &lt;Talk-Emo&gt; 或引号对白，可直接点下方「直接朗读此段」或「AI 拆解对白」。</div>`;

  const directKey = `popup-para:${st.mesId}`;
  const directActive = playSt.uiKey === directKey && playSt.phase !== 'idle';
  const isExtracting = _extractingJobs.has(st.mesId);
  const voiceLang = ['zh', 'ja', 'en'].includes(f.language) ? f.language : 'zh';
  const readBtnLabel = voiceLang === 'ja'
    ? '🔊 译成日语朗读这段'
    : (voiceLang === 'en' ? '🔊 译成英语朗读这段' : '🔊 直接朗读这段');
  const extractBtnLabel = voiceLang === 'ja'
    ? '🤖 AI拆解并译为日语语音'
    : (voiceLang === 'en' ? '🤖 AI拆解并译为英语语音' : '🤖 AI拆解嵌入正文语音');

  bubble.innerHTML = `
    <div class="dp-sp-head">
      <div class="dp-sp-title">
        <span class="dp-sp-badge">DarkPhone 正文快捷窗</span>
        <span class="dp-sp-meta">${st.mesId >= 0 ? `#${st.mesId}楼` : '选定段落'}${st.primarySpeaker ? ` · ${esc(st.primarySpeaker)}` : ''}</span>
      </div>
      <button type="button" class="dp-sp-close" data-sp-act="close" title="关闭">✕</button>
    </div>

    <div class="dp-sp-excerpt">${esc(excerpt || '（当前段落）')}</div>

    <div class="dp-sp-sec">
      <div class="dp-sp-sec-hd">
        <span>🎙️ 正文生语音（Fish 单句点播 · 不连播）</span>
        ${playSt.phase !== 'idle' ? `<button type="button" class="dp-sp-mini danger" data-sp-act="stop-tts">⏹ 停止</button>` : ''}
      </div>
      <div class="dp-sp-voice-row">
        <label style="font-size:11px;opacity:.8">朗读音色：</label>
        <select class="dp-sp-sel" id="dp-sp-speaker-sel">
          <option value="" ${!st.overrideSpeaker ? 'selected' : ''}>默认音色${f.defaultVoice ? '' : '（未设）'}</option>
          ${speakerOpts.map(nm => `<option value="${esc(nm)}" ${st.overrideSpeaker === nm ? 'selected' : ''}>${esc(nm)}${f.voices?.[nm] ? ' ✓已绑音色' : '（兜底默认）'}</option>`).join('')}
        </select>
        <span style="font-size:10px;opacity:.65">${activeVoiceId ? 'Fish 就绪' : '未填音色ID'}</span>
      </div>
      <div class="dp-sp-voice-row" style="margin-top:4px">
        <label style="font-size:11px;opacity:.8">配音语言：</label>
        <select class="dp-sp-sel" id="dp-sp-lang-sel">
          <option value="zh" ${voiceLang === 'zh' ? 'selected' : ''}>🇨🇳 中文原声 (zh)</option>
          <option value="ja" ${voiceLang === 'ja' ? 'selected' : ''}>🇯🇵 日语配音 · 自动翻译正文对白 (ja)</option>
          <option value="en" ${voiceLang === 'en' ? 'selected' : ''}>🇺🇸 英语配音 · 自动翻译正文对白 (en)</option>
        </select>
      </div>
      <div class="dp-sp-lines">${linesHtml}</div>
      <div class="dp-sp-btn-row">
        <button type="button" class="dp-sp-btn primary" data-sp-act="read-para">
          ${directActive ? (playSt.phase === 'generating' ? '⏳ 合成中…' : (playSt.phase === 'playing' ? '❚❚ 暂停朗读' : '▶ 继续朗读')) : readBtnLabel}
        </button>
        <button type="button" class="dp-sp-btn gold" data-sp-act="ai-extract-voice" ${isExtracting ? 'disabled' : ''} title="单次 API 整楼拆解并写回 <Talk-Emo> 到对应对话段落下方（后台运行，可随时关闭本弹窗；选日语/英语会自动把中文对话译成对应语言配音）">${isExtracting ? '⏳ 后台拆解中（可关弹窗）…' : extractBtnLabel}</button>
      </div>
    </div>

    <div class="dp-sp-sec">
      <div class="dp-sp-sec-hd"><span>🎨 正文生图 &amp; 剧情联动</span></div>
      <div class="dp-sp-grid">
        <button type="button" class="dp-sp-btn rose" data-sp-act="gen-image">🎨 本段正文生图</button>
        <button type="button" class="dp-sp-btn" data-sp-act="to-comic">📖 导入漫画面板</button>
        <button type="button" class="dp-sp-btn" data-sp-act="open-wechat">💬 收取/开微信</button>
        <button type="button" class="dp-sp-btn" data-sp-act="open-archive">${st.overrideSpeaker ? `👤 ${esc(st.overrideSpeaker.slice(0, 6))}档案` : '⚙️ 语音设置'}</button>
      </div>
    </div>
  `;
}

export function showStoryActionPopup(mesEl, clickedEl, point = null) {
  if (typeof document === 'undefined') return;
  closeStoryActionPopup();

  _activeCtx = buildPopupContext(mesEl, clickedEl);
  const ov = document.createElement('div');
  ov.id = 'dp-story-popup-overlay';
  ov.dataset.dpNoTrigger = '1';

  const bubble = document.createElement('div');
  bubble.id = 'dp-story-popup';
  bubble.dataset.dpNoTrigger = '1';
  bubble.style.visibility = 'hidden';

  renderPopupContents(bubble);
  ov.appendChild(bubble);
  document.body.appendChild(ov);

  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn => setTimeout(fn, 0));
  raf(() => positionPopupAvoidingChatu8(bubble, point));

  const openedAt = Date.now();
  ov.addEventListener('click', async (ev) => {
    if (ev.target === ov) {
      if (Date.now() - openedAt > 320) closeStoryActionPopup();
      return;
    }
    const btn = ev.target?.closest?.('[data-sp-act]');
    if (!btn || !_activeCtx) return;
    ev.preventDefault();
    ev.stopPropagation();

    const act = btn.dataset.spAct;
    if (act === 'close') {
      closeStoryActionPopup();
      return;
    }
    if (act === 'stop-tts') {
      stopTtsPlayback();
      renderPopupContents(bubble);
      return;
    }
    if (act === 'play-line' || act === 'replay-line') {
      const idx = Number(btn.dataset.idx);
      const line = _activeCtx.lines?.[idx];
      if (!line || !line.text) return;
      const sp = line.speaker && line.speaker !== '角色' ? line.speaker : _activeCtx.overrideSpeaker;
      try {
        await playSingleTtsLine({
          uiKey: `popup:${_activeCtx.mesId}:${idx}`,
          text: line.text,
          speaker: sp,
          forceReplay: act === 'replay-line'
        });
      } catch (err) {
        _hooks.onToast?.(`语音播放失败：${err?.message || err}`, true);
      }
      renderPopupContents(bubble);
      return;
    }
    if (act === 'read-para') {
      const textToRead = _activeCtx.paragraphText;
      if (!textToRead) { _hooks.onToast?.('未检测到可朗读文本'); return; }
      const voiceLang = loadConfig().fishTts?.language || 'zh';
      try {
        await playSingleTtsLine({
          uiKey: `popup-para:${_activeCtx.mesId}:${voiceLang}`,
          text: textToRead,
          speaker: _activeCtx.overrideSpeaker || '',
          lang: voiceLang
        });
      } catch (err) {
        _hooks.onToast?.(`朗读失败：${err?.message || err}`, true);
      }
      renderPopupContents(bubble);
      return;
    }
    if (act === 'ai-extract-voice') {
      // Snapshot context into local variables so closing the floating popup NEVER interrupts or crashes the background API job!
      const targetMesId = _activeCtx.mesId;
      const floorSource = _activeCtx.pureFloorText || _activeCtx.fullText || _activeCtx.paragraphText;
      const overrideSpeaker = _activeCtx.overrideSpeaker;
      const voiceLang = loadConfig().fishTts?.language || 'zh';
      if (_extractingJobs.has(targetMesId)) {
        _hooks.onToast?.('本楼层正在后台拆解语音中，可先关闭弹窗，完成后自动插入正文…');
        return;
      }
      _extractingJobs.set(targetMesId, { startedAt: Date.now() });
      syncMesQuickBtnExtractingState(targetMesId);
      renderPopupContents(bubble);
      const langLabel = voiceLang === 'ja' ? '日语翻译配音' : (voiceLang === 'en' ? '英语翻译配音' : '中文原声');
      _hooks.onToast?.(`已启动后台单次 API 整楼拆解语音（${langLabel}，现在可以关闭弹窗，完成后按钮自动插到对应对话下方）…`);

      (async () => {
        try {
          const lines = await aiExtractDialogueFromParagraph(floorSource, overrideSpeaker, { language: voiceLang });
          if (!lines.length) {
            _hooks.onToast?.('这一楼纯正文中未识别出明确对白');
          } else {
            if (_activeCtx && _activeCtx.mesId === targetMesId) {
              _activeCtx.lines = lines;
            }
            const cfgNow = loadConfig();
            if (cfgNow.fishTts && !cfgNow.fishTts.enabled) {
              cfgNow.fishTts.enabled = true;
              saveConfig(cfgNow);
            }
            let writeRes = null;
            if (targetMesId >= 0) {
              try {
                writeRes = await writeExtractedTalkEmoToMessage(targetMesId, lines);
              } catch (we) {
                console.warn('[DarkPhone] writeExtractedTalkEmoToMessage error:', we);
              }
            }
            if (writeRes && writeRes.inserted > 0) {
              _hooks.onToast?.(`✅ 本楼语音拆解完成！已将 ${lines.length} 句对白按钮插到对应对话段落下方（定位 ${writeRes.matchedCount}/${writeRes.inserted} 处）`);
            } else {
              _hooks.onToast?.(`✅ 本楼语音拆解完成，共 ${lines.length} 句纯正文对白！`);
            }
          }
        } catch (err) {
          _hooks.onToast?.(`AI 拆解本楼对白失败：${err?.message || err}`, true);
        } finally {
          _extractingJobs.delete(targetMesId);
          syncMesQuickBtnExtractingState(targetMesId);
          const liveBubble = document.getElementById('dp-story-popup');
          if (liveBubble && _activeCtx && _activeCtx.mesId === targetMesId) {
            renderPopupContents(liveBubble);
          }
        }
      })();
      return;
    }
    if (act === 'gen-image') {
      const snap = { ..._activeCtx };
      closeStoryActionPopup();
      _hooks.onGenerateStoryImage?.(snap);
      return;
    }
    if (act === 'to-comic') {
      const mesId = _activeCtx.mesId;
      closeStoryActionPopup();
      _hooks.onOpenComicFromMes?.(mesId);
      return;
    }
    if (act === 'open-wechat') {
      const sp = _activeCtx.overrideSpeaker || _activeCtx.primarySpeaker || '';
      closeStoryActionPopup();
      _hooks.onOpenWechat?.(sp);
      return;
    }
    if (act === 'open-archive') {
      const sp = _activeCtx.overrideSpeaker || _activeCtx.primarySpeaker || '';
      closeStoryActionPopup();
      if (sp) _hooks.onOpenArchiveChar?.(sp);
      else _hooks.onOpenTtsSettings?.();
    }
  });

  bubble.addEventListener('change', (ev) => {
    if (ev.target?.id === 'dp-sp-speaker-sel' && _activeCtx) {
      _activeCtx.overrideSpeaker = ev.target.value || '';
      renderPopupContents(bubble);
      return;
    }
    if (ev.target?.id === 'dp-sp-lang-sel' && _activeCtx) {
      const nextLang = ['zh', 'ja', 'en'].includes(ev.target.value) ? ev.target.value : 'zh';
      const cfg = loadConfig();
      cfg.fishTts = { ...(cfg.fishTts || {}), language: nextLang };
      saveConfig(cfg);
      _hooks.onToast?.(
        nextLang === 'ja'
          ? '已切为【日语配音】：点播、朗读或 AI 拆解将自动把中文对白译成日语语音'
          : (nextLang === 'en'
            ? '已切为【英语配音】：点播、朗读或 AI 拆解将自动把中文对白译成英语语音'
            : '已切为【中文原声】')
      );
      renderPopupContents(bubble);
    }
  });
}

export function refreshMessageQuickButtons() {
  if (typeof document === 'undefined') return;
  const spCfg = loadConfig().storyPopup || {};
  const chatEl = document.getElementById('chat');
  if (!chatEl) return;

  if (!spCfg.enabled || spCfg.showMsgButton === false) {
    chatEl.querySelectorAll('.dp-mes-quick-btn').forEach(n => n.remove());
    return;
  }

  for (const mesEl of chatEl.querySelectorAll('.mes[mesid]')) {
    if (mesEl.getAttribute('is_user') === 'true') continue;
    const targetHost = mesEl.querySelector('.mes_buttons') || mesEl.querySelector('.name_text')?.parentElement;
    if (!targetHost || targetHost.querySelector('.dp-mes-quick-btn')) continue;
    const mesIdNum = Number(mesEl.getAttribute('mesid'));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dp-mes-quick-btn';
    btn.dataset.dpNoTrigger = '1';
    if (_extractingJobs.has(mesIdNum)) {
      btn.title = '正在后台拆解本楼正文台词并写入段落语音按钮（可正常浏览正文，完成后自动插入）';
      btn.textContent = '⏳ 语音拆解中…';
    } else {
      btn.title = '打开 DarkPhone 正文快捷窗（正文生语音 / 正文生图 / 微信 / 档案，与三击完全不冲突）';
      btn.textContent = '📱 暗网';
    }
    targetHost.appendChild(btn);
  }
}

export function installStoryActionPopup(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  if (typeof document === 'undefined') return;

  if (!_installed) {
    _installed = true;

    subscribeTtsPlayState(() => {
      const bubble = document.getElementById('dp-story-popup');
      if (bubble && _activeCtx) renderPopupContents(bubble);
    });

    // 1. Dedicated <button> click (100% excluded by st-chatu8)
    document.addEventListener('click', (ev) => {
      const qBtn = ev.target?.closest?.('.dp-mes-quick-btn');
      if (qBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const mesEl = qBtn.closest('.mes[mesid]');
        if (mesEl) {
          const r = qBtn.getBoundingClientRect();
          showStoryActionPopup(mesEl, mesEl.querySelector('.mes_text'), { x: r.left, y: r.bottom + 4 });
        }
        return;
      }

      // Desktop Alt+Click or Ctrl+Click (never conflicts with dblclick)
      const spCfg = loadConfig().storyPopup || {};
      if (spCfg.enabled !== false && spCfg.altClick !== false && (ev.altKey || ev.ctrlKey)) {
        const mesText = ev.target?.closest?.('.mes[mesid] .mes_text');
        if (!mesText || isExcludedEl(ev.target)) return;
        ev.preventDefault();
        ev.stopPropagation();
        const mesEl = mesText.closest('.mes[mesid]');
        showStoryActionPopup(mesEl, ev.target, { x: ev.clientX, y: ev.clientY });
      }
    }, true);

    // 2. Stationary Long-Press on .mes_text (>=900ms, auto-cancels if user is selecting text for copy/paste)
    let lpTimer = null;
    let lpStart = null;
    let lpTarget = null;
    let lpStartSel = '';
    const clearLp = () => {
      if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
      lpStart = null;
      lpTarget = null;
      lpStartSel = '';
    };

    document.addEventListener('selectionchange', () => {
      if (!lpTimer) return;
      try {
        const curSel = window.getSelection ? window.getSelection().toString() : '';
        if (curSel && curSel !== lpStartSel) clearLp();
      } catch {}
    });

    document.addEventListener('pointerdown', (ev) => {
      const spCfg = loadConfig().storyPopup || {};
      if (spCfg.enabled === false) return;
      if (ev.button && ev.button !== 0) return;
      const mesText = ev.target?.closest?.('.mes[mesid] .mes_text');
      if (!mesText || isExcludedEl(ev.target)) return;
      clearLp();
      try {
        lpStartSel = window.getSelection ? window.getSelection().toString() : '';
      } catch { lpStartSel = ''; }
      // If user already has text highlighted (copy/paste mode), don't hijack long-press
      if (lpStartSel && lpStartSel.trim().length > 0) return;
      lpStart = { x: ev.clientX, y: ev.clientY };
      lpTarget = { mesEl: mesText.closest('.mes[mesid]'), clickedEl: ev.target };
      const holdMs = Math.max(500, Math.min(2000, Number(spCfg.longPressMs) || 900));
      lpTimer = setTimeout(() => {
        const snap = lpTarget;
        const pt = lpStart;
        clearLp();
        if (!snap?.mesEl) return;
        try {
          const curSel = window.getSelection ? window.getSelection().toString().trim() : '';
          if (curSel.length > 0) return;
        } catch {}
        _suppressCtxUntil = Date.now() + 700;
        try { navigator.vibrate?.(16); } catch {}
        showStoryActionPopup(snap.mesEl, snap.clickedEl, pt);
      }, holdMs);
    }, { capture: true, passive: true });

    document.addEventListener('pointermove', (ev) => {
      if (!lpTimer || !lpStart) return;
      const dx = ev.clientX - lpStart.x;
      const dy = ev.clientY - lpStart.y;
      if (dx * dx + dy * dy > 144) clearLp();
    }, { capture: true, passive: true });

    document.addEventListener('pointerup', clearLp, { capture: true, passive: true });
    document.addEventListener('pointercancel', clearLp, { capture: true, passive: true });

    document.addEventListener('contextmenu', (ev) => {
      if (Date.now() < _suppressCtxUntil) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && _activeCtx) closeStoryActionPopup();
    });

    const chatEl = document.getElementById('chat');
    if (chatEl && typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(() => refreshMessageQuickButtons());
      obs.observe(chatEl, { childList: true });
    }
  }

  refreshMessageQuickButtons();
}
