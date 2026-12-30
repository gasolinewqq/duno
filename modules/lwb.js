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

/* --- Automatic <darkmsg> Harvester from Main Chat Messages --- */
const DARKMSG_RE = /<darkmsg([^>]*)>([\s\S]*?)<\/darkmsg>/gi;

function parseAttrs(attrStr) {
  const out = {};
  for (const m of String(attrStr || '').matchAll(/([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g)) {
    out[m[1].toLowerCase()] = m[2].trim();
  }
  return out;
}

export function harvestDarkmsgsFromChat() {
  const ctx = getSTContext();
  if (!ctx || !Array.isArray(ctx.chat) || !ctx.chat.length) return 0;

  const st = loadPhoneState();
  if (!Array.isArray(st.harvestedMsgIds)) st.harvestedMsgIds = [];
  if (typeof st.unreadChatCount !== 'number') st.unreadChatCount = 0;
  const seen = new Set(st.harvestedMsgIds);

  let added = 0;
  const start = Math.max(0, ctx.chat.length - 12);
  for (let i = start; i < ctx.chat.length; i++) {
    const m = ctx.chat[i];
    if (!m || m.is_user || !m.mes) continue;
    const text = String(m.mes);
    if (!text.includes('<darkmsg')) continue;

    let matchIdx = 0;
    for (const match of text.matchAll(DARKMSG_RE)) {
      const attrs = parseAttrs(match[1]);
      const body = String(match[2] || '').trim();
      if (!body) continue;
      const channel = attrs.channel || '私聊';
      const from = attrs.from || m.name || '匿名联系人';
      const group = attrs.group || '';
      const time = attrs.time || '';
      const tag = attrs.tag || '';
      const fp = `${i}:${matchIdx++}:${from}:${body.slice(0, 32)}`;
      if (seen.has(fp)) continue;
      seen.add(fp);

      if (channel.includes('群') || group) {
        const gName = group || '圣樱院加密暗群';
        let grp = st.groups.find(g => g.name === gName);
        if (!grp) {
          grp = { id: 'grp_main_' + Date.now() + '_' + added, name: gName, members: [from], stealth: false, msgs: [] };
          st.groups.push(grp);
        }
        if (!grp.members.includes(from)) grp.members.push(from);
        grp.msgs.push({ role: 'ai', sender: from, text: body, action: [time, tag, '来自正文同步'].filter(Boolean).join(' · ') });
      } else {
        if (!st.chats[from]) st.chats[from] = [];
        st.chats[from].push({
          role: 'ai',
          sender: from,
          text: body,
          action: [time, tag, '来自正文消息'].filter(Boolean).join(' · '),
          imgPrompt: tag && /自拍|照|图/.test(tag) ? `1girl, solo, anime selfie, ${from}, ${tag}, glossy stockings, dim bedroom` : '',
          imgUrl: ''
        });
      }
      added++;
    }
  }

  if (added > 0) {
    st.harvestedMsgIds = [...seen].slice(-200);
    st.unreadChatCount = (st.unreadChatCount || 0) + added;
    savePhoneState(st);
  }
  return added;
}
