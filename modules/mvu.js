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
let _mvuRev = 1;

export function getMvuRev() { return _mvuRev; }

export function invalidateMvuCache() {
  _mvuCache = null;
  _mvuCacheAt = 0;
  _mvuRev++;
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
  _mvuRev++;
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

const SILK_DAMAGE_WORD_MAP = [
  [/完好|全新|无损/, 0],
  [/微勾|勾丝|抽丝/, 1],
  [/轻破|小洞|破洞/, 2],
  [/撕裂|撕开|大裂/, 3],
  [/半脱|大破|碎裂|报废|扯烂/, 4]
];

export function coerceSilkDamageInt(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.min(4, Math.round(val)));
  const s = String(val ?? '').trim();
  if (!s) return 0;
  if (/^\d+$/.test(s)) return Math.max(0, Math.min(4, parseInt(s, 10)));
  for (const [re, n] of SILK_DAMAGE_WORD_MAP) {
    if (re.test(s)) return n;
  }
  const m = s.match(/([0-4])/);
  return m ? parseInt(m[1], 10) : 0;
}

export function addBagItem(bag, name, qty = 1, desc = '') {
  if (!bag || typeof bag !== 'object' || !name) return;
  const addN = Math.max(1, Math.round(Number(qty) || 1));
  const prev = bag[name];
  if (prev && typeof prev === 'object' && !Array.isArray(prev)) {
    const oldQ = Math.max(0, Math.round(Number(prev.数量 ?? prev.count ?? 0) || 0));
    bag[name] = {
      数量: oldQ + addN,
      描述: String(prev.描述 || desc || '').trim()
    };
  } else if (typeof prev === 'number' && Number.isFinite(prev)) {
    bag[name] = {
      数量: Math.max(0, Math.round(prev)) + addN,
      描述: String(desc || '').trim()
    };
  } else {
    bag[name] = {
      数量: addN,
      描述: String(desc || '').trim()
    };
  }
}

export function sanitizeStatDataForMvuZod(sd) {
  const fixed = [];
  if (!sd || typeof sd !== 'object') return fixed;

  // 1. 主角.物品栏 must be Record<string, { 数量: number, 描述: string }>
  if (sd.主角 && typeof sd.主角 === 'object') {
    const p = sd.主角;
    if (!p.物品栏 || typeof p.物品栏 !== 'object' || Array.isArray(p.物品栏)) {
      p.物品栏 = {};
      fixed.push('主角.物品栏(重置对象)');
    } else {
      for (const [k, v] of Object.entries(p.物品栏)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const q = Number(v.数量 ?? v.count);
          const safeQ = Number.isFinite(q) ? Math.max(0, Math.round(q)) : 1;
          if (safeQ <= 0) {
            delete p.物品栏[k];
            fixed.push(`主角.物品栏.${k}(移除0库存)`);
          } else {
            if (typeof v.数量 !== 'number' || !Number.isInteger(v.数量) || typeof v.描述 !== 'string') {
              p.物品栏[k] = { 数量: safeQ, 描述: String(v.描述 ?? '') };
              fixed.push('主角.物品栏.' + k + '(规范字段)');
            }
          }
        } else {
          const numQ = Math.round(Number(v) || 1);
          if (numQ <= 0) {
            delete p.物品栏[k];
            fixed.push(`主角.物品栏.${k}(移除无效项)`);
          } else {
            p.物品栏[k] = { 数量: numQ, 描述: typeof v === 'string' && !/^\d+$/.test(v.trim()) ? v.trim() : '暗网黑市/剧情物品' };
            fixed.push(`主角.物品栏.${k}(数字→对象)`);
          }
        }
      }
    }
  }

  // 2. 魔导士[*]: enforce Zod types (末次换装日 string, 丝袜破损阶段 0..4 int, 年龄 int, 关系网 Record<string,string>, etc.)
  if (sd.魔导士 && typeof sd.魔导士 === 'object') {
    for (const [name, m] of Object.entries(sd.魔导士)) {
      if (!m || typeof m !== 'object') continue;
      if (m.年龄 !== undefined && (typeof m.年龄 !== 'number' || !Number.isInteger(m.年龄))) {
        const parsedAge = parseInt(String(m.年龄), 10);
        m.年龄 = Number.isFinite(parsedAge) ? Math.max(18, Math.min(45, parsedAge)) : 20;
        fixed.push('魔导士.' + name + '.年龄');
      }
      if (m.外观 && typeof m.外观 === 'object') {
        const ap = m.外观;
        if (ap.末次换装日 !== undefined && typeof ap.末次换装日 !== 'string') {
          ap.末次换装日 = ap.末次换装日 ? String(ap.末次换装日) : '无';
          fixed.push('魔导士.' + name + '.外观.末次换装日(数字→字符串)');
        }
        if (ap.丝袜破损阶段 !== undefined && (typeof ap.丝袜破损阶段 !== 'number' || !Number.isInteger(ap.丝袜破损阶段) || ap.丝袜破损阶段 < 0 || ap.丝袜破损阶段 > 4)) {
          ap.丝袜破损阶段 = coerceSilkDamageInt(ap.丝袜破损阶段);
          fixed.push('魔导士.' + name + '.外观.丝袜破损阶段(→整数' + ap.丝袜破损阶段 + ')');
        }
        if (ap.高跟跟高cm !== undefined && (typeof ap.高跟跟高cm !== 'number' || !Number.isFinite(ap.高跟跟高cm))) {
          const numH = Number(ap.高跟跟高cm);
          const hm = String(ap.高跟跟高cm).match(/\d+/);
          ap.高跟跟高cm = Number.isFinite(numH) ? Math.round(numH) : (hm ? parseInt(hm[0], 10) : 0);
          fixed.push('魔导士.' + name + '.外观.高跟跟高cm');
        }
        if (ap.衣柜 !== undefined && !Array.isArray(ap.衣柜)) {
          ap.衣柜 = [];
          fixed.push('魔导士.' + name + '.外观.衣柜');
        } else if (Array.isArray(ap.衣柜)) {
          ap.衣柜 = ap.衣柜.map(x => String(x ?? '')).filter(Boolean);
        }
      }
      if (m.体型 && typeof m.体型 === 'object') {
        const bd = m.体型;
        if (bd.身高cm !== undefined && (typeof bd.身高cm !== 'number' || !Number.isFinite(bd.身高cm))) {
          const numH = Number(bd.身高cm);
          const hm = String(bd.身高cm).match(/\d{3}/);
          const rawH = Number.isFinite(numH) ? Math.round(numH) : (hm ? parseInt(hm[0], 10) : 170);
          bd.身高cm = Math.max(145, Math.min(225, rawH));
          fixed.push('魔导士.' + name + '.体型.身高cm');
        }
        if (bd.臀级 !== undefined && (typeof bd.臀级 !== 'number' || !Number.isFinite(bd.臀级))) {
          const numHip = Number(bd.臀级);
          const hm = String(bd.臀级).match(/[1-7]/);
          const rawHip = Number.isFinite(numHip) ? Math.round(numHip) : (hm ? parseInt(hm[0], 10) : 3);
          bd.臀级 = Math.max(1, Math.min(7, rawHip));
          fixed.push('魔导士.' + name + '.体型.臀级');
        }
      }
      if (m.关系网 && typeof m.关系网 === 'object' && !Array.isArray(m.关系网)) {
        for (const [rk, rv] of Object.entries(m.关系网)) {
          if (typeof rv !== 'string') {
            m.关系网[rk] = typeof rv === 'object' && rv ? JSON.stringify(rv) : String(rv ?? '');
            fixed.push(`魔导士.${name}.关系网.${rk}`);
          }
        }
      }
      if (m.循味锁定 !== undefined && typeof m.循味锁定 !== 'boolean') {
        m.循味锁定 = Boolean(m.循味锁定 && m.循味锁定 !== 'false' && m.循味锁定 !== '否');
        fixed.push(`魔导士.${name}.循味锁定`);
      }
      if (m.待归档 !== undefined && typeof m.待归档 !== 'boolean') {
        m.待归档 = Boolean(m.待归档 && m.待归档 !== 'false' && m.待归档 !== '否');
        fixed.push(`魔导士.${name}.待归档`);
      }
    }
  }

  // 3. 社团.兴趣社团 / 外社邀约 / 自创社团档案 must be Record<string, string>
  if (sd.社团 && typeof sd.社团 === 'object') {
    for (const recKey of ['兴趣社团', '外社邀约', '自创社团档案']) {
      const rec = sd.社团[recKey];
      if (rec && typeof rec === 'object' && !Array.isArray(rec)) {
        for (const [ck, cv] of Object.entries(rec)) {
          if (typeof cv !== 'string') {
            if (cv && typeof cv === 'object') {
              const parts = [];
              if (cv.主角职务) parts.push(`职务:${cv.主角职务}`);
              if (cv.评级) parts.push(`评级:${cv.评级}`);
              if (cv.部活安排) parts.push(`安排:${cv.部活安排}`);
              if (cv.对抗赛动态 || cv.活动动态) parts.push(`动态:${cv.对抗赛动态 || cv.活动动态}`);
              if (Array.isArray(cv.核心成员) && cv.核心成员.length) parts.push(`成员:${cv.核心成员.join('、')}`);
              rec[ck] = parts.join('｜') || JSON.stringify(cv);
            } else {
              rec[ck] = String(cv ?? '');
            }
            fixed.push(`社团.${recKey}.${ck}(对象→字符串)`);
          }
        }
      }
    }
  }

  // 4. 暗网委托 & 暗网情报库: ensure string[] for 相关人员 and string values for 目标档案
  if (sd.暗网委托 && typeof sd.暗网委托 === 'object') {
    for (const [tk, tv] of Object.entries(sd.暗网委托)) {
      if (!tv || typeof tv !== 'object') continue;
      if (tv.相关人员 !== undefined && !Array.isArray(tv.相关人员)) {
        tv.相关人员 = typeof tv.相关人员 === 'string' && tv.相关人员 ? [tv.相关人员] : [];
        fixed.push(`暗网委托.${tk}.相关人员`);
      }
      if (tv.目标档案 && typeof tv.目标档案 === 'object') {
        for (const [pk, pv] of Object.entries(tv.目标档案)) {
          if (pv !== undefined && typeof pv !== 'string') {
            tv.目标档案[pk] = String(pv ?? '');
            fixed.push(`暗网委托.${tk}.目标档案.${pk}`);
          }
        }
      }
    }
  }
  if (sd.暗网情报库 && typeof sd.暗网情报库 === 'object') {
    for (const [ik, iv] of Object.entries(sd.暗网情报库)) {
      if (!iv || typeof iv !== 'object') continue;
      if (iv.相关人员 !== undefined && !Array.isArray(iv.相关人员)) {
        iv.相关人员 = typeof iv.相关人员 === 'string' && iv.相关人员 ? [iv.相关人员] : [];
        fixed.push(`暗网情报库.${ik}.相关人员`);
      }
      if (iv.年龄 !== undefined && typeof iv.年龄 !== 'string') {
        iv.年龄 = String(iv.年龄);
        fixed.push(`暗网情报库.${ik}.年龄`);
      }
      if (iv.同步正文 !== undefined && typeof iv.同步正文 !== 'boolean') {
        iv.同步正文 = iv.同步正文 !== false && iv.同步正文 !== 'false';
        fixed.push(`暗网情报库.${ik}.同步正文`);
      }
    }
  }

  return fixed;
}

export async function repairCurrentChatMvuZod() {
  const ctx = getSTContext();
  const targetIdx = resolveTargetMvuMessageIndex(ctx);
  let fixedPaths = [];
  await writeMvuVars((d) => {
    fixedPaths = sanitizeStatDataForMvuZod(d);
  });
  return { targetIdx, fixedCount: fixedPaths.length, fixedPaths };
}

let _mvuWriteQueue = Promise.resolve();

function withTimeout(promise, ms = 12000) {
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => setTimeout(() => reject(new Error('MVU 写入超时')), ms))
  ]);
}

export function writeMvuVars(mutatorFn) {
  const task = _mvuWriteQueue.catch(() => {}).then(() => writeMvuVarsImpl(mutatorFn));
  _mvuWriteQueue = task.catch(() => {});
  return task;
}

async function writeMvuVarsImpl(mutatorFn) {
  const vars = readMvuVars(true);
  const prevSnap = safeClone(vars);
  mutatorFn(vars.stat_data, vars);
  ensureDarknetShape(vars.stat_data);
  sanitizeStatDataForMvuZod(vars.stat_data);
  _mvuCache = vars;
  _mvuCacheAt = Date.now();
  _mvuRev++;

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
        await withTimeout(th.replaceVariables(vars, { type: 'message', message_id: targetIdx }));
        wrote = true;
      } else {
        await withTimeout(th.replaceVariables(vars, { type: 'message', message_id: 'latest' }));
        wrote = true;
      }
    }
  } catch (e) { console.warn('[DarkPhone] TH.replaceVariables(message) error:', e); }

  // 2. Also keep chat-level stat_data in sync if chat scope already holds stat_data
  try {
    if (th && typeof th.getVariables === 'function' && typeof th.replaceVariables === 'function') {
      const chatV = th.getVariables({ type: 'chat' });
      if (chatV && chatV.stat_data) {
        await withTimeout(th.replaceVariables(vars, { type: 'chat' }));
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
        try { await withTimeout(ctx.saveChat()); } catch {}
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
  const repLevel = r >= 81 ? 4 : r >= 51 ? 3 : r >= 21 ? 2 : 1;
  const repTitle = repLevel === 4 ? '绯红尊主 (Lv.4 顶配)' : repLevel === 3 ? '黑金执事 (Lv.3 7.5折)' : repLevel === 2 ? '白银掮客 (Lv.2 进阶)' : '青铜入幕 (Lv.1 基础)';
  // Higher prestige unlocks 7.5折 (25% off) from Lv.3+, higher exchange rates, and higher weekly sell caps!
  const shopDiscount = repLevel >= 3 ? 0.75 : 1;
  const sellCapBonus = repLevel === 4 ? 5 : repLevel === 3 ? 3 : repLevel === 2 ? 1 : 0;
  const sellPriceMult = repLevel === 4 ? 1.5 : repLevel === 3 ? 1.25 : repLevel === 2 ? 1.1 : 1;
  const exBatchPts = repLevel === 4 ? 25 : repLevel === 3 ? 15 : repLevel === 2 ? 10 : 5;
  return {
    repLevel,
    repTitle,
    shopDiscount,
    sellCapBonus,
    sellPriceMult,
    exBatchPts,
    rateOut: r >= 81 ? 40 : r >= 51 ? 30 : r >= 21 ? 22 : 15,
    rateIn: r >= 81 ? 16 : r >= 51 ? 20 : r >= 21 ? 22 : 25,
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

export function parseBagItemEntry(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return { qty: Math.max(0, Math.round(v)), desc: '' };
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const rawQ = v.数量 ?? v.count ?? v.qty;
    const n = Number(rawQ);
    return { qty: Number.isFinite(n) ? Math.max(0, Math.round(n)) : 1, desc: String(v.描述 || v.desc || '').trim() };
  }
  if (typeof v === 'string' && v.trim()) {
    const s = v.trim();
    if (/^\d+$/.test(s)) return { qty: parseInt(s, 10), desc: '' };
    return { qty: 1, desc: s };
  }
  return { qty: 0, desc: '' };
}

export function findAllMatchingBagItems(bag, regex, excludeRe = null) {
  if (!bag || typeof bag !== 'object') return [];
  const hits = [];
  for (const [k, v] of Object.entries(bag)) {
    const { qty, desc } = parseBagItemEntry(v);
    if (qty <= 0) continue;
    const hay = `${k} ${desc}`;
    if (excludeRe && excludeRe.test(k) && !/原味|换下|褪下|沾精|湿透|穿过的|余温/.test(hay)) continue;
    const keyHit = regex.test(k);
    if (keyHit || regex.test(desc)) hits.push({ key: k, qty, desc, _score: keyHit ? 2 : 1 });
  }
  return hits.sort((a, b) => b._score - a._score).map(({ key, qty, desc }) => ({ key, qty, desc }));
}

export function findMatchingBagItem(bag, regex, excludeRe = null) {
  const hits = findAllMatchingBagItems(bag, regex, excludeRe);
  return hits.length ? hits[0] : null;
}

export function consumeBagItem(bag, key) {
  if (!bag || !(key in bag)) return false;
  const cur = bag[key];
  if (typeof cur === 'number') {
    if (cur <= 0) return false;
    if (cur <= 1) delete bag[key];
    else bag[key] = { 数量: Math.round(cur) - 1, 描述: '' };
    return true;
  }
  if (cur && typeof cur === 'object') {
    const q = Number(cur.数量 ?? cur.count ?? 1);
    if (q <= 0) return false;
    if (q <= 1) delete bag[key];
    else bag[key] = { 数量: Math.round(q) - 1, 描述: String(cur.描述 ?? '') };
    return true;
  }
  if (typeof cur === 'string' && cur.trim()) {
    delete bag[key];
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

  const activeRigs = Object.entries(st.cadRigs || {}).filter(([, r]) => r && r.active && Array.isArray(r.slots) && r.slots.some(s => s && s.on && Number(s.level) > 0));
  if (activeRigs.length) {
    lines.push(`\n【多部位情趣玩具远程穿戴中控（实时持续生效 · 正文须自然描写她在公开/日常中强忍高潮、丝袜湿透与母猪脸忍耐反差）】`);
    for (const [nm, rig] of activeRigs.slice(0, 6)) {
      const activeSlots = rig.slots.filter(s => s && s.on && Number(s.level) > 0);
      const desc = activeSlots.map(s => `${s.label} Lv.${s.level}(${s.wave || '持续'})`).join(' + ');
      lines.push(`- ${nm}：正在穿戴运行【${desc}】${rig.note ? `（遥控指示：${rig.note}）` : ''}`);
    }
  }

  const notes = (sd.暗网终端同步 && Array.isArray(sd.暗网终端同步.密聊摘要)) ? sd.暗网终端同步.密聊摘要.filter(Boolean) : [];
  if (notes.length) {
    lines.push(`\n【里·樱华暗网手机近期密聊/遥控记录（正文可自然衔接）】`);
    for (const n of notes.slice(-5)) lines.push(`- ${n}`);
  }
  return lines.join('\n');
}
