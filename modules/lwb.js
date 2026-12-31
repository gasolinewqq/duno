// Zero-intrusion read-only bridge to LittleWhiteBox (小白X) story summary + automatic <darkmsg> inbox harvester

import { getSTContext } from './mvu.js';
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

export function readLittleWhiteBoxMemory() {
  const ctx = getSTContext();
  const meta = (ctx && (ctx.chatMetadata || ctx.chat_metadata)) || (typeof window !== 'undefined' && window.chat_metadata) || null;
  const raw = locateLwbSummaryObj(meta, ctx);
  if (!raw) {
    return { connected: false, characters: [], events: [], facts: [], arcs: [] };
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

  return { connected: true, characters: chars, events, facts, arcs };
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

/* --- Automatic <darkmsg> & Main-Chat WeChat Harvester --- */
const DARKMSG_TAG_RE = /<(?:darkmsg|wechat|wx)\b([^>]*)>([\s\S]*?)<\/(?:darkmsg|wechat|wx)>/gi;
const PLAYER_NAMES = new Set(['我', '主角', 'user', '{{user}}', '玩家', 'me', 'self', '你']);

function parseAttrs(attrStr) {
  const out = {};
  for (const m of String(attrStr || '').matchAll(/([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? '').trim();
  }
  return out;
}

function cleanWeChatPartner(raw) {
  let n = String(raw || '')
    .replace(/^[\s@【\[「『"“'（）()]+|[\s】\]」』"”'（）()]+$/g, '')
    .replace(/^(?:给|向|对|发给|来自|收到)\s*/, '')
    .replace(/\s*(?:的(?:暗网|加密)?微信|微信|发来|回复)$/, '')
    .trim();
  if (!n || n.length > 24 || /[\n\r<>，,。！？!?]/.test(n)) return '';
  if (PLAYER_NAMES.has(n.toLowerCase())) return '';
  return n;
}

function stripMainNoiseBlocks(raw) {
  return String(raw || '')
    .replace(/<status>[\s\S]*?<\/status>/gi, '')
    .replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '')
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '')
    .replace(/<darkphone_sync>[\s\S]*?<\/darkphone_sync>/gi, '');
}

export function extractWeChatMessagesFromText(rawText, { isUser = false, fallbackSender = '' } = {}) {
  const cleaned = stripMainNoiseBlocks(rawText);
  if (!cleaned.trim()) return [];
  const results = [];

  // 1. Explicit XML-style tags: <darkmsg>, <wechat>, <wx>
  let remaining = cleaned.replace(DARKMSG_TAG_RE, (_full, attrRaw, bodyRaw) => {
    const attrs = parseAttrs(attrRaw);
    const body = String(bodyRaw || '').trim();
    if (!body) return ' ';
    const channel = attrs.channel || '私聊';
    const group = attrs.group || '';
    const time = attrs.time || '';
    const tag = attrs.tag || '';
    const rawFrom = String(attrs.from || attrs.sender || '').trim();
    const rawTo = String(attrs.to || attrs.target || attrs.char || attrs.receiver || '').trim();
    const isPlayerFrom = !!(
      isUser
      || attrs.dir === 'out'
      || (rawFrom && PLAYER_NAMES.has(rawFrom.toLowerCase()))
      || (!rawFrom && rawTo)
    );
    let partner = '';
    if (group || channel.includes('群')) {
      partner = cleanWeChatPartner(rawFrom) || String(fallbackSender || '').trim() || '匿名联系人';
    } else if (isPlayerFrom) {
      partner = cleanWeChatPartner(rawTo) || cleanWeChatPartner(attrs.name) || cleanWeChatPartner(rawFrom);
    } else {
      partner = cleanWeChatPartner(rawFrom) || cleanWeChatPartner(attrs.name) || cleanWeChatPartner(fallbackSender);
    }
    if (partner) {
      results.push({ isMe: isPlayerFrom, partner, body, channel, group, time, tag });
    }
    return ' ';
  });

  // 2. Bracketed / explicit WeChat headers (both user & AI turns)
  const bracketRes = [
    {
      re: /(?:^|\n)\s*\[(?:暗网|加密)?微信(?:消息|私聊|私信|发送|聊天)?\s*(?:->|→|：|:|·|｜|\|)\s*([^\]\n]{1,24})\]\s*[:：]?\s*(.+)/g,
      dir: isUser ? 'me' : 'auto'
    },
    {
      re: /(?:^|\n)\s*【(?:发给|致|对)?\s*([^】\n]{1,24}?)\s*(?:的)?(?:暗网|加密)?微信(?:消息|私信|私聊)?】\s*[:：]?\s*(.+)/g,
      dir: 'me'
    },
    {
      re: /(?:^|\n)\s*【(?:来自|收到)?\s*([^】\n]{1,24}?)\s*的(?:暗网|加密)?微信(?:消息|私信|私聊)?】\s*[:：]?\s*(.+)/g,
      dir: 'ai'
    },
    {
      re: /(?:^|\n)\s*【(?:暗网|加密)?微信(?:消息|私信|私聊|回复)?[·：:\s｜|_-]+([^】\n]{1,24})】\s*[:：]?\s*(.+)/g,
      dir: isUser ? 'me' : 'ai'
    },
    {
      re: /(?:^|\n)\s*(?:📱\s*)?(?:暗网|加密)?微信(?:消息|私信|私聊)?\s*[（(]\s*([^）)\n]{1,20})\s*[）)]\s*[:：]\s*(.+)/g,
      dir: isUser ? 'me' : 'ai'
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
          else { isMe = false; who = lhs; }
        }
      }
      const partner = cleanWeChatPartner(who);
      if (partner) {
        results.push({ isMe, partner, body, channel: '私聊', group: '', time: '', tag: '' });
      }
      return ' ';
    });
  }

  // 3. Natural-language WeChat sending syntax in user messages (supports inline & next-line quotes)
  if (isUser) {
    const userNaturalRes = [
      /(?:^|[\n。！？])\s*(?:我|主角)?(?:打开(?:暗网)?(?:手机|微信)[，,、\s]*)?(?:给|向|对)\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*发(?:送|了|条|一条|个)?(?:暗网|加密)?(?:微信|私信)(?:消息|说|道|问)?\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,360})[」』"”]/g,
      /(?:^|[\n。！？])\s*(?:我|主角)?(?:打开(?:暗网)?(?:手机|微信)[，,、\s]*)?(?:给|向|对)\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*发(?:送|了|条|一条|个)?(?:暗网|加密)?(?:微信|私信)(?:消息|说|道|问)?\s*[:：]\s*([^\n]{1,360})/g,
      /(?:^|[\n。！？])\s*(?:我|主角)?发(?:暗网|加密)?微信给\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*(?:说|道|问)?\s*[:：]?\s*[\n\s]*[「『"“]?([^\n」』"”]{1,360})[」』"”]?/g
    ];
    for (const re of userNaturalRes) {
      remaining = remaining.replace(re, (_full, rawWho, rawBody) => {
        const partner = cleanWeChatPartner(rawWho);
        const body = String(rawBody || '').replace(/^[「『"“]|[」』"”]$/g, '').trim();
        if (partner && body) {
          results.push({ isMe: true, partner, body, channel: '私聊', group: '', time: '', tag: '' });
        }
        return ' ';
      });
    }
  } else {
    // 4. Natural-language AI WeChat replies (strictly requires quoted message body to avoid narrative false positives)
    const aiNaturalRes = [
      /(?:^|[\n。！？])\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*(?:发来|回复|回|发来一条|回了一条)(?:了)?(?:暗网|加密)?微信(?:消息|说|道)?\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,360})[」』"”]/g,
      /(?:收到|弹出)\s*([^\s，,：:「」『』"“”()（）]{1,18})\s*的(?:暗网|加密)?微信(?:消息)?\s*[:：]?\s*[\n\s]*[「『"“]([^」』"”\n]{1,360})[」』"”]/g
    ];
    for (const re of aiNaturalRes) {
      remaining = remaining.replace(re, (_full, rawWho, rawBody) => {
        const partner = cleanWeChatPartner(rawWho);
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

export function harvestDarkmsgsFromChat() {
  const ctx = getSTContext();
  if (!ctx || !Array.isArray(ctx.chat) || !ctx.chat.length) return 0;

  const st = loadPhoneState();
  if (!Array.isArray(st.harvestedMsgIds)) st.harvestedMsgIds = [];
  if (!Array.isArray(st.friends)) st.friends = [];
  if (!st.chats || typeof st.chats !== 'object') st.chats = {};
  if (!Array.isArray(st.groups)) st.groups = [];
  if (typeof st.unreadChatCount !== 'number') st.unreadChatCount = 0;
  const seen = new Set(st.harvestedMsgIds);

  let added = 0;
  let incomingCount = 0;
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const rawChatId = ctx.chatId || (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '') || (ctx.chatMetadata && ctx.chatMetadata.main_chat) || 'default';
  const chatKey = String(rawChatId).slice(-24);
  const start = Math.max(0, ctx.chat.length - 30);
  let upgraded = false;

  for (let i = start; i < ctx.chat.length; i++) {
    const m = ctx.chat[i];
    if (!m || !m.mes) continue;
    const isUserMsg = !!m.is_user;
    const items = extractWeChatMessagesFromText(String(m.mes), {
      isUser: isUserMsg,
      fallbackSender: m.name || ''
    });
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
