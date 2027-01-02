// DarkPhone Comic Studio (暗网漫画台) — 漫画台 v1.3.1 NAI V5 电影分镜协议 + 全量世界书/MVU实时状态 + 智绘姬队列制图 + 独立全屏上下滚动漫读器

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS,
  getCachedImageUrl, getGalleryImage, preloadImageUrls, purgeImageReferences
} from './storage.js';
import { readMvuVars, getSTContext } from './mvu.js';
import { callDarknetLLM, streamDarknetLLM } from './llm.js';
import { enqueueChatu8Job, generateViaChatu8, detectChatu8Status, getChatu8ActivePresetInfo, listChatu8Presets, switchChatu8ActivePreset } from './chatu8.js';
import { collectUnifiedCharacters } from './apps_archive.js';
import { getDeduceModeState } from './apps_extra.js';
import { detectCharGenderMode } from './worldbook.js';

export const COMIC_STYLES = {
  chatu8_current: {
    id: 'chatu8_current',
    label: '直连智绘姬当前预设',
    positive: '',
    negative: ''
  },
  soft_round: {
    id: 'soft_round',
    label: '柔光圆润全彩',
    positive: 'artist:a20190422, 0.5::artist:simuyutou::, 1.2::artist:unajyudayo::, 0.5::artist:Zero Q 0q::, 1.8::masterpiece, best quality::, 1.3::2d anime::, 1.2::cel shaded anime characters::, year 2025, year 2026, amber tones, soft skin, bold linework, sharp focus',
    negative: '1.5::chibi::, blank page, logo, watermark, too many watermarks, reference, signature, artist name, dated, artistic error, scan artifacts, jpeg artifacts, aliasing, film grain, heavy film grain, dithering, chromatic aberration, digital dissolve, 3D, lowres, bad anatomy, bad hands, error, missing fingers, extra digits, fewer digits, worst quality, low quality, normal quality, blurry, malformed limbs, fused fingers, too many fingers, 3::simple illustration::, 2::artist collaboration::, censored'
  },
  bw_manga: {
    id: 'bw_manga',
    label: '日漫黑白网点',
    positive: 'artist:2015x127, 0.5::artist:du_nyak::, 0.5::artist:yujo_kei::, greyscale, monochrome, screentone, manga, bold linework, incredibly absurdres, very aesthetic, highres, masterpiece, best quality, amazing quality, best illustration',
    negative: '10::color::, colorful, vibrant colors, painted, watercolor, pastel, logo, watermark, too many watermarks, reference, signature, artist name, dated, chibi, artistic error, scan artifacts, jpeg artifacts, aliasing, chromatic aberration, digital dissolve, artist collaboration, mutated, mutation, deformed, distorted, disfigured, bad anatomy, bad face, ugly, bad limbs, bad hands, extra digits, fewer digits, fused fingers, worst quality, bad quality'
  },
  clean: {
    id: 'clean',
    label: '纯净无画师串',
    positive: 'masterpiece, best quality, 2d anime, comic, clean linework',
    negative: 'lowres, worst quality, bad quality, jpeg artifacts, very displeasing, artistic error, bad anatomy, bad hands, extra digits, fewer digits, logo, watermark, signature'
  },
  custom: {
    id: 'custom',
    label: '自定义画风',
    positive: '',
    negative: 'lowres, worst quality, bad quality, jpeg artifacts, artistic error, bad anatomy, bad hands, watermark, signature'
  }
};

export const COMIC_GENRES = {
  eromanga: {
    id: 'eromanga',
    label: '本子肉感',
    hint: "【分镜流派：本子肉感（溢れて水となる/同人誌文法）】每页必设一处核心主画格呈现完整体位与肢体纠缠，并在边角嵌入极近特写小格（close-up, cut-in）聚焦敏感接触或失神阿黑颜；边框顺应身体曲线作动态斜切（The panel border follows the curve of the character's body.）；格内多用无气泡手写拟音字渲染水声、肉体碰撞声与娇喘。"
  },
  shounen: {
    id: 'shounen',
    label: '少年热血',
    hint: '【分镜流派：少年热血动作】核心动势格显著扩大占半页以上，相邻画格采用大角度不规则斜切边框强对撞，高频使用 motion lines, speed lines, emphasis lines 强化爆发力与速度感。'
  },
  '4koma': {
    id: '4koma',
    label: '经典四格',
    hint: '【分镜流派：经典四格】严格按垂直四格起承转结排列（four-panel vertical strip），等宽矩形黑框，节奏明快反差强烈。'
  },
  seinen: {
    id: 'seinen',
    label: '悬疑推理',
    hint: '【分镜流派：青年悬疑】多用宽画幅横向长视线格，节奏凝重克制，多层级微表情与眼神阴影特写（close-up, shaded face），制造屏息压迫感。'
  },
  shoujo: {
    id: 'shoujo',
    label: '恋爱少女',
    hint: '【分镜流派：华丽恋爱少女】画格边框融合花卉、蔓藤、羽毛、星屑与蕾丝装饰（ornate border, lace border, falling petals），人物可适度溢出画格（outside border），情绪高点使用无框柔光满版格。'
  }
};

export const COMIC_SIZES = [
  { id: '832x1216', w: 832, h: 1216, label: '竖版标准 (832×1216)' },
  { id: '1024x1536', w: 1024, h: 1536, label: '竖版大图 (1024×1536)' },
  { id: '1216x832', w: 1216, h: 832, label: '横版跨页 (1216×832)' },
  { id: '1024x1024', w: 1024, h: 1024, label: '方形画幅 (1024×1024)' }
];

export function getComicDraft(stArg = null) {
  const st = stArg || loadPhoneState();
  const d = st.comicDraft && typeof st.comicDraft === 'object' ? st.comicDraft : {};
  const rawPages = Number(d.pages);
  const safePages = Number.isFinite(rawPages) && rawPages >= 1 ? Math.floor(rawPages) : 2;
  const rawCtx = Number(d.ctxCount);
  const safeCtx = Number.isFinite(rawCtx) && rawCtx >= 1 ? Math.floor(rawCtx) : 1;
  const fmt = (d.formatMode === 'chatu8_roles' || d.formatMode === 'pipe') ? 'chatu8_roles' : 'unified';
  return {
    script: String(d.script || ''),
    genre: COMIC_GENRES[d.genre] ? d.genre : 'eromanga',
    color: d.color === 'mono' ? 'mono' : 'full',
    rating: d.rating === 'sfw' ? 'sfw' : 'nsfw',
    pages: safePages,
    lang: d.lang === 'ja' ? 'ja' : 'zh',
    styleId: COMIC_STYLES[d.styleId] ? d.styleId : 'chatu8_current',
    size: COMIC_SIZES.some(x => x.id === d.size) ? d.size : '832x1216',
    formatMode: fmt,
    ctxCount: safeCtx,
    selectedChars: Array.isArray(d.selectedChars) ? d.selectedChars.filter(Boolean) : [],
    excludedChars: Array.isArray(d.excludedChars) ? d.excludedChars.filter(Boolean) : [],
    selectedAiFloors: Array.isArray(d.selectedAiFloors) ? d.selectedAiFloors.map(Number).filter(n => Number.isInteger(n) && n >= 1) : [],
    activeEpisodeId: String(d.activeEpisodeId || ''),
    customPos: String(d.customPos || ''),
    customNeg: String(d.customNeg || ''),
    charLockEnabled: d.charLockEnabled !== false,
    charLocks: (d.charLocks && typeof d.charLocks === 'object') ? d.charLocks : {}
  };
}

export function saveComicDraft(patch = {}, opts = {}) {
  const st = loadPhoneState();
  const cur = getComicDraft(st);
  st.comicDraft = { ...cur, ...patch };
  savePhoneState(st, opts);
  return st.comicDraft;
}

const PROSE_UNWRAP_TAGS = new Set([
  'story', 'content', 'main', 'prose', 'narrative', 'body', 'chapter', 'output', 'response', 'reply', 'text',
  'p', 'span', 'b', 'i', 'em', 'strong', 'u', 's', 'del', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'ruby', 'rt', 'rp', 'font', 'mark', 'small', 'sub', 'sup', 'q'
]);

export function extractPureAiStoryText(raw) {
  let s = String(raw || '').replace(/\r\n?/g, '\n');
  // 1. Strip HTML comments, comic-page divs, history markers, self-closing placeholders
  s = s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<div\s+class="(?:custom-)?n5c-page"[\s\S]*?<\/div>/gi, '')
    .replace(/<StatusPlaceHolder\s*\/?>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\[\[N5C_HISTORY_[^\]]*\]\]/g, '');
  // 2. Iteratively strip ALL paired non-prose XML/pseudo-XML blocks (including <konatan_planning~>, <tucao>, <think>, <UpdateVariable>, <status>, <details>, etc.)
  //    while unwrapping harmless prose/formatting wrappers like <story>, <content>, <p>, <i>
  for (let pass = 0; pass < 8; pass++) {
    const prev = s;
    s = s.replace(/<([A-Za-z0-9_\u4e00-\u9fff~.:-]+)(?:\s[^<>]*)?>([\s\S]*?)<\/\1\s*>/g, (_full, tagName, inner) => {
      const low = String(tagName || '').toLowerCase();
      if (PROSE_UNWRAP_TAGS.has(low)) return inner;
      return '';
    });
    if (s === prev) break;
  }
  // 3. Strip orphan leading reasoning/planning block when model omitted opening tag (e.g. ... </think> or ... </konatan_planning~>)
  const orphanEnd = s.match(/^([\s\S]*?)<\/(?:think|thinking|thought|thoughts|reasoning|cot|plan|planning|analysis|tucao|[A-Za-z0-9_~.-]*(?:think|plan|cot|tucao|reason|meta)[A-Za-z0-9_~.-]*)\s*>/i);
  if (orphanEnd) s = s.slice(orphanEnd[0].length);
  // 4. Strip unclosed trailing reasoning/planning/status tags if truncated
  s = s.replace(/<(?:think|thinking|thought|thoughts|reasoning|cot|plan|planning|analysis|tucao|UpdateVariable|status|details|[A-Za-z0-9_~.-]*(?:think|plan|cot|tucao|reason)[A-Za-z0-9_~.-]*)\b[^>]*>[\s\S]*$/i, '');
  // 5. Strip fenced MVU JSON-patch / YAML variable update code blocks if leaked outside tags
  s = s
    .replace(/```(?:json|json_patch|yaml|yml)?\s*\n[\s\S]*?(?:stat_data|UpdateVariable|\"op\"\s*:\s*\"(?:replace|add|remove)\")[\s\S]*?```/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s;
}

export function listAvailableAiStoryTurns() {
  const ctx = getSTContext();
  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  const out = [];
  for (let i = 0; i < chat.length; i++) {
    const m = chat[i];
    if (!m || m.is_user || m.is_system || typeof m.mes !== 'string') continue;
    const clean = extractPureAiStoryText(m.mes);
    if (!clean) continue;
    out.push({
      floor: i + 1,
      speaker: String(m.name || ctx?.name2 || 'AI'),
      text: clean,
      chars: clean.length,
      preview: clean.replace(/\s+/g, ' ').slice(0, 68)
    });
  }
  return out;
}

export function matchComicCharsInText(allChars, text) {
  const hay = String(text || '');
  if (!hay) return [];
  const hits = [];
  for (const c of allChars || []) {
    if (!c || !c.name) continue;
    if (hay.includes(c.name)) hits.push(c.name);
  }
  return hits;
}

function applyAiTurnsToComicDraft(pickedTurns, extraPatch = {}) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const ordered = [...pickedTurns].sort((a, b) => a.floor - b.floor);
  const script = ordered.length === 1
    ? ordered[0].text
    : ordered.map((t, idx) => '=== AI 正文第 ' + (idx + 1) + ' 轮（#' + t.floor + '楼）===\n' + t.text).join('\n\n');
  const allChars = collectUnifiedCharacters();
  const detected = matchComicCharsInText(allChars, script).slice(0, 16);
  const nextChars = detected.length ? detected : (draft.selectedChars || []);
  const selectedAiFloors = ordered.map(t => t.floor);
  saveComicDraft({ script, selectedChars: nextChars, excludedChars: [], selectedAiFloors, ...extraPatch });
  return { count: ordered.length, totalChars: script.length, detected, floors: selectedAiFloors };
}

export function loadSelectedAiTurnsIntoComicDraft(floors = []) {
  const all = listAvailableAiStoryTurns();
  if (!all.length) throw new Error('未在当前聊天中找到可用的 AI 正文楼层');
  const want = new Set((floors || []).map(Number).filter(n => Number.isInteger(n) && n >= 1));
  const picked = all.filter(t => want.has(t.floor));
  if (!picked.length) throw new Error('请至少勾选 1 轮 AI 正文');
  return applyAiTurnsToComicDraft(picked);
}

export function loadRecentChatIntoComicDraft(countArg = null) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const rawCnt = Number(countArg ?? draft.ctxCount);
  const count = Number.isFinite(rawCnt) && rawCnt >= 1 ? Math.floor(rawCnt) : 1;
  const all = listAvailableAiStoryTurns();
  if (!all.length) throw new Error('未在当前聊天中找到可用的 AI 正文楼层');
  const picked = all.slice(-count);
  return applyAiTurnsToComicDraft(picked, { ctxCount: count });
}

export function importDeduceStageToComic(mode, idx) {
  const st = loadPhoneState();
  const dState = getDeduceModeState(st, mode);
  const expanded = dState && dState.expanded;
  const stages = Array.isArray(expanded?.分段列表) ? expanded.分段列表 : [];
  const seg = stages[Number(idx) || 0];
  if (!seg) throw new Error('未找到对应的推演分幕细纲');

  const lines = [];
  if (expanded.细纲标题) lines.push('【剧本】' + expanded.细纲标题);
  lines.push('【本幕】' + (seg.阶段名 || ('第' + (Number(idx) + 1) + '幕')));
  if (seg.场景锚点) lines.push('【场景时间】' + seg.场景锚点);
  if (seg.推进目标与所需物品) lines.push('【核心目标】' + seg.推进目标与所需物品);
  if (seg['120帧4K分拍细纲']) lines.push('\n【120帧分镜细纲】\n' + seg['120帧4K分拍细纲']);
  if (seg.行动指令版) lines.push('\n【角色行动与台词】\n' + seg.行动指令版);
  const script = lines.join('\n').trim();

  const allChars = collectUnifiedCharacters();
  const route = dState?.routesData?.推演路线?.[dState.activeRouteIdx] || null;
  const routeHit = route ? String(route.目标人物 || '') + ' ' + String(route.相关人物联动戏码 || '') : '';
  const detected = matchComicCharsInText(allChars, script + '\n' + routeHit).slice(0, 16);

  saveComicDraft({
    script,
    selectedChars: detected.length ? detected : getComicDraft(st).selectedChars,
    excludedChars: []
  });
  return { stageName: seg.阶段名 || ('第' + (Number(idx) + 1) + '幕'), detected };
}

/* --- Section Protocol Parser & NAI V5 Compiler (adapted from 漫画台 v1.3.1) --- */
export function parseImageSections(rawBody) {
  const data = { positionMode: 'auto', pageBase: '', pageNonChar: '', panels: [] };
  let curPanel = null;
  let curChar = null;
  let target = null;
  let buf = [];
  let hasPage = false;

  const flush = () => {
    if (target) target.obj[target.key] = buf.join('\n').trim();
    buf = [];
  };
  const begin = (obj, key) => { target = { obj, key }; };

  const lines = String(rawBody || '').replace(/\r\n?/g, '\n').split('\n');
  for (const line of lines) {
    const m = /^\s*@(page|panel|character|negative|non_character|position|center)\b(?:[ \t]+(.*?))?[ \t]*$/i.exec(line);
    if (!m) {
      if (target) buf.push(line);
      else if (line.trim()) {
        if (!hasPage) {
          hasPage = true;
          begin(data, 'pageBase');
          buf.push(line);
        }
      }
      continue;
    }
    flush();
    target = null;
    const kind = m[1].toLowerCase();
    const val = String(m[2] || '').trim();
    if (kind === 'position') {
      data.positionMode = val === 'manual' ? 'manual' : 'auto';
    } else if (kind === 'page') {
      hasPage = true;
      begin(data, 'pageBase');
    } else if (kind === 'panel') {
      if (!hasPage) hasPage = true;
      curPanel = { id: val || ('P' + (data.panels.length + 1)), desc: '', nonChar: '', characters: [] };
      data.panels.push(curPanel);
      curChar = null;
      begin(curPanel, 'desc');
    } else if (kind === 'character') {
      if (!curPanel) {
        curPanel = { id: 'P' + (data.panels.length + 1), desc: '', nonChar: '', characters: [] };
        data.panels.push(curPanel);
      }
      curChar = { id: val || ('C' + (curPanel.characters.length + 1)), positive: '', negative: '', center: '' };
      curPanel.characters.push(curChar);
      begin(curChar, 'positive');
    } else if (kind === 'negative') {
      if (curChar) begin(curChar, 'negative');
    } else if (kind === 'non_character') {
      curChar = null;
      if (curPanel) begin(curPanel, 'nonChar');
      else begin(data, 'pageNonChar');
    } else if (kind === 'center') {
      if (curChar && val) curChar.center = val;
    }
  }
  flush();
  return data;
}

function sanitizeComicBubbleText(rawText, lang = 'zh') {
  let t = String(rawText || '').trim();
  if (!t) return '';
  // Strip leaked English layout/bubble/panel sentences or direction tags after Text:
  t = t
    .replace(/\b(?:This is (?:the |a )?[A-Za-z0-9\s,'"\-]*(?:panel|page)[A-Za-z0-9\s,'"\-]*\.?)/gi, '')
    .replace(/\b(?:The (?:speech|thought) bubble[A-Za-z0-9\s,'"\-]*\.?)/gi, '')
    .replace(/\b(?:speech bubble|thought bubble|narration|sound effects|full color|monochrome|greyscale|screentone)\b/gi, '')
    .replace(/(?:縦書き|横書き|見開きページ)/g, '')
    .replace(/^\s*[「『"“]|["”」』]\s*$/g, '');
  if (lang === 'zh') {
    // Remove stray English clauses >= 4 Latin words inside Chinese dialogue/narration
    t = t.replace(/(?:[A-Za-z][A-Za-z,'\-]*\s+){3,}[A-Za-z][A-Za-z,'\-.!?]*/g, '').trim();
  }
  return t.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function splitCaptionText(val, lang = 'zh') {
  const s = String(val || '').trim();
  const m = /\bText[ \t]*[:：]/i.exec(s);
  if (!m) return { visual: s, text: '' };
  return {
    visual: s.slice(0, m.index).replace(/[,，\s]+$/, '').trim(),
    text: sanitizeComicBubbleText(s.slice(m.index + m[0].length), lang)
  };
}

export function compileComicPage(rawImageBlock, cfgArg = null) {
  const draft = cfgArg || getComicDraft();
  const lang = draft.lang || 'zh';
  const useChatu8Current = draft.styleId === 'chatu8_current';
  const style = COMIC_STYLES[draft.styleId] || COMIC_STYLES.chatu8_current;
  const stylePos = useChatu8Current ? '' : (draft.styleId === 'custom' ? draft.customPos.trim() : style.positive);
  const styleNeg = useChatu8Current
    ? ''
    : ((draft.styleId === 'custom' ? draft.customNeg.trim() : style.negative) || COMIC_STYLES.clean.negative);

  const parsed = parseImageSections(rawImageBlock);
  const allTexts = [];
  const nonCharTexts = [];
  const charSlots = [];
  const baseVisuals = [];
  const unifiedVisuals = [];

  if (stylePos) { baseVisuals.push(stylePos); unifiedVisuals.push(stylePos); }
  if (draft.color === 'mono' && !/monochrome/i.test(stylePos)) {
    baseVisuals.push('monochrome, greyscale, screentone');
    unifiedVisuals.push('monochrome, greyscale, screentone');
  } else if (draft.color === 'full' && !/full color/i.test(parsed.pageBase)) {
    baseVisuals.push('full color');
    unifiedVisuals.push('full color');
  }

  const pgBase = splitCaptionText(parsed.pageBase, lang);
  if (pgBase.visual) { baseVisuals.push(pgBase.visual); unifiedVisuals.push(pgBase.visual); }
  if (pgBase.text) { allTexts.push(pgBase.text); nonCharTexts.push(pgBase.text); }

  const pgNon = splitCaptionText(parsed.pageNonChar, lang);
  if (pgNon.visual) { baseVisuals.push(pgNon.visual); unifiedVisuals.push(pgNon.visual); }
  if (pgNon.text) { allTexts.push(pgNon.text); nonCharTexts.push(pgNon.text); }

  for (const p of parsed.panels) {
    const pd = splitCaptionText(p.desc, lang);
    const pn = splitCaptionText(p.nonChar, lang);
    if (pd.visual) { baseVisuals.push(pd.visual); unifiedVisuals.push(pd.visual); }
    if (pd.text) { allTexts.push(pd.text); nonCharTexts.push(pd.text); }
    if (pn.visual) { baseVisuals.push(pn.visual); unifiedVisuals.push(pn.visual); }
    if (pn.text) { allTexts.push(pn.text); nonCharTexts.push(pn.text); }

    for (const c of p.characters) {
      const cp = splitCaptionText(c.positive, lang);
      if (cp.visual) {
        unifiedVisuals.push(cp.visual);
        const slotLine = cp.text ? (cp.visual + '\nText: ' + cp.text) : cp.visual;
        charSlots.push({ positive: slotLine, negative: c.negative || '', center: c.center || '' });
      }
      if (cp.text) allTexts.push(cp.text);
    }
  }

  if (!parsed.panels.length && !pgBase.visual) {
    const cleanRaw = String(rawImageBlock || '').replace(/^@(?:page|panel|character|negative|non_character|position|center)\b.*$/gim, '').trim();
    const compiledPrompt = [stylePos, cleanRaw].filter(Boolean).join(', ');
    return {
      compiledPrompt,
      compiledNegative: styleNeg,
      panelCount: 1,
      charCount: 0,
      textPreview: ''
    };
  }

  // Sanitize semicolons for st-chatu8 Scene Composition / Character N Prompt parser
  const noSemi = (t) => String(t || '').replace(/;/g, ',').trim();
  let compiledPrompt = '';
  let compiledNegative = styleNeg;
  const dedupeTags = (arr) => {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const k = String(item || '').replace(/[,，\s]+$/, '').trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
    return out;
  };

  if ((draft.formatMode === 'chatu8_roles' || draft.formatMode === 'pipe') && (charSlots.length > 0 || nonCharTexts.length > 0)) {
    // Native st-chatu8 NovelAI V5 multi-slot syntax (Divide_roles -> v4_prompt.caption.char_captions)
    const c8Info = getChatu8ActivePresetInfo();
    const hasTrailingAppend = !!(c8Info.connected && (c8Info.aqt || c8Info.fixedPromptEnd));
    let sceneBlock = noSemi(dedupeTags(baseVisuals).join(', '));
    const slotsToEmit = charSlots.slice(0, 6);
    if (nonCharTexts.length) {
      if (hasTrailingAppend && slotsToEmit.length < 6) {
        // Keep narration Text: out of Scene Composition so st-chatu8's AQT ('no text') / fixedPrompt_end never bleeds into narration!
        slotsToEmit.push({
          positive: 'narration, speech bubble, ' + (lang === 'ja' ? 'japanese text' : 'chinese text') + ', 横書き\nText: ' + nonCharTexts.join('\n\n'),
          negative: '',
          center: '0.5,0.12'
        });
      } else {
        sceneBlock = sceneBlock + '\nText: ' + noSemi(nonCharTexts.join('\n\n'));
      }
    }
    const lines = ['Scene Composition: ' + sceneBlock + ';'];
    slotsToEmit.forEach((s, idx) => {
      const num = idx + 1;
      const centerStr = s.center ? (' | centers: [' + noSemi(s.center) + ']') : '';
      lines.push('Character ' + num + ' Prompt: ' + noSemi(s.positive) + centerStr + ';');
      if (s.negative) lines.push('Character ' + num + ' UC: ' + noSemi(s.negative) + ';');
    });
    compiledPrompt = lines.join('\n');
  } else {
    // CRITICAL for NAI V5: ALL visual tags MUST precede the single trailing Text: block, NEVER put English visuals after Text:!
    const visualStr = dedupeTags(unifiedVisuals).join(', ');
    const textTail = allTexts.length ? ('\nText: ' + allTexts.join('\n\n')) : '';
    compiledPrompt = visualStr + textTail;
  }

  return {
    compiledPrompt,
    compiledNegative,
    panelCount: Math.max(1, parsed.panels.length),
    charCount: charSlots.length,
    textPreview: allTexts.slice(0, 6).join(' / ')
  };
}

export function parseComicReply(rawText, draftCfg = null) {
  const txt = String(rawText || '');
  const thinkM = txt.match(/<thinking>([\s\S]*?)<\/thinking>/i);
  const thinking = thinkM ? thinkM[1].trim() : '';

  const plans = [];
  for (const m of txt.matchAll(/<comic_plan>([\s\S]*?)<\/comic_plan>/gi)) {
    plans.push(m[1].trim());
  }

  const rawImages = [];
  for (const m of txt.matchAll(/<image>([\s\S]*?)<\/image>/gi)) {
    rawImages.push(m[1].trim());
  }

  if (!rawImages.length && /@page\b/i.test(txt)) {
    const chunks = txt.split(/(?=(?:@position\s+(?:manual|auto)\s*\n)?@page\b)/i).filter(s => /@page\b/i.test(s));
    for (const c of chunks) rawImages.push(c.trim());
  }

  const cfg = draftCfg || getComicDraft();
  const pages = rawImages.map((rawBlock, idx) => {
    const compiled = compileComicPage(rawBlock, cfg);
    return {
      pageNo: idx + 1,
      plan: plans[idx] || '',
      rawImageBlock: rawBlock,
      compiledPrompt: compiled.compiledPrompt,
      compiledNegative: compiled.compiledNegative,
      panelCount: compiled.panelCount,
      charCount: compiled.charCount,
      textPreview: compiled.textPreview,
      imgId: '',
      variants: [],
      activeVarIdx: 0,
      status: 'pending'
    };
  });

  return { thinking, pages };
}

/* --- Multi-Preset & Multi-Redraw Variant Helpers --- */
export function resolveCurrentComicPresetMeta(draftArg = null) {
  const draft = draftArg || getComicDraft();
  if (draft.styleId === 'chatu8_current') {
    const info = getChatu8ActivePresetInfo();
    const name = (info.connected && info.presetName) ? info.presetName : '默认';
    return {
      presetKey: 'chatu8:' + name,
      presetLabel: '智绘姬·' + name,
      styleId: 'chatu8_current',
      formatMode: draft.formatMode
    };
  }
  const stObj = COMIC_STYLES[draft.styleId] || COMIC_STYLES.clean;
  return {
    presetKey: 'style:' + stObj.id,
    presetLabel: stObj.label,
    styleId: stObj.id,
    formatMode: draft.formatMode
  };
}

export function normalizeComicPageVariants(pg, ep = null) {
  if (!pg || typeof pg !== 'object') return [];
  if (!Array.isArray(pg.variants)) pg.variants = [];
  if (pg.imgId && !pg.variants.some(v => v && v.imgId === pg.imgId)) {
    const fallbackKey = ep?.styleId === 'chatu8_current' ? 'chatu8:默认' : ('style:' + (ep?.styleId || 'soft_round'));
    const fallbackLabel = ep?.styleId === 'chatu8_current' ? '智绘姬·默认' : ((COMIC_STYLES[ep?.styleId] || {}).label || '默认画风');
    pg.variants.unshift({
      imgId: pg.imgId,
      presetKey: fallbackKey,
      presetLabel: fallbackLabel,
      styleId: ep?.styleId || 'chatu8_current',
      formatMode: ep?.formatMode || 'unified',
      ts: ep?.createdAt || Date.now()
    });
  }
  pg.variants = pg.variants.filter(v => v && v.imgId);
  if (!pg.variants.length) {
    pg.activeVarIdx = 0;
    pg.imgId = '';
  } else {
    const idx = Number.isInteger(pg.activeVarIdx) ? pg.activeVarIdx : (pg.variants.length - 1);
    pg.activeVarIdx = Math.max(0, Math.min(pg.variants.length - 1, idx));
    pg.imgId = pg.variants[pg.activeVarIdx].imgId;
  }
  return pg.variants;
}

export function collectEpisodePresetSets(ep) {
  if (!ep || !Array.isArray(ep.pages)) return [];
  const map = new Map();
  ep.pages.forEach((pg, pageIdx) => {
    const vars = normalizeComicPageVariants(pg, ep);
    for (const v of vars) {
      const key = String(v.presetKey || 'default');
      if (!map.has(key)) {
        map.set(key, {
          presetKey: key,
          presetLabel: String(v.presetLabel || key),
          pageSet: new Set(),
          totalVariants: 0,
          firstTs: Number(v.ts) || 0
        });
      }
      const rec = map.get(key);
      rec.pageSet.add(pageIdx);
      rec.totalVariants++;
      if (v.ts && (!rec.firstTs || v.ts < rec.firstTs)) rec.firstTs = v.ts;
    }
  });
  return [...map.values()]
    .map(r => ({ presetKey: r.presetKey, presetLabel: r.presetLabel, pageCount: r.pageSet.size, totalVariants: r.totalVariants, firstTs: r.firstTs }))
    .sort((a, b) => a.firstTs - b.firstTs);
}

export function getActiveEpisodePresetKey(ep) {
  if (!ep || !Array.isArray(ep.pages)) return '';
  const counts = new Map();
  for (const pg of ep.pages) {
    const vars = normalizeComicPageVariants(pg, ep);
    const cur = vars[pg.activeVarIdx];
    if (cur && cur.presetKey) counts.set(cur.presetKey, (counts.get(cur.presetKey) || 0) + 1);
  }
  if (ep.activePresetKey && counts.has(ep.activePresetKey)) return ep.activePresetKey;
  let bestKey = '', bestN = 0;
  for (const [k, n] of counts.entries()) {
    if (n > bestN) { bestKey = k; bestN = n; }
  }
  return bestKey;
}

export function switchEpisodePresetSet(episodeId, presetKey) {
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  if (!ep || !Array.isArray(ep.pages)) return 0;
  let switched = 0;
  for (const pg of ep.pages) {
    const vars = normalizeComicPageVariants(pg, ep);
    let hit = -1;
    for (let i = vars.length - 1; i >= 0; i--) {
      if (vars[i] && vars[i].presetKey === presetKey) { hit = i; break; }
    }
    if (hit >= 0) {
      pg.activeVarIdx = hit;
      pg.imgId = vars[hit].imgId;
      switched++;
    }
  }
  ep.activePresetKey = presetKey;
  savePhoneState(st);
  return switched;
}

export function stepPageVariant(episodeId, pageIdx, delta) {
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  const pg = ep && ep.pages && ep.pages[pageIdx];
  if (!pg) return null;
  const vars = normalizeComicPageVariants(pg, ep);
  if (!vars.length) return null;
  const nextIdx = (pg.activeVarIdx + delta + vars.length) % vars.length;
  pg.activeVarIdx = nextIdx;
  pg.imgId = vars[nextIdx].imgId;
  savePhoneState(st);
  return vars[nextIdx];
}

function validField(v) {
  const s = String(v ?? '').trim();
  return (s && s !== '待初始化' && s !== '无' && s !== '未初始化') ? s : '';
}

const COLOR_PATTERNS = [
  ['black', /(?:玄墨黛色|玄墨黛|玄墨|纯黑|乌黑|漆黑|墨黑|浓黑|深黑|黑白双色|墨发|黑发|乌发|黑亮|纯黑色|黑色|black\s*hair|dark\s*hair)/i],
  ['silver', /(?:霜月银|月光银|冰魄银|银白|雪白|铂银|纯白|象牙白|白银|月银|冰银|银紫|银发|白发|雪发|银色|白色|silver\s*hair|white\s*hair)/i],
  ['blonde', /(?:流霞金|香槟金|蜜糖金|鎏金|灿金|淡金|流金|浅金|金黄|蜜金|铂金|白金|缃叶|金发|金色|blonde\s*hair|golden\s*hair|yellow\s*hair)/i],
  ['pink', /(?:樱吹淡粉|绯樱粉|樱粉|蔷薇粉|玫瑰粉|桃粉|浅粉|淡粉|粉发|粉色|pink\s*hair|rose\s*hair)/i],
  ['red', /(?:朱绯赤色|朱绯赤|朱绯|绯赤|琥珀绯色|琥珀绯|深酒红|酒红|绯红|猩红|烈焰红|赤红|暗红|深红|正红|赤色|红发|赤发|绯发|红色|red\s*hair|crimson\s*hair|scarlet\s*hair)/i],
  ['purple', /(?:暮云紫|紫罗兰黑|烟紫灰|丁香紫|堇紫|深紫|浅紫|淡紫|薰衣草紫|紫罗兰|葡萄紫|紫发|紫色|purple\s*hair|violet\s*hair|lavender\s*hair)/i],
  ['green', /(?:翡翠碧绿|翡翠绿|祖母绿|苍翠绿|翠碧|翡翠|碧绿|翠绿|墨绿|薄荷绿|森林绿|深青绿|浅绿|嫩绿|草绿|松石绿|孔雀绿|湖光绿|青绿|青碧|绿发|绿色|green\s*hair|emerald\s*hair)/i],
  ['blue', /(?:碧落青色|碧落青|碧落|深海绀蓝|午夜蓝|雾霾蓝|蓝黑|绀蓝|藏蓝|深蓝|冰蓝|蔚蓝|宝蓝|天蓝|浅蓝|群青|苍蓝|青蓝|青色|蓝发|青发|蓝色|blue\s*hair|cyan\s*hair|aqua\s*hair)/i],
  ['brown', /(?:秋栗暖棕|焦糖栗|冷茶棕|黑茶色|浅栗色|栗色|栗木|棕黄色|棕黄|栗棕|深棕|暖棕|浅棕|茶棕|焦糖棕|奶茶棕|亚麻灰|亚麻|琥珀色|咖啡|棕发|栗发|茶发|深褐|棕色|褐色|brown\s*hair|chestnut\s*hair|brunette)/i],
  ['orange', /(?:琥珀橙|暖橘|珊瑚橘|橙红|橘红|金橘|蜜橘|橙发|橘发|橙色|橘色|orange\s*hair|ginger\s*hair)/i],
  ['gray', /(?:烟雨灰|雾灰|银灰|深灰|炭灰|青灰|灰发|灰色|grey\s*hair|gray\s*hair)/i]
];

const LIGHT_HAIR_COLORS = new Set(['silver', 'white', 'blonde', 'pink', 'orange']);

function matchEarliestColor(text) {
  const s = String(text || '');
  let bestCol = '';
  let bestPos = Infinity;
  for (const [col, re] of COLOR_PATTERNS) {
    const m = re.exec(s);
    if (m && m.index < bestPos) {
      bestPos = m.index;
      bestCol = col;
    }
  }
  return bestCol;
}

function stripHairNonHairNoise(text = '') {
  return String(text || '')
    .replace(/（[^（）]*）|\([^()]*\)/g, ' ')
    .replace(/(?:冷银|赤金|素银|紫金|鎏金|纯金|银白|红宝石|祖母绿|翡翠|珍珠|黄玉|琥珀|白金)?[^，,。；;·|]*(?:发夹|发簪|发钗|主簪|步摇|发带|额带|发箍|额饰|耳珰|耳钉|耳环|发饰|发卡|金约|眼镜|镜框|护目镜|墨镜|蝴蝶结|丝带|贝雷帽|礼帽|发冠)/g, ' ')
    .replace(/[^，,。；;·|]*(?:冷白|雪白|象牙白|冷粉白|瓷白|白皙|小麦|古铜|蜜桃|暖黄|肌肤|肤色|眼眸|美眸|双眸|眼瞳|凤眸|丹凤眼|杏眼|桃花眼|瞳色|眸色|双唇|嘴唇)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHairMainPhrase(faceHair = '') {
  const s = validField(faceHair);
  if (!s) return '';
  // Structured Archive/MVU summary: isolate `发型:...` and `发:...`
  const structuredHair = s.match(/(?:^|[·｜|\s])发[:：]\s*([^·｜|\n]+)/);
  const structuredStyle = s.match(/(?:^|[·｜|\s])发型[:：]\s*([^·｜|\n]+)/);
  if (structuredHair || structuredStyle) {
    return [structuredStyle ? structuredStyle[1] : '', structuredHair ? structuredHair[1] : ''].filter(Boolean).join(' ').replace(/（[^（）]*）|\([^()]*\)/g, '').trim();
  }
  const raw = s.split(/[；;。]/)[0] || '';
  // Cut parenthetical notes & trailing accessory/wearing clauses so hairpin/ribbon colors never confuse hair color
  const noParens = raw.replace(/（[^（）]*）|\([^()]*\)/g, '');
  const headCut = noParens.split(/，\s*(?:平日|日常|工作时|通常|头顶|头上|搭配|并用|并插|满插|横插|插一|发侧|两侧|部分发丝|生着一张|有着一张|标准|五官|眉眼|一双|配一双)/)[0] || noParens;
  return headCut.trim();
}

export function inferHairColorEn(primaryText = '', fallbackFaceHair = '', fallbackNaiPrompt = '') {
  const p = validField(primaryText);
  if (p) {
    const pNoCraft = p.replace(/(?:带|夹杂|配|伴|缀有?|挑染|内层染?|挂耳染|发尾(?:挑染|渐变|过渡为?|染))[^，,。；;）)]*/g, '');
    const hit = matchEarliestColor(pNoCraft) || matchEarliestColor(p);
    if (hit) return hit;
    const pRoot = pNoCraft.match(/[\u4e00-\u9fa5]{0,4}(绿|翠|碧|青|蓝|紫|粉|红|绯|赤|金|银|白|黑|棕|褐|栗|灰|橘|橙)/);
    if (pRoot) {
      const rootMap = {
        '绿': 'green', '翠': 'green', '碧': 'green', '青': 'blue',
        '蓝': 'blue', '紫': 'purple', '粉': 'pink', '红': 'red', '绯': 'red', '赤': 'red',
        '金': 'blonde', '银': 'silver', '白': 'silver', '黑': 'black',
        '棕': 'brown', '褐': 'brown', '栗': 'brown', '灰': 'gray', '橘': 'orange', '橙': 'orange'
      };
      if (rootMap[pRoot[1]]) return rootMap[pRoot[1]];
    }
  }
  const hairClause = stripHairNonHairNoise(extractHairMainPhrase(fallbackFaceHair));
  if (hairClause) {
    const stripped = hairClause
      .replace(/(?:发尾(?:自然)?(?:过渡为|渐变(?:为|成)?|挑染|染成?)[^，,的\s]{1,12})/g, '')
      .replace(/(?:(?:带|夹杂|配|缀有?)[^，,的]{1,14}(?:挑染|内层染|挂耳染|渐变|双色))/g, '')
      .replace(/(?:内层|挂耳|耳侧|刘海|局部)(?:挑染|染有?)[^，,的]{1,10}/g, '');
    // Explicit 'X发' anchor with negative lookahead so '银发夹'/'金发带' NEVER match as '银发'/'金发'!
    const explicitHairMatch = stripped.match(/(?:翡翠碧绿|翡翠绿|祖母绿|苍翠绿|翠碧|碧绿|翠绿|墨绿|薄荷绿|深青绿|玄墨黛|朱绯赤|碧落青|深海绀蓝|霜月银|月光银|冰魄银|流霞金|香槟金|蜜糖金|绯樱粉|樱吹淡粉|秋栗暖棕|焦糖栗|冷茶棕|暮云紫|烟雨灰|纯黑|乌黑|漆黑|墨黑|浓黑|深黑|墨|银白|雪白|铂银|纯白|银紫|淡金|流金|浅金|金黄|蜜金|铂金|樱粉|桃粉|浅粉|酒红|绯红|赤红|深紫|浅紫|淡紫|绀蓝|冰蓝|蔚蓝|深蓝|浅蓝|浅栗|栗木|栗棕|深棕|浅棕|茶棕|亚麻|暖橘|银灰|[黑白金粉红紫蓝绿翠碧青棕栗茶橙橘灰银])(?:色|色调)?(?:的)?(?:及腰|及臀|及肩|过肩|齐腰|浓密|柔顺|丰盈|华丽|蓬松|超长|长直|长卷|短直|短卷|波浪|微卷|大波浪|双马尾|马尾|长|短)?发(?!夹|簪|钗|带|饰|冠|圈|绳|卡|箍|丝)/i);
    if (explicitHairMatch) {
      const hit = matchEarliestColor(explicitHairMatch[0]);
      if (hit) return hit;
    }
    const directHit = matchEarliestColor(stripped) || matchEarliestColor(hairClause);
    if (directHit) return directHit;
    const compM = stripped.match(/[\u4e00-\u9fa5]{1,4}(绿|翠|碧|青|蓝|紫|粉|红|绯|赤|金|银|白|黑|棕|褐|栗|灰|橘|橙)(?:色|长发|短发|卷发|直发|秀发|发)/);
    if (compM) {
      const rootMap = {
        '绿': 'green', '翠': 'green', '碧': 'green', '青': 'blue',
        '蓝': 'blue', '紫': 'purple', '粉': 'pink', '红': 'red', '绯': 'red', '赤': 'red',
        '金': 'blonde', '银': 'silver', '白': 'silver', '黑': 'black',
        '棕': 'brown', '褐': 'brown', '栗': 'brown', '灰': 'gray', '橘': 'orange', '橙': 'orange'
      };
      if (rootMap[compM[1]]) return rootMap[compM[1]];
    }
  }
  const nai = String(fallbackNaiPrompt || '');
  if (nai) {
    const naiHit = matchEarliestColor(nai);
    if (naiHit) return naiHit;
  }
  return '';
}

export function extractHairCraftHints(ap = {}, faceHair = '', baseHairCol = '', fieldCraft = '') {
  const mvCraft = validField(ap.发色工艺) || validField(fieldCraft);
  const structuredHairSeg = (String(faceHair || '').match(/(?:^|[·｜|\s])发[:：]\s*([^·｜|\n]+)/) || [])[1] || '';
  const hairPhrase = [structuredHairSeg, extractHairMainPhrase(faceHair)].filter(Boolean).join(' ');
  const craftParts = [];
  if (mvCraft && mvCraft !== '纯色') craftParts.push(mvCraft);
  // Extract ONLY the dye/highlight modifier inside the hair description (do NOT capture base color prefix like '乌黑带')
  const proseCraftRe = /(?:发尾(?:自然)?(?:过渡为|渐变(?:为|成)?|挑染|染成?)[^，,；;。的）)\s]{1,12}|(?:带|夹杂|配|伴)?[^，,；;。的（(]{0,10}?(?:(?:内层(?:双色|微卷)?挑染|双色挑染|发尾挑染|挂耳染|内层染|阴阳染|高光挑染)[^，,；;。的）)\s]{0,8}|挑染[^，,；;。的）)]{0,10}|渐变[^，,；;。的）)]{0,8}|双色[^，,；;。的）)]{0,8}))/g;
  for (const m of hairPhrase.matchAll(proseCraftRe)) {
    let seg = String(m[0] || '').trim();
    seg = seg.replace(/^[^带夹杂配伴]{1,6}(?:带|夹杂|配|伴)\s*/, '').replace(/^(?:带|夹杂|配|伴)\s*/, '').trim();
    if (seg && !craftParts.some(x => x.includes(seg) || seg.includes(x))) craftParts.push(seg);
  }
  const craftZh = craftParts.join(' / ');
  const enTags = new Set();
  const hay = craftZh + ' ' + mvCraft;
  if (/内层|挂耳/.test(hay)) { enTags.add('inner hair dye'); enTags.add('two-tone hair'); enTags.add('streaked hair'); }
  if (/发尾|过渡/.test(hay)) { enTags.add('colored tips'); enTags.add('gradient hair'); }
  if (/挑染|高光/.test(hay)) { enTags.add('streaked hair'); enTags.add('multicolored hair'); }
  if (/渐变/.test(hay)) { enTags.add('gradient hair'); }
  if (/双色|阴阳|拼色/.test(hay)) { enTags.add('two-tone hair'); }
  let secColor = '';
  if (craftZh) {
    // Check color inside the craft clause itself
    for (const [col, re] of COLOR_PATTERNS) {
      if (col !== baseHairCol && re.test(craftZh)) { secColor = col; break; }
    }
    if (!secColor) {
      const craftColorHint = craftZh.match(/(樱粉|桃粉|粉|紫红|酒红|绯红|暗红|红|绯|赤|浅金|淡金|鎏金|金|银白|银|雪白|白|紫|浅蓝|冰蓝|深蓝|蓝|青|翠绿|碧绿|绿|翠|碧|亚麻|灰|棕|栗|茶|橘|橙)/);
      if (craftColorHint) {
        const rootMap = {
          '樱粉': 'pink', '桃粉': 'pink', '粉': 'pink',
          '紫红': 'red', '酒红': 'red', '绯红': 'red', '暗红': 'red', '红': 'red', '绯': 'red', '赤': 'red',
          '浅金': 'blonde', '淡金': 'blonde', '鎏金': 'blonde', '金': 'blonde',
          '银白': 'silver', '银': 'silver', '雪白': 'white', '白': 'white',
          '紫': 'purple', '浅蓝': 'blue', '冰蓝': 'blue', '深蓝': 'blue', '蓝': 'blue', '青': 'blue',
          '翠绿': 'green', '碧绿': 'green', '绿': 'green', '翠': 'green', '碧': 'green',
          '亚麻': 'brown', '棕': 'brown', '栗': 'brown', '茶': 'brown', '灰': 'gray', '橘': 'orange', '橙': 'orange'
        };
        const cand = rootMap[craftColorHint[1]] || '';
        if (cand && cand !== baseHairCol) secColor = cand;
      }
    }
  }
  if (secColor && secColor !== baseHairCol) {
    if (/发尾|过渡/.test(hay)) enTags.add(secColor + ' tips');
    else enTags.add(secColor + ' streaks');
  }
  return { craftZh, craftEn: [...enTags].join(', ') };
}

export function formatMvuLiveOutfit(ap = {}, m = null, fallbackOutfit = '') {
  const shawl = (validField(ap.外搭薄纱披肩颜色) || validField(ap.外搭薄纱披肩材质))
    ? `披肩:${validField(ap.外搭薄纱披肩颜色)}${validField(ap.外搭薄纱披肩材质)}${validField(ap.外搭薄纱披肩长度)}${validField(ap.外搭薄纱披肩搭法) ? '(' + ap.外搭薄纱披肩搭法 + ')' : ''}`
    : '';
  const cardigan = (validField(ap.外搭轻薄真丝开衫颜色) || validField(ap.外搭轻薄真丝开衫材质))
    ? `开衫:${validField(ap.外搭轻薄真丝开衫颜色)}${validField(ap.外搭轻薄真丝开衫材质)}${validField(ap.外搭轻薄真丝开衫长度)}`
    : '';
  const stock = (validField(ap.丝袜颜色) || validField(ap.丝袜款型) || validField(ap.丝袜))
    ? `丝袜:${validField(ap.丝袜) || (validField(ap.丝袜颜色) + validField(ap.丝袜材质质感) + validField(ap.丝袜款型))}(破损${ap.丝袜破损阶段 ?? 0}/4)`
    : '';
  const gloves = (validField(ap.手套款型) || validField(ap.手套))
    ? `手套:${validField(ap.手套) || (validField(ap.手套颜色) + validField(ap.手套款型))}`
    : '';
  const heels = (validField(ap.高跟款式) || validField(ap.高跟) || validField(ap.鞋履))
    ? `鞋:${validField(ap.高跟款式) || validField(ap.高跟) || validField(ap.鞋履)}${Number(ap.高跟跟高cm) > 0 ? '(' + ap.高跟跟高cm + 'cm)' : ''}`
    : '';
  const top = validField(ap.上衣款式) || validField(ap.衣着) || validField(ap.当前着装) || validField(m?.衣着) || validField(m?.着装);
  const panties = validField(ap.内裤款式) ? `内裤:${ap.内裤款式}` : '';
  const mvuJoined = [top ? `上衣:${top}` : '', shawl, cardigan, panties, stock, gloves, heels].filter(Boolean).join(' · ');
  return mvuJoined || validField(fallbackOutfit);
}

export function resolveEffectiveComicLockChars(draft, allChars, scriptText) {
  const matchedList = matchComicCharsInText(allChars, scriptText);
  const excludedSet = new Set(Array.isArray(draft?.excludedChars) ? draft.excludedChars : []);
  const out = [];
  const seen = new Set();
  for (const nm of (Array.isArray(draft?.selectedChars) ? draft.selectedChars : [])) {
    if (nm && !excludedSet.has(nm) && !seen.has(nm)) { seen.add(nm); out.push(nm); }
  }
  for (const nm of matchedList) {
    if (nm && !excludedSet.has(nm) && !seen.has(nm)) { seen.add(nm); out.push(nm); }
  }
  return { matchedList, excludedSet, effectiveList: out, effectiveSet: seen };
}

export function buildCharConsistencyLocks(selectedChars, scriptText, sd, draftArg = null) {
  const draft = draftArg || getComicDraft();
  const allChars = collectUnifiedCharacters();
  const { effectiveList } = resolveEffectiveComicLockChars(
    { ...draft, selectedChars: Array.isArray(selectedChars) ? selectedChars : draft.selectedChars },
    allChars,
    scriptText
  );
  const locks = [];
  for (const name of effectiveList.slice(0, 12)) {
    const ch = allChars.find(x => x && x.name === name);
    const m = sd?.魔导士?.[name] || null;
    const ap = (m && m.外观 && typeof m.外观 === 'object') ? m.外观 : {};
    const genderMode = detectCharGenderMode(ch || m || name);
    const fhFields = (ch?.faceHairFields && typeof ch.faceHairFields === 'object') ? ch.faceHairFields : {};
    const apObj = (ch?.appearanceObj && typeof ch.appearanceObj === 'object') ? ch.appearanceObj : {};
    const custom = String(draft.charLocks?.[name] || '').trim();
    // Prefer latest merged Archive/MVU/Override faceHair; fall back to wbFaceHair only when missing
    const faceHairLatest = validField(ch?.faceHair) || validField(ch?.wbFaceHair);
    const faceHairAccSource = (ch?.userOverrides?.faceHair)
      ? faceHairLatest
      : [validField(ch?.faceHair), validField(ch?.wbFaceHair)].filter(Boolean).join('；');
    const hairPhraseClean = extractHairMainPhrase(faceHairLatest);
    const rawFirstClause = (faceHairLatest.split(/[；;。]/)[0] || '').replace(/（[^（）]*）|\([^()]*\)/g, '').trim();

    const hairColorZh = validField(ap.发色) || validField(fhFields.hairColor) || validField(apObj.hairCol);
    const hairCol = inferHairColorEn(hairColorZh, faceHairLatest, ch?.naiPrompt);
    const { craftZh, craftEn } = extractHairCraftHints(ap, faceHairLatest, hairCol, validField(fhFields.hairCraft) || validField(apObj.hairCraft));
    const hairStyle = validField(ap.发型) || validField(fhFields.hairStyle) || validField(apObj.hairStyle) || hairPhraseClean || rawFirstClause;
    const eyeShape = validField(ap.眼型) || validField(fhFields.eyeShape) || validField(apObj.eyeShape);
    const eyeColor = validField(ap.瞳色) || validField(fhFields.eyeColor) || validField(apObj.eyeCol);
    const eyeDesc = [eyeShape, eyeColor].filter(Boolean).join('/')
      || ((faceHairAccSource.match(/(?:一双)?[^，,；;。]{0,10}(?:细长凤眸|丹凤眼|杏眼|桃花眼|瑞凤眼|大眼睛|美眸|眼眸|双眸|眸|瞳)/) || [])[0] || '').replace(/^配/, '').trim();
    const accMatches = [...faceHairAccSource.replace(/（[^（）]*）|\([^()]*\)/g, '').matchAll(/(?:(?:戴着|架着|佩戴着?|别着|插着?|系着|点缀着?|生有|固定着?)|(?:并用|满插|横插|正中插着?|两侧(?:用|各)?|发侧(?:点缀)?|头顶(?:永远可爱)?(?:戴着|佩戴)?|鼻梁(?:高挺)?(?:架着|上)?))?(?:一副|一枚|一支|一根|一对|两条|多枚|一顶)?(?:标志性)?([^，,；;。]{1,12}?(?:发夹|发簪|发钗|步摇|发带|发饰|恶魔角|猫耳[^，,；;。]{0,3}|金丝眼镜|半框眼镜|无框[^，,；;。]{0,4}眼镜|黑框眼镜|护目镜|眼镜|耳钉|耳环|耳珰|额饰|泪痣|发冠|发箍|蝴蝶结|贝雷帽|魔女帽|护士帽|运动墨镜))/g)]
      .map(x => String(x[1] || x[0] || '').replace(/^.*?(?:并用|并插|满插|横插|戴着|架着|佩戴着?|别着|插着?|系着|点缀着?|生有|固定|一副|一枚|一支|一根|一对|两条|多枚|一顶|标志性|的)\s*/, '').trim())
      .filter(s => s && !/无特别|无明显|无特定|时无|并无|搭配/.test(s));
    const signature = [...new Set([validField(ap.记忆点), validField(fhFields.memory), ...accMatches].filter(Boolean))].slice(0, 4).join(' · ');

    const isLightHair = LIGHT_HAIR_COLORS.has(hairCol);
    const pubicTag = (draft.rating === 'nsfw' && genderMode === 'female')
      ? (draft.color === 'mono'
        ? (isLightHair ? 'excessive light pubic hair, thick light pubic hair' : 'excessive dark pubic hair, thick dark pubic hair')
        : (hairCol ? `excessive ${hairCol} pubic hair, thick ${hairCol} pubic hair, ${hairCol} pubic hair peeking out from panties` : 'excessive pubic hair matching her base hair color, thick pubic hair, pubic hair peeking out from panties'))
      : '';
    const liveOutfit = formatMvuLiveOutfit(ap, m, ch?.outfit);
    locks.push({ name, genderMode, hairColorZh, hairCol, craftZh, craftEn, hairStyle, eyeDesc, signature, pubicTag, liveOutfit, custom });
  }
  return locks;
}

function buildComicCharContext(selectedChars, scriptText, sd, draftArg = null) {
  const allChars = collectUnifiedCharacters();
  const draft = draftArg || getComicDraft();
  const { effectiveList } = resolveEffectiveComicLockChars(
    { ...draft, selectedChars: Array.isArray(selectedChars) ? selectedChars : draft.selectedChars },
    allChars,
    scriptText
  );
  const blocks = [];
  for (const name of effectiveList.slice(0, 12)) {
    const ch = allChars.find(x => x && x.name === name);
    const m = sd?.魔导士?.[name] || null;
    const gMode = detectCharGenderMode(ch || m || name);
    const parts = ['### 角色：' + name + (gMode === 'femboy' ? '【男娘/伪娘：必须用 1boy, otokonoko, femboy, crossdressing, feminine boy，严禁用 1girl/woman】' : (gMode === 'male' ? '【男性：1boy】' : ''))];
    if (ch) {
      if (ch.raceLabel || ch.origin) parts.push('人种血统：' + (ch.raceLabel || ch.origin));
      if (ch.age || ch.role) parts.push('身份年龄：' + (ch.age || '') + ' ' + (ch.role || ''));
      const fhOut = validField(ch.faceHair) || validField(ch.wbFaceHair);
      if (fhOut) parts.push('五官发色发型档案：' + fhOut);
      if (ch.body) parts.push('身材体型：' + ch.body);
      if (ch.personality) parts.push('性格底色：' + ch.personality);
      if (ch.outfit) parts.push('日常着装：' + ch.outfit);
      if (ch.meiki5d) parts.push('五维名器：' + ch.meiki5d);
      if (ch.weakness) parts.push('弱点与近期关系：' + ch.weakness);
      if (ch.naiPrompt) parts.push('最新生图外貌标签参考(衣服以正文/MVU为准)：' + String(ch.naiPrompt).slice(0, 320));
    }
    if (m && typeof m === 'object') {
      const ap = (m.外观 && typeof m.外观 === 'object') ? m.外观 : {};
      const stLines = [];
      if (validField(ap.发色)) stLines.push('发色:' + ap.发色 + (validField(ap.发色工艺) ? '(' + ap.发色工艺 + ')' : ''));
      if (validField(ap.发型)) stLines.push('发型:' + ap.发型);
      if (validField(ap.瞳色)) stLines.push('眼瞳:' + (validField(ap.眼型) ? ap.眼型 + '/' : '') + ap.瞳色);
      if (validField(ap.记忆点)) stLines.push('记忆点:' + ap.记忆点);
      const mvuCloth = formatMvuLiveOutfit(ap, m, '');
      if (mvuCloth) stLines.push('实时衣着:' + mvuCloth);
      if (m.堕落值 != null) stLines.push('堕落值:' + m.堕落值 + ' 性欲:' + (m.性欲值 ?? ''));
      if (m.体内状态 || m.当前状态) stLines.push('体内/实时状态：' + (m.体内状态 || m.当前状态));
      if (stLines.length) parts.push('【MVU实时外观与状态】' + stLines.join(' ｜ '));
    }
    blocks.push(parts.join('\n'));
  }
  return blocks.join('\n\n');
}

export async function apiGenerateComicPlan({ autoImage = false, onProgress = null } = {}) {
  const cfg = loadConfig();
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const sd = readMvuVars().stat_data;

  if (onProgress) onProgress('1/3 正在整理台本、角色档案与全量世界书上下文...');
  let script = draft.script.trim();
  if (!script) {
    loadRecentChatIntoComicDraft(draft.ctxCount);
    script = getComicDraft().script.trim();
  }
  if (!script) throw new Error('请先输入台本剧情，或点击「读取 AI 完整正文」');

  const genreSpec = COMIC_GENRES[draft.genre] || COMIC_GENRES.eromanga;
  const colorRule = draft.color === 'mono'
    ? '【色彩模式：黑白脱色网点】严禁具体色相词（blue/red/pink/yellow 等），全部转为 black/white/gray/dark/light 灰阶，每页 @page 必须含 monochrome, greyscale, screentone。'
    : '【色彩模式：全彩漫画】继承角色设定发色、瞳色、服装及丝袜本色，每页 @page 必须含 full color 及场景光源方向。';
  const ratingRule = draft.rating === 'nsfw'
    ? '【分级：NSFW成人全开】严格执行七项铁律：情欲神态（阿黑颜/翻白眼/潮红）、标准体位英文（missionary/cowgirl/doggystyle/mating press等）、体液附着面、衣物褪下具体位置边界、器官零件具体名称（乳首, 乳輪, ペニス, 陰部, 陰唇, 肛門等）、骨盆挂载与手部支撑点，以及【同发色大量阴毛硬性要求】：凡画面可见女性下身、裸露耻丘、丝袜透裆、掀裙或性交时，必须写出与该角色发色完全同色的大量浓密阴毛（如 excessive <hair color> pubic hair, thick <hair color> pubic hair, dense pubic hair；黑白模式写 excessive dark/light pubic hair, thick pubic hair），严禁画成无毛白虎；若有穿内裤/蕾丝胖次/丁字裤/泳裤，也必须明确写出大量同色阴毛从内裤边缘与大腿根部浓密溢出（如 <hair color> pubic hair peeking out from panties, thick <hair color> pubic hair overflowing panty edges, excessive pubic hair）。'
    : '【分级：SFW适龄日常】着装完好，无主要性器官裸露。';
  const langRule = draft.lang === 'ja'
    ? '【对白语言：日文】所有 Text: 原文翻译或写成自然日文漫画台词与拟音，使用 縦書き。严禁把任何英文画格说明写入 Text:。'
    : '【对白语言：简体中文】所有 Text: 必须且只能是精炼纯简体中文（每个气泡/旁白框≤18字，长句拆成多句），使用 縦書き（旁白/屏幕字可用 横書き）。严禁在 Text: 内夹杂任何英文词、layout说明或 speech bubble 字样！';

  const charCtx = buildComicCharContext(draft.selectedChars, script, sd, draft);
  const charLocks = draft.charLockEnabled ? buildCharConsistencyLocks(draft.selectedChars, script, sd, draft) : [];
  const lockBlock = charLocks.length ? ('\n【角色定妆一致性锁（发色/挑染渐变工艺/发型/发饰眼镜/瞳色/同色阴毛全话跨页严禁飘移；衣着优先以本轮正文描写为准，正文未提时沿用MVU衣着）】\n' + charLocks.map(l => {
    const parts = [`- ${l.name}`];
    if (l.genderMode === 'femboy') parts.push('性别锁定:男娘/伪娘(1boy, otokonoko, femboy, crossdressing, feminine boy，严禁1girl/woman)');
    else if (l.genderMode === 'male') parts.push('性别锁定:男性(1boy)');
    if (l.hairCol || l.hairColorZh) parts.push(`锁定主发色:${l.hairColorZh ? l.hairColorZh + '/' : ''}${l.hairCol ? l.hairCol + ' hair' : ''}`);
    if (l.craftZh) parts.push(`锁定发色工艺(必画):${l.craftZh}${l.craftEn ? ' (' + l.craftEn + ')' : ''}`);
    if (l.hairStyle) parts.push(`锁定发型(全话一致):${l.hairStyle}`);
    if (l.eyeDesc) parts.push(`锁定眼瞳:${l.eyeDesc}`);
    if (l.signature) parts.push(`锁定标志发饰/特征:${l.signature}`);
    if (l.pubicTag) parts.push(`锁定同底色阴毛:${l.pubicTag}`);
    if (l.liveOutfit) parts.push(`MVU衣着参考(正文有新描写则以正文为准):${l.liveOutfit}`);
    if (l.custom) parts.push(`玩家强制自定义定妆词(最高优先):${l.custom}`);
    return parts.join(' ｜ ');
  }).join('\n')) : '';
  const sysPrompt = String(cfg.prompts?.comic || DEFAULT_PROMPTS.comic);
  const userPrompt = [
    '【本轮漫画面板契约】',
    '- 页数：' + draft.pages + ' 页（严格输出 ' + draft.pages + ' 组 <comic_plan> + <image>）',
    '- 画幅参考：' + draft.size,
    '- ' + genreSpec.hint,
    '- ' + colorRule,
    '- ' + ratingRule,
    '- ' + langRule,
    lockBlock,
    charCtx ? ('\n【出场角色档案与 MVU 实时着装状态（严禁篡改发色瞳色衣着）】\n' + charCtx) : '',
    '\n【本轮待转译台本 / 剧情正文】\n' + script
  ].filter(Boolean).join('\n');

  const targetMaxTokens = Math.max(Number(cfg.maxTokens) || 4096, Math.min(16384, draft.pages * 1600));
  const modelLabel = cfg.apiMode === 'st' ? '酒馆主连接' : (cfg.apiModel || '未填模型');
  if (onProgress) onProgress('2/3 正在向 API 发送分镜请求（' + modelLabel + ' · ' + draft.pages + '页）...');

  const msgs = [
    { role: 'system', content: sysPrompt },
    { role: 'user', content: userPrompt }
  ];
  let lastTick = 0;
  const rawReply = await streamDarknetLLM(msgs, { maxTokens: targetMaxTokens }, (_delta, full) => {
    const now = Date.now();
    if (onProgress && now - lastTick > 250) {
      lastTick = now;
      const imgDone = (String(full || '').match(/<\/image>/gi) || []).length;
      onProgress('2/3 API 正在流式生成分镜：已接收 ' + String(full || '').length + ' 字（已完成 ' + imgDone + '/' + draft.pages + ' 页）...');
    }
  });

  if (onProgress) onProgress('3/3 正在解析分镜区块并编译 NovelAI V5 提示词...');
  const parsed = parseComicReply(rawReply, draft);
  if (!parsed.pages.length) {
    throw new Error('模型已返回回复（' + String(rawReply || '').length + '字），但未包含有效的 <image> 或 @page 分镜区块，请检查回复或调整模型/提示词');
  }

  const presetMeta = resolveCurrentComicPresetMeta(draft);
  const firstLineTitle = script.split('\n').map(s => s.replace(/^\[.*?\]:\s*/, '').replace(/^【.*?】\s*/, '').replace(/^===.*?===\s*/, '').trim()).find(Boolean) || '暗网漫画新作';
  const ep = {
    id: 'cmc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title: firstLineTitle.slice(0, 26),
    createdAt: Date.now(),
    genre: draft.genre,
    color: draft.color,
    rating: draft.rating,
    size: draft.size,
    styleId: draft.styleId,
    formatMode: draft.formatMode,
    activePresetKey: presetMeta.presetKey,
    chars: [...draft.selectedChars],
    thinking: parsed.thinking,
    pages: parsed.pages
  };

  const st2 = loadPhoneState();
  st2.comicEpisodes = [ep, ...(st2.comicEpisodes || [])].slice(0, 25);
  st2.comicDraft = { ...getComicDraft(st2), activeEpisodeId: ep.id };
  savePhoneState(st2);

  if (autoImage) {
    generateAllComicImages(ep.id);
  }
  return ep;
}

export function recompileComicEpisode(episodeId) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  if (!ep) return false;
  ep.styleId = draft.styleId;
  ep.formatMode = draft.formatMode;
  ep.size = draft.size;
  ep.color = draft.color;
  for (const pg of ep.pages || []) {
    if (!pg || !pg.rawImageBlock) continue;
    const comp = compileComicPage(pg.rawImageBlock, draft);
    pg.compiledPrompt = comp.compiledPrompt;
    pg.compiledNegative = comp.compiledNegative;
    delete pg.promptEditedPresetKey;
  }
  savePhoneState(st);
  return true;
}

export function generateComicPageImage(episodeId, pageIdx, { useCurrentDraft = true } = {}) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  if (!ep || !ep.pages || !ep.pages[pageIdx]) return Promise.reject(new Error('未找到对应漫画面页'));
  const pg = ep.pages[pageIdx];
  normalizeComicPageVariants(pg, ep);

  const presetMeta = resolveCurrentComicPresetMeta(draft);
  // Auto-recompile using the active style/preset unless user manually edited prompt for this exact preset
  if (useCurrentDraft && pg.rawImageBlock && pg.promptEditedPresetKey !== presetMeta.presetKey) {
    const comp = compileComicPage(pg.rawImageBlock, draft);
    pg.compiledPrompt = comp.compiledPrompt;
    pg.compiledNegative = comp.compiledNegative;
    ep.styleId = draft.styleId;
    ep.formatMode = draft.formatMode;
    ep.size = draft.size;
    ep.color = draft.color;
  }

  const usedPrompt = String(pg.compiledPrompt || '');
  const usedNeg = String(pg.compiledNegative || '');
  const sizeObj = COMIC_SIZES.find(x => x.id === ((useCurrentDraft ? draft.size : ep.size) || '832x1216')) || COMIC_SIZES[0];
  const isSpread = /見開きページ|double-page spread/i.test(usedPrompt);
  const width = isSpread && sizeObj.w < sizeObj.h ? sizeObj.h : sizeObj.w;
  const height = isSpread && sizeObj.w < sizeObj.h ? sizeObj.w : sizeObj.h;

  pg.status = 'generating';
  savePhoneState(st);
  try { window.dispatchEvent(new CustomEvent('sakurain-darkphone-comic-updated', { detail: { episodeId, pageIdx } })); } catch {}

  return enqueueChatu8Job({
    label: '漫画《' + ep.title.slice(0, 10) + '》P' + (pageIdx + 1) + '·' + presetMeta.presetLabel.slice(0, 8),
    run: () => generateViaChatu8(usedPrompt, {
      target: '暗网漫画',
      tag: '漫画·' + ep.title.slice(0, 10) + '·P' + (pageIdx + 1) + '·' + presetMeta.presetLabel,
      skipPrefix: true,
      skipCrossover: true,
      overrideNegative: usedNeg,
      width,
      height
    }),
    onDone: async (rec) => {
      const st2 = loadPhoneState();
      const ep2 = (st2.comicEpisodes || []).find(x => x && x.id === episodeId);
      if (ep2 && ep2.pages && ep2.pages[pageIdx]) {
        const pg2 = ep2.pages[pageIdx];
        normalizeComicPageVariants(pg2, ep2);
        // Append new preset/redraw variant WITHOUT overwriting or purging previous sets!
        pg2.variants.push({
          imgId: rec.id,
          presetKey: presetMeta.presetKey,
          presetLabel: presetMeta.presetLabel,
          styleId: presetMeta.styleId,
          formatMode: presetMeta.formatMode,
          ts: Date.now()
        });
        pg2.activeVarIdx = pg2.variants.length - 1;
        pg2.imgId = rec.id;
        pg2.status = 'done';
        ep2.activePresetKey = presetMeta.presetKey;
        savePhoneState(st2);
        try { window.dispatchEvent(new CustomEvent('sakurain-darkphone-comic-updated', { detail: { episodeId, pageIdx } })); } catch {}
      }
    },
    onError: () => {
      const st2 = loadPhoneState();
      const ep2 = (st2.comicEpisodes || []).find(x => x && x.id === episodeId);
      if (ep2 && ep2.pages && ep2.pages[pageIdx]) {
        ep2.pages[pageIdx].status = 'error';
        savePhoneState(st2);
        try { window.dispatchEvent(new CustomEvent('sakurain-darkphone-comic-updated', { detail: { episodeId, pageIdx } })); } catch {}
      }
    }
  });
}

export function generateAllComicImages(episodeId, onlyPending = false) {
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  if (!ep || !Array.isArray(ep.pages) || !ep.pages.length) return 0;
  let queued = 0;
  ep.pages.forEach((pg, idx) => {
    const vars = normalizeComicPageVariants(pg, ep);
    if (onlyPending && vars.length > 0) return;
    queued++;
    generateComicPageImage(episodeId, idx, { useCurrentDraft: true }).catch(() => {});
  });
  return queued;
}

export async function deleteComicVariant(episodeId, pageIdx, varIdx = -1) {
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  const pg = ep && ep.pages && ep.pages[pageIdx];
  if (!pg) return { deleted: false, remaining: 0 };
  const vars = normalizeComicPageVariants(pg, ep);
  if (!vars.length) return { deleted: false, remaining: 0 };
  const targetIdx = (varIdx >= 0 && varIdx < vars.length) ? varIdx : pg.activeVarIdx;
  const removed = vars.splice(targetIdx, 1)[0];
  pg.activeVarIdx = Math.max(0, Math.min(targetIdx, vars.length - 1));
  pg.imgId = vars[pg.activeVarIdx]?.imgId || '';
  if (!vars.length) pg.status = 'pending';
  savePhoneState(st);
  if (removed && removed.imgId) {
    try { await purgeImageReferences(removed.imgId); } catch {}
  }
  return { deleted: true, remaining: vars.length };
}

export async function deleteComicPage(episodeId, pageIdx) {
  const st = loadPhoneState();
  const epIdx = (st.comicEpisodes || []).findIndex(x => x && x.id === episodeId);
  if (epIdx < 0) return { removedEpisode: false };
  const ep = st.comicEpisodes[epIdx];
  const pg = ep.pages && ep.pages[pageIdx];
  if (!pg) return { removedEpisode: false };
  const vars = normalizeComicPageVariants(pg, ep);
  const imgIds = [...new Set([pg.imgId, ...vars.map(v => v.imgId)].filter(Boolean))];
  ep.pages.splice(pageIdx, 1);
  ep.pages.forEach((p, i) => { p.pageNo = i + 1; });

  let removedEpisode = false;
  if (!ep.pages.length) {
    st.comicEpisodes.splice(epIdx, 1);
    if (st.comicDraft && st.comicDraft.activeEpisodeId === episodeId) {
      st.comicDraft.activeEpisodeId = st.comicEpisodes[0]?.id || '';
    }
    removedEpisode = true;
  }
  savePhoneState(st);
  for (const id of imgIds) {
    try { await purgeImageReferences(id); } catch {}
  }
  return { removedEpisode };
}

export async function deleteComicEpisode(episodeId) {
  const st = loadPhoneState();
  const epIdx = (st.comicEpisodes || []).findIndex(x => x && x.id === episodeId);
  if (epIdx < 0) return false;
  const ep = st.comicEpisodes[epIdx];
  const imgIds = [];
  for (const p of ep.pages || []) {
    if (!p) continue;
    if (p.imgId) imgIds.push(p.imgId);
    for (const v of p.variants || []) if (v && v.imgId) imgIds.push(v.imgId);
  }
  st.comicEpisodes.splice(epIdx, 1);
  if (st.comicDraft && st.comicDraft.activeEpisodeId === episodeId) {
    st.comicDraft.activeEpisodeId = st.comicEpisodes[0]?.id || '';
  }
  savePhoneState(st);
  for (const id of [...new Set(imgIds)]) {
    try { await purgeImageReferences(id); } catch {}
  }
  return true;
}

/* --- 1-Click Episode Export: Pure-JS ZIP & Vertical Stitched Webtoon PNG --- */
function crc32Bytes(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

export function buildStoreZipBytes(entries) {
  const enc = new TextEncoder();
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;
  for (const item of entries) {
    const nameBytes = enc.encode(String(item.name || 'file.bin'));
    const data = item.bytes instanceof Uint8Array ? item.bytes : new Uint8Array(item.bytes || 0);
    const crc = crc32Bytes(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    localChunks.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centralChunks.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize = centralChunks.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of [...localChunks, ...centralChunks, eocd]) { out.set(c, pos); pos += c.length; }
  return out;
}

async function fetchImageUrlBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('无法读取漫画图片');
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

async function collectEpisodeActiveUrls(episodeId) {
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  if (!ep || !Array.isArray(ep.pages) || !ep.pages.length) throw new Error('未找到该话漫画');
  ep.pages.forEach(p => normalizeComicPageVariants(p, ep));
  const ids = ep.pages.map(p => p && p.imgId).filter(Boolean);
  if (!ids.length) throw new Error('该话尚无已生成的漫画图片，请先制图');
  await preloadImageUrls(ids);
  const list = [];
  for (let i = 0; i < ep.pages.length; i++) {
    const pg = ep.pages[i];
    if (!pg || !pg.imgId) continue;
    let url = getCachedImageUrl(pg.imgId);
    if (!url) {
      const rec = await getGalleryImage(pg.imgId);
      url = rec?.dataUrl || '';
    }
    if (url) list.push({ pageNo: i + 1, url });
  }
  if (!list.length) throw new Error('无法加载该话漫画图片资源');
  return { ep, list };
}

export async function exportComicEpisodeZip(episodeId) {
  const { ep, list } = await collectEpisodeActiveUrls(episodeId);
  const entries = [];
  for (const item of list) {
    const bytes = await fetchImageUrlBytes(item.url);
    const ext = item.url.startsWith('data:image/jpeg') ? 'jpg' : (item.url.startsWith('data:image/webp') ? 'webp' : 'png');
    entries.push({ name: `P${String(item.pageNo).padStart(2, '0')}.${ext}`, bytes });
  }
  const zipBytes = buildStoreZipBytes(entries);
  const blob = new Blob([zipBytes], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = String(ep.title || 'darkphone_comic').replace(/[^\w\u4e00-\u9fff-]+/g, '_').slice(0, 24);
  a.href = url;
  a.download = `${safeTitle}_${entries.length}P.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
  return { count: entries.length, filename: a.download };
}

export async function exportComicEpisodeLongPng(episodeId) {
  const { ep, list } = await collectEpisodeActiveUrls(episodeId);
  const imgs = await Promise.all(list.map(item => new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('图片解码失败'));
    im.src = item.url;
  })));
  const targetW = Math.min(1024, Math.max(...imgs.map(im => im.naturalWidth || 832)));
  const gap = 12;
  const scaledHeights = imgs.map(im => Math.round((im.naturalHeight || 1216) * (targetW / (im.naturalWidth || targetW))));
  const totalH = scaledHeights.reduce((a, b) => a + b, 0) + gap * Math.max(0, imgs.length - 1);
  if (totalH > 16000) throw new Error('总高度超过浏览器单图安全限制（16000px），请改用「打包ZIP」无损导出全部单页');
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, targetW, totalH);
  let y = 0;
  imgs.forEach((im, idx) => {
    const h = scaledHeights[idx];
    ctx.drawImage(im, 0, y, targetW, h);
    y += h + gap;
  });
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('条漫长图合成失败');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = String(ep.title || 'darkphone_comic').replace(/[^\w\u4e00-\u9fff-]+/g, '_').slice(0, 24);
  a.href = url;
  a.download = `${safeTitle}_条漫长图_${imgs.length}P.jpg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
  return { count: imgs.length, filename: a.download };
}

function renderPresetSetSwitcherHtml(ep, activeKey) {
  const sets = collectEpisodePresetSets(ep);
  if (!sets.length) return '';
  const totalPages = (ep.pages || []).length;
  return `
    <div class="dp-comic-set-bar">
      <span class="dp-sub" style="flex:0 0 auto">套图切换：</span>
      ${sets.map(s => {
        const isAct = s.presetKey === activeKey;
        return '<button type="button" class="dp-chip ' + (isAct ? 'active' : '') + '" data-act="comic-switch-set" data-id="' + esc(ep.id) + '" data-key="' + esc(s.presetKey) + '">' + esc(s.presetLabel) + ' (' + s.pageCount + '/' + totalPages + ')</button>';
      }).join('')}
    </div>
  `;
}

/* --- Compact Mobile-First Comic Studio UI --- */
export function renderComicApp(ui) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const episodes = Array.isArray(st.comicEpisodes) ? st.comicEpisodes : [];
  const activeEp = episodes.find(e => e && e.id === draft.activeEpisodeId) || episodes[0] || null;
  const tab = ui.comicTab || 'create';
  const c8 = detectChatu8Status();
  const c8Preset = getChatu8ActivePresetInfo();
  const c8List = listChatu8Presets();
  const curPresetMeta = resolveCurrentComicPresetMeta(draft);
  const allChars = collectUnifiedCharacters();
  const { matchedList, effectiveList, effectiveSet } = resolveEffectiveComicLockChars(draft, allChars, draft.script);
  const matchedInScriptSet = new Set(matchedList);
  const charSearch = String(ui.comicCharSearch || '').trim().toLowerCase();
  const tierOf = (c) => {
    const locked = effectiveSet.has(c.name);
    const mat = matchedInScriptSet.has(c.name);
    if (locked && mat) return 0;
    if (locked) return 1;
    if (mat) return 2;
    if (c.isMvuLive) return 3;
    return 4;
  };
  const prioritizedChars = [...allChars].sort((a, b) => {
    const ta = tierOf(a), tb = tierOf(b);
    if (ta !== tb) return ta - tb;
    return 0;
  });
  const shownChars = charSearch
    ? prioritizedChars.filter(c => c.name.toLowerCase().includes(charSearch) || String(c.role || '').toLowerCase().includes(charSearch)).slice(0, 80)
    : (() => {
      const mustKeep = prioritizedChars.filter(c => tierOf(c) <= 2);
      const extraPool = prioritizedChars.filter(c => tierOf(c) > 2).slice(0, 36);
      return [...mustKeep, ...extraPool];
    })();
  const returnApp = ui.comicReturnApp || '';

  const sd = readMvuVars().stat_data;
  const previewLocks = (ui.comicCfgOpen && draft.charLockEnabled) ? buildCharConsistencyLocks(draft.selectedChars, draft.script, sd, draft) : [];
  const availTurns = ui.comicTurnPickerOpen ? listAvailableAiStoryTurns() : [];
  const pickedTurnSet = new Set(Array.isArray(ui.comicPickedFloors) ? ui.comicPickedFloors : (draft.selectedAiFloors || []));

  return `
    <div class="dp-comic-wrap">
      ${returnApp === 'deduce' ? `
        <div class="dp-kv" style="margin-bottom:8px;border-color:rgba(192,132,252,0.52);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <span class="dp-sub" style="color:#e9d5ff">已载入来自「系统推演」的分幕细纲</span>
          <button class="dp-btn primary sm" data-act="comic-return-upper">${ico('back')}回到系统推演</button>
        </div>` : ''}

      <div class="dp-tabs dp-tabs-wrap">
        <button class="dp-tab ${tab === 'create' ? 'active' : ''}" data-act="comic-tab" data-val="create">${ico('comic')}分镜工坊</button>
        <button class="dp-tab ${tab === 'library' ? 'active' : ''}" data-act="comic-tab" data-val="library">${ico('bookOpen')}漫画书架 (${episodes.length})</button>
      </div>

      ${tab === 'library' ? `
        ${episodes.length === 0 ? `
          <div class="dp-empty">暂无漫画作品。请在「分镜工坊」读取正文或填入推演细纲生成第一话！</div>
        ` : episodes.map(ep => {
          const pages = ep.pages || [];
          pages.forEach(p => normalizeComicPageVariants(p, ep));
          const donePages = pages.filter(p => p && p.imgId);
          const coverPageIdx = pages.findIndex(p => p && p.imgId);
          const coverPg = coverPageIdx >= 0 ? pages[coverPageIdx] : null;
          const coverUrl = coverPg ? getCachedImageUrl(coverPg.imgId) : '';
          const coverVars = coverPg ? (coverPg.variants || []) : [];
          const sets = collectEpisodePresetSets(ep);
          const actSetKey = getActiveEpisodePresetKey(ep);
          const delArm = ui.comicConfirmDelEp === ep.id;
          return `
            <div class="dp-card dp-comic-lib-card">
              <div class="dp-comic-lib-row">
                <div class="dp-comic-lib-cover-wrap">
                  <div class="dp-comic-lib-cover" data-act="comic-open-reader" data-id="${esc(ep.id)}">
                    ${coverUrl ? '<img src="' + coverUrl + '" alt="cover">' : '<span>' + ico('comic') + '</span>'}
                  </div>
                  ${coverVars.length > 1 ? '<div class="dp-comic-lib-cover-nav"><button type="button" class="dp-mini-arrow" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + coverPageIdx + '" data-delta="-1">‹</button><span>' + (coverPg.activeVarIdx + 1) + '/' + coverVars.length + '</span><button type="button" class="dp-mini-arrow" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + coverPageIdx + '" data-delta="1">›</button></div>' : ''}
                </div>
                <div style="flex:1 1 160px;min-width:0">
                  <div class="dp-card-title" style="font-size:13px">${esc(ep.title || '未命名话次')}</div>
                  <div class="dp-sub" style="margin-top:2px">
                    ${esc((COMIC_GENRES[ep.genre] || {}).label || ep.genre)} · ${ep.color === 'mono' ? '黑白网点' : '全彩'} · ${donePages.length}/${pages.length}页已出图${sets.length > 1 ? (' · 共' + sets.length + '套画风') : ''}
                  </div>
                  ${sets.length > 0 ? renderPresetSetSwitcherHtml(ep, actSetKey) : ''}
                  <div class="dp-row" style="margin-top:7px;gap:5px">
                    <button class="dp-btn primary sm" data-act="comic-open-reader" data-id="${esc(ep.id)}">${ico('bookOpen')}上下滚动阅读</button>
                    <button class="dp-btn gold sm" data-act="comic-select-ep" data-id="${esc(ep.id)}">${ico('edit')}编辑/加画一套</button>
                    <button class="dp-btn ${delArm ? 'danger' : ''} sm" data-act="comic-delete-ep" data-id="${esc(ep.id)}">${ico('trash')}${delArm ? '确认删除整话?' : '删除'}</button>
                  </div>
                </div>
              </div>
            </div>`;
        }).join('')}
      ` : `
        <div class="dp-card" style="padding:10px">
          <div class="dp-row" style="justify-content:space-between;gap:6px;margin-bottom:6px">
            <div class="dp-card-title" style="font-size:13px">${ico('comic')} NovelAI V5 漫画台</div>
            <span class="dp-badge ${c8.ready ? 'emerald' : 'danger'}">${c8.ready ? '智绘姬就绪' : '智绘姬未监听'}</span>
          </div>

          <div class="dp-row" style="gap:5px;margin-bottom:7px">
            <button class="dp-btn gold sm" data-act="comic-load-chat">${ico('refresh')}读最新AI正文(${draft.ctxCount}轮)</button>
            <button class="dp-btn primary sm" data-act="comic-toggle-turn-picker">${ico('layers')}${ui.comicTurnPickerOpen ? '收起轮次列表' : '选择指定/多轮正文'}</button>
            <button class="dp-btn sm" data-act="comic-clear-script">${ico('trash')}清空</button>
            <button class="dp-btn sm" data-act="comic-toggle-cfg">${ico('settings')}${ui.comicCfgOpen ? '收起参数' : '分镜参数'}</button>
          </div>

          ${ui.comicTurnPickerOpen ? `
            <div class="dp-comic-turn-picker">
              <div class="dp-row" style="justify-content:space-between;gap:5px;margin-bottom:6px">
                <span class="dp-label" style="margin:0;color:#fbcfe8">勾选要转为漫画的 AI 正文轮次（可单选特定一轮或多轮连读 · 共 ${availTurns.length} 轮）</span>
              </div>
              <div class="dp-row" style="gap:4px;margin-bottom:6px">
                <button type="button" class="dp-btn sm" data-act="comic-pick-recent" data-val="1">选最新1轮</button>
                <button type="button" class="dp-btn sm" data-act="comic-pick-recent" data-val="3">选最近3轮</button>
                <button type="button" class="dp-btn sm" data-act="comic-pick-recent" data-val="0">清空勾选</button>
                <button type="button" class="dp-btn emerald sm" data-act="comic-import-selected-turns">${ico('check')}导入已选 (${pickedTurnSet.size}轮)</button>
              </div>
              <div class="dp-comic-turn-list">
                ${availTurns.length === 0 ? '<div class="dp-sub">当前聊天中暂无可用的 AI 正文楼层</div>' : [...availTurns].reverse().map(t => {
                  const checked = pickedTurnSet.has(t.floor);
                  return '<label class="dp-comic-turn-item ' + (checked ? 'checked' : '') + '"><input type="checkbox" class="dp-comic-turn-chk" data-floor="' + t.floor + '" ' + (checked ? 'checked' : '') + '><div style="min-width:0;flex:1 1 auto"><div class="dp-row" style="justify-content:space-between;gap:4px"><b style="color:#fde68a;font-size:11.5px">#' + t.floor + '楼 · ' + esc(t.speaker) + '</b><span class="dp-sub">' + t.chars + '字</span></div><div class="dp-sub" style="margin-top:2px;color:#cbd5e1;overflow-wrap:anywhere">' + esc(t.preview) + (t.chars > 68 ? '…' : '') + '</div></div></label>';
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div class="dp-sub" id="dp-comic-summary-line" style="margin-bottom:5px;color:#cbd5e1">
            当前：<b id="dp-comic-pages-lbl">${draft.pages}</b> 页 · <b>${esc(curPresetMeta.presetLabel)}</b>${draft.selectedAiFloors?.length ? (' · 已选 #' + draft.selectedAiFloors.join(',#') + '楼') : ''} · ${draft.charLockEnabled ? '定妆锁开' : '定妆锁关'}
          </div>
          ${c8List.connected && c8List.presets.length ? `
            <div class="dp-row" style="gap:6px;margin-bottom:6px;align-items:center">
              <span class="dp-sub" style="flex:0 0 auto;color:#a7f3d0">${ico('palette')}直切智绘姬预设：</span>
              <select class="dp-select dp-c8-preset-sel" style="flex:1 1 140px;padding:4px 8px;font-size:11.5px;min-width:0">
                ${c8List.presets.map(p => '<option value="' + esc(p.name) + '" ' + (p.name === c8List.activePresetName ? 'selected' : '') + '>' + esc(p.name) + '</option>').join('')}
              </select>
            </div>
          ` : ''}

          <textarea class="dp-textarea" id="dp-comic-script" rows="4" style="min-height:84px;max-height:220px;resize:vertical;line-height:1.5;font-size:12px" placeholder="可粘贴剧情/台本，点「读最新AI正文」或「选择指定/多轮正文」勾选任意一轮或多轮 AI 回复，或在「系统推演」点「转漫画」导入！">${esc(draft.script)}</textarea>

          ${ui.comicCfgOpen ? `
            <div class="dp-comic-cfg-box">
              <div class="dp-comic-cfg-grid">
                <label class="dp-field" style="margin:0"><span class="dp-label">分镜流派</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="genre">
                    ${Object.values(COMIC_GENRES).map(g => '<option value="' + g.id + '" ' + (draft.genre === g.id ? 'selected' : '') + '>' + esc(g.label) + '</option>').join('')}
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">色彩模式</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="color">
                    <option value="full" ${draft.color === 'full' ? 'selected' : ''}>全彩漫画</option>
                    <option value="mono" ${draft.color === 'mono' ? 'selected' : ''}>黑白脱色网点</option>
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">内容分级</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="rating">
                    <option value="nsfw" ${draft.rating === 'nsfw' ? 'selected' : ''}>NSFW 成人全开(含同色阴毛)</option>
                    <option value="sfw" ${draft.rating === 'sfw' ? 'selected' : ''}>SFW 适龄日常</option>
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">生成页数（自由输入无上限）</span>
                  <input type="number" class="dp-input" id="dp-comic-pages-inp" min="1" step="1" inputmode="numeric" value="${draft.pages}" placeholder="如 2 / 6 / 10">
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">对白语言</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="lang">
                    <option value="zh" ${draft.lang === 'zh' ? 'selected' : ''}>简体中文</option>
                    <option value="ja" ${draft.lang === 'ja' ? 'selected' : ''}>日文</option>
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">画风预设</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="styleId">
                    ${Object.values(COMIC_STYLES).map(s => '<option value="' + s.id + '" ' + (draft.styleId === s.id ? 'selected' : '') + '>' + esc(s.label) + (s.id === 'chatu8_current' && c8Preset.connected ? ('（' + esc(c8Preset.presetName) + '）') : '') + '</option>').join('')}
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">画布尺寸</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="size">
                    ${COMIC_SIZES.map(sz => '<option value="' + sz.id + '" ' + (draft.size === sz.id ? 'selected' : '') + '>' + esc(sz.label) + '</option>').join('')}
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">NAI V5 编译模式</span>
                  <select class="dp-select dp-comic-cfg-sel" data-key="formatMode">
                    <option value="unified" ${draft.formatMode === 'unified' ? 'selected' : ''}>整页融合（通用稳定）</option>
                    <option value="chatu8_roles" ${draft.formatMode === 'chatu8_roles' ? 'selected' : ''}>智绘姬 NAI V5 分角色槽</option>
                  </select>
                </label>
                <label class="dp-field" style="margin:0"><span class="dp-label">默认读最新几轮 AI 正文</span>
                  <input type="number" class="dp-input" id="dp-comic-ctx-inp" min="1" step="1" inputmode="numeric" value="${draft.ctxCount}" placeholder="1">
                </label>
              </div>

              <div class="dp-row" style="gap:4px;margin-top:6px">
                <span class="dp-sub" style="margin-right:2px">页数快选：</span>
                ${[1, 2, 4, 6, 8, 12].map(n => '<button type="button" class="dp-chip ' + (draft.pages === n ? 'active' : '') + '" data-act="comic-set-pages" data-val="' + n + '">' + n + '页</button>').join('')}
              </div>

              ${draft.styleId === 'chatu8_current' ? `
                <div class="dp-kv" style="margin-top:7px;border-color:rgba(52,211,153,0.4);padding:7px 9px">
                  <div class="dp-sub" style="color:#a7f3d0"><b>${ico('link')} 已直连智绘姬当前预设：</b>${c8Preset.connected ? (esc(c8Preset.presetName) + '（模式:' + esc(c8Preset.mode) + (c8Preset.model ? ' / ' + esc(c8Preset.model) : '') + '）') : '未检测到智绘姬运行，出图时将直接透传不额外叠加画师串'}</div>
                  ${c8Preset.connected && c8Preset.fixedPrompt ? ('<div class="dp-sub" style="margin-top:3px;overflow-wrap:anywhere">前置词：' + esc(c8Preset.fixedPrompt.slice(0, 120)) + (c8Preset.fixedPrompt.length > 120 ? '…' : '') + '</div>') : ''}
                  ${(c8Preset.connected && c8Preset.mode === 'novelai' && (c8Preset.aqt || c8Preset.fixedPromptEnd)) ? '<div class="dp-sub" style="margin-top:3px;color:#fde68a">⚠ 中文防模糊提示：智绘姬当前开启了 AQT（内含 no text）或后置固定词；若出图中文发糊或旁白混入英文，建议在智绘姬把「质量标签 AQT」清空并将质量词写到前置词里（或切为「智绘姬 NAI V5 分角色槽」）。</div>' : ''}
                  ${c8Preset.warnComicUcp ? ('<div class="dp-sub" style="margin-top:3px;color:#fde68a">提示：智绘姬当前 NovelAI UCP 为「' + esc(c8Preset.ucp) + '」（含 multiple views / screentone），画多格漫画建议把 UCP 设为 None 或 Light。</div>') : ''}
                </div>
              ` : ''}

              ${draft.styleId === 'custom' ? `
                <div class="dp-field" style="margin-top:7px"><span class="dp-label">自定义画风正面词</span><input class="dp-input dp-comic-custom-inp" data-key="customPos" value="${esc(draft.customPos)}" placeholder="如 artist:..., masterpiece, best quality"></div>
                <div class="dp-field"><span class="dp-label">自定义漫画负面词（勿含 multiple views / text）</span><input class="dp-input dp-comic-custom-inp" data-key="customNeg" value="${esc(draft.customNeg)}" placeholder="lowres, worst quality, bad anatomy..."></div>
              ` : ''}

              <div class="dp-field" style="margin-top:8px">
                <div class="dp-row" style="justify-content:space-between;margin-bottom:4px;gap:6px;flex-wrap:wrap">
                  <span class="dp-label" style="margin:0">角色定妆锁（当前生效 ${effectiveList.length} 人 · 正文提及 ${matchedList.length} 人；红=已锁定，灰/绿框=未锁）</span>
                  <div class="dp-row" style="gap:5px">
                    ${matchedList.length ? `<button type="button" class="dp-btn emerald sm" data-act="comic-sync-matched-chars" title="一键锁定当前台本正文中提及的全部角色">${ico('refresh')}锁定全部正文角色(${matchedList.length})</button>` : ''}
                    ${effectiveList.length ? `<button type="button" class="dp-btn sm" data-act="comic-clear-chars">全部取消锁定</button>` : ''}
                    <label class="dp-row" style="gap:4px;font-size:11px;color:#a7f3d0;cursor:pointer"><input type="checkbox" id="dp-comic-charlock-on" ${draft.charLockEnabled ? 'checked' : ''}> 锁发色+挑染工艺+发型+同色阴毛</label>
                  </div>
                </div>
                <input class="dp-input" id="dp-comic-char-q" value="${esc(ui.comicCharSearch || '')}" placeholder="搜索档案角色名（点击角色名可锁定 / 取消锁定；正文提及角色会标「正文提及」）..." style="margin-bottom:5px;padding:5px 8px;font-size:11.5px">
                <div class="dp-comic-char-chips">
                  ${shownChars.map(c => {
                    const active = effectiveSet.has(c.name);
                    const matched = matchedInScriptSet.has(c.name);
                    return '<button type="button" class="dp-chip ' + (active ? 'active ' : '') + (matched ? 'matched' : '') + '" data-act="comic-toggle-char" data-name="' + esc(c.name) + '" title="' + (active ? '已加入本次定妆锁（点击取消锁定）' : (matched ? '台本正文提到了该角色，当前已被你排除（点击重新锁定）' : '点击加入本次定妆锁')) + '">' + esc(c.name) + (matched ? ' ·正文' : '') + '</button>';
                  }).join('')}
                </div>
                ${draft.charLockEnabled && previewLocks.length ? `
                  <div style="margin-top:7px;display:flex;flex-direction:column;gap:5px">
                    <div class="dp-sub" style="color:#fde68a">定妆锁提取预览（同步最新人物档案 + MVU 外观 + 用户锁定编辑；下方可随时手动补充/覆盖）：</div>
                    ${previewLocks.map(l => `
                      <div class="dp-kv" style="padding:6px 8px;border-color:rgba(192,132,252,0.34)">
                        <div style="font-weight:700;font-size:11.5px;color:#fbcfe8;margin-bottom:2px">${esc(l.name)}${(l.hairColorZh || l.hairCol) ? ` <span class="dp-badge violet" style="font-size:9.5px">主发色:${esc(l.hairColorZh ? l.hairColorZh + (l.hairCol ? '/' + l.hairCol : '') : l.hairCol)}</span>` : ''}${l.craftZh ? ` <span class="dp-badge gold" style="font-size:9.5px">工艺:${esc(l.craftZh.slice(0, 18))}</span>` : ''}${matchedInScriptSet.has(l.name) ? ' <span class="dp-badge emerald" style="font-size:9.5px">正文命中</span>' : ''}</div>
                        ${l.hairStyle ? `<div class="dp-sub" style="font-size:10.5px;overflow-wrap:anywhere"><b>发型：</b>${esc(l.hairStyle.slice(0, 80))}${l.hairStyle.length > 80 ? '…' : ''}</div>` : ''}
                        ${(l.eyeDesc || l.signature) ? `<div class="dp-sub" style="font-size:10.5px;overflow-wrap:anywhere"><b>眼/特征：</b>${esc([l.eyeDesc, l.signature].filter(Boolean).join(' · '))}</div>` : ''}
                        ${l.pubicTag ? `<div class="dp-sub" style="font-size:10.5px;overflow-wrap:anywhere;color:#f9a8d4"><b>同色阴毛锁：</b>${esc(l.pubicTag)}</div>` : ''}
                        ${l.liveOutfit ? `<div class="dp-sub" style="font-size:10.5px;overflow-wrap:anywhere;color:#9ee8c7"><b>MVU衣着(正文优先)：</b>${esc(l.liveOutfit.slice(0, 90))}${l.liveOutfit.length > 90 ? '…' : ''}</div>` : ''}
                        <input class="dp-input dp-comic-charlock-inp" data-name="${esc(l.name)}" value="${esc(l.custom)}" placeholder="可选：手动覆盖/补充该角色定妆词（如挑染颜色、发饰、指定发型）" style="margin-top:4px;padding:4px 7px;font-size:11px">
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}

          <div class="dp-grid-2" style="margin-top:8px">
            <button type="button" class="dp-btn primary sm" data-act="comic-plan-only">${ico('spark')}AI 规划分镜词</button>
            <button type="button" class="dp-btn gold sm" data-act="comic-plan-and-draw">${ico('image')}规划并全部出图</button>
          </div>

          <div id="dp-comic-live-box" style="${(ui.comicStatusText || ui.comicErrorText) ? 'margin-top:7px' : 'display:none;margin-top:7px'}">
            ${ui.comicStatusText ? ('<div class="dp-kv" style="border-color:rgba(86,204,242,0.5);color:#bae6fd;font-size:11.5px;padding:7px 9px">' + ico('pulse') + ' ' + esc(ui.comicStatusText) + '</div>') : ''}
            ${ui.comicErrorText ? ('<div class="dp-chat-err-box" style="margin-top:4px"><b>' + ico('alert') + ' 漫画规划失败：</b>' + esc(ui.comicErrorText) + '</div>') : ''}
          </div>
        </div>

        ${activeEp ? renderActiveEpisodeCompactCard(activeEp, ui, curPresetMeta) : `
          <div class="dp-empty" style="margin-top:8px">点击上方按钮生成分镜后，可在这里看定高缩略图，并点「上下滚动漫读」进入独立全屏滚动阅读（支持多套画风对比与一键切换，绝不覆盖旧图）。</div>
        `}
      `}
    </div>
  `;
}

function renderActiveEpisodeCompactCard(ep, ui, curPresetMeta) {
  const pages = ep.pages || [];
  pages.forEach(p => normalizeComicPageVariants(p, ep));
  const doneCount = pages.filter(p => p && p.imgId).length;
  const sets = collectEpisodePresetSets(ep);
  const actSetKey = getActiveEpisodePresetKey(ep);
  const delEpArm = ui.comicConfirmDelEp === ep.id;
  const editPageIdx = Number.isInteger(ui.comicEditPageIdx) ? ui.comicEditPageIdx : -1;

  return `
    <div class="dp-card" style="margin-top:8px;padding:10px">
      <div class="dp-card-head" style="margin-bottom:6px;flex-wrap:wrap;gap:6px">
        <div style="min-width:0;flex:1 1 150px">
          <div class="dp-card-title" style="font-size:13px;color:#fbcfe8">${esc(ep.title || '当前漫画')}</div>
          <div class="dp-sub">${pages.length} 页 · 已出图 ${doneCount} 页${sets.length > 1 ? (' · 共 ' + sets.length + ' 套画风不覆盖') : ''}</div>
        </div>
        <div class="dp-row" style="gap:5px">
          <button class="dp-btn primary sm" data-act="comic-open-reader" data-id="${esc(ep.id)}">${ico('bookOpen')}上下滚动漫读</button>
          <button class="dp-btn emerald sm" data-act="comic-draw-all" data-id="${esc(ep.id)}" title="用当前画风（「${esc(curPresetMeta.presetLabel)}」）全页加画一套，不会覆盖已有套图">${ico('image')}用当前画风画一套</button>
          <button class="dp-btn sm" data-act="comic-recompile-ep" data-id="${esc(ep.id)}" title="按当前选中的画风与NAI格式重新编译提示词">${ico('refresh')}重编译</button>
          ${doneCount > 0 ? `<button class="dp-btn sm" data-act="comic-export-zip" data-id="${esc(ep.id)}" title="打包当前选中的整套漫画为ZIP">${ico('download')}ZIP</button><button class="dp-btn sm" data-act="comic-export-long" data-id="${esc(ep.id)}" title="合成垂直条漫长图保存">${ico('image')}长图</button>` : ''}
          <button class="dp-btn ${delEpArm ? 'danger' : ''} sm" data-act="comic-delete-ep" data-id="${esc(ep.id)}">${ico('trash')}${delEpArm ? '确认删整话?' : '删本话'}</button>
        </div>
      </div>

      ${sets.length > 0 ? renderPresetSetSwitcherHtml(ep, actSetKey) : ''}

      <div class="dp-comic-thumb-strip">
        ${pages.map((pg, idx) => {
          const url = pg.imgId ? getCachedImageUrl(pg.imgId) : '';
          const vLen = (pg.variants || []).length;
          return `
            <div class="dp-comic-thumb-item" data-act="comic-open-reader" data-id="${esc(ep.id)}" data-page="${idx}">
              ${url ? '<img src="' + url + '" alt="P' + (idx + 1) + '">' : '<div class="dp-comic-thumb-empty">' + (pg.status === 'generating' ? '绘图中…' : ('P' + (idx + 1) + ' 待制图')) + '</div>'}
              <span class="dp-comic-thumb-badge">P${idx + 1}${vLen > 1 ? ('·' + vLen + '版') : ''}</span>
            </div>`;
        }).join('')}
      </div>

      <div class="dp-comic-page-list">
        ${pages.map((pg, idx) => {
          const isEdit = editPageIdx === idx;
          const vars = pg.variants || [];
          const curVar = vars[pg.activeVarIdx] || null;
          const delPgArm = ui.comicConfirmDelPage === (ep.id + ':' + idx);
          const delVarArm = ui.comicConfirmDelVar === (ep.id + ':' + idx + ':' + pg.activeVarIdx);
          return `
            <div class="dp-comic-page-row">
              <div class="dp-row" style="justify-content:space-between;gap:5px">
                <div style="min-width:0;flex:1 1 120px">
                  <span class="dp-badge ${pg.imgId ? 'emerald' : (pg.status === 'generating' ? 'gold' : 'violet')}">P${idx + 1} · ${curVar ? esc(curVar.presetLabel) : (pg.status === 'generating' ? '绘制中' : '未出图')}</span>
                  ${vars.length > 1 ? ('<span class="dp-var-pager"><button type="button" class="dp-mini-arrow" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" data-delta="-1">‹</button><span>' + (pg.activeVarIdx + 1) + '/' + vars.length + '</span><button type="button" class="dp-mini-arrow" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" data-delta="1">›</button></span>') : ''}
                </div>
                <div class="dp-row" style="gap:4px">
                  <button class="dp-btn gold sm" data-act="comic-draw-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('image')}${pg.imgId ? '新画一版' : '制图'}</button>
                  <button class="dp-btn sm" data-act="comic-toggle-edit-page" data-idx="${idx}">${ico('edit')}${isEdit ? '收起' : '编词'}</button>
                  ${vars.length > 1 ? ('<button class="dp-btn ' + (delVarArm ? 'danger' : '') + ' sm" data-act="comic-delete-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" title="仅删除当前这一张版本图">' + ico('trash') + (delVarArm ? '确认删版?' : '删此版') + '</button>') : ''}
                  <button class="dp-btn ${delPgArm ? 'danger' : ''} sm" data-act="comic-delete-page" data-id="${esc(ep.id)}" data-idx="${idx}" title="删除整页">${ico('trash')}${delPgArm ? '确认删页?' : (vars.length > 1 ? '删页' : '')}</button>
                </div>
              </div>
              ${pg.textPreview ? '<div class="dp-sub" style="margin-top:3px;color:#cbd5e1;overflow-wrap:anywhere">台词：' + esc(pg.textPreview) + '</div>' : ''}
              ${isEdit ? `
                <div style="margin-top:6px;display:flex;flex-direction:column;gap:5px">
                  <span class="dp-label">正面提示词（修改后自动保存，重绘此页生效）</span>
                  <textarea class="dp-textarea dp-comic-pg-prompt" data-id="${esc(ep.id)}" data-idx="${idx}" rows="4" style="font-size:11px;line-height:1.45">${esc(pg.compiledPrompt || '')}</textarea>
                  <span class="dp-label">漫画专用负面词（已剔除 multiple views / text）</span>
                  <textarea class="dp-textarea dp-comic-pg-neg" data-id="${esc(ep.id)}" data-idx="${idx}" rows="2" style="font-size:11px;line-height:1.4">${esc(pg.compiledNegative || '')}</textarea>
                </div>
              ` : ''}
            </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

/* --- Independent Fixed Vertical Webtoon Reader (#dp-comic-reader) --- */
export function renderComicReaderHtml(ui) {
  const epId = ui.comicReaderEpId;
  if (!epId) return '';
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === epId);
  if (!ep) {
    return `
      <div class="dp-cr-header">
        <button class="dp-btn primary sm" data-act="comic-close-reader">${ico('back')}回到上层</button>
        <div class="dp-cr-title">该话已删除</div>
      </div>
      <div class="dp-empty" style="margin:24px auto">作品不存在或已被删除，请点击左上角回到上层。</div>
    `;
  }
  const pages = ep.pages || [];
  pages.forEach(p => normalizeComicPageVariants(p, ep));
  const doneCount = pages.filter(p => p && p.imgId).length;
  const sets = collectEpisodePresetSets(ep);
  const actSetKey = getActiveEpisodePresetKey(ep);
  const curPresetMeta = resolveCurrentComicPresetMeta(getComicDraft(st));
  const c8List = listChatu8Presets();
  const delEpArm = ui.comicConfirmDelEp === ep.id;

  return `
    <div class="dp-cr-header">
      <div class="dp-row" style="gap:6px;flex:1 1 150px;min-width:0">
        <button class="dp-btn primary sm" data-act="comic-close-reader">${ico('back')}回到上层</button>
        <div class="dp-cr-title">${esc(ep.title || '暗网漫画')}</div>
      </div>
      <div class="dp-row" style="gap:5px;flex:0 0 auto">
        <span class="dp-badge violet">${doneCount}/${pages.length} 页</span>
        ${doneCount > 0 ? `<button class="dp-btn sm" data-act="comic-export-zip" data-id="${esc(ep.id)}">${ico('download')}ZIP</button><button class="dp-btn sm" data-act="comic-export-long" data-id="${esc(ep.id)}">${ico('image')}长图</button>` : ''}
        <button class="dp-btn gold sm" data-act="comic-draw-all" data-id="${esc(ep.id)}" title="以当前预设「${esc(curPresetMeta.presetLabel)}」加画一整套（不覆盖旧图）">${ico('image')}加画一套(${esc(curPresetMeta.presetLabel.slice(0, 7))})</button>
        <button class="dp-btn ${delEpArm ? 'danger' : ''} sm" data-act="comic-delete-ep-reader" data-id="${esc(ep.id)}">${ico('trash')}${delEpArm ? '确认删本话?' : '删本话'}</button>
      </div>
    </div>

    ${(sets.length > 0 || (c8List.connected && c8List.presets.length)) ? (`
      <div class="dp-cr-setbar">
        ${c8List.connected && c8List.presets.length ? ('<select class="dp-select dp-c8-preset-sel" style="flex:0 0 auto;width:auto;max-width:140px;padding:3px 7px;font-size:11px">' + c8List.presets.map(p => '<option value="' + esc(p.name) + '" ' + (p.name === c8List.activePresetName ? 'selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select>') : ''}
        ${sets.length > 0 ? ('<span class="dp-sub" style="flex:0 0 auto;color:#e9d5ff">换套图：</span>' + sets.map(s => {
          const isAct = s.presetKey === actSetKey;
          return '<button type="button" class="dp-chip ' + (isAct ? 'active' : '') + '" data-act="comic-switch-set" data-id="' + esc(ep.id) + '" data-key="' + esc(s.presetKey) + '">' + esc(s.presetLabel) + ' (' + s.pageCount + '/' + pages.length + ')</button>';
        }).join('')) : ''}
      </div>
    `) : ''}

    <div class="dp-cr-scroll" id="dp-cr-scroll">
      <div class="dp-cr-strip">
        ${pages.map((pg, idx) => {
          const vars = pg.variants || [];
          const curVar = vars[pg.activeVarIdx] || null;
          const url = pg.imgId ? getCachedImageUrl(pg.imgId) : '';
          const delPgArm = ui.comicConfirmDelPage === (ep.id + ':' + idx);
          const delVarArm = ui.comicConfirmDelVar === (ep.id + ':' + idx + ':' + pg.activeVarIdx);
          return `
            <div class="dp-cr-page" data-page-idx="${idx}">
              <div class="dp-cr-page-bar">
                <div class="dp-row" style="gap:5px;flex:1 1 130px;min-width:0">
                  <span class="dp-badge ${pg.imgId ? 'emerald' : 'gold'}">P${idx + 1}/${pages.length}</span>
                  ${curVar ? ('<span class="dp-badge violet">' + esc(curVar.presetLabel) + '</span>') : ''}
                  ${vars.length > 1 ? ('<span class="dp-var-pager"><button type="button" class="dp-mini-arrow" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" data-delta="-1" title="上一版/上一画风">‹</button><span>' + (pg.activeVarIdx + 1) + '/' + vars.length + '</span><button type="button" class="dp-mini-arrow" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" data-delta="1" title="下一版/下一画风">›</button></span>') : ''}
                </div>
                <div class="dp-row" style="gap:4px">
                  ${url ? '<button class="dp-btn sm" data-act="comic-zoom-page" data-id="' + esc(ep.id) + '" data-idx="' + idx + '">' + ico('eye') + '大图</button>' : ''}
                  <button class="dp-btn gold sm" data-act="comic-draw-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('refresh')}${url ? '新画一版' : '制图'}</button>
                  ${vars.length > 1 ? ('<button class="dp-btn ' + (delVarArm ? 'danger' : '') + ' sm" data-act="comic-delete-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '">' + ico('trash') + (delVarArm ? '确认删版?' : '删此版') + '</button>') : ''}
                  <button class="dp-btn ${delPgArm ? 'danger' : ''} sm" data-act="comic-delete-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('trash')}${delPgArm ? '确认删页?' : '删页'}</button>
                </div>
              </div>
              ${url ? `
                <div class="dp-cr-img-wrap" data-ep-id="${esc(ep.id)}" data-page-idx="${idx}">
                  <img class="dp-cr-img" src="${url}" alt="第${idx + 1}页" data-act="comic-zoom-page" data-id="${esc(ep.id)}" data-idx="${idx}">
                  ${vars.length > 1 ? '<button type="button" class="dp-cr-var-nav prev" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" data-delta="-1" title="左右切换对比不同预设/重绘版本">‹</button><button type="button" class="dp-cr-var-nav next" data-act="comic-step-var" data-id="' + esc(ep.id) + '" data-idx="' + idx + '" data-delta="1" title="左右切换对比不同预设/重绘版本">›</button>' : ''}
                </div>
              ` : `
                <div class="dp-cr-placeholder">
                  <div style="font-weight:700;color:#fbcfe8;margin-bottom:6px">第 ${idx + 1} 页 ${pg.status === 'generating' ? '正在通过智绘姬绘制中…' : '尚未生成漫画图像'}</div>
                  ${pg.textPreview ? '<div class="dp-sub" style="margin-bottom:8px;max-width:460px;overflow-wrap:anywhere">对白预览：' + esc(pg.textPreview) + '</div>' : ''}
                  <button class="dp-btn primary sm" data-act="comic-draw-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('image')}${pg.status === 'generating' ? '重新排队绘制' : ('立即用智绘姬生成第 ' + (idx + 1) + ' 页')}</button>
                </div>
              `}
            </div>`;
        }).join('')}
      </div>
    </div>

    <div class="dp-cr-float-bar">
      <button class="dp-btn sm" data-act="comic-reader-top" title="回到第一页顶部">${ico('arrowUp')}顶部</button>
      <button class="dp-btn primary sm" data-act="comic-close-reader" title="一键返回上层列表">${ico('back')}回上层</button>
    </div>
  `;
}
