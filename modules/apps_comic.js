// DarkPhone Comic Studio (暗网漫画台) — 漫画台 v1.3.1 NAI V5 电影分镜协议 + 全量世界书/MVU实时状态 + 智绘姬队列制图 + 独立全屏上下滚动漫读器

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS,
  getCachedImageUrl, purgeImageReferences
} from './storage.js';
import { readMvuVars, getSTContext } from './mvu.js';
import { callDarknetLLM, streamDarknetLLM } from './llm.js';
import { enqueueChatu8Job, generateViaChatu8, detectChatu8Status, getChatu8ActivePresetInfo } from './chatu8.js';
import { collectUnifiedCharacters } from './apps_archive.js';
import { getDeduceModeState } from './apps_extra.js';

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
    positive: 'artist:a20190422, 0.5::artist:simuyutou::, 1.2::artist:unajyudayo::, 0.5::artist:Zero Q 0q::, 1.8::masterpiece, best quality::, 1.3::2d anime::, 1.2::cel shaded anime characters::, year 2025, year 2026, amber tones, soft skin, bold linework',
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
    activeEpisodeId: String(d.activeEpisodeId || ''),
    customPos: String(d.customPos || ''),
    customNeg: String(d.customNeg || '')
  };
}

export function saveComicDraft(patch = {}) {
  const st = loadPhoneState();
  const cur = getComicDraft(st);
  st.comicDraft = { ...cur, ...patch };
  savePhoneState(st);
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

export function loadRecentChatIntoComicDraft(countArg = null) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const rawCnt = Number(countArg ?? draft.ctxCount);
  const count = Number.isFinite(rawCnt) && rawCnt >= 1 ? Math.floor(rawCnt) : 1;
  const ctx = getSTContext();
  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  if (!chat.length) throw new Error('当前酒馆聊天记录为空，无法读取 AI 正文');
  // Strictly collect ONLY non-user, non-system AI story replies (NEVER read user input!)
  const aiTurns = [];
  for (let i = chat.length - 1; i >= 0 && aiTurns.length < count; i--) {
    const m = chat[i];
    if (!m || m.is_user || m.is_system || typeof m.mes !== 'string') continue;
    const clean = extractPureAiStoryText(m.mes);
    if (!clean) continue;
    aiTurns.unshift({ floor: i + 1, text: clean });
  }
  if (!aiTurns.length) throw new Error('未在当前聊天中找到可用的 AI 正文楼层');
  const script = aiTurns.length === 1
    ? aiTurns[0].text
    : aiTurns.map((t, idx) => '=== AI 正文第 ' + (idx + 1) + ' 轮（#' + t.floor + '楼）===\n' + t.text).join('\n\n');
  const allChars = collectUnifiedCharacters();
  const detected = allChars
    .filter(c => c && c.name && script.includes(c.name))
    .map(c => c.name)
    .slice(0, 8);
  const nextChars = detected.length ? detected : (draft.selectedChars || []);
  saveComicDraft({ script, ctxCount: count, selectedChars: nextChars });
  return { count: aiTurns.length, totalChars: script.length, detected };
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
  const detected = allChars
    .filter(c => c && c.name && (script.includes(c.name) || routeHit.includes(c.name)))
    .map(c => c.name)
    .slice(0, 6);

  saveComicDraft({
    script,
    selectedChars: detected.length ? detected : getComicDraft(st).selectedChars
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

function splitCaptionText(val) {
  const s = String(val || '').trim();
  const m = /\bText[ \t]*[:：]/i.exec(s);
  if (!m) return { visual: s, text: '' };
  return {
    visual: s.slice(0, m.index).replace(/[,，\s]+$/, '').trim(),
    text: s.slice(m.index + m[0].length).trim()
  };
}

export function compileComicPage(rawImageBlock, cfgArg = null) {
  const draft = cfgArg || getComicDraft();
  const useChatu8Current = draft.styleId === 'chatu8_current';
  const style = COMIC_STYLES[draft.styleId] || COMIC_STYLES.chatu8_current;
  const stylePos = useChatu8Current ? '' : (draft.styleId === 'custom' ? draft.customPos.trim() : style.positive);
  const styleNeg = useChatu8Current
    ? ''
    : ((draft.styleId === 'custom' ? draft.customNeg.trim() : style.negative) || COMIC_STYLES.clean.negative);

  const parsed = parseImageSections(rawImageBlock);
  const allTexts = [];
  const charSlots = [];
  const baseVisuals = [];

  if (stylePos) baseVisuals.push(stylePos);
  if (draft.color === 'mono' && !/monochrome/i.test(stylePos)) {
    baseVisuals.push('monochrome, greyscale, screentone');
  } else if (draft.color === 'full' && !/full color/i.test(parsed.pageBase)) {
    baseVisuals.push('full color');
  }

  const pgBase = splitCaptionText(parsed.pageBase);
  if (pgBase.visual) baseVisuals.push(pgBase.visual);
  if (pgBase.text) allTexts.push(pgBase.text);

  const pgNon = splitCaptionText(parsed.pageNonChar);
  if (pgNon.visual) baseVisuals.push(pgNon.visual);
  if (pgNon.text) allTexts.push(pgNon.text);

  const unifiedParts = [...baseVisuals];
  for (const p of parsed.panels) {
    const pd = splitCaptionText(p.desc);
    const pn = splitCaptionText(p.nonChar);
    const panelSegs = [];
    if (pd.visual) { baseVisuals.push(pd.visual); panelSegs.push(pd.visual); }
    if (pd.text) { allTexts.push(pd.text); panelSegs.push('Text: ' + pd.text); }
    if (pn.visual) { baseVisuals.push(pn.visual); panelSegs.push(pn.visual); }
    if (pn.text) { allTexts.push(pn.text); panelSegs.push('Text: ' + pn.text); }

    for (const c of p.characters) {
      const cp = splitCaptionText(c.positive);
      if (cp.visual) {
        const slotLine = cp.text ? (cp.visual + '\nText: ' + cp.text) : cp.visual;
        panelSegs.push(cp.text ? (cp.visual + ', Text: ' + cp.text) : cp.visual);
        charSlots.push({ positive: slotLine, negative: c.negative || '', center: c.center || '' });
      } else if (cp.text) {
        panelSegs.push('Text: ' + cp.text);
      }
      if (cp.text) allTexts.push(cp.text);
    }
    if (panelSegs.length) unifiedParts.push(panelSegs.join(', '));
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
  if ((draft.formatMode === 'chatu8_roles' || draft.formatMode === 'pipe') && charSlots.length > 0) {
    // Native st-chatu8 NovelAI V5 multi-character syntax (activates Divide_roles -> v4_prompt.caption.char_captions)
    const sceneBlock = noSemi(baseVisuals.filter(Boolean).join(', '));
    const lines = ['Scene Composition: ' + sceneBlock + ';'];
    charSlots.slice(0, 6).forEach((s, idx) => {
      const num = idx + 1;
      const centerStr = s.center ? (' | centers: [' + noSemi(s.center) + ']') : '';
      lines.push('Character ' + num + ' Prompt: ' + noSemi(s.positive) + centerStr + ';');
      if (s.negative) lines.push('Character ' + num + ' UC: ' + noSemi(s.negative) + ';');
    });
    compiledPrompt = lines.join('\n');
  } else {
    const seen = new Set();
    const deduped = [];
    for (const part of unifiedParts) {
      const k = String(part || '').trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      deduped.push(k);
    }
    compiledPrompt = deduped.join(', ');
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
      status: 'pending'
    };
  });

  return { thinking, pages };
}

function buildComicCharContext(selectedChars, scriptText, sd) {
  const allChars = collectUnifiedCharacters();
  const pickedNames = new Set(selectedChars || []);
  for (const c of allChars) {
    if (c && c.name && scriptText.includes(c.name)) pickedNames.add(c.name);
  }
  const blocks = [];
  for (const name of [...pickedNames].slice(0, 8)) {
    const ch = allChars.find(x => x && x.name === name);
    const m = sd?.魔导士?.[name] || null;
    const parts = ['### 角色：' + name];
    if (ch) {
      if (ch.raceLabel || ch.origin) parts.push('人种血统：' + (ch.raceLabel || ch.origin));
      if (ch.age || ch.role) parts.push('身份年龄：' + (ch.age || '') + ' ' + (ch.role || ''));
      if (ch.faceHair) parts.push('五官发色发型：' + ch.faceHair);
      if (ch.body) parts.push('身材体型：' + ch.body);
      if (ch.outfit) parts.push('日常着装：' + ch.outfit);
      if (ch.naiPrompt) parts.push('NAI视觉DNA锚点：' + ch.naiPrompt);
    }
    if (m && typeof m === 'object') {
      const ap = m.外观 || {};
      const stLines = [];
      if (ap.衣着 || ap.当前着装) stLines.push('当前衣着：' + (ap.衣着 || ap.当前着装));
      if (ap.丝袜) stLines.push('丝袜：' + ap.丝袜 + '（破损阶段:' + (ap.丝袜破损阶段 ?? 0) + '/4）');
      if (ap.手套) stLines.push('手套：' + ap.手套);
      if (ap.高跟 || ap.鞋履) stLines.push('鞋履：' + (ap.高跟 || ap.鞋履));
      if (m.堕落值 != null) stLines.push('堕落值:' + m.堕落值 + ' 性欲:' + (m.性欲值 ?? ''));
      if (m.体内状态 || m.当前状态) stLines.push('体内/实时状态：' + (m.体内状态 || m.当前状态));
      if (stLines.length) parts.push('【MVU实时状态】' + stLines.join(' ｜ '));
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
    ? '【对白语言：日文】所有 Text: 原文翻译或写成自然日文漫画台词与拟音，使用 縦書き。'
    : '【对白语言：简体中文】所有 Text: 保留或写成自然简体中文对白与拟音，使用 縦書き（旁白/屏幕字可用 横書き）。';

  const charCtx = buildComicCharContext(draft.selectedChars, script, sd);
  const sysPrompt = String(cfg.prompts?.comic || DEFAULT_PROMPTS.comic);
  const userPrompt = [
    '【本轮漫画面板契约】',
    '- 页数：' + draft.pages + ' 页（严格输出 ' + draft.pages + ' 组 <comic_plan> + <image>）',
    '- 画幅参考：' + draft.size,
    '- ' + genreSpec.hint,
    '- ' + colorRule,
    '- ' + ratingRule,
    '- ' + langRule,
    charCtx ? ('\n【出场角色档案与 MVU 实时着装状态（严禁篡改发色瞳色衣着）】\n' + charCtx) : '',
    '\n【本轮待转译台本 / 剧情正文】\n' + script
  ].filter(Boolean).join('\n');

  const targetMaxTokens = Math.max(Number(cfg.maxTokens) || 4096, Math.min(16384, draft.pages * 1600));
  const modelLabel = cfg.apiMode === 'st' ? '酒馆主连接' : (cfg.apiModel || '未填模型');
  if (onProgress) onProgress('2/3 正在向 API 发送分镜请求（' + modelLabel + ' · ' + draft.pages + '页）...');

  // Strictly preserve full worldbook context; use streamDarknetLLM for live progress & proxy compatibility (auto-falls back to callDarknetLLM when stream is off or st mode)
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

  const firstLineTitle = script.split('\n').map(s => s.replace(/^\[.*?\]:\s*/, '').replace(/^【.*?】\s*/, '').trim()).find(Boolean) || '暗网漫画新作';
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
  }
  savePhoneState(st);
  return true;
}

export function generateComicPageImage(episodeId, pageIdx) {
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === episodeId);
  if (!ep || !ep.pages || !ep.pages[pageIdx]) return Promise.reject(new Error('未找到对应漫画面页'));
  const pg = ep.pages[pageIdx];
  const sizeObj = COMIC_SIZES.find(x => x.id === (ep.size || '832x1216')) || COMIC_SIZES[0];
  const isSpread = /見開きページ|double-page spread/i.test(pg.compiledPrompt || '');
  const width = isSpread && sizeObj.w < sizeObj.h ? sizeObj.h : sizeObj.w;
  const height = isSpread && sizeObj.w < sizeObj.h ? sizeObj.w : sizeObj.h;

  pg.status = 'generating';
  savePhoneState(st);
  try { window.dispatchEvent(new CustomEvent('sakurain-darkphone-comic-updated', { detail: { episodeId, pageIdx } })); } catch {}

  return enqueueChatu8Job({
    label: '漫画《' + ep.title.slice(0, 10) + '》P' + (pageIdx + 1),
    run: () => generateViaChatu8(pg.compiledPrompt, {
      target: '暗网漫画',
      tag: '漫画·' + ep.title.slice(0, 12) + '·P' + (pageIdx + 1),
      skipPrefix: true,
      skipCrossover: true,
      overrideNegative: pg.compiledNegative || '',
      width,
      height
    }),
    onDone: async (rec) => {
      const st2 = loadPhoneState();
      const ep2 = (st2.comicEpisodes || []).find(x => x && x.id === episodeId);
      if (ep2 && ep2.pages && ep2.pages[pageIdx]) {
        const oldId = ep2.pages[pageIdx].imgId;
        ep2.pages[pageIdx].imgId = rec.id;
        ep2.pages[pageIdx].status = 'done';
        savePhoneState(st2);
        if (oldId && oldId !== rec.id) {
          try { await purgeImageReferences(oldId); } catch {}
        }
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
    if (onlyPending && pg.imgId) return;
    queued++;
    generateComicPageImage(episodeId, idx).catch(() => {});
  });
  return queued;
}

export async function deleteComicPage(episodeId, pageIdx) {
  const st = loadPhoneState();
  const epIdx = (st.comicEpisodes || []).findIndex(x => x && x.id === episodeId);
  if (epIdx < 0) return { removedEpisode: false };
  const ep = st.comicEpisodes[epIdx];
  const pg = ep.pages && ep.pages[pageIdx];
  if (!pg) return { removedEpisode: false };
  const oldImgId = pg.imgId;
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
  if (oldImgId) {
    try { await purgeImageReferences(oldImgId); } catch {}
  }
  return { removedEpisode };
}

export async function deleteComicEpisode(episodeId) {
  const st = loadPhoneState();
  const epIdx = (st.comicEpisodes || []).findIndex(x => x && x.id === episodeId);
  if (epIdx < 0) return false;
  const ep = st.comicEpisodes[epIdx];
  const imgIds = (ep.pages || []).map(p => p && p.imgId).filter(Boolean);
  st.comicEpisodes.splice(epIdx, 1);
  if (st.comicDraft && st.comicDraft.activeEpisodeId === episodeId) {
    st.comicDraft.activeEpisodeId = st.comicEpisodes[0]?.id || '';
  }
  savePhoneState(st);
  for (const id of imgIds) {
    try { await purgeImageReferences(id); } catch {}
  }
  return true;
}

/* --- Compact Mobile-First Comic Studio UI (Fixed-height preview strip, never stretches #dp-screen) --- */
export function renderComicApp(ui) {
  const st = loadPhoneState();
  const draft = getComicDraft(st);
  const episodes = Array.isArray(st.comicEpisodes) ? st.comicEpisodes : [];
  const activeEp = episodes.find(e => e && e.id === draft.activeEpisodeId) || episodes[0] || null;
  const tab = ui.comicTab || 'create';
  const c8 = detectChatu8Status();
  const c8Preset = getChatu8ActivePresetInfo();
  const allChars = collectUnifiedCharacters();
  const charSearch = String(ui.comicCharSearch || '').trim().toLowerCase();
  const shownChars = allChars.filter(c => !charSearch || c.name.toLowerCase().includes(charSearch) || String(c.role || '').toLowerCase().includes(charSearch)).slice(0, 36);
  const returnApp = ui.comicReturnApp || '';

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
          const donePages = pages.filter(p => p && p.imgId);
          const coverUrl = donePages[0] ? getCachedImageUrl(donePages[0].imgId) : '';
          const delArm = ui.comicConfirmDelEp === ep.id;
          return `
            <div class="dp-card dp-comic-lib-card">
              <div class="dp-comic-lib-row">
                <div class="dp-comic-lib-cover" data-act="comic-open-reader" data-id="${esc(ep.id)}">
                  ${coverUrl ? '<img src="' + coverUrl + '" alt="cover">' : '<span>' + ico('comic') + '</span>'}
                </div>
                <div style="flex:1 1 160px;min-width:0">
                  <div class="dp-card-title" style="font-size:13px">${esc(ep.title || '未命名话次')}</div>
                  <div class="dp-sub" style="margin-top:2px">
                    ${esc((COMIC_GENRES[ep.genre] || {}).label || ep.genre)} · ${ep.color === 'mono' ? '黑白网点' : '全彩'} · ${donePages.length}/${pages.length}页已出图
                  </div>
                  <div class="dp-row" style="margin-top:7px;gap:5px">
                    <button class="dp-btn primary sm" data-act="comic-open-reader" data-id="${esc(ep.id)}">${ico('bookOpen')}上下滚动阅读</button>
                    <button class="dp-btn gold sm" data-act="comic-select-ep" data-id="${esc(ep.id)}">${ico('edit')}编辑/制图</button>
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
            <button class="dp-btn gold sm" data-act="comic-load-chat">${ico('refresh')}读取 AI 完整正文(${draft.ctxCount}轮)</button>
            <button class="dp-btn sm" data-act="comic-clear-script">${ico('trash')}清空台本</button>
            <button class="dp-btn sm" data-act="comic-toggle-cfg">${ico('settings')}${ui.comicCfgOpen ? '收起参数' : '展开分镜参数'}</button>
          </div>

          <div class="dp-sub" id="dp-comic-summary-line" style="margin-bottom:5px;color:#cbd5e1">
            当前：<b id="dp-comic-pages-lbl">${draft.pages}</b> 页 · <b>${esc((COMIC_STYLES[draft.styleId] || {}).label || '自定义')}</b>${draft.styleId === 'chatu8_current' && c8Preset.connected ? `（${esc(c8Preset.presetName)}）` : ''} · 仅读取 AI 纯净正文（自动过滤用户输入、思维链与吐槽/规划标签）
          </div>

          <textarea class="dp-textarea" id="dp-comic-script" rows="4" style="min-height:84px;max-height:220px;resize:vertical;line-height:1.5;font-size:12px" placeholder="可直接粘贴剧情/台本，或点上方「读取 AI 完整正文」（仅读取完整 AI 正文，不读用户输入和思维链），或在「系统推演」点任意幕「转漫画」导入！">${esc(draft.script)}</textarea>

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
                <label class="dp-field" style="margin:0"><span class="dp-label">读取 AI 正文轮数（默认1轮）</span>
                  <input type="number" class="dp-input" id="dp-comic-ctx-inp" min="1" step="1" inputmode="numeric" value="${draft.ctxCount}" placeholder="1">
                </label>
              </div>

              <div class="dp-row" style="gap:4px;margin-top:6px">
                <span class="dp-sub" style="margin-right:2px">页数快选：</span>
                ${[1, 2, 4, 6, 8, 12].map(n => '<button type="button" class="dp-chip ' + (draft.pages === n ? 'active' : '') + '" data-act="comic-set-pages" data-val="' + n + '">' + n + '页</button>').join('')}
              </div>

              ${draft.styleId === 'chatu8_current' ? `
                <div class="dp-kv" style="margin-top:7px;border-color:rgba(52,211,153,0.4);padding:7px 9px">
                  <div class="dp-sub" style="color:#a7f3d0"><b>${ico('link')} 已直连智绘姬当前预设：</b>${c8Preset.connected ? `${esc(c8Preset.presetName)}（模式:${esc(c8Preset.mode)}${c8Preset.model ? ' / ' + esc(c8Preset.model) : ''}）` : '未检测到智绘姬运行，出图时将直接透传不额外叠加画师串'}</div>
                  ${c8Preset.connected && c8Preset.fixedPrompt ? `<div class="dp-sub" style="margin-top:3px;overflow-wrap:anywhere">前置词：${esc(c8Preset.fixedPrompt.slice(0, 140))}${c8Preset.fixedPrompt.length > 140 ? '…' : ''}</div>` : ''}
                  ${c8Preset.warnComicUcp ? `<div class="dp-sub" style="margin-top:3px;color:#fde68a">提示：智绘姬当前 NovelAI UCP 为「${esc(c8Preset.ucp)}」（内含 multiple views / screentone），画多格漫画建议在智绘姬把 UCP 设为 None 或 Light。</div>` : ''}
                </div>
              ` : ''}

              ${draft.styleId === 'custom' ? `
                <div class="dp-field" style="margin-top:7px"><span class="dp-label">自定义画风正面词</span><input class="dp-input dp-comic-custom-inp" data-key="customPos" value="${esc(draft.customPos)}" placeholder="如 artist:..., masterpiece, best quality"></div>
                <div class="dp-field"><span class="dp-label">自定义漫画负面词（勿含 multiple views / text）</span><input class="dp-input dp-comic-custom-inp" data-key="customNeg" value="${esc(draft.customNeg)}" placeholder="lowres, worst quality, bad anatomy..."></div>
              ` : ''}

              <div class="dp-field" style="margin-top:8px">
                <div class="dp-row" style="justify-content:space-between;margin-bottom:4px">
                  <span class="dp-label" style="margin:0">锁定出场角色档案（已选 ${draft.selectedChars.length} 人 · 自动结合世界书与MVU）</span>
                </div>
                <input class="dp-input" id="dp-comic-char-q" value="${esc(ui.comicCharSearch || '')}" placeholder="搜索档案角色名..." style="margin-bottom:5px;padding:5px 8px;font-size:11.5px">
                <div class="dp-comic-char-chips">
                  ${shownChars.map(c => {
                    const active = draft.selectedChars.includes(c.name);
                    return '<button type="button" class="dp-chip ' + (active ? 'active' : '') + '" data-act="comic-toggle-char" data-name="' + esc(c.name) + '">' + esc(c.name) + '</button>';
                  }).join('')}
                </div>
              </div>
            </div>
          ` : ''}

          <div class="dp-grid-2" style="margin-top:8px">
            <button type="button" class="dp-btn primary sm" data-act="comic-plan-only">${ico('spark')}AI 规划分镜词</button>
            <button type="button" class="dp-btn gold sm" data-act="comic-plan-and-draw">${ico('image')}规划并全部出图</button>
          </div>

          <div id="dp-comic-live-box" style="${(ui.comicStatusText || ui.comicErrorText) ? 'margin-top:7px' : 'display:none;margin-top:7px'}">
            ${ui.comicStatusText ? `<div class="dp-kv" style="border-color:rgba(86,204,242,0.5);color:#bae6fd;font-size:11.5px;padding:7px 9px">${ico('pulse')} ${esc(ui.comicStatusText)}</div>` : ''}
            ${ui.comicErrorText ? `<div class="dp-chat-err-box" style="margin-top:4px"><b>${ico('alert')} 漫画规划失败：</b>${esc(ui.comicErrorText)}</div>` : ''}
          </div>
        </div>

        ${activeEp ? renderActiveEpisodeCompactCard(activeEp, ui) : `
          <div class="dp-empty" style="margin-top:8px">点击上方按钮生成分镜后，可在这里看定高缩略图，并点「上下滚动漫读」进入独立全屏滚动阅读（绝不拉长主界面）。</div>
        `}
      `}
    </div>
  `;
}

function renderActiveEpisodeCompactCard(ep, ui) {
  const pages = ep.pages || [];
  const doneCount = pages.filter(p => p && p.imgId).length;
  const delEpArm = ui.comicConfirmDelEp === ep.id;
  const editPageIdx = Number.isInteger(ui.comicEditPageIdx) ? ui.comicEditPageIdx : -1;

  return `
    <div class="dp-card" style="margin-top:8px;padding:10px">
      <div class="dp-card-head" style="margin-bottom:6px;flex-wrap:wrap;gap:6px">
        <div style="min-width:0;flex:1 1 150px">
          <div class="dp-card-title" style="font-size:13px;color:#fbcfe8">${esc(ep.title || '当前漫画')}</div>
          <div class="dp-sub">${pages.length} 页 · 已出图 ${doneCount} 页 · ${esc((COMIC_STYLES[ep.styleId] || {}).label || '自定义')}</div>
        </div>
        <div class="dp-row" style="gap:5px">
          <button class="dp-btn primary sm" data-act="comic-open-reader" data-id="${esc(ep.id)}">${ico('bookOpen')}上下滚动漫读</button>
          <button class="dp-btn emerald sm" data-act="comic-draw-all" data-id="${esc(ep.id)}">${ico('image')}全页制图</button>
          <button class="dp-btn sm" data-act="comic-recompile-ep" data-id="${esc(ep.id)}" title="按当前选中的画风与NAI格式重新编译提示词">${ico('refresh')}重编译</button>
          <button class="dp-btn ${delEpArm ? 'danger' : ''} sm" data-act="comic-delete-ep" data-id="${esc(ep.id)}">${ico('trash')}${delEpArm ? '确认删整话?' : '删本话'}</button>
        </div>
      </div>

      <div class="dp-comic-thumb-strip">
        ${pages.map((pg, idx) => {
          const url = pg.imgId ? getCachedImageUrl(pg.imgId) : '';
          return `
            <div class="dp-comic-thumb-item" data-act="comic-open-reader" data-id="${esc(ep.id)}" data-page="${idx}">
              ${url ? '<img src="' + url + '" alt="P' + (idx + 1) + '">' : '<div class="dp-comic-thumb-empty">' + (pg.status === 'generating' ? '绘图中…' : ('P' + (idx + 1) + ' 待制图')) + '</div>'}
              <span class="dp-comic-thumb-badge">P${idx + 1}</span>
            </div>`;
        }).join('')}
      </div>

      <div class="dp-comic-page-list">
        ${pages.map((pg, idx) => {
          const isEdit = editPageIdx === idx;
          const delPgArm = ui.comicConfirmDelPage === (ep.id + ':' + idx);
          return `
            <div class="dp-comic-page-row">
              <div class="dp-row" style="justify-content:space-between;gap:5px">
                <div style="min-width:0;flex:1 1 110px">
                  <span class="dp-badge ${pg.imgId ? 'emerald' : (pg.status === 'generating' ? 'gold' : 'violet')}">P${idx + 1} · ${pg.imgId ? '已出图' : (pg.status === 'generating' ? '排队/绘制中' : '未出图')}</span>
                  <span class="dp-sub" style="margin-left:4px">${pg.panelCount || 1}格</span>
                </div>
                <div class="dp-row" style="gap:4px">
                  <button class="dp-btn gold sm" data-act="comic-draw-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('image')}${pg.imgId ? '重绘' : '制图'}</button>
                  <button class="dp-btn sm" data-act="comic-toggle-edit-page" data-idx="${idx}">${ico('edit')}${isEdit ? '收起' : '编词'}</button>
                  <button class="dp-btn ${delPgArm ? 'danger' : ''} sm" data-act="comic-delete-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('trash')}${delPgArm ? '确认?' : ''}</button>
                </div>
              </div>
              ${pg.textPreview ? '<div class="dp-sub" style="margin-top:3px;color:#cbd5e1;overflow-wrap:anywhere">台词：' + esc(pg.textPreview) + '</div>' : ''}
              ${isEdit ? `
                <div style="margin-top:6px;display:flex;flex-direction:column;gap:5px">
                  <span class="dp-label">正面提示词（修改后自动保存，点重绘生效）</span>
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
  const doneCount = pages.filter(p => p && p.imgId).length;
  const delEpArm = ui.comicConfirmDelEp === ep.id;

  return `
    <div class="dp-cr-header">
      <div class="dp-row" style="gap:6px;flex:1 1 150px;min-width:0">
        <button class="dp-btn primary sm" data-act="comic-close-reader">${ico('back')}回到上层</button>
        <div class="dp-cr-title">${esc(ep.title || '暗网漫画')}</div>
      </div>
      <div class="dp-row" style="gap:5px;flex:0 0 auto">
        <span class="dp-badge violet">${doneCount}/${pages.length} 页</span>
        <button class="dp-btn gold sm" data-act="comic-draw-all" data-id="${esc(ep.id)}">${ico('image')}补全出图</button>
        <button class="dp-btn ${delEpArm ? 'danger' : ''} sm" data-act="comic-delete-ep-reader" data-id="${esc(ep.id)}">${ico('trash')}${delEpArm ? '确认删本话?' : '删本话'}</button>
      </div>
    </div>

    <div class="dp-cr-scroll" id="dp-cr-scroll">
      <div class="dp-cr-strip">
        ${pages.map((pg, idx) => {
          const url = pg.imgId ? getCachedImageUrl(pg.imgId) : '';
          const delPgArm = ui.comicConfirmDelPage === (ep.id + ':' + idx);
          return `
            <div class="dp-cr-page" data-page-idx="${idx}">
              <div class="dp-cr-page-bar">
                <span class="dp-badge ${pg.imgId ? 'emerald' : 'gold'}">第 ${idx + 1} / ${pages.length} 页</span>
                <div class="dp-row" style="gap:4px">
                  ${url ? '<button class="dp-btn sm" data-act="comic-zoom-page" data-id="' + esc(ep.id) + '" data-idx="' + idx + '">' + ico('eye') + '大图</button>' : ''}
                  <button class="dp-btn gold sm" data-act="comic-draw-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('refresh')}${url ? '重绘' : '制图'}</button>
                  <button class="dp-btn ${delPgArm ? 'danger' : ''} sm" data-act="comic-delete-page" data-id="${esc(ep.id)}" data-idx="${idx}">${ico('trash')}${delPgArm ? '确认删除?' : '删页'}</button>
                </div>
              </div>
              ${url ? `
                <img class="dp-cr-img" src="${url}" alt="第${idx + 1}页" data-act="comic-zoom-page" data-id="${esc(ep.id)}" data-idx="${idx}">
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
