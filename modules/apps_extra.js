// High-Value DarkPhone Apps: Underground Rankings & Betting, CAD Remote Shock Terminal, System Deduction Quick Panel, Daily Check-In & Ledger

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, pushPendingMainEvent, addWeChatFriend, upsertCharacterArchive
} from './storage.js';
import { readMvuVars, writeMvuVars } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { cryptoRandomFloat } from './worldbook.js';
import { collectUnifiedCharacters, avatarHtml } from './apps_archive.js';

function appendHistory(text, tag = '系统') {
  const st = loadPhoneState();
  st.historyLog.push({ ts: Date.now(), tag, text });
  savePhoneState(st);
}

/* ==================== 11. 暗网里榜 & 地下赌盘 ==================== */
export function renderRankingsApp(ui) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const tab = ui.rankTab || 'fall'; // 'fall' | 'power' | 'bet'
  const mages = Object.entries(sd.魔导士 || {}).map(([name, m]) => ({
    name,
    rank: m?.魔导阶级 || m?.阶级 || '未定阶',
    fall: Number(m?.堕落值 ?? m?.堕落度 ?? 0),
    lust: Number(m?.性欲值 ?? 0),
    creampie: Number(m?.累计被内射次数 ?? 0),
    stage: m?.堕落阶段 || m?.面具状态 || '未知',
    cad: m?.CAD后门状态 || '未植入',
    cups: m?.体型?.罩杯 ? `${m.体型.罩杯}/${m.体型.臀级 || 3}` : (m?.身材 || '')
  }));
  const allChars = collectUnifiedCharacters();
  const bets = st.bets || [];

  return `
    <div class="dp-tabs">
      <button class="dp-tab ${tab === 'fall' ? 'active' : ''}" data-act="rank-tab" data-tab="fall">堕落身价榜</button>
      <button class="dp-tab ${tab === 'power' ? 'active' : ''}" data-act="rank-tab" data-tab="power">学园成绩与宠官</button>
      <button class="dp-tab ${tab === 'bet' ? 'active' : ''}" data-act="rank-tab" data-tab="bet">地下暗盘赌局</button>
    </div>

    ${tab === 'fall' ? `
      <div class="dp-card accent">
        <div class="dp-card-title">里·樱华暗网堕落与调校实时身价榜</div>
        <div class="dp-sub">直接读取当前 MVU <code>魔导士</code> 堕落值、累计内射次数与 CAD 后门状态；全档案库已收录 ${allChars.length} 位目标。</div>
      </div>
      ${mages.length === 0 ? `<div class="dp-empty">MVU 状态栏暂无在册女魔导士<br>可先在「人物档案库」点「建档入 MVU 状态栏」或推进正文对话</div>` :
        mages.sort((a, b) => (b.fall + b.creampie * 10) - (a.fall + a.creampie * 10)).map((m, idx) => {
          const valScore = 20 + m.fall * 2 + m.creampie * 15;
          return `
          <div class="dp-card">
            <div class="dp-row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:nowrap">
              <div class="dp-row" style="gap:8px;min-width:0;flex:1;flex-wrap:nowrap">
                <span class="dp-badge ${idx === 0 ? 'gold' : (idx < 3 ? 'rose' : '')}">#${idx + 1}</span>
                <div style="min-width:0;flex:1">
                  <div class="dp-card-title">${esc(m.name)} <span class="dp-sub">(${esc(m.rank)})</span></div>
                  <div class="dp-sub">堕落 ${m.fall}% · 性欲 ${m.lust} · 内射 ${m.creampie}次 · ${esc(m.stage)}</div>
                </div>
              </div>
              <span class="dp-badge gold" style="flex:0 0 auto">估价 ${valScore}点</span>
            </div>
            <div class="dp-row" style="margin-top:7px">
              <button class="dp-btn sm" data-act="archive-open-char" data-from="rankings" data-name="${esc(m.name)}">档案</button>
              <button class="dp-btn primary sm" data-act="cad-jump" data-name="${esc(m.name)}">${ico('zap')}远程遥控</button>
            </div>
          </div>`;
        }).join('')}
    ` : ''}

    ${tab === 'power' ? `
      <div class="dp-card gold">
        <div class="dp-card-title" style="color:#fde68a">圣樱院首席宠官与实技成绩榜</div>
        <div class="dp-kv" style="margin-top:7px">
          <div><b>本月首席宠官：</b>${esc(sd.学园?.本月首席宠官 || '无')}</div>
          <div><b>当前学年阶段：</b>第 ${sd.学园?.当前学年阶段 || 1} 阶段 · 距大考 ${sd.学园?.距下次大考日 ?? 5} 日</div>
          <div><b>主角称号/境界：</b>${esc(sd.主角?.境界 || '未入阶')} · ${esc(sd.主角?.身份 || '')}</div>
        </div>
      </div>
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">学年成绩榜（MVU 实时）</div>
        ${Object.keys(sd.学园?.学年成绩榜 || {}).length === 0 ? `<div class="dp-sub">本周尚未刷新周考/大考成绩榜</div>` :
          Object.entries(sd.学园.学年成绩榜).map(([k, v]) => `<div class="dp-kv" style="margin-top:5px"><b>${esc(k)}：</b>${esc(v)}</div>`).join('')}
      </div>
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">阶梯决斗与社团对抗赌约</div>
        ${Object.keys(sd.学园?.决斗赌约 || {}).length === 0 ? `<div class="dp-sub">当前暂无生效中的阶梯决斗赌约</div>` :
          Object.entries(sd.学园.决斗赌约).map(([k, v]) => `<div class="dp-kv" style="margin-top:5px"><b>${esc(k)}：</b>${esc(v)}</div>`).join('')}
      </div>
    ` : ''}

    ${tab === 'bet' ? `
      <div class="dp-card gold">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title" style="color:#fde68a">里·樱华地下暗盘赌局</div>
            <div class="dp-sub">持有 <b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b> · 真随机赔率开盘，赢取暴利暗网点</div>
          </div>
          <button class="dp-btn gold sm" data-act="bet-refresh">${ico('refresh')}刷新3场</button>
        </div>
      </div>
      ${bets.length === 0 ? `<div class="dp-empty">当前未开盘，点击「刷新3场」由庄家结合学院局势开出地下赌局</div>` : bets.map(b => `
        <div class="dp-card">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:5px">
            <div class="dp-card-title">${esc(b.title)}</div>
            <span class="dp-badge ${b.settled ? 'emerald' : 'gold'}">${b.settled ? '已开奖' : '受注中'}</span>
          </div>
          <div class="dp-sub" style="margin-bottom:8px">${esc(b.desc)}</div>
          <div class="dp-kv" style="margin-bottom:8px">
            <div><b>盘口 A：</b>${esc(b.optA?.label)} <span class="dp-badge gold">×${b.optA?.odds || 1.8}</span></div>
            <div><b>盘口 B：</b>${esc(b.optB?.label)} <span class="dp-badge rose">×${b.optB?.odds || 2.2}</span></div>
            ${b.myPick ? `<div style="color:#a7f3d0"><b>已下注：</b>盘口 ${b.myPick} · ${b.stake} 暗网点</div>` : ''}
            ${b.settled ? `<div style="color:#fde68a"><b>开奖结果：</b>${esc(b.resultMsg)}</div>` : ''}
          </div>
          ${!b.settled ? `
            ${!b.myPick ? `
              <div class="dp-grid-2">
                <button class="dp-btn sm full" data-act="bet-place" data-id="${b.id}" data-side="A" data-stake="5">押 A (5点)</button>
                <button class="dp-btn sm full" data-act="bet-place" data-id="${b.id}" data-side="B" data-stake="5">押 B (5点)</button>
                <button class="dp-btn gold sm full" data-act="bet-place" data-id="${b.id}" data-side="A" data-stake="15">重注 A (15点)</button>
                <button class="dp-btn primary sm full" data-act="bet-place" data-id="${b.id}" data-side="B" data-stake="15">重注 B (15点)</button>
              </div>
            ` : `<button class="dp-btn emerald full" data-act="bet-settle" data-id="${b.id}">立即揭晓开奖结算</button>`}
          ` : ''}
        </div>
      `).join('')}
    ` : ''}
  `;
}

export async function apiRefreshBets() {
  const sd = readMvuVars().stat_data;
  const cfg = loadConfig();
  const names = [...Object.keys(sd.魔导士 || {}), ...Object.keys(sd.暗网情报库 || {})].slice(0, 6);
  const raw = await callDarknetLLM(
    cfg.prompts.betBatch,
    `当前学园阶段:${sd.学园?.当前日期 || ''} ${sd.学园?.当前地点 || ''}；已知角色：${names.join('、') || '圣樱院各科女魔导士'}`,
    { jsonMode: true }
  );
  const parsed = extractJsonBlock(raw);
  const arr = Array.isArray(parsed?.赌局) ? parsed.赌局 : [];
  if (!arr.length) throw new Error('未能解析地下赌局');
  const st = loadPhoneState();
  st.bets = arr.map((x, idx) => ({
    id: 'bet_' + Date.now() + '_' + idx,
    title: x.标题 || `暗盘赌局 #${idx + 1}`,
    desc: x.说明 || '',
    optA: { label: x.选项A?.标签 || '守方/端庄保住底线', odds: Math.max(1.2, Number(x.选项A?.赔率) || 1.8) },
    optB: { label: x.选项B?.标签 || '攻方/破防当众沦陷', odds: Math.max(1.2, Number(x.选项B?.赔率) || 2.3) },
    myPick: '',
    stake: 0,
    settled: false,
    resultMsg: ''
  }));
  savePhoneState(st);
  return st.bets;
}

export async function placeBet(betId, side, stake) {
  const sd = readMvuVars(true).stat_data;
  const cost = Math.max(1, Number(stake) || 5);
  if (sd.主角.暗网点数 < cost) throw new Error(`暗网点不足（需要 ${cost} 暗网点）`);
  const st = loadPhoneState();
  const b = (st.bets || []).find(x => x.id === betId);
  if (!b || b.settled || b.myPick) throw new Error('该盘口无法下注');
  await writeMvuVars((d) => { d.主角.暗网点数 -= cost; });
  b.myPick = side;
  b.stake = cost;
  savePhoneState(st);
  appendHistory(`地下赌盘下注《${b.title}》押${side} (${cost}暗网点)`, '赌盘');
  return b;
}

export async function settleBet(betId) {
  const st = loadPhoneState();
  const b = (st.bets || []).find(x => x.id === betId);
  if (!b || b.settled || !b.myPick) throw new Error('盘口不可结算');
  const oA = Number(b.optA?.odds) || 1.8;
  const oB = Number(b.optB?.odds) || 2.2;
  const pA = (1 / oA) / ((1 / oA) + (1 / oB));
  const winner = cryptoRandomFloat() < pA ? 'A' : 'B';
  const win = winner === b.myPick;
  const payout = win ? Math.round(b.stake * (winner === 'A' ? oA : oB)) : 0;
  if (payout > 0) {
    await writeMvuVars((d) => { d.主角.暗网点数 += payout; });
  }
  b.settled = true;
  b.resultMsg = win
    ? `开出盘口 ${winner}！猜中狂揽 +${payout} 暗网点！`
    : `开出盘口 ${winner}，本轮押注 ${b.stake} 暗网点流拍。`;
  savePhoneState(st);
  pushPendingMainEvent('暗网地下赌盘开奖', `《${b.title}》开出${winner}（${winner === 'A' ? b.optA?.label : b.optB?.label}），主角${win ? `赢得${payout}暗网点` : '押注落空'}。`);
  appendHistory(b.resultMsg, '赌盘');
  return b;
}

/* ==================== 12. CAD 暗频远程调校终端 ==================== */
export function renderCadApp(ui) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const allChars = collectUnifiedCharacters();
  const candidates = allChars.filter(c => c.isMvuLive || /CAD|遥控|后门|直播|情报|悬赏/.test(c.sources.join(' '))).slice(0, 40);
  const selectedName = ui.cadTarget || (candidates[0]?.name || '');
  const curMvu = sd.魔导士 && selectedName ? sd.魔导士[selectedName] : null;
  const curChar = allChars.find(c => c.name === selectedName) || null;
  const lastLog = st.cadTargets?.[selectedName] || null;

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">CAD 暗频远程调校终端</div>
          <div class="dp-sub">远程唤醒已植入目标体内的暗频谐振模块，直接推进 MVU 堕落值/性欲值并同步酒馆正文事件。</div>
        </div>
        <span class="dp-badge rose">暗频加密</span>
      </div>
      ${candidates.length === 0 ? `<div class="dp-sub" style="margin-top:6px">暂无可选目标，请先从档案库/悬赏/直播生成角色</div>` : `
        <div class="dp-field" style="margin-top:8px">
          <span class="dp-label">选择遥控目标（共 ${candidates.length} 名待调校对象）</span>
          <select class="dp-select" id="dp-cad-target-sel">
            ${candidates.map(c => `<option value="${esc(c.name)}" ${c.name === selectedName ? 'selected' : ''}>${esc(c.name)}${c.isMvuLive ? ' [MVU在册]' : ''} · ${esc(c.rank || c.role || '')}</option>`).join('')}
          </select>
        </div>`}
    </div>

    ${selectedName ? `
      <div class="dp-card">
        <div class="dp-row" style="gap:10px;margin-bottom:8px">
          ${avatarHtml(selectedName, curChar?.avatarId, 'lg')}
          <div style="min-width:0;flex:1">
            <div class="dp-card-title">${esc(selectedName)} ${curMvu ? `<span class="dp-badge emerald">MVU在册</span>` : `<span class="dp-badge">档案目标</span>`}</div>
            <div class="dp-sub">${esc(curChar?.role || curMvu?.身份 || '')}</div>
            ${curMvu ? `<div class="dp-sub" style="color:#f9a8d4">堕落 ${curMvu.堕落值 ?? 0}% · 性欲 ${curMvu.性欲值 ?? 0} · CAD：${esc(curMvu.CAD后门状态 || '待唤醒')}</div>` : ''}
          </div>
        </div>
        <div class="dp-field">
          <span class="dp-label">补充当前场合/指令（可选，如：正在讲台训话/正在水泳部换衣）</span>
          <input class="dp-input" id="dp-cad-scene-note" placeholder="留空则按角色身份与日常场所自动推演">
        </div>
        <div class="dp-grid-2">
          <button class="dp-btn sm full" data-act="cad-trigger" data-name="${esc(selectedName)}" data-mode="潜行微震（1档·试探淫水浸湿丝袜）" data-cost="0">1档·潜行微震 (免费)</button>
          <button class="dp-btn gold sm full" data-act="cad-trigger" data-name="${esc(selectedName)}" data-mode="中频节律强震（2档·当众咬唇忍耐喷水）" data-cost="2">2档·节律强震 (2点)</button>
        </div>
        <button class="dp-btn primary full" style="margin-top:7px" data-act="cad-trigger" data-name="${esc(selectedName)}" data-mode="满功率过载冲击（3档·当众翻白眼吐舌强制高潮）" data-cost="5">${ico('zap')}3档·满功率强制高潮过载 (5 暗网点)</button>
      </div>
    ` : ''}

    ${lastLog ? `
      <div class="dp-card" style="border-color:rgba(244,114,182,0.45)">
        <div class="dp-row" style="justify-content:space-between;margin-bottom:6px">
          <div class="dp-card-title" style="color:#fbcfe8">最新远程调校反馈</div>
          <span class="dp-badge rose">${esc(lastLog.mode)}</span>
        </div>
        <div class="dp-body-txt">${esc(lastLog.reaction)}</div>
        ${lastLog.voice ? `<div class="dp-kv" style="margin-top:7px;color:#f9a8d4"><b>加密语音哭喘：</b>“${esc(lastLog.voice)}”</div>` : ''}
        <div class="dp-sub" style="margin-top:6px;color:#6ee7b7">✓ 已写入正文联动队列：${esc(lastLog.summary)}</div>
      </div>
    ` : ''}
  `;
}

export async function triggerCadRemote(name, mode, cost = 0, sceneNote = '') {
  const sd = readMvuVars(true).stat_data;
  if (cost > 0 && sd.主角.暗网点数 < cost) throw new Error(`暗网点不足（需要 ${cost} 暗网点）`);
  const ch = collectUnifiedCharacters().find(c => c.name === name) || { name };
  const cfg = loadConfig();
  const prompt = `目标档案：${JSON.stringify({ name: ch.name, rank: ch.rank, role: ch.role, body: ch.body, personality: ch.personality, outfit: ch.outfit, weakness: ch.weakness })}\n遥控档位：${mode}\n场合补充：${sceneNote || '按她当前身份所在日常场所演出'}`;
  const raw = await callDarknetLLM(cfg.prompts.cadRemote, prompt, { jsonMode: true });
  const res = extractJsonBlock(raw);
  if (!res || !res.即时反应) throw new Error('CAD 遥控未能返回有效响应');

  const dFall = Math.max(1, Math.min(12, Number(res.堕落增量) || 3));
  const dLust = Math.max(5, Math.min(35, Number(res.性欲增量) || 15));
  await writeMvuVars((d) => {
    if (cost > 0) d.主角.暗网点数 = Math.max(0, d.主角.暗网点数 - cost);
    if (d.魔导士 && d.魔导士[name]) {
      const m = d.魔导士[name];
      m.堕落值 = Math.min(100, (Number(m.堕落值) || 0) + dFall);
      m.性欲值 = Math.min(160, (Number(m.性欲值) || 0) + dLust);
      m.CAD后门状态 = res.CAD新状态 || mode;
      if (res.体内残留变化) m.体内残留 = res.体内残留变化;
    }
    if (!d.暗网终端同步) d.暗网终端同步 = { 密聊摘要: [] };
    if (!Array.isArray(d.暗网终端同步.密聊摘要)) d.暗网终端同步.密聊摘要 = [];
    if (res.正文同步摘要) {
      d.暗网终端同步.密聊摘要.push(`[CAD遥控·${name}] ${res.正文同步摘要}`);
      d.暗网终端同步.密聊摘要 = d.暗网终端同步.密聊摘要.slice(-10);
    }
  });

  const st = loadPhoneState();
  st.cadTargets[name] = {
    ts: Date.now(),
    mode,
    reaction: res.即时反应,
    voice: res.语音求饶 || '',
    summary: res.正文同步摘要 || `远程触发【${name}】${mode}`
  };
  if (res.语音求饶) {
    addWeChatFriend(name);
    if (!Array.isArray(st.chats[name])) st.chats[name] = [];
    st.chats[name].push({ id: 'm_' + Date.now(), sender: name, text: res.语音求饶, action: `CAD暗频震动中：${res.CAD新状态 || mode}`, ts: Date.now() });
  }
  savePhoneState(st);
  pushPendingMainEvent(`CAD 远程调校·${name}`, res.正文同步摘要 || res.即时反应.slice(0, 80));
  appendHistory(`CAD遥控【${name}】${mode}`, 'CAD调校');
  return st.cadTargets[name];
}

/* ==================== 13. 系统推演快捷看板 ==================== */
export function renderDeduceApp(ui) {
  const sd = readMvuVars().stat_data;
  const ded = sd.系统推演 || {};
  const core = (sd.魔核 && sd.魔核.异界纯阳魔核) || {};
  const routes = Array.isArray(ded.平行路线) ? ded.平行路线 : [];
  const advice = ui.deduceAdvice || '';

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">系统推演与魔核进化看板</div>
          <div class="dp-sub">直读 MVU <code>系统推演</code>（局势研判 / 平行路线 / 红线警报 / 当前底牌）与 <code>异界纯阳魔核</code> 进度。</div>
        </div>
        <span class="dp-badge ${sd.学园?.危机程度 === '致命' || sd.学园?.危机程度 === '危险' ? 'danger' : 'emerald'}">${esc(sd.学园?.危机程度 || '安全')}</span>
      </div>
      <div class="dp-kv" style="margin-top:8px">
        <div><b>异界纯阳魔核：</b>${esc(core.层级 || '无阶(Lv.0)')} · 熟练度 ${core.熟练度 ?? 0}%</div>
        <div><b>战绩累计：</b>已内射 ${core.已内射人数 ?? 0} 人（二阶 ${core.已内射二阶数 ?? 0} · 三阶 ${core.已内射三阶数 ?? 0} · 四阶 ${core.已征服四阶数 ?? 0} · 理事长 ${core.已征服理事长数 ?? 0}）</div>
        <div style="color:#a7f3d0"><b>当前底牌：</b>${esc(ded.当前底牌 || '异界纯阳魔核潜伏期')}</div>
        <div style="color:#fda4af"><b>红线警报：</b>${esc(ded.红线警报 || '暂无高危暴露威胁')}</div>
      </div>
      <button class="dp-btn primary full" style="margin-top:9px" data-act="deduce-analyze">${ico('compass')}AI 战术参谋：推演当前最佳破局路线</button>
    </div>

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">局势研判</div>
      <div class="dp-body-txt">${esc(ded.局势研判 || '待正文推进后自动生成局势研判')}</div>
    </div>

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">平行路线（${routes.length} 条）</div>
      ${routes.length === 0 ? `<div class="dp-sub">当前尚未推演出平行路线卡片，可推进主线或点击上方「AI 战术参谋」。</div>` : routes.map((rt, i) => `
        <div class="dp-kv" style="margin-top:6px">
          ${typeof rt === 'string' ? esc(rt) : Object.entries(rt || {}).map(([k, v]) => `<div><b>${esc(k)}：</b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</div>`).join('')}
        </div>`).join('')}
    </div>

    ${advice ? `
      <div class="dp-card gold">
        <div class="dp-card-title" style="color:#fde68a;margin-bottom:6px">AI 战术参谋推演建议</div>
        <div class="dp-body-txt">${esc(advice)}</div>
      </div>` : ''}
  `;
}

export async function apiAnalyzeDeduce() {
  const sd = readMvuVars().stat_data;
  const raw = await callDarknetLLM(
    '你是《现代魔导学院》战术参谋 AI。请结合当前主角境界、魔核进度、学园危机度、暗网委托与在场魔导士，用简练有力的 3 条可执行战术行动方案（日常伪装稳发育 / 暗网把柄破防 / 高收益风险突袭）给出分析。',
    JSON.stringify({
      主角: { 境界: sd.主角?.境界, 暗网点数: sd.主角?.暗网点数, 暗网声望: sd.主角?.暗网声望, 信用点: sd.主角?.魔导信用点 },
      学园: { 日期: sd.学园?.当前日期, 时段: sd.学园?.当前时段, 地点: sd.学园?.当前地点, 危机程度: sd.学园?.危机程度, 在场魔导士: sd.学园?.在场魔导士 },
      系统推演: sd.系统推演,
      进行中委托: Object.keys(sd.暗网委托 || {}).filter(k => sd.暗网委托[k]?.状态 === '进行中')
    }),
    { jsonMode: false, maxTokens: 900 }
  );
  return String(raw || '').trim();
}

/* ==================== 14. 战绩与日程（每日签到 + 学园日程 + 流水） ==================== */
export function renderLedgerApp() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const today = new Date().toISOString().slice(0, 10);
  const checkedToday = st.lastCheckinDate === today;
  const pending = st.pendingMainEvents || [];
  const logs = [...(st.historyLog || [])].reverse().slice(0, 30);

  return `
    <div class="dp-card gold">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title" style="color:#fde68a">暗网每日签到 & 行动日志</div>
          <div class="dp-sub">今日 (${today})：${checkedToday ? '已领取暗网津贴' : '可领取 +5 暗网点（随声望额外加成）'}</div>
        </div>
        <button class="dp-btn ${checkedToday ? '' : 'gold'} sm" data-act="ledger-checkin" ${checkedToday ? 'disabled' : ''}>${checkedToday ? '已签到' : '领每日暗网点'}</button>
      </div>
    </div>

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">学园实时日程与场所</div>
      <div class="dp-kv">
        <div><b>历法/日期：</b>${esc(sd.学园?.当前历法 || '')} · ${esc(sd.学园?.当前日期 || '')} · 第${sd.学园?.当前周次 || 1}周</div>
        <div><b>当前时段/地点：</b>${esc(sd.学园?.当前时段 || '')} @ ${esc(sd.学园?.当前地点 || '')}（${esc(sd.学园?.场所危险等级 || '中等')}）</div>
        <div><b>在场魔导士：</b>${(sd.学园?.在场魔导士 || []).length ? esc(sd.学园.在场魔导士.join('、')) : '暂无'}</div>
      </div>
      ${Object.keys(sd.学园?.日程节点 || {}).length ? `
        <div style="margin-top:7px">
          ${Object.entries(sd.学园.日程节点).map(([k, v]) => `<div class="dp-kv" style="margin-top:4px"><b>${esc(k)}：</b>${esc(v)}</div>`).join('')}
        </div>` : ''}
    </div>

    <div class="dp-card">
      <div class="dp-row" style="justify-content:space-between;margin-bottom:6px">
        <div class="dp-card-title">待同步酒馆正文事件队列（${pending.length} 条）</div>
        ${pending.length ? `<button class="dp-btn sm" data-act="set-clear-pending-events">清空队列</button>` : ''}
      </div>
      ${pending.length === 0 ? `<div class="dp-sub">暂无待同步事件；在直播间私约、CAD远程遥控或赌盘开奖后会自动排队注入下次正文对话。</div>` :
        pending.slice().reverse().map(ev => `<div class="dp-kv" style="margin-top:5px"><b style="color:#fbcfe8">${esc(ev.title)}：</b>${esc(ev.summary)}</div>`).join('')}
    </div>

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">近期暗网操作流水（${logs.length} 条）</div>
      ${logs.length === 0 ? `<div class="dp-sub">暂无消费或事件流水</div>` : logs.map(lg => `
        <div class="dp-kv" style="margin-top:4px">
          <span class="dp-badge">${esc(lg.tag || '记录')}</span> ${esc(lg.text)}
        </div>`).join('')}
    </div>
  `;
}

export async function doDailyCheckin() {
  const today = new Date().toISOString().slice(0, 10);
  const st = loadPhoneState();
  if (st.lastCheckinDate === today) throw new Error('今日已完成暗网签到');
  const sd = readMvuVars(true).stat_data;
  const repBonus = Math.min(8, Math.floor((Number(sd.主角?.暗网声望) || 0) / 15));
  const total = 5 + repBonus;
  await writeMvuVars((d) => { d.主角.暗网点数 += total; });
  st.lastCheckinDate = today;
  savePhoneState(st);
  appendHistory(`暗网每日签到领取 +${total} 暗网点（含声望津贴 +${repBonus}）`, '签到');
  return total;
}
