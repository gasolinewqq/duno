// Zero-intrusion read-only bridge to LittleWhiteBox (小白X) story summary + automatic <darkmsg> inbox harvester

import { getSTContext, readMvuVars } from './mvu.js';
import { loadConfig, loadPhoneState, savePhoneState } from './storage.js';

function tryParseJson(v) {
  if (typeof v !== 'string') return v;
  const s = v.trim();
  if (!s.startsWith('{') && !s.startsWith('[')) return null;
  try { return JSON.parse(s); } catch { return null; }
}

function isSummaryLike(o) {
  return o && typeof o === 'object' && !Array.isArray(o) && (
    Array.isArray(o.events) ||
    Array.isArray(o.事件) ||
    (o.characters && (Array.isArray(o.characters) || Array.isArray(o.characters.main))) ||
    Array.isArray(o.facts) ||
    Array.isArray(o.arcs) ||
    Array.isArray(o.人物) ||
    Array.isArray(o.记忆)
  );
}

function locateSummaryDeep(root, depth = 0, seen = new Set()) {
  if (!root || typeof root !== 'object' || depth > 4 || seen.has(root)) return null;
  seen.add(root);
  if (isSummaryLike(root)) return root;
  for (const val of Object.values(root)) {
    const parsed = typeof val === 'string' ? tryParseJson(val) : val;
    if (!parsed || typeof parsed !== 'object') continue;
    if (isSummaryLike(parsed)) return parsed;
    const hit = locateSummaryDeep(parsed, depth + 1, seen);
    if (hit) return hit;
  }
  return null;
}

function locateLwbSummaryObj(meta, ctx) {
  if (meta && typeof meta === 'object') {
    const candidates = [
      meta.LittleWhiteBox,
      meta.littlewhitebox,
      meta.xiaobaix,
      meta.xb,
      meta.storySummary,
      meta.story_summary,
      meta.xbStorySummary,
      meta.extensions && meta.extensions.LittleWhiteBox,
      meta.extensions && meta.extensions.xiaobaix,
      meta.variables && meta.variables.LittleWhiteBox,
      meta.variables && meta.variables.storySummary
    ].filter(Boolean);

    for (const c of candidates) {
      const parsed = typeof c === 'string' ? tryParseJson(c) : c;
      const found = locateSummaryDeep(parsed, 0);
      if (found) return found;
    }

    for (const [k, v] of Object.entries(meta)) {
      if (!/box|summary|memory|xb|white|story/i.test(k)) continue;
      const parsed = typeof v === 'string' ? tryParseJson(v) : v;
      const found = locateSummaryDeep(parsed, 0);
      if (found) return found;
    }
  }

  // Fallback: check extensionSettings or global LWB caches if present
  const ext = ctx && ctx.extensionSettings;
  if (ext && typeof ext === 'object') {
    for (const k of ['LittleWhiteBox', 'littlewhitebox', 'xiaobaix', 'storySummary']) {
      if (ext[k]) {
        const found = locateSummaryDeep(ext[k], 0);
        if (found) return found;
      }
    }
  }
  return null;
}

let _lwbCache = { sig: '', at: 0, val: null };

export function readLittleWhiteBoxMemory() {
  const ctx = getSTContext();
  const meta = (ctx && (ctx.chatMetadata || ctx.chat_metadata)) || (typeof window !== 'undefined' && window.chat_metadata) || null;
  const chatLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
  const sig = String(ctx?.chatId || '') + '|' + chatLen;
  if (_lwbCache.val && _lwbCache.sig === sig && (Date.now() - _lwbCache.at) < 1800) {
    return _lwbCache.val;
  }
  const raw = locateLwbSummaryObj(meta, ctx);
  if (!raw) {
    const emptyRes = { connected: false, characters: [], events: [], facts: [], arcs: [] };
    _lwbCache = { sig, at: Date.now(), val: emptyRes };
    return emptyRes;
  }

  const chars = [];
  const cNode = raw.characters || raw.人物;
  const rawList = Array.isArray(cNode) ? cNode : (cNode && Array.isArray(cNode.main) ? cNode.main : []);
  for (const c of rawList) {
    if (!c) continue;
    const name = typeof c === 'string' ? c.trim() : String(c.name || c.id || c.姓名 || '').trim();
    if (!name || name === '主角' || name === '{{user}}' || name === '用户') continue;
    chars.push({
      name,
      aliases: Array.isArray(c.aliases) ? c.aliases : [],
      role: String(c.role || c.identity || c.summary || c.身份 || c.简介 || '').trim()
    });
  }

  const evRaw = raw.events || raw.事件 || raw.记忆;
  const events = Array.isArray(evRaw)
    ? evRaw.map(e => typeof e === 'string' ? e : String(e.summary || e.title || e.content || e.text || e.内容 || '')).filter(Boolean)
    : [];
  const fRaw = raw.facts || raw.事实;
  const facts = Array.isArray(fRaw)
    ? fRaw.map(f => typeof f === 'string' ? f : `${f.subject || ''} ${f.predicate || f.relation || ''} ${f.object || f.value || f.text || ''}`.trim()).filter(Boolean)
    : [];
  const aRaw = raw.arcs || raw.弧光;
  const arcs = Array.isArray(aRaw)
    ? aRaw.map(a => typeof a === 'string' ? a : `${a.character || a.subject || ''}: ${a.summary || a.content || a.text || ''}`.trim()).filter(Boolean)
    : [];

  const out = { connected: true, characters: chars, events, facts, arcs };
  _lwbCache = { sig, at: Date.now(), val: out };
  return out;
}

export function getCharacterLwbMemory(targetName, aliases = []) {
  const lwb = readLittleWhiteBoxMemory();
  const keys = [targetName, ...(aliases || [])].map(s => String(s || '').trim()).filter(Boolean);
  const hit = (txt) => keys.some(k => txt.includes(k));
  const charEntry = lwb.characters.find(c => keys.includes(c.name) || (c.aliases || []).some(a => keys.includes(a)));
  const facts = lwb.connected ? lwb.facts.filter(hit).slice(-10) : [];
  const arcs = lwb.connected ? lwb.arcs.filter(hit).slice(-6) : [];
  const events = lwb.connected ? lwb.events.filter(hit).slice(-8) : [];

  // Also check recent chat messages mentioning this character (helps when LWB summary hasn't synced the latest turn yet)
  const chatMentions = [];
  const ctx = getSTContext();
  if (ctx && Array.isArray(ctx.chat) && keys.length) {
    const start = Math.max(0, ctx.chat.length - 10);
    for (let i = start; i < ctx.chat.length; i++) {
      const m = ctx.chat[i];
      if (!m || !m.mes) continue;
      const clean = String(m.mes).replace(/<status>[\s\S]*?<\/status>/gi, '').replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '').trim();
      if (hit(clean)) {
        const who = m.is_user ? '主角' : (m.name || '正文');
        chatMentions.push(`#${i + 1} ${who}: ${clean.slice(0, 140)}...`);
      }
    }
  }

  return {
    connected: lwb.connected,
    role: charEntry ? charEntry.role : '',
    facts,
    arcs,
    events,
    chatMentions: chatMentions.slice(-3)
  };
}

export function buildCharacterMemoryContext(targetName, maxChars = 1800) {
  const lwb = readLittleWhiteBoxMemory();
  const parts = [];

  if (lwb.connected) {
    const relFacts = lwb.facts.filter(f => targetName && f.includes(targetName)).slice(-8);
    const relArcs = lwb.arcs.filter(a => targetName && a.includes(targetName)).slice(-4);
    const relEvents = lwb.events.filter(e => targetName && e.includes(targetName)).slice(-5);
    const recentEvents = lwb.events.slice(-4);
    if (relFacts.length) parts.push(`【小白X·人物状态与关系】\n${relFacts.join('\n')}`);
    if (relArcs.length) parts.push(`【小白X·人物经历弧光】\n${relArcs.join('\n')}`);
    if (relEvents.length) parts.push(`【小白X·与她相关的过往剧情】\n${relEvents.join('\n')}`);
    else if (recentEvents.length) parts.push(`【小白X·近期主线剧情】\n${recentEvents.join('\n')}`);
  }

  // Always attach latest 3 main-chat turns snippet as live immediate context fallback
  const ctx = getSTContext();
  const cfg = loadConfig();
  const ctxCount = Math.max(0, Math.min(30, Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8));
  if (ctxCount > 0 && ctx && Array.isArray(ctx.chat) && ctx.chat.length) {
    const tail = ctx.chat.slice(-ctxCount).map(m => {
      const who = m.is_user ? '主角' : (m.name || '旁白');
      const txt = String(m.mes || '').replace(/<status>[\s\S]*?<\/status>/gi, '').replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '').trim();
      return `${who}: ${txt.slice(0, 260)}`;
    }).filter(Boolean);
    if (tail.length) parts.push(`【主聊天最近 ${ctxCount} 条实况】\n${tail.join('\n')}`);
  }

  return parts.join('\n\n').slice(0, maxChars);
}

/* --- Automatic <darkmsg>/<微信> & Main-Chat WeChat Harvester --- */
const DARKMSG_TAG_RE = /<(?:darkmsg|wechat|wx|微信)(?=\s|>)([^>]*)>([\s\S]*?)<\/(?:darkmsg|wechat|wx|微信)\s*>/gi;
const PLAYER_NAMES = new Set(['我', '主角', 'user', '{{user}}', '玩家', 'me', 'self', '你']);
const INVALID_PARTNER_NAMES = new Set(['她', '他', '它', '她们', '他们', '对方', '别人', '某人', '复', '消息', '信息', '微信', '私信', '私聊', '手机', '回信', '回复']);

function parseAttrs(attrStr) {
  const out = {};
  for (const m of String(attrStr || '').matchAll(/([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? '').trim();
  }
  return out;
}

function cleanWeChatPartner(raw, knownPartners = []) {
  let n = String(raw || '')
    .replace(/^[\s@【\[「『"“'（）()]+|[\s】\]」』"”'（）()]+$/g, '')
    .replace(/^(?:给|向|对|发给|发向|致|来自|收到|回复|回信给|回信|回给|回|在|用)\s*/, '')
    .replace(/\s*(?:的(?:暗网|加密)?(?:微信|私信|私聊|消息|回信)?|(?:暗网|加密)?(?:微信|私信|私聊|消息|回信)|发来|回复|回信|的)$/, '')
    .trim();
  if (!n || n.length > 24 || /[\n\r<>，,。！？!?]/.test(n)) return '';
  if (PLAYER_NAMES.has(n.toLowerCase()) || INVALID_PARTNER_NAMES.has(n)) return '';
  if (Array.isArray(knownPartners) && knownPartners.length) {
    if (knownPartners.includes(n)) return n;
    const exactNoTitle = n.replace(/(?:学姐|学妹|老师|教授|教官|夫人|太太|小姐|同学)$/, '').trim();
    if (exactNoTitle && knownPartners.includes(exactNoTitle)) return exactNoTitle;
  }
  return n;
}

function stripMainNoiseBlocks(raw) {
  return String(raw || '')
    .replace(/<status>[\s\S]*?<\/status>/gi, '')
    .replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '')
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '')
    .replace(/<konatan_planning~?>[\s\S]*?<\/konatan_planning~?>/gi, '')
    .replace(/<tucao>[\s\S]*?<\/tucao>/gi, '')
    .replace(/<darkphone_sync>[\s\S]*?<\/darkphone_sync>/gi, '');
}

export function extractWeChatMessagesFromText(rawText, { isUser = false, fallbackSender = '', fallbackPartner = '', knownPartners = [] } = {}) {
  const cleaned = stripMainNoiseBlocks(rawText);
  if (!cleaned.trim()) return [];
  const results = [];

  let remaining = cleaned.replace(DARKMSG_TAG_RE, (_full, attrRaw, bodyRaw) => {
    const attrs = parseAttrs(attrRaw);
    let body = String(bodyRaw || '').trim();
    if (!body) return ' ';
    const channel = attrs.channel || '私聊';
    const group = attrs.group || '';
    const time = attrs.time || '';
    const tag = attrs.tag || '';
    let rawFrom = String(attrs.from || attrs.sender || '').trim();
    let rawTo = String(attrs.to || attrs.target || attrs.char || attrs.receiver || attrs.recipient || attrs.partner || attrs.with || '').trim();

    if (!rawFrom && !rawTo && body.includes('|')) {
      const segs = body.split('|');
      if (segs.length >= 3) {
        rawFrom = segs[0].trim();
        rawTo = segs[1].trim();
        body = segs.slice(2).join('|').trim();
      }
    }
    if (!body) return ' ';

    const isPlayerFrom = !!(
      isUser
      || attrs.dir === 'out'
      || (rawFrom && PLAYER_NAMES.has(rawFrom.toLowerCase()))
      || (!rawFrom && rawTo)
    );
    let partner = '';
    if (group || channel.includes('群')) {
      partner = cleanWeChatPartner(rawFrom, knownPartners) || String(fallbackSender || '').trim() || '匿名联系人';
    } else if (isPlayerFrom) {
      partner = cleanWeChatPartner(rawTo, knownPartners) || cleanWeChatPartner(attrs.name, knownPartners) || cleanWeChatPartner(rawFrom, knownPartners) || cleanWeChatPartner(fallbackPartner, knownPartners);
    } else {
      partner = cleanWeChatPartner(rawFrom, knownPartners) || cleanWeChatPartner(attrs.name, knownPartners) || cleanWeChatPartner(fallbackSender, knownPartners);
    }
    if (partner) {
      results.push({ isMe: isPlayerFrom, partner, body, channel, group, time, tag });
    }
    return ' ';
  });

  const bracketRes = [
    {
      re: /(?:^|\n)\s*\[(?:暗网|加密)?微信(?:消息|私聊|私信|发送|回复|回信|聊天)?\s*(?:->|→|：|:|·|｜|\|)\s*([^\]\n]{1,24})\]\s*[:：]?\s*(.+)/g,
      dir: isUser ? 'me' : 'auto'
    },
    {
      re: /(?:^|\n)\s*【(?:回复|回信给|回给|发给|致|对)\s*([^】\n]{1,24}?)\s*(?:的)?(?:暗网|加密)?(?:微信|私信|私聊|回信)?】\s*[:：]?\s*(.+)/g,
      dir: 'me'
    },
    {
      re: /(?:^|\n)\s*【(?:来自|收到)\s*([^】\n]{1,24}?)\s*的(?:暗网|加密)?微信(?:消息|私信|私聊)?】\s*[:：]?\s*(.+)/g,
      dir: 'ai'
    },
    {
      re: /(?:^|\n)\s*【(?:暗网|加密)?微信(?:消息|私信|私聊|回复|回信)?[·：:\s｜|_-]+([^】\n]{1,24})】\s*[:：]?\s*(.+)/g,
      dir: isUser ? 'me' : 'auto'
    },
    {
      re: /(?:^|\n)\s*(?:📱\s*)?(?:暗网|加密)?微信(?:消息|私信|私聊|回复|回信)?\s*[（(]\s*([^）)\n]{1,20})\s*[）)]\s*[:：]\s*(.+)/g,
      dir: isUser ? 'me' : 'auto'
    }
  ];

  for (const spec of bracketRes) {
    remaining = remaining.replace(spec.re, (_full, rawWho, rawBody) => {
      const body = String(rawBody || '').replace(/^[「『"“]|[」』"”]$/g, '').trim();
      if (!body || /玩家通过暗网手机进行了私密通信/.test(body)) return ' ';
      let who = String(rawWho || '').trim();
      let isMe = spec.dir === 'me';
      if (spec.dir === 'auto') {
        const arrow = who.match(/^(.+?)\s*(?:->|→)\s*(.+)$/);
        if (arrow) {
          const lhs = arrow[1].trim();
          const rhs = arrow[2].trim();
          if (PLAYER_NAMES.has(lhs.toLowerCase())) { isMe = true; who = rhs; }
          else if (PLAYER_NAMES.has(rhs.toLowerCase())) { isMe = false; who = lhs; }
          else { isMe = isUser; who = isUser ? rhs : lhs; }
        } else if (/^(?:回复|回给|发给|给|向|对)/.test(who)) {
          isMe = true;
        }
      }
      const partner = cleanWeChatPartner(who, knownPartners);
      if (partner) {
        results.push({ isMe, partner, body, channel: '私聊', group: '', time: '', tag: '' });
      }
      return ' ';
    });
  }

  if (isUser) {
    const UPFX = '(?:^|[\\n。！？；;，,])\\s*(?:(?:我|主角)(?:\\s*(?:用|打开|拿起|掏出)?\\s*(?:暗网|加密)?(?:手机|微信))?[，,、\\s]*|(?:用|打开|拿起|掏出)\\s*(?:暗网|加密)?(?:手机|微信)[，,、\\s]*)?';
    const WHO = '([^\\s，,。！？；;：:「」『』"“”()（）]{1,18}?)';
    const MSG_KW = '(?:暗网|加密)?(?:微信|私信|私聊|消息|回信)';
    const userNaturalRes = [
      // 1. Target BEFORE verb (quoted): 给/向/对 XXX 回复/发 微信/回信：「...」
      new RegExp(UPFX + '(?:给|向|对)\\s*' + WHO + '\\s*(?:回(?:复|信)|发(?:送|去|出)?)(?:了|了一条|条|个|了一句|句)?(?:的)?' + MSG_KW + '(?:说|道|问|内容)?\\s*[:：]?\\s*[\\n\\s]*[「『"“]([^」』"”\\n]{1,400})[」』"”]', 'g'),
      // 2. Target BEFORE verb (colon): 给/向/对 XXX 回复/发 微信/回信：...
      new RegExp(UPFX + '(?:给|向|对)\\s*' + WHO + '\\s*(?:回(?:复|信)|发(?:送|去|出)?)(?:了|了一条|条|个|了一句|句)?(?:的)?' + MSG_KW + '(?:说|道|问|内容)?\\s*[:：]\\s*([^\\n]{1,400})', 'g'),
      // 3. Verb+Channel BEFORE target (quoted): 回微信给XXX：「...」 / 发微信给XXX：「...」 / 微信回复XXX：「...」
      new RegExp(UPFX + '(?:(?:回(?:复)?|发(?:送|了一条|条|个)?)' + MSG_KW + '(?:给|向|对)|' + MSG_KW + '\\s*(?:回复|回信|回)(?:给|向|对)?)\\s*' + WHO + '\\s*(?:说|道|问)?\\s*[:：]?\\s*[\\n\\s]*[「『"“]([^」』"”\\n]{1,400})[」』"”]', 'g'),
      // 4. Verb+Channel BEFORE target (colon): 回微信给XXX：... / 发微信给XXX说：...
      new RegExp(UPFX + '(?:(?:回(?:复)?|发(?:送|了一条|条|个)?)' + MSG_KW + '(?:给|向|对)|' + MSG_KW + '\\s*(?:回复|回信|回)(?:给|向|对)?)\\s*' + WHO + '\\s*(?:说|道|问)?\\s*[:：]\\s*([^\\n]{1,400})', 'g'),
      // 5. Reply target followed by explicit 微信/私信/回信 (quoted): 回复XXX的微信：「...」 / 回信给XXX：「...」
      new RegExp(UPFX + '(?:回复|回信给|回给)\\s*' + WHO + '\\s*的(?:暗网|加密)?(?:微信|私信|私聊|消息)\\s*(?:说|道|问)?\\s*[:：]?\\s*[\\n\\s]*[「『"“]([^」』"”\\n]{1,400})[」』"”]', 'g'),
      // 6. Reply target followed by explicit 微信/私信 (colon): 回复XXX的微信：...
      new RegExp(UPFX + '(?:回复|回信给|回给)\\s*' + WHO + '\\s*的(?:暗网|加密)?(?:微信|私信|私聊|消息)\\s*(?:说|道|问)?\\s*[:：]\\s*([^\\n]{1,400})', 'g'),
      // 7. Simple: 给XXX回信：「...」 or 回信给XXX：「...」
      new RegExp(UPFX + '(?:(?:给|向|对)\\s*' + WHO + '\\s*回信|回信给\\s*' + WHO + ')\\s*[:：]?\\s*[\\n\\s]*[「『"“]([^」』"”\\n]{1,400})[」』"”]', 'g')
    ];
    for (const re of userNaturalRes) {
      remaining = remaining.replace(re, (_full, ...groups) => {
        // Handle rule 7 having 2 WHO alternatives before body
        const rawBody = groups[groups.length - 3];
        const rawWho = groups.slice(0, -3).find(Boolean) || '';
        const partner = cleanWeChatPartner(rawWho, knownPartners);
        const body = String(rawBody || '').replace(/^[「『"“]|[」』"”]$/g, '').trim();
        if (partner && body) {
          results.push({ isMe: true, partner, body, channel: '私聊', group: '', time: '', tag: '' });
        }
        return ' ';
      });
    }

    // 3b. Unambiguous single-partner contextual reply (REQUIRES explicit 微信/私信/暗网手机/回信 keyword so face-to-face dialogue never triggers!)
    if (fallbackPartner) {
      const noNameReplyRes = [
        /(?:^|[\n。！？；;，,])\s*(?:我|主角)?(?:用|打开|拿起|掏出)?(?:暗网|加密)?(?:手机|微信)\s*(?:回复|回信|回了一句|回了一条|回)(?:(?:她的|对方的)?(?:暗网|加密)?(?:微信|私信|消息))?\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,400})[」』"”]/g,
        /(?:^|[\n。！？；;，,])\s*(?:我|主角)?(?:用|打开|拿起|掏出)?(?:暗网|加密)?(?:手机|微信)\s*(?:回复|回信|回)(?:消息)?\s*[:：]\s*([^\n]{1,400})/g,
        /(?:^|[\n。！？；;，,])\s*(?:我|主角)?(?:回复|回信|回了一句|回了一条)(?:她的|对方的)?(?:暗网|加密)?(?:微信|私信|回信)\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,400})[」』"”]/g
      ];
      for (const re of noNameReplyRes) {
        remaining = remaining.replace(re, (_full, rawBody) => {
          const body = String(rawBody || '').replace(/^[「『"“]|[」』"”]$/g, '').trim();
          const partner = cleanWeChatPartner(fallbackPartner, knownPartners);
          if (partner && body) {
            results.push({ isMe: true, partner, body, channel: '私聊', group: '', time: '', tag: '' });
          }
          return ' ';
        });
      }
    }
  } else {
    const aiNaturalRes = [
      /(?:^|[\n。！？])\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*(?:发来|回复|回|发来一条|回了一条)(?:了)?(?:暗网|加密)?微信(?:消息|说|道)?\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,360})[」』"”]/g,
      /(?:收到|弹出)\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*的(?:暗网|加密)?微信(?:消息)?\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,360})[」』"”]/g
    ];
    for (const re of aiNaturalRes) {
      remaining = remaining.replace(re, (_full, rawWho, rawBody) => {
        const partner = cleanWeChatPartner(rawWho, knownPartners);
        const body = String(rawBody || '').trim();
        if (partner && body) {
          results.push({ isMe: false, partner, body, channel: '私聊', group: '', time: '', tag: '' });
        }
        return ' ';
      });
    }
  }

  return results;
}

let _lastHarvestSig = '';
export function invalidateWeChatHarvestCache() { _lastHarvestSig = ''; }

export function harvestDarkmsgsFromChat(force = false) {
  const ctx = getSTContext();
  if (!ctx || !Array.isArray(ctx.chat) || !ctx.chat.length) return 0;

  const rawChatId = ctx.chatId || (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '') || (ctx.chatMetadata && ctx.chatMetadata.main_chat) || 'default';
  const chatKey = String(rawChatId).slice(-24);
  const tailM = ctx.chat[ctx.chat.length - 1];
  const prevM = ctx.chat[ctx.chat.length - 2];
  const fastSig = chatKey + '|' + ctx.chat.length + '|' + (tailM?.mes?.length || 0) + '|' + (tailM?.send_date || '') + '|' + (prevM?.mes?.length || 0);
  if (!force && fastSig === _lastHarvestSig) return 0;
  _lastHarvestSig = fastSig;

  const st = loadPhoneState();
  if (!Array.isArray(st.harvestedMsgIds)) st.harvestedMsgIds = [];
  if (!Array.isArray(st.friends)) st.friends = [];
  if (!st.chats || typeof st.chats !== 'object') st.chats = {};
  if (!Array.isArray(st.groups)) st.groups = [];
  if (typeof st.unreadChatCount !== 'number') st.unreadChatCount = 0;
  const seen = new Set(st.harvestedMsgIds);

  const knownSet = new Set();
  for (const f of st.friends) if (f && f.name) knownSet.add(f.name);
  for (const nm of Object.keys(st.characterArchive || {})) if (nm) knownSet.add(nm);
  try {
    const sd = readMvuVars().stat_data;
    for (const nm of Object.keys(sd?.魔导士 || {})) if (nm) knownSet.add(nm);
  } catch {}
  const knownPartners = [...knownSet];

  let added = 0;
  let incomingCount = 0;
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const start = Math.max(0, ctx.chat.length - 30);
  let upgraded = false;
  let recentAiPartners = new Set();

  for (let i = start; i < ctx.chat.length; i++) {
    const m = ctx.chat[i];
    if (!m || !m.mes) continue;
    const isUserMsg = !!m.is_user;
    const unambiguousPartner = (isUserMsg && recentAiPartners.size === 1) ? [...recentAiPartners][0] : '';
    const items = extractWeChatMessagesFromText(String(m.mes), {
      isUser: isUserMsg,
      fallbackSender: m.name || '',
      fallbackPartner: unambiguousPartner,
      knownPartners
    });
    if (!isUserMsg) {
      const aiSet = new Set(items.filter(it => !it.isMe && it.partner && !it.group && !(it.channel && it.channel.includes('群'))).map(it => it.partner));
      if (aiSet.size > 0) recentAiPartners = aiSet;
    } else if (items.length > 0) {
      recentAiPartners = new Set();
    }
    if (!items.length) continue;

    const msgSig = String(m.send_date || String(m.mes).length);
    let matchIdx = 0;
    for (const item of items) {
      const curIdx = matchIdx++;
      const tailFp = `${curIdx}:${item.isMe ? 'me' : item.partner}:${item.body.slice(0, 32)}`;
      const fp = `${chatKey}|${i}|${msgSig}|${tailFp}`;
      const legacyFp = `${i}:${tailFp}`;
      if (seen.has(fp)) continue;
      if (seen.has(legacyFp)) {
        seen.delete(legacyFp);
        seen.add(fp);
        upgraded = true;
        continue;
      }
      seen.add(fp);

      if ((item.channel && item.channel.includes('群')) || item.group) {
        const gName = item.group || '圣樱院加密暗群';
        let grp = st.groups.find(g => g.name === gName);
        if (!grp) {
          grp = { id: 'grp_main_' + Date.now() + '_' + added, name: gName, members: [item.partner], stealth: false, msgs: [] };
          st.groups.push(grp);
        }
        if (!item.isMe && !grp.members.includes(item.partner)) grp.members.push(item.partner);
        grp.msgs.push({
          role: item.isMe ? 'user' : 'ai',
          sender: item.isMe ? '我' : item.partner,
          text: item.body,
          action: [item.time, item.tag, '来自正文同步'].filter(Boolean).join(' · ')
        });
        if (!item.isMe) incomingCount++;
      } else {
        const partner = item.partner;
        if (!knownSet.has(partner)) { knownSet.add(partner); knownPartners.push(partner); }
        const existIdx = st.friends.findIndex(f => f && f.name === partner);
        if (existIdx < 0) {
          const arc = (st.characterArchive && st.characterArchive[partner]) || {};
          st.friends.unshift({
            name: partner,
            remark: '',
            source: arc.source || '正文消息',
            avatarId: arc.avatarId || '',
            role: arc.role || '',
            rank: arc.rank || '',
            pinned: false,
            addedAt: Date.now()
          });
        } else if (existIdx > 0 && !st.friends[existIdx].pinned) {
          const [moved] = st.friends.splice(existIdx, 1);
          st.friends.unshift(moved);
        }
        if (!Array.isArray(st.chats[partner])) st.chats[partner] = [];
        st.chats[partner].push({
          from: item.isMe ? 'me' : partner,
          sender: item.isMe ? '我' : partner,
          role: item.isMe ? 'user' : 'ai',
          text: item.body,
          action: item.isMe ? '' : [item.time, item.tag].filter(Boolean).join(' · '),
          time: item.time || nowStr,
          via: 'main-chat',
          imgPrompt: (!item.isMe && item.tag && /自拍|照|图/.test(item.tag))
            ? `1girl, solo, anime selfie, ${partner}, ${item.tag}, glossy stockings, dim bedroom`
            : '',
          imgUrl: ''
        });
        if (!item.isMe) incomingCount++;
      }
      added++;
    }
  }

  if (added > 0 || upgraded) {
    st.harvestedMsgIds = [...seen].slice(-600);
    if (incomingCount > 0) st.unreadChatCount = (st.unreadChatCount || 0) + incomingCount;
    savePhoneState(st);
  }
  return added;
}
