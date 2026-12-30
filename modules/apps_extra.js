// High-Value DarkPhone Apps: Underground Rankings & Betting, CAD Remote Shock Terminal, System Deduction Quick Panel, Daily Check-In & Ledger

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, pushPendingMainEvent, addWeChatFriend
} from './storage.js';
import { readMvuVars, writeMvuVars, getSTContext } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { cryptoRandomFloat } from './worldbook.js';
import { collectUnifiedCharacters, filterCharactersByBucket, avatarHtml } from './apps_archive.js';

function appendHistory(text, tag = '系统') {
  const st = loadPhoneState();
  st.historyLog.push({ ts: Date.now(), tag, text });
  savePhoneState(st);
}

const BUILTIN_BET_POOL = [
  {
    title: '高阶风纪委员当众暗频失禁赌局',
    desc: '暗网匿名买家买通了明日早会讲台下的共振阵列，赌本周内哪边先撑不住破防湿透丝袜。',
    optA: { label: '死咬嘴唇硬撑过全场（端庄守住底线）', odds: 1.85 },
    optB: { label: '腿软喷水发出哭喘（当众露母猪脸）', odds: 2.25 }
  },
  {
    title: '圣樱院月度首席宠官暗盘',
    desc: '财阀金主重金注资圣樱院实技评比，赌本月黑马能否以绝对肉欲支配与战力掀翻卫冕者。',
    optA: { label: '老牌三阶名门千金稳守首席', odds: 1.75 },
    optB: { label: '新锐势力横扫爆冷夺冠', odds: 2.45 }
  },
  {
    title: '深夜医务室禁欲校医破防时限盘',
    desc: '夜班孤男寡女共处诊疗室，盘口赌她在暗网药物与挑逗下坚持多久主动跨坐上来求操。',
    optA: { label: '超过半小时才嘴硬松口', odds: 2.1 },
    optB: { label: '十分钟内扯开白大褂吐舌讨操', odds: 1.9 }
  },
  {
    title: '水泳部黑皮辣妹丝袜耐久赌局',
    desc: '高强度连轴调教下，赌那双超薄油亮黑丝撑不撑得过第三轮骑乘榨精不撕破档部。',
    optA: { label: '丝袜完整仅被淫水浸透', odds: 2.3 },
    optB: { label: '被巨臀肉浪撑裂直接无套内射', odds: 1.8 }
  },
  {
    title: '教职工更衣室偷拍悬赏竞标盘',
    desc: '匿名猎手已埋好高清针孔，赌今晚能拍到哪位平日高冷禁欲女教官私下急不可耐自慰。',
    optA: { label: '仅拍到换衣与自摸喘息', odds: 1.7 },
    optB: { label: '拍到用跳蛋高潮翻白眼喷水高清正脸', odds: 2.5 }
  },
  {
    title: '名门大小姐婚约崩盘私约暗盘',
    desc: '豪门未婚妻被拍到密会暗网代号玩家，赌她会选体面退婚还是甘愿背着未婚夫当长期母猪。',
    optA: { label: '强装清高划清界限却私下偷吃', odds: 1.95 },
    optB: { label: '直接跪舔金主肉棒主动求留种', odds: 2.15 }
  }
];

export function rollBuiltinBets(save = true) {
  const arr = [...BUILTIN_BET_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(cryptoRandomFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const picked = arr.slice(0, 3).map((x, idx) => ({
    id: 'bet_local_' + Date.now() + '_' + idx,
    title: x.title,
    desc: x.desc,
    optA: { ...x.optA },
    optB: { ...x.optB },
    myPick: '',
    stake: 0,
    settled: false,
    resultMsg: ''
  }));
  if (save) {
    const st = loadPhoneState();
    st.bets = picked;
    savePhoneState(st);
  }
  return picked;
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
    stage: m?.堕落阶段 || m?.面具状态 || '待开发',
    cad: m?.CAD后门状态 || '未植入',
    cups: m?.体型?.罩杯 ? `${m.体型.罩杯}/${m.体型.臀级 || 3}` : (m?.身材 || '')
  }));
  const allChars = collectUnifiedCharacters();
  const mvuSet = new Set(mages.map(m => m.name));
  const archivePreview = allChars
    .filter(c => !mvuSet.has(c.name))
    .slice(0, 12)
    .map((c, idx) => {
      const rankBonus = /四阶|理事/.test(c.rank || '') ? 65 : (/三阶/.test(c.rank || '') ? 48 : (/二阶/.test(c.rank || '') ? 32 : 20));
      const baseVal = rankBonus + (c.isWorldbookFixed ? 12 : 0) + ((c.name.length * 7 + idx * 3) % 15);
      return { name: c.name, rank: c.rank || '在籍人员', role: c.role || c.sources.join(' · '), body: c.body || '', estVal: baseVal, avatarId: c.avatarId || '' };
    });

  let bets = st.bets || [];
  if (tab === 'bet' && bets.length === 0) {
    bets = rollBuiltinBets(true);
  }

  const gradeEntries = Object.entries(sd.学园?.学年成绩榜 || {});
  const duelEntries = Object.entries(sd.学园?.决斗赌约 || {});
  const activeClub = sd.社团?.主社团 || {};
  const rankBenchmarks = allChars.slice(0, 8);

  return `
    <div class="dp-tabs dp-tabs-wrap">
      <button class="dp-tab ${tab === 'fall' ? 'active' : ''}" data-act="rank-tab" data-tab="fall">调校身价榜</button>
      <button class="dp-tab ${tab === 'power' ? 'active' : ''}" data-act="rank-tab" data-tab="power">学园成绩与宠官</button>
      <button class="dp-tab ${tab === 'bet' ? 'active' : ''}" data-act="rank-tab" data-tab="bet">地下暗盘赌局</button>
    </div>

    ${tab === 'fall' ? `
      <div class="dp-card accent">
        <div class="dp-card-title">里·樱华暗网「调校身价榜」</div>
        <div class="dp-sub" style="margin-top:4px">
          <b style="color:#fbcfe8">什么是调校身价？</b> 暗网金主根据女魔导士在 MVU 中的<b>堕落度、被内射次数与 CAD 后门控制深度</b>，给她在黑市开出的私密买断/调教悬赏估值（公式：底价20 + 堕落%×2 + 内射次数×15）。反差越高、越熟透越值钱！
        </div>
      </div>

      ${mages.length > 0 ? `
        <div class="dp-sub" style="margin:6px 2px 6px;font-weight:700;color:#6ee7b7">● MVU 状态栏在册目标实时身价（${mages.length} 人）</div>
        ${mages.sort((a, b) => (b.fall + b.creampie * 10) - (a.fall + a.creampie * 10)).map((m, idx) => {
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
              <span class="dp-badge gold" style="flex:0 0 auto">身价 ${valScore}点</span>
            </div>
            <div class="dp-row" style="margin-top:7px">
              <button class="dp-btn sm" data-act="archive-open-char" data-from="rankings" data-name="${esc(m.name)}">档案</button>
              <button class="dp-btn primary sm" data-act="cad-jump" data-name="${esc(m.name)}">${ico('zap')}远程遥控</button>
            </div>
            ${m.fall >= 100 ? `
              <div class="dp-kv" style="margin-top:7px;border-color:rgba(244,114,182,0.42)">
                <div style="color:#fbcfe8;font-weight:700;margin-bottom:5px">✓ 已达 100% 彻底服从零羞耻（已解锁暗网创收派遣）</div>
                <div class="dp-row" style="gap:5px">
                  <button class="dp-btn gold sm" data-act="rank-dispatch" data-name="${esc(m.name)}" data-mode="escort">高端陪玩 (+${Math.round(valScore * 0.45)}点)</button>
                  <button class="dp-btn sm" data-act="rank-dispatch" data-name="${esc(m.name)}" data-mode="parttime">情色兼职 (+${Math.round(valScore * 0.65)}点)</button>
                  <button class="dp-btn primary sm" data-act="rank-dispatch" data-name="${esc(m.name)}" data-mode="sleep">金主陪睡 (+${Math.round(valScore * 0.9)}点)</button>
                </div>
              </div>
            ` : `
              <div class="dp-sub" style="margin-top:6px;color:#94a3b8">🔒 堕落度 ${m.fall}% / 100%（需达到 100% 完全服从零羞耻后，方可派往暗网陪玩、情色兼职或陪睡创收）</div>
            `}
          </div>`;
        }).join('')}
      ` : `
        <div class="dp-card">
          <div class="dp-card-title" style="margin-bottom:4px">当前 MVU 状态栏尚无已建档目标</div>
          <div class="dp-sub">下方已为你列出档案库/世界书名录的<b>「暗网未开发初始悬赏底价」</b>，点击「建档入MVU」即可把她纳入实时堕落追踪！</div>
        </div>
      `}

      ${archivePreview.length > 0 ? `
        <div class="dp-sub" style="margin:8px 2px 6px;font-weight:700;color:#fde68a">● 暗网候选未开发目标·悬赏估值参考（${archivePreview.length} 人）</div>
        ${archivePreview.map((c, idx) => `
          <div class="dp-card">
            <div class="dp-row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:nowrap">
              <div class="dp-row" style="gap:8px;min-width:0;flex:1;flex-wrap:nowrap">
                ${avatarHtml(c.name, c.avatarId, 'sm')}
                <div style="min-width:0;flex:1">
                  <div class="dp-card-title">${esc(c.name)} <span class="dp-sub">(${esc(c.rank)})</span></div>
                  <div class="dp-sub">${esc(c.role)}${c.body ? ` · ${esc(c.body)}` : ''}</div>
                </div>
              </div>
              <span class="dp-badge gold" style="flex:0 0 auto">底价 ${c.estVal}点</span>
            </div>
            <div class="dp-row" style="margin-top:7px">
              <button class="dp-btn sm" data-act="archive-open-char" data-from="rankings" data-name="${esc(c.name)}">查看档案</button>
              <button class="dp-btn emerald sm" data-act="archive-push-mvu" data-name="${esc(c.name)}">建档入MVU</button>
              <button class="dp-btn primary sm" data-act="cad-jump" data-name="${esc(c.name)}">${ico('zap')}试探遥控</button>
            </div>
          </div>
        `).join('')}
      ` : ''}
    ` : ''}

    ${tab === 'power' ? `
      <div class="dp-card gold">
        <div class="dp-card-title" style="color:#fde68a">圣樱院首席宠官与学园阶层总览</div>
        <div class="dp-kv" style="margin-top:7px">
          <div><b>本月首席宠官：</b>${esc(sd.学园?.本月首席宠官 || '当月轮值评定中')}</div>
          <div><b>当前历法阶段：</b>${esc(sd.学园?.当前历法 || '新东京·圣樱学园')} · 第 ${sd.学园?.当前学年阶段 || 1} 阶段 · 距大考 ${sd.学园?.距下次大考日 ?? 5} 日</div>
          <div><b>实时危机/警戒：</b>${esc(sd.学园?.危机程度 || '安全')} · 当前场所：${esc(sd.学园?.当前地点 || '圣樱院')}（${esc(sd.学园?.场所危险等级 || '正常')}）</div>
          <div><b>主角学籍权限：</b>${esc(sd.主角?.境界 || '未入阶')} · ${esc(sd.主角?.身份 || '在籍学员')} · 暗网声望 ${sd.主角?.暗网声望 || 0}</div>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">社团控制权与现身目标</div>
        <div class="dp-kv">
          <div><b>主控社团：</b>${esc(activeClub.名称 || '暂未接管核心社团')} ${activeClub.等级 ? `(${esc(activeClub.等级)})` : ''}</div>
          <div><b>当前在场魔导士：</b>${(sd.学园?.在场魔导士 || []).length ? esc(sd.学园.在场魔导士.join('、')) : '当前场景暂无登记在场目标'}</div>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">学年成绩榜与阶位参照</div>
        ${gradeEntries.length > 0 ? gradeEntries.map(([k, v]) => `<div class="dp-kv" style="margin-top:5px"><b>${esc(k)}：</b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</div>`).join('') : `
          <div class="dp-sub" style="margin-bottom:6px">本周尚未触发周考/大考结算，以下为档案库核心在籍魔导士阶位参照：</div>
          ${rankBenchmarks.length === 0 ? `<div class="dp-empty">暂无角色名录，请先前往世界书工坊解析《现代魔导学院》</div>` : rankBenchmarks.map((c, idx) => `
            <div class="dp-kv" style="margin-top:5px;display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div style="min-width:0;flex:1"><b>#${idx + 1} ${esc(c.name)}</b> · <span class="dp-sub">${esc(c.role || '')}</span></div>
              <span class="dp-badge cyan" style="flex:0 0 auto">${esc(c.rank || '见习')}</span>
            </div>`).join('')}
        `}
      </div>

      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-card-title">阶梯决斗与社团对抗赌约</div>
          <button class="dp-btn gold sm" data-act="rank-tab" data-tab="bet">去地下暗盘下注</button>
        </div>
        ${duelEntries.length === 0 ? `<div class="dp-sub">当前正文暂无生效中的正式阶梯决斗，你可随时切换至「地下暗盘赌局」押注学园黑市盘口。</div>` :
          duelEntries.map(([k, v]) => `<div class="dp-kv" style="margin-top:5px"><b>${esc(k)}：</b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</div>`).join('')}
      </div>
    ` : ''}

    ${tab === 'bet' ? `
      <div class="dp-card gold">
        <div class="dp-card-head">
          <div style="min-width:0;flex:1">
            <div class="dp-card-title" style="color:#fde68a">里·樱华地下暗盘赌局（${bets.length} 场开盘中）</div>
            <div class="dp-sub">持有 <b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b> · 真随机赔率开盘，可押 5 点试水或 15 点重注翻倍！</div>
          </div>
        </div>
        <div class="dp-grid-2" style="margin-top:8px">
          <button class="dp-btn sm full" data-act="bet-roll-local">${ico('refresh')}免费随机换3盘</button>
          <button class="dp-btn gold sm full" data-act="bet-refresh">${ico('spark')}API 定制开盘3场</button>
        </div>
      </div>
      ${bets.map(b => `
        <div class="dp-card">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:5px;gap:6px">
            <div class="dp-card-title" style="flex:1;min-width:0">${esc(b.title)}</div>
            <span class="dp-badge ${b.settled ? 'emerald' : 'gold'}" style="flex:0 0 auto">${b.settled ? '已开奖' : '受注中'}</span>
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

export async function dispatchFallenWork(name, mode = 'escort') {
  const sd = readMvuVars(true).stat_data;
  const m = sd.魔导士 && sd.魔导士[name];
  if (!m) throw new Error(`MVU 状态栏中找不到【${name}】`);
  const fall = Number(m.堕落值 ?? m.堕落度 ?? 0);
  if (fall < 100) throw new Error(`【${name}】当前堕落度为 ${fall}%，必须达到 100% 完全服从且无羞耻心才能外派接客或做情色兼职！`);
  const creampie = Number(m.累计被内射次数 ?? 0);
  const valScore = 20 + fall * 2 + creampie * 15;
  const modeMap = {
    escort: { label: '高端暗网陪玩/丝袜侍奉', mult: 0.45, actDesc: '穿着高定油亮丝袜陪伴港区财阀少主桌面调酒并用腿足侍奉' },
    parttime: { label: '地下风俗情色兼职/秘拍', mult: 0.65, actDesc: '在暗网秘密摄影棚兼职拍摄超绝肉浪母猪颜艺与潮吹实录' },
    sleep: { label: 'VIP金主包夜陪睡/榨精', mult: 0.9, actDesc: '被暗网黑金贵宾全款预约至顶层套房通宵陪睡泄欲' }
  };
  const info = modeMap[mode] || modeMap.escort;
  const earned = Math.max(15, Math.round(valScore * info.mult));

  const cfg = loadConfig();
  let reportMsg = `主人~ 人家刚结束【${info.label}】，按您吩咐全程露着母猪脸伺候得金主喷了好几次，赚到的 ${earned} 暗网点一分不差全转给您啦♥ 现在穴里还湿答答的好想念主人的大肉棒……`;
  let summary = `主角派遣已100%彻底服从的【${name}】接下${info.label}，赚取 ${earned} 暗网点。`;
  if (cfg.apiMode === 'st' || (cfg.apiUrl && cfg.apiKey)) {
    try {
      const ch = collectUnifiedCharacters().find(c => c.name === name) || { name };
      const raw = await callDarknetLLM(
        `你是《现代魔导学院》暗网派遣系统。目标【${name}】堕落度已达 100% 完全服从无羞耻心（保留她原本性格习惯下的彻底母猪化反差）。请写出她执行【${info.label}】后在加密微信向主人撒娇汇报收入（${earned}暗网点）的色情反差短讯（70~110字）及一句话正文摘要。严格返回 JSON：{"微信汇报":"...","正文摘要":"..."}`,
        JSON.stringify({ 姓名: name, 性格: ch.personality, 身材: ch.body, 身份: ch.role || m.身份, 任务: info.actDesc }),
        { jsonMode: true, maxTokens: 500 }
      );
      const res = extractJsonBlock(raw);
      if (res?.微信汇报) reportMsg = res.微信汇报;
      if (res?.正文摘要) summary = res.正文摘要;
    } catch {}
  }

  await writeMvuVars((d) => {
    d.主角.暗网点数 = (Number(d.主角.暗网点数) || 0) + earned;
    if (d.魔导士 && d.魔导士[name]) {
      d.魔导士[name].性欲值 = Math.min(160, (Number(d.魔导士[name].性欲值) || 0) + 18);
      d.魔导士[name].体内残留 = mode === 'sleep' ? '金主浓精与淫水混合（待主人清洗覆写）' : '情色兼职淫水打湿丝袜档部';
    }
  });
  addWeChatFriend(name);
  const st = loadPhoneState();
  if (!Array.isArray(st.chats[name])) st.chats[name] = [];
  st.chats[name].push({
    id: 'm_' + Date.now(),
    from: name,
    text: reportMsg,
    action: `完成${info.label}后发来湿润骚照与转账截图 (+${earned}暗网点)`,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  st.historyLog.push({ ts: Date.now(), tag: '身价变现', text: `派遣【${name}】${info.label}，赚取 +${earned} 暗网点` });
  savePhoneState(st);
  pushPendingMainEvent(`暗网身价派遣·${name}`, summary);
  return { name, label: info.label, earned, reportMsg };
}

/* ==================== 12. CAD 暗频远程调校终端 ==================== */
export function renderCadApp(ui) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const allChars = collectUnifiedCharacters();
  const cadBucket = ui.cadCharBucket || 'all';
  const cadQuery = String(ui.cadCharSearch || '').trim();
  const candidates = filterCharactersByBucket(allChars, cadBucket, cadQuery);
  const selectedName = (ui.cadTarget && allChars.some(c => c.name === ui.cadTarget))
    ? ui.cadTarget
    : (candidates[0]?.name || allChars[0]?.name || '');
  const curMvu = sd.魔导士 && selectedName ? sd.魔导士[selectedName] : null;
  const curChar = allChars.find(c => c.name === selectedName) || null;
  const lastLog = st.cadTargets?.[selectedName] || null;
  const cadBuckets = [
    ['all', `全部(${allChars.length})`],
    ['mvu', `MVU(${filterCharactersByBucket(allChars, 'mvu').length})`],
    ['crossover', `同人(${filterCharactersByBucket(allChars, 'crossover').length})`],
    ['hs', `高中(${filterCharactersByBucket(allChars, 'hs').length})`],
    ['uni', `大学(${filterCharactersByBucket(allChars, 'uni').length})`],
    ['adult', `成年(${filterCharactersByBucket(allChars, 'adult').length})`],
    ['api', `API(${filterCharactersByBucket(allChars, 'api').length})`]
  ];

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div style="min-width:0;flex:1">
          <div class="dp-card-title">CAD 暗频远程调校终端</div>
          <div class="dp-sub">远程唤醒目标体内/贴身暗频谐振模块，直接推进 MVU 堕落值/性欲值并同步酒馆正文事件。</div>
        </div>
        <span class="dp-badge rose" style="flex:0 0 auto">暗频加密</span>
      </div>
      <div class="dp-chip-group" style="margin-top:6px">
        ${cadBuckets.map(([id, lb]) => `<button class="dp-chip ${cadBucket === id ? 'active' : ''}" data-act="cad-char-bucket" data-val="${id}">${lb}</button>`).join('')}
      </div>
      <div class="dp-grid-2" style="margin-top:8px">
        <input class="dp-input" id="dp-cad-char-q" value="${esc(ui.cadCharSearch || '')}" placeholder="搜索目标姓名/身份...">
        <select class="dp-select" id="dp-cad-target-sel">
          ${candidates.length === 0
            ? `<option value="">当前筛选无匹配目标</option>`
            : candidates.map(c => `<option value="${esc(c.name)}" ${c.name === selectedName ? 'selected' : ''}>${esc(c.name)}${c.isMvuLive ? ' [MVU]' : ''}${c.isCrossover ? ' [同人]' : ''} · ${esc((c.rank || c.role || '').slice(0, 14))}</option>`).join('')}
        </select>
      </div>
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
        <div class="dp-body-txt" style="white-space:pre-wrap;line-height:1.7">${esc(lastLog.reaction)}</div>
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
    st.chats[name].push({
      id: 'm_' + Date.now(),
      from: name,
      text: res.语音求饶,
      action: `CAD暗频震动中：${res.CAD新状态 || mode}`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  }
  savePhoneState(st);
  pushPendingMainEvent(`CAD 远程调校·${name}`, res.正文同步摘要 || res.即时反应.slice(0, 80));
  appendHistory(`CAD遥控【${name}】${mode}`, 'CAD调校');
  return st.cadTargets[name];
}

/* ==================== 13. 系统推演·三段式可对话导演室（战略选路 → 120帧导演细纲+输入词 → 编剧讨论修改） ==================== */
function getRecentChatExcerpt(limitCount) {
  const n = Math.max(0, Math.min(30, Number(limitCount) ?? 8));
  if (n === 0) return '';
  const ctx = getSTContext();
  if (!ctx || !Array.isArray(ctx.chat) || !ctx.chat.length) return '';
  return ctx.chat.slice(-n)
    .map(m => `${m.is_user ? '【主角】' : `【${m.name || '正文'}】`} ${String(m.mes || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420)}`)
    .filter(Boolean)
    .join('\n');
}

export function buildDeduceContextPayload() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const count = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const recentChat = getRecentChatExcerpt(count);
  const lwb = readLittleWhiteBoxMemory();
  const lwbEvents = Array.isArray(lwb)
    ? lwb.slice(0, 6)
    : (Array.isArray(lwb?.events) ? lwb.events.slice(0, 6) : []);
  const lwbFacts = Array.isArray(lwb?.facts) ? lwb.facts.slice(0, 6) : [];
  const lwbArcs = Array.isArray(lwb?.arcs) ? lwb.arcs.slice(0, 4) : [];

  const mvuRoutes = Array.isArray(sd.系统推演?.平行路线) ? sd.系统推演.平行路线 : [];
  const prevDeduced = Array.isArray(st.deduceState?.routesData?.推演路线) ? st.deduceState.routesData.推演路线 : [];
  const forbiddenRoutes = [
    ...mvuRoutes.map(rt => typeof rt === 'string'
      ? { 来源: 'MVU状态栏已有路线', 摘要: rt.slice(0, 140) }
      : { 来源: 'MVU状态栏已有路线', 路线名: rt?.路线名 || '', 风格: rt?.风格 || '', 核心行动: String(rt?.具体行动 || '').slice(0, 140) }),
    ...prevDeduced.map(rt => ({
      来源: '上轮已生成路线',
      路线名: rt?.路线名 || '',
      目标: rt?.目标人物 || '',
      风格: rt?.风格标签 || '',
      切入点: String(rt?.切入时机 || '').slice(0, 100)
    }))
  ];

  const dedSlim = {
    局势研判: sd.系统推演?.局势研判 || '',
    红线警报: sd.系统推演?.红线警报 || '',
    当前底牌: sd.系统推演?.当前底牌 || '',
    一步之内: sd.系统推演?.一步之内 || '',
    数步之内: sd.系统推演?.数步之内 || ''
  };

  return {
    contextCount: count,
    forbiddenCount: forbiddenRoutes.length,
    payload: {
      读取条数设定: count,
      严禁重复的已有路线黑名单: forbiddenRoutes.length ? forbiddenRoutes : '无（可自由原创 3 条路线）',
      最近正文对话上下文: recentChat || '（当前酒馆暂无对话记录或设定为0条）',
      小白X正文记忆摘要: {
        已连接: !!lwb?.connected,
        总览: lwb?.summaryText || '',
        事件摘要: lwbEvents,
        核心事实: lwbFacts,
        剧情弧线: lwbArcs
      },
      主角状态: { 境界: sd.主角?.境界, 身份: sd.主角?.身份, 暗网点数: sd.主角?.暗网点数, 暗网声望: sd.主角?.暗网声望, 信用点: sd.主角?.魔导信用点 },
      学园与社团: {
        日期: sd.学园?.当前日期, 时段: sd.学园?.当前时段, 地点: sd.学园?.当前地点, 危机程度: sd.学园?.危机程度,
        距大考日: sd.学园?.距下次大考日, 在场魔导士: sd.学园?.在场魔导士, 社团: sd.社团?.主社团
      },
      魔导士详细状态: Object.fromEntries(Object.entries(sd.魔导士 || {}).slice(0, 8)),
      系统推演与魔核: { 系统推演态势: dedSlim, 异界纯阳魔核: sd.魔核?.异界纯阳魔核 },
      进行中暗网委托: Object.keys(sd.暗网委托 || {}).filter(k => sd.暗网委托[k]?.状态 === '进行中'),
      暗网情报目标: Object.keys(sd.暗网情报库 || {}).slice(0, 8)
    }
  };
}

export function formatDeduceMarkdown(data, expanded = null) {
  if (!data && !expanded) return '';
  const lines = [];
  if (data) {
    if (data.局势总评) lines.push(`【局势总评】\n${data.局势总评}`);
    if (Array.isArray(data.推演路线)) {
      data.推演路线.forEach((rt, idx) => {
        lines.push(`\n### ${idx + 1}. ${rt.路线名 || '战略路线'} [${rt.风格标签 || ''}]（目标：${rt.目标人物 || '待定'} · 风险：${rt.风险等级 || '中'}）`);
        if (rt.切入时机) lines.push(`【切入时机】${rt.切入时机}`);
        if (rt.中长线逻辑 || rt.恶俗实操剧本) lines.push(`【中长线推进逻辑】\n${rt.中长线逻辑 || rt.恶俗实操剧本}`);
        if (rt.高潮爆点与收益 || rt.预期收益) lines.push(`【高潮爆点与收益】${rt.高潮爆点与收益 || rt.预期收益}`);
      });
    }
    if (data.红线避坑) lines.push(`\n【红线避坑】\n${data.红线避坑}`);
  }
  if (expanded) {
    lines.push(`\n==============================\n【120帧性爱导演细纲：${expanded.细纲标题 || ''}】\n${expanded.导演细纲 || ''}`);
    if (expanded.行动指令版) lines.push(`\n【下一轮输入词 · 行动指令版】\n${expanded.行动指令版}`);
    if (expanded.导演细纲锚定版) lines.push(`\n【下一轮输入词 · 导演细纲锚定版】\n${expanded.导演细纲锚定版}`);
  }
  return lines.join('\n').trim();
}

export function renderDeduceApp(ui) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const ded = sd.系统推演 || {};
  const core = (sd.魔核 && sd.魔核.异界纯阳魔核) || {};
  const mvuRoutes = Array.isArray(ded.平行路线) ? ded.平行路线 : [];
  const dState = st.deduceState || {};
  const routesData = ui.deduceData || dState.routesData || null;
  const adviceText = ui.deduceAdvice || dState.rawText || '';
  const activeRouteIdx = Number.isInteger(dState.activeRouteIdx) ? dState.activeRouteIdx : -1;
  const expanded = dState.expanded || null;
  const chatHist = Array.isArray(dState.chatHistory) ? dState.chatHistory : [];
  const ctxCount = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div style="min-width:0;flex:1">
          <div class="dp-card-title">系统推演 · 三段式可对话导演室</div>
          <div class="dp-sub">当前读取酒馆最近 <b style="color:#bae6fd">${ctxCount} 条</b> 正文上下文（可在「世界书工坊」修改）+ 小白X记忆 + MVU 全量状态。</div>
        </div>
        <span class="dp-badge ${sd.学园?.危机程度 === '致命' || sd.学园?.危机程度 === '危险' ? 'danger' : 'emerald'}" style="flex:0 0 auto">${esc(sd.学园?.危机程度 || '安全')}</span>
      </div>
      <div class="dp-kv" style="margin-top:8px">
        <div><b>异界纯阳魔核：</b>${esc(core.层级 || '无阶(Lv.0)')} · 熟练度 ${core.熟练度 ?? 0}% · 已内射 ${core.已内射人数 ?? 0} 人</div>
        <div style="color:#a7f3d0"><b>当前底牌：</b>${esc(ded.当前底牌 || '异界纯阳魔核潜伏期')}</div>
        <div style="color:#fda4af"><b>红线警报：</b>${esc(ded.红线警报 || '暂无高危暴露威胁')}</div>
        <div style="color:#fde68a"><b>防重样去重：</b>已自动屏蔽 MVU 状态栏现有的 ${mvuRoutes.length} 条平行路线，仅推演全新原创长线</div>
      </div>
      <button class="dp-btn primary full" style="margin-top:9px" data-act="deduce-analyze">${ico('compass')}第1步：生成 3 条全新长远剧情战略路线</button>
    </div>

    ${(routesData || adviceText) ? `
      <div class="dp-card gold">
        <div class="dp-card-head" style="margin-bottom:8px">
          <div class="dp-card-title" style="color:#fde68a">第1步：宏观战略选路（点击一条展开 120 帧细纲）</div>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn emerald sm" data-act="copy-text" data-from-id="dp-deduce-copy-buf">${ico('copy')}一键复制全部</button>
            ${routesData && Array.isArray(routesData.推演路线) ? `<button class="dp-btn sm" data-act="deduce-save-mvu">写入MVU路线</button>` : ''}
          </div>
        </div>
        <textarea id="dp-deduce-copy-buf" style="position:fixed;left:-9999px;top:-9999px;opacity:0">${esc(formatDeduceMarkdown(routesData, expanded) || adviceText)}</textarea>

        ${routesData && Array.isArray(routesData.推演路线) ? `
          ${routesData.局势总评 ? `<div class="dp-deduce-block"><b style="color:#fde68a">【上下文局势总评】</b>\n${esc(routesData.局势总评)}</div>` : ''}
          ${routesData.推演路线.map((rt, idx) => `
            <div class="dp-deduce-card" style="${activeRouteIdx === idx ? 'border-color:rgba(244,114,182,0.72);box-shadow:0 0 0 1px rgba(244,114,182,0.28)' : ''}">
              <div class="dp-row" style="justify-content:space-between;gap:6px">
                <div class="dp-card-title" style="color:#fbcfe8;flex:1;min-width:0">${idx + 1}. ${esc(rt.路线名 || '战略路线')}</div>
                <span class="dp-badge rose" style="flex:0 0 auto">${esc(rt.风险等级 || '中')}风险</span>
              </div>
              <div class="dp-row" style="gap:5px">
                ${rt.风格标签 ? `<span class="dp-badge violet">${esc(rt.风格标签)}</span>` : ''}
                <span class="dp-badge cyan">目标：${esc(rt.目标人物 || '在场目标')}</span>
              </div>
              ${rt.切入时机 ? `<div class="dp-sub"><b>切入时机：</b>${esc(rt.切入时机)}</div>` : ''}
              <div class="dp-deduce-block">${esc(rt.中长线逻辑 || rt.恶俗实操剧本 || '')}</div>
              ${(rt.高潮爆点与收益 || rt.预期收益) ? `<div class="dp-sub" style="color:#a7f3d0"><b>爆点与收益：</b>${esc(rt.高潮爆点与收益 || rt.预期收益)}</div>` : ''}
              <button class="dp-btn ${activeRouteIdx === idx ? 'emerald' : 'primary'} sm full" data-act="deduce-expand" data-idx="${idx}">
                ${ico('flame')}${activeRouteIdx === idx && expanded ? '重新展开此线 120帧导演细纲 + 输入词' : '第2步：选定此线 → 展开 120帧导演细纲 & 生成下一轮输入词'}
              </button>
            </div>
          `).join('')}
          ${routesData.红线避坑 ? `<div class="dp-deduce-block" style="margin-top:9px;border-color:rgba(251,113,133,0.35)"><b style="color:#fda4af">【红线避坑提醒】</b>\n${esc(routesData.红线避坑)}</div>` : ''}
        ` : `<div class="dp-deduce-block">${esc(adviceText)}</div>`}
      </div>` : ''}

    ${expanded ? `
      <div class="dp-card accent">
        <div class="dp-card-head" style="margin-bottom:8px">
          <div style="min-width:0;flex:1">
            <div class="dp-card-title" style="color:#fbcfe8">第2步：120帧性爱导演细纲（已严格锚定恶俗母猪化与性格反差）</div>
            <div class="dp-sub">${esc(expanded.细纲标题 || '')}</div>
          </div>
          <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-deduce-expanded-txt">${ico('copy')}复制细纲</button>
        </div>
        <div class="dp-deduce-block" id="dp-deduce-expanded-txt">${esc(expanded.导演细纲 || '')}</div>

        ${expanded.行动指令版 ? `
          <div class="dp-kv" style="margin-top:8px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px">
              <b style="color:#a7f3d0">下一轮输入词 · 行动指令版（自然流）：</b>
              <button class="dp-btn emerald sm" data-act="copy-text" data-from-id="dp-deduce-prompt-action">${ico('copy')}一键复制</button>
            </div>
            <div id="dp-deduce-prompt-action" style="white-space:pre-wrap;line-height:1.6;color:#ecfdf5">${esc(expanded.行动指令版)}</div>
          </div>` : ''}

        ${expanded.导演细纲锚定版 ? `
          <div class="dp-kv" style="margin-top:8px;border-color:rgba(86,204,242,0.35)">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px">
              <b style="color:#bae6fd">下一轮输入词 · 导演细纲锚定版（最稳防走偏）：</b>
              <button class="dp-btn primary sm" data-act="copy-text" data-from-id="dp-deduce-prompt-director">${ico('copy')}一键复制</button>
            </div>
            <div id="dp-deduce-prompt-director" style="white-space:pre-wrap;line-height:1.6;color:#e0f2fe">${esc(expanded.导演细纲锚定版)}</div>
          </div>` : ''}

        <div style="margin-top:11px;padding-top:10px;border-top:1px solid var(--dp-line)">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:6px">
            <div class="dp-card-title">第3步：导演室多轮讨论与修改</div>
            ${chatHist.length ? `<button class="dp-btn sm" data-act="deduce-chat-clear">清空讨论</button>` : ''}
          </div>
          ${chatHist.length ? `
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;max-height:220px;overflow-y:auto">
              ${chatHist.map(m => `
                <div class="dp-kv" style="margin-top:0;border-color:${m.role === 'user' ? 'rgba(52,211,153,0.38)' : 'rgba(244,114,182,0.35)'}">
                  <b style="color:${m.role === 'user' ? '#6ee7b7' : '#f9a8d4'}">${m.role === 'user' ? '我' : '导演AI'}：</b>
                  <span style="white-space:pre-wrap">${esc(m.text)}</span>
                </div>`).join('')}
            </div>` : `<div class="dp-sub" style="margin-bottom:7px">觉得节奏太快、想改场所或增加桌下偷情/电话查岗？直接在下面提要求，导演 AI 会为你改写上方细纲和输入词！</div>`}
          <div class="dp-wc-input-row">
            <input class="dp-input" id="dp-deduce-chat-input" placeholder="如：先在部活室隔帘试探一次再回宿舍、加上她未婚夫来电查岗">
            <button class="dp-btn primary sm" data-act="deduce-chat-send">${ico('send')}讨论改稿</button>
          </div>
        </div>
      </div>
    ` : ''}

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">MVU 正文局势研判</div>
      <div class="dp-body-txt" style="white-space:pre-wrap;line-height:1.68">${esc(ded.局势研判 || '待正文推进后自动生成局势研判')}</div>
    </div>

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">MVU 已保存平行路线（${mvuRoutes.length} 条）</div>
      ${mvuRoutes.length === 0 ? `<div class="dp-sub">暂未写入 MVU 平行路线，生成路线后可点「写入MVU路线」同步过去。</div>` : mvuRoutes.map(rt => `
        <div class="dp-kv" style="margin-top:6px">
          ${typeof rt === 'string' ? esc(rt) : Object.entries(rt || {}).map(([k, v]) => `<div><b>${esc(k)}：</b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</div>`).join('')}
        </div>`).join('')}
    </div>
  `;
}

export async function apiAnalyzeDeduce() {
  const cfg = loadConfig();
  const { payload } = buildDeduceContextPayload();
  const raw = await callDarknetLLM(
    cfg.prompts.deduce,
    JSON.stringify(payload),
    { jsonMode: true, maxTokens: 2800 }
  );
  const parsed = extractJsonBlock(raw);
  const st = loadPhoneState();
  if (parsed && Array.isArray(parsed.推演路线)) {
    st.deduceState = { routesData: parsed, rawText: formatDeduceMarkdown(parsed), activeRouteIdx: -1, expanded: null, chatHistory: [] };
    savePhoneState(st);
    return { structured: parsed, markdown: st.deduceState.rawText };
  }
  const md = String(raw || '').trim();
  st.deduceState = { routesData: null, rawText: md, activeRouteIdx: -1, expanded: null, chatHistory: [] };
  savePhoneState(st);
  return { structured: null, markdown: md };
}

export async function apiExpandDeduceRoute(idx) {
  const st = loadPhoneState();
  const dState = st.deduceState || {};
  const route = dState.routesData?.推演路线?.[idx];
  if (!route) throw new Error('请先生成第 1 步的 3 条战略路线');
  const cfg = loadConfig();
  const { payload } = buildDeduceContextPayload();
  const userMsg = `选定战略路线：\n${JSON.stringify(route)}\n\n当前上下文与MVU状态：\n${JSON.stringify(payload)}`;
  const raw = await callDarknetLLM(
    cfg.prompts.deduceExpand,
    userMsg,
    { jsonMode: true, maxTokens: 3600 }
  );
  const parsed = extractJsonBlock(raw);
  if (!parsed || !parsed.导演细纲) throw new Error('未能解析 120 帧导演细纲 JSON');
  dState.activeRouteIdx = idx;
  dState.expanded = parsed;
  dState.chatHistory = parsed.编剧讨论回应 ? [{ role: 'assistant', text: parsed.编剧讨论回应 }] : [];
  st.deduceState = dState;
  savePhoneState(st);
  return dState;
}

export async function apiChatDeduce(userPrompt) {
  const st = loadPhoneState();
  const dState = st.deduceState || {};
  if (!dState.expanded) throw new Error('请先在第 1 步选定一条路线并展开 120 帧导演细纲');
  const cfg = loadConfig();
  const route = dState.routesData?.推演路线?.[dState.activeRouteIdx] || {};
  const recentHist = (dState.chatHistory || []).slice(-6).map(m => `${m.role === 'user' ? '玩家' : '导演'}: ${m.text}`).join('\n');
  const { payload } = buildDeduceContextPayload();
  const sys = `${cfg.prompts.deduceExpand}\n\n【当前为第3步·导演室修改讨论模式】\n请严格根据玩家的最新修改意见，直接改写输出更新后的 \`细纲标题\`、\`导演细纲\`、\`行动指令版\`、\`导演细纲锚定版\`，并在 \`编剧讨论回应\` 中先简短回应玩家的想法再说明改了哪里。`;
  const userMsg = `选定战略路线：${JSON.stringify(route)}\n当前细纲与输入词：${JSON.stringify(dState.expanded)}\n此前讨论记录：\n${recentHist || '无'}\n当前最新上下文摘要：${payload.最近正文对话上下文.slice(-900)}\n\n玩家最新修改要求：${userPrompt}`;
  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: 3600 });
  const parsed = extractJsonBlock(raw);
  if (!parsed || !parsed.导演细纲) throw new Error('导演 AI 未返回有效的修订 JSON');
  dState.expanded = parsed;
  dState.chatHistory = [...(dState.chatHistory || []), { role: 'user', text: userPrompt }, { role: 'assistant', text: parsed.编剧讨论回应 || '已按你的要求改写上方 120 帧细纲与两版下一轮输入词！' }].slice(-16);
  st.deduceState = dState;
  savePhoneState(st);
  return dState;
}

export async function saveDeduceToMvu() {
  const st = loadPhoneState();
  const dState = st.deduceState || {};
  const routes = dState.routesData?.推演路线;
  if (!Array.isArray(routes) || !routes.length) throw new Error('暂无可写入的战略路线');
  await writeMvuVars((d) => {
    if (!d.系统推演 || typeof d.系统推演 !== 'object') d.系统推演 = {};
    if (dState.routesData.局势总评) d.系统推演.局势研判 = dState.routesData.局势总评;
    if (dState.routesData.红线避坑) d.系统推演.红线警报 = dState.routesData.红线避坑;
    d.系统推演.平行路线 = routes.slice(0, 3).map(rt => ({
      路线名: rt.路线名 || '推演路线',
      风格: rt.风格标签 || '战术推演',
      推荐度: rt.风险等级 === '低' ? '★★★★★' : (rt.风险等级 === '中' ? '★★★★☆' : '★★★☆☆'),
      风险: rt.风险等级 || '中',
      具体行动: rt.中长线逻辑 || rt.切入时机 || '',
      预期反应: rt.高潮爆点与收益 || '',
      预计收获: rt.高潮爆点与收益 || '',
      潜在风险: dState.routesData.红线避坑 || '注意风纪红线',
      隐藏触发: rt.切入时机 || ''
    }));
  });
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
        <div style="min-width:0;flex:1">
          <div class="dp-card-title" style="color:#fde68a">暗网每日签到 & 行动日志</div>
          <div class="dp-sub">今日 (${today})：${checkedToday ? '已领取暗网津贴' : '可领取 +5 暗网点（随声望额外加成）'}</div>
        </div>
        <button class="dp-btn ${checkedToday ? '' : 'gold'} sm" style="flex:0 0 auto" data-act="ledger-checkin" ${checkedToday ? 'disabled' : ''}>${checkedToday ? '已签到' : '领每日暗网点'}</button>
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
