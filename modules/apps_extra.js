// High-Value DarkPhone Apps: Underground Rankings & Betting, CAD Remote Shock Terminal, System Deduction Quick Panel, Daily Check-In & Ledger

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, pushPendingMainEvent, addWeChatFriend
} from './storage.js';
import { readMvuVars, writeMvuVars, getSTContext } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';
import { callDarknetLLM, streamDarknetLLM, extractJsonBlock } from './llm.js';
import { cryptoRandomFloat, findWorldbookRuleExcerpts } from './worldbook.js';
import { collectUnifiedCharacters, filterCharactersByBucket, avatarHtml } from './apps_archive.js';
import { MARKET_CATALOG, getIntelRelatedProfiles, getIntelThreePersonProgress, inferIntelPurchaseCost } from './apps_darknet.js';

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
export function computeCharacterValuation({ rank = '', raceLabel = '', body = '', cup = '', hipLv = 0, bodyTemplate = '', role = '', faceHair = '', fall = 0, creampie = 0, cad = '' } = {}) {
  const rankStr = String(rank || '');
  let rankBase = 30;
  let rankMult = 1.0;
  let rankLabel = '未入阶';
  if (/五阶|圣域|理事长/.test(rankStr)) { rankBase = 480; rankMult = 3.2; rankLabel = '五阶圣域'; }
  else if (/四阶|大魔导|理事/.test(rankStr)) { rankBase = 280; rankMult = 2.4; rankLabel = '四阶大魔导'; }
  else if (/三阶/.test(rankStr)) { rankBase = 160; rankMult = 1.85; rankLabel = '三阶魔导士'; }
  else if (/二阶/.test(rankStr)) { rankBase = 95; rankMult = 1.45; rankLabel = '二阶魔导士'; }
  else if (/一阶/.test(rankStr)) { rankBase = 55; rankMult = 1.2; rankLabel = '一阶魔导士'; }

  const rl = String(raceLabel || '').trim();
  const explicitBloodM = String(faceHair || '').match(/血统[:：]\s*([^·｜|\n]+)/);
  const bloodSeg = explicitBloodM ? explicitBloodM[1].trim() : '';
  const primaryRace = (rl && !/^(?:世界书在籍角色|世界书内置角色|未知|无)$/.test(rl)) ? rl : bloodSeg;
  const LOCAL_RACE_RE = /本土和风|本土居民|纯血大和|纯日本|纯和风|大和民族|东亚人|日本人|^和风$|^本土$|^东亚$/;
  const FOREIGN_RACE_RE = /北欧|日耳曼|东欧|斯拉夫|俄罗斯|俄裔|地中海|南欧|拉美|巴西|拉丁|南美|欧美|欧陆|白人|黑皮|棕皮|黑曜系|中东|阿拉伯|波斯|印度|东南亚|洋马|混血|跨国|日欧|外籍|异域|外国人|caucasian|slavic|mediterranean|latina|ebony|hafu|eurasian/i;
  const FOREIGN_ROLE_RE = /国际交换生|国际联合培养留学生|外籍归国|外籍定居|外籍特聘|驻日外交官|跨国财团驻日|异域超模|异域/;
  let isForeign = false;
  if (primaryRace) {
    isForeign = !LOCAL_RACE_RE.test(primaryRace) && FOREIGN_RACE_RE.test(primaryRace);
  } else {
    isForeign = FOREIGN_ROLE_RE.test(String(role || '')) || FOREIGN_RACE_RE.test(String(role || ''));
  }
  const raceMult = isForeign ? 1.5 : 1.0;

  const bodyHay = `${body || ''} ${bodyTemplate || ''} ${cup ? cup + '杯' : ''}`;
  // Cup & hip tier
  const cupMatch = String(cup || '').toUpperCase() || (bodyHay.match(/\b([D-P])\s*(?:杯|罩杯|\))/i)?.[1] || '').toUpperCase();
  const cupScoreMap = { D: 0.04, E: 0.08, F: 0.14, G: 0.2, H: 0.28, I: 0.36, J: 0.44, K: 0.52, L: 0.6, M: 0.68, N: 0.74, O: 0.8, P: 0.85 };
  let bodyBonus = cupScoreMap[cupMatch] || 0;
  const hipNum = Number(hipLv) || Number((bodyHay.match(/(\d)\s*级臀/) || [])[1]) || 0;
  if (hipNum >= 6) bodyBonus += 0.32;
  else if (hipNum >= 5) bodyBonus += 0.24;
  else if (hipNum >= 4) bodyBonus += 0.16;
  else if (hipNum >= 3) bodyBonus += 0.08;

  let bodyTag = '';
  if (/核弹|巨乳爆臀|超绝丰腴|魔鬼沙漏|榨精/.test(bodyHay)) { bodyBonus += 0.22; bodyTag = '核弹沙漏'; }
  else if (/丰腴|肉弹|蜜桃|爆乳|肥臀|丰满/.test(bodyHay)) { bodyBonus += 0.15; bodyTag = '丰腴肉弹'; }
  else if (/高挑|模特|长腿|御姐/.test(bodyHay)) { bodyBonus += 0.12; bodyTag = '高挑超模'; }
  else if (/萝莉|娇小|合法/.test(bodyHay)) { bodyBonus += 0.14; bodyTag = '娇小反差'; }
  else if (/运动|小麦|紧致|蜜桃臀/.test(bodyHay)) { bodyBonus += 0.12; bodyTag = '紧致健美'; }
  else if (cupMatch || hipNum) { bodyTag = `${cupMatch || ''}${cupMatch ? '杯' : ''}${hipNum ? `/${hipNum}级臀` : ''}`; }
  const bodyMult = Number((1 + Math.min(1.15, bodyBonus)).toFixed(2));

  const innateVal = Math.round(rankBase * raceMult * bodyMult);
  const cadBonus = cad && !/未植入|无/.test(String(cad)) ? 35 : 0;
  const trainBonus = Math.round((Number(fall) * 2.5 + Number(creampie) * 18 + cadBonus) * rankMult * (isForeign ? 1.2 : 1));
  const totalVal = innateVal + trainBonus;

  const tags = [
    `${rankLabel} 底${rankBase}×${rankMult}`,
    isForeign ? '异域人种×1.5' : '东亚/本土×1.0',
    `体型×${bodyMult}${bodyTag ? `(${bodyTag})` : ''}`
  ];
  return { totalVal, innateVal, trainBonus, rankBase, rankMult, raceMult, bodyMult, isForeign, tags };
}

export function renderRankingsApp(ui) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const tab = ui.rankTab || 'fall'; // 'fall' | 'power' | 'bet'
  const allChars = collectUnifiedCharacters();
  const charByName = new Map(allChars.map(c => [c.name, c]));
  const mages = Object.entries(sd.魔导士 || {}).map(([name, m]) => {
    const arc = charByName.get(name) || {};
    const rank = m?.魔导阶级 || m?.阶级 || arc.rank || '未定阶';
    const fall = Number(m?.堕落值 ?? m?.堕落度 ?? 0);
    const lust = Number(m?.性欲值 ?? 0);
    const creampie = Number(m?.累计被内射次数 ?? 0);
    const cad = m?.CAD后门状态 || '未植入';
    const cup = m?.体型?.罩杯 || arc.cup || '';
    const hipLv = m?.体型?.臀级 || arc.hipLv || 0;
    const bodyStr = [m?.体型?.身高cm ? `${m.体型.身高cm}cm` : '', m?.体型?.三围 || '', cup ? `${cup}杯` : '', hipLv ? `${hipLv}级臀` : '', m?.体型?.模板 || '', arc.body || ''].filter(Boolean).join(' ');
    const valInfo = computeCharacterValuation({
      rank,
      raceLabel: m?.血统人种 || arc.raceLabel || '',
      body: bodyStr,
      cup,
      hipLv,
      bodyTemplate: m?.体型?.模板 || arc.bodyTemplate || '',
      role: m?.身份 || arc.role || '',
      faceHair: arc.faceHair || '',
      fall,
      creampie,
      cad
    });
    return {
      name,
      rank,
      fall,
      lust,
      creampie,
      stage: m?.堕落阶段 || m?.面具状态 || '待开发',
      cad,
      cups: cup ? `${cup}/${hipLv || 3}` : (m?.身材 || ''),
      valInfo
    };
  });
  const mvuSet = new Set(mages.map(m => m.name));
  const archivePreview = allChars
    .filter(c => !mvuSet.has(c.name))
    .map((c) => {
      const valInfo = computeCharacterValuation({
        rank: c.rank || '',
        raceLabel: c.raceLabel || '',
        body: c.body || '',
        cup: c.cup || '',
        hipLv: c.hipLv || 0,
        bodyTemplate: c.bodyTemplate || '',
        role: c.role || '',
        faceHair: c.faceHair || ''
      });
      return { name: c.name, rank: c.rank || '在籍人员', role: c.role || c.sources.join(' · '), body: c.body || '', estVal: valInfo.innateVal, valInfo, avatarId: c.avatarId || '' };
    })
    .sort((a, b) => b.estVal - a.estVal)
    .slice(0, 16);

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
        <div class="dp-sub" style="margin-top:4px;line-height:1.6">
          <b style="color:#fbcfe8">全新分层身价公式：</b><br>
          ① <b>天生基础身价</b> = 魔导阶级底价（未入阶30 / 一阶55 / 二阶95 / 三阶160 / 四阶280 / 五阶480）× <b>人种倍率</b>（外国人种/异域混血 <b>×1.5</b>）× <b>体型加成</b>（罩杯 D~P + 臀级 3~6 + 肉弹/沙漏/超模/娇小反差词条）；<br>
          ② <b>调教增值</b> = (堕落%×2.5 + 内射×18 + CAD后门35) × 阶级倍率（×1.0~×3.2）× 异域溢价。阶级越高、越稀缺、越熟透，身价暴涨越夸张！
        </div>
      </div>

      ${mages.length > 0 ? `
        <div class="dp-sub" style="margin:6px 2px 6px;font-weight:700;color:#6ee7b7">● MVU 状态栏在册目标实时身价（${mages.length} 人）</div>
        ${mages.sort((a, b) => b.valInfo.totalVal - a.valInfo.totalVal).map((m, idx) => {
          const valScore = m.valInfo.totalVal;
          return `
          <div class="dp-card">
            <div class="dp-row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:nowrap">
              <div class="dp-row" style="gap:8px;min-width:0;flex:1;flex-wrap:nowrap">
                <span class="dp-badge ${idx === 0 ? 'gold' : (idx < 3 ? 'rose' : '')}">#${idx + 1}</span>
                <div style="min-width:0;flex:1">
                  <div class="dp-card-title">${esc(m.name)} <span class="dp-sub">(${esc(m.rank)})</span></div>
                  <div class="dp-sub">堕落 ${m.fall}% · 性欲 ${m.lust} · 内射 ${m.creampie}次 · ${esc(m.stage)}</div>
                  <div class="dp-row" style="gap:4px;margin-top:4px">
                    ${m.valInfo.tags.map((tg, ti) => `<span class="dp-badge ${ti === 1 && m.valInfo.isForeign ? 'rose' : (ti === 0 ? 'cyan' : 'violet')}" style="font-size:9.5px">${esc(tg)}</span>`).join('')}
                    <span class="dp-badge" style="font-size:9.5px">天生${m.valInfo.innateVal} + 调教${m.valInfo.trainBonus}</span>
                  </div>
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
              <div class="dp-sub" style="margin-top:6px;color:#94a3b8">${ico('lock')} 堕落度 ${m.fall}% / 100%（需达到 100% 完全服从零羞耻后，方可派往暗网陪玩、情色兼职或陪睡创收）</div>
            `}
          </div>`;
        }).join('')}
      ` : `
        <div class="dp-card">
          <div class="dp-card-title" style="margin-bottom:4px">当前 MVU 状态栏尚无已建档目标</div>
          <div class="dp-sub">下方已为你列出档案库/世界书名录的<b>「天生初始身价排行」</b>（按魔导阶级×异域人种×体型实时估值），点击「建档入MVU」即可纳入实时堕落追踪！</div>
        </div>
      `}

      ${archivePreview.length > 0 ? `
        <div class="dp-sub" style="margin:8px 2px 6px;font-weight:700;color:#fde68a">● 暗网候选未开发目标·天生身价估值（${archivePreview.length} 人 · 按高到低排序）</div>
        ${archivePreview.map((c) => `
          <div class="dp-card">
            <div class="dp-row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:nowrap">
              <div class="dp-row" style="gap:8px;min-width:0;flex:1;flex-wrap:nowrap">
                ${avatarHtml(c.name, c.avatarId, 'sm')}
                <div style="min-width:0;flex:1">
                  <div class="dp-card-title">${esc(c.name)} <span class="dp-sub">(${esc(c.rank)})</span></div>
                  <div class="dp-sub">${esc(c.role)}${c.body ? ` · ${esc(c.body)}` : ''}</div>
                  <div class="dp-row" style="gap:4px;margin-top:3px">
                    ${c.valInfo.tags.map((tg, ti) => `<span class="dp-badge ${ti === 1 && c.valInfo.isForeign ? 'rose' : (ti === 0 ? 'cyan' : 'violet')}" style="font-size:9.5px">${esc(tg)}</span>`).join('')}
                  </div>
                </div>
              </div>
              <span class="dp-badge gold" style="flex:0 0 auto">天生价 ${c.estVal}点</span>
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
  const arc = collectUnifiedCharacters().find(c => c.name === name) || {};
  const cup = m?.体型?.罩杯 || arc.cup || '';
  const hipLv = m?.体型?.臀级 || arc.hipLv || 0;
  const bodyStr = [m?.体型?.身高cm ? `${m.体型.身高cm}cm` : '', m?.体型?.三围 || '', cup ? `${cup}杯` : '', hipLv ? `${hipLv}级臀` : '', m?.体型?.模板 || '', arc.body || ''].filter(Boolean).join(' ');
  const valScore = computeCharacterValuation({
    rank: m?.魔导阶级 || m?.阶级 || arc.rank || '',
    raceLabel: m?.血统人种 || arc.raceLabel || '',
    body: bodyStr,
    cup,
    hipLv,
    bodyTemplate: m?.体型?.模板 || arc.bodyTemplate || '',
    role: m?.身份 || arc.role || '',
    faceHair: arc.faceHair || '',
    fall,
    creampie,
    cad: m?.CAD后门状态 || ''
  }).totalVal;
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
export const TOY_RIG_SLOTS = [
  { id: 'clit', label: 'CAD暗频跳蛋(花核)', defaultWave: '脉冲' },
  { id: 'nipple', label: '磁吸震动乳夹(双乳)', defaultWave: '持续' },
  { id: 'vagina', label: '伸缩榨精棒(花穴)', defaultWave: '潮汐' },
  { id: 'anal', label: '狐尾遥控肛塞(后庭)', defaultWave: '随机' }
];
const TOY_WAVES = ['持续', '脉冲', '潮汐', '随机', '爆震'];

export function getCharacterToyRig(name, stArg = null) {
  const st = stArg || loadPhoneState();
  const raw = (st.cadRigs && st.cadRigs[name]) || {};
  const rawMap = new Map((Array.isArray(raw.slots) ? raw.slots : []).map(s => [s.id, s]));
  const slots = TOY_RIG_SLOTS.map(def => {
    const prev = rawMap.get(def.id) || {};
    return {
      id: def.id,
      label: def.label,
      on: !!prev.on,
      level: Math.max(0, Math.min(5, Number(prev.level) || 0)),
      wave: TOY_WAVES.includes(prev.wave) ? prev.wave : def.defaultWave
    };
  });
  return { active: !!raw.active, note: String(raw.note || ''), slots, updatedAt: raw.updatedAt || 0 };
}

export function updateCharacterToyRig(name, mutatorFn) {
  const n = String(name || '').trim();
  if (!n) return null;
  const st = loadPhoneState();
  if (!st.cadRigs || typeof st.cadRigs !== 'object') st.cadRigs = {};
  const rig = getCharacterToyRig(n, st);
  mutatorFn(rig);
  rig.updatedAt = Date.now();
  st.cadRigs[n] = rig;
  savePhoneState(st);
  return rig;
}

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
          <div class="dp-card-title">多部位情趣玩具 · CAD 暗频中控台</div>
          <div class="dp-sub">同时装配多件穿戴式暗频情趣玩具（跳蛋/磁吸乳夹/榨精棒/狐尾肛塞），独立调频持续注入酒馆正文，或一键触发即时破防反馈！</div>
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
        ${(() => {
          const rig = getCharacterToyRig(selectedName, st);
          const activeCnt = rig.slots.filter(s => s.on && s.level > 0).length;
          return `
            <div class="dp-kv" style="margin-bottom:8px;padding:8px 9px;border-color:${rig.active && activeCnt ? 'rgba(244,114,182,0.58)' : 'rgba(255,255,255,0.12)'}">
              <div class="dp-row" style="justify-content:space-between;gap:6px;margin-bottom:6px">
                <span style="font-weight:700;font-size:12px;color:#fbcfe8">${ico('zap')} 穿戴式情趣玩具实时装配（已开启 ${activeCnt}/4 部位）</span>
                <button class="dp-btn ${rig.active ? 'emerald' : 'sm'} sm" data-act="cad-rig-toggle-active" data-name="${esc(selectedName)}">${rig.active ? '● 正文持续生效中' : '○ 点击开启正文持续注入'}</button>
              </div>
              <div class="dp-toy-rig-list">
                ${rig.slots.map(sl => `
                  <div class="dp-toy-slot ${sl.on ? 'on' : ''}">
                    <div class="dp-row" style="justify-content:space-between;gap:5px">
                      <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:${sl.on ? '#fdf2f8' : '#94a3b8'};cursor:pointer;min-width:0;flex:1">
                        <input type="checkbox" class="dp-toy-slot-on" data-name="${esc(selectedName)}" data-slot="${sl.id}" ${sl.on ? 'checked' : ''}>
                        <span>${esc(sl.label)}</span>
                      </label>
                      <button type="button" class="dp-chip ${sl.on ? 'active' : ''}" style="padding:1px 7px;font-size:10px" data-act="cad-rig-cycle-wave" data-name="${esc(selectedName)}" data-slot="${sl.id}">${esc(sl.wave)}</button>
                      <span class="dp-badge ${sl.level >= 4 ? 'rose' : (sl.level > 0 ? 'gold' : '')}" style="font-size:10px">Lv.${sl.level}</span>
                    </div>
                    <input type="range" class="dp-toy-slider" min="0" max="5" step="1" value="${sl.level}" data-name="${esc(selectedName)}" data-slot="${sl.id}">
                  </div>
                `).join('')}
              </div>
              <div class="dp-row" style="gap:5px;margin-top:6px">
                <button class="dp-btn primary sm" style="flex:1" data-act="cad-rig-sync-trigger" data-name="${esc(selectedName)}">${ico('zap')}按已装玩具组合即时引爆反应 (免费)</button>
                <button class="dp-btn sm" data-act="cad-rig-all-off" data-name="${esc(selectedName)}">全部暂停</button>
              </div>
            </div>`;
        })()}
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
  const raw = await callDarknetLLM(cfg.prompts.cadRemote, prompt, { jsonMode: true, tier: 'fast' });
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
function getRecentChatExcerpt(limitCount, perMsgMax = 1600) {
  const n = Math.max(0, Math.min(30, Number(limitCount) ?? 8));
  if (n === 0) return '';
  const ctx = getSTContext();
  if (!ctx || !Array.isArray(ctx.chat) || !ctx.chat.length) return '';
  return ctx.chat.slice(-n)
    .map(m => `${m.is_user ? '【主角】' : `【${m.name || '正文'}】`} ${String(m.mes || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, perMsgMax)}`)
    .filter(Boolean)
    .join('\n');
}

async function loadDirectorRuleDigest() {
  try {
    const hits = await findWorldbookRuleExcerpts(['120帧性爱导演细纲编写指南', '活人感性爱动态与花样交互指南']);
    if (!hits.length) return '';
    return hits.map(h => `【世界书权威规则：${h.comment}】\n${String(h.content || '')}`).join('\n\n');
  } catch {
    return '';
  }
}

function collectActiveBountiesDetail(sd, st) {
  const mvuBounties = sd.暗网委托 || {};
  const board = Array.isArray(st.bountyBoard) ? st.bountyBoard : [];
  const arch = (st.characterArchive && typeof st.characterArchive === 'object') ? st.characterArchive : {};
  const out = [];
  for (const [k, v] of Object.entries(mvuBounties)) {
    if (!v || typeof v !== 'object') continue;
    if (String(v.状态 || '') !== '进行中') continue;
    const matchCard = board.find(b => b && (b.标题 === k || b.目标 === v.目标));
    const targetName = String(v.目标 || matchCard?.目标 || '').trim();
    const mvuChar = targetName && sd.魔导士 ? sd.魔导士[targetName] : null;
    const curCorr = Number(mvuChar?.堕落值 ?? mvuChar?.堕落 ?? 0) || 0;
    const curAff = Number(mvuChar?.好感度 ?? mvuChar?.好感 ?? 0) || 0;
    const gapTo25 = Math.max(0, 25 - curCorr);
    const prof = (v.目标档案 && typeof v.目标档案 === 'object') ? v.目标档案 : {};
    const rawRels = Array.isArray(v.相关人员档案) && v.相关人员档案.length
      ? v.相关人员档案
      : (Array.isArray(matchCard?.相关人员档案) ? matchCard.相关人员档案 : []);
    const relatedList = rawRels.map((rp) => {
      const rName = String(rp?.姓名 || '').trim();
      const rMvu = rName && sd.魔导士 ? sd.魔导士[rName] : null;
      const rArch = rName && arch[rName] ? arch[rName] : {};
      return {
        姓名: rName || '关联人物',
        关系: rp.关系 || '关联人员',
        年龄: rp.年龄 || rArch.age || '',
        阶级: rp.魔导阶级 || rMvu?.境界 || rArch.rank || '',
        身份: rp.身份职业 || rArch.role || '',
        身高三围: rp.身材体型 || rArch.body || '',
        性格: rp.性格特点 || rArch.personality || '',
        弱点与利用点: rp.隐秘弱点 || rArch.weakness || '',
        当前MVU状态: rMvu ? `好感${rMvu.好感度 ?? 0} / 堕落${rMvu.堕落值 ?? 0}` : '未入MVU'
      };
    });
    out.push({
      委托名: k,
      等级: v.等级 || matchCard?.等级 || '',
      目标人物: targetName || '见要求',
      目标身份: prof.身份职业 || arch[targetName]?.role || mvuChar?.身份 || '',
      目标身高三围: prof.身材体型 || arch[targetName]?.body || (mvuChar?.体型 ? `身高${mvuChar.体型.身高cm || '?'}cm ${mvuChar.体型.三围 || ''}` : ''),
      目标性格: prof.性格 || arch[targetName]?.personality || '',
      目标五维名器: prof.五维预备名器 || arch[targetName]?.meiki5d || '',
      类型: v.类型 || matchCard?.类型 || '',
      报酬: v.报酬 || matchCard?.报酬 || '',
      期限: v.期限 || matchCard?.期限 || '',
      具体要求: v.要求 || matchCard?.要求 || '',
      偶遇地点: prof.偶遇地点 || matchCard?.偶遇地点 || '',
      常去原因: prof.常去原因 || matchCard?.常去原因 || '',
      隐秘弱点: prof.隐秘弱点与背景 || matchCard?.隐秘弱点 || arch[targetName]?.weakness || '',
      相关人物列表: relatedList,
      当前好感: curAff,
      当前堕落值: curCorr,
      距堕落25缺口: gapTo25,
      堕落25门槛研判: gapTo25 > 0
        ? `当前堕落 ${curCorr}（距任务去羞耻阈值 25 还差 ${gapTo25} 点！注意：堕落值没那么容易涨，严禁妄想一天/一次开操就直接干到25速通！必须规划跨越好几天、经历好几次不同场景与花样的不择手段开操开发，且务必把相关人物织进长线制造利用或波折，分次把堕落值实打实叠过 25+ 才能彻底压碎羞耻心交单）`
        : `当前堕落 ${curCorr}（已达到 25+ 去羞耻阈值！可直接 120 帧 4K 极致母猪化压榨并结合相关人物戏剧看点顺理成章完成委托验收）`,
      目标当前状态: mvuChar ? {
        好感: curAff,
        堕落值: curCorr,
        顺从: mvuChar.顺从 ?? mvuChar.顺从度,
        CAD暗频: mvuChar.CAD暗频 ?? mvuChar.CAD后门状态,
        位置: mvuChar.位置,
        关系: mvuChar.关系
      } : '尚未建立深层关系（当前堕落0，距25差25点：堕落值不易拉升，严禁一天速通，须规划分好几天、多次换花样开操并善用相关人物，把堕落稳步叠破25）'
    });
  }
  return out;
}

export const DEDUCE_MODES_ALL = ['bounty', 'intel', 'character', 'story'];

export const DEDUCE_MODE_META = {
  bounty: { id: 'bounty', label: '任务攻坚', desc: '围绕进行中暗网委托、相关人物与跨天多次性爱叠破25堕落' },
  intel: { id: 'intel', label: '机密情报', desc: '绑定1份已购情报密卷（3人关系网），构建多米诺战略沙盘、女方对女方谋略跳板、弹性长线分阶段推演与离线生活重锚' },
  character: { id: 'character', label: '自由人物线', desc: '脱离暗网委托限制，自选任意任务外角色推演专属多场×每场2~3幕剧情' },
  story: { id: 'story', label: '自由剧情', desc: '自由输入任意脑洞事件（停电夜/温泉/社团暴走/修罗场等）导演多场戏码' }
};

export const INTEL_ENTRY_ANGLES = [
  {
    id: 'leverage_blackmail',
    icon: 'intel',
    label: '暗网把柄·定点狙击',
    summary: '深挖情报暴露的违禁私密、家族丑闻、暗账或私密副业，以无法辩驳的致命证据迫使其私下低头谈判。',
    promptRule: '【首攻切入·暗网把柄狙击】主角不打草惊蛇，先用情报中精准的私密证据/违禁记录/财务或名誉把柄做冷酷试探，制造“你的一切我都一清二楚”的窒息信息差，逼她私下赴约并交出第一层让步。'
  },
  {
    id: 'emotional_rescue',
    icon: 'heart',
    label: '精准解围·情感渗透',
    summary: '在目标遭遇尴尬危机、职场排挤、家族冷落或孤独失意时精准雪中送炭，以唯一懂她的倾听者姿态击穿心防。',
    promptRule: '【首攻切入·精准解围与情感渗透】主角提前利用情报预判她的困境，恰到好处地帮她摆平棘手麻烦或温柔接住她的脆弱，让高傲或压抑的她卸下防备、产生隐秘依赖与亏欠感，再由温存顺势滑向越界。'
  },
  {
    id: 'magic_training',
    icon: 'zap',
    label: '魔导特训·共振越界',
    summary: '借魔导实战对练、魔核过载排毒、魔力共鸣疗愈、CAD调校实测等专业名义制造正当肢体接触与魔力失控。',
    promptRule: '【首攻切入·魔导特训与共振越界】紧扣《现代魔导学院》世界观，以魔核淤积疏导、实战拆招贴身压制、暗频共振校准或CAD调校测试为冠冕堂皇的借口，让她在“这是正规魔导训练/疗愈”的自我催眠下身体率先失守。'
  },
  {
    id: 'power_exchange',
    icon: 'market',
    label: '利益筹码·资源置换',
    summary: '以高阶魔导资源、暗网稀缺秘宝、关键晋升/学分/项目/家族订单或庇护权作冷酷筹码，诱其主动签下肉偿交易。',
    promptRule: '【首攻切入·利益筹码与资源置换】精准命中她最急需的现实诉求（晋升、魔导晋阶材料、家族资金链、考核名额或庇护），把肉体服侍包装成冷静理性的等价交换，让她在“只交易一次换来大前程”的侥幸中一步步滑向深渊。'
  },
  {
    id: 'trap_intoxicate',
    icon: 'lock',
    label: '密室设局·失控既成',
    summary: '借酒局、温泉、停电、更衣室、特调催情香薰/饮品与意外偶遇制造不可逆既成事实，再借羞耻留证彻底收口。',
    promptRule: '【首攻切入·密室设局与失控既成】精心设计看似巧合的封闭空间（停电夜、温泉包间、微醺酒局、更衣室反锁），辅以暗网微剂量催情香薰或特调饮品放大她骨子里的性压抑，在半推半就间铸成不可逆的既成事实并留下私密把柄。'
  },
  {
    id: 'public_edge',
    icon: 'eye',
    label: '边缘羞耻·公开处刑',
    summary: '借校内值勤、人前查岗、隐秘遥控情趣玩具、丝袜/内衣破绽在社死边缘驯服高傲自尊，放大身份反差快感。',
    promptRule: '【首攻切入·边缘羞耻与公开处刑】精准拿捏她在公共场合维护端庄体面的人设软肋，借隐蔽丝袜破绽、桌下暗中调戏、微型CAD遥控玩具或近在咫尺的熟人脚步声，逼她在“绝不能被人发现”的极度紧张中乖乖顺从。'
  }
];

export const INTEL_STRATEGY_STYLES = [
  {
    id: 'provoke_envy',
    icon: 'flame',
    label: '挑拨离间·嫉妒内耗',
    actorTag: '女→女谋略',
    summary: '已沦陷女方故意炫宠、暗暗造谣栽赃、挑动嫉妒与猜忌，撕裂姐妹/母女/上下级防线，逼迫另一女方自投罗网。',
    promptRule: '【女对女·挑拨离间与雌竞嫉妒】由已突破女方在另一女方面前似无意实故意地炫耀被主角独宠的痕迹、放出半真半假的偏心流言或暗中挑拨她们原有的微妙心结，令未沦陷女方在嫉妒、不甘或急于证明自己魅力的心态驱动下主动靠拢甚至争宠献身。'
  },
  {
    id: 'sweet_con',
    icon: 'chat',
    label: '花言巧语·哄骗欺诈',
    actorTag: '女→女谋略',
    summary: '已沦陷女方借亲密信任编织温柔谎言（如“只有他能平事/私密疗愈”），哄骗亲友亲手交出把柄或步入密室。',
    promptRule: '【女对女·花言巧语温柔欺诈】由已突破女方充分消费闺蜜/姐妹/母女/师生之间的深厚信任，用最贴心无害的口吻编织“只有他能悄悄帮你摆平”“这只是私密美容/换装试穿”的谎言，步步哄骗目标走进密室、换上撩人丝袜或喝下特调饮品。'
  },
  {
    id: 'malice_drag',
    icon: 'link',
    label: '恶意拉下水·下药诱捕',
    actorTag: '女→女谋略',
    summary: '彻底坏掉的共犯女方抱着“我也脏了凭什么你还清高”的恶意，亲自茶水下药、锁门断退路甚至按住反抗的亲友递给主角。',
    promptRule: '【女对女·恶意拉下水与物理诱捕】堕落值较高的共犯女方怀着“凭什么只有我被操成母猪、你还能装清高”的阴暗报复与同化快感，主动策划茶水下催情药、借更衣/泡澡反锁房间、甚至亲自按住挣扎的姐妹/亲友交到主角胯下，边低声嘲弄边强迫她一起堕落。'
  },
  {
    id: 'twisted_care',
    icon: 'spark',
    label: '扭曲善意·“为你好”同化',
    actorTag: '女→女谋略',
    summary: '被驯服成极品母猪的女方真心觉得“被主角彻底开发才是极乐救赎”，带着温柔执念亲手宽衣安抚、拉亲友共堕。',
    promptRule: '【女对女·扭曲善意“为你好”同化】被深度开发驯化的女方发自内心认为沦为主角的母猪肉便器是至高幸福，怀着温柔的姐姐/母性执念轻声哄慰亲友“别怕，忍过这一下就会舒服到飞起来”，亲手帮主角解开她的衣扣、扒开丝袜并十指相扣引导她品味高潮。'
  },
  {
    id: 'ritual_scam',
    icon: 'compass',
    label: '伪魔导秘仪·校方密检双簧',
    actorTag: '女→女谋略',
    summary: '已沦陷女方借自身师长/高阶/医护/前辈权威，与主角唱双簧伪造“魔核净化/校方高阶体检/祛咒秘仪”骗局。',
    promptRule: '【女对女·伪魔导秘仪/密检双簧】已驯服女方动用自身职权、前辈资历或医护权威，一本正经地配合主角唱双簧，编造“纯阳魔核调谐秘仪”“学园机密敏感度体检”“暗频污染深度排毒疗程”，让目标在半信半疑与不敢违抗权威的羞耻顺从中接受全面开发。'
  },
  {
    id: 'matchmaker_push',
    icon: 'heart',
    label: '拉郎配·顺水推舟助攻',
    actorTag: '女→女谋略',
    summary: '已沦陷女方假意撮合红线、安排独处酒局/补习/温泉，暗中递眼色、备催情香薰与透肉战袍把亲友打包送上床。',
    promptRule: '【女对女·拉郎配顺水推舟神助攻】已沦陷女方表面热心替主角和目标牵线搭桥，精心安排看似自然的独处契机（私密补习/深夜酒局/双人温泉），临走前找借口反锁房门、提前替目标准备易撕超薄丝袜与催情香薰，暗中给主角递眼色促成越界。'
  },
  {
    id: 'moral_bind',
    icon: 'users',
    label: '情感勒索·替罪代偿苦肉计',
    actorTag: '女→女谋略',
    summary: '已沦陷女方哭诉闯祸/把柄泄露/债务危机，用姐妹情、母女恩、师生义恳求目标“替我陪他一次”击穿高傲防线。',
    promptRule: '【女对女·情感勒索与替罪代偿】已沦陷女方在主角授意下上演逼真苦肉计，红着眼眶哭诉自己有致命私密把柄落在主角手里、快要身败名裂，哀求重情重义的另一女方“看在姐妹/母女/师生情分上替我求求情、哪怕只陪他一次”，用愧疚与保护欲精准击碎她的贞洁防线。'
  },
  {
    id: 'wall_n_compare',
    icon: 'layers',
    label: '一墙之隔隐奸·对比处刑',
    actorTag: '女→女谋略',
    summary: '借隔音玻璃、试衣帘、屏风或现场双人服侍示范，让未沦陷女方在近在咫尺的浪叫刺激与名器攀比中彻底崩解。',
    promptRule: '【女对女·一墙之隔隐奸与对比处刑】已沦陷女方故意在仅隔一帘/一门/单向玻璃处当面承欢发骚，或被主角拉来与目标并排对比丝袜美腿、腰臀肉浪与名器紧致咬合力，令未沦陷女方在听觉视觉双重轰炸与强烈的雌竞羞耻攀比中心理防线全面溃败。'
  },
  {
    id: 'hierarchy_press',
    icon: 'crown',
    label: '伦理职权·上位者规训',
    actorTag: '女→女谋略',
    summary: '由身居高位的已沦陷母亲/姐姐/导师/会长/上司，直接动用伦理孝道、家规或职权压迫命令晚辈/下属服从越界指令。',
    promptRule: '【女对女·上下级/长辈权威规训】当先被拿捏的是母亲、长姐、导师、会长或女上司时，她直接动用不容置疑的长辈威严、家族规矩或考评大权，以“这是必须服从的家族礼仪/社团考核/实习任务”强压晚辈/下属当场宽衣、换装或共同侍奉主角。'
  },
  {
    id: 'secret_film_bind',
    icon: 'camera',
    label: '偷拍留证·共犯连坐绑架',
    actorTag: '女→女谋略',
    summary: '已沦陷女方暗中偷拍另一女方换衣、私密失态或初次越界铁证，借“我们已是一条船上的共犯”彻底锁死反抗退路。',
    promptRule: '【女对女·偷拍留证与共犯连坐】由已沦陷女方利用贴身共处优势（更衣/共浴/醉酒）暗中拍下目标私密照或失态视频交给主角，事后故意露出同样不堪的自己拉她结成秘密同盟——“照片都在他手里，我们只能一起乖乖讨好他”，彻底断绝报警或反抗念头。'
  }
];

export const INTEL_SCENE_VECTORS = [
  { id: 'campus_club', icon: 'lorebook', label: '学园日常·社团/学生会/实训', promptRule: '优先锚定圣樱院学生会室、社团活动室、更衣室、空教室、午休天台或魔导实战训练场等校园日常切口。' },
  { id: 'family_home', icon: 'home', label: '家族宅邸·居家留宿/私密茶会', promptRule: '优先锚定目标的家族洋馆、私人卧室、居家浴室、深夜厨房或家庭茶会，放大“家人在隔壁”的伦理背德张力。' },
  { id: 'medical_lab', icon: 'pulse', label: '医务室/魔导实验室·密检调校', promptRule: '优先锚定学院保健室、高阶魔导实验室、CAD调校隔间或私密体检诊室，借专业仪器与体检流程顺理成章越界。' },
  { id: 'night_social', icon: 'live', label: '银座会所/校外酒局/暗网密宴', promptRule: '优先锚定港区高层会所、银座私密包厢、名媛酒会或暗网地下沙龙，借酒精微醺与礼服丝袜破绽推进。' },
  { id: 'trip_onsen', icon: 'flame', label: '温泉合宿/校外研学/停电夜宿', promptRule: '优先锚定温泉旅馆混浴/包汤、社团合宿夜、暴雨停电孤馆或校外研学双人套房，制造天然封闭共处环境。' },
  { id: 'crisis_event', icon: 'alert', label: '突发事件·丑闻/考核危机/查岗撞破', promptRule: '优先锚定暗网泄密危机、重要魔导考核前夜、突击风纪查岗或另一位女方突然敲门查岗的极限时间压迫事件。' }
];

export const DOT_EROTIC_SEMANTIC_RULE = '【性格四维「点缀」与「色气点」成人情欲语义铁律】角色档案中的「底色 / 主色调 / 点缀 / 色气点」均属于 18+ 成人情欲向设定：其中「点缀（特定触发反应）」与「色气点」专指性爱、调教、身体羞耻或情欲挑逗语境下的条件反射（例如「听见水声羞耻喷水 / 听清交合咕啾淫水声就羞耻喷」指性交抽插水声或情欲挑逗声引发淫水喷涌/高潮失禁；「被指着逼口羞耻湿」指下体阴户被当面指看时羞耻湿透）。推演与分幕细纲必须紧扣成人情欲与反差羞耻来写，严禁曲解成无厘头的普通洗手放水尿失禁或非色情日常闹剧！';
export const VULGAR_RECONSTRUCT_RULE = '落笔前都必须先塞进“堆满性幻想的恶俗大脑”做彻底的色情化、母猪化重构——追问“这一招怎么写才最下流、最油腻、最显肉浪黏液、最能把她的骚媚母猪感与身份反差榨到喷水？”所有女性皆为超绝丰腴极品母猪、极度渴望性交与欲求不满却又反差感满满；性爱里无一例外露出母猪脸（翻白眼、吐舌流涎、潮红失神），同时受自身性格影响表现形式有所区别；性交时必须表现得急不可耐、挂着母猪脸、像极品母猪般彻底沉迷和喜欢！';
export const WARDROBE_SYNC_IRON_RULE = '【衣着实时同步与防换装冲突铁律（最高优先级）】分幕细纲只负责剧情节拍、8条微链肉欲互动与情趣玩具玩法，绝不锁定具体服装！角色此刻实际穿着的衣物/丝袜/破损阶段/手套/高跟，永远以当前正文实况与下方 MVU 最新外观为唯一真源：若细纲文案提及的衣服与正文当前所穿不一致，直接按正文当前衣着无缝演绎，严禁强行穿回旧衣服；若本轮发生跨天、早晚切换、校内↔校外/私密切场或衣物丝袜大破脏污，必须正常执行世界书的每日换装与场景换装规则，主动给角色换上符合当下场合的新穿搭并同步更新 MVU 外观与末次换装日！';

export function getDeduceConfig(stArg = null) {
  const st = stArg || loadPhoneState();
  const c = st.deduceConfig && typeof st.deduceConfig === 'object' ? st.deduceConfig : {};
  const fb = c.focusByMode && typeof c.focusByMode === 'object' ? c.focusByMode : {};
  const eb = c.extendDirByMode && typeof c.extendDirByMode === 'object' ? c.extendDirByMode : {};
  return {
    mode: DEDUCE_MODES_ALL.includes(c.mode) ? c.mode : 'bounty',
    selectedChars: Array.isArray(c.selectedChars) ? c.selectedChars.filter(Boolean) : [],
    supportChars: Array.isArray(c.supportChars) ? c.supportChars.filter(Boolean) : [],
    storySeed: String(c.storySeed || ''),
    intelTargetKey: String(c.intelTargetKey || ''),
    intelFirstTarget: String(c.intelFirstTarget || ''),
    intelStrategies: Array.isArray(c.intelStrategies) ? c.intelStrategies.filter(Boolean) : [],
    intelEntryAngles: Array.isArray(c.intelEntryAngles) ? c.intelEntryAngles.filter(Boolean) : [],
    intelSceneVectors: Array.isArray(c.intelSceneVectors) ? c.intelSceneVectors.filter(Boolean) : [],
    focusByMode: {
      bounty: String(fb.bounty || ''),
      intel: String(fb.intel || ''),
      character: String(fb.character || ''),
      story: String(fb.story || '')
    },
    extendDirByMode: {
      bounty: String(eb.bounty || ''),
      intel: String(eb.intel || ''),
      character: String(eb.character || ''),
      story: String(eb.story || '')
    }
  };
}

export function saveDeduceConfig(patch = {}) {
  const st = loadPhoneState();
  const cur = getDeduceConfig(st);
  const nextFocusByMode = { ...cur.focusByMode };
  if (patch.focusByMode && typeof patch.focusByMode === 'object') {
    for (const k of DEDUCE_MODES_ALL) {
      if (patch.focusByMode[k] !== undefined) nextFocusByMode[k] = String(patch.focusByMode[k]);
    }
  }
  const nextExtendDirByMode = { ...cur.extendDirByMode };
  if (patch.extendDirByMode && typeof patch.extendDirByMode === 'object') {
    for (const k of DEDUCE_MODES_ALL) {
      if (patch.extendDirByMode[k] !== undefined) nextExtendDirByMode[k] = String(patch.extendDirByMode[k]);
    }
  }
  st.deduceConfig = {
    mode: DEDUCE_MODES_ALL.includes(patch.mode) ? patch.mode : cur.mode,
    selectedChars: Array.isArray(patch.selectedChars) ? [...new Set(patch.selectedChars.filter(Boolean))] : cur.selectedChars,
    supportChars: Array.isArray(patch.supportChars) ? [...new Set(patch.supportChars.filter(Boolean))] : cur.supportChars,
    storySeed: patch.storySeed !== undefined ? String(patch.storySeed) : cur.storySeed,
    intelTargetKey: patch.intelTargetKey !== undefined ? String(patch.intelTargetKey) : cur.intelTargetKey,
    intelFirstTarget: patch.intelFirstTarget !== undefined ? String(patch.intelFirstTarget) : cur.intelFirstTarget,
    intelStrategies: Array.isArray(patch.intelStrategies) ? [...new Set(patch.intelStrategies.filter(Boolean))] : cur.intelStrategies,
    intelEntryAngles: Array.isArray(patch.intelEntryAngles) ? [...new Set(patch.intelEntryAngles.filter(Boolean))] : cur.intelEntryAngles,
    intelSceneVectors: Array.isArray(patch.intelSceneVectors) ? [...new Set(patch.intelSceneVectors.filter(Boolean))] : cur.intelSceneVectors,
    focusByMode: nextFocusByMode,
    extendDirByMode: nextExtendDirByMode
  };
  savePhoneState(st);
  return st.deduceConfig;
}

function normalizeDeduceMode(modeArg, stArg = null) {
  if (DEDUCE_MODES_ALL.includes(modeArg)) return modeArg;
  return getDeduceConfig(stArg).mode;
}

function ensureDeduceModeBuckets(st) {
  if (!st.deduceModeStates || typeof st.deduceModeStates !== 'object') {
    st.deduceModeStates = { bounty: null, intel: null, character: null, story: null };
    if (st.deduceState && typeof st.deduceState === 'object') {
      const legacyMode = DEDUCE_MODES_ALL.includes(st.deduceState.mode)
        ? st.deduceState.mode
        : (DEDUCE_MODES_ALL.includes(st.deduceConfig?.mode) ? st.deduceConfig.mode : 'bounty');
      st.deduceModeStates[legacyMode] = { ...st.deduceState, mode: legacyMode };
    }
  } else {
    for (const k of DEDUCE_MODES_ALL) if (!(k in st.deduceModeStates)) st.deduceModeStates[k] = null;
  }
  if (!st.deduceModeGuides || typeof st.deduceModeGuides !== 'object') {
    st.deduceModeGuides = { bounty: null, intel: null, character: null, story: null };
    if (st.deduceGuide && typeof st.deduceGuide === 'object') {
      const legacyGuideMode = DEDUCE_MODES_ALL.includes(st.deduceGuide.mode)
        ? st.deduceGuide.mode
        : (DEDUCE_MODES_ALL.includes(st.deduceConfig?.mode) ? st.deduceConfig.mode : 'bounty');
      st.deduceModeGuides[legacyGuideMode] = { ...st.deduceGuide, mode: legacyGuideMode };
    }
  } else {
    for (const k of DEDUCE_MODES_ALL) if (!(k in st.deduceModeGuides)) st.deduceModeGuides[k] = null;
  }
  if (!st.intelCampaigns || typeof st.intelCampaigns !== 'object') st.intelCampaigns = {};
}

export function getDeduceModeState(stArg = null, modeArg = null) {
  const st = stArg || loadPhoneState();
  ensureDeduceModeBuckets(st);
  const mode = normalizeDeduceMode(modeArg, st);
  const cur = st.deduceModeStates[mode];
  return (cur && typeof cur === 'object') ? cur : {};
}

export function setDeduceModeState(st, modeArg, nextState) {
  ensureDeduceModeBuckets(st);
  const mode = normalizeDeduceMode(modeArg, st);
  const val = nextState ? { ...nextState, mode } : null;
  st.deduceModeStates[mode] = val;
  if (getDeduceConfig(st).mode === mode) {
    st.deduceState = val;
  }
  return val;
}

export function getDeduceModeSummary(stArg = null, modeArg = 'bounty') {
  const st = stArg || loadPhoneState();
  ensureDeduceModeBuckets(st);
  const mode = normalizeDeduceMode(modeArg, st);
  const ds = st.deduceModeStates[mode] || null;
  const g = st.deduceModeGuides[mode] || null;
  const activeIntelKey = mode === 'intel' ? (st.deduceConfig?.intelTargetKey || '') : '';
  const intelCamp = (mode === 'intel' && activeIntelKey && st.intelCampaigns) ? st.intelCampaigns[activeIntelKey] : null;
  const routeCount = mode === 'intel'
    ? (Array.isArray(intelCamp?.sandtable?.四阶段多米诺路线图) ? intelCamp.sandtable.四阶段多米诺路线图.length : 0)
    : (Array.isArray(ds?.routesData?.推演路线) ? ds.routesData.推演路线.length : 0);
  const stageCount = Array.isArray(ds?.expanded?.分段列表) ? ds.expanded.分段列表.length : (ds?.expanded ? 1 : 0);
  const activeGuide = st.deduceGuide && st.deduceGuide.active ? st.deduceGuide : null;
  const isInjecting = !!(activeGuide && normalizeDeduceMode(activeGuide.mode, st) === mode);
  const savedGuide = (g && Array.isArray(g.stages) && g.stages.length) ? g : null;
  return {
    mode,
    hasData: routeCount > 0 || stageCount > 0 || !!(ds && ds.rawText),
    routeCount,
    stageCount,
    title: ds?.expanded?.细纲标题 || ds?.routesData?.推演路线?.[ds?.activeRouteIdx]?.路线名 || '',
    isInjecting,
    guideProgress: isInjecting
      ? `${(Number(activeGuide.currentIdx) || 0) + 1}/${activeGuide.stages?.length || 1}幕`
      : (savedGuide ? `${(Number(savedGuide.currentIdx) || 0) + 1}/${savedGuide.stages.length}幕(挂起)` : '')
  };
}

export function switchActiveGuideToMode(modeArg) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const targetMode = normalizeDeduceMode(modeArg, st);
  // Park currently running guide into its own mode slot first (so its currentIdx & stages are NEVER lost)
  if (st.deduceGuide && st.deduceGuide.active) {
    const curMode = normalizeDeduceMode(st.deduceGuide.mode, st);
    st.deduceModeGuides[curMode] = { ...st.deduceGuide, mode: curMode, active: true };
  }
  const saved = st.deduceModeGuides[targetMode];
  if (saved && Array.isArray(saved.stages) && saved.stages.length) {
    st.deduceGuide = { ...saved, mode: targetMode, active: true, paused: false };
    st.deduceModeGuides[targetMode] = { ...st.deduceGuide };
    syncGuideActionToTavernInput(st.deduceGuide);
    savePhoneState(st);
    syncDeduceGuideInjection(st.deduceGuide);
    return st.deduceGuide;
  }
  // If that mode has expanded blueprint but no parked guide yet, start from act 0
  const ds = st.deduceModeStates[targetMode];
  if (ds && ds.expanded) {
    return startDeduceGuideFromExpanded(0, targetMode);
  }
  throw new Error(`「${(DEDUCE_MODE_META[targetMode] || {}).label || targetMode}」还没有已展开的细纲，请先展开该模式的幕数后再切换引导`);
}

function summarizeSelectedCharacters(names = [], sd = {}) {
  if (!Array.isArray(names) || !names.length) return [];
  const all = collectUnifiedCharacters();
  const byName = new Map(all.map(c => [c.name, c]));
  const mvuChars = sd.魔导士 || {};
  return names.map(nm => {
    const u = byName.get(nm) || null;
    const m = mvuChars[nm] || null;
    return {
      姓名: nm,
      身份: u?.role || m?.身份 || m?.社团职务 || '',
      境界: u?.rank || m?.境界 || m?.魔导阶级 || '',
      身高三围: u?.body || [m?.体型?.身高cm ? `${m.体型.身高cm}cm` : '', m?.体型?.三围 || '', m?.体型?.罩杯 ? `${m.体型.罩杯}杯` : ''].filter(Boolean).join('/') || '',
      性格特点: u?.personality || (m?.性格 ? `${m.性格.底色 || ''}/${m.性格.主色调 || ''}/${m.性格.反差主打方向 || ''}` : ''),
      当前衣着: m?.衣着 || u?.outfit || '',
      当前状态: m ? { 好感: m.好感值 ?? m.好感度 ?? 0, 堕落值: m.堕落值 ?? 0, 性欲值: m.性欲值 ?? 0, 关系: m.关系 || '' } : '世界书/档案人物（尚未正式入账MVU，可直接按人设切入）',
      弱点与特色: u?.weakness || m?.把柄 || ''
    };
  });
}

export function buildDeduceContextPayload(extraFocus = '', modeOverride = null) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  if (modeOverride) dCfg.mode = normalizeDeduceMode(modeOverride, st);
  const count = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const recentChat = getRecentChatExcerpt(count, 2600);
  const lwb = readLittleWhiteBoxMemory();
  const lwbEvents = Array.isArray(lwb)
    ? lwb.slice(0, 6)
    : (Array.isArray(lwb?.events) ? lwb.events.slice(0, 6) : []);
  const lwbFacts = Array.isArray(lwb?.facts) ? lwb.facts.slice(0, 6) : [];
  const lwbArcs = Array.isArray(lwb?.arcs) ? lwb.arcs.slice(0, 4) : [];

  const mvuRoutes = Array.isArray(sd.系统推演?.平行路线) ? sd.系统推演.平行路线 : [];
  const curModeState = getDeduceModeState(st, dCfg.mode);
  const prevDeduced = Array.isArray(curModeState?.routesData?.推演路线) ? curModeState.routesData.推演路线 : [];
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

  const activeBounties = collectActiveBountiesDetail(sd, st);
  const selectedTargetsDetail = summarizeSelectedCharacters(dCfg.selectedChars, sd);
  const supportCharsDetail = summarizeSelectedCharacters(dCfg.supportChars, sd);
  const bagItems = Array.isArray(sd.主角?.物品栏) ? sd.主角.物品栏 : (sd.主角?.物品栏 && typeof sd.主角.物品栏 === 'object' ? Object.keys(sd.主角.物品栏) : []);
  const marketKeyItems = MARKET_CATALOG
    .filter(x => x.cat !== '高定全套礼盒')
    .slice(0, 22)
    .map(x => `${x.name}(${x.cost}点/声望${x.rep}:${x.desc.slice(0, 42)})`);

  const modeGuideline = dCfg.mode === 'intel'
    ? `【当前为：机密情报 · 三层慢热多米诺模式】围绕3人关系网通过「第1层最弱一环诊断 → 第2层多场次慢热推进 → 第3层单场次分幕」稳步推进全员至堕落≥50，核心突出女方对女方谋略（Female→Female），且每一幕结尾都必须允许主角随时选择「A先离开去干别的 / B继续推进 / C突发变数」；${VULGAR_RECONSTRUCT_RULE}`
    : dCfg.mode === 'character'
    ? `【当前为：自由人物线模式（非暗网委托！）】严禁硬绑暗网委托或堕落25验收线！请围绕玩家选定的核心角色（${dCfg.selectedChars.join('、') || '按正文在场角色自选'}）与可选配角（${dCfg.supportChars.join('、') || '可灵活引入相关人物'}）设计多场次×每场2~3幕的专属剧情；${VULGAR_RECONSTRUCT_RULE}`
    : dCfg.mode === 'story'
      ? `【当前为：自由剧情 / 事件导演模式（非暗网委托！）】严禁硬绑暗网委托或堕落25验收线！请纯粹围绕玩家输入的自由剧情种子「${dCfg.storySeed || extraFocus || '未填写，按当前正文自由发挥高能事件'}」设计4条风格截然不同的多场次×每场2~3幕路线；${VULGAR_RECONSTRUCT_RULE}`
      : `【当前为：任务攻坚模式】围绕进行中暗网委托、相关人物与跨天多次性爱把目标堕落值稳步叠破 25+ 去羞耻线后完成委托（严禁一天一次速通25堕落！）；${VULGAR_RECONSTRUCT_RULE}`;

  return {
    mode: dCfg.mode,
    contextCount: count,
    forbiddenCount: forbiddenRoutes.length,
    activeBountiesCount: activeBounties.length,
    payload: {
      推演模式: dCfg.mode === 'character' ? '自由人物线（任务外人物）' : dCfg.mode === 'story' ? '自由剧情/事件导演' : '任务攻坚（暗网委托）',
      推演最高总纲与任务铁律: `${modeGuideline} ${DOT_EROTIC_SEMANTIC_RULE} 必须将「场次（时间/地点）」与「幕数」拆开——每次性交必须拆成2~3幕，每幕必须包含8条互不重复的恶俗微链/链中链，不要普通道具全部替换为成人情趣玩具，每条路线给出3~4个多维切入点，绝不锁死旧衣服妨碍正文换装，并在每幕结尾留出「A就此结束离去 / B意犹未尽原地继续 / C突发变数」选择！`,
      自由模式自选核心人物: dCfg.mode !== 'bounty' ? (selectedTargetsDetail.length ? selectedTargetsDetail : '未指定（可从正文/在场魔导士自选）') : '（当前为任务攻坚模式）',
      自由模式自选相关配角: dCfg.mode !== 'bounty' && supportCharsDetail.length ? supportCharsDetail : '无额外指定',
      自由剧情种子或事件要求: dCfg.mode === 'story' ? (dCfg.storySeed || extraFocus || '无') : '（当前非自由剧情模式）',
      读取条数设定: count,
      玩家本次重点指示: String(extraFocus || '').trim() || (dCfg.mode === 'story' ? (dCfg.storySeed || '围绕剧情种子自由导演多场次高张力剧本') : '反千篇一律、按原生性格与环境原创差异化玩法；情趣玩具代替道具、多维切入点、每次性交拆2~3幕、每幕8条恶俗微链、急不可耐母猪脸并留结尾A/B/C选择'),
      严禁重复的已有路线黑名单: forbiddenRoutes.length ? forbiddenRoutes : '无（可自由原创 4 条多场次路线）',
      最近正文对话上下文: recentChat || '（当前酒馆暂无对话记录或设定为0条）',
      小白X正文记忆摘要: {
        已连接: !!lwb?.connected,
        总览: lwb?.summaryText || '',
        事件摘要: lwbEvents,
        核心事实: lwbFacts,
        剧情弧线: lwbArcs
      },
      主角状态: {
        境界: sd.主角?.境界, 身份: sd.主角?.身份, 暗网点数: sd.主角?.暗网点数, 暗网声望: sd.主角?.暗网声望,
        信用点: sd.主角?.魔导信用点, 体力: sd.主角?.体力, 意志: sd.主角?.意志,
        当前物品栏: bagItems.length ? bagItems : '空（若路线需要特定道具，请指明去暗网黑市购买或通过剧情获取）'
      },
      黑市可得关键道具速览: marketKeyItems,
      学园与社团: {
        日期: sd.学园?.当前日期, 时段: sd.学园?.当前时段, 地点: sd.学园?.当前地点, 危机程度: sd.学园?.危机程度,
        距大考日: sd.学园?.距下次大考日, 在场魔导士: sd.学园?.在场魔导士, 社团: sd.社团?.主社团
      },
      进行中暗网委托详情: dCfg.mode === 'bounty'
        ? (activeBounties.length ? activeBounties : '暂无进行中暗网委托（可围绕正文在场角色与核心伏笔设计多场次路线）')
        : '（当前处于自由模式，不强绑暗网委托）',
      魔导士详细状态: Object.fromEntries(Object.entries(sd.魔导士 || {}).slice(0, 16)),
      系统推演与魔核: { 系统推演态势: dedSlim, 异界纯阳魔核: sd.魔核?.异界纯阳魔核 },
      暗网情报目标: Object.keys(sd.暗网情报库 || {}).slice(0, 10)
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
        if (rt.对应委托或目标) lines.push(`【对应委托】${rt.对应委托或目标}`);
        if (rt.堕落25突破路径) lines.push(`【堕落25+突破路径】${rt.堕落25突破路径}`);
        const toyInfo = rt.情趣玩具搭配与玩法 || rt.所需道具与获取途径;
        if (toyInfo) lines.push(`【情趣玩具搭配与玩法】${toyInfo}`);
        if (Array.isArray(rt.多维切入点) && rt.多维切入点.length) lines.push(`【多维切入点】\n${rt.多维切入点.map(x => '  - ' + x).join('\n')}`);
        if (rt.切入时机) lines.push(`【切入时机】${rt.切入时机}`);
        if (Array.isArray(rt.阶段规划) && rt.阶段规划.length) {
          lines.push(`【多阶段推进路径】`);
          rt.阶段规划.forEach((stItem, si) => {
            lines.push(`  ${si + 1}. ${stItem.阶段 || `第${si + 1}幕`} (${stItem.预计回合 || ''})：${stItem.做法 || ''}`);
          });
        }
        if (rt.中长线逻辑 || rt.恶俗实操剧本) lines.push(`【中长线推进逻辑】\n${rt.中长线逻辑 || rt.恶俗实操剧本}`);
        if (rt.高潮爆点与收益 || rt.预期收益) lines.push(`【高潮爆点与收益】${rt.高潮爆点与收益 || rt.预期收益}`);
      });
    }
    if (data.红线避坑) lines.push(`\n【红线避坑】\n${data.红线避坑}`);
  }
  if (expanded) {
    lines.push(`\n==============================\n【120帧4K导演细纲：${expanded.细纲标题 || ''}】`);
    if (expanded.微链总控架构) lines.push(`【微链 / 链中链总控架构】\n${expanded.微链总控架构}`);
    if (expanded.导演细纲) lines.push(`\n【全盘120帧4K导演总览】\n${expanded.导演细纲}`);
    if (Array.isArray(expanded.分段列表) && expanded.分段列表.length) {
      expanded.分段列表.forEach((seg, si) => {
        lines.push(`\n--- ${seg.阶段名 || `第${si + 1}幕`} (${seg.预计回合 || ''}) ---`);
        if (seg.推进目标与所需物品) lines.push(`【本幕目标与物品】${seg.推进目标与所需物品}`);
        if (seg['120帧4K分拍细纲']) lines.push(`【120帧4K分拍细纲】\n${seg['120帧4K分拍细纲']}`);
        if (seg.行动指令版) lines.push(`【本幕行动指令版】\n${seg.行动指令版}`);
        if (seg.导演细纲锚定版) lines.push(`【本幕导演细纲锚定版】\n${seg.导演细纲锚定版}`);
      });
    }
    if (expanded.行动指令版) lines.push(`\n【首幕快速输入词 · 行动指令版】\n${expanded.行动指令版}`);
    if (expanded.导演细纲锚定版) lines.push(`\n【首幕快速输入词 · 导演细纲锚定版】\n${expanded.导演细纲锚定版}`);
  }
  return lines.join('\n').trim();
}

export function renderDeduceChatMessagesHtml(chatHist, uiState = {}) {
  if (!chatHist || !chatHist.length) {
    return `
      <div class="dp-empty" style="margin-top:16px">
        这里是<b>120帧4K导演室讨论区</b>！<br><br>
        你可以随时对当前细纲、分幕节奏、接近策略、道具筹备或微链/链中链细节提出修改：<br>
        • 「第2幕太快了，我想先约她去器材室聊聊社团预算，顺便套出她的把柄再下手」<br>
        • 「把第3幕的丝袜摩擦微链拆得更细，加入未婚夫打来查岗电话的链中链意外」<br>
        • 「换一条道具路线：先去黑市买无色发情露，再安排第3回合下药」
      </div>`;
  }
  const editIdx = Number.isInteger(uiState.deduceEditIdx) ? uiState.deduceEditIdx : -1;
  return chatHist.map((m, idx) => {
    const isUser = m.role === 'user';
    const isEditing = isUser && editIdx === idx;
    const isPending = !!m.pending;
    const hasErr = !!m.error;
    return `
      <div class="dp-chat-msg ${isUser ? 'is-user' : 'is-ai'} ${hasErr ? 'is-err' : ''}" data-msg-idx="${idx}">
        <div class="dp-chat-msg-head">
          <span class="dp-chat-msg-role">${isUser ? '我' : '导演 AI 参谋'}${isPending ? ' · 正在推演修订…' : ''}${m.revised ? ` · ${ico('check')} 已同步更新细纲` : ''}</span>
          <div class="dp-chat-msg-actions">
            ${isUser && !isEditing ? `
              <button class="dp-msg-act-btn" data-act="deduce-msg-edit" data-idx="${idx}" title="修改这段话并重新发送给导演AI">${ico('edit')}修改重发</button>
              <button class="dp-msg-act-btn" data-act="deduce-msg-resend" data-idx="${idx}" title="原样重发本条">${ico('refresh')}重发</button>
            ` : ''}
            ${!isUser && !isPending ? `
              <button class="dp-msg-act-btn" data-act="deduce-msg-copy" data-idx="${idx}" title="复制回复">${ico('copy')}复制</button>
              <button class="dp-msg-act-btn" data-act="deduce-msg-regen" data-idx="${idx}" title="重新生成导演回复与修订">${ico('refresh')}重生成</button>
            ` : ''}
            ${!isPending ? `<button class="dp-msg-act-btn danger" data-act="deduce-msg-del" data-idx="${idx}" title="删除本条">${ico('trash')}</button>` : ''}
          </div>
        </div>
        ${isEditing ? `
          <div class="dp-inline-edit-box">
            <textarea class="dp-textarea" id="dp-deduce-edit-ta" rows="4" style="min-height:84px">${esc(m.text || '')}</textarea>
            <div class="dp-row" style="margin-top:6px;justify-content:flex-end">
              <button class="dp-btn sm" data-act="deduce-msg-edit-cancel">取消</button>
              <button class="dp-btn primary sm" data-act="deduce-msg-edit-save" data-idx="${idx}">保存并重发</button>
            </div>
          </div>
        ` : `
          ${hasErr ? `
            <div class="dp-chat-err-box">
              <div><b>${ico('alert')} 导演请求失败：</b>${esc(m.error)}</div>
              <div class="dp-row" style="margin-top:7px">
                <button class="dp-btn primary sm" data-act="deduce-msg-regen" data-idx="${idx}">${ico('refresh')}重试</button>
                <button class="dp-btn sm" data-act="open-app" data-app="settings">${ico('settings')}检查API设置</button>
              </div>
            </div>
          ` : `
            <div class="dp-body-txt" style="white-space:pre-wrap;font-size:12.5px;line-height:1.68">${esc(m.text || (isPending ? '正在直连 API 推演修订方案…' : ''))}</div>
          `}
        `}
      </div>
    `;
  }).join('');
}

function formatSingleStageCopyText(seg, si, title = '') {
  const lines = [];
  if (title) lines.push(`【路线】${title}`);
  lines.push(`【${seg.阶段名 || `第 ${si + 1} 幕`}】${seg.预计回合 ? `（${seg.预计回合}）` : ''}`);
  const segToy = seg.推进目标与情趣玩具 || seg.推进目标与所需物品;
  if (segToy) lines.push(`本幕目标与情趣玩具：${segToy}`);
  if (Array.isArray(seg.多维切入方案) && seg.多维切入方案.length) lines.push(`多维切入方案：${seg.多维切入方案.join(' ｜ ')}`);
  if (seg.本幕因果承接) lines.push(`因果承接：${seg.本幕因果承接}`);
  if (seg.女方施谋动作与潜台词) lines.push(`女方施谋与潜台词：${seg.女方施谋动作与潜台词}`);
  if (seg.防线剥离与情绪落差) lines.push(`防线剥离阶梯：${seg.防线剥离与情绪落差}`);
  if (seg.本幕落袋筹码与下幕钩子) lines.push(`落袋筹码与下幕钩子：${seg.本幕落袋筹码与下幕钩子}`);
  if (seg.本幕因果承接) lines.push(`因果承接：${seg.本幕因果承接}`);
  if (seg.女方施谋动作与潜台词) lines.push(`女方施谋与潜台词：${seg.女方施谋动作与潜台词}`);
  if (seg.防线剥离与情绪落差) lines.push(`防线剥离阶梯：${seg.防线剥离与情绪落差}`);
  if (seg.本幕落袋筹码与下幕钩子) lines.push(`落袋筹码与下幕钩子：${seg.本幕落袋筹码与下幕钩子}`);
  if (seg['120帧4K分拍细纲']) lines.push(`\n【120帧4K分拍细纲】\n${seg['120帧4K分拍细纲']}`);
  if (seg.行动指令版) lines.push(`\n【行动指令版】\n${seg.行动指令版}`);
  if (seg.导演细纲锚定版) lines.push(`\n【导演细纲锚定版】\n${seg.导演细纲锚定版}`);
  return lines.join('\n').trim();
}

export function renderExpandedBlueprintHtml(expanded, uiState = {}, modeArg = null) {
  if (!expanded) return `<div class="dp-empty">尚未展开细纲，请先在当前模式中选择一条战略路线并展开 120 帧 4K 导演细纲。</div>`;
  const stages = Array.isArray(expanded.分段列表) ? expanded.分段列表 : [];
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const modeMeta = DEDUCE_MODE_META[mode] || DEDUCE_MODE_META.bounty;
  const activeGuide = st.deduceGuide && st.deduceGuide.active ? st.deduceGuide : null;
  const activeGuideMode = activeGuide ? normalizeDeduceMode(activeGuide.mode, st) : '';
  const isThisModeGuideActive = !!(activeGuide && activeGuideMode === mode);
  const parkedGuide = (!isThisModeGuideActive && st.deduceModeGuides?.[mode] && Array.isArray(st.deduceModeGuides[mode].stages) && st.deduceModeGuides[mode].stages.length)
    ? st.deduceModeGuides[mode]
    : null;
  const otherActiveGuide = (activeGuide && activeGuideMode !== mode) ? activeGuide : null;
  const guide = isThisModeGuideActive ? activeGuide : null;
  const guideActive = isThisModeGuideActive;
  const collapsedStages = (uiState.deduceCollapsedStagesByMode && uiState.deduceCollapsedStagesByMode[mode]) || uiState.deduceCollapsedStages || {};
  const pickedMap = (uiState.deducePickedStagesByMode && uiState.deducePickedStagesByMode[mode]) || {};
  const pickedList = stages.map((_, i) => i).filter(i => !!pickedMap[i]);
  const dCfg = getDeduceConfig(st);
  const extendDirVal = (uiState.deduceExtendDirByMode && uiState.deduceExtendDirByMode[mode] !== undefined)
    ? uiState.deduceExtendDirByMode[mode]
    : (dCfg.extendDirByMode?.[mode] || '');
  return `
    <div class="dp-card-head" style="margin-bottom:8px;flex-wrap:wrap;gap:6px">
      <div style="min-width:0;flex:1 1 180px">
        <div class="dp-card-title" style="color:#fbcfe8">${esc(expanded.细纲标题 || '120帧4K导演细纲')}</div>
        <div class="dp-sub">专属空间：<b>${esc(modeMeta.label)}</b> · 已拆解为 ${stages.length || 1} 幕跨天长线剧本（与其它模式完全独立，互不覆盖）</div>
      </div>
      <div class="dp-row" style="gap:5px">
        <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-deduce-expanded-all">${ico('copy')}复制整套细纲</button>
        <button class="dp-btn danger sm" data-act="deduce-clear-expanded" data-mode="${mode}" title="删除当前展开的整套细纲并停止本模式引导">${ico('trash')}删除整套细纲</button>
      </div>
    </div>
    <textarea id="dp-deduce-expanded-all" style="position:fixed;left:-9999px;top:-9999px;opacity:0">${esc(formatDeduceMarkdown(null, expanded))}</textarea>

    <div class="dp-kv" style="margin-bottom:9px;border-color:rgba(244,114,182,0.48);background:linear-gradient(135deg,rgba(244,114,182,0.12),rgba(167,139,250,0.08))">
      <div style="display:flex;flex-direction:column;gap:7px">
        <div style="min-width:0">
          <div style="font-weight:700;color:#fde68a;font-size:12px">${ico('film')} 正文分幕悬浮引导注入（${esc(modeMeta.label)} 独立轨）</div>
          <div class="dp-sub" style="margin-top:2px">
            ${otherActiveGuide
              ? `当前悬浮窗正在跑 <b>${esc((DEDUCE_MODE_META[activeGuideMode] || {}).label || activeGuideMode)}</b>（第 ${(Number(otherActiveGuide.currentIdx) || 0) + 1}/${otherActiveGuide.stages?.length || 1} 幕）；切到本模式引导时，对方进度会自动挂起保存，随时可切回！`
              : `开启后自动收起手机进入酒馆正文界面，弹出可拖动悬浮小窗；切换其它模式推演时本轨幕数与进度永久保留！`}
          </div>
        </div>
        <div class="dp-row" style="gap:6px;width:100%">
          ${pickedList.length > 0 ? `<button class="dp-btn primary sm" style="flex:1 1 100%" data-act="deduce-guide-start-picked" data-mode="${mode}">${ico('layers')}一次联合注入已勾选 ${pickedList.length} 幕（第 ${pickedList.map(i => i + 1).join('+')} 幕）</button>` : ''}
          ${guideActive ? `
            <button class="dp-btn emerald sm" style="flex:1 1 auto" data-act="deduce-guide-show">${ico('monitor')}进入正文悬浮窗 (${getNormalizedGuideSelectedIdxs(guide).map(i => i + 1).join('+')}/${guide.stages?.length || 1}幕)</button>
            <button class="dp-btn gold sm" data-act="deduce-guide-start" data-idx="0">${ico('refresh')}重启本轨</button>
            <button class="dp-btn danger sm" data-act="deduce-guide-stop">${ico('stop')}停止</button>
          ` : (parkedGuide ? `
            <button class="dp-btn emerald sm" style="flex:1 1 auto" data-act="deduce-guide-switch-mode" data-val="${mode}">${ico('play')}恢复本模式引导（续第 ${(Number(parkedGuide.currentIdx) || 0) + 1}/${parkedGuide.stages.length} 幕）</button>
            <button class="dp-btn gold sm" data-act="deduce-guide-start" data-idx="0">${ico('refresh')}从第1幕重开</button>
          ` : `
            <button class="dp-btn primary sm full" data-act="deduce-guide-start" data-idx="0">${ico('play')}启用「${esc(modeMeta.label)}」悬浮引导（可在下方勾选多幕联合注入）</button>
          `)}
        </div>
      </div>
    </div>

    ${expanded.女对女谋略核心执行要点 ? `
      <div class="dp-kv" style="margin-bottom:8px;border-color:rgba(244,114,182,0.48);background:rgba(244,114,182,0.06)">
        <b style="color:#fbcfe8">${ico('network')} 本阶段【女→女谋略】核心执行与心态脚本：</b>
        <div style="white-space:pre-wrap;margin-top:4px;line-height:1.62">${esc(expanded.女对女谋略核心执行要点)}</div>
      </div>` : ''}

    ${expanded.本阶段筹码闭环与危机预案 ? `
      <div class="dp-kv" style="margin-bottom:8px;border-color:rgba(56,189,248,0.42)">
        <b style="color:#7dd3fc">${ico('chess')} 本阶段筹码账本与危机反制预案：</b>
        <div style="white-space:pre-wrap;margin-top:4px;line-height:1.58">${esc(expanded.本阶段筹码闭环与危机预案)}</div>
      </div>` : ''}

    ${expanded.相关人物联动戏码 ? `
      <div class="dp-kv" style="margin-bottom:8px;border-color:rgba(251,191,36,0.42)">
        <b style="color:#fde68a">${ico('users')} 相关人物长线联动戏码：</b>
        <div style="white-space:pre-wrap;margin-top:4px;line-height:1.62">${esc(expanded.相关人物联动戏码)}</div>
      </div>` : ''}

    ${expanded.微链总控架构 ? `
      <div class="dp-kv" style="margin-bottom:8px;border-color:rgba(192,132,252,0.45)">
        <b style="color:#e9d5ff">${ico('link')} 微链 / 链中链总控架构：</b>
        <div style="white-space:pre-wrap;margin-top:4px;line-height:1.62">${esc(expanded.微链总控架构)}</div>
      </div>` : ''}

    ${expanded.导演细纲 ? `<div class="dp-deduce-block" id="dp-deduce-expanded-txt"><b style="color:#fbcfe8">【全盘 120 帧 4K 导演总览】</b>\n${esc(expanded.导演细纲)}</div>` : ''}

    ${stages.length ? `
      <div class="dp-kv" style="margin-top:10px;border-color:rgba(52,211,153,0.4);background:rgba(16,185,129,0.06)">
        <div class="dp-label" style="color:#a7f3d0;margin-bottom:4px">${ico('edit')} 续写两幕补充方向（可选 · 点任意幕「续写两幕」时按此方向把握剧情）</div>
        <textarea class="dp-textarea dp-autogrow-ta dp-deduce-extend-dir-input" data-mode="${mode}" rows="2" style="min-height:52px;max-height:220px;resize:vertical;overflow-y:auto;line-height:1.5;font-size:12px" placeholder="如：下一幕安排门外突然响起查岗脚步声、重点加入丝袜撕裂与足交挑逗、把情绪推向嘴硬哭腔求饶、不要切换场景...">${esc(extendDirVal)}</textarea>
      </div>
      <div style="margin-top:10px;display:flex;flex-direction:column;gap:9px">
        ${stages.map((seg, si) => {
          const activeGuideIdxs = guideActive ? getNormalizedGuideSelectedIdxs(guide) : [];
          const isCurrentGuide = guideActive && activeGuideIdxs.includes(si);
          const isPicked = !!pickedMap[si];
          const stageCollapsed = !!collapsedStages[si];
          const isExt = !!seg.isExtended;
          const batchId = seg.extendedBatchId || '';
          const batchCount = batchId ? stages.filter(x => x && x.extendedBatchId === batchId).length : 0;
          const segToyGoal = seg.推进目标与情趣玩具 || seg.推进目标与所需物品 || '';
          return `
          <div class="dp-stage-card" style="${isCurrentGuide ? 'border-color:rgba(52,211,153,0.78);box-shadow:0 0 0 1px rgba(52,211,153,0.3)' : (isPicked ? 'border-color:rgba(192,132,252,0.75)' : (isExt ? 'border-color:rgba(251,191,36,0.58)' : ''))}">
            <div class="dp-row" style="justify-content:space-between;gap:6px;margin-bottom:${stageCollapsed ? '0' : '5px'};flex-wrap:wrap">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1 1 160px">
                <button type="button" class="dp-chip ${isPicked ? 'active' : ''}" style="padding:2px 7px;font-size:10.5px" data-act="deduce-toggle-pick-stage" data-mode="${mode}" data-idx="${si}" title="勾选此幕用于多幕一次联合注入">${isPicked ? `${ico('check')}已选注入` : `${ico('plus')}多幕勾选`}</button>
                <div style="font-weight:700;color:#fde68a;font-size:13px">${esc(seg.阶段名 || `第 ${si + 1} 幕`)}</div>
                ${seg.预计回合 ? `<span class="dp-badge violet">${esc(seg.预计回合)}</span>` : ''}
                ${isExt ? `<span class="dp-badge gold">${ico('spark')}续写幕</span>` : ''}
                ${isCurrentGuide ? `<span class="dp-badge emerald">● 引导注入中</span>` : ''}
              </div>
              <div class="dp-row" style="gap:4px">
                <button class="dp-btn dp-deduce-toggle-btn sm" data-act="deduce-toggle-stage" data-idx="${si}">${stageCollapsed ? `${ico('chevRight')}展开` : `${ico('chevDown')}折叠`}</button>
                <button class="dp-btn emerald sm" data-act="deduce-extend-two" data-idx="${si}" title="保持原时间、原场景、原状态，原地即时加写两幕（每幕8条全新恶俗微链与情趣玩具花样）并同步悬浮窗">${ico('plus')}续写两幕</button>
                ${stages.length > 1 ? `<button class="dp-btn danger sm" data-act="deduce-delete-stage" data-idx="${si}" title="删除这一幕并同步悬浮窗">${ico('trash')}删除</button>` : ''}
                ${stages.length > batchCount && batchCount >= 2 ? `<button class="dp-btn danger sm" data-act="deduce-delete-batch" data-batch="${esc(batchId)}" title="一键删除本次追加的这 ${batchCount} 幕续写">${ico('trash')}删此${batchCount}幕</button>` : ''}
                <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-seg-full-${si}" title="复制这一幕完整细纲与全部提示词">${ico('copy')}复制</button>
                <button class="dp-btn primary sm" data-act="deduce-to-comic" data-mode="${mode}" data-idx="${si}" title="将这一幕 120 帧细纲一键导入「暗网漫画」并生成 NovelAI V5 多格分镜">${ico('comic')}转漫画</button>
                <button class="dp-btn gold sm" data-act="deduce-guide-start" data-idx="${si}" title="从这一幕开始悬浮引导注入并进入正文">${ico('play')}引导</button>
              </div>
            </div>
            <textarea id="dp-seg-full-${si}" style="position:fixed;left:-9999px;top:-9999px;opacity:0">${esc(formatSingleStageCopyText(seg, si, expanded.细纲标题 || ''))}</textarea>
            ${stageCollapsed ? (segToyGoal ? `<div class="dp-sub" style="color:#9ee8c7;margin-top:4px">${ico('zap')} ${esc(segToyGoal)}</div>` : '') : `
              ${seg.场景锚点 ? `<div class="dp-sub" style="color:#93c5fd;margin-bottom:4px"><b>${ico('pin')} 场景时间锚点：</b>${esc(seg.场景锚点)}</div>` : ''}
              ${seg.本幕因果承接 ? `<div class="dp-sub" style="color:#cbd5e1;margin-bottom:4px"><b>${ico('link')} 因果承接：</b>${esc(seg.本幕因果承接)}</div>` : ''}
              ${seg.女方施谋动作与潜台词 ? `<div class="dp-sub" style="color:#fbcfe8;margin-bottom:4px"><b>${ico('network')} 女方施谋与潜台词：</b>${esc(seg.女方施谋动作与潜台词)}</div>` : ''}
              ${seg.防线剥离与情绪落差 ? `<div class="dp-sub" style="color:#fcd34d;margin-bottom:4px"><b>${ico('pulse')} 防线剥离阶梯：</b>${esc(seg.防线剥离与情绪落差)}</div>` : ''}
              ${seg.本幕落袋筹码与下幕钩子 ? `<div class="dp-sub" style="color:#6ee7b7;margin-bottom:5px"><b>${ico('target')} 落袋筹码与下幕钩子：</b>${esc(seg.本幕落袋筹码与下幕钩子)}</div>` : ''}
              ${segToyGoal ? `<div class="dp-sub" style="color:#9ee8c7;margin-bottom:5px"><b>${ico('zap')} 本幕目标与情趣玩具：</b>${esc(segToyGoal)}</div>` : ''}
              ${Array.isArray(seg.多维切入方案) && seg.多维切入方案.length ? `<div class="dp-sub" style="color:#fde68a;margin-bottom:6px"><b>${ico('door')} 多维切入方案：</b>${esc(seg.多维切入方案.join(' ｜ '))}</div>` : ''}
              ${seg['120帧4K分拍细纲'] ? `
                <div class="dp-deduce-block" style="margin-bottom:7px">
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px">
                    <b style="color:#fbcfe8;font-size:11px">120帧4K分拍细纲</b>
                    <button class="dp-btn sm" style="padding:2px 7px;font-size:10px" data-act="copy-text" data-from-id="dp-seg-out-${si}">${ico('copy')}复制细纲</button>
                  </div>
                  <div id="dp-seg-out-${si}" style="white-space:pre-wrap">${esc(seg['120帧4K分拍细纲'])}</div>
                </div>` : ''}
              ${seg.行动指令版 ? `
                <div class="dp-kv" style="margin-top:6px">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap">
                    <b style="color:#a7f3d0;font-size:11.5px">本幕输入词 · 行动指令版</b>
                    <div class="dp-row" style="gap:5px">
                      <button class="dp-btn emerald sm" data-act="copy-text" data-from-id="dp-seg-act-${si}">${ico('copy')}复制</button>
                      <button class="dp-btn primary sm" data-act="fill-st-input" data-from-id="dp-seg-act-${si}">${ico('zap')}填入酒馆输入框</button>
                    </div>
                  </div>
                  <div id="dp-seg-act-${si}" style="white-space:pre-wrap;line-height:1.58;color:#ecfdf5;font-size:12px">${esc(seg.行动指令版)}</div>
                </div>` : ''}
              ${seg.导演细纲锚定版 ? `
                <div class="dp-kv" style="margin-top:6px;border-color:rgba(86,204,242,0.35)">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap">
                    <b style="color:#bae6fd;font-size:11.5px">本幕输入词 · 导演锚定版（防抢跑锁节奏）</b>
                    <div class="dp-row" style="gap:5px">
                      <button class="dp-btn primary sm" data-act="copy-text" data-from-id="dp-seg-dir-${si}">${ico('copy')}复制</button>
                      <button class="dp-btn gold sm" data-act="fill-st-input" data-from-id="dp-seg-dir-${si}">${ico('zap')}填入酒馆输入框</button>
                    </div>
                  </div>
                  <div id="dp-seg-dir-${si}" style="white-space:pre-wrap;line-height:1.58;color:#e0f2fe;font-size:12px">${esc(seg.导演细纲锚定版)}</div>
                </div>` : ''}
            `}
          </div>
        `;
        }).join('')}
      </div>` : ''}

    ${!stages.length && expanded.行动指令版 ? `
      <div class="dp-kv" style="margin-top:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
          <b style="color:#a7f3d0">下一轮输入词 · 行动指令版：</b>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn emerald sm" data-act="copy-text" data-from-id="dp-deduce-prompt-action">${ico('copy')}复制</button>
            <button class="dp-btn primary sm" data-act="fill-st-input" data-from-id="dp-deduce-prompt-action">${ico('zap')}填入酒馆</button>
          </div>
        </div>
        <div id="dp-deduce-prompt-action" style="white-space:pre-wrap;line-height:1.6;color:#ecfdf5">${esc(expanded.行动指令版)}</div>
      </div>` : ''}

    ${!stages.length && expanded.导演细纲锚定版 ? `
      <div class="dp-kv" style="margin-top:8px;border-color:rgba(86,204,242,0.35)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
          <b style="color:#bae6fd">下一轮输入词 · 导演细纲锚定版：</b>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn primary sm" data-act="copy-text" data-from-id="dp-deduce-prompt-director">${ico('copy')}复制</button>
            <button class="dp-btn gold sm" data-act="fill-st-input" data-from-id="dp-deduce-prompt-director">${ico('zap')}填入酒馆</button>
          </div>
        </div>
        <div id="dp-deduce-prompt-director" style="white-space:pre-wrap;line-height:1.6;color:#e0f2fe">${esc(expanded.导演细纲锚定版)}</div>
      </div>` : ''}
  `;
}


/* ==================== 13B. 机密情报 · 三层慢热多米诺连锁战略推演引擎（情报档案+MVU+立体rawYaml · 防爆Token精炼版 · 离场跨天重锚） ==================== */
function parseMvuDayNumber(dateStr = '') {
  const m = String(dateStr || '').match(/第\s*(\d+)\s*[天日]/);
  if (m) return parseInt(m[1], 10);
  const m2 = String(dateStr || '').match(/(\d+)/);
  return m2 ? parseInt(m2[1], 10) : 0;
}

export function getIntelCampaignState(intelKey, stArg = null) {
  const st = stArg || loadPhoneState();
  if (!st.intelCampaigns || typeof st.intelCampaigns !== 'object') return null;
  return st.intelCampaigns[intelKey] || null;
}

function getIntelGapStats(camp, prog, sd) {
  const curDate = sd.学园?.日期 || sd.学园?.当前日期 || '第1天';
  const curPeriod = sd.学园?.时段 || sd.学园?.当前时段 || '下午';
  const curPlace = sd.学园?.当前地点 || '圣樱院';
  const prevDate = camp?.lastAnchorDate || '';
  const prevDayN = parseMvuDayNumber(prevDate);
  const curDayN = parseMvuDayNumber(curDate);
  const elapsedDays = (prevDate && prevDayN > 0 && curDayN >= prevDayN) ? (curDayN - prevDayN) : 0;
  const snap = camp?.lastAnchorSnapshot || {};
  const changedMembers = (prog?.members || []).filter(m => {
    const old = snap[m.name];
    if (!old) return false;
    return Number(old.corruption || 0) !== Number(m.corruption || 0) || !!old.inMvu !== !!m.inMvu;
  }).map(m => `${m.name}(${snap[m.name]?.corruption ?? 0}→${m.corruption})`);
  return { curDate, curPeriod, curPlace, prevDate, elapsedDays, changedMembers };
}

function resolveIntelStrategySelection(dCfg) {
  const entryIds = Array.isArray(dCfg.intelEntryAngles) ? dCfg.intelEntryAngles : [];
  const stratIds = Array.isArray(dCfg.intelStrategies) ? dCfg.intelStrategies : [];
  const sceneIds = Array.isArray(dCfg.intelSceneVectors) ? dCfg.intelSceneVectors : [];

  return {
    chosenEntries: entryIds.length ? INTEL_ENTRY_ANGLES.filter(x => entryIds.includes(x.id)) : [],
    chosenStrategies: stratIds.length ? INTEL_STRATEGY_STYLES.filter(x => stratIds.includes(x.id)) : [],
    chosenScenes: sceneIds.length ? INTEL_SCENE_VECTORS.filter(x => sceneIds.includes(x.id)) : []
  };
}

function formatIntelDimensionPromptBlock(chosenEntries, chosenStrategies, chosenScenes) {
  const entries = chosenEntries.length ? chosenEntries : INTEL_ENTRY_ANGLES;
  const strategies = chosenStrategies.length ? chosenStrategies : INTEL_STRATEGY_STYLES;
  const scenes = chosenScenes.length ? chosenScenes : INTEL_SCENE_VECTORS;

  const entryNote = chosenEntries.length
    ? `【玩家已手选 ${chosenEntries.length} 种维度 A（首攻破口）— 请优先围绕以下选定项执行或有机联动】：`
    : `【玩家未限制维度 A（首攻破口）— 已导入全部 ${entries.length} 种切入点，请由你自主甄选并自由组合（可单选，更鼓励多选叠加或跨阶段切换，不规定只选一个！）】：`;
  const stratNote = chosenStrategies.length
    ? `【玩家已手选 ${chosenStrategies.length} 种维度 B（女→女连锁谋略）— 请优先围绕以下选定项执行或有机联动】：`
    : `【玩家未限制维度 B（女→女连锁谋略）— 已导入全部 ${strategies.length} 种谋略，请由你自主甄选并自由组合（不规定只选一个，不同关系边/不同阶段可灵活搭配不同谋略！）】：`;
  const sceneNote = chosenScenes.length
    ? `【玩家已手选 ${chosenScenes.length} 种维度 C（现实场景载体）— 请优先围绕以下选定项执行或轮换】：`
    : `【玩家未限制维度 C（现实场景载体）— 已导入全部 ${scenes.length} 种现实载体，请由你自主甄选并跨天/跨场次自由轮换组合（不规定只选一个！）】：`;

  return [
    entryNote + '\n' + entries.map((x, i) => `A${i + 1}. ${x.label}（${x.summary}）｜${x.promptRule}`).join('\n'),
    stratNote + '\n' + strategies.map((x, i) => `B${i + 1}. ${x.label}（${x.summary}）｜${x.promptRule}`).join('\n'),
    sceneNote + '\n' + scenes.map((x, i) => `C${i + 1}. ${x.label}：${x.promptRule}`).join('\n')
  ].join('\n\n');
}

async function loadIntelCharactersWorldbookDigest(names = []) {
  const clean = [...new Set((names || []).map(x => String(x || '').trim()).filter(Boolean))];
  if (!clean.length) return { text: '', hitCount: 0 };
  try {
    const hits = await findWorldbookRuleExcerpts(clean.slice(0, 8));
    if (!Array.isArray(hits) || !hits.length) return { text: '', hitCount: 0 };
    const text = hits.slice(0, 8).map(h => `【绑定世界书条目：${h.comment}】\n${String(h.content || '')}`).join('\n\n');
    return { text, hitCount: hits.length };
  } catch {
    return { text: '', hitCount: 0 };
  }
}

/* 严格读取：暗网情报档案 + MVU实时状态 + 立体rawYaml + 绑定的世界书条目提示词（不混入生图英文锚点词） */
function buildIntelNetworkBundle(intelKey, sd, st) {
  const d = (sd.暗网情报库 && sd.暗网情报库[intelKey]) || null;
  if (!d) throw new Error(`未在暗网情报库中找到【${intelKey}】`);
  const prog = getIntelThreePersonProgress(intelKey, d, sd, st);
  const rels = getIntelRelatedProfiles(intelKey, d, st);
  const mvuMap = sd.魔导士 || {};
  const archiveMap = (st && st.characterArchive && typeof st.characterArchive === 'object') ? st.characterArchive : {};

  let yamlLoadedCount = 0;
  const dossierBlocks = [];

  const memberDetails = prog.members.map((m, idx) => {
    const mv = mvuMap[m.name] || null;
    const rp = idx === 0 ? null : (rels[idx - 1] || {});
    const arc = archiveMap[m.name] || null;
    const ov = (arc?.userOverrides && typeof arc.userOverrides === 'object') ? arc.userOverrides : {};

    const rawYaml = String(ov.rawYaml || arc?.rawYaml || arc?.expandedYaml || '').trim();
    const weakness = String(ov.weakness || arc?.weakness || m.weakness || (m.isCore ? d.隐秘弱点 : rp?.隐秘弱点) || '').trim();
    const meiki5d = String(ov.meiki5d || arc?.meiki5d || (m.isCore ? d.五维预备名器 : rp?.五维预备名器) || '').trim();
    const personality = String(ov.personality || arc?.personality || m.personality || '').trim();
    const outfit = String(mv?.衣着 || [mv?.外观?.上衣款式, mv?.外观?.下装款式, mv?.外观?.袜类].filter(Boolean).join('/') || ov.outfit || arc?.outfit || (m.isCore ? d.日常穿搭 : rp?.日常穿搭) || '').trim();
    const faceHair = String(ov.faceHair || arc?.faceHair || (m.isCore ? d.五官肌发 : (rp?.五官肌发 || rp?.外貌身材)) || '').trim();
    const body = String(ov.body || arc?.body || (m.isCore ? d.身材体型 : rp?.身材体型) || '').trim();
    const role = String(ov.role || arc?.role || m.role || '').trim();
    const routine = String(ov.routine || arc?.routine || (m.isCore ? [d.偶遇地点, d.常去原因].filter(Boolean).join(' · ') : '') || '').trim();
    const backstory = String(m.isCore ? (d.背景故事 || '') : (rp?.背景故事 || '')).trim();
    const desire = String(m.isCore ? (d.内心渴望 || '') : (rp?.内心渴望 || '')).trim();

    if (rawYaml) yamlLoadedCount++;

    const lines = [
      `【${m.name}（${m.isCore ? '核心人物' : `关联:${m.relation}`}）】`,
      `基础：${[ov.age || arc?.age || (mv?.年龄 ? `${mv.年龄}岁` : (m.isCore ? d.年龄 : rp?.年龄)), m.rank, role].filter(Boolean).join('｜')}`,
      (body || faceHair) ? `外形：${[body, faceHair].filter(Boolean).join('；')}` : '',
      personality ? `性格：${personality}` : '',
      meiki5d ? `名器：${meiki5d}` : '',
      weakness ? `弱点把柄：${weakness}` : '',
      desire ? `内心渴望：${desire}` : '',
      routine ? `偶遇与日常：${routine}` : '',
      backstory ? `背景：${backstory}` : '',
      outfit ? `实时穿搭：${outfit}` : '',
      rawYaml ? `立体rawYaml：\n${rawYaml}` : ''
    ].filter(Boolean);
    dossierBlocks.push(lines.join('\n'));

    return {
      姓名: m.name,
      身份定位: m.isCore ? '核心人物' : `关联(${m.relation})`,
      性格: personality,
      弱点与把柄: weakness,
      名器: meiki5d,
      含立体YAML: !!rawYaml,
      MVU实时: mv ? {
        堕落: m.corruption,
        好感: m.favor,
        性欲: m.lust,
        实时衣着: outfit,
        把柄: mv.把柄 || '',
        关系: mv.关系 || '',
        阶段判定: m.reached50 ? '满堕≥50' : (m.breached25 ? '已突破≥25(可作女→女跳板)' : '未突破<25')
      } : { 堕落: 0, 阶段判定: '尚未入MVU' }
    };
  });

  return {
    d,
    prog,
    rels,
    memberDetails,
    intelDataDigest: dossierBlocks.join('\n\n'),
    promptStats: { total: prog.members.length, yamlLoadedCount }
  };
}

export async function apiGenerateIntelSandtable(intelKey, extraFocus = '') {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  const key = String(intelKey || dCfg.intelTargetKey || '').trim();
  if (!key) throw new Error('请先选择一份已购机密情报密卷');
  const { prog, memberDetails, intelDataDigest } = buildIntelNetworkBundle(key, sd, st);
  const prevCamp = getIntelCampaignState(key, st) || {};

  const { chosenEntries, chosenStrategies, chosenScenes } = resolveIntelStrategySelection(dCfg);
  const dimPromptBlock = formatIntelDimensionPromptBlock(chosenEntries, chosenStrategies, chosenScenes);

  const lockedFirst = String(dCfg.intelFirstTarget || '').trim();
  const focus = String(extraFocus || dCfg.focusByMode?.intel || '').trim();
  const count = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const recentChat = getRecentChatExcerpt(count, 2600);
  const curDate = sd.学园?.日期 || sd.学园?.当前日期 || '第1天';
  const curPeriod = sd.学园?.时段 || sd.学园?.当前时段 || '下午';
  const curPlace = sd.学园?.当前地点 || '圣樱院';

  const [ruleDigest, wbRes] = await Promise.all([
    loadDirectorRuleDigest().catch(() => ''),
    loadIntelCharactersWorldbookDigest(prog.members.map(m => m.name))
  ]);

  const sys = [
    '你是《现代魔导学院》最精密、最具深谋远虑与心理学穿透力的【第1层 · 机密情报长线三层慢热多米诺战略总师】！',
    DOT_EROTIC_SEMANTIC_RULE,
    '【真源读取】：同步整合下方【暗网情报档案 + MVU实时状态 + 立体rawYaml】与【绑定的世界书规则及角色条目（若有）】。新建情报人物通常尚未创建世界书条目，所以绝对不能因缺少世界书而缺失设定；若已有绑定世界书条目则一并完整参照！',
    `=== 【核心真源：情报档案 + MVU实时状态 + 立体rawYaml】 ===\n${intelDataDigest}`,
    ruleDigest ? `=== 【绑定世界书权威规则提示词】 ===\n${ruleDigest}` : '',
    wbRes.text ? `=== 【绑定世界书角色条目提示词（已有条目照常提供）】 ===\n${wbRes.text}` : '',
    '=== 【三维正交谋略矩阵（未指定项已完整导出全部切入点供你自由选搭）】 ===',
    dimPromptBlock,
    '【第1层核心要求】：',
    `1. **最弱一环精密诊断**：逐一对比三人意志等级、性格软肋、现实困境、对另外两人的杠杆影响力与 MVU 实时堕落值，排出推荐攻略顺位（${lockedFirst ? `玩家已手动锁定首攻【${lockedFirst}】` : 'AI自动诊断最弱一环'}，玩家之后仍可在每阶段自行选择攻略对象）。`,
    '2. **施谋女方“四层心理合理化弧光”**：自我合理化借口 → 动手前的背德紧张与羞耻 → 目睹亲近同性落套时的扭曲暗爽/雌竞快感 → 双双沦陷后的共犯依恋。',
    '3. **慢热长线架构**：阶段Ⅰ~Ⅳ 只是第1层总览（后续第2层为每阶段拆出 4~5 个独立场次、第3层为每个场次各自展开 4~5 幕 120 帧细纲），且必须预设“主角随时会在某幕后离开去干别的事、隔几天再回来”。',
    '严格返回单个合法 JSON 对象：',
    JSON.stringify({
      战役代号: '...',
      核心战略总纲: '180~280字深度总纲',
      三人关系网心理动力学剖析: {
        权力与依赖拓扑: '100~160字',
        道德人设与性压抑反差: '100~160字',
        致命结构缺陷: '80~130字'
      },
      突破口诊断: {
        首攻目标: '姓名',
        推荐攻略顺序: ['1. 姓名（最弱一环，原因...）', '2. 姓名（原因...）', '3. 姓名（压轴，原因...）'],
        突破难度: '低/中/高',
        首攻切入路径: '结合维度A+C',
        推荐理由: '110~170字',
        心理弱点与现实切口: '...',
        阶段Ⅰ落袋筹码清单: ['筹码1', '筹码2', '筹码3']
      },
      女对女关系边: [
        {
          施谋女方: '姓名',
          目标女方: '姓名',
          原始关系与隐秘心结: '...',
          拟用女对女策略: '维度B策略名',
          施谋女方心态演化弧光: '四层渐变：自我合理化借口 → 动手前的背德紧张 → 见证亲友落套的扭曲暗爽 → 共犯依恋',
          前置筹码依赖: '...',
          防线瓦解逻辑: '100~160字',
          戏剧冲突与高潮点: '...'
        }
      ],
      四阶段多米诺路线图: [
        {
          阶段编号: 1,
          阶段标题: '阶段Ⅰ · 最弱一环破口 · 姓名',
          主攻目标: '姓名',
          施谋女方: ['主角/共犯'],
          选用女对女策略: '策略名',
          本阶段切入路径: '维度A/B + 维度C',
          入场前置筹码与状态依赖: '...',
          女方施谋核心脚本: '...',
          目标心理防线剥离阶梯: '初探埋钉(0→5) → 边缘越界(5→13) → 危机半破防(13→23) → 洗脑共犯转化(23→32+)',
          建议场次与幕数: '4~5个独立场次（共约16~25幕慢热推进）',
          因果递进逻辑: '160~240字',
          潜在破绽与危机反制预案: '【破绽风险】... ｜ 【反制翻盘】...',
          本阶段落袋筹码与下阶段接口: '...',
          阶段验收里程碑: '达到堕落≥25并完成心理合理化转化，成为阶段Ⅱ内应跳板'
        }
      ]
    })
  ].filter(Boolean).join('\n\n');

  const userMsg = JSON.stringify({
    情报密卷名: key,
    当前时间地点: `${curDate}·${curPeriod}@${curPlace}`,
    玩家锁定首攻: lockedFirst || '自动诊断最弱一环',
    三维选定: {
      A_首攻破口: chosenEntries.length ? chosenEntries.map(x => x.label) : '未手动锁定（已导入全部维度A，由AI自由甄选并可多选组合）',
      B_女对女谋略: chosenStrategies.length ? chosenStrategies.map(x => x.label) : '未手动锁定（已导入全部维度B，由AI自由甄选并可多选组合）',
      C_现实场景: chosenScenes.length ? chosenScenes.map(x => x.label) : '未手动锁定（已导入全部维度C，由AI自由甄选并跨天轮换）'
    },
    补充方向: focus || '慢热长线、环环相扣、不跳步不速通',
    MVU实时状态: memberDetails,
    离线简报: prevCamp.offlineBriefing || null,
    近期对话: recentChat
  });

  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: Math.max(6000, Number(cfg.maxTokens) || 6000) });
  const parsed = extractJsonBlock(raw);
  if (!parsed || !Array.isArray(parsed.四阶段多米诺路线图) || !parsed.四阶段多米诺路线图.length) {
    throw new Error('战略沙盘 JSON 解析失败，请重试');
  }

  const stNow = loadPhoneState();
  ensureDeduceModeBuckets(stNow);
  const oldCamp = (stNow.intelCampaigns && stNow.intelCampaigns[key]) || {};
  const nextCamp = {
    intelKey: key,
    sandtable: parsed,
    selectedStrategies: chosenStrategies.map(x => x.id),
    selectedEntryAngles: chosenEntries.map(x => x.id),
    selectedSceneVectors: chosenScenes.map(x => x.id),
    firstTarget: lockedFirst || parsed.突破口诊断?.首攻目标 || key,
    phaseSessions: oldCamp.phaseSessions && typeof oldCamp.phaseSessions === 'object' ? oldCamp.phaseSessions : {},
    sessionExpansions: oldCamp.sessionExpansions && typeof oldCamp.sessionExpansions === 'object' ? oldCamp.sessionExpansions : {},
    phaseExpansions: oldCamp.phaseExpansions && typeof oldCamp.phaseExpansions === 'object' ? oldCamp.phaseExpansions : {},
    phaseOverrides: oldCamp.phaseOverrides && typeof oldCamp.phaseOverrides === 'object' ? oldCamp.phaseOverrides : {},
    activePhaseIdx: Number.isInteger(oldCamp.activePhaseIdx) ? oldCamp.activePhaseIdx : 0,
    activeSessionIdx: Number.isInteger(oldCamp.activeSessionIdx) ? oldCamp.activeSessionIdx : 0,
    offlineBriefing: oldCamp.offlineBriefing || null,
    injectOfflineToHud: oldCamp.injectOfflineToHud !== undefined ? !!oldCamp.injectOfflineToHud : true,
    lastAnchorDate: curDate,
    lastAnchorPeriod: curPeriod,
    lastAnchorPlace: curPlace,
    lastAnchorSnapshot: Object.fromEntries(prog.members.map(m => [m.name, { corruption: m.corruption, favor: m.favor, inMvu: m.inMvu }])),
    updatedAt: Date.now()
  };
  stNow.intelCampaigns[key] = nextCamp;
  saveDeduceConfig({ mode: 'intel', intelTargetKey: key });
  const prevSlot = getDeduceModeState(stNow, 'intel');
  setDeduceModeState(stNow, 'intel', { ...prevSlot, mode: 'intel', intelKey: key, sandtableAt: Date.now() });
  savePhoneState(stNow);
  return nextCamp;
}

/* 第2层：针对选定阶段/目标人物，拆解 4~5 个慢热独立攻略场次（精炼防爆Token版） */
export async function apiPlanIntelPhaseSessions(intelKey, phaseIdxInput = 0, overrideTarget = '', phaseNote = '') {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  const key = String(intelKey || dCfg.intelTargetKey || '').trim();
  const camp = getIntelCampaignState(key, st);
  if (!camp || !camp.sandtable || !Array.isArray(camp.sandtable.四阶段多米诺路线图)) {
    throw new Error('请先生成第 1 层全局多米诺战略沙盘');
  }
  const pIdx = Math.max(0, Math.min(camp.sandtable.四阶段多米诺路线图.length - 1, Number(phaseIdxInput) || 0));
  const phase = camp.sandtable.四阶段多米诺路线图[pIdx];
  const nextPhase = camp.sandtable.四阶段多米诺路线图[pIdx + 1] || null;
  const { prog, memberDetails, intelDataDigest } = buildIntelNetworkBundle(key, sd, st);

  const effectiveTarget = String(overrideTarget || camp.phaseOverrides?.[pIdx]?.target || phase.主攻目标 || '').trim();
  const effectiveNote = String(phaseNote || camp.phaseOverrides?.[pIdx]?.note || '').trim();
  const { chosenEntries, chosenStrategies, chosenScenes } = resolveIntelStrategySelection(dCfg);
  const dimPromptBlock = formatIntelDimensionPromptBlock(chosenEntries, chosenStrategies, chosenScenes);

  const curDate = sd.学园?.日期 || sd.学园?.当前日期 || '第1天';
  const curPeriod = sd.学园?.时段 || sd.学园?.当前时段 || '下午';
  const curPlace = sd.学园?.当前地点 || '圣樱院';
  const count = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const recentChat = getRecentChatExcerpt(count, 2400);
  const wbRes = await loadIntelCharactersWorldbookDigest(prog.members.map(m => m.name));

  const sys = [
    '你是《现代魔导学院》最懂“慢热张力与长线层层剥笋”的【第 2 层 · 多场次战役规划导演】！',
    DOT_EROTIC_SEMANTIC_RULE,
    `绝对禁止把【${phase.阶段标题}】（主攻目标：${effectiveTarget}）压缩成一场戏草率攻略完！`,
    '你的任务是：同步精读下方【暗网情报档案 + MVU实时状态 + 立体rawYaml】与【绑定的世界书角色条目（若有）】，把本阶段的攻略拆解为 **4 ~ 5 个各自独立、跨越多日不同现实场合、难度与心理防线逐级递进的【攻略场次方案（Session 1 ~ Session 4/5）】**——每一个场次后续都会在第 3 层被单独展开成 4~5 幕 120 帧八微链细纲！',
    `=== 【核心真源：情报档案 + MVU实时状态 + 立体rawYaml】 ===\n${intelDataDigest}`,
    wbRes.text ? `=== 【绑定世界书角色条目提示词（已有条目照常提供）】 ===\n${wbRes.text}` : '',
    '=== 【第 2 层多场次慢热规划铁律】 ===',
    '1. **拒绝速通（节奏必须稳健耐玩）**：',
    '   - 场次 1【初探试探·暗中埋钉】：只做日常切入、信息差试探、轻微言语/肢体擦边试探或利用漏洞埋下第一枚心理/把柄钉子（预期堕落微升 +3~6，保持体面、绝不急着强行上床！）；',
    '   - 场次 2【压力升温·边缘越界与留证】：消耗场次 1 钉子，引入维度 A/B/C，制造首次难以启齿的暧昧越界与实质小把柄（预期堕落再升 +6~9）；',
    '   - 场次 3【女对女暗算收紧·半破防拉锯】：由施谋女方带着清晰的自我合理化内心戏亲手下套/逼宫/对比刺激，把目标逼到“半推半就、嘴硬哭求却身子先软”的破防临界点（预期堕落再升 +8~11）；',
    '   - 场次 4【危机反制与彻底吃透·共犯转化】：应对目标的最后挣扎或突发查岗/变数并反手收口，完成深度母猪化开发，并让她在余韵中完成心理合理化，正式转化成下一阶段【女→女谋略】的内应跳板（预期堕落突破25~35+ 或冲刺50）；',
    '   - （如目标意志极高或属阶段Ⅲ/Ⅳ，可加写 场次 5【双女合围巩固 / 终局对比验收】）。',
    '2. **场次间筹码严格咬合，同时允许主角随时离场数日**：主角随时可能在中途某幕后选择离开去干别的事、隔几日再回来，因此场次时机写成“择机/间隔数日后的某次现实契机”，并以真实推进逻辑衔接。',
    '3. **三维策略矩阵全面融合（未勾选维度已导出全部备选供自由选搭组合）**：\n' + dimPromptBlock,
    '严格返回单个合法 JSON 对象：',
    JSON.stringify({
      阶段归属: phase.阶段标题 || `阶段${pIdx + 1}`,
      主攻目标: effectiveTarget,
      场次规划总纲: '120~180字：说明这4~5个场次如何跨越不同时间地点，慢热把目标从当前防线一步步推向本阶段里程碑',
      场次列表: [
        {
          场次编号: 1,
          场次标题: '场次 1 · 初探埋钉 · ...',
          建议时机与现实场景: '例：择机/间隔数日后下午 · 对应维度C具体地点',
          主攻目标: effectiveTarget,
          出场与施谋女方: '说明主角单独切入，还是哪位女方配合出场、扮演什么角色',
          选用策略标签: '结合维度A/B/C的具体战术名',
          预期堕落推进区间: '例：0 → 5（慢热埋钉，绝不上床）',
          前置筹码依赖: '承接上一阶段/暗网情报的初始筹码',
          核心剧本与女对女博弈: '150~230字：详细写出本场次怎么开局、女方如何施谋/说辞与内心合理化、如何营造张力但又留有余地给下一场次',
          潜在危机与反制手牌: '本场可能遇到的破绽/警戒反应与应对手牌',
          本场落袋筹码与下场接口: '精确列出本场结束拿到的新筹码/身心反应，以及如何自然引出下一场次'
        }
      ]
    })
  ].filter(Boolean).join('\n\n');

  const userMsg = JSON.stringify({
    情报密卷名: key,
    沙盘总纲: camp.sandtable.核心战略总纲,
    女对女关系边: camp.sandtable.女对女关系边 || [],
    当前阶段: phase,
    下阶段衔接: nextPhase ? { 标题: nextPhase.阶段标题, 入场筹码需求: nextPhase.入场前置筹码与状态依赖 } : '终局验收阶段',
    主攻目标: effectiveTarget,
    补充指令: effectiveNote || '请务必拆出 4~5 个慢热递增场次，每个场次之间筹码严格咬合',
    当前时间地点: `${curDate}·${curPeriod}@${curPlace}`,
    离线简报: camp.offlineBriefing || null,
    MVU实时状态: memberDetails,
    近期对话: recentChat
  });

  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: Math.max(5200, Number(cfg.maxTokens) || 5200) });
  const plan = extractJsonBlock(raw);
  if (!plan || !Array.isArray(plan.场次列表) || !plan.场次列表.length) {
    throw new Error('未能解析本阶段多场次方案 JSON，请重试');
  }
  plan.intelKey = key;
  plan.phaseIdx = pIdx;
  plan.target = effectiveTarget;
  plan.note = effectiveNote;
  plan.updatedAt = Date.now();

  const stNow = loadPhoneState();
  ensureDeduceModeBuckets(stNow);
  const cNow = stNow.intelCampaigns[key] || camp;
  if (!cNow.phaseSessions || typeof cNow.phaseSessions !== 'object') cNow.phaseSessions = {};
  if (!cNow.phaseOverrides || typeof cNow.phaseOverrides !== 'object') cNow.phaseOverrides = {};
  cNow.phaseSessions[pIdx] = plan;
  cNow.phaseOverrides[pIdx] = { target: effectiveTarget, note: effectiveNote };
  cNow.activePhaseIdx = pIdx;
  cNow.lastAnchorDate = curDate;
  cNow.lastAnchorPeriod = curPeriod;
  cNow.lastAnchorPlace = curPlace;
  cNow.updatedAt = Date.now();
  stNow.intelCampaigns[key] = cNow;
  savePhoneState(stNow);
  return { plan, phaseIdx: pIdx, campaign: cNow };
}

/* 第3层：选中任意单个【场次】，展开为该场次的 4~5 幕 120 帧八微链导演细纲（完整高质量输出 + 绑定世界书条目照常提供） */
export async function apiExpandIntelSession(intelKey, phaseIdxInput = 0, sessionIdxInput = 0, sessionNote = '') {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  const key = String(intelKey || dCfg.intelTargetKey || '').trim();
  const camp = getIntelCampaignState(key, st);
  if (!camp || !camp.sandtable || !Array.isArray(camp.sandtable.四阶段多米诺路线图)) {
    throw new Error('请先生成第 1 层战略沙盘');
  }
  const pIdx = Math.max(0, Math.min(camp.sandtable.四阶段多米诺路线图.length - 1, Number(phaseIdxInput) || 0));
  const phase = camp.sandtable.四阶段多米诺路线图[pIdx];
  const phasePlan = camp.phaseSessions?.[pIdx];
  if (!phasePlan || !Array.isArray(phasePlan.场次列表) || !phasePlan.场次列表.length) {
    throw new Error('请先点击「第2步：拆解本阶段多场次方案」，再展开具体场次细纲！');
  }
  const sIdx = Math.max(0, Math.min(phasePlan.场次列表.length - 1, Number(sessionIdxInput) || 0));
  const curSession = phasePlan.场次列表[sIdx];
  const prevSession = sIdx > 0 ? phasePlan.场次列表[sIdx - 1] : null;
  const nextSession = sIdx + 1 < phasePlan.场次列表.length ? phasePlan.场次列表[sIdx + 1] : null;

  const { prog, memberDetails, intelDataDigest } = buildIntelNetworkBundle(key, sd, st);
  const effectiveTarget = String(curSession.主攻目标 || phasePlan.target || camp.phaseOverrides?.[pIdx]?.target || phase.主攻目标 || '').trim();
  const extraSessNote = String(sessionNote || '').trim();
  const { chosenEntries, chosenStrategies, chosenScenes } = resolveIntelStrategySelection(dCfg);
  const dimPromptBlock = formatIntelDimensionPromptBlock(chosenEntries, chosenStrategies, chosenScenes);

  const curDate = sd.学园?.日期 || sd.学园?.当前日期 || '第1天';
  const curPeriod = sd.学园?.时段 || sd.学园?.当前时段 || '下午';
  const curPlace = sd.学园?.当前地点 || '圣樱院';
  const count = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const recentChat = getRecentChatExcerpt(count, 2400);
  const [ruleDigest, wbRes] = await Promise.all([
    loadDirectorRuleDigest().catch(() => ''),
    loadIntelCharactersWorldbookDigest(prog.members.map(m => m.name))
  ]);

  const sys = [
    '你是《现代魔导学院》最擅长“慢热心理博弈 × 八微链 4K 分拍 × 女方谋略连锁 × 恶俗重构”的【第 3 层 · 单场次 120 帧总导演】！',
    `本轮**只展开【${curSession.场次标题 || `场次${sIdx + 1}`}】这一个场次**，请精密拆成 **4 ~ 5 幕**，让这一场戏的心理递进、语言交锋、女方施谋与肉欲沦陷写足写透！`,
    `=== 【核心真源：情报档案 + MVU实时状态 + 立体rawYaml】 ===\n${intelDataDigest}`,
    ruleDigest ? `=== 【绑定世界书权威规则提示词】 ===\n${ruleDigest}` : '',
    wbRes.text ? `=== 【绑定世界书角色条目提示词（已有条目照常提供）】 ===\n${wbRes.text}` : '',
    '【六大强制导演铁律】',
    `1. **严格锁死本场慢热刻度（严禁抢跑后续场次！）**：必须卡准本场预期堕落区间【${curSession.预期堕落推进区间 || '稳步微升'}】与落袋终点【${curSession.本场落袋筹码与下场接口 || ''}】。${nextSession ? `后续还有【${nextSession.场次标题}】，本场绝对不准把目标一次性吃干抹净或提前演完后续场次！` : '本场为本阶段压轴收网，请写透高潮与共犯转化！'}`,
    '2. **每一幕末尾必须让主角自由选“接着还是走”（绝不替主角做主！）**：每一幕结尾都必须留白，给出明确三选一 `A【先离开/切场去干别的事】｜B【留下继续推进/再深一步】｜C【突发变数/危机反制】`，随时允许主角中途抽身去干别的事、过几天再来！',
    '3. **八条互不重复微链 + 情趣玩具优先**：每幕 `120帧4K分拍细纲` 必须写满 **8 条**（`[微链1]` ~ `[微链8]`，660~980字），紧密融合角色原生性格、弱点把柄、名器特征、实时穿搭破绽与情趣玩具花样，并在末尾附 `2句白话(导演指令：...)` + 自由去留选项。',
    '4. **女方对女方施谋内心戏**：只要本场有女方配合/施谋，必须写出她“自我合理化 → 背德羞耻 → 见证亲友落套的扭曲暗爽 → 共犯依恋”心理弧光与潜台词。',
    '5. **跨天/实时衣着同步**：不锁死旧衣物，服从正文实时穿搭与世界书换装规则；允许并自然衔接主角离场多日后的重逢。',
    `6. **恶俗重构与性格语义铁律**：${VULGAR_RECONSTRUCT_RULE} ｜ ${DOT_EROTIC_SEMANTIC_RULE} ｜ ${WARDROBE_SYNC_IRON_RULE}`,
    `=== 【三维策略矩阵参考（未手选维度已完整导入全部切入点，可自由选择与多选组合）】 ===\n${dimPromptBlock}`,
    '严格返回单个合法 JSON 对象：',
    JSON.stringify({
      细纲标题: `${phase.阶段标题 || ''} · ${curSession.场次标题 || `场次${sIdx + 1}`}`,
      阶段归属: phase.阶段标题 || `阶段${pIdx + 1}`,
      场次归属: curSession.场次标题 || `场次${sIdx + 1}`,
      导演细纲: '120~200字：本场次4~5幕慢热因果流与情绪转折总览',
      女对女谋略核心执行要点: '120~180字',
      本阶段筹码闭环与危机预案: '110~170字',
      微链总控架构: '100~160字',
      分段列表: [
        {
          阶段名: '第1幕 · 破冰试探与心理借口',
          预计回合: '第1~2轮',
          场景锚点: `${curDate}·${curPeriod}｜具体现实场景`,
          本幕因果承接: '本幕为何自然发生、如何承接上一幕/上一场落袋筹码',
          女方施谋动作与潜台词: '具体施谋动作、施压说辞与内心合理化独白',
          防线剥离与情绪落差: '目标的防线如何松动（嘴硬 vs 呼吸/夹腿/羞耻感）',
          本幕落袋筹码与下幕钩子: '拿到的实质筹码与下一幕天然钩子',
          推进目标与情趣玩具: '推进增量 + 情趣玩具玩法',
          多维切入方案: ['切入1：...', '切入2：...'],
          '120帧4K分拍细纲': '660~980字：完整[微链1]~[微链8]+2句白话(导演指令：...)+结尾三选一A【先离开/切场去干别的事】｜B【留下继续推进】｜C【突发变数/危机反制】',
          行动指令版: '80~140字第一人称可执行行动指令',
          导演细纲锚定版: '240~380字：本幕核心行动 + [导演指令：要求8微链写满、严守本场刻度不抢跑后场、实时衣着同步、结尾留A离开/B继续/C变数让主角自选]'
        }
      ]
    })
  ].filter(Boolean).join('\n\n');

  const userMsg = JSON.stringify({
    情报密卷名: key,
    当前时间地点: `${curDate}·${curPeriod}@${curPlace}`,
    上一场次落袋: prevSession ? prevSession.本场落袋筹码与下场接口 : '本阶段首场开局',
    当前正在展开的场次方案: curSession,
    下一场次预告_严禁本场抢跑演完: nextSession ? { 标题: nextSession.场次标题, 目标区间: nextSession.预期堕落推进区间 } : '本阶段收网完毕',
    额外微调指示: extraSessNote || phasePlan.note || '无',
    离线简报: camp.offlineBriefing || null,
    MVU实时状态: memberDetails,
    近期对话: recentChat
  });

  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: Math.max(6400, Number(cfg.maxTokens) || 6400) });
  const expanded = extractJsonBlock(raw);
  if (!expanded || !Array.isArray(expanded.分段列表) || !expanded.分段列表.length) {
    throw new Error('未能解析本场次 120 帧细纲 JSON，请重试');
  }
  if (!expanded.导演细纲 && expanded.导演总览) expanded.导演细纲 = expanded.导演总览;
  expanded.intelKey = key;
  expanded.phaseIdx = pIdx;
  expanded.sessionIdx = sIdx;
  expanded.phaseTitle = phase.阶段标题 || `阶段${pIdx + 1}`;
  expanded.sessionTitle = curSession.场次标题 || `场次${sIdx + 1}`;
  expanded.effectiveTarget = effectiveTarget;

  const stNow = loadPhoneState();
  ensureDeduceModeBuckets(stNow);
  const cNow = stNow.intelCampaigns[key] || camp;
  if (!cNow.sessionExpansions || typeof cNow.sessionExpansions !== 'object') cNow.sessionExpansions = {};
  if (!cNow.sessionNotes || typeof cNow.sessionNotes !== 'object') cNow.sessionNotes = {};
  cNow.sessionExpansions[`${pIdx}:${sIdx}`] = expanded;
  if (extraSessNote) cNow.sessionNotes[`${pIdx}:${sIdx}`] = extraSessNote;
  cNow.activePhaseIdx = pIdx;
  cNow.activeSessionIdx = sIdx;
  cNow.lastAnchorDate = curDate;
  cNow.lastAnchorPeriod = curPeriod;
  cNow.lastAnchorPlace = curPlace;
  cNow.lastAnchorSnapshot = Object.fromEntries(prog.members.map(m => [m.name, { corruption: m.corruption, favor: m.favor, inMvu: m.inMvu }]));
  cNow.updatedAt = Date.now();
  stNow.intelCampaigns[key] = cNow;

  const prevSlot = getDeduceModeState(stNow, 'intel');
  setDeduceModeState(stNow, 'intel', {
    ...prevSlot,
    mode: 'intel',
    intelKey: key,
    activePhaseIdx: pIdx,
    activeSessionIdx: sIdx,
    expanded,
    updatedAt: Date.now()
  });
  savePhoneState(stNow);
  return { expanded, phaseIdx: pIdx, sessionIdx: sIdx, campaign: cNow };
}

export function loadIntelSessionIntoExpanded(intelKey, phaseIdx, sessionIdx) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const camp = st.intelCampaigns?.[intelKey];
  const exp = camp?.sessionExpansions?.[`${phaseIdx}:${sessionIdx}`];
  if (!exp) throw new Error('该场次尚未展开 120 帧细纲');
  camp.activePhaseIdx = Number(phaseIdx) || 0;
  camp.activeSessionIdx = Number(sessionIdx) || 0;
  const prevSlot = getDeduceModeState(st, 'intel');
  setDeduceModeState(st, 'intel', {
    ...prevSlot,
    mode: 'intel',
    intelKey,
    activePhaseIdx: camp.activePhaseIdx,
    activeSessionIdx: camp.activeSessionIdx,
    expanded: exp
  });
  savePhoneState(st);
  return exp;
}

export async function apiExpandIntelPhase(intelKey, phaseIdxInput = 0, overrideTarget = '', phaseNote = '') {
  return apiPlanIntelPhaseSessions(intelKey, phaseIdxInput, overrideTarget, phaseNote);
}

export function loadIntelPhaseIntoExpanded(intelKey, phaseIdx) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const camp = st.intelCampaigns?.[intelKey];
  const firstSessKey = Object.keys(camp?.sessionExpansions || {}).find(k => k.startsWith(`${phaseIdx}:`));
  const exp = (firstSessKey ? camp.sessionExpansions[firstSessKey] : null) || camp?.phaseExpansions?.[phaseIdx];
  if (!exp) throw new Error('该阶段尚未展开细纲');
  camp.activePhaseIdx = Number(phaseIdx) || 0;
  if (exp.sessionIdx !== undefined) camp.activeSessionIdx = Number(exp.sessionIdx) || 0;
  const prevSlot = getDeduceModeState(st, 'intel');
  setDeduceModeState(st, 'intel', {
    ...prevSlot,
    mode: 'intel',
    intelKey,
    activePhaseIdx: camp.activePhaseIdx,
    activeSessionIdx: camp.activeSessionIdx || 0,
    expanded: exp
  });
  savePhoneState(st);
  return exp;
}

export async function apiSyncIntelOfflineLife(intelKey) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  const key = String(intelKey || dCfg.intelTargetKey || '').trim();
  if (!key) throw new Error('请先选择一份机密情报密卷');
  const { prog, memberDetails, intelDataDigest } = buildIntelNetworkBundle(key, sd, st);
  const camp = getIntelCampaignState(key, st) || { intelKey: key };

  const prevDate = camp.lastAnchorDate || '首次追踪';
  const prevPeriod = camp.lastAnchorPeriod || '';
  const curDate = sd.学园?.日期 || sd.学园?.当前日期 || '第1天';
  const curPeriod = sd.学园?.时段 || sd.学园?.当前时段 || '下午';
  const curPlace = sd.学园?.当前地点 || '圣樱院';
  const prevDayN = parseMvuDayNumber(prevDate);
  const curDayN = parseMvuDayNumber(curDate);
  const elapsedDays = (prevDayN > 0 && curDayN >= prevDayN) ? (curDayN - prevDayN) : 0;
  const count = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const recentChat = getRecentChatExcerpt(count, 2200);
  const { chosenEntries, chosenStrategies, chosenScenes } = resolveIntelStrategySelection(dCfg);
  const dimPromptBlock = formatIntelDimensionPromptBlock(chosenEntries, chosenStrategies, chosenScenes);
  const wbRes = await loadIntelCharactersWorldbookDigest(prog.members.map(m => m.name));

  const sys = [
    '你是《现代魔导学院》的【活世界离线生活模拟与局势重锚官】。',
    DOT_EROTIC_SEMANTIC_RULE,
    `主角把目光放在其它事件上的这 ${elapsedDays} 天里，【${key}】三人关系网并没有冻结！请结合下方【情报档案 + MVU实时状态 + 立体rawYaml】与【绑定的世界书角色条目（若有）】，模拟她们的独立生活运转、相互试探与私下情绪暗涌，并给出 3 个当下立刻切入的自然重逢契机。`,
    `=== 【核心真源：情报档案 + MVU实时状态 + 立体rawYaml】 ===\n${intelDataDigest}`,
    wbRes.text ? `=== 【绑定世界书角色条目提示词（已有条目照常提供）】 ===\n${wbRes.text}` : '',
    `=== 【切入与谋略参照（未选维度已完整导入供自由选搭）】 ===\n${dimPromptBlock}`,
    '严格返回单个合法 JSON 对象：',
    '{"时间跨度总结":"距上次锚点已过去X天（当前：...）","各成员离线日常":[{"姓名":"...","表层生活动态":"70~110字真实生活与学园活动","暗面情感与身体暗涌":"70~120字私密反应/对主角的戒心或思念/生理变化","当前最新出没点与破绽":"..."}],"女方私下暗中互动":"120~190字描述主角缺席时她们之间发生的私下对话/暗中试探/微妙气氛变化","当下切入契机":[{"标题":"契机1：...","切入场景":"具体地点与时机","行动建议":"80~130字"},{"标题":"契机2：...","切入场景":"...","行动建议":"..."},{"标题":"契机3：...","切入场景":"...","行动建议":"..."}]}'
  ].filter(Boolean).join('\n\n');

  const userMsg = JSON.stringify({
    情报密卷名: key,
    上次锚点: `${prevDate} ${prevPeriod}`.trim(),
    当前实时: `${curDate}·${curPeriod}@${curPlace}`,
    间隔天数: elapsedDays,
    上次快照: camp.lastAnchorSnapshot || {},
    当前MVU档案: memberDetails,
    沙盘总纲: camp.sandtable?.核心战略总纲 || '',
    近期对话: recentChat
  });

  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: Math.max(3200, Number(cfg.maxTokens) || 3200) });
  const briefing = extractJsonBlock(raw);
  if (!briefing || !Array.isArray(briefing.各成员离线日常)) {
    throw new Error('离线生活简报 JSON 解析失败，请重试');
  }
  briefing.syncedAt = Date.now();
  briefing.prevAnchor = `${prevDate} ${prevPeriod}`.trim();
  briefing.curAnchor = `${curDate} · ${curPeriod} @ ${curPlace}`;
  briefing.elapsedDays = elapsedDays;

  const stNow = loadPhoneState();
  ensureDeduceModeBuckets(stNow);
  const nextCamp = {
    ...(stNow.intelCampaigns[key] || { intelKey: key, phaseSessions: {}, sessionExpansions: {}, phaseOverrides: {}, activePhaseIdx: 0, activeSessionIdx: 0 }),
    offlineBriefing: briefing,
    injectOfflineToHud: stNow.intelCampaigns[key]?.injectOfflineToHud !== undefined ? !!stNow.intelCampaigns[key].injectOfflineToHud : true,
    lastAnchorDate: curDate,
    lastAnchorPeriod: curPeriod,
    lastAnchorPlace: curPlace,
    lastAnchorSnapshot: Object.fromEntries(prog.members.map(m => [m.name, { corruption: m.corruption, favor: m.favor, inMvu: m.inMvu }])),
    updatedAt: Date.now()
  };
  stNow.intelCampaigns[key] = nextCamp;
  savePhoneState(stNow);
  return briefing;
}

/* 主角去干别的事好几天后回来：一键模拟离线变化 + 把当前场次/幕次时钟与MVU偏差重锚到现在 */
export async function apiReanchorIntelAfterGap(intelKey) {
  const briefing = await apiSyncIntelOfflineLife(intelKey);
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const key = String(intelKey || getDeduceConfig(st).intelTargetKey || '').trim();
  const camp = st.intelCampaigns?.[key];
  const sd = readMvuVars().stat_data;
  const curDate = sd.学园?.日期 || sd.学园?.当前日期 || '第1天';
  const curPeriod = sd.学园?.时段 || sd.学园?.当前时段 || '下午';
  const curPlace = sd.学园?.当前地点 || '圣樱院';

  const dState = getDeduceModeState(st, 'intel');
  const exp = dState?.expanded;
  if (exp && exp.intelKey === key && Array.isArray(exp.分段列表) && exp.分段列表.length) {
    const hook0 = briefing.当下切入契机?.[0];
    const g = st.deduceModeGuides?.intel;
    const curActIdx = (g && Number.isFinite(Number(g.currentIdx))) ? Math.min(exp.分段列表.length - 1, Number(g.currentIdx)) : 0;
    const seg = exp.分段列表[curActIdx];
    if (seg) {
      seg.场景锚点 = `${curDate}·${curPeriod} @ ${hook0?.切入场景 || curPlace}（离线${briefing.elapsedDays || 0}天后重逢）`;
      if (hook0?.行动建议) {
        seg.本幕因果承接 = `【离场${briefing.elapsedDays || 0}天后重锚】${hook0.行动建议}（原承接：${seg.本幕因果承接 || ''}）`;
      }
    }
    const sKey = `${Number(exp.phaseIdx) || 0}:${Number(exp.sessionIdx) || 0}`;
    if (camp?.sessionExpansions?.[sKey]) camp.sessionExpansions[sKey] = exp;
    setDeduceModeState(st, 'intel', { ...dState, expanded: exp });
    if (g && Array.isArray(g.stages) && g.stages[curActIdx]) {
      g.stages[curActIdx].sceneAnchor = seg.场景锚点;
      if (st.deduceGuide?.active && normalizeDeduceMode(st.deduceGuide.mode, st) === 'intel') {
        st.deduceGuide.stages[curActIdx].sceneAnchor = seg.场景锚点;
      }
    }
    savePhoneState(st);
    if (st.deduceGuide?.active && normalizeDeduceMode(st.deduceGuide.mode, st) === 'intel') {
      syncDeduceGuideInjection(st.deduceGuide);
    }
  }
  return briefing;
}

export function toggleIntelOfflineInjectToHud(intelKey) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const camp = st.intelCampaigns?.[intelKey];
  if (!camp) return false;
  camp.injectOfflineToHud = !camp.injectOfflineToHud;
  savePhoneState(st);
  return camp.injectOfflineToHud;
}

function renderIntelDeduceWorkspace(ui, sd, st, dCfg, dState, expanded) {
  const intelEntries = Object.entries(sd.暗网情报库 || {});
  const intelKeys = intelEntries.map(([k]) => k);
  let activeKey = dCfg.intelTargetKey && sd.暗网情报库?.[dCfg.intelTargetKey]
    ? dCfg.intelTargetKey
    : (intelKeys[0] || '');

  if (!activeKey) {
    return `
      <div class="dp-card">
        <div class="dp-card-title">${ico('network')} 机密情报 · 三层慢热多米诺推演</div>
        <div class="dp-empty" style="margin-top:8px">
          当前暗网情报库还没有已购机密情报密卷<br>
          <button class="dp-btn primary sm" style="margin-top:10px" data-act="open-app" data-app="intel">前往【暗网情报】选购 3 人关系网密卷</button>
        </div>
      </div>
    `;
  }

  const bundle = buildIntelNetworkBundle(activeKey, sd, st);
  const { prog, promptStats } = bundle;
  const camp = getIntelCampaignState(activeKey, st);
  const sandtable = camp?.sandtable || null;
  const offline = camp?.offlineBriefing || null;
  const gap = getIntelGapStats(camp, prog, sd);
  const selectedEntrySet = new Set(dCfg.intelEntryAngles || []);
  const selectedStratSet = new Set(dCfg.intelStrategies || []);
  const selectedSceneSet = new Set(dCfg.intelSceneVectors || []);
  const focusVal = (ui.deduceFocusByMode && ui.deduceFocusByMode.intel !== undefined)
    ? ui.deduceFocusByMode.intel
    : (dCfg.focusByMode?.intel || '');
  const collapsedTopo = !!ui.intelCollapseTopo;
  const collapsedOffline = ui.intelCollapseOffline !== undefined ? !!ui.intelCollapseOffline : false;
  const collapsedPhases = ui.intelCollapsedPhases || {};

  const activeExpanded = (expanded && expanded.intelKey === activeKey) ? expanded : null;
  const psych = sandtable?.三人关系网心理动力学剖析 || null;

  return `
    <div class="dp-card accent">
      <div class="dp-field" style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
          <span class="dp-label" style="margin:0">① 绑定已购机密情报密卷（共 ${intelKeys.length} 份 · 情报档案 + MVU + 立体YAML + 绑定世界书）</span>
          <span class="dp-badge cyan">真源：情报+MVU+世界书 · ${promptStats.yamlLoadedCount}/${promptStats.total} 立体YAML</span>
        </div>
        <select class="dp-select" id="dp-intel-deduce-sel">
          ${intelEntries.map(([k, item]) => {
            const p = getIntelThreePersonProgress(k, item, sd, st);
            const names = p.members.map(m => m.name).join(' / ');
            return `<option value="${esc(k)}" ${k === activeKey ? 'selected' : ''}>【${esc(k)}】(${esc(names)}) · 堕落达标 ${p.reachedCount}/3 · 10倍奖 ${p.rewardPts}点</option>`;
          }).join('')}
        </select>
      </div>

      ${(gap.elapsedDays > 0 || gap.changedMembers.length) ? `
        <div class="dp-kv" style="margin-bottom:8px;border-color:rgba(251,191,36,0.65);background:rgba(251,191,36,0.1)">
          <div style="font-size:11.5px;font-weight:700;color:#fde68a">${ico('clock')} 检测到主角已离场去干别的事：${gap.elapsedDays > 0 ? `已过 ${gap.elapsedDays} 天（${esc(gap.prevDate)} → ${esc(gap.curDate)}）` : ''}${gap.changedMembers.length ? ` ｜ MVU变化：${esc(gap.changedMembers.join('、'))}` : ''}</div>
          <div class="dp-sub" style="margin:3px 0 6px;color:#fef3c7">悬浮引导注入已自动附带跨天衔接纪律；建议点击下方一键同步离线变化并把当前场次重锚到今天（${esc(gap.curDate)}·${esc(gap.curPeriod)}）！</div>
          <div class="dp-row" style="gap:6px">
            <button class="dp-btn gold sm" data-act="intel-reanchor-gap" data-key="${esc(activeKey)}">${ico('refresh')}一键模拟离线${gap.elapsedDays > 0 ? `${gap.elapsedDays}天` : ''}并重锚当前场次</button>
            <button class="dp-btn cyan sm" data-act="intel-sync-offline" data-key="${esc(activeKey)}">仅更新离线简报</button>
          </div>
        </div>
      ` : ''}

      <div class="dp-kv" style="border-color:${prog.canClaim ? 'rgba(251,191,36,0.58)' : 'rgba(167,139,250,0.34)'};background:${prog.canClaim ? 'rgba(251,191,36,0.08)' : 'rgba(15,23,42,0.45)'}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
          <b style="color:#fde68a">${ico('network')} 3人多米诺网络实时进度（目标：全员 MVU 堕落值 ≥ 50）</b>
          <span class="dp-badge ${prog.claimed ? 'emerald' : (prog.canClaim ? 'gold' : 'violet')}">购价 ${prog.purchaseCost} → 10倍奖 ${prog.rewardPts}点 + 豪礼</span>
        </div>
        <div class="dp-intel-members-grid" style="margin-top:6px">
          ${prog.members.map(m => {
            const pct = Math.max(0, Math.min(100, Math.round((m.corruption / 50) * 100)));
            const statusTag = m.reached50 ? '已满堕·终极共犯' : (m.breached25 ? '已突破·可作跳板' : (m.inMvu ? '攻略中' : '未入MVU'));
            const badgeCls = m.reached50 ? 'emerald' : (m.breached25 ? 'gold' : (m.inMvu ? 'cyan' : ''));
            return `
              <div class="dp-intel-member-pill">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                  <b style="font-size:11.5px;color:#f8fafc">${m.isCore ? ico('star') : ''}${esc(m.name)}</b>
                  <span class="dp-badge ${badgeCls}" style="font-size:9px">${esc(statusTag)}</span>
                </div>
                <div class="dp-sub" style="font-size:10px;margin:2px 0">${esc(m.relation)} · 堕落 <b>${m.corruption}/50</b>${m.inMvu ? ` · 好感 ${m.favor}` : ''}</div>
                <div class="dp-progress-track"><div class="dp-progress-fill ${m.reached50 ? 'done' : ''}" style="width:${pct}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="dp-row" style="margin-top:7px;gap:6px">
          ${prog.claimed
            ? `<span class="dp-badge emerald">${ico('check')}10倍暗网赏金与豪华礼包已验收发放</span>`
            : (prog.canClaim
              ? `<button class="dp-btn gold sm" data-act="intel-claim-reward" data-name="${esc(activeKey)}">${ico('award')}全员达标！验收领 +${prog.rewardPts}点 + 40声望 + 豪华礼包</button>`
              : `<span class="dp-sub" style="margin:0">验收进度：<b>${prog.reachedCount}/3</b> 人达成堕落≥50（每幕末尾皆可自由选离开/继续）</span>`)}
          ${!prog.hasFullThree ? `<button class="dp-btn violet sm" data-act="intel-supplement-rel" data-name="${esc(activeKey)}">${ico('spark')}补全3人关系网</button>` : ''}
        </div>
      </div>

      <div class="dp-field" style="margin-top:8px;margin-bottom:6px">
        <span class="dp-label">② 维度 A · 首攻破口与切入方式（可多选；不选则将全部切入点导入提示词由 AI 自由组合）</span>
        <div class="dp-chip-group">
          ${INTEL_ENTRY_ANGLES.map(item => `
            <button type="button" class="dp-chip ${selectedEntrySet.has(item.id) ? 'active' : ''}" data-act="intel-toggle-entry" data-val="${item.id}" title="${esc(item.summary)}">
              ${ico(item.icon)}${esc(item.label)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="dp-field" style="margin-top:6px;margin-bottom:6px">
        <span class="dp-label">③ 维度 B · 女方对女方连锁谋略（<b>女→女施谋</b> · 可多选；不选则导出全部谋略由 AI 自由选搭）</span>
        <div class="dp-chip-group">
          ${INTEL_STRATEGY_STYLES.map(stItem => `
            <button type="button" class="dp-chip ${selectedStratSet.has(stItem.id) ? 'active' : ''}" data-act="intel-toggle-strategy" data-val="${stItem.id}" title="${esc(stItem.summary)}">
              ${ico(stItem.icon)}${esc(stItem.label)}
            </button>
          `).join('')}
        </div>
        ${selectedStratSet.size > 0 ? `
          <div class="dp-kv" style="margin-top:5px;padding:6px 8px;border-color:rgba(244,114,182,0.34)">
            ${INTEL_STRATEGY_STYLES.filter(x => selectedStratSet.has(x.id)).map(x => `<div style="font-size:10.6px;line-height:1.45"><b style="color:#fbcfe8">${ico(x.icon)}${esc(x.label)}</b>：${esc(x.summary)}</div>`).join('')}
          </div>
        ` : ''}
      </div>

      <div class="dp-field" style="margin-top:6px;margin-bottom:6px">
        <span class="dp-label">④ 维度 C · 现实场景与事件切入载体（可多选；不选则导出全部载体由 AI 自由轮换）</span>
        <div class="dp-chip-group">
          ${INTEL_SCENE_VECTORS.map(sc => `
            <button type="button" class="dp-chip ${selectedSceneSet.has(sc.id) ? 'active' : ''}" data-act="intel-toggle-scene" data-val="${sc.id}" title="${esc(sc.promptRule)}">
              ${ico(sc.icon)}${esc(sc.label)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="dp-field" style="margin-top:6px;margin-bottom:6px">
        <span class="dp-label">⑤ 首攻突破口（默认 AI 诊断最弱一环，也可随时手动锁定）</span>
        <select class="dp-select" id="dp-intel-first-target">
          <option value="" ${!dCfg.intelFirstTarget ? 'selected' : ''}>AI 自动诊断最弱一环与推荐攻略顺序（推荐）</option>
          ${prog.members.map(m => `<option value="${esc(m.name)}" ${dCfg.intelFirstTarget === m.name ? 'selected' : ''}>手动锁定首攻：${esc(m.name)}（${esc(m.relation)} · 当前堕落 ${m.corruption}）</option>`).join('')}
        </select>
      </div>

      <div class="dp-field" style="margin-top:6px;margin-bottom:6px">
        <span class="dp-label">⑥ 战略补充方向（可选）</span>
        <textarea class="dp-textarea dp-autogrow-ta" id="dp-deduce-focus" rows="2" style="min-height:58px;max-height:240px;resize:vertical" placeholder="例如：慢热推进，主角可能随时先去干别的隔几天再来；先试探妹妹再由妹妹下套给姐姐…">${esc(focusVal)}</textarea>
      </div>

      <div class="dp-row" style="gap:6px">
        <button class="dp-btn primary" style="flex:1 1 180px" data-act="intel-gen-sandtable" data-key="${esc(activeKey)}">${ico('compass')}${sandtable ? '重算第1层：最弱一环与战略沙盘' : '第1步：分析最弱一环与战略沙盘'}</button>
        <button class="dp-btn cyan" style="flex:1 1 150px" data-act="intel-sync-offline" data-key="${esc(activeKey)}">${ico('refresh')}同步离线生活${gap.elapsedDays > 0 ? `(已过${gap.elapsedDays}天)` : ''}</button>
        <button class="dp-btn gold" style="flex:0 1 auto" data-act="open-fs-chat" data-mode="deduce">${ico('monitor')}全屏讨论</button>
      </div>
      ${camp?.lastAnchorDate ? `<div class="dp-sub" style="margin-top:5px;font-size:10.5px;color:#93c5fd">${ico('clock')} 上次锚点：${esc(camp.lastAnchorDate)} ${esc(camp.lastAnchorPeriod || '')} ｜ 当前：${esc(gap.curDate)} ${esc(gap.curPeriod)}${gap.elapsedDays > 0 ? `（已离场 <b style="color:#fde68a">${gap.elapsedDays} 天</b>）` : '（时间同步）'}</div>` : ''}
    </div>

    ${offline ? `
      <div class="dp-card" style="border-color:rgba(56,189,248,0.42)">
        <div class="dp-card-head" style="cursor:pointer" data-act="intel-toggle-offline">
          <div style="flex:1;min-width:0">
            <div class="dp-card-title" style="color:#7dd3fc">${collapsedOffline ? ico('chevRight') : ico('chevDown')}${ico('clock')} 离线生活简报（她们的这几天）</div>
            <div class="dp-sub">${esc(offline.时间跨度总结 || offline.curAnchor || '')}</div>
          </div>
          <div class="dp-row" style="gap:4px">
            <button type="button" class="dp-btn sm" style="padding:2px 7px;font-size:10px" data-act="intel-toggle-offline-hud" data-key="${esc(activeKey)}">
              ${camp?.injectOfflineToHud ? `${ico('check')}附入引导背景` : '未附入引导'}
            </button>
            <button type="button" class="dp-btn danger sm" style="padding:2px 7px;font-size:10px" data-act="intel-delete-offline" data-key="${esc(activeKey)}" title="删除当前离线生活简报">${ico('trash')}删除</button>
          </div>
        </div>
        ${!collapsedOffline ? `
          <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px">
            ${(offline.各成员离线日常 || []).map(row => `
              <div class="dp-kv" style="padding:7px 9px">
                <div style="font-weight:700;color:#f8fafc;margin-bottom:2px">${esc(row.姓名 || '')}</div>
                ${row.表层生活动态 ? `<div style="font-size:11px"><b>表层日常：</b>${esc(row.表层生活动态)}</div>` : ''}
                ${row.暗面情感与身体暗涌 ? `<div style="font-size:11px;color:#fbcfe8"><b>私密暗涌：</b>${esc(row.暗面情感与身体暗涌)}</div>` : ''}
                ${row.当前最新出没点与破绽 ? `<div style="font-size:10.5px;color:#fde68a"><b>最新出没点：</b>${esc(row.当前最新出没点与破绽)}</div>` : ''}
              </div>
            `).join('')}
            ${offline.女方私下暗中互动 ? `
              <div class="dp-kv" style="border-color:rgba(244,114,182,0.42);background:rgba(244,114,182,0.06)">
                <b style="color:#fbcfe8">${ico('network')} 主角不在时 · 女方彼此间的私下互动：</b>
                <div style="font-size:11.2px;margin-top:3px;line-height:1.55">${esc(offline.女方私下暗中互动)}</div>
              </div>
            ` : ''}
            ${Array.isArray(offline.当下切入契机) && offline.当下切入契机.length ? `
              <div class="dp-kv" style="border-color:rgba(52,211,153,0.38)">
                <b style="color:#6ee7b7">${ico('target')} 当下立刻切入的自然契机（点击写入推进重点）</b>
                ${offline.当下切入契机.map((hk, hIdx) => `
                  <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.07)">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                      <b style="font-size:11.5px;color:#e0f2fe">${esc(hk.标题 || `契机${hIdx + 1}`)}</b>
                      <button class="dp-btn emerald sm" style="padding:2px 7px;font-size:10px" data-act="intel-apply-hook" data-key="${esc(activeKey)}" data-idx="${hIdx}">设为当前切入重点</button>
                    </div>
                    ${hk.切入场景 ? `<div class="dp-sub" style="color:#fde68a">场景：${esc(hk.切入场景)}</div>` : ''}
                    <div style="font-size:11px;line-height:1.5;margin-top:2px">${esc(hk.行动建议 || '')}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    ` : ''}

    ${sandtable ? `
      <div class="dp-card gold">
        <div class="dp-card-head" style="cursor:pointer" data-act="intel-toggle-topo">
          <div style="flex:1;min-width:0">
            <div class="dp-card-title" style="color:#fde68a">${collapsedTopo ? ico('chevRight') : ico('chevDown')}${ico('chess')} 第1层 · 全局战略沙盘：${esc(sandtable.战役代号 || activeKey)}</div>
            <div class="dp-sub">最弱一环建议首攻：<b style="color:#fda4af">${esc(sandtable.突破口诊断?.首攻目标 || '')}</b>（难度：${esc(sandtable.突破口诊断?.突破难度 || '中')} · 下方任意阶段皆可自选人开推）</div>
          </div>
          <div class="dp-row" style="gap:4px">
            <span class="dp-badge gold">${(sandtable.四阶段多米诺路线图 || []).length} 阶段</span>
            <button type="button" class="dp-btn danger sm" style="padding:2px 7px;font-size:10px" data-act="intel-delete-sandtable" data-key="${esc(activeKey)}" title="删除该密卷第1层沙盘及下属已拆场次与细纲">${ico('trash')}删沙盘</button>
          </div>
        </div>

        ${!collapsedTopo ? `
          <div class="dp-kv" style="margin-top:6px">
            <div style="font-size:11.5px;line-height:1.55"><b>全局战略总纲：</b>${esc(sandtable.核心战略总纲 || '')}</div>
            ${psych ? `
              <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08)">
                <div style="color:#c4b5fd;font-weight:700">${ico('brain')} 三人关系网心理动力学剖析</div>
                ${psych.权力与依赖拓扑 ? `<div style="font-size:11px;margin-top:2px"><b>权力与依赖拓扑：</b>${esc(psych.权力与依赖拓扑)}</div>` : ''}
                ${psych.道德人设与性压抑反差 ? `<div style="font-size:11px;margin-top:2px;color:#fbcfe8"><b>道德盔甲 vs 性压抑反差：</b>${esc(psych.道德人设与性压抑反差)}</div>` : ''}
                ${psych.致命结构缺陷 ? `<div style="font-size:11px;margin-top:2px;color:#fde68a"><b>致命结构缺陷：</b>${esc(psych.致命结构缺陷)}</div>` : ''}
              </div>
            ` : ''}
            ${sandtable.突破口诊断 ? `
              <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08)">
                <div style="color:#fda4af;font-weight:700">${ico('target')} 最弱一环诊断：${esc(sandtable.突破口诊断.首攻目标 || '')}</div>
                ${Array.isArray(sandtable.突破口诊断.推荐攻略顺序) && sandtable.突破口诊断.推荐攻略顺序.length ? `
                  <div style="font-size:11px;margin-top:3px;color:#bae6fd"><b>推荐攻略顺位：</b>${sandtable.突破口诊断.推荐攻略顺序.map(x => `<br>• ${esc(x)}`).join('')}</div>
                ` : ''}
                ${sandtable.突破口诊断.首攻切入路径 ? `<div style="font-size:11px;margin-top:3px;color:#7dd3fc"><b>首攻切入路径：</b>${esc(sandtable.突破口诊断.首攻切入路径)}</div>` : ''}
                <div style="font-size:11px;margin-top:2px"><b>为何最弱：</b>${esc(sandtable.突破口诊断.推荐理由 || '')}</div>
                <div style="font-size:11px;margin-top:2px"><b>弱点与现实切口：</b>${esc(sandtable.突破口诊断.心理弱点与现实切口 || '')}</div>
                ${Array.isArray(sandtable.突破口诊断.阶段Ⅰ落袋筹码清单) && sandtable.突破口诊断.阶段Ⅰ落袋筹码清单.length
                  ? `<div style="font-size:11px;margin-top:2px;color:#a7f3d0"><b>阶段Ⅰ落袋筹码清单：</b>${sandtable.突破口诊断.阶段Ⅰ落袋筹码清单.map(x => `<br>• ${esc(x)}`).join('')}</div>`
                  : ''}
              </div>
            ` : ''}
          </div>

          ${Array.isArray(sandtable.女对女关系边) && sandtable.女对女关系边.length ? `
            <div class="dp-kv" style="margin-top:7px;border-color:rgba(244,114,182,0.42)">
              <b style="color:#fbcfe8">${ico('network')} 女方对女方（Female → Female）谋略拓扑与心态演化</b>
              ${sandtable.女对女关系边.map(edge => `
                <div class="dp-intel-edge-card">
                  <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:3px">
                    <span class="dp-badge rose">施谋：${esc(edge.施谋女方 || '')}</span>
                    <span style="color:#f472b6;display:inline-flex;align-items:center">${ico('arrowRight')}</span>
                    <span class="dp-badge cyan">受计：${esc(edge.目标女方 || '')}</span>
                    <span class="dp-badge gold">${esc(edge.拟用女对女策略 || '')}</span>
                  </div>
                  ${edge.原始关系与隐秘心结 ? `<div style="font-size:10.8px"><b>关系与心结：</b>${esc(edge.原始关系与隐秘心结)}</div>` : ''}
                  ${edge.施谋女方心态演化弧光 ? `<div style="font-size:10.8px;color:#f5d0fe"><b>施谋心态合理化弧光：</b>${esc(edge.施谋女方心态演化弧光)}</div>` : ''}
                  ${(edge.前置筹码依赖 || edge.筹码与把柄杠杆) ? `<div style="font-size:10.8px;color:#fde68a"><b>前置筹码杠杆：</b>${esc(edge.前置筹码依赖 || edge.筹码与把柄杠杆)}</div>` : ''}
                  ${edge.防线瓦解逻辑 ? `<div style="font-size:10.8px;color:#e0f2fe"><b>防线瓦解逻辑：</b>${esc(edge.防线瓦解逻辑)}</div>` : ''}
                  ${edge.戏剧冲突与高潮点 ? `<div style="font-size:10.8px;color:#fbcfe8"><b>戏剧高潮：</b>${esc(edge.戏剧冲突与高潮点)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
        ` : ''}
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
        ${(sandtable.四阶段多米诺路线图 || []).map((ph, pIdx) => {
          const isPhCollapsed = !!collapsedPhases[pIdx];
          const phasePlan = camp?.phaseSessions?.[pIdx] || null;
          const sessList = Array.isArray(phasePlan?.场次列表) ? phasePlan.场次列表 : [];
          const ov = (camp?.phaseOverrides && camp.phaseOverrides[pIdx]) || {};
          const curPhaseTarget = ov.target || phasePlan?.target || ph.主攻目标 || '';
          const schemers = Array.isArray(ph.施谋女方) ? ph.施谋女方.join(' + ') : String(ph.施谋女方 || '');
          const isActivePh = activeExpanded && Number(activeExpanded.phaseIdx) === pIdx;

          return `
            <div class="dp-card" style="border-color:${isActivePh ? 'rgba(52,211,153,0.65)' : (sessList.length ? 'rgba(125,211,252,0.52)' : 'rgba(167,139,250,0.34)')}">
              <div class="dp-card-head" style="cursor:pointer" data-act="intel-toggle-phase" data-idx="${pIdx}">
                <div style="flex:1;min-width:0">
                  <div class="dp-card-title">${isPhCollapsed ? ico('chevRight') : ico('chevDown')} ${esc(ph.阶段标题 || `阶段 ${pIdx + 1}`)}</div>
                  <div class="dp-row" style="gap:4px;margin-top:4px">
                    <span class="dp-badge cyan">主攻：${esc(curPhaseTarget)}</span>
                    ${schemers ? `<span class="dp-badge rose">施谋：${esc(schemers)}</span>` : ''}
                    ${ph.选用女对女策略 ? `<span class="dp-badge gold">${esc(ph.选用女对女策略)}</span>` : ''}
                    ${sessList.length ? `<span class="dp-badge emerald">已拆 ${sessList.length} 场次</span>` : ''}
                  </div>
                </div>
              </div>

              ${!isPhCollapsed ? `
                <div class="dp-kv" style="margin-top:6px">
                  ${ph.本阶段切入路径 ? `<div style="font-size:11px;color:#7dd3fc"><b>${ico('target')} 切入路径：</b>${esc(ph.本阶段切入路径)}</div>` : ''}
                  ${(ph.入场前置筹码与状态依赖 || ph.阶段前置条件与筹码) ? `<div style="font-size:11px;color:#fde68a;margin-top:3px"><b>${ico('download')} 入场筹码：</b>${esc(ph.入场前置筹码与状态依赖 || ph.阶段前置条件与筹码)}</div>` : ''}
                  ${ph.女方施谋核心脚本 ? `<div style="font-size:11px;color:#fbcfe8;margin-top:3px"><b>${ico('network')} 女方施谋：</b>${esc(ph.女方施谋核心脚本)}</div>` : ''}
                  ${ph.目标心理防线剥离阶梯 ? `<div style="font-size:11px;color:#fcd34d;margin-top:3px"><b>${ico('pulse')} 剥离阶梯：</b>${esc(ph.目标心理防线剥离阶梯)}</div>` : ''}
                  ${ph.因果递进逻辑 ? `<div style="font-size:11.2px;margin-top:4px;line-height:1.5">${esc(ph.因果递进逻辑)}</div>` : ''}
                  ${ph.潜在破绽与危机反制预案 ? `<div style="margin-top:4px;font-size:11px;color:#fda4af"><b>${ico('shield')} 危机反制：</b>${esc(ph.潜在破绽与危机反制预案)}</div>` : ''}
                  ${ph.本阶段落袋筹码与下阶段接口 ? `<div style="margin-top:4px;font-size:11px;color:#6ee7b7"><b>${ico('upload')} 落袋接口：</b>${esc(ph.本阶段落袋筹码与下阶段接口)}</div>` : ''}
                </div>

                <div class="dp-kv" style="margin-top:6px;border-color:rgba(125,211,252,0.34)">
                  <div class="dp-grid-2" style="gap:6px">
                    <div class="dp-field" style="margin:0">
                      <span class="dp-label">自选本阶段要攻略的目标</span>
                      <select class="dp-select" id="dp-intel-ph-target-${pIdx}">
                        <option value="${esc(ph.主攻目标 || '')}" ${curPhaseTarget === (ph.主攻目标 || '') ? 'selected' : ''}>默认：${esc(ph.主攻目标 || '')}</option>
                        ${prog.members.map(m => `<option value="${esc(m.name)}" ${curPhaseTarget === m.name ? 'selected' : ''}>自选：${esc(m.name)}（堕落 ${m.corruption}/50）</option>`).join('')}
                        <option value="三人全员（4P共鸣）" ${curPhaseTarget === '三人全员（4P共鸣）' ? 'selected' : ''}>全员同台（4P共鸣）</option>
                      </select>
                    </div>
                    <div class="dp-field" style="margin:0">
                      <span class="dp-label">场次拆解补充方向（可选）</span>
                      <input class="dp-input" id="dp-intel-ph-note-${pIdx}" value="${esc(ov.note || '')}" placeholder="如：拆成5场慢热推进...">
                    </div>
                  </div>
                  <div class="dp-row" style="margin-top:7px;gap:6px">
                    <button class="dp-btn cyan sm" style="flex:1 1 180px" data-act="intel-plan-sessions" data-key="${esc(activeKey)}" data-idx="${pIdx}">${ico('layers')}${sessList.length ? `重算第2层：本阶段 ${sessList.length} 个攻略场次` : '第2步：为该目标拆解 4~5 个慢热攻略场次'}</button>
                  </div>
                </div>

                ${sessList.length ? `
                  <div style="margin-top:8px;padding:8px;border-radius:10px;background:rgba(15,23,42,0.55);border:1px solid rgba(125,211,252,0.28)">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                      <div style="font-size:11.5px;font-weight:700;color:#7dd3fc">${ico('film')} 第2层 · 本阶段多场次慢热方案（共 ${sessList.length} 场 · 每场展开4~5幕+可续写，每幕皆可选离开或继续）</div>
                      <button type="button" class="dp-btn danger sm" style="padding:2px 7px;font-size:10px" data-act="intel-delete-phase-plan" data-key="${esc(activeKey)}" data-idx="${pIdx}" title="清空本阶段第2层场次方案及已展开细纲">${ico('trash')}清空本阶段场次</button>
                    </div>
                    ${phasePlan.场次规划总纲 ? `<div class="dp-sub" style="margin-bottom:6px;line-height:1.45">${esc(phasePlan.场次规划总纲)}</div>` : ''}
                    <div style="display:flex;flex-direction:column;gap:7px">
                      ${sessList.map((sess, sIdx) => {
                        const sessKey = `${pIdx}:${sIdx}`;
                        const sessExp = camp?.sessionExpansions?.[sessKey] || null;
                        const isActiveSess = !!(activeExpanded && Number(activeExpanded.phaseIdx) === pIdx && Number(activeExpanded.sessionIdx) === sIdx);
                        const savedSessNote = camp?.sessionNotes?.[sessKey] || '';
                        return `
                          <div class="dp-kv" style="padding:8px 9px;border-color:${isActiveSess ? 'rgba(52,211,153,0.75)' : (sessExp ? 'rgba(167,139,250,0.48)' : 'rgba(148,163,184,0.25)')};background:${isActiveSess ? 'rgba(16,185,129,0.09)' : 'rgba(15,23,42,0.5)'}">
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:4px">
                              <b style="font-size:12px;color:#fde68a">${esc(sess.场次标题 || `场次 ${sIdx + 1}`)}</b>
                              <div class="dp-row" style="gap:4px">
                                ${sess.预期堕落推进区间 ? `<span class="dp-badge gold">${esc(sess.预期堕落推进区间)}</span>` : ''}
                                ${sessExp ? `<span class="dp-badge emerald">已展 ${sessExp.分段列表?.length || 0} 幕</span>` : ''}
                                ${isActiveSess ? `<span class="dp-badge cyan">● 当前已载入</span>` : ''}
                              </div>
                            </div>
                            ${sess.建议时机与现实场景 ? `<div style="font-size:10.8px;color:#93c5fd"><b>${ico('pin')} 时机与场景：</b>${esc(sess.建议时机与现实场景)}</div>` : ''}
                            ${(sess.出场与施谋女方 || sess.选用策略标签) ? `<div style="font-size:10.8px;color:#fbcfe8;margin-top:2px"><b>${ico('network')} 参演与策略：</b>${esc([sess.出场与施谋女方, sess.选用策略标签].filter(Boolean).join(' ｜ '))}</div>` : ''}
                            ${sess.前置筹码依赖 ? `<div style="font-size:10.8px;color:#fcd34d;margin-top:2px"><b>${ico('download')} 前置筹码：</b>${esc(sess.前置筹码依赖)}</div>` : ''}
                            ${sess.核心剧本与女对女博弈 ? `<div style="font-size:11px;margin-top:3px;line-height:1.5">${esc(sess.核心剧本与女对女博弈)}</div>` : ''}
                            ${sess.潜在危机与反制手牌 ? `<div style="font-size:10.6px;color:#fda4af;margin-top:2px"><b>${ico('shield')} 危机反制：</b>${esc(sess.潜在危机与反制手牌)}</div>` : ''}
                            ${sess.本场落袋筹码与下场接口 ? `<div style="font-size:10.8px;color:#6ee7b7;margin-top:2px"><b>${ico('upload')} 落袋接口：</b>${esc(sess.本场落袋筹码与下场接口)}</div>` : ''}
                            <div class="dp-row" style="margin-top:6px;gap:5px;align-items:center">
                              <input class="dp-input" style="flex:1 1 160px;min-height:28px;font-size:11px" id="dp-intel-sess-note-${pIdx}-${sIdx}" value="${esc(savedSessNote)}" placeholder="本场微调（可选）">
                              <button class="dp-btn primary sm" data-act="intel-expand-session" data-key="${esc(activeKey)}" data-pidx="${pIdx}" data-sidx="${sIdx}">${ico('flame')}${sessExp ? '重展本场次4~5幕' : '第3步：展开本场次4~5幕细纲'}</button>
                              ${sessExp && !isActiveSess ? `<button class="dp-btn emerald sm" data-act="intel-load-session" data-key="${esc(activeKey)}" data-pidx="${pIdx}" data-sidx="${sIdx}">载入此场细纲</button>` : ''}
                              ${sessExp ? `<button class="dp-btn danger sm" data-act="intel-delete-session-exp" data-key="${esc(activeKey)}" data-pidx="${pIdx}" data-sidx="${sIdx}" title="仅删除此场已展开细纲">${ico('trash')}删细纲</button>` : ''}
                              <button class="dp-btn danger sm" data-act="intel-delete-session" data-key="${esc(activeKey)}" data-pidx="${pIdx}" data-sidx="${sIdx}" title="删除此场次方案">${ico('trash')}删场次</button>
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="dp-empty">点击上方「第1步：分析最弱一环与战略沙盘」：<br>整合<b>情报档案 + MVU实时状态 + 立体rawYaml + 绑定世界书条目</b>，先诊断最弱一环（或自选目标），再拆出 4~5 个慢热场次并逐场展开 4~5 幕 120 帧分拍！</div>
    `}
  `;
}

export function renderDeduceApp(ui) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  const curMode = dCfg.mode;
  const ded = sd.系统推演 || {};
  const core = (sd.魔核 && sd.魔核.异界纯阳魔核) || {};
  const mvuRoutes = Array.isArray(ded.平行路线) ? ded.平行路线 : [];
  const dState = getDeduceModeState(st, curMode);
  const routesData = dState.routesData || null;
  const adviceText = dState.rawText || '';
  const activeRouteIdx = Number.isInteger(dState.activeRouteIdx) ? dState.activeRouteIdx : -1;
  const expanded = dState.expanded || null;
  const chatHist = Array.isArray(dState.chatHistory) ? dState.chatHistory : [];
  const ctxCount = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const activeBounties = collectActiveBountiesDetail(sd, st);
  const compH = Math.max(48, Math.min(360, Number(ui.composerHeight || cfg.composerHeight) || 88));
  const collapsedRoutes = (ui.deduceCollapsedRoutesByMode && ui.deduceCollapsedRoutesByMode[curMode]) || {};
  const routeList = (routesData && Array.isArray(routesData.推演路线)) ? routesData.推演路线 : [];
  const allRoutesCollapsed = routeList.length > 0 && routeList.every((_, i) => !!collapsedRoutes[i]);
  const modeMeta = DEDUCE_MODE_META[curMode] || DEDUCE_MODE_META.bounty;
  const modeSummaries = {
    bounty: getDeduceModeSummary(st, 'bounty'),
    intel: getDeduceModeSummary(st, 'intel'),
    character: getDeduceModeSummary(st, 'character'),
    story: getDeduceModeSummary(st, 'story')
  };
  const focusVal = (ui.deduceFocusByMode && ui.deduceFocusByMode[curMode] !== undefined)
    ? ui.deduceFocusByMode[curMode]
    : (dCfg.focusByMode?.[curMode] || '');

  // Searchable character picker list for free modes
  const charQuery = String(ui.deduceCharSearch || '').trim().toLowerCase();
  const allChars = (curMode === 'character' || curMode === 'story')
    ? collectUnifiedCharacters().filter(c => {
      if (!c || !c.name) return false;
      if (!charQuery) return true;
      return `${c.name} ${c.role || ''} ${c.rank || ''} ${c.personality || ''}`.toLowerCase().includes(charQuery);
    }).slice(0, 36)
    : [];

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div style="min-width:0;flex:1">
          <div class="dp-card-title">系统推演 · 四轨独立导演室</div>
          <div class="dp-sub">四个模式（任务攻坚 / 机密情报 / 自由人物 / 自由剧情）各自独立存档与悬浮引导，随时来回切换互不覆盖！已读正文最近 <b style="color:#bae6fd">${ctxCount} 条</b>。</div>
        </div>
        <span class="dp-badge ${sd.学园?.危机程度 === '致命' || sd.学园?.危机程度 === '危险' ? 'danger' : 'emerald'}" style="flex:0 0 auto">${esc(sd.学园?.危机程度 || '安全')}</span>
      </div>

      <div class="dp-mode-tabs" role="tablist" aria-label="系统推演三轨独立空间">
        ${Object.values(DEDUCE_MODE_META).map(m => {
          const sum = modeSummaries[m.id];
          const badgeTxt = sum.isInjecting
            ? `●引导 ${sum.guideProgress}`
            : (sum.stageCount > 0 ? `${sum.stageCount}幕已存` : (sum.routeCount > 0 ? `${sum.routeCount}路` : '空'));
          return `
            <button type="button" class="dp-mode-tab ${curMode === m.id ? 'active' : ''}" data-act="deduce-set-mode" data-val="${m.id}" style="display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 4px">
              <span>${esc(m.label)}</span>
              <span style="font-size:9.5px;font-weight:600;opacity:${sum.hasData || sum.isInjecting ? '0.96' : '0.6'};color:${sum.isInjecting ? '#34d399' : (sum.stageCount > 0 ? '#fde68a' : 'inherit')}">${esc(badgeTxt)}</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="dp-sub" style="margin-bottom:6px;color:#cbd5e1">当前工作区：<b>${esc(modeMeta.label)}</b> — ${esc(modeMeta.desc)}</div>

      <div class="dp-kv" style="margin:6px 0;padding:6px 8px;display:flex;flex-direction:column;gap:4px;border-color:rgba(167,139,250,0.34)">
        <div style="font-size:10.5px;color:#c4b5fd;font-weight:700">${ico('layers')} 四轨独立槽位总览（切模式绝不覆盖其它模式已推好的沙盘、路线与幕数）</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${Object.values(DEDUCE_MODE_META).map(m => {
            const sum = modeSummaries[m.id];
            const isCur = curMode === m.id;
            return `
              <button type="button" class="dp-btn sm ${isCur ? 'primary' : ''}" style="font-size:10px;padding:3px 7px;flex:1 1 92px;justify-content:center" data-act="deduce-set-mode" data-val="${m.id}" title="${esc(sum.title || '点击进入该模式独立界面')}">
                ${esc(m.label.split(' ')[0])} ${sum.stageCount > 0 ? `${sum.stageCount}幕` : (sum.routeCount > 0 ? `${sum.routeCount}路` : '未推')}${sum.isInjecting ? ' · 活' : (sum.guideProgress ? ' · 驻' : '')}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      ${dCfg.mode === 'bounty' ? `
        <div class="dp-kv" style="margin-top:6px">
          <div><b>异界纯阳魔核：</b>${esc(core.层级 || '无阶(Lv.0)')} · 熟练度 ${core.熟练度 ?? 0}% · 已内射 ${core.已内射人数 ?? 0} 人</div>
          <div style="color:#a7f3d0"><b>当前底牌：</b>${esc(ded.当前底牌 || '异界纯阳魔核潜伏期')}</div>
          <div style="color:#fda4af"><b>红线警报：</b>${esc(ded.红线警报 || '暂无高危暴露威胁')}</div>
          <div style="color:#fde68a"><b>进行中委托（堕落≥25去羞耻验收线）：</b>${activeBounties.length ? activeBounties.map(b => `${esc(b.目标人物)}(堕落${b.当前堕落值}/25${b.距堕落25缺口 > 0 ? '·差' + b.距堕落25缺口 : '·已破25'})`).join('、') : '暂无（可切换上方「自由人物线」或「自由剧情」）'}</div>
        </div>
      ` : ''}

      ${(dCfg.mode === 'character' || dCfg.mode === 'story') ? `
        <div class="dp-kv" style="margin-top:6px;border-color:rgba(79,176,165,0.45)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
            <b style="color:#99f6e4">${dCfg.mode === 'character' ? '选择任务外目标人物（可多选，不绑暗网委托）' : '可选关联人物（留空则按正文在场人物自由发挥）'}</b>
            ${(dCfg.selectedChars.length || dCfg.supportChars.length) ? `<button type="button" class="dp-btn sm" style="padding:2px 7px;font-size:10px" data-act="deduce-clear-chars">清空已选</button>` : ''}
          </div>
          ${dCfg.selectedChars.length ? `<div class="dp-sub" style="margin-bottom:4px;color:#fde68a">核心人物：${dCfg.selectedChars.map(n => esc(n)).join('、')}</div>` : ''}
          ${dCfg.supportChars.length ? `<div class="dp-sub" style="margin-bottom:4px;color:#c4b5fd">相关配角：${dCfg.supportChars.map(n => esc(n)).join('、')}</div>` : ''}
          <input class="dp-input" id="dp-deduce-char-search" value="${esc(ui.deduceCharSearch || '')}" placeholder="搜索世界书 / 档案库 / MVU 角色姓名或身份..." style="margin-bottom:6px">
          <div class="dp-char-picker">
            ${allChars.length ? allChars.map(c => {
              const isMain = dCfg.selectedChars.includes(c.name);
              const isSup = dCfg.supportChars.includes(c.name);
              return `
                <button type="button" class="dp-char-chip ${isMain ? 'main' : (isSup ? 'sup' : '')}" data-act="deduce-toggle-char" data-name="${esc(c.name)}" title="点击切换：未选 → 核心人物 → 相关配角 → 取消">
                  ${isMain ? '★' : (isSup ? '◇' : '＋')}${esc(c.name)}
                </button>`;
            }).join('') : `<div class="dp-sub">未搜到匹配角色（请检查世界书/档案库或清空关键词）</div>`}
          </div>
          <div class="dp-sub" style="margin-top:4px;font-size:10px;opacity:.8">点一下设为 <b>★核心人物</b>，再点设为 <b>◇相关配角</b>，第三次取消。</div>
        </div>
      ` : ''}

      ${dCfg.mode === 'story' ? `
        <div class="dp-field" style="margin-top:8px;margin-bottom:6px">
          <span class="dp-label">自由剧情种子 / 你想布置的事件</span>
          <textarea class="dp-textarea" id="dp-deduce-story-seed" rows="3" style="min-height:66px" placeholder="例如：旧校舍晚自习突然停电，只有主角、风纪委员和她闺蜜困在器材室；或者温泉合宿夜的修罗场撞破；或者全社团 CAD 暗频同时暴走…">${esc(dCfg.storySeed || '')}</textarea>
        </div>
      ` : ''}

      ${dCfg.mode !== 'intel' ? `
      <div class="dp-field" style="margin-top:8px;margin-bottom:6px">
        <span class="dp-label">可选补充方向（仅作用于「${esc(modeMeta.label)}」· 可自动增高或右下角拖拽拉高拉低）</span>
        <textarea class="dp-textarea dp-autogrow-ta" id="dp-deduce-focus" rows="3" style="min-height:76px;max-height:360px;resize:vertical;overflow-y:auto;line-height:1.55" placeholder="如：重点写丝袜/校服破绽与嘴硬反差、不要套上一场姿势、加入突击查岗刺激、指定某种具体调教情节与节奏要求...">${esc(focusVal)}</textarea>
      </div>
      <div class="dp-row" style="gap:6px">
        <button class="dp-btn primary" style="flex:1 1 200px" data-act="deduce-analyze">${ico('compass')}第1步：推演「${esc(modeMeta.label)}」4条路线</button>
        <button class="dp-btn gold" style="flex:0 1 auto" data-act="open-fs-chat" data-mode="deduce" title="进入当前模式占满屏幕的导演室全屏讨论工作台">${ico('monitor')}全屏讨论</button>
      </div>
      ` : ''}
    </div>

    ${dCfg.mode === 'intel' ? renderIntelDeduceWorkspace(ui, sd, st, dCfg, dState, expanded) : ''}

    ${(dCfg.mode !== 'intel' && (routesData || adviceText)) ? `
      <div class="dp-card gold">
        <div class="dp-card-head" style="margin-bottom:8px">
          <div class="dp-card-title" style="color:#fde68a;flex:1 1 180px">${esc(modeMeta.label)} · 第1步多阶段选路（${routeList.length || 0} 条）</div>
          <div class="dp-row" style="gap:5px">
            ${routeList.length ? `<button class="dp-btn dp-deduce-toggle-btn sm" data-act="deduce-toggle-all-routes">${allRoutesCollapsed ? `${ico('folder')}展开全部路线` : `${ico('folder')}折叠全部路线`}</button>` : ''}
            <button class="dp-btn emerald sm" data-act="copy-text" data-from-id="dp-deduce-copy-buf">${ico('copy')}复制全部</button>
            ${routeList.length ? `<button class="dp-btn sm" data-act="deduce-save-mvu">写入MVU</button>` : ''}
            <button class="dp-btn danger sm" data-act="deduce-clear-routes" data-mode="${curMode}" title="清空当前模式的全部推演路线与展开细纲">${ico('trash')}清空路线</button>
          </div>
        </div>
        <textarea id="dp-deduce-copy-buf" style="position:fixed;left:-9999px;top:-9999px;opacity:0">${esc(formatDeduceMarkdown(routesData, expanded) || adviceText)}</textarea>

        ${routeList.length ? `
          ${routesData.局势总评 ? `<div class="dp-deduce-block"><b style="color:#fde68a">【上下文与多任务局势总评】</b>\n${esc(routesData.局势总评)}</div>` : ''}
          ${routeList.map((rt, idx) => {
            const isCollapsed = !!collapsedRoutes[idx];
            return `
            <div class="dp-deduce-card" style="${activeRouteIdx === idx ? 'border-color:rgba(244,114,182,0.78);box-shadow:0 0 0 1px rgba(244,114,182,0.32)' : ''}">
              <div class="dp-row" style="justify-content:space-between;align-items:flex-start;gap:6px">
                <div class="dp-card-title" style="color:#fbcfe8;flex:1 1 150px;min-width:0">${idx + 1}. ${esc(rt.路线名 || '战略路线')}</div>
                <div class="dp-row" style="gap:5px;flex:0 0 auto">
                  <span class="dp-badge rose">${esc(rt.风险等级 || '中')}风险</span>
                  <button class="dp-btn dp-deduce-toggle-btn sm" data-act="deduce-toggle-route" data-idx="${idx}">${isCollapsed ? `${ico('chevRight')}展开` : `${ico('chevDown')}折叠`}</button>
                  <button class="dp-btn danger sm" data-act="deduce-delete-route" data-idx="${idx}" title="删除此条路线；若该路线已展开分幕与悬浮引导也会一并清空">${ico('trash')}删除</button>
                </div>
              </div>
              <div class="dp-row" style="gap:5px">
                ${rt.风格标签 ? `<span class="dp-badge violet">${esc(rt.风格标签)}</span>` : ''}
                <span class="dp-badge cyan">目标：${esc(rt.目标人物 || '在场目标')}</span>
                ${rt.对应委托或目标 ? `<span class="dp-badge gold">${esc(String(rt.对应委托或目标).slice(0, 26))}</span>` : ''}
                ${Array.isArray(rt.阶段规划) && rt.阶段规划.length ? `<span class="dp-badge">${rt.阶段规划.length} 幕</span>` : ''}
              </div>
              ${isCollapsed ? `
                <div class="dp-row" style="gap:6px;margin-top:2px">
                  <button class="dp-btn sm" style="flex:1 1 110px" data-act="deduce-toggle-route" data-idx="${idx}">${ico('chevRight')}展开本线详细规划</button>
                  <button class="dp-btn ${activeRouteIdx === idx ? 'emerald' : 'primary'} sm" style="flex:1 1 140px" data-act="deduce-expand" data-idx="${idx}">${ico('flame')}${activeRouteIdx === idx && expanded ? '重展120帧细纲' : '第2步：展开120帧细纲'}</button>
                </div>
              ` : `
                ${rt.相关人物联动戏码 ? `<div class="dp-sub" style="color:#c4b5fd"><b>${ico('users')} 相关人物联动戏码：</b>${esc(rt.相关人物联动戏码)}</div>` : ''}
                ${rt.堕落25突破路径 ? `<div class="dp-sub" style="color:#fda4af"><b>${ico('flame')} 堕落25+突破路径：</b>${esc(rt.堕落25突破路径)}</div>` : ''}
                ${(rt.情趣玩具搭配与玩法 || rt.所需道具与获取途径) ? `<div class="dp-sub" style="color:#fde68a"><b>${ico('zap')} 情趣玩具搭配与玩法：</b>${esc(rt.情趣玩具搭配与玩法 || rt.所需道具与获取途径)}</div>` : ''}
                ${Array.isArray(rt.多维切入点) && rt.多维切入点.length ? `<div class="dp-kv" style="margin:4px 0;padding:6px 8px;border-color:rgba(251,191,36,0.3)"><div class="dp-sub" style="color:#fde68a;font-weight:700;margin-bottom:3px">${ico('door')} 多维切入点（任选其一开局）：</div>${rt.多维切入点.map(pt => `<div class="dp-sub" style="color:#e2e8f0;margin-top:2px">• ${esc(pt)}</div>`).join('')}</div>` : ''}
                ${rt.切入时机 ? `<div class="dp-sub"><b>${ico('door')} 综合切入时机：</b>${esc(rt.切入时机)}</div>` : ''}
                ${Array.isArray(rt.阶段规划) && rt.阶段规划.length ? `
                  <div class="dp-stage-timeline">
                    ${rt.阶段规划.map((stItem, si) => `
                      <div class="dp-stage-step">
                        <div class="dp-stage-step-head">
                          <b>${esc(stItem.阶段 || `第${si + 1}幕`)}</b>
                          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                            ${stItem.预计回合 ? `<span>${esc(stItem.预计回合)}</span>` : ''}
                            <button class="dp-btn sm" style="padding:1px 6px;font-size:10px" data-act="copy-text" data-from-id="dp-rt-step-${idx}-${si}">${ico('copy')}复制</button>
                          </div>
                        </div>
                        <div class="dp-stage-step-body" id="dp-rt-step-${idx}-${si}">${esc(`${stItem.阶段 || `第${si + 1}幕`}${stItem.预计回合 ? `（${stItem.预计回合}）` : ''}：${stItem.做法 || ''}`)}</div>
                      </div>`).join('')}
                  </div>` : ''}
                ${(rt.中长线逻辑 || rt.恶俗实操剧本) ? `<div class="dp-deduce-block">${esc(rt.中长线逻辑 || rt.恶俗实操剧本)}</div>` : ''}
                ${(rt.高潮爆点与收益 || rt.预期收益) ? `<div class="dp-sub" style="color:#a7f3d0"><b>爆点与收益：</b>${esc(rt.高潮爆点与收益 || rt.预期收益)}</div>` : ''}
                <button class="dp-btn ${activeRouteIdx === idx ? 'emerald' : 'primary'} sm full" data-act="deduce-expand" data-idx="${idx}">
                  ${ico('flame')}${activeRouteIdx === idx && expanded ? '重新展开此线 120帧4K分幕细纲 + 各幕输入词' : '第2步：选定此线 → 展开 120帧4K微链细纲 & 分回合输入词'}
                </button>
              `}
            </div>
          `;
          }).join('')}
          ${routesData.红线避坑 ? `<div class="dp-deduce-block" style="margin-top:9px;border-color:rgba(251,113,133,0.35)"><b style="color:#fda4af">【红线避坑提醒】</b>\n${esc(routesData.红线避坑)}</div>` : ''}
        ` : `<div class="dp-deduce-block">${esc(adviceText)}</div>`}
      </div>` : ''}

    ${expanded ? `
      <div class="dp-card accent">
        ${renderExpandedBlueprintHtml(expanded, ui, curMode)}

        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--dp-line)">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:8px;gap:6px">
            <div class="dp-card-title">第3步：导演室多轮讨论与改稿</div>
            <div class="dp-row" style="gap:5px">
              <button class="dp-btn primary sm" data-act="open-fs-chat" data-mode="deduce">${ico('monitor')}打开真·全屏讨论</button>
              ${chatHist.length ? `<button class="dp-btn sm" data-act="deduce-chat-clear">清空</button>` : ''}
            </div>
          </div>
          <div class="dp-inline-chat-list" id="dp-deduce-inline-stream">
            ${renderDeduceChatMessagesHtml(chatHist, ui)}
          </div>
          <div class="dp-wc-composer" style="margin-top:8px;border-radius:12px;border:1px solid var(--dp-line)">
            <div class="dp-composer-resizer" data-resize-target="dp-deduce-chat-input" title="按住向上/向下拖动调节输入框高度">
              <span class="dp-resizer-grip"></span>
              <div class="dp-resizer-btns">
                <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-deduce-chat-input" data-delta="-36">－</button>
                <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-deduce-chat-input" data-delta="48">＋</button>
              </div>
            </div>
            <div class="dp-wc-input-row">
              <textarea class="dp-textarea dp-resizable-ta" id="dp-deduce-chat-input" placeholder="向导演AI提改稿需求或自由讨论（上方横条可上下拉高，建议点上方「打开真·全屏讨论」体验更大视野）..." style="height:${compH}px;min-height:48px;max-height:360px;padding:8px 10px;flex:1"></textarea>
              <div style="display:flex;flex-direction:column;gap:5px;flex:0 0 auto">
                ${ui.streaming ? `<button class="dp-btn danger sm" data-act="abort-stream">${ico('stop')}停止</button>` : `<button class="dp-btn primary sm" data-act="deduce-chat-send">${ico('send')}发送</button>`}
              </div>
            </div>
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
      ${mvuRoutes.length === 0 ? `<div class="dp-sub">暂未写入 MVU 平行路线，生成路线后可点「写入MVU」同步过去。</div>` : mvuRoutes.map(rt => `
        <div class="dp-kv" style="margin-top:6px">
          ${typeof rt === 'string' ? esc(rt) : Object.entries(rt || {}).map(([k, v]) => `<div><b>${esc(k)}：</b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</div>`).join('')}
        </div>`).join('')}
    </div>
  `;
}

export async function apiAnalyzeDeduce(extraFocus = '') {
  const cfg = loadConfig();
  const { mode, payload } = buildDeduceContextPayload(extraFocus);
  const raw = await callDarknetLLM(
    cfg.prompts.deduce,
    JSON.stringify(payload),
    { jsonMode: true, maxTokens: Math.max(3600, Number(cfg.maxTokens) || 3800) }
  );
  const parsed = extractJsonBlock(raw);
  const st = loadPhoneState();
  if (parsed && Array.isArray(parsed.推演路线)) {
    const nextSlot = { mode, routesData: parsed, rawText: formatDeduceMarkdown(parsed), activeRouteIdx: -1, expanded: null, chatHistory: [] };
    setDeduceModeState(st, mode, nextSlot);
    savePhoneState(st);
    return { mode, structured: parsed, markdown: nextSlot.rawText };
  }
  const md = String(raw || '').trim();
  const nextSlot = { mode, routesData: null, rawText: md, activeRouteIdx: -1, expanded: null, chatHistory: [] };
  setDeduceModeState(st, mode, nextSlot);
  savePhoneState(st);
  return { mode, structured: null, markdown: md };
}

export async function apiExpandDeduceRoute(idx, modeArg = null) {
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = { ...getDeduceModeState(st, mode) };
  const route = dState.routesData?.推演路线?.[idx];
  if (!route) throw new Error('请先生成当前模式第 1 步的多阶段战略路线');
  const cfg = loadConfig();
  const { payload } = buildDeduceContextPayload();
  const ruleDigest = await loadDirectorRuleDigest();
  const sys = ruleDigest ? `${cfg.prompts.deduceExpand}\n\n=== 以下为当前世界书原版权威编写规则（务必逐项落实）===\n${ruleDigest}` : cfg.prompts.deduceExpand;
  const userMsg = `选定多阶段战略路线：\n${JSON.stringify(route)}\n\n当前上下文、进行中委托、物品栏与MVU状态：\n${JSON.stringify(payload)}`;
  const raw = await callDarknetLLM(
    sys,
    userMsg,
    { jsonMode: true, maxTokens: Math.max(4200, Number(cfg.maxTokens) || 4600) }
  );
  const parsed = extractJsonBlock(raw);
  if (!parsed || (!parsed.导演细纲 && !Array.isArray(parsed.分段列表))) throw new Error('未能解析 120 帧 4K 导演细纲 JSON');
  if (!parsed.导演细纲 && Array.isArray(parsed.分段列表)) {
    parsed.导演细纲 = parsed.分段列表.map(s => `${s.阶段名 || ''}：${s['120帧4K分拍细纲'] || ''}`).join('\n\n');
  }
  dState.mode = mode;
  dState.activeRouteIdx = idx;
  dState.expanded = parsed;
  dState.chatHistory = parsed.编剧讨论回应 ? [{ role: 'assistant', text: parsed.编剧讨论回应, revised: true }] : [];
  const stSave = loadPhoneState();
  setDeduceModeState(stSave, mode, dState);
  savePhoneState(stSave);
  return dState;
}

async function runDeduceChatFromHistory(opts = {}, modeArg = null) {
  const cfg = loadConfig();
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const curSlot = getDeduceModeState(st, mode);
  const dState = Object.keys(curSlot).length
    ? { ...curSlot, mode }
    : { mode, routesData: null, rawText: '', activeRouteIdx: -1, expanded: null, chatHistory: [] };
  if (!Array.isArray(dState.chatHistory)) dState.chatHistory = [];

  const histSnapshot = dState.chatHistory.filter(m => !m.pending && !m.error);
  const assistantIdx = dState.chatHistory.length;
  dState.chatHistory.push({ role: 'assistant', text: '', pending: true });
  setDeduceModeState(st, mode, dState);
  savePhoneState(st);
  if (opts.onUpdate) opts.onUpdate({ assistantIdx, text: '', done: false });

  try {
    const route = dState.routesData?.推演路线?.[dState.activeRouteIdx] || null;
    const { payload } = buildDeduceContextPayload();
    const ruleDigest = await loadDirectorRuleDigest();
    const hasExpanded = !!dState.expanded;

    const sys = [
      cfg.prompts.deduceExpand,
      ruleDigest ? `=== 当前世界书权威规则参考 ===\n${ruleDigest}` : '',
      `【当前为导演室全屏多轮讨论与改稿模式（独立轨：${(DEDUCE_MODE_META[mode] || {}).label || mode}）· 最高总纲铁律】
0. 【绝对铁律 · 绝不温和】：你给出的任何讨论建议、微链方案和改写细纲，落笔前都必须先塞进“堆满性幻想的恶俗大脑”做彻底的色情化、母猪化重构！${DOT_EROTIC_SEMANTIC_RULE} ${mode === 'bounty' ? '当前为任务攻坚模式：一切围绕不择手段提升好感 → 尽快推倒开操 → 跨天多次换花样性爱叠破 25+ 堕落完成委托。' : '当前为非委托自由模式：严禁硬绑暗网委托与堕落25验收线，纯粹围绕当前模式设定的人物或自由剧情推进！'}
1. 玩家可能在与你探讨如何设计剧情、道具/把柄/CAD暗频、微链/链中链细节，或直接要求你修改当前的 120 帧 4K 分幕细纲与各幕提示词。
2. 先用狠辣直白、有肉欲张力的简体中文直接回应玩家的想法，给出你的恶俗导演方案、微链建议或修改说明。
3. **当玩家要求修改/重排/补全当前细纲或分幕提示词时**（或尚未展开细纲但玩家明确让你写一份完整分幕细纲时），在回复末尾附上一个 \`\`\`json\`\`\` 代码块，输出更新后的完整结构化细纲 JSON（含 \`细纲标题\`、\`微链总控架构\`、\`导演细纲\`、\`分段列表\`[每幕含 \`阶段名\`/\`预计回合\`/\`推进目标与所需物品\`/\`120帧4K分拍细纲\`/\`行动指令版\`/\`导演细纲锚定版\`]），系统会自动解析并即时刷新细纲面板！
4. 如果玩家只是纯讨论构思、比较方案、还没定稿，直接自然对话即可，不必强行输出 JSON 块。`
    ].filter(Boolean).join('\n\n');

    const messages = [{ role: 'system', content: sys }];
    for (const m of histSnapshot.slice(-14)) {
      if (!m || !String(m.text || '').trim()) continue;
      messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text) });
    }

    let intelWbDigest = '';
    if (mode === 'intel') {
      try {
        const dCfgNow = getDeduceConfig(st);
        const ikNow = dState.intelKey || dState.expanded?.intelKey || dCfgNow.intelTargetKey || '';
        const sdNow = readMvuVars().stat_data;
        const dNow = ikNow ? sdNow.暗网情报库?.[ikNow] : null;
        if (dNow) {
          const pNow = getIntelThreePersonProgress(ikNow, dNow, sdNow, st);
          const wbR = await loadIntelCharactersWorldbookDigest(pNow.members.map(m => m.name));
          intelWbDigest = wbR.text || '';
        }
      } catch {}
    }

    const intelChatBlock = (() => {
      if (mode !== 'intel') return '';
      const dCfgNow = getDeduceConfig(st);
      const ik = dState.intelKey || dState.expanded?.intelKey || dCfgNow.intelTargetKey || '';
      const campNow = ik ? getIntelCampaignState(ik, st) : null;
      const sel = resolveIntelStrategySelection(dCfgNow);
      let internalDigest = '';
      try { if (ik) internalDigest = buildIntelNetworkBundle(ik, readMvuVars().stat_data, st).intelDataDigest; } catch {}
      const pIdxNow = Number(dState.expanded?.phaseIdx ?? campNow?.activePhaseIdx) || 0;
      const sIdxNow = Number(dState.expanded?.sessionIdx ?? campNow?.activeSessionIdx) || 0;
      const sessPlanNow = campNow?.phaseSessions?.[pIdxNow] || null;
      return [
        `【机密情报 · 三层慢热多米诺战略沙盘快照（情报密卷：${ik || '未选'}）】`,
        internalDigest ? `情报档案 + MVU实时状态 + 立体rawYaml：\n${internalDigest}` : '',
        intelWbDigest ? `绑定世界书角色条目提示词（已有条目照常提供）：\n${intelWbDigest}` : '',
        `三维策略矩阵（未锁定项已导出全部备选供自由选搭）：\n${formatIntelDimensionPromptBlock(sel.chosenEntries, sel.chosenStrategies, sel.chosenScenes)}`,
        campNow?.sandtable ? `第1层多米诺战略沙盘：\n${JSON.stringify(campNow.sandtable)}` : '尚未生成多米诺战略沙盘',
        sessPlanNow ? `第2层当前阶段多场次规划（当前正展开第 ${sIdxNow + 1} 场次）：\n${JSON.stringify(sessPlanNow)}` : '',
        campNow?.offlineBriefing ? `最新离线生活简报：\n${JSON.stringify(campNow.offlineBriefing)}` : ''
      ].filter(Boolean).join('\n');
    })();

    const tailCtx = [
      `════ 当前导演室权威上下文快照（自动同步 · ${mode}）════`,
      `【最高铁律提醒】：${payload.推演最高总纲与任务铁律}`,
      intelChatBlock,
      route ? `当前选定战略路线：\n${JSON.stringify(route)}` : (mode === 'intel' ? '' : `当前已推演路线列表：\n${JSON.stringify(dState.routesData?.推演路线 || '暂无')}`),
      hasExpanded ? `当前细纲与分段列表：\n${JSON.stringify(dState.expanded)}` : '当前尚未展开细纲（可在玩家定稿后输出完整 JSON 细纲）',
      mode === 'intel' ? '' : `当前进行中暗网委托详情：\n${JSON.stringify(payload.进行中暗网委托详情)}`,
      `主角状态与物品栏：\n${JSON.stringify(payload.主角状态)}`,
      `最近正文对话上下文摘要：\n${String(payload.最近正文对话上下文 || '').slice(-1600)}`,
      `════ 快照结束 ════`
    ].filter(Boolean).join('\n\n');
    messages.push({ role: 'system', content: tailCtx });

    let lastEmit = 0;
    const reply = await streamDarknetLLM(messages, { maxTokens: Math.max(4000, Number(cfg.maxTokens) || 4400) }, (_delta, full) => {
      const stLive = loadPhoneState();
      const liveSlot = getDeduceModeState(stLive, mode);
      if (liveSlot?.chatHistory?.[assistantIdx]) {
        liveSlot.chatHistory[assistantIdx].text = full;
        setDeduceModeState(stLive, mode, liveSlot);
        savePhoneState(stLive);
      }
      const now = Date.now();
      if (opts.onUpdate && now - lastEmit >= 90) {
        lastEmit = now;
        opts.onUpdate({ assistantIdx, text: full, done: false });
      }
    });

    const parsed = extractJsonBlock(reply);
    let revised = false;
    let displayText = reply;

    const stDone = loadPhoneState();
    const curDone = getDeduceModeState(stDone, mode);
    const dsDone = Object.keys(curDone).length ? curDone : dState;
    if (parsed && (parsed.导演细纲 || Array.isArray(parsed.分段列表))) {
      if (!parsed.导演细纲 && Array.isArray(parsed.分段列表)) {
        parsed.导演细纲 = parsed.分段列表.map(s => `${s.阶段名 || ''}：${s['120帧4K分拍细纲'] || ''}`).join('\n\n');
      }
      if (mode === 'intel') {
        const prevExp = dsDone.expanded || {};
        if (!parsed.intelKey && prevExp.intelKey) parsed.intelKey = prevExp.intelKey;
        if (parsed.phaseIdx === undefined && prevExp.phaseIdx !== undefined) parsed.phaseIdx = prevExp.phaseIdx;
        if (!parsed.phaseTitle && prevExp.phaseTitle) parsed.phaseTitle = prevExp.phaseTitle;
        if (!parsed.effectiveTarget && prevExp.effectiveTarget) parsed.effectiveTarget = prevExp.effectiveTarget;
        if (parsed.sessionIdx === undefined && prevExp.sessionIdx !== undefined) parsed.sessionIdx = prevExp.sessionIdx;
        if (!parsed.sessionTitle && prevExp.sessionTitle) parsed.sessionTitle = prevExp.sessionTitle;
        if (parsed.intelKey && stDone.intelCampaigns?.[parsed.intelKey]) {
          const pIdx = Number(parsed.phaseIdx) || 0;
          const campDone = stDone.intelCampaigns[parsed.intelKey];
          if (parsed.sessionIdx !== undefined) {
            if (!campDone.sessionExpansions) campDone.sessionExpansions = {};
            campDone.sessionExpansions[`${pIdx}:${Number(parsed.sessionIdx) || 0}`] = parsed;
          } else {
            if (!campDone.phaseExpansions) campDone.phaseExpansions = {};
            campDone.phaseExpansions[pIdx] = parsed;
          }
        }
      }
      dsDone.expanded = parsed;
      revised = true;
      const stripped = reply.replace(/```(?:json)?\s*[\s\S]*?```/gi, '').trim();
      displayText = stripped || parsed.编剧讨论回应 || '已按你的要求同步改写上方 120 帧 4K 分幕细纲与各幕输入词！';
    }
    if (dsDone.chatHistory[assistantIdx]) {
      dsDone.chatHistory[assistantIdx] = { role: 'assistant', text: displayText, revised };
    }
    setDeduceModeState(stDone, mode, dsDone);
    savePhoneState(stDone);
    if (opts.onUpdate) opts.onUpdate({ assistantIdx, text: displayText, revised, done: true });
    return { dState: dsDone, revised };
  } catch (err) {
    const errMsg = err?.message || String(err);
    const stErr = loadPhoneState();
    const errSlot = getDeduceModeState(stErr, mode);
    if (errSlot?.chatHistory?.[assistantIdx]) {
      const partial = errSlot.chatHistory[assistantIdx].text || '';
      errSlot.chatHistory[assistantIdx] = { role: 'assistant', text: partial, error: errMsg };
      setDeduceModeState(stErr, mode, errSlot);
      savePhoneState(stErr);
    }
    if (opts.onUpdate) opts.onUpdate({ assistantIdx, error: errMsg, done: true });
    throw err;
  }
}

export async function apiChatDeduce(userPrompt, opts = {}, modeArg = null) {
  const txt = String(userPrompt || '').trim();
  if (!txt) return null;
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const curSlot = getDeduceModeState(st, mode);
  const dState = Object.keys(curSlot).length
    ? { ...curSlot, mode }
    : { mode, routesData: null, rawText: '', activeRouteIdx: -1, expanded: null, chatHistory: [] };
  if (!Array.isArray(dState.chatHistory)) dState.chatHistory = [];
  while (dState.chatHistory.length && dState.chatHistory[dState.chatHistory.length - 1].pending) {
    dState.chatHistory.pop();
  }
  dState.chatHistory.push({ role: 'user', text: txt });
  setDeduceModeState(st, mode, dState);
  savePhoneState(st);
  return runDeduceChatFromHistory(opts, mode);
}

export async function editAndResendDeduceChat(idx, newText, opts = {}, modeArg = null) {
  const txt = String(newText || '').trim();
  if (!txt) throw new Error('修改内容不能为空');
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, mode);
  const hist = dState?.chatHistory;
  if (!Array.isArray(hist) || !hist[idx] || hist[idx].role !== 'user') throw new Error('目标消息不存在');
  hist[idx] = { role: 'user', text: txt };
  hist.splice(idx + 1);
  setDeduceModeState(st, mode, dState);
  savePhoneState(st);
  return runDeduceChatFromHistory(opts, mode);
}

export async function resendDeduceChat(idx, opts = {}, modeArg = null) {
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, mode);
  const hist = dState?.chatHistory;
  if (!Array.isArray(hist) || !hist[idx] || hist[idx].role !== 'user') throw new Error('目标消息不存在');
  hist.splice(idx + 1);
  setDeduceModeState(st, mode, dState);
  savePhoneState(st);
  return runDeduceChatFromHistory(opts, mode);
}

export async function regenDeduceChat(idx, opts = {}, modeArg = null) {
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, mode);
  const hist = dState?.chatHistory;
  if (!Array.isArray(hist) || !hist[idx]) throw new Error('目标消息不存在');
  let userIdx = -1;
  for (let i = idx - 1; i >= 0; i--) {
    if (hist[i]?.role === 'user') { userIdx = i; break; }
  }
  if (userIdx === -1) throw new Error('找不到对应的玩家提问消息');
  hist.splice(userIdx + 1);
  setDeduceModeState(st, mode, dState);
  savePhoneState(st);
  return runDeduceChatFromHistory(opts, mode);
}

export function deleteDeduceChatMsg(idx, modeArg = null) {
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, mode);
  const hist = dState?.chatHistory;
  if (Array.isArray(hist) && idx >= 0 && idx < hist.length) {
    hist.splice(idx, 1);
    setDeduceModeState(st, mode, dState);
    savePhoneState(st);
  }
}

export async function saveDeduceToMvu(modeArg = null) {
  const st = loadPhoneState();
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, mode);
  const routes = dState.routesData?.推演路线;
  if (!Array.isArray(routes) || !routes.length) throw new Error('当前模式暂无可写入的战略路线');
  await writeMvuVars((d) => {
    if (!d.系统推演 || typeof d.系统推演 !== 'object') d.系统推演 = {};
    if (dState.routesData.局势总评) d.系统推演.局势研判 = dState.routesData.局势总评;
    if (dState.routesData.红线避坑) d.系统推演.红线警报 = dState.routesData.红线避坑;
    d.系统推演.平行路线 = routes.slice(0, 4).map(rt => ({
      路线名: rt.路线名 || '推演路线',
      风格: rt.风格标签 || '战术推演',
      推荐度: rt.风险等级 === '低' ? '★★★★★' : (rt.风险等级 === '中' ? '★★★★☆' : '★★★☆☆'),
      风险: rt.风险等级 || '中',
      具体行动: Array.isArray(rt.阶段规划) && rt.阶段规划.length
        ? rt.阶段规划.map(s => `${s.阶段}：${s.做法}`).join(' → ')
        : (rt.中长线逻辑 || rt.切入时机 || ''),
      预期反应: rt.高潮爆点与收益 || '',
      预计收获: rt.高潮爆点与收益 || '',
      潜在风险: dState.routesData.红线避坑 || '注意风纪红线',
      隐藏触发: rt.情趣玩具搭配与玩法 || rt.所需道具与获取途径 || rt.切入时机 || ''
    }));
  });
}

/* ==================== 13B. 类 Story-Oracle 悬浮引导小窗 & 双槽正文提示词注入 ==================== */
export const GUIDE_MISSION_PROMPT_KEY = 'sakurain_dp_guide_mission';
export const GUIDE_STAGE_PROMPT_KEY = 'sakurain_dp_guide_stage';
let _guideRegisteredViaExtPrompt = false;

function buildConstantMissionDetailBlock(route, expanded, sd, st) {
  const dCfg = getDeduceConfig(st);
  const lines = [];
  lines.push('<darkphone_mission_anchor>');

  if (dCfg.mode === 'character') {
    const targets = summarizeSelectedCharacters(dCfg.selectedChars, sd);
    const supports = summarizeSelectedCharacters(dCfg.supportChars, sd);
    lines.push('【自由人物线恒定锚定（任务外专属线 · 全程生效，不绑暗网委托与堕落25门禁）】');
    lines.push(`• 路线标题：${expanded?.细纲标题 || route?.路线名 || '自由人物专属长线'}`);
    if (targets.length) {
      lines.push('• 核心目标人物档案：');
      targets.forEach((t, i) => {
        lines.push(`  ${i + 1}. ${t.姓名}（${t.境界 || ''} · ${t.身份 || ''}）${t.身高三围 ? `｜身材:${t.身高三围}` : ''}${t.性格特点 ? `｜性格:${t.性格特点}` : ''}${t.弱点与特色 ? `｜弱点:${t.弱点与特色}` : ''}`);
      });
    }
    if (supports.length) {
      lines.push('• 相关配角档案（制造波折/利用/查岗刺激/双收）：');
      supports.forEach((t, i) => {
        lines.push(`  ${i + 1}. ${t.姓名}（${t.身份 || ''}）${t.性格特点 ? `｜性格:${t.性格特点}` : ''}`);
      });
    }
    lines.push(`• 恶俗重构铁律：${VULGAR_RECONSTRUCT_RULE}`);
    lines.push('• 硬性纪律：严禁千篇一律套模板，紧扣原生性格反差与当前场景道具原创推进；每次性交拆成多幕演透，每幕末尾留出离去/继续选择！');
    lines.push('</darkphone_mission_anchor>');
    return {
      missionTitle: dCfg.selectedChars.length ? `自由线·${dCfg.selectedChars.join('/')}` : (expanded?.细纲标题 || '自由人物线'),
      missionDetailText: lines.join('\n')
    };
  }

  if (dCfg.mode === 'intel') {
    const intelKey = expanded?.intelKey || dCfg.intelTargetKey || '';
    const d = (intelKey && sd.暗网情报库) ? sd.暗网情报库[intelKey] : null;
    const camp = intelKey ? getIntelCampaignState(intelKey, st) : null;
    const prog = d ? getIntelThreePersonProgress(intelKey, d, sd, st) : null;
    lines.push('【机密情报 · 长线多米诺连锁战略恒定锚定（全员3人堕落≥50前全程生效）】');
    lines.push(`• 情报密卷：${intelKey || '机密情报战役'}${camp?.sandtable?.战役代号 ? `（${camp.sandtable.战役代号}）` : ''}`);
    if (prog) {
      lines.push(`• 三人关系网实时堕落目标（全员≥50解锁10倍赏金 ${prog.rewardPts} 点）：`);
      prog.members.forEach((m, i) => {
        lines.push(`  ${i + 1}. ${m.name}（${m.relation} · 当前堕落 ${m.corruption}/50 · ${m.inMvu ? (m.reached50 ? '已满堕' : (m.breached25 ? '已突破可作跳板' : '攻略中')) : '未入MVU'}）${m.weakness ? `｜弱点:${m.weakness}` : ''}`);
      });
    }
    if (camp?.sandtable?.核心战略总纲) lines.push(`• 全局多米诺战略总纲：${camp.sandtable.核心战略总纲}`);
    if (expanded?.phaseTitle) lines.push(`• 当前执行阶段与场次：${expanded.phaseTitle}${expanded.sessionTitle ? ` ▸ ${expanded.sessionTitle}` : ''}（主攻：${expanded.effectiveTarget || ''}）`);
    const selM = resolveIntelStrategySelection(dCfg);
    lines.push(`• 三维战略组合：A破口[${selM.chosenEntries.map(x => x.label).join('/') || '全部备选由AI自由选搭'}] ｜ B女对女谋略[${selM.chosenStrategies.map(x => x.label).join('/') || '全部备选由AI自由选搭'}] ｜ C场景载体[${selM.chosenScenes.map(x => x.label).join('/') || '全部备选由AI自由选搭'}]`);
    if (expanded?.女对女谋略核心执行要点) lines.push(`• 女方对女方谋略核心执行要点（务必写透施谋女方心理合理化与同性撕裂防线）：${expanded.女对女谋略核心执行要点}`);
    if (expanded?.本阶段筹码闭环与危机预案) lines.push(`• 本阶段筹码账本与危机反制预案：${expanded.本阶段筹码闭环与危机预案}`);
    const gapInfo = camp ? getIntelGapStats(camp, prog, sd) : null;
    if (gapInfo && (gapInfo.elapsedDays > 0 || gapInfo.changedMembers.length)) {
      lines.push(`• 【离场跨天动态续接铁律（极重要！）】主角于【${gapInfo.prevDate || '此前'}】离开本线去处理其它事务后，现已过去了【${gapInfo.elapsedDays} 天】（当前：${gapInfo.curDate}·${gapInfo.curPeriod}@${gapInfo.curPlace}）${gapInfo.changedMembers.length ? `，期间MVU变化：${gapInfo.changedMembers.join('、')}` : ''}。严禁无视时间流逝直接按旧日期续演！必须先用自然笔触交代这几天她们各自的生活运转、对主角的思念/戒心/私下发酵或女方暗中互动，再顺理成章在今天此时重逢切入！`);
    }
    if (camp?.injectOfflineToHud && camp?.offlineBriefing) {
      const ob = camp.offlineBriefing;
      lines.push(`• 【离线生活衔接背景】${ob.时间跨度总结 || ''}${ob.女方私下暗中互动 ? `｜主角缺席期间女方私下互动：${ob.女方私下暗中互动}` : ''}`);
    }
    lines.push(`• 恶俗重构与性格语义铁律：${VULGAR_RECONSTRUCT_RULE} ｜ ${DOT_EROTIC_SEMANTIC_RULE}`);
    lines.push('• 硬性纪律：严禁单日强行速通；每一幕末尾必须留白交由主角自选「A先离开去干别的 / B留下继续推进 / C突发变数」，绝不代替主角做去留决定；服从正文实时衣着与换装规则！');
    lines.push('</darkphone_mission_anchor>');
    return {
      missionTitle: `情报多米诺 · ${intelKey || expanded?.细纲标题 || '3人连锁战役'}`,
      missionDetailText: lines.join('\n')
    };
  }

  if (dCfg.mode === 'story') {
    const targets = summarizeSelectedCharacters([...dCfg.selectedChars, ...dCfg.supportChars], sd);
    lines.push('【自由剧情 / 事件导演恒定锚定（全程生效，不绑暗网委托）】');
    lines.push(`• 剧情标题：${expanded?.细纲标题 || route?.路线名 || '自由导演事件'}`);
    if (dCfg.storySeed) lines.push(`• 玩家核心事件设定：${dCfg.storySeed}`);
    if (targets.length) {
      lines.push('• 关联人物档案：');
      targets.forEach((t, i) => {
        lines.push(`  ${i + 1}. ${t.姓名}（${t.身份 || ''}）${t.身高三围 ? `｜身材:${t.身高三围}` : ''}${t.性格特点 ? `｜性格:${t.性格特点}` : ''}`);
      });
    }
    lines.push(`• 恶俗重构铁律：${VULGAR_RECONSTRUCT_RULE}`);
    lines.push('• 硬性纪律：忠实围绕玩家自定事件设定展开多场次×每场2~3幕推进，反千篇一律、绝不擅自跳时间线！');
    lines.push('</darkphone_mission_anchor>');
    return {
      missionTitle: (dCfg.storySeed || expanded?.细纲标题 || '自由剧情导演').slice(0, 22),
      missionDetailText: lines.join('\n')
    };
  }

  const bounties = collectActiveBountiesDetail(sd, st);
  const allMvuBounties = sd.暗网委托 || {};
  const routeRef = `${route?.对应委托或目标 || ''} ${route?.目标人物 || ''} ${expanded?.细纲标题 || ''}`;
  let matched = bounties.find(b =>
    (b.委托名 && routeRef.includes(b.委托名)) ||
    (b.目标人物 && routeRef.includes(b.目标人物))
  ) || bounties[0] || null;

  // Also check non-active (e.g. 可接取) bounties if none matched among active ones
  if (!matched) {
    for (const [k, v] of Object.entries(allMvuBounties)) {
      if (!v || typeof v !== 'object') continue;
      if (routeRef.includes(k) || (v.目标 && routeRef.includes(v.目标))) {
        const prof = v.目标档案 || {};
        matched = {
          委托名: k,
          等级: v.等级 || '',
          目标人物: v.目标 || '',
          目标身份: prof.身份职业 || '',
          目标身高三围: prof.身材体型 || '',
          目标性格: prof.性格 || '',
          目标五维名器: prof.五维预备名器 || '',
          类型: v.类型 || '',
          报酬: v.报酬 || '',
          期限: v.期限 || '',
          具体要求: v.要求 || '',
          偶遇地点: prof.偶遇地点 || '',
          常去原因: prof.常去原因 || '',
          隐秘弱点: prof.隐秘弱点与背景 || '',
          相关人物列表: Array.isArray(v.相关人员档案) ? v.相关人员档案.map(rp => ({
            姓名: rp.姓名 || '',
            关系: rp.关系 || '',
            年龄: rp.年龄 || '',
            阶级: rp.魔导阶级 || '',
            身份: rp.身份职业 || '',
            身高三围: rp.身材体型 || '',
            性格: rp.性格特点 || '',
            弱点与利用点: rp.隐秘弱点 || ''
          })) : []
        };
        break;
      }
    }
  }

  lines.push('【系统长线任务恒定锚定（任务完成前全程生效 · 正文必须严格遵守）】');
  if (matched) {
    lines.push(`• 委托标题：${matched.委托名}${matched.等级 ? `（${matched.等级}级）` : ''}`);
    if (matched.目标人物) lines.push(`• 核心目标：${matched.目标人物}${matched.目标身份 ? `｜${matched.目标身份}` : ''}`);
    if (matched.目标身高三围) lines.push(`• 目标身高三围：${matched.目标身高三围}`);
    if (matched.目标性格) lines.push(`• 目标四维性格：${matched.目标性格}`);
    if (matched.目标五维名器) lines.push(`• 目标完整名器：${matched.目标五维名器}`);
    if (matched.类型 || matched.期限 || matched.报酬) {
      lines.push(`• 委托类型/期限/报酬：${matched.类型 || '机密委托'} ｜ 期限 ${matched.期限 || '未限'} ｜ 报酬 ${matched.报酬 || '暗网点'}`);
    }
    if (matched.具体要求) lines.push(`• 委托具体验货要求：${matched.具体要求}`);
    if (matched.偶遇地点) lines.push(`• 偶遇动线：${matched.偶遇地点}${matched.常去原因 ? `（${matched.常去原因}）` : ''}`);
    if (matched.隐秘弱点) lines.push(`• 目标隐秘弱点与软肋：${matched.隐秘弱点}`);
    if (Array.isArray(matched.相关人物列表) && matched.相关人物列表.length) {
      lines.push('• 任务相关人物档案（务必编入长线互动、作为突破口/阻碍/查岗刺激/双收戏码）：');
      matched.相关人物列表.forEach((rp, idx) => {
        lines.push(`  ${idx + 1}. ${rp.姓名}（${rp.关系} · ${rp.年龄 || ''} · ${rp.阶级 || ''} · ${rp.身份 || ''}）${rp.身高三围 ? `｜身材:${rp.身高三围}` : ''}${rp.性格 ? `｜性格:${rp.性格}` : ''}${rp.弱点与利用点 ? `｜弱点:${rp.弱点与利用点}` : ''}`);
      });
    }
  } else {
    lines.push(`• 长线路线：${expanded?.细纲标题 || route?.路线名 || '系统推演长线任务'}`);
    if (route?.对应委托或目标 || route?.目标人物) {
      lines.push(`• 关联目标：${route?.对应委托或目标 || route?.目标人物}`);
    }
  }
  if (expanded?.相关人物联动戏码 || route?.相关人物联动戏码) {
    lines.push(`• 相关人物长线戏码：${expanded?.相关人物联动戏码 || route?.相关人物联动戏码}`);
  }
  if (expanded?.微链总控架构) {
    lines.push(`• 长线总控与堕落25+节奏：${expanded.微链总控架构}`);
  }
  lines.push('• 硬性纪律：严禁单日/单次强行速通堕落25；须按跨天多幕稳步推升堕落值并保留目标与相关人物的原生性格反差与色情肉欲张力。');
  lines.push('</darkphone_mission_anchor>');
  return {
    missionTitle: matched?.委托名 || route?.对应委托或目标 || expanded?.细纲标题 || '当前长线任务',
    missionDetailText: lines.join('\n')
  };
}

export const GUIDE_INTENSITIES = {
  seed: {
    label: '只铺垫',
    caption: '只埋伏笔与暗示，暂不让事件正面发生',
    directive: '目前只埋伏笔与暗示（异样的细节、巧合、欲言又止），不让事件正面发生，也不揭示任何真相。'
  },
  normal: {
    label: '自然推进',
    caption: '每个场景向目标靠近一小步，时机成熟时自然引发',
    directive: '每个场景让事态向目标靠近一小步，铺垫成熟时自然引发，不必拖延也不必急于求成。'
  },
  push: {
    label: '尽快引爆',
    caption: '在接下来一两个场景内让事件正面发生',
    directive: '在接下来一至两个场景内让事件正面发生；仍须立足于已有铺垫，使其显得必然而非突兀。'
  }
};

export function getNormalizedGuideSelectedIdxs(guide) {
  const stages = Array.isArray(guide?.stages) ? guide.stages : [];
  if (!stages.length) return [];
  const maxIdx = stages.length - 1;
  if (Array.isArray(guide.selectedIdxs) && guide.selectedIdxs.length) {
    const clean = [...new Set(guide.selectedIdxs.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= maxIdx))].sort((a, b) => a - b);
    if (clean.length) return clean;
  }
  const curIdx = Math.max(0, Math.min(maxIdx, Number(guide.currentIdx) || 0));
  return [curIdx];
}

function buildLiveMvuClothingSnapshot() {
  try {
    const sd = readMvuVars().stat_data;
    const present = Array.isArray(sd?.学园?.在场魔导士) ? sd.学园.在场魔导士.filter(Boolean) : [];
    const allMages = sd?.魔导士 || {};
    const names = present.length ? present : Object.keys(allMages).slice(0, 6);
    const rows = [];
    for (const nm of names.slice(0, 6)) {
      const m = allMages[nm];
      if (!m || typeof m !== 'object') continue;
      const ap = m.外观 || {};
      const parts = [
        ap.上衣款式 || m.衣着 || m.着装 || '',
        (ap.丝袜颜色 || ap.丝袜款型) ? `丝袜:${ap.丝袜颜色 || ''}${ap.丝袜材质质感 || ''}${ap.丝袜款型 || ''}(破损${ap.丝袜破损阶段 ?? 0}/4)` : '',
        ap.手套款型 ? `手套:${ap.手套颜色 || ''}${ap.手套款型}` : '',
        ap.高跟款式 ? `鞋:${ap.高跟款式}(${ap.高跟跟高cm ?? 10}cm)` : '',
        ap.末次换装日 ? `末次换装:${ap.末次换装日}` : ''
      ].filter(Boolean);
      if (parts.length) rows.push(`  - ${nm}：${parts.join(' ｜ ')}`);
    }
    const dayInfo = sd?.学园 ? `${sd.学园.日期 || ''} ${sd.学园.时段 || ''} @ ${sd.学园.当前地点 || ''}`.trim() : '';
    if (!rows.length && !dayInfo) return '';
    return `• 当前正文/MVU 实时着装与时间基准（一切服饰以此为准，细纲旧衣自动服从）：${dayInfo ? `[${dayInfo}]` : ''}${rows.length ? '\n' + rows.join('\n') : ''}`;
  } catch {
    return '';
  }
}

export function buildGuideStagePromptText(guide) {
  if (!guide || !guide.active || guide.paused) return '';
  const stages = Array.isArray(guide.stages) ? guide.stages : [];
  const selIdxs = getNormalizedGuideSelectedIdxs(guide);
  if (!selIdxs.length) return '';
  const firstIdx = selIdxs[0];
  const lastIdx = selIdxs[selIdxs.length - 1];
  const isMulti = selIdxs.length > 1;
  const next = stages[lastIdx + 1] || null;
  const intKey = GUIDE_INTENSITIES[guide.intensity] ? guide.intensity : 'normal';
  const intObj = GUIDE_INTENSITIES[intKey];
  const prevSameScene = firstIdx > 0 ? stages[firstIdx - 1] : null;
  const liveClothes = buildLiveMvuClothingSnapshot();

  const stageBlocks = selIdxs.map((idx, pos) => {
    const cur = stages[idx];
    if (!cur) return '';
    return [
      isMulti ? `--- 【联合注入第 ${pos + 1}/${selIdxs.length} 段 · 第 ${idx + 1}/${stages.length} 幕：${cur.stageName || `第${idx + 1}幕`}${cur.rounds ? `（${cur.rounds}）` : ''}】 ---` : `【当前正在执行：第 ${idx + 1} / ${stages.length} 幕 · ${cur.stageName || `第${idx + 1}幕`}${cur.rounds ? `（${cur.rounds}）` : ''}】`,
      cur.sceneAnchor ? `• 场景锚点：${cur.sceneAnchor}` : '',
      cur.causalLink ? `• 本幕因果承接（不可断档）：${cur.causalLink}` : '',
      cur.femaleScheme ? `• 女方施谋动作、内心合理化与潜台词：${cur.femaleScheme}` : '',
      cur.defenseDrop ? `• 本幕心理防线剥离阶梯：${cur.defenseDrop}` : '',
      cur.leverageHook ? `• 本幕落袋筹码与下幕钩子：${cur.leverageHook}` : '',
      cur.goal ? `• 本幕目标与情趣玩具：${cur.goal}` : '',
      Array.isArray(cur.entryPoints) && cur.entryPoints.length ? `• 可选多维切入方案：${cur.entryPoints.join(' ｜ ')}` : '',
      cur.anchorPrompt ? `• 导演锚定指令：\n${cur.anchorPrompt}` : (cur.actionPrompt ? `• 行动指令：\n${cur.actionPrompt}` : ''),
      cur.outline ? `• 120 帧 4K 8条微链分拍参考：\n${cur.outline}` : ''
    ].filter(Boolean).join('\n');
  }).filter(Boolean);

  const labelRange = isMulti ? `第 ${selIdxs.map(i => i + 1).join('、')} 幕（共 ${selIdxs.length} 幕联合连演）` : `第 ${firstIdx + 1} 幕`;
  const lines = [
    '<darkphone_director_beat>',
    isMulti ? `【多幕联合引导模式：本轮一次注入 ${selIdxs.length} 条分幕（${labelRange} / 总 ${stages.length} 幕），请按顺序一气呵成连贯演完所选分幕！】` : '',
    `• 恶俗重构与母猪化最高要求：${VULGAR_RECONSTRUCT_RULE}`,
    `• ${WARDROBE_SYNC_IRON_RULE}`,
    liveClothes,
    (() => {
      try {
        const stL = loadPhoneState();
        if (normalizeDeduceMode(guide.mode, stL) !== 'intel') return '';
        const ikL = getDeduceModeState(stL, 'intel')?.expanded?.intelKey || getDeduceConfig(stL).intelTargetKey || '';
        const campL = ikL ? getIntelCampaignState(ikL, stL) : null;
        if (!campL) return '';
        const sdL = readMvuVars().stat_data;
        const dL = (ikL && sdL.暗网情报库) ? sdL.暗网情报库[ikL] : null;
        const progL = dL ? getIntelThreePersonProgress(ikL, dL, sdL, stL) : null;
        const gL = getIntelGapStats(campL, progL, sdL);
        if (gL.elapsedDays > 0 || gL.changedMembers.length) {
          return `• ⏱ 【离场${gL.elapsedDays}天后重逢动态】主角离开后现已到【${gL.curDate}·${gL.curPeriod}@${gL.curPlace}】${gL.changedMembers.length ? `（MVU变化：${gL.changedMembers.join('、')}）` : ''}，先自然交代这几天她们各自的生活与思念/暗涌变化，再顺势接回本幕！`;
        }
      } catch {}
      return '';
    })(),
    `• 8条微链密度与情趣玩具约束：每幕必须扎实展开 **8 条** 互不重复的恶俗化微链/链中链（优先使用情趣玩具花样替代普通道具，紧扣角色原生性格、实时衣着破绽与情绪反差${prevSameScene ? `；严禁重复上一幕「${prevSameScene.stageName || ''}」已用过的姿势与桥段` : ''}）！`,
    ...stageBlocks,
    `节奏（${intObj.label}）：${intObj.directive}`,
    next
      ? `• 防抢跑与主角自由选择边界：本回复演完【${labelRange}】后必须停在高张力呼吸点，绝不替主角擅自决定去留或抢跑进入【${next.stageName || `第${lastIdx + 2}幕`}】！末尾给出一行三选一：A【先离开/切场去干别的事（隔几天回来可重锚续接）】｜B【留下继续推进下一幕（或点悬浮窗「➕ 本幕再续两幕」）】｜C【突发变数/危机反制】。`
      : `• 终幕停顿与主角自由选择：当前已含本场最后一幕（第 ${stages.length}/${stages.length} 幕），写透后务必停在余韵节点把选择权交给主角：A【先离开/切场去干别的事】｜B【意犹未尽/点悬浮窗「➕ 本幕再续两幕」】｜C【突发变数/转入下一场次】。`,
    '</darkphone_director_beat>'
  ].filter(Boolean);
  return lines.join('\n');
}

let _lastSyncedActionText = '';

export function buildGuideActionCommandText(guide) {
  if (!guide || !guide.active || guide.paused) return '';
  const stages = Array.isArray(guide.stages) ? guide.stages : [];
  const selIdxs = getNormalizedGuideSelectedIdxs(guide);
  if (!selIdxs.length) return '';
  const items = selIdxs.map(idx => {
    const cur = stages[idx];
    if (!cur) return null;
    const cmd = String(cur.actionPrompt || cur.anchorPrompt || '').trim();
    if (!cmd) return null;
    return { idx, name: cur.stageName || `第 ${idx + 1} 幕`, cmd };
  }).filter(Boolean);
  if (!items.length) return '';
  if (items.length === 1) {
    const it = items[0];
    return `【第${it.idx + 1}幕 · ${it.name} · 行动指令】\n${it.cmd}`;
  }
  return [
    `【联合推进 第${items.map(x => x.idx + 1).join('+')}幕（共${items.length}幕）· 行动指令】`,
    ...items.map(it => `[第${it.idx + 1}幕 · ${it.name}]\n${it.cmd}`)
  ].join('\n\n');
}

export function syncGuideActionToTavernInput(guideArg = null, { force = false, removeOnly = false } = {}) {
  if (typeof document === 'undefined') return { ok: false, reason: 'no-dom' };
  const ta = document.getElementById('send_textarea') || document.querySelector('textarea#send_textarea');
  if (!ta) return { ok: false, reason: 'no-textarea' };

  const st = loadPhoneState();
  const guide = guideArg !== undefined && guideArg !== null ? guideArg : st.deduceGuide;
  const active = !!(guide && guide.active && !guide.paused && Array.isArray(guide.stages) && guide.stages.length);
  const autoEnabled = guide ? (guide.autoFillInput !== false) : false;
  const nextBlock = (!removeOnly && active && (force || autoEnabled)) ? buildGuideActionCommandText(guide) : '';

  let curVal = String(ta.value || '');
  const prevBlock = _lastSyncedActionText || String(guide?.lastInputActionBlock || '');

  if (prevBlock && curVal.includes(prevBlock)) {
    if (nextBlock && !removeOnly) {
      curVal = curVal.split(prevBlock).join(nextBlock);
    } else {
      curVal = curVal.split(prevBlock).join('').replace(/\n{3,}/g, '\n\n').trim();
    }
  } else if (nextBlock && !removeOnly) {
    if (!curVal.includes(nextBlock)) {
      const trimmed = curVal.trim();
      curVal = trimmed ? `${trimmed}\n\n${nextBlock}` : nextBlock;
    }
  } else {
    return { ok: true, changed: false, count: 0 };
  }

  ta.value = curVal;
  try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch {}
  _lastSyncedActionText = nextBlock;
  if (guide && typeof guide === 'object') {
    guide.lastInputActionBlock = nextBlock;
  }
  const selCount = active ? getNormalizedGuideSelectedIdxs(guide).length : 0;
  return { ok: true, changed: true, count: selCount, text: nextBlock };
}

export function toggleGuideAutoFillInput() {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active) return null;
  const gMode = normalizeDeduceMode(g.mode, st);
  g.mode = gMode;
  g.autoFillInput = g.autoFillInput === false;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  if (g.autoFillInput) syncGuideActionToTavernInput(g, { force: true });
  else syncGuideActionToTavernInput(g, { removeOnly: true });
  return g;
}

export function syncDeduceGuideInjection(guideArg = null) {
  const st = loadPhoneState();
  const guide = guideArg !== null ? guideArg : st.deduceGuide;
  const active = !!(guide && guide.active && !guide.paused && Array.isArray(guide.stages) && guide.stages.length);
  const missionText = active ? String(guide.missionDetailText || '') : '';
  const stageText = active ? buildGuideStagePromptText(guide) : '';

  _guideRegisteredViaExtPrompt = false;
  try {
    const ctx = getSTContext();
    if (ctx && typeof ctx.setExtensionPrompt === 'function') {
      const pos = (ctx.extension_prompt_types && ctx.extension_prompt_types.IN_CHAT != null)
        ? ctx.extension_prompt_types.IN_CHAT
        : 1;
      const role = (ctx.extension_prompt_roles && ctx.extension_prompt_roles.SYSTEM != null)
        ? ctx.extension_prompt_roles.SYSTEM
        : 0;
      // Slot 1: Constant Mission Details (depth 2, stays pinned until task ends!)
      ctx.setExtensionPrompt(GUIDE_MISSION_PROMPT_KEY, missionText, pos, 2, false, role);
      // Slot 2: Active Stage Director Anchor (depth 0, right before generation!)
      ctx.setExtensionPrompt(GUIDE_STAGE_PROMPT_KEY, stageText, pos, 0, false, role);
      _guideRegisteredViaExtPrompt = true;
    }
  } catch (e) {
    console.warn('[DarkPhone] setExtensionPrompt guide sync failed:', e);
  }
  return { active, viaExtPrompt: _guideRegisteredViaExtPrompt, missionLen: missionText.length, stageLen: stageText.length };
}

export function getDeduceGuideFallbackBlock() {
  if (_guideRegisteredViaExtPrompt) return '';
  const st = loadPhoneState();
  const guide = st.deduceGuide;
  if (!guide || !guide.active || guide.paused) return '';
  const missionText = String(guide.missionDetailText || '').trim();
  const stageText = buildGuideStagePromptText(guide).trim();
  return [missionText, stageText].filter(Boolean).join('\n\n');
}

export function startDeduceGuideFromExpanded(startIdx = 0, modeArg = null, selectedIdxsArg = null) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const mode = normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, mode);
  const expanded = dState.expanded;
  if (!expanded) throw new Error('请先展开当前模式的 120 帧 4K 导演细纲后再开始引导');
  if (st.deduceGuide && st.deduceGuide.active) {
    const prevMode = normalizeDeduceMode(st.deduceGuide.mode, st);
    if (prevMode !== mode) {
      st.deduceModeGuides[prevMode] = { ...st.deduceGuide, mode: prevMode, active: true };
    }
  }
  const rawStages = Array.isArray(expanded.分段列表) && expanded.分段列表.length
    ? expanded.分段列表
    : [{
      阶段名: '第1幕 · 核心推进',
      预计回合: '第1轮',
      推进目标与情趣玩具: '',
      '120帧4K分拍细纲': expanded.导演细纲 || '',
      行动指令版: expanded.行动指令版 || '',
      导演细纲锚定版: expanded.导演细纲锚定版 || ''
    }];
  const stages = rawStages.map((seg, i) => ({
    stageName: seg.阶段名 || `第 ${i + 1} 幕`,
    rounds: seg.预计回合 || '',
    sceneAnchor: seg.场景锚点 || '',
    causalLink: seg.本幕因果承接 || '',
    femaleScheme: seg.女方施谋动作与潜台词 || '',
    defenseDrop: seg.防线剥离与情绪落差 || '',
    leverageHook: seg.本幕落袋筹码与下幕钩子 || '',
    goal: seg.推进目标与情趣玩具 || seg.推进目标与所需物品 || '',
    causalLink: seg.本幕因果承接 || '',
    femaleScheme: seg.女方施谋动作与潜台词 || '',
    defenseDrop: seg.防线剥离与情绪落差 || '',
    leverageHook: seg.本幕落袋筹码与下幕钩子 || '',
    entryPoints: Array.isArray(seg.多维切入方案) ? seg.多维切入方案 : [],
    outline: seg['120帧4K分拍细纲'] || '',
    actionPrompt: seg.行动指令版 || '',
    anchorPrompt: seg.导演细纲锚定版 || seg.行动指令版 || ''
  }));
  const route = (dState.routesData?.推演路线 || [])[dState.activeRouteIdx] || null;
  const sd = readMvuVars().stat_data;
  const prevCfgMode = st.deduceConfig?.mode;
  if (st.deduceConfig) st.deduceConfig.mode = mode;
  const { missionTitle, missionDetailText } = buildConstantMissionDetailBlock(route, expanded, sd, st);
  if (st.deduceConfig && prevCfgMode) st.deduceConfig.mode = prevCfgMode;
  const maxIdx = stages.length - 1;
  let selectedIdxs = [];
  if (Array.isArray(selectedIdxsArg) && selectedIdxsArg.length) {
    selectedIdxs = [...new Set(selectedIdxsArg.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= maxIdx))].sort((a, b) => a - b);
  }
  const clampedIdx = selectedIdxs.length ? selectedIdxs[0] : Math.max(0, Math.min(maxIdx, Number(startIdx) || 0));
  if (!selectedIdxs.length) selectedIdxs = [clampedIdx];

  const newGuide = {
    mode,
    active: true,
    paused: false,
    minimized: false,
    expandedPreview: false,
    autoFillInput: st.deduceGuide?.autoFillInput !== false,
    intensity: 'normal',
    title: expanded.细纲标题 || route?.路线名 || '系统推演引导',
    missionTitle,
    missionDetailText,
    stages,
    currentIdx: clampedIdx,
    selectedIdxs,
    batchSpan: Math.max(1, selectedIdxs.length),
    startedAt: Date.now()
  };
  st.deduceGuide = newGuide;
  st.deduceModeGuides[mode] = { ...newGuide };
  savePhoneState(st);
  syncDeduceGuideInjection(st.deduceGuide);
  syncGuideActionToTavernInput(st.deduceGuide);
  return st.deduceGuide;
}

export function setGuideBatchSpan(span = 1) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active || !Array.isArray(g.stages) || !g.stages.length) return null;
  const gMode = normalizeDeduceMode(g.mode, st);
  const s = Math.max(1, Math.min(g.stages.length, Math.floor(Number(span) || 1)));
  const curSel = getNormalizedGuideSelectedIdxs(g);
  const anchor = curSel.length ? curSel[0] : Math.max(0, Math.min(g.stages.length - 1, Number(g.currentIdx) || 0));
  const nextSel = [];
  for (let i = anchor; i < Math.min(g.stages.length, anchor + s); i++) nextSel.push(i);
  g.mode = gMode;
  g.batchSpan = s;
  g.currentIdx = nextSel[0];
  g.selectedIdxs = nextSel;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  syncDeduceGuideInjection(g);
  syncGuideActionToTavernInput(g);
  return g;
}

export function toggleGuideSelectedStage(idxInput) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active || !Array.isArray(g.stages) || !g.stages.length) return null;
  const idx = Number(idxInput);
  if (!Number.isInteger(idx) || idx < 0 || idx >= g.stages.length) return g;
  const gMode = normalizeDeduceMode(g.mode, st);
  const cur = new Set(getNormalizedGuideSelectedIdxs(g));
  if (cur.has(idx)) {
    if (cur.size > 1) cur.delete(idx);
  } else {
    cur.add(idx);
  }
  const nextSel = [...cur].sort((a, b) => a - b);
  g.mode = gMode;
  g.selectedIdxs = nextSel;
  g.currentIdx = nextSel[0];
  g.batchSpan = nextSel.length;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  syncDeduceGuideInjection(g);
  syncGuideActionToTavernInput(g);
  return g;
}

export function advanceDeduceGuide(delta = 1) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active || !Array.isArray(g.stages) || !g.stages.length) return { done: false, guide: null };
  const gMode = normalizeDeduceMode(g.mode, st);
  const curSel = getNormalizedGuideSelectedIdxs(g);
  const span = Math.max(1, Number(g.batchSpan) || curSel.length || 1);
  let nextStart;
  if (delta > 0) {
    nextStart = curSel[curSel.length - 1] + 1;
  } else {
    nextStart = Math.max(0, curSel[0] - span);
  }
  if (nextStart >= g.stages.length) {
    syncGuideActionToTavernInput(g, { removeOnly: true });
    st.deduceGuide = null;
    st.deduceModeGuides[gMode] = null;
    savePhoneState(st);
    syncDeduceGuideInjection(null);
    return { done: true, guide: null };
  }
  const nextSel = [];
  for (let i = nextStart; i < Math.min(g.stages.length, nextStart + span); i++) nextSel.push(i);
  g.mode = gMode;
  g.currentIdx = nextSel[0];
  g.selectedIdxs = nextSel;
  g.paused = false;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  syncDeduceGuideInjection(g);
  syncGuideActionToTavernInput(g);
  return { done: false, guide: g };
}

export function toggleDeduceGuidePause() {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active) return null;
  const gMode = normalizeDeduceMode(g.mode, st);
  g.mode = gMode;
  g.paused = !g.paused;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  syncDeduceGuideInjection(g);
  syncGuideActionToTavernInput(g, { removeOnly: g.paused });
  return g;
}

export function toggleDeduceGuideMin(forceOpen = null) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active) return null;
  const gMode = normalizeDeduceMode(g.mode, st);
  g.mode = gMode;
  g.minimized = forceOpen !== null ? !forceOpen : !g.minimized;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  return g;
}

export function toggleDeduceGuidePreview() {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active) return null;
  const gMode = normalizeDeduceMode(g.mode, st);
  g.mode = gMode;
  g.expandedPreview = !g.expandedPreview;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  return g;
}

export async function apiExtendDeduceStageTwoActs(afterIdxInput = null, modeArg = null, extraDirection = '') {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const activeGuide = st.deduceGuide && st.deduceGuide.active ? st.deduceGuide : null;
  const fromGuideHud = afterIdxInput === null && !modeArg && !!activeGuide;
  const targetMode = fromGuideHud
    ? normalizeDeduceMode(activeGuide.mode, st)
    : normalizeDeduceMode(modeArg, st);
  const dState = getDeduceModeState(st, targetMode);
  const g = (activeGuide && normalizeDeduceMode(activeGuide.mode, st) === targetMode)
    ? activeGuide
    : (st.deduceModeGuides[targetMode] && Array.isArray(st.deduceModeGuides[targetMode].stages) ? st.deduceModeGuides[targetMode] : null);
  const expanded = dState.expanded;
  const hasGuideStages = !!(g && Array.isArray(g.stages) && g.stages.length);
  const segList = (expanded && Array.isArray(expanded.分段列表) && expanded.分段列表.length) ? expanded.分段列表 : null;
  if (!segList && !hasGuideStages) throw new Error('当前模式没有可续写的幕次');

  const refIdxRaw = afterIdxInput !== null && Number.isFinite(Number(afterIdxInput))
    ? Number(afterIdxInput)
    : (hasGuideStages ? Number(g.currentIdx) || 0 : 0);
  const refLen = segList ? segList.length : g.stages.length;
  const refIdx = Math.max(0, Math.min(refLen - 1, refIdxRaw));

  const curGuideStage = hasGuideStages ? g.stages[Math.min(g.stages.length - 1, refIdx)] : null;
  const curSeg = segList ? (segList[Math.min(segList.length - 1, refIdx)] || {}) : null;
  const sceneAnchor = (curGuideStage?.sceneAnchor || curSeg?.场景锚点 || '').trim()
    || (curGuideStage?.stageName || curSeg?.阶段名 || '当前时间与场景');
  const prevUsedDigest = (segList || g.stages)
    .slice(Math.max(0, refIdx - 4), refIdx + 1)
    .map((s, i) => `【已演过·禁重复${i + 1}】${s.stageName || s.阶段名 || ''}：${String(s.outline || s['120帧4K分拍细纲'] || '')}`)
    .join('\n\n');

  const cfg = loadConfig();
  const dCfg = getDeduceConfig(st);
  const dirText = String(extraDirection || '').trim() || String(dCfg.extendDirByMode?.[targetMode] || '').trim();
  const focusNote = dirText
    ? `原地再续两幕（保持原时间、原场景、原状态，绝不跳天！）｜玩家本轮补充方向：${dirText}`
    : '原地再续两幕（保持原时间、原场景、原状态，绝不跳天！）';
  const { payload } = buildDeduceContextPayload(focusNote, targetMode);
  const route = dState.routesData?.推演路线?.[dState.activeRouteIdx] || null;
  const ruleDigest = await loadDirectorRuleDigest();

  // Pull relevant worldbook character / bounty lore entries (best-effort, non-blocking)
  const wbKeywords = new Set();
  (dCfg.selectedChars || []).forEach(n => { if (n) wbKeywords.add(n); });
  (dCfg.supportChars || []).forEach(n => { if (n) wbKeywords.add(n); });
  if (route?.目标人物) wbKeywords.add(String(route.目标人物));
  let intelExtendDigest = '';
  if (targetMode === 'intel') {
    const ik = expanded?.intelKey || dState.intelKey || dCfg.intelTargetKey || '';
    const campExt = ik ? getIntelCampaignState(ik, st) : null;
    const sdExt = readMvuVars().stat_data;
    const dExt = ik ? sdExt.暗网情报库?.[ik] : null;
    let internalPromptExt = '';
    if (dExt) {
      const bExt = buildIntelNetworkBundle(ik, sdExt, st);
      bExt.prog.members.forEach(m => { if (m?.name) wbKeywords.add(m.name); });
      internalPromptExt = bExt.intelDataDigest;
    }
    if (campExt?.sandtable) {
      const selExt = resolveIntelStrategySelection(dCfg);
      const pIdxExt = Number(expanded?.phaseIdx) || 0;
      const sIdxExt = Number(expanded?.sessionIdx) || 0;
      const curPh = campExt.sandtable.四阶段多米诺路线图?.[pIdxExt] || null;
      const curSess = campExt.phaseSessions?.[pIdxExt]?.场次列表?.[sIdxExt] || null;
      intelExtendDigest = JSON.stringify({
        情报密卷: ik,
        战役代号: campExt.sandtable.战役代号,
        真源_情报档案与MVU与立体YAML: internalPromptExt,
        当前阶段筹码与反制预案: curPh ? {
          阶段标题: curPh.阶段标题,
          女方施谋脚本: curPh.女方施谋核心脚本,
          危机反制预案: curPh.潜在破绽与危机反制预案
        } : null,
        当前场次慢热边界_严禁抢跑后场: curSess || null,
        女对女关系边: campExt.sandtable.女对女关系边 || [],
        三维策略矩阵参考: formatIntelDimensionPromptBlock(selExt.chosenEntries, selExt.chosenStrategies, selExt.chosenScenes)
      });
    }
  }
  if (Array.isArray(payload.进行中暗网委托详情)) {
    payload.进行中暗网委托详情.forEach(b => {
      if (b?.目标人物) wbKeywords.add(String(b.目标人物));
      (b?.相关人物列表 || []).forEach(rp => { if (rp?.姓名) wbKeywords.add(String(rp.姓名)); });
    });
  }
  if (Array.isArray(payload.学园与社团?.在场魔导士)) {
    payload.学园与社团.在场魔导士.forEach(n => { if (n) wbKeywords.add(String(n)); });
  }
  let charWorldbookDigest = '';
  if (wbKeywords.size) {
    try {
      const charHits = await findWorldbookRuleExcerpts([...wbKeywords].slice(0, 10));
      if (Array.isArray(charHits) && charHits.length) {
        charWorldbookDigest = charHits
          .slice(0, 8)
          .map(h => `【世界书条目：${h.comment}】\n${String(h.content || '').slice(0, 1800)}`)
          .join('\n\n');
      }
    } catch {}
  }

  const sys = [
    `你是《现代魔导学院》专职【原地加戏续写导演】！玩家对当前这一幕意犹未尽，要求你**保持原时间、原地点、原人物、原衣着与当前生理状态绝不跳转**，直接紧接当前幕末尾，结合世界书权威规则、人物条目、完整任务详情与全部正文上下文，就地扩写出 **2 个全新的续幕**！`,
    dirText ? `=== 【玩家本轮指定续写补充方向（最高优先级 · 必须紧扣落实，同时严守零跳天）】===\n${dirText}` : '',
    ruleDigest ? `=== 以下为当前世界书原版权威编写规则（务必逐项落实）===\n${ruleDigest}` : '',
    charWorldbookDigest ? `=== 以下为涉及角色/委托相关的世界书条目摘录（严禁OOC，贴合原生性格与设定）===\n${charWorldbookDigest}` : '',
    intelExtendDigest ? `=== 以下为机密情报多米诺战略沙盘与【女→女谋略】筹码上下文（原地加戏必须严守此逻辑链与施谋心态弧光）===\n${intelExtendDigest}` : '',
    `【绝对硬性铁律】`,
    `1. **零时间跳跃**：两幕都必须留在同一个时间点与同一个场景内（如原为第1天·旧校舍，则两幕分别为「续幕1（第1天·旧校舍续）」和「续幕2（第1天·旧校舍再续）」），严禁切到下一天或别的场所！`,
    `2. **恶俗大脑重构（每一条微链必过）**：${VULGAR_RECONSTRUCT_RULE}`,
    `3. **每幕必须塞满 8 条全新恶俗化微链与链中链**：使用 \`[微链1]\` 至 \`[微链8]\` 的连贯动态流结构，穿插白话 \`(导演指令：...)\`，用成人情趣玩具取代普通道具，写透肉浪黏液、急不可耐母猪脸与性格差异化骚态、双向极致爽感！`,
    `4. **严禁千篇一律重复上一幕 & 衣着实时同步**：避开下方「已演过·禁重复」已用过的姿势、情趣玩具玩法、挑逗部位与口头禅，且衣着必须严格服从当前正文实时穿着，绝不写死冲突旧衣服！`,
    `5. **必须衔接任务全部细节与相关人物**：若是任务攻坚模式，严禁丢掉任务具体验货要求、相关人物关系与堕落 25+ 进度线；若是自由模式，紧扣玩家自选人物或自由剧情种子！`,
    `6. **每幕结尾必须留给玩家三选一**：\`A【先离开/切场去干别的事】｜B【留下继续推进】｜C【突发变数（门外声响/查岗/危机反制）】\`！`,
    `严格返回单个合法 JSON 对象：`,
    `{"新增幕次":[{"阶段名":"...（标明原场景续1/续2）","预计回合":"原地续演第1轮","场景锚点":"与原幕完全一致的时间与地点","推进目标与情趣玩具":"写明本续幕加码目标、选用的情趣玩具花样及与上一幕的玩法差异点","多维切入方案":["切入法1：...","切入法2：..."],"120帧4K分拍细纲":"620~980字，必须完整含 [微链1]~[微链8] 共8条 + (导演指令：...) + 末尾【本幕结尾玩家选择】A/B/C","行动指令版":"95~160字第一人称行动与台词（原地续演不跳天）","导演细纲锚定版":"220~340字本幕行动+[导演指令：...]（写死8条恶俗微链、情趣玩具、急不可耐母猪脸、衣着服从实时正文、不跳天、留A/B/C选择）"},{"阶段名":"...（原地续2）","预计回合":"原地续演第2轮","场景锚点":"...","推进目标与情趣玩具":"...","多维切入方案":["..."],"120帧4K分拍细纲":"620~980字，含全新 [微链1]~[微链8] + (导演指令：...) + 末尾A/B/C选择","行动指令版":"...","导演细纲锚定版":"..."}]}`
  ].filter(Boolean).join('\n\n');

  const userMsg = JSON.stringify({
    推演模式: payload.推演模式,
    玩家指定续写补充方向: dirText || '（未额外指定，请结合当前情景自由推进加码）',
    当前时间场景锚点: sceneAnchor,
    当前这一幕完整详情: {
      幕名: curGuideStage?.stageName || curSeg?.阶段名 || '',
      目标: curGuideStage?.goal || curSeg?.推进目标与所需物品 || '',
      细纲: String(curGuideStage?.outline || curSeg?.['120帧4K分拍细纲'] || ''),
      导演锚定词: String(curGuideStage?.anchorPrompt || curSeg?.导演细纲锚定版 || '')
    },
    当前整套路线与总控细纲: {
      路线: route || null,
      细纲标题: expanded?.细纲标题 || g?.title || '',
      相关人物联动戏码: expanded?.相关人物联动戏码 || '',
      微链总控架构: expanded?.微链总控架构 || '',
      导演总览: expanded?.导演细纲 || ''
    },
    任务与恒定锚点全文: String(g?.missionDetailText || ''),
    进行中暗网委托全部详情: payload.进行中暗网委托详情,
    自由模式自选核心人物: payload.自由模式自选核心人物,
    自由模式自选相关配角: payload.自由模式自选相关配角,
    自由剧情种子或事件要求: payload.自由剧情种子或事件要求,
    主角状态与物品栏: payload.主角状态,
    黑市可得关键道具速览: payload.黑市可得关键道具速览,
    学园与社团状态: payload.学园与社团,
    魔导士详细状态: payload.魔导士详细状态,
    小白X正文记忆摘要: payload.小白X正文记忆摘要,
    最近正文对话完整上下文: payload.最近正文对话上下文,
    已演过严禁重复的桥段全文: prevUsedDigest
  });

  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: Math.max(4200, Number(cfg.maxTokens) || 4600) });
  const parsed = extractJsonBlock(raw);
  const newRaw = Array.isArray(parsed?.新增幕次) ? parsed.新增幕次.slice(0, 2) : [];
  if (newRaw.length < 1) throw new Error('未能解析续写的两幕 JSON，请重试');

  const batchId = `ext_${Date.now()}_${Math.floor(cryptoRandomFloat() * 10000)}`;
  const normalizedSegs = newRaw.map((seg, k) => ({
    阶段名: seg.阶段名 || `${(curGuideStage?.stageName || curSeg?.阶段名 || `第${refIdx + 1}幕`).replace(/[（(].*$/, '')}·原地续${k + 1}`,
    预计回合: seg.预计回合 || `续演${k + 1}`,
    场景锚点: seg.场景锚点 || sceneAnchor,
    推进目标与所需物品: seg.推进目标与所需物品 || '保持原时间场景加码续演（不跳天）',
    '120帧4K分拍细纲': seg['120帧4K分拍细纲'] || seg.导演细纲 || '',
    行动指令版: seg.行动指令版 || '',
    导演细纲锚定版: seg.导演细纲锚定版 || seg.行动指令版 || '',
    isExtended: true,
    extendedBatchId: batchId
  }));

  const normalizedGuideStages = normalizedSegs.map(seg => ({
    stageName: seg.阶段名,
    rounds: seg.预计回合,
    sceneAnchor: seg.场景锚点,
    goal: seg.推进目标与所需物品,
    outline: seg['120帧4K分拍细纲'],
    actionPrompt: seg.行动指令版,
    anchorPrompt: seg.导演细纲锚定版,
    isExtended: true,
    extendedBatchId: batchId
  }));

  const stNow = loadPhoneState();
  ensureDeduceModeBuckets(stNow);
  const slotNow = getDeduceModeState(stNow, targetMode);
  if (slotNow?.expanded && Array.isArray(slotNow.expanded.分段列表)) {
    const ins = Math.max(0, Math.min(slotNow.expanded.分段列表.length, refIdx + 1));
    slotNow.expanded.分段列表.splice(ins, 0, ...normalizedSegs);
    setDeduceModeState(stNow, targetMode, slotNow);
  }
  const activeNow = stNow.deduceGuide && stNow.deduceGuide.active && normalizeDeduceMode(stNow.deduceGuide.mode, stNow) === targetMode
    ? stNow.deduceGuide
    : null;
  if (activeNow && Array.isArray(activeNow.stages)) {
    const insG = Math.max(0, Math.min(activeNow.stages.length, refIdx + 1));
    activeNow.stages.splice(insG, 0, ...normalizedGuideStages);
    activeNow.currentIdx = insG;
    activeNow.paused = false;
    stNow.deduceModeGuides[targetMode] = { ...activeNow };
  } else if (stNow.deduceModeGuides[targetMode] && Array.isArray(stNow.deduceModeGuides[targetMode].stages)) {
    const pg = stNow.deduceModeGuides[targetMode];
    const insP = Math.max(0, Math.min(pg.stages.length, refIdx + 1));
    pg.stages.splice(insP, 0, ...normalizedGuideStages);
  }
  savePhoneState(stNow);
  if (activeNow) {
    syncDeduceGuideInjection(activeNow);
    syncGuideActionToTavernInput(activeNow);
  }
  return { added: normalizedSegs.length, batchId, stages: normalizedSegs, guide: stNow.deduceGuide };
}

export function deleteDeduceStage(targetIdxInput = null, batchIdToDelete = '', modeArg = null) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const activeGuide = st.deduceGuide && st.deduceGuide.active ? st.deduceGuide : null;
  const fromGuideHud = modeArg === 'ACTIVE_GUIDE' && !!activeGuide;
  const targetMode = fromGuideHud
    ? normalizeDeduceMode(activeGuide.mode, st)
    : normalizeDeduceMode(modeArg === 'ACTIVE_GUIDE' ? null : modeArg, st);
  const slot = getDeduceModeState(st, targetMode);
  const expanded = slot?.expanded;
  const segList = (expanded && Array.isArray(expanded.分段列表)) ? expanded.分段列表 : null;
  const gActive = (activeGuide && normalizeDeduceMode(activeGuide.mode, st) === targetMode && Array.isArray(activeGuide.stages))
    ? activeGuide
    : null;
  const gParked = (!gActive && st.deduceModeGuides[targetMode] && Array.isArray(st.deduceModeGuides[targetMode].stages))
    ? st.deduceModeGuides[targetMode]
    : null;
  const g = gActive || gParked;
  if (!segList && !g) throw new Error('当前模式没有可删除的幕次');

  let deletedCount = 0;
  if (batchIdToDelete) {
    if (segList) {
      const rem = segList.filter(s => !(s && s.extendedBatchId === batchIdToDelete));
      if (rem.length === 0) throw new Error('至少需要保留 1 幕，无法全部删除');
      deletedCount = Math.max(deletedCount, segList.length - rem.length);
      expanded.分段列表 = rem;
      setDeduceModeState(st, targetMode, slot);
    }
    if (g) {
      const prevIdx = Number(g.currentIdx) || 0;
      const before = g.stages.slice(0, prevIdx).filter(s => s && s.extendedBatchId === batchIdToDelete).length;
      const remG = g.stages.filter(s => !(s && s.extendedBatchId === batchIdToDelete));
      if (remG.length === 0) throw new Error('至少需要保留 1 幕，无法全部删除');
      deletedCount = Math.max(deletedCount, g.stages.length - remG.length);
      g.stages = remG;
      g.currentIdx = Math.max(0, Math.min(remG.length - 1, prevIdx - before));
      st.deduceModeGuides[targetMode] = { ...g };
    }
  } else {
    const idx = Number.isFinite(Number(targetIdxInput))
      ? Number(targetIdxInput)
      : (g ? Number(g.currentIdx) || 0 : 0);
    if (segList) {
      if (segList.length <= 1) throw new Error('至少需要保留 1 幕，无法删除最后一幕');
      if (idx >= 0 && idx < segList.length) {
        segList.splice(idx, 1);
        deletedCount = 1;
        setDeduceModeState(st, targetMode, slot);
      }
    }
    if (g) {
      if (g.stages.length <= 1) throw new Error('至少需要保留 1 幕，无法删除最后一幕');
      if (idx >= 0 && idx < g.stages.length) {
        g.stages.splice(idx, 1);
        deletedCount = 1;
        if (idx < g.currentIdx) g.currentIdx = Math.max(0, g.currentIdx - 1);
        else g.currentIdx = Math.max(0, Math.min(g.stages.length - 1, g.currentIdx));
        st.deduceModeGuides[targetMode] = { ...g };
      }
    }
  }

  if (deletedCount <= 0) throw new Error('未找到对应的续写幕');
  savePhoneState(st);
  if (gActive) {
    syncDeduceGuideInjection(gActive);
    syncGuideActionToTavernInput(gActive);
  }
  return { deletedCount, guide: gActive };
}

export function deleteDeduceRoute(routeIdxInput, modeArg = null) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const targetMode = normalizeDeduceMode(modeArg, st);
  const slot = getDeduceModeState(st, targetMode);
  const routes = Array.isArray(slot?.routesData?.推演路线) ? slot.routesData.推演路线 : null;
  const idx = Number(routeIdxInput);
  if (!routes || !Number.isInteger(idx) || idx < 0 || idx >= routes.length) {
    throw new Error('未找到对应的推演路线');
  }
  const removed = routes[idx];
  const removedName = removed?.路线名 || `路线 #${idx + 1}`;
  routes.splice(idx, 1);

  let clearedExpanded = false;
  let clearedGuide = false;
  const curActiveIdx = Number.isInteger(slot.activeRouteIdx) ? slot.activeRouteIdx : -1;
  if (curActiveIdx === idx) {
    slot.activeRouteIdx = -1;
    if (slot.expanded) {
      slot.expanded = null;
      clearedExpanded = true;
    }
    if (st.deduceModeGuides[targetMode]) {
      st.deduceModeGuides[targetMode] = null;
      clearedGuide = true;
    }
    if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === targetMode) {
      st.deduceGuide = null;
      clearedGuide = true;
      syncDeduceGuideInjection(null);
    }
  } else if (curActiveIdx > idx) {
    slot.activeRouteIdx = curActiveIdx - 1;
  }

  if (routes.length === 0) {
    slot.routesData = null;
    slot.rawText = '';
    slot.activeRouteIdx = -1;
    if (slot.expanded) { slot.expanded = null; clearedExpanded = true; }
    if (st.deduceModeGuides[targetMode]) { st.deduceModeGuides[targetMode] = null; clearedGuide = true; }
    if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === targetMode) {
      st.deduceGuide = null;
      clearedGuide = true;
      syncDeduceGuideInjection(null);
    }
  }

  setDeduceModeState(st, targetMode, slot);
  savePhoneState(st);
  return { removedName, remaining: routes.length, clearedExpanded, clearedGuide, mode: targetMode };
}

export function clearDeduceExpanded(modeArg = null) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const targetMode = normalizeDeduceMode(modeArg, st);
  const slot = getDeduceModeState(st, targetMode);
  const hadExpanded = !!slot?.expanded;
  slot.expanded = null;
  slot.activeRouteIdx = -1;
  let clearedGuide = false;
  if (st.deduceModeGuides[targetMode]) {
    st.deduceModeGuides[targetMode] = null;
    clearedGuide = true;
  }
  if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === targetMode) {
    st.deduceGuide = null;
    clearedGuide = true;
    syncDeduceGuideInjection(null);
  }
  setDeduceModeState(st, targetMode, slot);
  savePhoneState(st);
  return { hadExpanded, clearedGuide, mode: targetMode };
}

export function clearDeduceRoutes(modeArg = null) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const targetMode = normalizeDeduceMode(modeArg, st);
  const slot = getDeduceModeState(st, targetMode);
  const clearedCount = Array.isArray(slot?.routesData?.推演路线) ? slot.routesData.推演路线.length : 0;
  slot.routesData = null;
  slot.rawText = '';
  slot.activeRouteIdx = -1;
  slot.expanded = null;
  let clearedGuide = false;
  if (st.deduceModeGuides[targetMode]) {
    st.deduceModeGuides[targetMode] = null;
    clearedGuide = true;
  }
  if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === targetMode) {
    st.deduceGuide = null;
    clearedGuide = true;
    syncDeduceGuideInjection(null);
  }
  setDeduceModeState(st, targetMode, slot);
  savePhoneState(st);
  return { clearedCount, clearedGuide, mode: targetMode };
}

export function deleteIntelOfflineBriefing(intelKey) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const key = String(intelKey || getDeduceConfig(st).intelTargetKey || '').trim();
  const camp = key ? st.intelCampaigns?.[key] : null;
  if (!camp || !camp.offlineBriefing) throw new Error('当前密卷暂无离线生活简报');
  camp.offlineBriefing = null;
  camp.updatedAt = Date.now();
  savePhoneState(st);
  return { intelKey: key };
}

export function deleteIntelSandtable(intelKey) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const key = String(intelKey || getDeduceConfig(st).intelTargetKey || '').trim();
  const camp = key ? st.intelCampaigns?.[key] : null;
  if (!camp || !camp.sandtable) throw new Error('当前密卷暂无第1层战略沙盘');
  camp.sandtable = null;
  camp.phaseSessions = {};
  camp.sessionExpansions = {};
  camp.phaseExpansions = {};
  camp.phaseOverrides = {};
  camp.activePhaseIdx = 0;
  camp.activeSessionIdx = 0;
  camp.updatedAt = Date.now();
  const slot = getDeduceModeState(st, 'intel');
  let clearedExpanded = false;
  let clearedGuide = false;
  if (slot?.expanded && slot.expanded.intelKey === key) {
    slot.expanded = null;
    clearedExpanded = true;
    setDeduceModeState(st, 'intel', slot);
    if (st.deduceModeGuides.intel) { st.deduceModeGuides.intel = null; clearedGuide = true; }
    if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === 'intel') {
      st.deduceGuide = null;
      clearedGuide = true;
      syncDeduceGuideInjection(null);
    }
  }
  savePhoneState(st);
  return { intelKey: key, clearedExpanded, clearedGuide };
}

export function deleteIntelPhaseSessions(intelKey, phaseIdxInput = 0) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const key = String(intelKey || getDeduceConfig(st).intelTargetKey || '').trim();
  const pIdx = Number(phaseIdxInput) || 0;
  const camp = key ? st.intelCampaigns?.[key] : null;
  if (!camp || !camp.phaseSessions?.[pIdx]) throw new Error('该阶段暂无可删除的场次规划');
  delete camp.phaseSessions[pIdx];
  if (camp.sessionExpansions && typeof camp.sessionExpansions === 'object') {
    for (const sk of Object.keys(camp.sessionExpansions)) {
      if (sk.startsWith(`${pIdx}:`)) delete camp.sessionExpansions[sk];
    }
  }
  if (camp.sessionNotes && typeof camp.sessionNotes === 'object') {
    for (const sk of Object.keys(camp.sessionNotes)) {
      if (sk.startsWith(`${pIdx}:`)) delete camp.sessionNotes[sk];
    }
  }
  camp.updatedAt = Date.now();
  const slot = getDeduceModeState(st, 'intel');
  let clearedExpanded = false;
  if (slot?.expanded && slot.expanded.intelKey === key && Number(slot.expanded.phaseIdx) === pIdx) {
    slot.expanded = null;
    clearedExpanded = true;
    setDeduceModeState(st, 'intel', slot);
    if (st.deduceModeGuides.intel) st.deduceModeGuides.intel = null;
    if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === 'intel') {
      st.deduceGuide = null;
      syncDeduceGuideInjection(null);
    }
  }
  savePhoneState(st);
  return { intelKey: key, phaseIdx: pIdx, clearedExpanded };
}

export function deleteIntelSessionExpansion(intelKey, phaseIdxInput = 0, sessionIdxInput = 0) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const key = String(intelKey || getDeduceConfig(st).intelTargetKey || '').trim();
  const pIdx = Number(phaseIdxInput) || 0;
  const sIdx = Number(sessionIdxInput) || 0;
  const sk = `${pIdx}:${sIdx}`;
  const camp = key ? st.intelCampaigns?.[key] : null;
  if (!camp || !camp.sessionExpansions?.[sk]) throw new Error('该场次暂无已展开细纲');
  delete camp.sessionExpansions[sk];
  camp.updatedAt = Date.now();
  const slot = getDeduceModeState(st, 'intel');
  let clearedExpanded = false;
  if (slot?.expanded && slot.expanded.intelKey === key && Number(slot.expanded.phaseIdx) === pIdx && Number(slot.expanded.sessionIdx) === sIdx) {
    slot.expanded = null;
    clearedExpanded = true;
    setDeduceModeState(st, 'intel', slot);
    if (st.deduceModeGuides.intel) st.deduceModeGuides.intel = null;
    if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === 'intel') {
      st.deduceGuide = null;
      syncDeduceGuideInjection(null);
    }
  }
  savePhoneState(st);
  return { intelKey: key, phaseIdx: pIdx, sessionIdx: sIdx, clearedExpanded };
}

export function deleteIntelSessionItem(intelKey, phaseIdxInput = 0, sessionIdxInput = 0) {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const key = String(intelKey || getDeduceConfig(st).intelTargetKey || '').trim();
  const pIdx = Number(phaseIdxInput) || 0;
  const sIdx = Number(sessionIdxInput) || 0;
  const camp = key ? st.intelCampaigns?.[key] : null;
  const plan = camp?.phaseSessions?.[pIdx];
  if (!plan || !Array.isArray(plan.场次列表) || sIdx < 0 || sIdx >= plan.场次列表.length) {
    throw new Error('未找到对应的攻略场次');
  }
  const removed = plan.场次列表.splice(sIdx, 1)[0];
  const shiftMap = (obj) => {
    if (!obj || typeof obj !== 'object') return {};
    const next = {};
    for (const [k, v] of Object.entries(obj)) {
      const m = k.match(/^(\d+):(\d+)$/);
      if (!m || Number(m[1]) !== pIdx) { next[k] = v; continue; }
      const oldS = Number(m[2]);
      if (oldS === sIdx) continue;
      const newS = oldS > sIdx ? oldS - 1 : oldS;
      if (v && typeof v === 'object' && 'sessionIdx' in v) v.sessionIdx = newS;
      next[`${pIdx}:${newS}`] = v;
    }
    return next;
  };
  camp.sessionExpansions = shiftMap(camp.sessionExpansions);
  camp.sessionNotes = shiftMap(camp.sessionNotes);
  if (plan.场次列表.length === 0) delete camp.phaseSessions[pIdx];
  camp.updatedAt = Date.now();
  const slot = getDeduceModeState(st, 'intel');
  if (slot?.expanded && slot.expanded.intelKey === key && Number(slot.expanded.phaseIdx) === pIdx) {
    const expS = Number(slot.expanded.sessionIdx);
    if (expS === sIdx) {
      slot.expanded = null;
      setDeduceModeState(st, 'intel', slot);
      if (st.deduceModeGuides.intel) st.deduceModeGuides.intel = null;
      if (st.deduceGuide && normalizeDeduceMode(st.deduceGuide.mode, st) === 'intel') {
        st.deduceGuide = null;
        syncDeduceGuideInjection(null);
      }
    } else if (expS > sIdx) {
      slot.expanded.sessionIdx = expS - 1;
      setDeduceModeState(st, 'intel', slot);
    }
  }
  savePhoneState(st);
  return { intelKey: key, removedTitle: removed?.场次标题 || `场次 ${sIdx + 1}`, remaining: plan.场次列表.length };
}

export function setDeduceGuideIntensity(intensity) {
  if (!GUIDE_INTENSITIES[intensity]) return null;
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const g = st.deduceGuide;
  if (!g || !g.active) return null;
  const gMode = normalizeDeduceMode(g.mode, st);
  g.mode = gMode;
  g.intensity = intensity;
  st.deduceModeGuides[gMode] = { ...g };
  savePhoneState(st);
  syncDeduceGuideInjection(g);
  return g;
}

export function stopDeduceGuide() {
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  if (st.deduceGuide) {
    syncGuideActionToTavernInput(st.deduceGuide, { removeOnly: true });
    const gMode = normalizeDeduceMode(st.deduceGuide.mode, st);
    st.deduceModeGuides[gMode] = null;
  }
  st.deduceGuide = null;
  savePhoneState(st);
  syncDeduceGuideInjection(null);
}

export function renderGuideHudHtml(guide) {
  if (!guide || !guide.active || !Array.isArray(guide.stages) || !guide.stages.length) return '';
  const st = loadPhoneState();
  ensureDeduceModeBuckets(st);
  const gMode = normalizeDeduceMode(guide.mode, st);
  const gModeMeta = DEDUCE_MODE_META[gMode] || DEDUCE_MODE_META.bounty;
  const otherSwitchable = DEDUCE_MODES_ALL
    .filter(m => m !== gMode)
    .map(m => {
      const sum = getDeduceModeSummary(st, m);
      return (sum.stageCount > 0 || sum.guideProgress) ? { id: m, meta: DEDUCE_MODE_META[m], sum } : null;
    })
    .filter(Boolean);
  const total = guide.stages.length;
  const selIdxs = getNormalizedGuideSelectedIdxs(guide);
  const selSet = new Set(selIdxs);
  const idx = selIdxs[0] ?? 0;
  const lastSelIdx = selIdxs[selIdxs.length - 1] ?? idx;
  const cur = guide.stages[idx] || {};
  const isLast = lastSelIdx >= total - 1;
  const isExt = !!cur.isExtended;
  const batchId = cur.extendedBatchId || '';
  const batchCount = batchId ? guide.stages.filter(x => x && x.extendedBatchId === batchId).length : 0;
  const intKey = GUIDE_INTENSITIES[guide.intensity] ? guide.intensity : 'normal';
  const intObj = GUIDE_INTENSITIES[intKey];
  const injectedPreview = buildGuideStagePromptText(guide) || String(cur.anchorPrompt || cur.actionPrompt || '');
  const dCfg = getDeduceConfig(st);
  const guideExtendDir = String(dCfg.extendDirByMode?.[gMode] || '');
  const selLabel = selIdxs.length > 1 ? `第 ${selIdxs.map(i => i + 1).join('+')} / ${total} 幕` : `第 ${idx + 1}/${total} 幕`;

  if (guide.minimized) {
    return `
      <div class="dp-guide-pill" data-act="deduce-guide-toggle-min" title="点击展开剧情引导小窗">
        <span class="dp-guide-pill-dot ${guide.paused ? 'paused' : ''}"></span>
        <span>${esc(gModeMeta.label.split(' ')[0])} ${selIdxs.map(i => i + 1).join('+')}/${total}</span>
        <span style="opacity:.82;font-size:10.5px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(cur.stageName || '')}</span>
      </div>
    `;
  }

  return `
    <div class="dp-guide-card">
      <div class="dp-guide-head" id="dp-guide-drag-handle" title="按住此处拖动悬浮引导窗">
        <div style="min-width:0;flex:1">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
            ${ico('compass')}
            <span class="dp-guide-pill-badge">${esc(gModeMeta.label)} · ${guide.paused ? '已暂停' : '引导中'}</span>
            <span class="dp-badge violet" style="font-size:10px">${selLabel}</span>
            ${isExt ? `<span class="dp-badge gold" style="font-size:10px">${ico('spark')}续写</span>` : ''}
            <span style="font-weight:700;font-size:11.5px;color:#f8fafc;min-width:0;overflow-wrap:anywhere">${esc(cur.stageName || `第 ${idx + 1} 幕`)}</span>
          </div>
          <div class="dp-sub" style="margin-top:2px;font-size:10.5px;color:#fde68a;line-height:1.35">
            ${ico('pin')} ${esc(guide.missionTitle || guide.title || '长线任务')}${cur.goal ? ` · ${ico('bounty')} ${esc(cur.goal)}` : ''}
          </div>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0">
          <button class="dp-btn sm" style="padding:2px 6px;font-size:10px" data-act="guide-open-phone" title="打开暗网手机系统推演">${ico('phone')}</button>
          <button class="dp-btn sm" style="padding:2px 6px;font-size:10px" data-act="deduce-guide-toggle-min" title="收起成小胶囊">${ico('chevDown')}</button>
        </div>
      </div>

      <div class="dp-guide-body">
        ${gMode === 'intel' ? (() => {
          try {
            const sdH = readMvuVars().stat_data;
            const ikH = getDeduceModeState(st, 'intel')?.expanded?.intelKey || dCfg.intelTargetKey || '';
            const campH = ikH ? getIntelCampaignState(ikH, st) : null;
            const dH = (ikH && sdH.暗网情报库) ? sdH.暗网情报库[ikH] : null;
            const progH = dH ? getIntelThreePersonProgress(ikH, dH, sdH, st) : null;
            const gapH = campH ? getIntelGapStats(campH, progH, sdH) : null;
            if (gapH && gapH.elapsedDays > 0) {
              return `<div style="margin-bottom:5px;padding:4px 7px;border-radius:7px;background:rgba(251,191,36,0.14);border:1px solid rgba(251,191,36,0.45);display:flex;align-items:center;justify-content:space-between;gap:5px;font-size:10.5px;color:#fde68a"><span>${ico('clock')} 离场已过 ${gapH.elapsedDays} 天（已自动注入跨天衔接）</span><button type="button" class="dp-guide-mini" style="background:rgba(251,191,36,0.24);color:#fff" data-act="intel-reanchor-gap" data-key="${esc(ikH)}">重锚到今天</button></div>`;
            }
          } catch {}
          return '';
        })() : ''}
        ${otherSwitchable.length ? `
          <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:5px">
            <span style="font-size:10px;color:#a5b4fc">${ico('swap')} 切轨不丢进度：</span>
            ${otherSwitchable.map(o => `
              <button type="button" class="dp-guide-mini" style="font-size:10px;padding:2px 6px;border-color:rgba(167,139,250,0.45);color:#ddd6fe" data-act="deduce-guide-switch-mode" data-val="${o.id}" title="挂起当前轨并切换到该模式独立引导">${esc(o.meta.label)} ${esc(o.sum.guideProgress || `${o.sum.stageCount}幕`)}</button>
            `).join('')}
          </div>
        ` : ''}
        <div class="dp-guide-int-row">
          ${Object.entries(GUIDE_INTENSITIES).map(([k, item]) => `
            <button type="button" class="dp-guide-int-btn ${intKey === k ? 'active' : ''}" data-act="deduce-guide-intensity" data-val="${k}">${esc(item.label)}</button>
          `).join('')}
        </div>
        ${total > 1 ? `
          <div class="dp-guide-multi-box">
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:4px">
              <span style="font-size:10px;color:#fbcfe8;font-weight:700">一次注入幕数：</span>
              ${[1, 2, 3].filter(n => n <= total).map(n => `<button type="button" class="dp-guide-mini ${selIdxs.length === n ? 'done' : ''}" style="padding:2px 6px;font-size:10px" data-act="deduce-guide-set-span" data-val="${n}">${n === 1 ? '单幕' : `连注${n}幕`}</button>`).join('')}
            </div>
            <div class="dp-guide-stage-pills">
              ${guide.stages.map((s, si) => `<button type="button" class="dp-guide-stage-pill ${selSet.has(si) ? 'active' : ''}" data-act="deduce-guide-toggle-idx" data-idx="${si}" title="点击切换是否将第 ${si + 1} 幕加入本次同时注入：${esc(s.stageName || '')}">${si + 1}幕</button>`).join('')}
            </div>
          </div>
        ` : ''}
        <div class="dp-guide-caption">${esc(intObj.caption)}${guide.paused ? '（当前已暂停注入）' : ' · 已启用实时衣着防冲突同步'} · ${guide.autoFillInput === false ? '手动填指令' : `已同步${selIdxs.length}幕行动指令到输入框`}</div>

        <textarea id="dp-guide-cur-anchor-copy" style="position:fixed;left:-9999px;top:-9999px;opacity:0">${esc(buildGuideActionCommandText(guide))}</textarea>
        <textarea id="dp-guide-cur-mission-copy" style="position:fixed;left:-9999px;top:-9999px;opacity:0">${esc(guide.missionDetailText || '')}</textarea>

        <div>
          <textarea class="dp-textarea dp-guide-extend-input" id="dp-guide-extend-dir" data-mode="${gMode}" rows="2" placeholder="续两幕补充方向（可选，如：门外突然查岗 / 加重丝袜足交 / 逼出哭腔求饶…）">${esc(guideExtendDir)}</textarea>
        </div>

        <div class="dp-guide-actions">
          <button type="button" class="dp-guide-mini" data-act="deduce-guide-toggle-preview">${guide.expandedPreview ? `${ico('chevDown')}收起注入内容` : `${ico('chevRight')}查看注入内容`}</button>
          <button type="button" class="dp-guide-mini ${guide.autoFillInput === false ? '' : 'done'}" data-act="deduce-guide-toggle-autofill" title="开启后每次切幕/改连注幕数时自动把选中几幕的「行动指令版」同步填进酒馆输入框">${guide.autoFillInput === false ? '自动填框:关' : '自动填框:开'}</button>
          <button type="button" class="dp-guide-mini" data-act="deduce-guide-fill-input" title="立即把当前选中 ${selIdxs.length} 幕的行动指令版填进酒馆输入框">${ico('zap')}填行动指令(${selIdxs.length}幕)</button>
          <button type="button" class="dp-guide-mini extend" data-act="deduce-guide-extend-two" title="保持原时间原场景并读取世界书规则/上下文/任务全部内容，原地加写两幕">${ico('plus')}续两幕</button>
          ${total > 1 ? `<button type="button" class="dp-guide-mini drop" data-act="deduce-guide-delete-stage" data-idx="${idx}" title="删除当前这一幕并同步本模式细纲">${ico('trash')}删本幕</button>` : ''}
          ${total > batchCount && batchCount >= 2 ? `<button type="button" class="dp-guide-mini drop" data-act="deduce-guide-delete-batch" data-batch="${esc(batchId)}" title="一键删除本次追加的这 ${batchCount} 幕续写">${ico('trash')}删此${batchCount}幕</button>` : ''}
          <button type="button" class="dp-guide-mini" data-act="deduce-guide-prev" ${idx <= 0 ? 'disabled' : ''}>${ico('back')}上幕</button>
          <button type="button" class="dp-guide-mini" data-act="deduce-guide-toggle-pause">${guide.paused ? `${ico('play')}恢复` : `${ico('pause')}暂停`}</button>
          <span style="flex:1 1 auto"></span>
          <button type="button" class="dp-guide-mini done" data-act="deduce-guide-complete-act" title="${isLast ? '完成全部引导' : '当前幕完成并进入下一幕'}">${isLast ? '完成' : `完成(${idx + 1}/${total})`}</button>
          <button type="button" class="dp-guide-mini drop" data-act="deduce-guide-stop" title="放弃并停止引导">放弃</button>
        </div>

        ${guide.expandedPreview ? `
          <div class="dp-guide-preview">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap">
              <span style="color:#5eead4;font-weight:700;font-size:10.5px">【当前注入 · ${selLabel}（${esc(intObj.label)}）】</span>
              <div style="display:flex;gap:4px">
                <button type="button" class="dp-guide-mini" data-act="copy-text" data-from-id="dp-guide-cur-anchor-copy">复制</button>
                <button type="button" class="dp-guide-mini" data-act="fill-st-input" data-from-id="dp-guide-cur-anchor-copy">${ico('zap')}填框</button>
              </div>
            </div>
            <div style="white-space:pre-wrap;font-size:10.8px;line-height:1.5;color:#e0f2fe">${esc(injectedPreview)}</div>
            <div style="color:#fbcfe8;font-weight:700;font-size:10.5px;margin:7px 0 3px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.1)">【恒定注入 · 任务全详情与相关人物】</div>
            <div style="white-space:pre-wrap;font-size:10.5px;line-height:1.48;color:#fde68a">${esc(guide.missionDetailText || '')}</div>
          </div>` : ''}
      </div>
    </div>
  `;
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
