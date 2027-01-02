// Built-in Regex Engine for Sakurain DarkPhone OS
// Handles Voice (<Talk-Emo>), WeChat (<darkmsg>/<wechat>/<wx>/<微信>), and System Sync tags natively inside the plugin
// without requiring external SillyTavern regex JSON imports (plus optional one-click sync to ST Regex Extension).

import { loadConfig } from './storage.js';
import { getSTContext } from './mvu.js';

export const DARKMSG_TAG_RE = /<(?:darkmsg|wechat|wx|微信)(?=\s|>)([^>]*)>([\s\S]*?)<\/(?:darkmsg|wechat|wx|微信)\s*>/gi;
export const TALK_EMO_TAG_RE = /<Talk-Emo\s*>[\s\S]*?(?:<\/Talk-Emo\s*>|$)/gi;
export const DARKPHONE_INTERNAL_TAG_RE = /<(?:darkphone_sync|deduce_guide|LorebookEdit)\b[^>]*>[\s\S]*?<\/(?:darkphone_sync|deduce_guide|LorebookEdit)\s*>/gi;

const PROSE_UNWRAP_TAGS = new Set([
  'story', 'content', 'main', 'prose', 'narrative', 'body', 'chapter', 'output', 'response', 'reply', 'text',
  'p', 'span', 'b', 'i', 'em', 'strong', 'u', 's', 'del', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'ruby', 'rt', 'rp', 'font', 'mark', 'small', 'sub', 'sup', 'q'
]);

/**
 * Shared pure-prose floor extractor (aligned 1:1 with Comic floor extraction):
 * Strips <think>/<thinking>/<plan>/<planning>/<konatan_planning~>/<tucao>/<UpdateVariable>/<status>/<details>/<darkmsg>/<Talk-Emo>/<darkphone_sync>
 * and leaked MVU JSON/YAML blocks while unwrapping harmless prose tags.
 */
export function extractPureAiStoryText(raw) {
  let s = String(raw || '').replace(/\r\n?/g, '\n');
  s = s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<div\s+class="(?:custom-)?n5c-page"[\s\S]*?<\/div>/gi, '')
    .replace(/<StatusPlaceHolder\s*\/?>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\[\[N5C_HISTORY_[^\]]*\]\]/g, '');
  for (let pass = 0; pass < 8; pass++) {
    const prev = s;
    s = s.replace(/<([A-Za-z0-9_\u4e00-\u9fff~.:-]+)(?:\s[^<>]*)?>([\s\S]*?)<\/\1\s*>/g, (_full, tagName, inner) => {
      const low = String(tagName || '').toLowerCase();
      if (PROSE_UNWRAP_TAGS.has(low)) return inner;
      return '';
    });
    if (s === prev) break;
  }
  const orphanEnd = s.match(/^([\s\S]*?)<\/(?:think|thinking|thought|thoughts|reasoning|cot|plan|planning|analysis|tucao|[A-Za-z0-9_~.-]*(?:think|plan|cot|tucao|reason|meta)[A-Za-z0-9_~.-]*)\s*>/i);
  if (orphanEnd) s = s.slice(orphanEnd[0].length);
  s = s.replace(/<(?:think|thinking|thought|thoughts|reasoning|cot|plan|planning|analysis|tucao|UpdateVariable|status|details|[A-Za-z0-9_~.-]*(?:think|plan|cot|tucao|reason)[A-Za-z0-9_~.-]*)\b[^>]*>[\s\S]*$/i, '');
  s = s
    .replace(/```(?:json|json_patch|yaml|yml)?\s*\n[\s\S]*?(?:stat_data|UpdateVariable|"op"\s*:\s*"(?:replace|add|remove)")[\s\S]*?```/gi, '')
    .replace(/<Talk-Emo\s*>[\s\S]*$/gi, '')
    .replace(/<(?:darkmsg|wechat|wx|微信)\b[^>]*>[\s\S]*$/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s;
}

export const BUILTIN_ST_REGEX_SCRIPTS = Object.freeze([
  {
    id: '94b8c3d1-7e20-4f82-9a14-darkphone-talkemo',
    scriptName: 'DarkPhone Builtin · 语音 Talk-Emo 不发送给 LLM',
    findRegex: '/<Talk-Emo\\s*>[\\s\\S]*?(?:<\\/Talk-Emo\\s*>|$)/gi',
    replaceString: '',
    trimStrings: [],
    placement: [2],
    disabled: false,
    markdownOnly: false,
    promptOnly: true,
    runOnEdit: false,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null
  },
  {
    id: '94b8c3d1-7e20-4f82-9a14-darkphone-darkmsg-prompt',
    scriptName: 'DarkPhone Builtin · 微信 darkmsg/wechat 历史防污染',
    findRegex: '/<(?:darkmsg|wechat|wx|微信)(?=\\s|>)[^>]*>[\\s\\S]*?<\\/(?:darkmsg|wechat|wx|微信)\\s*>/gi',
    replaceString: '',
    trimStrings: [],
    placement: [1, 2],
    disabled: false,
    markdownOnly: false,
    promptOnly: true,
    runOnEdit: false,
    substituteRegex: 0,
    minDepth: 2,
    maxDepth: null
  },
  {
    id: '94b8c3d1-7e20-4f82-9a14-darkphone-darkmsg-display',
    scriptName: 'DarkPhone Builtin · 微信 darkmsg/wechat 正文隐藏防裸露',
    findRegex: '/<(?:darkmsg|wechat|wx|微信)(?=\\s|>)[^>]*>[\\s\\S]*?<\\/(?:darkmsg|wechat|wx|微信)\\s*>/gi',
    replaceString: '',
    trimStrings: [],
    placement: [1, 2],
    disabled: false,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null
  },
  {
    id: '94b8c3d1-7e20-4f82-9a14-darkphone-sync-guard',
    scriptName: 'DarkPhone Builtin · 同步标记防裸露',
    findRegex: '/<(?:darkphone_sync|deduce_guide|LorebookEdit)\\b[^>]*>[\\s\\S]*?<\\/(?:darkphone_sync|deduce_guide|LorebookEdit)\\s*>/gi',
    replaceString: '',
    trimStrings: [],
    placement: [1, 2],
    disabled: false,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null
  }
]);

function parseTagAttrs(attrStr) {
  const out = {};
  for (const m of String(attrStr || '').matchAll(/([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? '').trim();
  }
  return out;
}

export function extractDarkmsgChipsFromText(rawText) {
  const src = String(rawText || '');
  const list = [];
  let idx = 0;
  for (const m of src.matchAll(/<(?:darkmsg|wechat|wx|微信)(?=\s|>)([^>]*)>([\s\S]*?)<\/(?:darkmsg|wechat|wx|微信)\s*>/gi)) {
    const attrs = parseTagAttrs(m[1]);
    let body = String(m[2] || '').trim();
    let from = attrs.from || attrs.sender || attrs.name || '';
    let to = attrs.to || attrs.target || attrs.char || attrs.receiver || '';
    if (!from && !to && body.includes('|')) {
      const segs = body.split('|');
      if (segs.length >= 3) {
        from = segs[0].trim();
        to = segs[1].trim();
        body = segs.slice(2).join('|').trim();
      }
    }
    const typeAttr = String(attrs.type || attrs.kind || '').toLowerCase();
    const tagAttr = String(attrs.tag || '').trim();
    const voiceRe = /^(?:[\[【（(]\s*(?:语音(?:消息)?|voice)\s*(?:(\d{1,3})\s*(?:秒|s|"|″|''))?\s*(?:[:：]\s*([^\]】）)]+))?\s*[\]】）)]\s*[:：]?\s*)/i;
    const vm = body.match(voiceRe);
    const isVoice = Boolean(typeAttr === 'voice' || typeAttr === 'audio' || /语音|音频|voice/i.test(tagAttr) || vm);
    if (vm) {
      const tail = body.slice(vm[0].length).trim();
      body = [vm[2] || '', tail].filter(Boolean).join(' ').trim() || body;
    }
    const isImage = !isVoice && Boolean(
      typeAttr === 'image' || typeAttr === 'photo' || typeAttr === 'selfie'
      || attrs.img || attrs.image || attrs.prompt
      || /自拍|照片|图片|私照|photo|image|selfie/i.test(tagAttr)
    );
    const speaker = from || to || attrs.group || '加密微信';
    list.push({
      index: idx++,
      start: m.index,
      end: m.index + m[0].length,
      raw: m[0],
      from,
      to,
      speaker,
      group: attrs.group || '',
      channel: attrs.channel || '',
      isVoice,
      isImage,
      body
    });
  }
  return list;
}

export function stripTalkEmoTags(text) {
  return String(text ?? '')
    .replace(TALK_EMO_TAG_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

export function stripDarkmsgTags(text) {
  return String(text ?? '')
    .replace(DARKMSG_TAG_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

export function stripInternalSyncTags(text) {
  return String(text ?? '')
    .replace(DARKPHONE_INTERNAL_TAG_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

/**
 * Built-in prompt history sanitizer: runs automatically before LLM prompt submission.
 * Preserves system/worldbook instruction entries intact.
 */
export function applyBuiltinPromptRegexes(evDataChat, cfgOverride = null) {
  if (!Array.isArray(evDataChat)) return evDataChat;
  const cfg = cfgOverride || loadConfig();
  const f = cfg.fishTts || {};
  const stripVoice = f.stripPromptTalkEmo !== false;
  const stripWx = f.stripPromptDarkmsg !== false;
  if (!stripVoice && !stripWx) return evDataChat;

  // Keep recent 2 non-system messages' <darkmsg> so ongoing WeChat context stays coherent, strip older ones
  const nonSysIndices = [];
  for (let i = 0; i < evDataChat.length; i++) {
    const m = evDataChat[i];
    if (m && m.role !== 'system' && typeof m.content === 'string') {
      nonSysIndices.push(i);
    }
  }
  const wxCutoff = nonSysIndices.length > 2 ? nonSysIndices[nonSysIndices.length - 2] : Infinity;

  for (const idx of nonSysIndices) {
    const m = evDataChat[idx];
    let content = m.content;
    if (stripVoice && /<Talk-Emo\s*>/i.test(content)) {
      content = stripTalkEmoTags(content);
    }
    if (stripWx && idx < wxCutoff && /<(?:darkmsg|wechat|wx|微信)(?=\s|>)/i.test(content)) {
      content = stripDarkmsgTags(content);
    }
    if (/<(?:darkphone_sync|deduce_guide|LorebookEdit)\b/i.test(content)) {
      content = stripInternalSyncTags(content);
    }
    m.content = content;
  }
  return evDataChat;
}

/**
 * Built-in display-layer formatter (for messageFormatter AFTER_REGEX):
 * Converts <darkmsg>/<wechat>/<wx>/<微信> into clean ⟦DPWX#⟧ chips (or strips them)
 * and strips internal <darkphone_sync>/<deduce_guide> tags.
 */
export function applyBuiltinDisplayRegexes(text, cfgOverride = null) {
  const cfg = cfgOverride || loadConfig();
  const f = cfg.fishTts || {};
  if (f.builtinRegexEnabled === false) return String(text ?? '');
  let out = String(text ?? '');
  out = out.replace(DARKPHONE_INTERNAL_TAG_RE, '');

  const wxMode = f.darkmsgDisplayMode || 'chip';
  if (wxMode !== 'raw' && /<(?:darkmsg|wechat|wx|微信)(?=\s|>)/i.test(out)) {
    let wxIdx = 0;
    out = out.replace(/<(?:darkmsg|wechat|wx|微信)(?=\s|>)([^>]*)>([\s\S]*?)<\/(?:darkmsg|wechat|wx|微信)\s*>/gi, () => {
      const i = wxIdx++;
      return wxMode === 'chip' ? `\n⟦DPWX${i}⟧\n` : '';
    });
  }
  return out;
}

export async function installAllBuiltinStRegexes() {
  const ctx = getSTContext();
  if (!ctx) throw new Error('未检测到 SillyTavern 上下文');
  if (ctx.extensionSettings?.disabledExtensions?.includes('regex')) {
    throw new Error('酒馆 Regex 扩展已禁用（插件内置正则仍正常工作，无需开启酒馆 Regex）');
  }
  let engine = null;
  for (const path of ['/scripts/extensions/regex/engine.js', '../../../extensions/regex/engine.js']) {
    try {
      engine = await import(path);
      if (engine) break;
    } catch {}
  }
  if (!engine || !engine.getScriptsByType || !engine.saveScriptsByType || engine.SCRIPT_TYPES?.GLOBAL === undefined) {
    throw new Error('无法加载酒馆正则接口（插件内置正则已自动生效，可忽略）');
  }
  const type = engine.SCRIPT_TYPES.GLOBAL;
  const scripts = engine.getScriptsByType(type);
  if (!Array.isArray(scripts)) throw new Error('酒馆正则列表格式异常');
  const ids = new Set(BUILTIN_ST_REGEX_SCRIPTS.map(s => s.id));
  const next = scripts.filter(s => s && !ids.has(s.id));
  for (const s of BUILTIN_ST_REGEX_SCRIPTS) {
    next.push(JSON.parse(JSON.stringify(s)));
  }
  await engine.saveScriptsByType(next, type);
  return BUILTIN_ST_REGEX_SCRIPTS.length;
}
