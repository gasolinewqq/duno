// Bidirectional MVU stat_data bridge (reads & writes current message variables and refreshes StatusBar)

function safeClone(obj) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(obj);
  } catch {}
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch {
    return obj && typeof obj === 'object' ? { ...obj } : obj;
  }
}

export function getSTContext() {
  try {
    if (window.SillyTavern && typeof window.SillyTavern.getContext === 'function') {
      return window.SillyTavern.getContext();
    }
  } catch {}
  return null;
}

export function getTH() {
  return window.TavernHelper || null;
}

export function getLastMessageIndex() {
  const ctx = getSTContext();
  if (ctx && Array.isArray(ctx.chat) && ctx.chat.length > 0) return ctx.chat.length - 1;
  return -1;
}

export function resolveTargetMvuMessageIndex(ctxInput = null) {
  const ctx = ctxInput || getSTContext();
  if (!ctx || !Array.isArray(ctx.chat) || ctx.chat.length === 0) return -1;
  for (let i = ctx.chat.length - 1; i >= 0; i--) {
    const m = ctx.chat[i];
    const sid = m && (m.swipe_id || 0);
    const v = m && Array.isArray(m.variables) ? m.variables[sid] : null;
    if (v && v.stat_data && typeof v.stat_data === 'object') return i;
  }
  for (let i = ctx.chat.length - 1; i >= 0; i--) {
    if (ctx.chat[i] && !ctx.chat[i].is_user) return i;
  }
  return ctx.chat.length - 1;
}

let _mvuCache = null;
let _mvuCacheAt = 0;

export function invalidateMvuCache() {
  _mvuCache = null;
  _mvuCacheAt = 0;
}

export function readMvuVars(forceFresh = false) {
  if (!forceFresh && _mvuCache && (Date.now() - _mvuCacheAt) < 1200) {
    return _mvuCache;
  }
  const th = getTH();
  const ctx = getSTContext();
  const targetIdx = resolveTargetMvuMessageIndex(ctx);
  let vars = null;
  try {
    if (th && typeof th.getVariables === 'function') {
      if (targetIdx >= 0) {
        vars = th.getVariables({ type: 'message', message_id: targetIdx });
      }
      if (!vars || !vars.stat_data) {
        vars = th.getVariables({ type: 'message', message_id: 'latest' });
      }
      if (!vars || !vars.stat_data) {
        const chatV = th.getVariables({ type: 'chat' });
        if (chatV && chatV.stat_data) vars = chatV;
      }
    }
  } catch {}
  if (!vars || !vars.stat_data) {
    if (ctx && Array.isArray(ctx.chat)) {
      for (let i = ctx.chat.length - 1; i >= 0; i--) {
        const m = ctx.chat[i];
        const v = m && m.variables && m.variables[m.swipe_id || 0];
        if (v && v.stat_data) { vars = safeClone(v); break; }
      }
    }
  }
  if (!vars || typeof vars !== 'object') vars = {};
  if (!vars.stat_data || typeof vars.stat_data !== 'object') vars.stat_data = {};
  ensureDarknetShape(vars.stat_data);
  _mvuCache = vars;
  _mvuCacheAt = Date.now();
  return vars;
}

export function ensureDarknetShape(sd) {
  if (!sd.主角 || typeof sd.主角 !== 'object') sd.主角 = {};
  if (typeof sd.主角.暗网点数 !== 'number') sd.主角.暗网点数 = Number(sd.主角.暗网点数) || 0;
  if (typeof sd.主角.暗网声望 !== 'number') sd.主角.暗网声望 = Number(sd.主角.暗网声望) || 0;
  if (typeof sd.主角.魔导信用点 !== 'number') sd.主角.魔导信用点 = Number(sd.主角.魔导信用点) || 0;
  if (typeof sd.主角.体力 !== 'number') sd.主角.体力 = Number(sd.主角.体力) || 100;
  if (typeof sd.主角.意志 !== 'number') sd.主角.意志 = Number(sd.主角.意志) || 100;
  if (typeof sd.主角.暴露危机 !== 'number') sd.主角.暴露危机 = Number(sd.主角.暴露危机) || 0;
  if (!sd.主角.物品栏 || typeof sd.主角.物品栏 !== 'object') sd.主角.物品栏 = {};
  if (!sd.主角.本周暗网记录 || typeof sd.主角.本周暗网记录 !== 'object') sd.主角.本周暗网记录 = { 精液样本已售: 0, 泌乳已售: 0, 原味私物已售: 0, 外溢床照已售: 0 };
  if (typeof sd.主角.本周暗网记录.精液样本已售 !== 'number') sd.主角.本周暗网记录.精液样本已售 = Number(sd.主角.本周暗网记录.精液样本已售) || 0;
  if (typeof sd.主角.本周暗网记录.泌乳已售 !== 'number') sd.主角.本周暗网记录.泌乳已售 = Number(sd.主角.本周暗网记录.泌乳已售) || 0;
  if (typeof sd.主角.本周暗网记录.原味私物已售 !== 'number') sd.主角.本周暗网记录.原味私物已售 = Number(sd.主角.本周暗网记录.原味私物已售) || 0;
  if (typeof sd.主角.本周暗网记录.外溢床照已售 !== 'number') sd.主角.本周暗网记录.外溢床照已售 = Number(sd.主角.本周暗网记录.外溢床照已售) || 0;
  if (!sd.主角.引荐凭证 || typeof sd.主角.引荐凭证 !== 'object') sd.主角.引荐凭证 = { 档位: '无', 目标姓名: '无', 接触路径: '无', 剩余日: 0 };
  if (!sd.暗网委托 || typeof sd.暗网委托 !== 'object') sd.暗网委托 = {};
  if (!sd.暗网情报库 || typeof sd.暗网情报库 !== 'object') sd.暗网情报库 = {};
  if (!sd.暗网终端同步 || typeof sd.暗网终端同步 !== 'object') sd.暗网终端同步 = { 密聊摘要: [] };
  if (!sd.魔导士 || typeof sd.魔导士 !== 'object') sd.魔导士 = {};
  return sd;
}

export async function writeMvuVars(mutatorFn) {
  const vars = readMvuVars(true);
  const prevSnap = safeClone(vars);
  mutatorFn(vars.stat_data, vars);
  ensureDarknetShape(vars.stat_data);
  _mvuCache = vars;
  _mvuCacheAt = Date.now();

  // Sync token display automatically with prestige
  const rep = Number(vars.stat_data.主角.暗网声望) || 0;
  const tok = String(vars.stat_data.主角.持有信物 || '未持有密钥');
  if (tok !== '未持有密钥' || rep > 0 || Number(vars.stat_data.主角.暗网点数) > 0) {
    vars.stat_data.主角.持有信物 = rep >= 81 ? '绯红密钥' : rep >= 51 ? '黑金密钥' : rep >= 21 ? '白银密钥' : '青铜密钥';
  }

  const th = getTH();
  const ctx = getSTContext();
  const targetIdx = resolveTargetMvuMessageIndex(ctx);
  let wrote = false;

  // 1. Write to TavernHelper message scope (explicit numeric index first, fallback to 'latest')
  try {
    if (th && typeof th.replaceVariables === 'function') {
      if (targetIdx >= 0) {
        await th.replaceVariables(vars, { type: 'message', message_id: targetIdx });
        wrote = true;
      } else {
        await th.replaceVariables(vars, { type: 'message', message_id: 'latest' });
        wrote = true;
      }
    }
  } catch (e) { console.warn('[DarkPhone] TH.replaceVariables(message) error:', e); }

  // 2. Also keep chat-level stat_data in sync if chat scope already holds stat_data
  try {
    if (th && typeof th.getVariables === 'function' && typeof th.replaceVariables === 'function') {
      const chatV = th.getVariables({ type: 'chat' });
      if (chatV && chatV.stat_data) {
        await th.replaceVariables(vars, { type: 'chat' });
      }
    }
  } catch {}

  // 3. Always mirror into ST ctx.chat[targetIdx].variables and persist chat cleanly
  if (ctx && Array.isArray(ctx.chat) && ctx.chat.length > 0) {
    const idx = targetIdx >= 0 ? targetIdx : (ctx.chat.length - 1);
    const msg = ctx.chat[idx];
    if (msg) {
      const sid = msg.swipe_id || 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sid] = safeClone(vars);
      wrote = true;
      if (typeof ctx.saveChat === 'function') {
        try { await ctx.saveChat(); } catch {}
      }
    }
  }

  // 4. Emit MVU refresh events (both mag_variable_update_ended & mag_variable_updated) + push payload to statusbar iframes
  try {
    const payloadMsg = { type: 'SAKURAIN_HUD_REFRESH', stat_data: safeClone(vars.stat_data), ts: Date.now() };
    ['mag_variable_update_ended', 'mag_variable_updated'].forEach((evName) => {
      try { if (window.eventEmit) window.eventEmit(evName, vars, prevSnap); } catch {}
      try { if (th && typeof th.eventEmit === 'function') th.eventEmit(evName, vars, prevSnap); } catch {}
      try { if (ctx && ctx.eventSource && typeof ctx.eventSource.emit === 'function') ctx.eventSource.emit(evName, vars, prevSnap); } catch {}
    });
    if (typeof document !== 'undefined') {
      const postToFrames = (doc) => {
        if (!doc) return;
        doc.querySelectorAll('iframe').forEach((ifr) => {
          try { ifr.contentWindow?.postMessage(payloadMsg, '*'); } catch {}
          try { if (ifr.contentDocument) postToFrames(ifr.contentDocument); } catch {}
        });
      };
      postToFrames(document);
    }
    window.dispatchEvent(new CustomEvent('sakurain-darkphone-mvu-changed', { detail: vars.stat_data }));
  } catch {}

  return vars.stat_data;
}

export async function removeMvuCharacter(name) {
  const key = String(name || '').trim();
  if (!key) throw new Error('未指定要删除的角色姓名');
  let existed = false;
  await writeMvuVars((d) => {
    if (d.魔导士 && typeof d.魔导士 === 'object' && key in d.魔导士) {
      delete d.魔导士[key];
      existed = true;
    }
    if (d.学园 && Array.isArray(d.学园.在场魔导士)) {
      d.学园.在场魔导士 = d.学园.在场魔导士.filter((x) => String(x || '').trim() !== key);
    }
  });
  invalidateMvuCache();
  return existed;
}

export function getRates(rep) {
  const r = Number(rep) || 0;
  return {
    rateOut: r >= 81 ? 30 : r >= 51 ? 25 : r >= 21 ? 20 : 15,
    rateIn: r >= 51 ? 20 : 25,
    maxRankLv: r >= 81 ? 5 : r >= 51 ? 3 : r >= 21 ? 2 : 1,
    tokenName: r >= 81 ? '绯红密钥' : r >= 51 ? '黑金密钥' : r >= 21 ? '白银密钥' : '青铜密钥'
  };
}

export function getTierSlots(sd) {
  const counts = { C: 0, B: 0, A: 0, S: 0 };
  for (const [k, t] of Object.entries(sd.暗网委托 || {})) {
    const st = String((t && t.状态) || '');
    if (st === '进行中' || st === '可接取') {
      const m = String((t && (t.等级 || t.类型)) || k).match(/[CBAS]/);
      const lv = m ? m[0] : 'C';
      if (counts[lv] !== undefined) counts[lv]++;
    }
  }
  return counts;
}

export function findMatchingBagItem(bag, regex) {
  if (!bag || typeof bag !== 'object') return null;
  for (const [k, v] of Object.entries(bag)) {
    if (!regex.test(k)) continue;
    const qty = typeof v === 'number' ? v : (v && typeof v === 'object' ? Number(v.数量 || v.count || 0) : 0);
    if (qty > 0) return { key: k, qty };
  }
  return null;
}

export function consumeBagItem(bag, key) {
  if (!bag || !(key in bag)) return false;
  const cur = bag[key];
  if (typeof cur === 'number') {
    if (cur <= 0) return false;
    if (cur === 1) delete bag[key]; else bag[key] = cur - 1;
    return true;
  }
  if (cur && typeof cur === 'object') {
    const q = Number(cur.数量 || cur.count || 0);
    if (q <= 0) return false;
    if (q === 1) delete bag[key]; else { if ('数量' in cur) cur.数量 = q - 1; else cur.count = q - 1; }
    return true;
  }
  return false;
}

import { loadPhoneState } from './storage.js';

export function buildMainPromptSyncPreview(sd) {
  const lines = [];
  const st = loadPhoneState();
  const pending = Array.isArray(st.pendingMainEvents) ? st.pendingMainEvents.filter(Boolean) : [];
  if (pending.length) {
    lines.push(`【里·樱华暗网手机刚发生的事件（共${pending.length}条 · 请在下一轮正文自然承接兑现）】`);
    for (const ev of pending.slice(-6)) {
      lines.push(`- [${ev.title || '暗网事件'}] ${ev.summary || ''}`);
    }
  }
  const activeTasks = Object.entries(sd.暗网委托 || {}).filter(([, t]) => t && t.状态 === '进行中');
  if (activeTasks.length) {
    lines.push(`【暗网进行中委托（共${activeTasks.length}单 · 正文AI必须完整遵循目标设定与验货细则）】`);
    for (const [title, t] of activeTasks) {
      const p = t.目标档案 || (sd.暗网情报库 && sd.暗网情报库[t.目标]) || {};
      lines.push(`- [${t.等级 || 'C'}级·${t.魔导阶级 || ''}·难度${t.完成难度 || '★★'}·${t.来源 || 'EJS抽取'}]《${title}》目标:${t.目标}｜报酬:${t.报酬}｜期限:${t.期限 || '7天'}`);
      lines.push(`  验货要求：${t.要求 || ''}`);
      if (Array.isArray(t.相关人员) && t.相关人员.length) lines.push(`  相关人员：${t.相关人员.join('、')}`);
      if (p.性格 || p.五官肌发 || p.日常穿搭 || p.五维预备名器) {
        lines.push(`  目标完整档案：${p.年龄 || ''}｜${p.身材体型 || ''}｜意志:${p.意志等级 || '普通'}｜职业:[${p.职业类别 || ''}]${p.具体职业 || ''}`);
        if (p.性格) lines.push(`  性格：${p.性格}`);
        if (p.五官肌发) lines.push(`  五官肌发：${p.五官肌发}`);
        if (p.日常穿搭) lines.push(`  日常穿搭：${p.日常穿搭}`);
        if (p.五维预备名器) lines.push(`  五维预备名器：${p.五维预备名器}`);
        if (p.偶遇地点) lines.push(`  偶遇地：${p.偶遇地点}（${p.常去原因 || ''}）`);
        if (p.隐秘弱点与背景) lines.push(`  背景弱点：${p.隐秘弱点与背景}`);
      }
    }
  }

  const trackedIntels = Object.entries(sd.暗网情报库 || {}).filter(([nm, info]) => {
    if (!info) return false;
    if (info.同步正文 === false) return false;
    if (sd.魔导士 && sd.魔导士[nm]) return false; // already registered in main roster
    return true;
  });
  if (trackedIntels.length) {
    lines.push(`\n【暗网情报库·已开启正文同步目标（共${trackedIntels.length}人 · 玩家抵达对应偶遇点时请严格按以下设定出场）】`);
    for (const [nm, d] of trackedIntels) {
      lines.push(`- ${nm}（${d.年龄 || ''}｜${d.魔导阶级 || ''}｜${d.身材体型 || ''}｜意志:${d.意志等级 || '普通'}）`);
      lines.push(`  职业:[${d.职业类别 || '正式全职'}] ${d.具体职业 || ''} ｜ 配偶家庭:${d.配偶与家庭 || ''}`);
      if (d.性格) lines.push(`  性格：${d.性格}`);
      if (d.五官肌发) lines.push(`  五官肌发：${d.五官肌发}`);
      if (d.日常穿搭) lines.push(`  日常穿搭：${d.日常穿搭}`);
      if (d.五维预备名器) lines.push(`  五维预备名器：${d.五维预备名器}`);
      if (d.偶遇地点) lines.push(`  可达偶遇点：${d.偶遇地点}（${d.常去原因 || ''}）`);
      if (d.隐秘弱点与背景) lines.push(`  隐秘弱点：${d.隐秘弱点与背景}`);
    }
  }

  const notes = (sd.暗网终端同步 && Array.isArray(sd.暗网终端同步.密聊摘要)) ? sd.暗网终端同步.密聊摘要.filter(Boolean) : [];
  if (notes.length) {
    lines.push(`\n【里·樱华暗网手机近期密聊/遥控记录（正文可自然衔接）】`);
    for (const n of notes.slice(-5)) lines.push(`- ${n}`);
  }
  return lines.join('\n');
}
