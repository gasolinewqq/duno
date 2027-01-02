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

export const FISH_ENGINES = ['s3-pro', 's3-pro-free', 's2.1-pro-free', 's2.1-pro', 's2-pro', 'drama-3', 'drama-3-preview', 's1'];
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
# Mandatory Narrative + Ultra-Expressive & Sensual Voice Acting Protocol (Fish Audio S2 / S3)

Write vivid literary narration and direct TOP-TIER VOICE-ACTOR Mandarin Chinese performances for Fish Audio S2/S3 on EVERY spoken line or explicit first-person inner monologue.

## 1. REQUIRED OUTPUT PAIR & SYNTAX

Every narrative paragraph containing eligible dialogue MUST be immediately followed on the very next line by:
<Talk-Emo>CharacterName|zh|"[vocal/physical cue] [acting cue] 口语化演绎台词"</Talk-Emo>

Mandatory rules:
- Begin with literal <Talk-Emo> and end with literal </Talk-Emo> on its own line; exact two | separators; language field set to zh; straight double quotes around voice text (use “” inside if needed).
- Keep CharacterName consistent with the narrative (use the protagonist's real name or 主角 when the protagonist speaks).
- Pure narration without dialogue requires no voice line. Never collect voice lines at the end.
- Never output <talk_emo> or </talk_emo> in story output.

## 2. CORE VOICE-ACTING SECRETS — KILL MONOTONE ("反棒读"与极致情绪核心法则)

NEVER copy stiff literary text flatly into <Talk-Emo>! Treat <Talk-Emo> as a **REAL VOICE ACTOR PERFORMING CLOSE TO A CONDENSER MIC** (ASMR / Audio Drama standard):

### Rule 1 — Pair Physical Vocal Cues + Expressive Acting Cues WITH A SPACE BETWEEN THEM
Fish Audio S2/S3 achieves peak expressiveness when you pair a **physical sound/delivery tag** with a **concrete emotional/acting direction** separated by spaces (NEVER stack two conflicting emotions like [happy] [sad], NEVER glue brackets together without spaces):
- **Core Physical & Vocal Tags**:
  [inhale], [exhale], [sigh], [breathing], [panting], [gasp], [groan], [moaning], [sobbing], [crying], [crying loudly], [laughing], [chuckling], [giggle], [whispering], [soft voice], [low voice], [loud voice], [shouting], [screaming], [in a hurry tone], [emphasis], [short pause], [long pause]
- **Expressive Acting Directions (2–5 vivid English words, paired with physical tags above)**:
  - Daily & High Drama: [cold, mocking], [low, dangerous], [voice rough from crying], [voice breaking], [flustered, stammering], [nervous, hesitant], [bitter forced smile], [warm, tender], [furious, trembling], [teasing, playful], [speaking slowly, almost hesitant]
  - **Intimate / Sensual / NSFW ("极致齁感"五阶分层演法 — CRITICAL!)**:
    NEVER leave intimate lines flat, and NEVER mislabel pleasure as plain [scared]!
    1. **贴耳撩拨 / 湿热勾引 (Sultry Foreplay & ASMR Ear-Whisper)**:
       [inhale] [whispering, husky and seductive] / [giggle] [teasing, warm breath near ear] / [exhale] [soft, lingering whisper]
    2. **羞耻强忍 / 嘴硬发软 (Shy Restraint & Melting Resistance)**:
       [gasp] [embarrassed, trying to hold back] / [panting] [flustered, shaky voice] / [whispering] [ashamed, voice softening]
    3. **深入失守 / 娇喘连连 (Deep Pleasure & Losing Control)**:
       [gasp] [breathless, aroused] / [panting, breathless] / [moaning] [voice shaking with pleasure] / [groan] [pleading, breathless]
    4. **绝顶高潮 / 失神哭喘 (Peak Climax & Mind-Broken Ecstasy)**:
       [gasp] [high-pitched, breaking] / [moaning] [sobbing, overwhelmed with pleasure] / [crying] [breathless, trembling in ecstasy]
    5. **事后融化 / 虚脱余韵 (Exhausted Afterglow)**:
       [panting] [exhale] / [sigh] [weak, melting whisper] / [soft voice] [languid, breathless]

### Rule 2 — ACT OUT THE BREATH, MOANS, STUTTERS & VOCAL CRIES INSIDE THE MANDARIN LINE!
Keep the visible novel paragraph literary, while adapting the <Talk-Emo> script so Fish S2/S3 PHYSICALLY VOCALIZES every catch in the throat, wet breath, tremble, and pitch jump:
- **ALWAYS follow sound tags with matching Chinese vocalizations** (Fish S2/S3 needs voiced text right after a sound cue to actually sigh/gasp/moan/sob!):
  - [gasp] → 唔——！ / 啊——！ / 嘶……
  - [panting] → 哈……哈啊…… / 哈、哈啊……
  - [moaning] / [groan] → 嗯…… / 嗯啊…… / 唔嗯…… / 哈嗯……
  - [sobbing] / [crying] → 呜……呜嗯…… / 呜啊……
  - [sigh] / [exhale] → 呼…… / 唉……
  - [chuckling] / [giggle] → 呵…… / 嗯哼…… / 嘻…… ; [laughing] → 哈哈，
- **Break smooth broadcast cadence**: weave real breath pauses (\`……\`, \`[short pause]\`), trembling stutters (\`慢、慢一点……\`, \`别、别碰那里……\`), elongated endings (\`呀……\`, \`嘛……\`, \`啊——！\`), and hit the single sharpest emotional word with \`[emphasis]\` so pitch surges instead of staying flat!
- **Build an emotional arc inside each dramatic/NSFW line** (e.g. start restrained → sharp gasp → shaky moan → breaking plea → breathless trailing exhale), spacing cues naturally across clauses (typically 2–5 cues per emotional/NSFW line, every tag followed by spoken words).

## 3. HIGH-IMPACT VOICE ACTING EXAMPLES

Example A (Dangerous Cold Tension):
“把门打开。”陈锋声音压得又冷又沉，指节缓慢敲击门板。
<Talk-Emo>陈锋|zh|"[low voice] [cold, mocking] 把门[emphasis]打开。[short pause] [chuckling] 呵……你以为锁上门，就有用了吗？"</Talk-Emo>

Example B (Heartbroken / Breaking Into Tears):
林遥死死咬着嘴唇，话说到一半声音彻底碎成哭腔。“我等了你一整夜……你连一句解释都不肯给我吗？”
<Talk-Emo>林遥|zh|"[inhale] [voice rough from crying] 我等了你[emphasis]一整夜……[short pause] [sobbing] [voice breaking] 呜……你连一句解释，都不肯给我吗……"</Talk-Emo>

Example C (NSFW Stage 1 — Sticky Ear Whisper / Sultry Teasing):
她吐着温热湿润的气息贴在耳廓轻笑，尾音勾得人心头发麻。“怎么呼吸这么乱呀？刚才不是很能装正经吗？”
<Talk-Emo>织田爱梨|zh|"[inhale] [whispering, husky and seductive] 嗯……怎么呼吸[emphasis]这么乱呀？[short pause] [giggle] [teasing, warm breath near ear] 嘻……刚才，不是很能装正经吗？[exhale] 呼……"</Talk-Emo>

Example D (NSFW Stage 2–3 — Restraint Breaking Into Breathless Moans):
她咬唇想忍，腰肢却被顶得发软，湿黏的喘息和娇吟从喉咙深处溢出来。“唔……慢、慢一点……那里太深了……声音要漏出来了……哈啊……不要停……”
<Talk-Emo>织田爱梨|zh|"[gasp] [embarrassed, trying to hold back] 唔——！慢、慢一点……[panting, breathless] 哈啊……[moaning] [voice shaking with pleasure] 嗯啊……那里[emphasis]太深了……声音要漏出来了……[short pause] [groan] [pleading, breathless] 哈啊……别、不要停……嗯……"</Talk-Emo>

Example E (NSFW Stage 4–5 — Peak Climax Cry & Melting Afterglow):
浪潮般的快感冲垮理智，她仰起脖颈失神地哭喘，余韵过后整个人瘫软在他怀里只剩细碎气音。“啊——！不行、要去了……脑子一片空白了……哈……真的被你弄坏掉了……”
<Talk-Emo>织田爱梨|zh|"[gasp] [high-pitched, breaking] 啊哈——！[moaning] [sobbing, overwhelmed with pleasure] 呜啊……不行、要[emphasis]去了……脑子一片空白了……[panting] 哈啊……哈……[long pause] [exhale] [weak, melting whisper] 呼……真的，被你弄坏掉了……嗯……"</Talk-Emo>

### WARNING — EVERY DIALOGUE-BEARING PARAGRAPH REQUIRES ITS IMMEDIATE, BREATHING, VOICE-ACTED <Talk-Emo>CharacterName|zh|"[cue] 台词"</Talk-Emo> LINE. ###
</talk_emo>`;

const FISH_ENTRY_JA = `<talk_emo>
# Mandatory Narrative + Ultra-Expressive & Sensual Japanese Voice Acting Protocol (Fish Audio S2 / S3)

Write vivid literary narration (keep the story narration & visible dialogue in the story's language, e.g. Chinese 中文), AND translate EVERY spoken line or explicit first-person inner monologue into voice-actor-grade **Japanese (日本語)** inside <Talk-Emo> for Fish Audio S2/S3!

## 1. REQUIRED OUTPUT PAIR & TRANSLATION RULE
Every dialogue-bearing paragraph MUST be immediately followed by:
<Talk-Emo>CharacterName|ja|"[vocal cue] [acting cue] 日本語の台詞"</Talk-Emo>
- CRITICAL: Even when the visible novel paragraph is written in Chinese (中文), NEVER copy Chinese text into <Talk-Emo>! Always translate the character's spoken line into natural, colloquial, anime/audio-drama-grade spoken **Japanese (日本語)** while keeping the story paragraph itself in Chinese.

## 2. ANTI-MONOTONE & SENSUAL ACTING RULES
- Pair physical/vocal cues + vivid 2–4 word English acting cues with spaces between brackets (e.g. \`[whispering] [husky, seductive]\`, \`[gasp] [embarrassed, breathless]\`, \`[panting] [moaning]\`, \`[sobbing] [overwhelmed with pleasure]\`, \`[exhale] [weak, melting whisper]\`, \`[low voice] [cold, mocking]\`).
- ALWAYS follow sound tags (\`[gasp]\`, \`[panting]\`, \`[moaning]\`, \`[sobbing]\`, \`[sigh]\`, \`[giggle]\`) with real Japanese vocalizations (\`んっ……\`, \`はぁっ……\`, \`あっ……\`, \`うぅ……\`, \`ふふ……\`), stutters, \`……\`, \`[short pause]\`, and \`[emphasis]\` on key emotional words.

Example (Chinese Story → Expressive Japanese NSFW Voice):
她咬唇想忍，声音却软得不成样子。“唔……慢、慢一点……那里太深了……不要停……”
<Talk-Emo>织田爱梨|ja|"[gasp] [embarrassed, trying to hold back] んっ……！ま、待って……[panting, breathless] はぁっ……[moaning] [voice shaking with pleasure] あっ……そこ、[emphasis]深すぎっ……[sobbing] [overwhelmed with pleasure] うぅ……だめ、止めないで……[exhale] [weak, melting whisper] はぁ……もう、だめ……"</Talk-Emo>

### WARNING — EVERY DIALOGUE-BEARING PARAGRAPH REQUIRES ITS IMMEDIATE, TRANSLATED, VOICE-ACTED <Talk-Emo>CharacterName|ja|"[cue] 日本語の台詞"</Talk-Emo> LINE. ###
</talk_emo>`;

const FISH_ENTRY_EN = `<talk_emo>
# Mandatory Narrative + Ultra-Expressive & Sensual English Voice Acting Protocol (Fish Audio S2 / S3)

Write vivid literary narration (keep the story narration & visible dialogue in the story's language, e.g. Chinese 中文), AND translate EVERY spoken line or explicit first-person inner monologue into voice-actor-grade **English** inside <Talk-Emo> for Fish Audio S2/S3!

## 1. REQUIRED OUTPUT PAIR & TRANSLATION RULE
Every dialogue-bearing paragraph MUST be immediately followed by:
<Talk-Emo>CharacterName|en|"[vocal cue] [acting cue] English dialogue"</Talk-Emo>
- CRITICAL: Even when the visible novel paragraph is written in Chinese (中文), NEVER copy Chinese text into <Talk-Emo>! Always translate the character's spoken line into natural, colloquial, expressive spoken **English** while keeping the story paragraph itself in Chinese.

## 2. ANTI-MONOTONE & SENSUAL ACTING RULES
- Pair physical/vocal cues + vivid 2–4 word acting cues with spaces between brackets (e.g. \`[whispering] [husky, seductive]\`, \`[gasp] [embarrassed, breathless]\`, \`[panting] [moaning]\`, \`[sobbing] [overwhelmed with pleasure]\`, \`[exhale] [weak, melting whisper]\`, \`[low voice] [cold, mocking]\`).
- ALWAYS follow sound tags with natural vocal breaths, stutters, pauses (\`[short pause]\`), and \`[emphasis]\` on key emotional words so Fish S2/S3 never sounds flat.

Example (Chinese Story → Expressive English NSFW Voice):
她咬唇想忍，声音却软得不成样子。“唔……慢、慢一点……那里太深了……不要停……”
<Talk-Emo>织田爱梨|en|"[gasp] [embarrassed, trying to hold back] Mmm—! W-wait, slow down... [panting, breathless] Hah... [moaning] [voice shaking with pleasure] Ah... it's [emphasis] too deep... [sobbing] [overwhelmed with pleasure] Please, don't stop... [exhale] [weak, melting whisper] I'm... I can't take it..."</Talk-Emo>

### WARNING — EVERY DIALOGUE-BEARING PARAGRAPH REQUIRES ITS IMMEDIATE, TRANSLATED, VOICE-ACTED <Talk-Emo>CharacterName|en|"[cue] English dialogue"</Talk-Emo> LINE. ###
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

function recoverTruncatedExtractLines(rawText) {
  const out = [];
  const objRe = /\{\s*"speaker"\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*"matchAnchor"\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*"text"\s*:\s*"((?:\\.|[^"\\])*)"\s*\}/g;
  let m;
  while ((m = objRe.exec(String(rawText || ''))) !== null) {
    try {
      out.push({
        speaker: JSON.parse(`"${m[1]}"`),
        matchAnchor: JSON.parse(`"${m[2]}"`),
        text: JSON.parse(`"${m[3]}"`)
      });
    } catch {}
  }
  return out;
}

export async function aiExtractDialogueFromParagraph(floorOrText, fallbackSpeaker = '', opts = {}) {
  const clean = extractPureAiStoryText(String(floorOrText || '')).trim();
  if (!clean) return [];
  const playerHint = String(opts?.playerName || getSTContext()?.name1 || '').trim();
  const rawLang = opts?.language || loadConfig().fishTts?.language || 'zh';
  const lang = ['zh', 'ja', 'en'].includes(rawLang) ? rawLang : 'zh';

  const langDirective = lang === 'ja'
    ? `4. **【日语配音自动翻译（强制！）】**：
   - \`matchAnchor\` 字段**必须保持从原中文正文一字不差摘取的 8~18 个原文字**（这样语音按钮才能精准锚定在中文段落下方）！
   - \`text\` 字段**必须将这句台词地道、口语化、声优感十足地翻译成日语（日本語）**！绝不要输出中文台词，必须全句使用自然日式口语、女声/男声语气词与日语气声拟声词（如 \`んっ……\`、\`はぁっ……\`、\`あっ……\`、\`うぅ……\`、\`ふふ……\`、结巴 \`ま、待って……\`）！`
    : lang === 'en'
      ? `4. **【英语配音自动翻译（强制！）】**：
   - \`matchAnchor\` 字段**必须保持从原中文正文一字不差摘取的 8~18 个原文字**（这样语音按钮才能精准锚定在中文段落下方）！
   - \`text\` 字段**必须将这句台词地道、口语化、极富张力地翻译成自然英语（English）**！绝不要输出中文台词，必须配合英语呼吸喘息与口语结巴（如 \`Mmm...\`、\`Hah...\`、\`W-wait...\`、\`Ah—!\`）！`
      : `4. **【中文原声演出】**：
   - \`matchAnchor\` 字段从原正文该段台词中一字不差摘取 8~18 个连续原字（不含任何方括号标签），\`text\` 保留中文台词并用声优口语气声词演绎。`;

  const vocalHint = lang === 'ja'
    ? `[gasp] んっ——！/あっ——！；[panting] はぁ……はぁっ……；[moaning]/[groan] んっ……/あぁっ……；[sobbing] うぅ……うっ……；[sigh]/[exhale] ふぅ……；[chuckling]/[giggle] ふふ……/くすっ……；配合日语结巴与重音词前的 [emphasis]`
    : lang === 'en'
      ? `[gasp] Ah—! / Mmm—!；[panting] Hah... hah...；[moaning]/[groan] Mmm... ah...；[sobbing] Sob... please...；[sigh]/[exhale] Haa...；[chuckling]/[giggle] Heh...；配合英语断句停顿与重音词前的 [emphasis]`
      : `[gasp] 唔——！/啊——！；[panting] 哈……哈啊……；[moaning]/[groan] 嗯啊……/唔嗯……；[sobbing] 呜……呜嗯……；[sigh]/[exhale] 呼……/唉……；[chuckling]/[giggle] 呵……/嘻……；配合结巴（慢、慢一点……）、气口（…… / [short pause]）与重音词前的 [emphasis]`;

  const sys = `你是顶级 ASMR / 广播剧配音导演（专精 Fish Audio S2/S3 极致情感与亲密戏「齁感」声优演绎）。请从给定整楼纯正文中【一次性、逐段无遗漏地】提取【从开头到结尾全部】真正开口说出的对白或明确的第一人称内心独白，严格按出现顺序输出 JSON。
核心规则：
1. 必须覆盖整楼从第一段到最后一段的【全部】对白，不管正文多长都必须一次性完整输出，严禁中途偷懒截断！严禁编造正文没说的台词或把纯旁白当对白。
2. 每条必须给出具体说话人姓名（玩家/主角开口填 "${playerHint || '主角'}"；未写明可填 "${fallbackSpeaker || '角色'}"）。
3. 必须附带 matchAnchor 字段：从原正文该段台词中一字不差摘取 8~18 个连续原字（不含任何方括号标签），用于将语音按钮精准锚定在该段对话的正下方。
${langDirective}
5. **极致情绪 & NSFW 极品「齁感」声优导演法则（严禁棒读！）**：
   - 绝不要干巴巴照抄书面台词！必须结合该段动作/呼吸/神态/情欲描写，把 text 演活成**贴着麦克风录出来的真人声优呼吸感台词**：
   - **双轨标签（括号间必须留空格！）**：用「物理声线/人声标签 + 具体英文演技描述」组合（严禁堆两个冲突情绪）：
     * 物理声线词表：[inhale], [exhale], [sigh], [breathing], [panting], [gasp], [groan], [moaning], [sobbing], [crying], [laughing], [chuckling], [giggle], [whispering], [soft voice], [low voice], [loud voice], [shouting], [in a hurry tone], [emphasis], [short pause], [long pause]
     * 日常戏剧演技：[cold, mocking], [low, dangerous], [voice rough from crying], [voice breaking], [flustered, stammering], [nervous, hesitant], [furious, trembling], [warm, tender], [teasing, playful]
     * **NSFW / 亲密戏五阶「齁感」组合**（严禁把情动娇喘乱标成干巴巴的 [scared]！）：
       ① 贴耳撩拨：[inhale] [whispering, husky and seductive] / [giggle] [teasing, warm breath near ear]
       ② 羞耻强忍：[gasp] [embarrassed, trying to hold back] / [panting] [flustered, shaky voice]
       ③ 深入失守：[gasp] [breathless, aroused] / [panting, breathless] / [moaning] [voice shaking with pleasure] / [groan] [pleading, breathless]
       ④ 绝顶高潮：[gasp] [high-pitched, breaking] / [moaning] [sobbing, overwhelmed with pleasure]
       ⑤ 事后余韵：[panting] / [exhale] [weak, melting whisper] / [sigh] [languid, breathless]
   - **音效标签后必须紧跟对应语言真实气声/拟声词与呼吸断句**，打破播音腔平滑语流：
     ${vocalHint}
   - 同一段落里同一角色连续说的多句对白可合并为一条，用 [short pause] 衔接。
6. 严格只返回 JSON：{"lines":[{"speaker":"角色名","matchAnchor":"正文原句片段","text":"[物理标签] [演技标签] ${lang === 'ja' ? '日本語の台詞' : (lang === 'en' ? 'English dialogue' : '声优演绎台词')}"}]}`;

  const res = await callDarknetLLM(sys, `本楼完整纯正文（请一次完整提取本楼全部对白，绝不遗漏）：\n${clean}`, {
    jsonMode: true,
    noTokenLimit: true,
    skipWorldbookContext: true,
    isolatedAbort: true,
    taskKind: 'fast'
  });

  let arr = [];
  try {
    const parsed = extractJsonBlock(res);
    arr = Array.isArray(parsed?.lines) ? parsed.lines : (Array.isArray(parsed) ? parsed : []);
  } catch {
    arr = recoverTruncatedExtractLines(res);
  }
  if (!arr.length) arr = recoverTruncatedExtractLines(res);

  const allLines = [];
  const seenKey = new Set();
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
  const rawText = String(input.text || '').trim();
  if (!rawText) {
    throw new Error('待合成对白不能为空');
  }
  const base = normalizeFishBaseUrl(input.baseUrl ?? f.baseUrl);
  const model = String(input.model ?? f.model ?? 's2.1-pro-free').trim() || 's2.1-pro-free';
  // Fish Audio S1 uses (parentheses) cues while S2/S3/Drama-3 use [square brackets] cues with clean space between tags and spoken text
  const text = /^s1\b/i.test(model)
    ? rawText.replace(/\[([a-zA-Z][a-zA-Z0-9\s,'_-]{0,60})\]/g, '($1)').replace(/\)(?=[^\s])/g, ') ')
    : rawText.replace(/\](?=[^\s])/g, '] ');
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

const _translatedVoiceCache = new Map();

export function needsVoiceTranslation(text, targetLang) {
  const lang = String(targetLang || 'zh').toLowerCase();
  if (lang !== 'ja' && lang !== 'en') return false;
  const spoken = String(text || '').replace(/\[[^\]]+\]/g, '').trim();
  if (!spoken) return false;
  if (lang === 'ja') {
    // Chinese/non-Japanese dialogue has Han characters without any Japanese Hiragana/Katakana
    return /[\u4e00-\u9fff]/.test(spoken) && !/[\u3040-\u30ff]/.test(spoken);
  }
  // English target: translate if dialogue contains any CJK or Kana characters
  return /[\u3040-\u30ff\u4e00-\u9fff]/.test(spoken);
}

export async function translateLineForVoice(text, targetLang, speaker = '') {
  const raw = String(text || '').trim();
  const lang = String(targetLang || 'zh').toLowerCase();
  if (!raw || !needsVoiceTranslation(raw, lang)) return raw;
  const cacheKey = `${lang}|${speaker}|${raw}`;
  if (_translatedVoiceCache.has(cacheKey)) return _translatedVoiceCache.get(cacheKey);

  const targetName = lang === 'ja' ? '日语（日本語）' : '英语（English）';
  const breathGuide = lang === 'ja'
    ? '保留或增强 [gasp] [panting] [moaning] [whispering] [sobbing] [emphasis] 等英文方括号标签（括号间留空格），并把中文气声词转为自然日语气声（んっ……/はぁっ……/あっ……/うぅ……/ふふ……）'
    : '保留或增强 [gasp] [panting] [moaning] [whispering] [sobbing] [emphasis] 等英文方括号标签（括号间留空格），并把中文气声词转为自然英语口语与呼吸声（Mmm.../Hah.../Ah—!/W-wait...）';
  const sys = `你是顶级声优台词本地化翻译。请将用户给出的对话台词（可能含中文旁白混杂的纯台词或 [Fish标签]）地道、富有感情与喘息感地翻译成口语化${targetName}配音台词。
要求：
1. 若包含非对白的纯旁白动作，只保留并翻译角色说出的对话/喘息；若本身就是一句对话，完整翻译整句情感、语气、结巴与色气/张力。
2. ${breathGuide}。
3. 只输出翻译后的台词文本本身（不要引号、不要解释、不要角色名前缀）。`;

  const out = await callDarknetLLM(sys, `${speaker ? `说话人：${speaker}\n` : ''}原台词：\n${raw}`, {
    noTokenLimit: true,
    skipWorldbookContext: true,
    isolatedAbort: true,
    taskKind: 'fast'
  });
  const cleaned = String(out || '').trim().replace(/^["“]+|["”]+$/g, '').trim() || raw;
  if (_translatedVoiceCache.size > 200) {
    const firstKey = _translatedVoiceCache.keys().next().value;
    if (firstKey !== undefined) _translatedVoiceCache.delete(firstKey);
  }
  _translatedVoiceCache.set(cacheKey, cleaned);
  return cleaned;
}

export async function playSingleTtsLine({ uiKey, text, speaker = '', voiceId = '', muffle = false, forceReplay = false, lang = '' } = {}) {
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
    const cfg0 = loadConfig();
    const targetLang = ['zh', 'ja', 'en'].includes(lang) ? lang : (cfg0.fishTts?.language || 'zh');
    let spokenText = String(text || '').trim();
    if (needsVoiceTranslation(spokenText, targetLang)) {
      spokenText = await translateLineForVoice(spokenText, targetLang, speaker);
      if (epoch !== _playEpoch || controller.signal.aborted) {
        return { action: 'aborted' };
      }
    }
    const { blob, cached } = await synthesizeFishSpeech({
      text: spokenText,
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
