// Independent Fish Audio TTS Engine + Standalone Voice Worldbook + Click-to-Play Chat Inline Controls
// Strictly single-line click-to-play (no auto-chaining) so dialogue never outpaces narrative reading.

import { loadConfig, saveConfig } from './storage.js';
import { getSTContext } from './mvu.js';
import { getWorldInfoApi, loadBookData, saveWorldInfoJson, clearWorldbookCaches } from './worldbook.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import {
  extractDarkmsgChipsFromText, applyBuiltinDisplayRegexes,
  stripTalkEmoTags, installAllBuiltinStRegexes, extractPureAiStoryText
} from './builtin_regex.js';

export const FISH_ENGINES = ['s2.1-pro-free', 's2.1-pro', 's2-pro', 's1', 'drama-3', 'drama-3-preview'];
export const FISH_VOICE_LANGUAGES = Object.freeze({
  zh: 'FA_FORMAT · 中文',
  ja: 'FA_FORMAT · 日语',
  en: 'FA_FORMAT · 英语'
});

const TALK_EMO_PROMPT_REGEX = Object.freeze({
  id: '94b8c3d1-7e20-4f82-9a14-darkphone-talkemo',
  scriptName: 'DarkPhone Fish 语音：Talk-Emo 不发送给 LLM',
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
});

/* ==================== 1. Standalone Voice Worldbook Templates ==================== */

const FISH_ENTRY_ZH = `<talk_emo>
# Mandatory Narrative + Expressive Chinese Voice Acting Protocol (Fish Audio S2)

Write vivid literary narration and provide voice-actor-grade Mandarin Chinese Fish Audio S2 voice metadata for EVERY spoken line or explicit first-person inner monologue.

## 1. REQUIRED OUTPUT PAIR

Every narrative paragraph containing eligible dialogue MUST be immediately followed by its complete voice line on the very next line:

Narrative paragraph containing the character's dialogue.
<Talk-Emo>CharacterName|zh|"[English Fish S2 acting tags]中文台词"</Talk-Emo>

BOTH parts are mandatory:
- Never output dialogue-bearing narration without its voice line.
- Never output a voice line without its corresponding narrative paragraph.
- Pure narration without dialogue requires no voice line.
- Finish each paragraph-and-voice pair immediately before starting the next paragraph. Never collect voice lines at the end.

## 2. EXACT VOICE FORMAT

<Talk-Emo>CharacterName|zh|"Chinese dialogue with Fish S2 inline tags"</Talk-Emo>

Mandatory syntax:
- Begin with literal <Talk-Emo> and end with literal </Talk-Emo> on its own line.
- Keep CharacterName consistent with the narrative (use the protagonist's actual name or 主角 when the protagonist speaks).
- Use exactly two | separators, language field set to zh, and enclose voice text in straight double quotes (use “” inside if needed).
- No code fences, bullets, or explanatory prefixes.
- The outer <talk_emo> tags delimit instructions only; never output <talk_emo> or </talk_emo> in story output.

## 3. VOICE-ACTOR PERFORMANCE & DYNAMIC EMOTIONAL ARC (CRITICAL!)

Do NOT write flat, robotic lines or slap only one generic tag like [happy] / [sad] at the start of a whole sentence!
Act like a top-tier voice actor directing Fish Audio S2 at the WORD LEVEL:
- Read the surrounding paragraph's physical cues (breath, flushed cheeks, trembling fingers, close-up whisper, clenched jaw, wet gasp, tears, arousal, teasing smirk) and translate them directly into vivid English inline tags in [square brackets].
- Place each tag IMMEDIATELY BEFORE the exact phrase or breath it shapes.
- Build a **mid-sentence emotional arc** (2–6 tags per emotional or sensual line, max 10): e.g. start restrained → catch breath mid-sentence → break, melt, or drop into a husky whisper at the end.
- Use natural spoken rhythm inside the quotes: keep breathy pauses (……), stuttering hesitation (别、别这样……), and soft vocal breaths (唔…… / 哈啊…… / 嗯……) so Fish S2 physically vocalizes the gasp, catch in the throat, and trailing exhale.
- Keep ONLY spoken dialogue + vocal reactions + English [bracketed tags] inside <Talk-Emo>. Never include narration or parenthetical stage notes.

## 4. FISH AUDIO S2 VOCAL & SENSUAL TAG PALETTE

Fish Audio S2 natively understands both short tags and rich natural-language vocal directives in English brackets:

1) **Breath & Airiness (气声与呼吸控制)**:
   [soft inhale], [sharp intake of breath], [slow warm exhale], [heavy breathing], [ragged panting], [short breathless gasp], [sighing softly], [sniffing], [swallowing hard]

2) **Nuanced Drama, Attitude & Micro-Emotions (日常细腻情感与戏剧张力)**:
   [cold and mocking tone], [low dangerous voice], [playful teasing chuckle], [shy hesitant mumble], [flustered stammering], [voice trembling with anger], [bitter forced smile], [voice cracking slightly], [heartbroken choked voice], [suppressed sob], [gentle fond whisper], [speaking slowly and intimately], [urgent breathless pace], [pitch up], [pitch down], [slight pause], [long pause]

3) **Intimate / Sensual / NSFW Escalation — 4-Stage "齁感" Acting Guide (情色与亲密戏分层演法)**:
   NEVER mislabel sensual pleasure or arousal as plain [scared] or dry [crying]! Match the exact stage of arousal:
   - **Stage 1 · 撩拨/贴耳低语/黏腻拉丝 (Teasing & Foreplay)**:
     [sultry husky whisper], [low seductive tone], [warm breath near ear], [soft breathy giggle], [teasing languid drawl], [speaking slowly and intimately]
   - **Stage 2 · 动情/忍耐/嘴硬发软 (Arousal & Restraint Melting)**:
     [stifled sensual gasp], [trying to hold back a moan], [breathless shaky voice], [flustered breathless stutter], [soft wet whimper], [voice softening and melting]
   - **Stage 3 · 深入/失守/急促娇喘 (Deep Pleasure & Losing Control)**:
     [heavy breathless panting], [soft sensual moan], [gasping in pleasure], [shaky aroused whimper], [pleading breathy voice], [quickening ragged breath], [moaning softly]
   - **Stage 4 · 顶峰/高潮/崩坏余韵 (Peak Climax & Afterglow)**:
     [voice breaking with pleasure], [breathless high-pitched gasp], [sobbing softly in ecstasy], [climaxing breathless tremble], [exhausted melting sigh], [weak languid whisper]

## 5. LOCAL MERGING & SPEAKER CHANGES

- One voice line belongs to ONE character only.
- If the same character speaks multiple quotes in one paragraph, merge them in order with [slight pause] or [long pause] (plus any shift in breath/tone) between quotes.
- Finish the current character's paragraph + <Talk-Emo> before another character speaks.

## 6. HIGH-EXPRESSIVENESS EXAMPLES

Example A (Tension & Emotional Shift):
“把门打开。”陈锋站在台阶下，指节抵着门框，声音压得又冷又沉。
<Talk-Emo>陈锋|zh|"[low dangerous voice]把门打开。"</Talk-Emo>
林遥背抵着门板，眼眶发红，声音先是强撑着发硬，末尾却控制不住地抖了一下。“你先告诉我……他在哪里？你是不是已经把他……”
<Talk-Emo>林遥|zh|"[restrained shaky voice]你先告诉我……[slight pause][voice cracking slightly]他在哪里？[suppressed sob][breathless shaky voice]你是不是已经把他……"</Talk-Emo>

Example B (Sensual Teasing / Ear Whisper):
她贴近他耳廓，温热的吐息扫过耳垂，尾音拖得又软又钩人。“怎么呼吸乱了呀……刚才不是很能装正经吗？”
<Talk-Emo>苏婉|zh|"[warm breath near ear][sultry husky whisper]怎么呼吸乱了呀……[soft breathy giggle][teasing languid drawl]刚才……不是很能装正经吗？"</Talk-Emo>

Example C (Intimate / NSFW Intense Arousal — Proper Sensual Direction):
她咬着唇想忍住，腰肢却不受控制地软下去，破碎的喘息从喉咙里溢出来。“唔……慢、慢一点……那里太深了……哈啊……脑子要化掉了……不要停……”
<Talk-Emo>嘉欣|zh|"[stifled sensual gasp]唔……[flustered breathless stutter]慢、慢一点……[soft sensual moan][shaky aroused whimper]那里太深了……[heavy breathless panting]哈啊……[voice breaking with pleasure]脑子要化掉了……[pleading breathy voice]不要停……"</Talk-Emo>

Example D (Climax & Exhausted Afterglow):
高潮的余韵让她整个人瘫软在怀里，胸口剧烈起伏，连吐字都带着湿漉漉的懒散气音。“哈……不行了……真的被你弄坏掉了……”
<Talk-Emo>嘉欣|zh|"[climaxing breathless tremble]哈……[exhausted melting sigh]不行了……[weak languid whisper]真的……被你弄坏掉了……"</Talk-Emo>

### WARNING — EVERY DIALOGUE-BEARING PARAGRAPH REQUIRES ITS IMMEDIATE, EXPRESSIVE, COMPLETE <Talk-Emo>CharacterName|zh|"[Fish S2 tags]中文台词"</Talk-Emo> LINE. ###
</talk_emo>`;

const FISH_ENTRY_JA = `<talk_emo>
# Mandatory Narrative + Expressive Japanese Voice Acting Protocol (Fish Audio S2)

Write vivid literary narration and provide voice-actor-grade Japanese Fish Audio S2 voice metadata for EVERY spoken line or explicit first-person inner monologue.

## 1. REQUIRED OUTPUT PAIR

Every narrative paragraph containing eligible dialogue MUST be immediately followed by its complete voice line:

Narrative paragraph containing the character's dialogue.
<Talk-Emo>CharacterName|ja|"[English Fish S2 acting tags]日本語の台詞"</Talk-Emo>

Mandatory syntax:
- Begin with <Talk-Emo> and end with </Talk-Emo> on its own line; exact two | separators; language set to ja; straight double quotes around dialogue.
- Translate or preserve dialogue in natural, emotional spoken Japanese with 2–6 word-level English Fish S2 inline tags placed right before each emotional beat (max 10 tags).
- Pure narration without dialogue requires no voice line.

## 2. DYNAMIC ACTING & SENSUAL DIRECTION (Fish Audio S2)

Do NOT output flat lines with a single dry tag. Match physical/emotional cues with rich English directives:
- Breath: [soft inhale], [sharp intake of breath], [slow warm exhale], [heavy breathing], [ragged panting], [short breathless gasp], [sighing softly]
- Drama: [cold and mocking tone], [low dangerous voice], [playful teasing chuckle], [shy hesitant mumble], [voice trembling with anger], [voice cracking slightly], [heartbroken choked voice], [suppressed sob], [gentle fond whisper], [slight pause], [long pause]
- Intimate/NSFW (NEVER use plain [scared] for arousal!):
  [sultry husky whisper], [warm breath near ear], [stifled sensual gasp], [trying to hold back a moan], [breathless shaky voice], [soft wet whimper], [heavy breathless panting], [soft sensual moan], [gasping in pleasure], [pleading breathy voice], [voice breaking with pleasure], [sobbing softly in ecstasy], [exhausted melting sigh], [weak languid whisper]
- Preserve breathy pauses (……), stutters, and soft vocal breaths (んっ…… / はぁ…… / あっ……) inside the spoken line.

Example (Sensual):
<Talk-Emo>美咲|ja|"[stifled sensual gasp]んっ……[flustered breathless stutter]ま、待って……[soft sensual moan][shaky aroused whimper]そこ、だめなの……[heavy breathless panting]はぁっ……[voice breaking with pleasure]おかしくなっちゃう……"</Talk-Emo>

### WARNING — EVERY DIALOGUE-BEARING PARAGRAPH REQUIRES ITS IMMEDIATE, EXPRESSIVE, COMPLETE <Talk-Emo>CharacterName|ja|"[Fish S2 tags]日本語の台詞"</Talk-Emo> LINE. ###
</talk_emo>`;

const FISH_ENTRY_EN = `<talk_emo>
# Mandatory Narrative + Expressive English Voice Acting Protocol (Fish Audio S2)

Write vivid literary narration and provide voice-actor-grade English Fish Audio S2 voice metadata for EVERY spoken line or explicit first-person inner monologue.

## 1. REQUIRED OUTPUT PAIR

Every narrative paragraph containing eligible dialogue MUST be immediately followed by its complete voice line:

Narrative paragraph containing the character's dialogue.
<Talk-Emo>CharacterName|en|"[English Fish S2 acting tags]English dialogue"</Talk-Emo>

Mandatory syntax:
- Begin with <Talk-Emo> and end with </Talk-Emo> on its own line; exact two | separators; language set to en; straight double quotes around dialogue.
- Use 2–6 word-level English Fish S2 inline tags placed right before each emotional or breath beat (max 10 tags).
- Pure narration without dialogue requires no voice line.

## 2. DYNAMIC ACTING & SENSUAL DIRECTION (Fish Audio S2)

Do NOT output flat lines with a single dry tag. Match physical/emotional cues with rich English directives:
- Breath: [soft inhale], [sharp intake of breath], [slow warm exhale], [heavy breathing], [ragged panting], [short breathless gasp], [sighing softly]
- Drama: [cold and mocking tone], [low dangerous voice], [playful teasing chuckle], [shy hesitant mumble], [voice trembling with anger], [voice cracking slightly], [heartbroken choked voice], [suppressed sob], [gentle fond whisper], [slight pause], [long pause]
- Intimate/NSFW (NEVER use plain [scared] for arousal!):
  [sultry husky whisper], [warm breath near ear], [stifled sensual gasp], [trying to hold back a moan], [breathless shaky voice], [soft wet whimper], [heavy breathless panting], [soft sensual moan], [gasping in pleasure], [pleading breathy voice], [voice breaking with pleasure], [sobbing softly in ecstasy], [exhausted melting sigh], [weak languid whisper]

### WARNING — EVERY DIALOGUE-BEARING PARAGRAPH REQUIRES ITS IMMEDIATE, EXPRESSIVE, COMPLETE <Talk-Emo>CharacterName|en|"[Fish S2 tags]English dialogue"</Talk-Emo> LINE. ###
</talk_emo>`;

export function buildFishVoiceWorldbookData(language = 'zh') {
  const lang = ['zh', 'ja', 'en'].includes(language) ? language : 'zh';
  const makeEntry = (uid, comment, content, enabled) => ({
    uid,
    key: [],
    keysecondary: [],
    comment,
    content,
    constant: true,
    vectorized: false,
    selective: false,
    selectiveLogic: 0,
    addMemo: true,
    order: 100,
    position: 4,
    disable: !enabled,
    excludeRecursion: true,
    preventRecursion: true,
    delayUntilRecursion: false,
    probability: 100,
    useProbability: true,
    depth: 1,
    group: '',
    groupOverride: false,
    groupWeight: 100,
    scanDepth: null,
    caseSensitive: null,
    matchWholeWords: null,
    useGroupScoring: null,
    automationId: '',
    role: null,
    sticky: 0,
    cooldown: 0,
    delay: 0
  });
  return {
    entries: {
      '0': makeEntry(0, FISH_VOICE_LANGUAGES.zh, FISH_ENTRY_ZH, lang === 'zh'),
      '1': makeEntry(1, FISH_VOICE_LANGUAGES.ja, FISH_ENTRY_JA, lang === 'ja'),
      '2': makeEntry(2, FISH_VOICE_LANGUAGES.en, FISH_ENTRY_EN, lang === 'en')
    }
  };
}

function setGlobalWorldbookMount(bookName, mount) {
  const clean = String(bookName || '').trim();
  if (!clean) return false;
  let changed = false;
  try {
    if (typeof document !== 'undefined') {
      const sel = document.getElementById('world_info');
      if (sel) {
        const opts = [...sel.querySelectorAll('option')];
        const opt = opts.find(o => o.textContent === clean || o.value === clean);
        if (opt) {
          opt.selected = !!mount;
          changed = true;
          if (typeof window !== 'undefined' && window.jQuery) {
            window.jQuery(sel).trigger('change');
          } else {
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      }
    }
  } catch {}
  return changed;
}

export async function getVoiceWorldbookStatus(bookNameInput = '') {
  const cfg = loadConfig();
  const bookName = String(bookNameInput || cfg.fishTts?.voiceBookName || 'DarkPhone-Fish-Voice').trim();
  const mod = await getWorldInfoApi().catch(() => false);
  const exists = Boolean(
    (mod && Array.isArray(mod.world_names) && mod.world_names.includes(bookName))
    || (typeof document !== 'undefined' && [...document.querySelectorAll('#world_info option')].some(o => o.textContent === bookName))
  );
  let mounted = false;
  try {
    if (mod && Array.isArray(mod.selected_world_info) && mod.selected_world_info.includes(bookName)) mounted = true;
    if (!mounted && typeof document !== 'undefined') {
      mounted = [...document.querySelectorAll('#world_info option:checked')].some(o => o.textContent === bookName || o.value === bookName);
    }
  } catch {}
  let language = cfg.fishTts?.language || 'zh';
  if (exists) {
    try {
      const data = await loadBookData(bookName);
      const entries = Object.values(data?.entries || {});
      for (const [k, label] of Object.entries(FISH_VOICE_LANGUAGES)) {
        const found = entries.find(e => e && e.comment === label);
        if (found && !found.disable) { language = k; break; }
      }
    } catch {}
  }
  return { bookName, exists, mounted, language };
}

export async function installOrMountVoiceWorldbook(bookNameInput = '', languageInput = 'zh') {
  const cfg = loadConfig();
  const bookName = String(bookNameInput || cfg.fishTts?.voiceBookName || 'DarkPhone-Fish-Voice').trim();
  if (!bookName || /[\\/:*?"<>|]/.test(bookName)) {
    throw new Error('请填写合法的独立语音世界书名称');
  }
  const language = ['zh', 'ja', 'en'].includes(languageInput) ? languageInput : 'zh';
  const existing = await loadBookData(bookName).catch(() => null);
  let nextData;
  if (existing && existing.entries && typeof existing.entries === 'object') {
    const entries = { ...existing.entries };
    const template = buildFishVoiceWorldbookData(language);
    for (const [k, e] of Object.entries(entries)) {
      if (e && Object.values(FISH_VOICE_LANGUAGES).includes(e.comment)) {
        delete entries[k];
      }
    }
    for (const tmplEntry of Object.values(template.entries)) {
      let uid = 0;
      while (Object.hasOwn(entries, String(uid)) || Object.values(entries).some(x => x && Number(x.uid) === uid)) uid++;
      entries[String(uid)] = { ...tmplEntry, uid };
    }
    nextData = { ...existing, entries };
  } else {
    nextData = buildFishVoiceWorldbookData(language);
  }
  await saveWorldInfoJson(bookName, nextData);
  const mod = await getWorldInfoApi().catch(() => false);
  try {
    if (mod) {
      if (Array.isArray(mod.world_names) && !mod.world_names.includes(bookName)) mod.world_names.push(bookName);
      if (typeof mod.updateWorldInfoList === 'function') await mod.updateWorldInfoList();
    }
  } catch {}
  clearWorldbookCaches();
  const mountedViaDom = setGlobalWorldbookMount(bookName, true);
  if (!mountedViaDom && mod && Array.isArray(mod.selected_world_info) && !mod.selected_world_info.includes(bookName)) {
    mod.selected_world_info.push(bookName);
    try { getSTContext()?.saveSettingsDebounced?.(); } catch {}
  }
  cfg.fishTts = { ...(cfg.fishTts || {}), voiceBookName: bookName, language };
  saveConfig(cfg);
  return { bookName, language, mounted: true };
}

export async function unmountVoiceWorldbook(bookNameInput = '') {
  const cfg = loadConfig();
  const bookName = String(bookNameInput || cfg.fishTts?.voiceBookName || 'DarkPhone-Fish-Voice').trim();
  const mod = await getWorldInfoApi().catch(() => false);
  const unmountedViaDom = setGlobalWorldbookMount(bookName, false);
  if (!unmountedViaDom && mod && Array.isArray(mod.selected_world_info)) {
    const idx = mod.selected_world_info.indexOf(bookName);
    if (idx >= 0) {
      mod.selected_world_info.splice(idx, 1);
      try { getSTContext()?.saveSettingsDebounced?.(); } catch {}
    }
  }
  return { bookName, mounted: false };
}

export async function installTalkEmoPromptRegex() {
  return installAllBuiltinStRegexes();
}

function splitStoryIntoChunks(cleanText, maxChunkChars = 3400) {
  const paras = String(cleanText || '').split(/\n+/).map(p => p.trim()).filter(Boolean);
  if (!paras.length) return [];
  const chunks = [];
  let buf = '';
  for (const p of paras) {
    if (buf && (buf.length + p.length + 2) > maxChunkChars) {
      chunks.push(buf);
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function normalizeForAnchorMatch(str) {
  return String(str || '')
    .replace(/\[[^\]]+\]/g, '')
    .replace(/[*_~`#>「」『』“”"'‘’（）()【】\[\]《》<>—\-….,，。！？!?：:；;、\s\u3000]/g, '')
    .toLowerCase();
}

function buildNormalizedOffsetMap(rawStr) {
  let norm = '';
  const map = [];
  const skipRe = /[*_~`#>「」『』“”"'‘’（）()【】\[\]《》<>—\-….,，。！？!?：:；;、\s\u3000]/;
  for (let i = 0; i < rawStr.length; i++) {
    const ch = rawStr[i];
    if (skipRe.test(ch)) continue;
    norm += ch.toLowerCase();
    map.push(i);
  }
  return { norm, map };
}

function bigramOverlapScore(a, b) {
  if (!a || !b) return 0;
  if (b.includes(a)) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bGrams = new Set();
  for (let i = 0; i < b.length - 1; i++) bGrams.add(b.slice(i, i + 2));
  let hits = 0;
  const total = a.length - 1;
  for (let i = 0; i < total; i++) {
    if (bGrams.has(a.slice(i, i + 2))) hits++;
  }
  return hits / total;
}

export async function aiExtractDialogueFromParagraph(floorOrText, fallbackSpeaker = '', opts = {}) {
  const clean = extractPureAiStoryText(String(floorOrText || '')).trim();
  if (!clean) return [];
  const playerHint = String(opts?.playerName || getSTContext()?.name1 || '').trim();
  const onProgress = typeof opts?.onProgress === 'function' ? opts.onProgress : null;
  const chunks = splitStoryIntoChunks(clean, 3400);
  const lang = loadConfig().fishTts?.language || 'zh';

  const sys = `你是顶级广播剧配音导演（专精 Fish Audio S2 词级情绪与气声控制）。请从给定正文片段中【逐段、无遗漏地】提取【全部】真正开口说出的对白或明确的第一人称内心独白，严格按正文出现顺序输出 JSON。
规则：
1. 必须覆盖当前片段从开头到结尾的【每一句】对白，严禁只提取前面几句就偷懒结束！
2. 严禁编造正文里没有的台词，严禁把纯旁白、环境描写、动作描写当成对白。
3. 每条必须给出具体说话人姓名（若是玩家/主角开口请填 "${playerHint || '主角'}"；若上下文未写明可填 "${fallbackSpeaker || '角色'}"）。
4. 必须附带 matchAnchor 字段：从原正文该段台词中一字不差摘取 8~18 个连续原字（不要带任何方括号标签），用于将语音按钮精准锚定在对应对话段落的下方。
5. **情绪与气声演技导演（极其重要！）**：
   - 仔细阅读台词周围的动作、神态、呼吸、脸红、发抖、贴耳低语、哭腔或情欲描写，绝不允许给有情绪/亲密场景输出干巴巴无标签的平铺台词！
   - 在 text 的关键停顿与情绪转折词正前方，插入 2~6 个精准的英文 Fish Audio S2 词级演出标签（每条最多 8 个），营造句中情绪起伏与呼吸节奏，保留原文中的停顿省略号（……）、颤音叠字与气声词（唔……/哈啊……/嗯……）：
     * 呼吸气声：[soft inhale], [sharp intake of breath], [slow warm exhale], [heavy breathing], [ragged panting], [short breathless gasp], [sighing softly]
     * 日常与戏剧微表情：[cold and mocking tone], [low dangerous voice], [playful teasing chuckle], [shy hesitant mumble], [flustered stammering], [voice trembling with anger], [voice cracking slightly], [heartbroken choked voice], [suppressed sob], [gentle fond whisper], [slight pause], [long pause]
     * 亲密/情色/调教「齁感」分层演出（严禁把情动娇喘乱标成干巴巴的 [scared]！）：
       - 撩拨耳语：[sultry husky whisper], [warm breath near ear], [low seductive tone], [soft breathy giggle], [teasing languid drawl]
       - 忍耐发软：[stifled sensual gasp], [trying to hold back a moan], [breathless shaky voice], [flustered breathless stutter], [soft wet whimper], [voice softening and melting]
       - 失守娇喘：[heavy breathless panting], [soft sensual moan], [gasping in pleasure], [shaky aroused whimper], [pleading breathy voice], [quickening ragged breath]
       - 顶峰余韵：[voice breaking with pleasure], [breathless high-pitched gasp], [sobbing softly in ecstasy], [climaxing breathless tremble], [exhausted melting sigh], [weak languid whisper]
   - 同一段落里同一角色连续说的多句对白，可合并为一条，中间用 [slight pause] / [long pause] 和呼吸切换标签衔接。
6. 严格只返回 JSON：{"lines":[{"speaker":"角色名","matchAnchor":"正文原句片段","text":"[英文S2标签]台词"}]}`;

  const allLines = [];
  const seenKey = new Set();
  for (let ci = 0; ci < chunks.length; ci++) {
    if (onProgress) {
      try { onProgress(ci + 1, chunks.length); } catch {}
    }
    const header = chunks.length > 1
      ? `本楼纯正文（第 ${ci + 1}/${chunks.length} 部分，请完整提取本部分全部对白，不要遗漏）：\n`
      : '本楼纯正文（请完整提取本楼全部对白，不要遗漏）：\n';
    const res = await callDarknetLLM(sys, header + chunks[ci], {
      jsonMode: true,
      maxTokens: 3600,
      skipWorldbookContext: true,
      taskKind: 'fast'
    });
    const parsed = extractJsonBlock(res);
    const arr = Array.isArray(parsed?.lines) ? parsed.lines : (Array.isArray(parsed) ? parsed : []);
    for (const x of arr) {
      const textVal = String(x?.text || '').trim();
      if (!textVal) continue;
      const plainQuote = textVal.replace(/\[[^\]]+\]/g, '').trim();
      const speaker = String(x?.speaker || fallbackSpeaker || '角色').trim();
      const anchor = String(x?.matchAnchor || '').trim() || plainQuote.slice(0, 22);
      const dedupKey = `${speaker}|${normalizeForAnchorMatch(plainQuote).slice(0, 48)}`;
      if (seenKey.has(dedupKey) && dedupKey.length > speaker.length + 6) continue;
      seenKey.add(dedupKey);
      allLines.push({
        block: allLines.length,
        speaker,
        lang,
        text: textVal,
        anchor,
        valid: true,
        protocol: 'ai-extract'
      });
    }
  }
  return allLines;
}

export function buildTalkEmoBlocksFromExtracted(lines = []) {
  return (Array.isArray(lines) ? lines : [])
    .filter(l => l && l.valid && l.text)
    .map(l => {
      const sp = String(l.speaker || '角色').replace(/\|/g, ' ').trim() || '角色';
      const lang = ['zh', 'ja', 'en', 'orig'].includes(String(l.lang || '').toLowerCase()) ? String(l.lang).toLowerCase() : 'zh';
      const safeTxt = String(l.text || '').replace(/<\/?talk-emo\b[^>]*>/gi, '').replace(/"/g, '”').trim();
      return {
        speaker: sp,
        lang,
        text: safeTxt,
        anchor: String(l.anchor || '').trim(),
        tag: `<Talk-Emo>${sp}|${lang}|"${safeTxt}"</Talk-Emo>`
      };
    });
}

export async function writeExtractedTalkEmoToMessage(mesId, lines = [], { save = true } = {}) {
  const ctx = getSTContext();
  const msg = Number.isFinite(mesId) && mesId >= 0 ? ctx?.chat?.[mesId] : null;
  if (!msg || typeof msg.mes !== 'string') {
    throw new Error('未找到对应的正文楼层，无法写入正文语音标记');
  }
  const blocks = buildTalkEmoBlocksFromExtracted(lines);
  if (!blocks.length) return { inserted: 0, matchedCount: 0, unmatchedCount: 0, mes: msg.mes };

  let mes = msg.mes;
  const existingTags = new Set(parseTalkEmoBlocks(mes).filter(b => b.valid).map(b => `${b.speaker}|${normalizeForAnchorMatch(b.text).slice(0, 48)}`));
  const pending = blocks.filter(b => !existingTags.has(`${b.speaker}|${normalizeForAnchorMatch(b.text).slice(0, 48)}`));
  if (!pending.length) {
    return { inserted: 0, matchedCount: 0, unmatchedCount: 0, skippedDuplicates: blocks.length, mes };
  }

  // Mask non-prose blocks (<think>, <plan>, <konatan_planning~>, <UpdateVariable>, code blocks, etc.) with same-length spaces so indices map 1:1 to msg.mes
  const masked = mes
    .replace(/```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)/g, m => ' '.repeat(m.length))
    .replace(/<(think|thinking|thought|reasoning|plan|planning|scratchpad|tucao|UpdateVariable|status|statusbar|system_info|ooc|tableEdit|darkmsg|wechat|wx|微信|Talk-Emo|details|summary)[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, m => ' '.repeat(m.length))
    .replace(/<konatan[^>]*>[\s\S]*?(?:<\/konatan[^>]*>|$)/gi, m => ' '.repeat(m.length))
    .replace(/<[^>]+>/g, m => ' '.repeat(m.length));

  const { norm: maskedNorm, map: normToRaw } = buildNormalizedOffsetMap(masked);

  // Also precompute paragraph lines in masked text for fuzzy line matching
  const paraLines = [];
  {
    const lineRe = /[^\r\n]+/g;
    let lm;
    while ((lm = lineRe.exec(masked)) !== null) {
      const lNorm = normalizeForAnchorMatch(lm[0]);
      if (lNorm.length >= 2) {
        paraLines.push({
          start: lm.index,
          end: lm.index + lm[0].length,
          norm: lNorm
        });
      }
    }
  }

  const advanceToParagraphEnd = (rawHitEnd) => {
    const tailSlice = mes.slice(rawHitEnd);
    const stopMatch = tailSlice.match(/\r?\n|<\/(?:story|content|body|main|narrative|prose|p|div)\s*>/i);
    return stopMatch ? rawHitEnd + stopMatch.index : mes.length;
  };

  const findAnchorEndInParagraph = (anchorStr, plainQuote, startRawCursor) => {
    // Find starting index in normalized space corresponding to startRawCursor
    let normStart = 0;
    while (normStart < normToRaw.length && normToRaw[normStart] < startRawCursor) normStart++;

    const rawCandidates = [
      normalizeForAnchorMatch(anchorStr),
      normalizeForAnchorMatch(plainQuote)
    ].filter(s => s.length >= 2);

    const probes = [];
    for (const c of rawCandidates) {
      probes.push(c);
      if (c.length >= 16) {
        probes.push(c.slice(0, 14), c.slice(-14), c.slice(Math.floor(c.length / 3), Math.floor(c.length / 3) + 12));
      } else if (c.length >= 8) {
        probes.push(c.slice(0, 8), c.slice(-8));
      }
    }

    // Pass 1: Normalized substring match (preferring at or after monotonic cursor, then anywhere in story)
    for (const p of probes) {
      if (p.length < 3) continue;
      let nIdx = maskedNorm.indexOf(p, normStart);
      if (nIdx === -1) nIdx = maskedNorm.indexOf(p);
      if (nIdx !== -1) {
        const endNormIdx = Math.min(normToRaw.length - 1, nIdx + p.length - 1);
        const rawEnd = normToRaw[endNormIdx] + 1;
        return advanceToParagraphEnd(rawEnd);
      }
    }

    // Pass 2: Bigram overlap fuzzy match against paragraph lines (preferring lines >= cursor)
    const primaryNorm = rawCandidates[0] || '';
    if (primaryNorm.length >= 3 && paraLines.length) {
      let bestLine = null;
      let bestScore = 0;
      for (const pl of paraLines) {
        let score = bigramOverlapScore(primaryNorm, pl.norm);
        if (score < 0.42 && primaryNorm.length > 14) {
          score = Math.max(score, bigramOverlapScore(primaryNorm.slice(0, 12), pl.norm), bigramOverlapScore(primaryNorm.slice(-12), pl.norm));
        }
        // Slight preference for forward-order paragraphs
        const adjusted = pl.start >= startRawCursor ? score + 0.06 : score;
        if (score >= 0.42 && adjusted > bestScore) {
          bestScore = adjusted;
          bestLine = pl;
        }
      }
      if (bestLine) return advanceToParagraphEnd(bestLine.end);
    }

    return -1;
  };

  const insertions = [];
  const unmatched = [];
  let cursor = 0;

  for (const item of pending) {
    const plainLine = item.text.replace(/\[[^\]]+\]/g, '').trim();
    const resolvedEnd = findAnchorEndInParagraph(item.anchor, plainLine, cursor);
    if (resolvedEnd >= 0) {
      insertions.push({ pos: resolvedEnd, tag: item.tag });
      cursor = Math.max(cursor, resolvedEnd);
    } else {
      unmatched.push(item.tag);
    }
  }

  // Group insertions sharing the same paragraph-end offset, apply from back to front so positions stay exact
  const byPos = new Map();
  for (const ins of insertions) {
    const list = byPos.get(ins.pos) || [];
    list.push(ins.tag);
    byPos.set(ins.pos, list);
  }
  for (const [pos, tags] of [...byPos.entries()].sort((a, b) => b[0] - a[0])) {
    const chunk = '\n' + tags.join('\n');
    mes = mes.slice(0, pos) + chunk + mes.slice(pos);
  }
  if (unmatched.length) {
    const storyClose = mes.search(/<\/(?:story|content)\s*>/i);
    const tailChunk = '\n' + unmatched.join('\n');
    if (storyClose >= 0) {
      mes = mes.slice(0, storyClose) + tailChunk + '\n' + mes.slice(storyClose);
    } else {
      mes = mes.replace(/\s*$/, '') + tailChunk;
    }
  }

  msg.mes = mes;
  if (save) {
    try { await ctx.saveChat?.(); } catch {}
    try {
      if (typeof ctx.messageFormatting === 'function' && typeof document !== 'undefined') {
        const mesTextEl = document.querySelector(`.mes[mesid="${mesId}"] .mes_text`);
        if (mesTextEl) {
          mesTextEl.innerHTML = ctx.messageFormatting(mes, msg.name, msg.is_system, msg.is_user, mesId);
        }
      }
    } catch {}
  }
  // Immediately refresh inline / paragraph-anchored pills so buttons appear right under each matched dialogue paragraph
  try { refreshChatTtsInline(); } catch {}
  scheduleChatTtsInlineRefresh();
  return { inserted: pending.length, matchedCount: insertions.length, unmatchedCount: unmatched.length, mes };
}

/* ==================== 2. Talk-Emo Protocol Parser ==================== */

export function stripExcludedForTts(text) {
  const mask = value => value.replace(/[^\r\n]/g, ' ');
  return String(text ?? '')
    .replace(/```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)/g, mask)
    .replace(/<(think|thinking|reasoning)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, mask)
    .replace(/<(script|style|pre|code|iframe|html)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, mask);
}

export function stripTalkEmoForPrompt(text) {
  return String(text ?? '')
    .replace(/<Talk-Emo\s*>[\s\S]*?(?:<\/Talk-Emo\s*>|$)/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

export function extractQuotes(text) {
  const out = [];
  const pattern = /"((?:\\.|[^"\\])*)"|“([^”]*)”/g;
  for (const m of String(text || '').matchAll(pattern)) {
    const val = (m[1] ?? m[2]).replace(/\\(["\\])/g, '$1').trim();
    if (val) out.push(val);
  }
  return out;
}

export function parseTalkEmoBlocks(text) {
  const source = stripExcludedForTts(text);
  const result = [];
  for (const m of source.matchAll(/<talk-emo\s*>([\s\S]*?)<\/talk-emo\s*>/gi)) {
    const parts = /^\s*([^|<>\r\n]+)\|(orig|zh|en|ja)\|([\s\S]*)$/i.exec(m[1]);
    const body = parts?.[3]?.trim() || '';
    const values = extractQuotes(body);
    const valid = Boolean(
      parts &&
      /^(?:"(?:\\.|[^"\\])*"|“[^”]*”)$/.test(body) &&
      values.length === 1 &&
      !/<\/?talk-emo\b/i.test(body)
    );
    result.push({
      start: m.index,
      end: m.index + m[0].length,
      raw: m[0],
      speaker: parts?.[1]?.trim() || '',
      lang: (parts?.[2] || 'zh').toLowerCase(),
      text: valid ? values[0] : '',
      valid,
      protocol: 'talk-emo'
    });
  }
  result.sort((a, b) => a.start - b.start);
  result.forEach((b, i) => { b.block = i; });
  return result;
}

export function getDialogueRecords(text, { fallbackQuotes = false, speaker = '' } = {}) {
  const records = parseTalkEmoBlocks(text);
  if (records.length) return records;
  if (!fallbackQuotes) return [];
  const source = stripExcludedForTts(text);
  if (/<\/?talk-emo\b/i.test(source)) return [];
  return extractQuotes(source).map((val, i) => ({
    start: 0,
    end: 0,
    raw: val,
    speaker: String(speaker || '').trim() || '角色',
    lang: 'zh',
    text: val,
    valid: true,
    block: i,
    protocol: 'plain'
  }));
}

export function stripTalkEmoWithPlaceholders(text) {
  const source = String(text ?? '');
  const records = parseTalkEmoBlocks(source);
  if (!records.length) return source;
  let out = '';
  let cursor = 0;
  for (const b of records) {
    out += source.slice(cursor, b.start);
    if (b.valid) {
      const prevCh = out.slice(-1);
      const prefix = prevCh && prevCh !== '\n' ? '\n' : '';
      out += `${prefix}⟦DPV${b.block}⟧`;
    }
    cursor = b.end;
  }
  out += source.slice(cursor);
  return out;
}

export function resolveVoiceForSpeaker(speaker, fishCfg = null) {
  const f = fishCfg || loadConfig().fishTts || {};
  const voices = f.voices || {};
  const name = String(speaker || '').trim();
  const tryLookup = (cand) => {
    const c = String(cand || '').trim();
    if (!c) return '';
    if (Object.hasOwn(voices, c) && String(voices[c]).trim()) return String(voices[c]).trim();
    const low = c.toLowerCase();
    for (const [k, v] of Object.entries(voices)) {
      if (k.trim().toLowerCase() === low && String(v).trim()) return String(v).trim();
    }
    return '';
  };
  const direct = tryLookup(name);
  if (direct) return direct;

  // Player / protagonist aliases share bindings seamlessly between {{user}}, 主角, and ST ctx.name1
  const playerAliases = ['主角', '玩家', '我', '{{user}}'];
  try {
    const stName1 = String(getSTContext()?.name1 || '').trim();
    if (stName1) playerAliases.push(stName1);
  } catch {}
  if (name && playerAliases.some(a => a.toLowerCase() === name.toLowerCase())) {
    for (const alias of playerAliases) {
      const hit = tryLookup(alias);
      if (hit) return hit;
    }
  }
  return String(f.defaultVoice || '').trim();
}

export function isTtsSpeakerBlocked(speaker, fishCfg = null) {
  const f = fishCfg || loadConfig().fishTts || {};
  if (!f.blockEnabled) return false;
  const target = String(speaker || '').trim();
  if (!target) return false;
  const names = String(f.blockedNames || '').split(/[\n,，]/).map(x => x.trim()).filter(Boolean);
  return names.includes(target);
}

/* ==================== 3. IndexedDB Audio Cache ==================== */

const TTS_DB_NAME = 'sakurain_darkphone_tts_v1';
const TTS_STORE_NAME = 'audio';
let _ttsDbPromise = null;

function openTtsDb() {
  if (_ttsDbPromise) return _ttsDbPromise;
  _ttsDbPromise = new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined' || typeof indexedDB.open !== 'function') {
        reject(new Error('IndexedDB 不可用'));
        return;
      }
      const req = indexedDB.open(TTS_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TTS_STORE_NAME)) {
          const st = db.createObjectStore(TTS_STORE_NAME, { keyPath: 'key' });
          st.createIndex('lastAccessAt', 'lastAccessAt');
        }
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => req.result.close();
        resolve(req.result);
      };
      req.onerror = () => {
        _ttsDbPromise = null;
        reject(req.error || new Error('无法打开 TTS 缓存库'));
      };
    } catch (e) {
      _ttsDbPromise = null;
      reject(e);
    }
  });
  return _ttsDbPromise;
}

export async function computeTtsCacheKey(parts) {
  const str = JSON.stringify(parts);
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  let a = 2166136261, b = 5381;
  for (const ch of str) {
    const cp = ch.codePointAt(0) || 0;
    a = Math.imul(a ^ cp, 16777619);
    b = Math.imul(b, 33) ^ cp;
  }
  return `fnv-${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}-${str.length}`;
}

async function readCachedAudio(key) {
  try {
    const db = await openTtsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(TTS_STORE_NAME, 'readwrite');
      const st = tx.objectStore(TTS_STORE_NAME);
      const req = st.get(key);
      req.onsuccess = () => {
        const rec = req.result;
        if (rec && rec.blob) {
          rec.lastAccessAt = Date.now();
          try { st.put(rec); } catch {}
          resolve(rec);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeCachedAudio(rec, maxMB = 80) {
  try {
    const db = await openTtsDb();
    const maxBytes = Math.max(10, Number(maxMB) || 80) * 1024 * 1024;
    await new Promise((resolve) => {
      const tx = db.transaction(TTS_STORE_NAME, 'readwrite');
      const st = tx.objectStore(TTS_STORE_NAME);
      st.put(rec);
      const allReq = st.getAll();
      allReq.onsuccess = () => {
        const rows = (allReq.result || []).sort((a, b) => (a.lastAccessAt || 0) - (b.lastAccessAt || 0));
        let total = rows.reduce((s, r) => s + (Number(r.bytes) || 0), 0);
        for (const r of rows) {
          if (total <= maxBytes) break;
          if (r.key === rec.key) continue;
          st.delete(r.key);
          total -= (Number(r.bytes) || 0);
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {}
}

export async function getTtsCacheStats() {
  try {
    const db = await openTtsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(TTS_STORE_NAME, 'readonly');
      const req = tx.objectStore(TTS_STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = req.result || [];
        const bytes = rows.reduce((s, r) => s + (Number(r.bytes) || 0), 0);
        resolve({ count: rows.length, bytes, mb: (bytes / (1024 * 1024)).toFixed(2) });
      };
      req.onerror = () => resolve({ count: 0, bytes: 0, mb: '0.00' });
    });
  } catch {
    return { count: 0, bytes: 0, mb: '0.00' };
  }
}

export async function clearTtsAudioCache() {
  try {
    const db = await openTtsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(TTS_STORE_NAME, 'readwrite');
      tx.objectStore(TTS_STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/* ==================== 4. Fish Audio Standalone API Client ==================== */

export function normalizeFishBaseUrl(rawUrl) {
  const u = new URL(String(rawUrl || 'https://api.fish.audio').trim() || 'https://api.fish.audio');
  if (!/^https?:$/i.test(u.protocol) || u.username || u.password) {
    throw new Error('Fish Base URL 必须为合法的 HTTP/HTTPS 地址');
  }
  u.pathname = u.pathname.replace(/\/+$/, '').replace(/\/v1$/, '') + '/';
  u.search = '';
  u.hash = '';
  return u;
}

export function detectAudioMime(bytes) {
  if (!bytes || bytes.length < 4) return null;
  const ascii = (s, e) => String.fromCharCode(...bytes.slice(s, e));
  if (bytes.length >= 10 && ascii(0, 3) === 'ID3' && bytes[3] >= 2 && bytes[3] <= 4 && bytes.slice(6, 10).every(x => x < 128)) {
    return 'audio/mpeg';
  }
  if (bytes[0] === 255 && (bytes[1] & 224) === 224 && (bytes[1] & 24) !== 8 && (bytes[1] & 6) !== 0 && (bytes[2] & 240) !== 0 && (bytes[2] & 240) !== 240 && (bytes[2] & 12) !== 12) {
    return 'audio/mpeg';
  }
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio/wav';
  if (bytes.length >= 27 && ascii(0, 4) === 'OggS' && bytes[4] === 0) return 'audio/ogg';
  if (bytes.length >= 8 && ascii(0, 4) === 'fLaC') return 'audio/flac';
  return null;
}

function getStCsrfHeaders() {
  try {
    const ctx = getSTContext();
    if (ctx && typeof ctx.getRequestHeaders === 'function') {
      const h = ctx.getRequestHeaders() || {};
      const out = {};
      if (h['X-CSRF-Token']) out['X-CSRF-Token'] = h['X-CSRF-Token'];
      return out;
    }
  } catch {}
  return {};
}

async function fetchViaStProxy(targetUrl, init, fetcher) {
  const makeProxyInit = () => ({
    ...init,
    headers: { ...getStCsrfHeaders(), ...(init.headers || {}) }
  });
  const encodedUrl = '/proxy/' + encodeURIComponent(targetUrl);
  const res = await fetcher(encodedUrl, makeProxyInit());
  if (res.status === 404 && targetUrl.includes('?')) {
    // Some reverse proxies reject %2F in paths; preserve '/' while encoding query delimiters so Express :url(*) keeps full query
    const querySafeUrl = '/proxy/' + targetUrl.replace(/\?/g, '%3F').replace(/&/g, '%26').replace(/#/g, '%23');
    return fetcher(querySafeUrl, makeProxyInit());
  }
  return res;
}

async function fetchFishWithProxyMode(targetUrl, init, proxyMode, fetcher = fetch) {
  const mode = proxyMode || 'auto';
  if (mode === 'proxy') {
    return fetchViaStProxy(targetUrl, init, fetcher);
  }
  if (mode === 'direct') {
    return fetcher(targetUrl, init);
  }
  // auto: try direct CORS first (api.fish.audio supports CORS and preserves all query params), fallback to ST /proxy/
  try {
    return await fetcher(targetUrl, init);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return fetchViaStProxy(targetUrl, init, fetcher);
  }
}

export async function synthesizeFishSpeech(input, fetcher = fetch) {
  const cfg = loadConfig();
  const f = { ...(cfg.fishTts || {}), ...(input.fishCfgOverride || {}) };
  const apiKey = String(input.apiKey ?? f.apiKey ?? '').trim();
  if (!apiKey || /[\r\n]/.test(apiKey)) {
    throw new Error('请先在【设置 → 语音 TTS (Fish)】填写 Fish Audio API Key');
  }
  const speaker = String(input.speaker || '').trim();
  if (isTtsSpeakerBlocked(speaker, f)) {
    throw new Error(`角色「${speaker}」已被语音屏蔽`);
  }
  const voiceId = String(input.voiceId || resolveVoiceForSpeaker(speaker, f) || '').trim();
  if (!voiceId) {
    throw new Error(speaker ? `角色「${speaker}」未绑定音色且未设置默认 Fish 音色 ID` : '请先填写默认 Fish 音色 ID');
  }
  const text = String(input.text || '').trim();
  if (!text || Array.from(text).length > 2000) {
    throw new Error('待合成对白长度须为 1~2000 字符');
  }
  const base = normalizeFishBaseUrl(input.baseUrl ?? f.baseUrl);
  const model = String(input.model ?? f.model ?? 's2.1-pro-free').trim() || 's2.1-pro-free';
  const speed = Math.max(0.5, Math.min(2.0, Number(input.speed ?? f.speed ?? 1.0) || 1.0));
  const temperature = Math.max(0.5, Math.min(1.0, Number(input.temperature ?? f.temperature ?? 0.88) || 0.88));
  const topP = Math.max(0.7, Math.min(0.95, Number((temperature * 0.96).toFixed(2))));
  const proxyMode = input.proxyMode || f.proxyMode || 'auto';

  const cacheKey = await computeTtsCacheKey([base.href, model, voiceId, speed, temperature, text]);
  input.signal?.throwIfAborted?.();
  const cached = await readCachedAudio(cacheKey);
  if (cached && cached.blob) {
    return { blob: cached.blob, mime: cached.mime || cached.blob.type || 'audio/mpeg', cached: true };
  }

  const endpoint = new URL('v1/tts', base).href;
  const bodyObj = {
    text,
    reference_id: voiceId,
    format: 'mp3',
    latency: 'normal',
    temperature,
    top_p: topP
  };
  if (Math.abs(speed - 1.0) > 0.01) {
    bodyObj.prosody = { speed, volume: 0 };
  }

  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  input.signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 90000);

  try {
    const res = await fetchFishWithProxyMode(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        model,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(bodyObj),
      signal: controller.signal
    }, proxyMode, fetcher);

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      if (res.status === 404) {
        throw new Error('HTTP 404：请确认酒馆 config.yaml 已启用 enableCorsProxy: true 并重启酒馆，或检查 Fish Base URL');
      }
      throw new Error(`Fish API HTTP ${res.status}${errTxt ? `：${errTxt.slice(0, 140)}` : ''}`);
    }

    const buf = await res.arrayBuffer();
    if (!buf || !buf.byteLength) throw new Error('Fish API 返回空音频');
    if (buf.byteLength > 25 * 1024 * 1024) throw new Error('返回音频超过 25MB 上限');
    const bytes = new Uint8Array(buf);
    const sigMime = detectAudioMime(bytes.slice(0, 32));
    const hdrType = res.headers?.get?.('content-type') || '';
    const mime = sigMime || (/^audio\//i.test(hdrType) ? hdrType : null);
    if (!mime) {
      throw new Error('返回内容不是有效音频（可能是鉴权页或错误 JSON），请检查 Key、Base URL 与代理设置');
    }
    const blob = new Blob([buf], { type: mime });
    await writeCachedAudio({
      key: cacheKey,
      blob,
      mime,
      bytes: blob.size,
      speaker,
      textPreview: text.slice(0, 48),
      createdAt: Date.now(),
      lastAccessAt: Date.now()
    }, f.cacheMaxMB || 80);
    return { blob, mime, cached: false };
  } catch (e) {
    if (input.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (timedOut) throw new Error('Fish TTS 请求超时（90秒）');
    if (e instanceof TypeError) {
      throw new Error('Fish 请求被拦截或网络失败：请开启酒馆 enableCorsProxy: true 或检查反代地址');
    }
    throw e;
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener('abort', onAbort);
  }
}

export function detectFishVoiceGender(rawItem) {
  const tags = Array.isArray(rawItem?.tags) ? rawItem.tags.map(t => String(t || '').trim().toLowerCase()) : [];
  const hay = `${tags.join(' ')} ${rawItem?.title || ''} ${rawItem?.description || ''}`;
  const hasFemaleTag = tags.some(t => /^(?:female|woman|girl|lady|女|女声|女性|少女|御姐|萝莉|甜妹|女神|人妻|学姐|学妹)$/.test(t));
  const hasMaleTag = tags.some(t => /^(?:male|man|boy|gentleman|男|男声|男性|少年|大叔|青年男|正太)$/.test(t));
  if (hasFemaleTag && !hasMaleTag) return 'female';
  if (hasMaleTag && !hasFemaleTag) return 'male';

  const femMatch = /\b(?:female|woman|girl|lady|queen|princess|waifu|maid|vtuber|onee-san|she\/her)\b|女声|女性|少女|御姐|萝莉|甜妹|女神|姐姐|妹妹|人妻|熟女|学姐|学妹|萌妹|大小姐|妈妈|女王|娇喘|酥麻|小姐姐|闺蜜/i.test(hay);
  const maleMatch = /\b(?:male|man|boy|gentleman|king|prince|bro|uncle|father|husband|he\/him)\b|男声|男性|少年|大叔|霸总|男神|正太|哥哥|弟弟|老公|老头|磁性男|小哥|硬汉/i.test(hay);
  if (femMatch && !maleMatch) return 'female';
  if (maleMatch && !femMatch) return 'male';
  if (hasFemaleTag) return 'female';
  if (hasMaleTag) return 'male';
  return 'unknown';
}

export function isNativeLanguageVoice(rawItem, targetLang = 'zh') {
  if (!targetLang || targetLang === 'all') return true;
  const langs = Array.isArray(rawItem?.languages) ? rawItem.languages.map(x => String(x || '').toLowerCase()) : [];
  const text = `${rawItem?.title || ''} ${rawItem?.description || ''} ${(rawItem?.tags || []).join(' ')}`;
  if (targetLang === 'zh') {
    const hasHan = /[\u4e00-\u9fff]/.test(text);
    const hasJpKana = /[\u3040-\u30ff]/.test(text);
    return hasHan && !hasJpKana;
  }
  if (targetLang === 'ja') {
    return /[\u3040-\u30ff]/.test(text) || langs[0] === 'ja';
  }
  if (targetLang === 'en') {
    return langs[0] === 'en' && !/[\u4e00-\u9fff\u3040-\u30ff]/.test(rawItem?.title || '');
  }
  return true;
}

export async function fetchFishVoiceModels({
  baseUrl, apiKey, proxyMode, language = 'zh', tag = '', page = 1, pageSize = 100,
  selfOnly = false, gender = 'all', sortBy = 'task_count', nativeOnly = true
} = {}, fetcher = fetch) {
  const cfg = loadConfig();
  const f = cfg.fishTts || {};
  const key = String(apiKey ?? f.apiKey ?? '').trim();
  const base = normalizeFishBaseUrl(baseUrl ?? f.baseUrl);
  if (selfOnly && !key) throw new Error('勾选「仅显示我创建的音色」时请先填写 Fish Audio API Key');
  const proxy = proxyMode || f.proxyMode || 'auto';

  const buildModelUrl = (targetBase, useTitleLang) => {
    const url = new URL('model', targetBase);
    url.searchParams.set('page_size', String(Math.max(10, Math.min(100, Number(pageSize) || 100))));
    url.searchParams.set('page_number', String(Math.max(1, Number(page) || 1)));
    url.searchParams.set('sort_by', ['score', 'task_count', 'created_at'].includes(sortBy) ? sortBy : 'task_count');
    if (language && language !== 'all') {
      url.searchParams.set('language', language);
      if (useTitleLang && !selfOnly && ['zh', 'ja', 'en'].includes(language)) {
        url.searchParams.set('title_language', language);
      }
    }
    if (tag && String(tag).trim()) url.searchParams.set('title', String(tag).trim());
    if (gender === 'female') url.searchParams.append('tag', 'female');
    else if (gender === 'male') url.searchParams.append('tag', 'male');
    if (selfOnly) url.searchParams.set('self', 'true');
    return url.href;
  };

  const requestOnce = async (useTitleLang) => {
    const reqUrl = buildModelUrl(base, useTitleLang);
    const headers = key ? { Authorization: `Bearer ${key}` } : {};
    let res = await fetchFishWithProxyMode(reqUrl, { method: 'GET', headers }, proxy, fetcher);

    // If a relay key triggers 401 on public api.fish.audio/model, retry public query without Authorization
    if (res.status === 401 && !selfOnly && base.hostname === 'api.fish.audio' && key) {
      res = await fetchFishWithProxyMode(reqUrl, { method: 'GET', headers: {} }, proxy, fetcher);
    }
    // If a third-party TTS relay doesn't implement /model (404/405/501), fallback to official public model directory
    if ((res.status === 404 || res.status === 405 || res.status === 501) && !selfOnly && base.hostname !== 'api.fish.audio') {
      const pubUrl = buildModelUrl(new URL('https://api.fish.audio/'), useTitleLang);
      res = await fetchFishWithProxyMode(pubUrl, { method: 'GET', headers: {} }, proxy, fetcher);
    }

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`拉取 Fish 音色失败 HTTP ${res.status}${errTxt ? `：${errTxt.slice(0, 120)}` : ''}`);
    }
    return res.json();
  };

  let data = await requestOnce(Boolean(nativeOnly));
  let rawList = Array.isArray(data?.items) ? data.items : (Array.isArray(data?.data) ? data.data : []);
  // If strict title_language yielded too few results (e.g. searching English character name), retry without title_language
  if (nativeOnly && rawList.length < 8 && language && language !== 'all') {
    const fallbackData = await requestOnce(false);
    const fbList = Array.isArray(fallbackData?.items) ? fallbackData.items : (Array.isArray(fallbackData?.data) ? fallbackData.data : []);
    if (fbList.length > rawList.length) {
      data = fallbackData;
      rawList = fbList;
    }
  }

  let mapped = rawList.map(it => {
    const g = detectFishVoiceGender(it);
    const isNative = isNativeLanguageVoice(it, language);
    const samples = Array.isArray(it?.samples) ? it.samples : [];
    const sampleAudio = String(samples[0]?.audio || '').trim();
    return {
      id: String(it?._id ?? it?.id ?? '').trim(),
      title: String(it?.title || it?.name || '未命名音色').trim(),
      description: String(it?.description || '').trim().slice(0, 90),
      languages: Array.isArray(it?.languages) ? it.languages.join('/') : '',
      tags: Array.isArray(it?.tags) ? it.tags.slice(0, 6) : [],
      author: String(it?.author?.nickname || it?.author?.name || '').trim(),
      taskCount: Number(it?.task_count || 0),
      likeCount: Number(it?.like_count || 0),
      gender: g,
      isNativeLang: isNative,
      sampleAudio
    };
  }).filter(x => x.id);

  if (gender === 'female' || gender === 'male') {
    const strictlyMatched = mapped.filter(x => x.gender === gender || x.gender === 'unknown');
    if (strictlyMatched.length) mapped = strictlyMatched;
  }

  // Sort native language voices ahead of generic multilingual voices; when nativeOnly is enabled without a custom tag, filter out foreign-titled voices if enough native ones exist
  mapped.sort((a, b) => {
    if (a.isNativeLang !== b.isNativeLang) return a.isNativeLang ? -1 : 1;
    return 0;
  });
  if (nativeOnly && !selfOnly && language && language !== 'all' && !String(tag || '').trim()) {
    const nativeHits = mapped.filter(x => x.isNativeLang);
    if (nativeHits.length >= 10) mapped = nativeHits;
  }

  const total = Number(data?.total) || mapped.length;
  const hasMore = Boolean(data?.has_more) || (rawList.length >= Math.max(10, Math.min(100, Number(pageSize) || 100)));
  return { total, hasMore, page: Math.max(1, Number(page) || 1), items: mapped };
}

/* ==================== 5. Single-Line Click-to-Play Audio Controller (No Auto-Chain) ==================== */

let _audioEl = null;
let _audioUrl = null;
let _audioCtx = null;
let _mediaSrc = null;
let _muffleFilter = null;
let _muffleGain = null;
let _currentAbort = null;
let _playEpoch = 0;

const _playState = {
  uiKey: '',
  phase: 'idle', // 'idle' | 'generating' | 'playing' | 'paused'
  speaker: '',
  error: ''
};
const _listeners = new Set();
let _lastEmitSig = '';

function emitPlayState() {
  const sig = `${_playState.uiKey}|${_playState.phase}|${_playState.speaker}|${_playState.error}`;
  if (sig === _lastEmitSig) return;
  _lastEmitSig = sig;
  const snap = { ..._playState };
  for (const fn of _listeners) {
    try { fn(snap); } catch {}
  }
}

export function getTtsPlayState() {
  return { ..._playState };
}

export function subscribeTtsPlayState(fn) {
  if (typeof fn !== 'function') return () => {};
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

function ensureAudioElement() {
  if (_audioEl) return _audioEl;
  if (typeof Audio === 'undefined') return null;
  _audioEl = new Audio();
  _audioEl.preload = 'auto';
  _audioEl.addEventListener('ended', () => {
    _playState.phase = 'idle';
    emitPlayState();
  });
  _audioEl.addEventListener('pause', () => {
    if (_playState.phase === 'playing' && !_audioEl.ended) {
      _playState.phase = 'paused';
      emitPlayState();
    }
  });
  _audioEl.addEventListener('play', () => {
    if (_playState.uiKey) {
      _playState.phase = 'playing';
      emitPlayState();
    }
  });
  _audioEl.addEventListener('error', () => {
    _playState.phase = 'idle';
    _playState.error = '音频解码播放失败';
    emitPlayState();
  });
  return _audioEl;
}

function applyMuffleFilter(enableMuffle) {
  const el = _audioEl;
  if (!el) return;
  try {
    if (!enableMuffle && !_mediaSrc) return;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    if (!_audioCtx) _audioCtx = new AC();
    if (_audioCtx.state === 'suspended') _audioCtx.resume().catch(() => {});
    if (!_mediaSrc) {
      _mediaSrc = _audioCtx.createMediaElementSource(el);
      _muffleFilter = _audioCtx.createBiquadFilter();
      _muffleFilter.type = 'lowpass';
      _muffleGain = _audioCtx.createGain();
      _mediaSrc.connect(_muffleFilter);
      _muffleFilter.connect(_muffleGain);
      _muffleGain.connect(_audioCtx.destination);
    }
    _muffleFilter.frequency.value = enableMuffle ? 1450 : 20000;
    _muffleGain.gain.value = enableMuffle ? 0.72 : 1.0;
  } catch {}
}

export function stopTtsPlayback() {
  _playEpoch++;
  if (_currentAbort) {
    try { _currentAbort.abort(); } catch {}
    _currentAbort = null;
  }
  if (_audioEl) {
    try { _audioEl.pause(); } catch {}
    try { _audioEl.removeAttribute('src'); _audioEl.load(); } catch {}
  }
  if (_audioUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(_audioUrl); } catch {}
    _audioUrl = null;
  }
  _playState.uiKey = '';
  _playState.phase = 'idle';
  _playState.speaker = '';
  _playState.error = '';
  emitPlayState();
}

export async function playSingleTtsLine({ uiKey, text, speaker = '', voiceId = '', muffle = false, forceReplay = false } = {}) {
  const key = String(uiKey || `line_${Date.now()}`);
  const audio = ensureAudioElement();
  if (!audio) throw new Error('当前环境不支持浏览器音频播放');

  // Toggle pause/resume/replay if clicking the same active line
  if (!forceReplay && _playState.uiKey === key) {
    if (_playState.phase === 'playing') {
      audio.pause();
      return { action: 'paused' };
    }
    if (_playState.phase === 'paused' && audio.getAttribute('src')) {
      try {
        await audio.play();
        return { action: 'resumed' };
      } catch {}
    }
    if (_playState.phase === 'generating') {
      stopTtsPlayback();
      return { action: 'canceled' };
    }
  }

  // Stop previous line immediately before synthesizing/playing the clicked line
  stopTtsPlayback();
  const epoch = _playEpoch;
  const controller = new AbortController();
  _currentAbort = controller;
  _playState.uiKey = key;
  _playState.phase = 'generating';
  _playState.speaker = speaker;
  _playState.error = '';
  emitPlayState();

  try {
    const { blob, cached } = await synthesizeFishSpeech({
      text,
      speaker,
      voiceId,
      signal: controller.signal
    });
    if (epoch !== _playEpoch || controller.signal.aborted) {
      return { action: 'aborted' };
    }
    if (_audioUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(_audioUrl); } catch {}
    }
    _audioUrl = URL.createObjectURL(blob);
    audio.src = _audioUrl;
    audio.currentTime = 0;
    const cfg = loadConfig();
    applyMuffleFilter(Boolean(muffle && cfg.fishTts?.wechatMuffle));
    _playState.phase = 'playing';
    emitPlayState();
    await audio.play();
    return { action: 'playing', cached };
  } catch (err) {
    if (err?.name === 'AbortError' || epoch !== _playEpoch) {
      return { action: 'aborted' };
    }
    _playState.phase = 'idle';
    _playState.uiKey = '';
    _playState.error = err?.message || String(err);
    emitPlayState();
    throw err;
  } finally {
    if (_currentAbort === controller) _currentAbort = null;
  }
}

export async function previewFishVoice({ voiceId = '', speaker = '', text = '' } = {}) {
  const cfg = loadConfig();
  const f = cfg.fishTts || {};
  const samples = {
    zh: speaker ? `你好，我是${speaker}，这是我的当前绑定音色试听。` : '你好，这是 Fish Audio 音色试听测试。',
    ja: speaker ? `こんにちは、${speaker}です。ボイスの試聴テストです。` : 'こんにちは、Fish Audio ボイスの試聴テストです。',
    en: speaker ? `Hello, this is ${speaker} voice preview.` : 'Hello, this is a Fish Audio voice preview.'
  };
  const sampleText = String(text || '').trim() || samples[f.language || 'zh'] || samples.zh;
  return playSingleTtsLine({
    uiKey: `preview:${speaker || 'default'}:${voiceId || f.defaultVoice || 'def'}`,
    text: sampleText,
    speaker,
    voiceId: voiceId || resolveVoiceForSpeaker(speaker, f),
    forceReplay: true
  });
}

export async function playVoiceSampleAudio(sampleUrl, uiKey = '') {
  const url = String(sampleUrl || '').trim();
  if (!url) throw new Error('该音色暂无官方原声样本');
  const audio = ensureAudioElement();
  if (!audio) throw new Error('当前环境不支持浏览器音频播放');
  const key = uiKey || `sample:${url}`;
  if (_playState.uiKey === key && _playState.phase === 'playing') {
    audio.pause();
    return { action: 'paused' };
  }
  stopTtsPlayback();
  _playState.uiKey = key;
  _playState.phase = 'playing';
  _playState.speaker = '原声样本';
  _playState.error = '';
  applyMuffleFilter(false);
  audio.src = url;
  audio.currentTime = 0;
  emitPlayState();
  await audio.play();
  return { action: 'playing' };
}

/* ==================== 6. SillyTavern Chat DOM Click-to-Play Inline Controls ==================== */

const SAFE_INLINE_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'MARK', 'SPAN', 'SMALL', 'BR', 'P', 'DIV', 'BLOCKQUOTE', 'Q']);
const PROTECTED_SEL = '.dp-tts-inline, .dp-tts-para-bar, .dp-tts-dock, .dp-wx-inline, .dp-mes-quick-btn, pre, code, script, style, textarea, input, select';
let _chatObserver = null;
let _chatHooked = false;
let _renderRaf = 0;
let _onToastFn = null;

function createWxChipFragment(doc, mesId, chip, fishCfg, state) {
  const wrap = doc.createElement('span');
  wrap.className = 'dp-wx-inline';
  wrap.dataset.dpWxMes = String(mesId);
  wrap.dataset.dpWxIdx = String(chip.index);
  const partner = chip.from || chip.to || chip.speaker || '加密微信';
  wrap.dataset.dpWxPartner = partner;

  const openBtn = doc.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'dp-wx-chip-btn';
  const preview = (chip.body || (chip.isImage ? '[图片]' : '[微信消息]')).replace(/\s+/g, ' ').slice(0, 30);
  openBtn.textContent = `💬 ${partner}${chip.group ? `(${chip.group})` : ''}：${preview}${chip.body && chip.body.length > 30 ? '…' : ''}`;
  openBtn.title = '点击打开 DarkPhone 加密微信查看完整消息';
  wrap.appendChild(openBtn);

  if (chip.isVoice && chip.body && fishCfg?.enabled) {
    const uiKey = `wxtag:${mesId}:${chip.index}`;
    const isActive = state.uiKey === uiKey && state.phase !== 'idle';
    const vBtn = doc.createElement('button');
    vBtn.type = 'button';
    vBtn.className = 'dp-wx-voice-btn' + (isActive ? ' active' : '');
    vBtn.dataset.dpWxVoice = '1';
    vBtn.textContent = isActive ? (state.phase === 'generating' ? '⏳' : (state.phase === 'playing' ? '❚❚' : '▶')) : '🔊';
    vBtn.title = '点击直接用 Fish Audio 播放这条微信语音';
    wrap.appendChild(vBtn);
  }
  return wrap;
}

function createPillFragment(doc, mesId, record, fishCfg, state) {
  const wrap = doc.createElement('span');
  if (!record || !record.valid) return wrap;
  const uiKey = `mes:${mesId}:${record.block}`;
  const muted = isTtsSpeakerBlocked(record.speaker, fishCfg);
  const isActive = state.uiKey === uiKey;
  wrap.className = 'dp-tts-inline' + (isActive && state.phase !== 'idle' ? ' active' : '');
  wrap.dataset.dpTtsMes = String(mesId);
  wrap.dataset.dpTtsIdx = String(record.block);

  const playBtn = doc.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'dp-tts-play';
  playBtn.disabled = muted;
  playBtn.title = muted
    ? '该角色已在语音屏蔽列表'
    : '点击播放这一句对白（单句点播，不会自动连播下一句）';

  const labelSpeaker = record.speaker ? record.speaker.slice(0, 12) : '语音';
  const cleanLine = String(record.text || '').replace(/\[[^\]]+\]/g, '').replace(/\s+/g, ' ').trim();
  const shortLine = cleanLine ? `“${cleanLine.slice(0, 14)}${cleanLine.length > 14 ? '…' : ''}”` : '';
  if (muted) {
    playBtn.textContent = `🔇 ${labelSpeaker}`;
  } else if (isActive && state.phase === 'generating') {
    playBtn.textContent = `⏳ ${labelSpeaker} 合成中`;
  } else if (isActive && state.phase === 'playing') {
    playBtn.textContent = `❚❚ ${labelSpeaker}${shortLine ? ` · ${shortLine}` : ''}`;
  } else if (isActive && state.phase === 'paused') {
    playBtn.textContent = `▶ 继续 · ${labelSpeaker}`;
  } else {
    playBtn.textContent = `🔊 ${labelSpeaker}${shortLine ? ` · ${shortLine}` : ''}`;
  }

  const replayBtn = doc.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'dp-tts-replay';
  replayBtn.disabled = muted;
  replayBtn.textContent = '↻';
  replayBtn.title = '重播这一句';

  wrap.append(playBtn, replayBtn);
  return wrap;
}

function replaceTextTokensInElement(doc, root, mesId, records, fishCfg, state) {
  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  const tokenNodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.parentElement?.closest(PROTECTED_SEL)) continue;
    if (/⟦DPV\d+⟧/.test(n.data)) tokenNodes.push(n);
  }
  for (const node of tokenNodes) {
    const frag = doc.createDocumentFragment();
    const parts = node.data.split(/(⟦DPV\d+⟧)/g);
    for (const part of parts) {
      const m = /^⟦DPV(\d+)⟧$/.exec(part);
      if (m) {
        const rec = records[Number(m[1])];
        if (rec?.valid) frag.appendChild(createPillFragment(doc, mesId, rec, fishCfg, state));
      } else if (part) {
        frag.appendChild(doc.createTextNode(part));
      }
    }
    node.replaceWith(frag);
  }
}

function patchTalkDomForMessage(target, mesId, records, fishCfg, state) {
  const doc = target.ownerDocument;
  // 1. Replace raw <talk-emo> elements if browser parsed them as custom HTML tags
  for (const el of [...target.querySelectorAll('talk-emo')]) {
    if (el.parentElement?.closest(PROTECTED_SEL) || el.querySelector(PROTECTED_SEL)) continue;
    const parsed = parseTalkEmoBlocks('<talk-emo>' + el.textContent + '</talk-emo>')[0];
    if (!parsed) continue;
    const rec = records.find(r => r.valid && r.speaker === parsed.speaker && r.text === parsed.text) || parsed;
    if ([...el.querySelectorAll('*')].some(n => !SAFE_INLINE_TAGS.has(n.tagName))) continue;
    el.replaceWith(createPillFragment(doc, mesId, rec, fishCfg, state));
  }

  // 2. Replace raw <Talk-Emo>...</Talk-Emo> text spans if markdown left literal tags in text nodes
  const pieces = [];
  let flatText = '';
  const walk = (node) => {
    if (node.nodeType === 3) {
      pieces.push({ node, start: flatText.length, end: flatText.length + node.data.length });
      flatText += node.data;
      return;
    }
    if (node.nodeType !== 1 && node !== target) return;
    if (node !== target && (node.matches(PROTECTED_SEL) || !SAFE_INLINE_TAGS.has(node.tagName))) {
      flatText += '\0';
      return;
    }
    for (const ch of node.childNodes) walk(ch);
  };
  walk(target);
  const inlineMatches = parseTalkEmoBlocks(flatText).filter(b => b.valid && !b.raw.includes('\0'));
  for (const b of inlineMatches.sort((a, c) => c.start - a.start)) {
    const startP = pieces.find(p => p.start <= b.start && p.end > b.start);
    const endP = pieces.find(p => p.start < b.end && p.end >= b.end);
    if (!startP || !endP) continue;
    try {
      const range = doc.createRange();
      range.setStart(startP.node, b.start - startP.start);
      range.setEnd(endP.node, b.end - endP.start);
      const copied = range.cloneContents();
      if (copied.querySelector(PROTECTED_SEL) || [...copied.querySelectorAll('*')].some(n => !SAFE_INLINE_TAGS.has(n.tagName))) continue;
      const matchedRec = records.find(r => r.valid && r.speaker === b.speaker && r.text === b.text) || b;
      range.deleteContents();
      range.insertNode(createPillFragment(doc, mesId, matchedRec, fishCfg, state));
    } catch {}
  }

  // 3. Replace ⟦DPV#⟧ placeholders inserted by messageFormatter hook
  replaceTextTokensInElement(doc, target, mesId, records, fishCfg, state);
}

function patchBuiltinWxDomForMessage(target, mesId, wxChips, fishCfg, state) {
  const doc = target.ownerDocument;
  const wxMode = fishCfg?.darkmsgDisplayMode || 'chip';
  if (fishCfg?.builtinRegexEnabled === false || wxMode === 'raw') return;

  // Replace raw <darkmsg>/<wechat>/<wx>/<微信> custom elements if present
  for (const el of [...target.querySelectorAll('darkmsg, wechat, wx, 微信')]) {
    if (el.parentElement?.closest(PROTECTED_SEL)) continue;
    if (wxMode === 'hide') {
      el.remove();
      continue;
    }
    const rawTxt = el.textContent || '';
    const chip = wxChips.find(c => c.body && rawTxt.includes(c.body.slice(0, 12))) || {
      index: 0,
      from: el.getAttribute('from') || el.getAttribute('sender') || el.getAttribute('name') || '加密微信',
      to: el.getAttribute('to') || '',
      group: el.getAttribute('group') || '',
      body: rawTxt.trim(),
      isVoice: /voice|语音/i.test(`${el.getAttribute('type') || ''} ${rawTxt}`)
    };
    el.replaceWith(createWxChipFragment(doc, mesId, chip, fishCfg, state));
  }

  // Replace literal <darkmsg>...</darkmsg> text spans if Markdown escaped them
  const rawWalker = doc.createTreeWalker(target, 4 /* NodeFilter.SHOW_TEXT */);
  const rawWxNodes = [];
  while (rawWalker.nextNode()) {
    const n = rawWalker.currentNode;
    if (n.parentElement?.closest(PROTECTED_SEL)) continue;
    if (/<(?:darkmsg|wechat|wx|微信)(?=\s|>)/i.test(n.data)) rawWxNodes.push(n);
  }
  for (const node of rawWxNodes) {
    const re = /<(?:darkmsg|wechat|wx|微信)(?=\s|>)([^>]*)>([\s\S]*?)<\/(?:darkmsg|wechat|wx|微信)\s*>/gi;
    const textVal = node.data;
    if (!re.test(textVal)) continue;
    re.lastIndex = 0;
    const frag = doc.createDocumentFragment();
    let lastIdx = 0;
    let mm;
    while ((mm = re.exec(textVal)) !== null) {
      if (mm.index > lastIdx) frag.appendChild(doc.createTextNode(textVal.slice(lastIdx, mm.index)));
      if (wxMode === 'chip') {
        const parsed = extractDarkmsgChipsFromText(mm[0])[0];
        const chip = wxChips.find(c => parsed && c.body === parsed.body) || parsed;
        if (chip) frag.appendChild(createWxChipFragment(doc, mesId, chip, fishCfg, state));
      }
      lastIdx = mm.index + mm[0].length;
    }
    if (lastIdx < textVal.length) frag.appendChild(doc.createTextNode(textVal.slice(lastIdx)));
    node.replaceWith(frag);
  }

  // Replace ⟦DPWX#⟧ placeholders inserted by applyBuiltinDisplayRegexes
  const walker = doc.createTreeWalker(target, 4 /* NodeFilter.SHOW_TEXT */);
  const tokenNodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.parentElement?.closest(PROTECTED_SEL)) continue;
    if (/⟦DPWX\d+⟧/.test(n.data)) tokenNodes.push(n);
  }
  for (const node of tokenNodes) {
    const frag = doc.createDocumentFragment();
    const parts = node.data.split(/(⟦DPWX\d+⟧)/g);
    for (const part of parts) {
      const m = /^⟦DPWX(\d+)⟧$/.exec(part);
      if (m) {
        const chip = wxChips[Number(m[1])];
        if (chip && wxMode === 'chip') {
          frag.appendChild(createWxChipFragment(doc, mesId, chip, fishCfg, state));
        }
      } else if (part) {
        frag.appendChild(doc.createTextNode(part));
      }
    }
    node.replaceWith(frag);
  }
}

function collectStoryParagraphElements(target) {
  const out = [];
  const skipSel = '.dp-tts-inline, .dp-tts-para-bar, .dp-tts-dock, .dp-wx-inline, .dp-mes-quick-btn, details, summary, pre, code, script, style, textarea, .st-chatu8-image-container';
  const candidates = target.querySelectorAll('p, blockquote, li, div');
  for (const el of candidates) {
    if (el.closest(skipSel)) continue;
    // Skip container divs that wrap inner paragraphs/blocks so we only anchor to leaf dialogue paragraphs
    if ((el.tagName === 'DIV' || el.tagName === 'BLOCKQUOTE') && el.querySelector('p, li, blockquote, div')) continue;
    const rawTxt = String(el.textContent || '').trim();
    const norm = normalizeForAnchorMatch(rawTxt);
    if (norm.length < 2) continue;
    out.push({ el, norm });
  }
  return out;
}

function getPrecedingContextAnchor(rawMes, rec) {
  if (!rawMes || !Number.isFinite(rec?.start) || rec.start <= 0) return '';
  const before = rawMes.slice(Math.max(0, rec.start - 260), rec.start)
    .replace(/<Talk-Emo\s*>[\s\S]*?<\/Talk-Emo\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
  const lines = before.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1] : '';
}

function matchRecordToParagraph(paraItems, rec, rawMes, minIdx = 0) {
  if (!paraItems.length) return -1;
  const quoteNorm = normalizeForAnchorMatch(rec.text);
  const ctxLineNorm = normalizeForAnchorMatch(getPrecedingContextAnchor(rawMes, rec));
  const probes = [];
  if (quoteNorm.length >= 3) {
    probes.push(quoteNorm);
    if (quoteNorm.length >= 14) probes.push(quoteNorm.slice(0, 12), quoteNorm.slice(-12));
    else if (quoteNorm.length >= 7) probes.push(quoteNorm.slice(0, 7), quoteNorm.slice(-7));
  }
  if (ctxLineNorm.length >= 4) {
    probes.push(ctxLineNorm);
    if (ctxLineNorm.length >= 16) probes.push(ctxLineNorm.slice(-14), ctxLineNorm.slice(0, 14));
  }

  // Pass 1: exact normalized substring match (forward order first)
  for (const probe of probes) {
    if (probe.length < 3) continue;
    for (let i = minIdx; i < paraItems.length; i++) {
      if (paraItems[i].norm.includes(probe)) return i;
    }
    for (let i = 0; i < minIdx; i++) {
      if (paraItems[i].norm.includes(probe)) return i;
    }
  }

  // Pass 2: bigram fuzzy match against quote or preceding raw prose line
  const fuzzyTargets = [quoteNorm, ctxLineNorm].filter(s => s.length >= 3);
  if (!fuzzyTargets.length) return -1;
  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < paraItems.length; i++) {
    let sc = 0;
    for (const ft of fuzzyTargets) {
      sc = Math.max(sc, bigramOverlapScore(ft, paraItems[i].norm));
      if (ft.length > 14) sc = Math.max(sc, bigramOverlapScore(ft.slice(0, 12), paraItems[i].norm), bigramOverlapScore(ft.slice(-12), paraItems[i].norm));
    }
    const adj = i >= minIdx ? sc + 0.06 : sc;
    if (sc >= 0.42 && adj > bestScore) {
      bestScore = adj;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function reconcileMessageTtsControls(mesEl, target, mesId, records, fishCfg, state, rawMes = '') {
  const doc = target.ownerDocument;
  const wanted = records.filter(r => r && r.valid);
  const present = new Set();
  for (const ctrl of target.querySelectorAll('.dp-tts-inline[data-dp-tts-idx]')) {
    const idx = Number(ctrl.dataset.dpTtsIdx);
    const rec = wanted.find(r => r.block === idx);
    if (!rec || present.has(idx)) {
      const parentBar = ctrl.parentElement?.classList?.contains('dp-tts-para-bar') ? ctrl.parentElement : null;
      ctrl.remove();
      if (parentBar && !parentBar.children.length) parentBar.remove();
      continue;
    }
    present.add(idx);
    // Refresh live state text on existing pill without rebuilding DOM unnecessarily
    const fresh = createPillFragment(doc, mesId, rec, fishCfg, state);
    if (ctrl.className !== fresh.className || ctrl.textContent !== fresh.textContent) {
      ctrl.replaceWith(fresh);
    }
  }

  // Clean up any empty paragraph voice bars left behind
  for (const bar of target.querySelectorAll('.dp-tts-para-bar')) {
    if (!bar.querySelector('.dp-tts-inline')) bar.remove();
  }

  const missing = wanted.filter(r => !present.has(r.block));
  const stillUnmatched = [];

  // Anchor missing voice buttons directly underneath their matching dialogue paragraphs inside .mes_text!
  if (missing.length) {
    const paraItems = collectStoryParagraphElements(target);
    let paraCursor = 0;
    const byPara = new Map();

    for (const rec of missing) {
      const pIdx = matchRecordToParagraph(paraItems, rec, rawMes, paraCursor);
      if (pIdx >= 0) {
        paraCursor = Math.max(paraCursor, pIdx);
        const list = byPara.get(pIdx) || [];
        list.push(rec);
        byPara.set(pIdx, list);
      } else {
        stillUnmatched.push(rec);
      }
    }

    for (const [pIdx, recs] of byPara.entries()) {
      const paraEl = paraItems[pIdx].el;
      let bar = null;
      if (paraEl.tagName === 'LI') {
        bar = [...paraEl.children].find(c => c.classList?.contains('dp-tts-para-bar'));
        if (!bar) {
          bar = doc.createElement('div');
          bar.className = 'dp-tts-para-bar';
          bar.dataset.dpTtsBar = '1';
          paraEl.appendChild(bar);
        }
      } else {
        const nextSib = paraEl.nextElementSibling;
        if (nextSib && nextSib.classList?.contains('dp-tts-para-bar')) {
          bar = nextSib;
        } else {
          bar = doc.createElement('div');
          bar.className = 'dp-tts-para-bar';
          bar.dataset.dpTtsBar = '1';
          paraEl.after(bar);
        }
      }
      for (const rec of recs) {
        bar.appendChild(createPillFragment(doc, mesId, rec, fishCfg, state));
      }
    }
  }

  let dock = [...(target.parentElement?.children || [])].find(n => n.classList?.contains('dp-tts-dock'));
  if (!stillUnmatched.length) {
    dock?.remove();
    return;
  }
  if (!dock && target.parentElement) {
    dock = doc.createElement('div');
    dock.className = 'dp-tts-dock';
    dock.setAttribute('aria-label', '本楼层未定位对白点播（单句点击播放）');
    target.after(dock);
  }
  if (dock) {
    const sig = `${mesId}:${stillUnmatched.map(r => r.block).join(',')}:${state.uiKey}:${state.phase}`;
    if (dock.dataset.sig !== sig) {
      dock.replaceChildren(...stillUnmatched.map(r => createPillFragment(doc, mesId, r, fishCfg, state)));
      dock.dataset.sig = sig;
    }
  }
}

export function refreshChatTtsInline() {
  if (typeof document === 'undefined') return;
  const cfg = loadConfig();
  const f = cfg.fishTts || {};
  const chatEl = document.getElementById('chat');
  if (!chatEl) return;

  const ctx = getSTContext();
  const chatArr = Array.isArray(ctx?.chat) ? ctx.chat : [];
  const state = getTtsPlayState();

  if (!f.enabled) {
    chatEl.querySelectorAll('.dp-tts-inline, .dp-tts-para-bar, .dp-tts-dock').forEach(n => n.remove());
  }

  for (const mesEl of chatEl.querySelectorAll('.mes[mesid]')) {
    const mesId = Number(mesEl.getAttribute('mesid'));
    const msg = chatArr[mesId];
    const target = mesEl.querySelector('.mes_text');
    if (!target || !msg || msg.is_system || target.querySelector('textarea')) continue;

    // Built-in WeChat regex chip / cleanup runs for both user & AI messages
    if (f.builtinRegexEnabled !== false && f.darkmsgDisplayMode !== 'raw') {
      const wxChips = extractDarkmsgChipsFromText(msg.mes);
      patchBuiltinWxDomForMessage(target, mesId, wxChips, f, state);
    } else {
      target.querySelectorAll('.dp-wx-inline').forEach(n => n.remove());
    }

    if (f.enabled) {
      const records = msg.is_user
        ? parseTalkEmoBlocks(msg.mes)
        : getDialogueRecords(msg.mes, {
            fallbackQuotes: !!f.fallbackQuotes,
            speaker: msg.name || ctx?.name2 || ''
          });
      if (records.length) {
        patchTalkDomForMessage(target, mesId, records, f, state);
        reconcileMessageTtsControls(mesEl, target, mesId, records, f, state, msg.mes);
      } else {
        target.querySelectorAll('.dp-tts-inline, .dp-tts-para-bar').forEach(n => n.remove());
        [...(target.parentElement?.children || [])].find(n => n.classList?.contains('dp-tts-dock'))?.remove();
      }
    } else if (f.builtinRegexEnabled !== false) {
      // Built-in regex still hides raw <Talk-Emo> tags cleanly even when playback pills are off
      for (const el of [...target.querySelectorAll('talk-emo')]) {
        if (!el.parentElement?.closest(PROTECTED_SEL)) el.remove();
      }
    }
  }
}

export function scheduleChatTtsInlineRefresh() {
  if (typeof document === 'undefined') return;
  if (_renderRaf) return;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn => setTimeout(fn, 16));
  _renderRaf = raf(() => {
    _renderRaf = 0;
    try { refreshChatTtsInline(); } catch {}
  });
}

export function installChatTtsInline(onToast = null) {
  if (typeof document === 'undefined') return;
  if (onToast) _onToastFn = onToast;

  if (!_chatHooked) {
    _chatHooked = true;
    const ctx = getSTContext();
    try {
      const formatter = ctx?.messageFormatter;
      if (formatter?.addHook && formatter.stage?.AFTER_REGEX) {
        formatter.addHook((text, c) => {
          const cfg = loadConfig();
          const f = cfg.fishTts || {};
          if (c?.isSystem || c?.isReasoning) return text;
          let out = applyBuiltinDisplayRegexes(text, cfg);
          if (f.enabled) {
            out = stripTalkEmoWithPlaceholders(out);
          } else if (f.builtinRegexEnabled !== false) {
            out = stripTalkEmoTags(out);
          }
          return out;
        }, { stage: formatter.stage.AFTER_REGEX });
      }
    } catch {}

    subscribeTtsPlayState(() => scheduleChatTtsInlineRefresh());

    const chatEl = document.getElementById('chat');
    if (chatEl && typeof MutationObserver !== 'undefined') {
      _chatObserver = new MutationObserver((mutations) => {
        const f = loadConfig().fishTts || {};
        if (!f.enabled && f.builtinRegexEnabled === false) return;
        if (mutations.every(m => {
          const el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
          if (el?.closest?.('.dp-tts-inline, .dp-tts-para-bar, .dp-tts-dock, .dp-wx-inline, .dp-mes-quick-btn')) return true;
          const touched = [...(m.addedNodes || []), ...(m.removedNodes || [])];
          return touched.length > 0 && touched.every(n => n.nodeType === 1 && n.matches?.('.dp-tts-inline, .dp-tts-para-bar, .dp-tts-dock, .dp-wx-inline, .dp-mes-quick-btn'));
        })) {
          return;
        }
        scheduleChatTtsInlineRefresh();
      });
      _chatObserver.observe(chatEl, { childList: true, characterData: true, subtree: true });
    }

    document.addEventListener('click', async (ev) => {
      const wxWrap = ev.target?.closest?.('.dp-wx-inline');
      if (wxWrap) {
        ev.preventDefault();
        ev.stopPropagation();
        const mesId = Number(wxWrap.dataset.dpWxMes);
        const wxIdx = Number(wxWrap.dataset.dpWxIdx);
        const partner = wxWrap.dataset.dpWxPartner || '';
        const isVoiceBtn = Boolean(ev.target?.closest?.('.dp-wx-voice-btn'));
        if (isVoiceBtn) {
          const c = getSTContext();
          const msg = c?.chat?.[mesId];
          const chip = msg ? extractDarkmsgChipsFromText(msg.mes)[wxIdx] : null;
          if (chip?.body) {
            try {
              await playSingleTtsLine({
                uiKey: `wxtag:${mesId}:${wxIdx}`,
                text: chip.body,
                speaker: chip.from || chip.speaker || partner,
                muffle: true
              });
            } catch (err) {
              if (typeof _onToastFn === 'function') _onToastFn(`微信语音播放失败：${err?.message || err}`);
            }
          }
          return;
        }
        if (typeof window !== 'undefined' && window.SakurainDarkPhone?.open) {
          window.SakurainDarkPhone.open('chat', partner);
        }
        return;
      }

      const btn = ev.target?.closest?.('.dp-tts-play, .dp-tts-replay');
      if (!btn) return;
      const pill = btn.closest('.dp-tts-inline');
      if (!pill) return;
      ev.preventDefault();
      ev.stopPropagation();

      const mesId = Number(pill.dataset.dpTtsMes);
      const blockIdx = Number(pill.dataset.dpTtsIdx);
      const c = getSTContext();
      const msg = c?.chat?.[mesId];
      if (!msg) return;
      const f = loadConfig().fishTts || {};
      const records = msg.is_user
        ? parseTalkEmoBlocks(msg.mes)
        : getDialogueRecords(msg.mes, {
            fallbackQuotes: !!f.fallbackQuotes,
            speaker: msg.name || c?.name2 || ''
          });
      const rec = records.find(r => r.block === blockIdx);
      if (!rec || !rec.valid || !rec.text) return;

      try {
        await playSingleTtsLine({
          uiKey: `mes:${mesId}:${blockIdx}`,
          text: rec.text,
          speaker: rec.speaker,
          forceReplay: btn.classList.contains('dp-tts-replay')
        });
      } catch (err) {
        if (typeof _onToastFn === 'function') _onToastFn(`语音播放失败：${err?.message || err}`);
      }
    }, true);
  }

  scheduleChatTtsInlineRefresh();
}
