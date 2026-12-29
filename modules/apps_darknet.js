// Apps 1-4: Bounty Board, Character Intel Vault (+ Write-to-Worldbook), Black Market Shop (+ Custom Item Forge), Encrypted Auction

import { ico, esc } from './icons.js';
import { loadConfig, loadPhoneState, savePhoneState } from './storage.js';
import { readMvuVars, writeMvuVars, getRates, getTierSlots } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { generateViaChatu8 } from './chatu8.js';
import { refreshParsedWorldbook, getSelectedContextForAPI, pick, rollFullSkeleton, applyWorldbookOps } from './worldbook.js';

const PENALTY_MAP = { C: { p: 5, r: 3 }, B: { p: 10, r: 5 }, A: { p: 15, r: 8 }, S: { p: 25, r: 12 } };
const TIER_RANK_POOL = {
  C: ['未入阶·见习', '一阶魔导士'],
  B: ['一阶上位魔导士', '二阶魔导士'],
  A: ['三阶魔导士'],
  S: ['四阶魔导士', '五阶圣域魔导士']
};

export const SHOP_CATALOG = [
  { id: 'stamina', cat: '补给与公关', name: '强效体力回复剂', cost: 4, req: 0, useEffect: 'stamina', desc: '瞬间回复主角体力 +60，连夜多女连战必备。' },
  { id: 'will', cat: '补给与公关', name: '清心定神安瓿', cost: 5, req: 0, useEffect: 'will', desc: '回复主角意志 +50，防止濒危状态被反客为主。' },
  { id: 'pr', cat: '补给与公关', name: '监控洗白灭火包', cost: 8, req: 0, useEffect: 'crisis', desc: '暗网公关团队清空监控与热搜，暴露危机 -30。' },
  { id: 'mist', cat: '情欲催化', name: '深樱催情微雾香薰', cost: 6, req: 0, desc: '无色微甜香雾，令目标性欲 +40、堕落 +6。' },
  { id: 'phero', cat: '情欲催化', name: '纯阳信息素精粹', cost: 10, req: 21, desc: '可穿透坚固意志防线，目标性欲 +55、堕落 +10。' },
  { id: 'patch', cat: '情欲催化', name: '私密微电挑逗贴', cost: 14, req: 21, desc: '贴于小腹/尾椎，持续刺激令性欲 +65、堕落 +12。' },
  { id: 'preg', cat: '情欲催化', name: '孕种助着床精粹', cost: 18, req: 51, desc: '配合指定受孕单使用，令高阶目标受孕率飙升。' },
  { id: 'pass_train', cat: '通行证与黑料', name: '列车/闸机巡检牌', cost: 6, req: 0, desc: '合法切入满员电车与魔导闸机半身安检玩法。' },
  { id: 'pass_gym', cat: '通行证与黑料', name: '商超/健身技师证', cost: 8, req: 0, desc: '合法切入校外商超、写字楼与魔导健身排酸室。' },
  { id: 'pass_show', cat: '通行证与黑料', name: '秀场/温泉驻场证', cost: 12, req: 21, desc: '切入银座高定T台后台更衣室与翡翠温泉VIP汤屋。' },
  { id: 'blk_ntr', cat: '通行证与黑料', name: '配偶/财务把柄包', cost: 15, req: 21, desc: '专撬已婚熟妇家庭与经济防线的 NTR 致命黑料。' },
  { id: 'blk_work', cat: '通行证与黑料', name: '职场/派系黑料档', cost: 15, req: 21, desc: '配合职权抵押与隐奸玩法强压坚固意志防线。' },
  { id: 'blk_debt', cat: '通行证与黑料', name: '学贷/房贷债权买断', cost: 20, req: 51, desc: '化身债权人直接掌控目标肉偿与私密日程。' },
  { id: 'set_qipao', cat: '高定全套礼盒', name: '黑金镂空旗袍全套礼盒', cost: 12, req: 0, isOutfit: true, outfitLine: '[藏品] 黑金镂空修身旗袍 + 真丝披帛 + 油亮纯黑丝袜 + 黑金刺绣长手套 + 10cm细高跟 + 开裆蕾丝内裤', desc: '整套高定直入目标[藏品]衣柜。' },
  { id: 'set_miko', cat: '高定全套礼盒', name: '绯樱巫女和礼全套礼盒', cost: 12, req: 0, isOutfit: true, outfitLine: '[藏品] 半透绯樱巫女和礼 + 织锦羽织 + 油亮纯白丝袜 + 蕾丝贴臂长手套 + 坡跟木屐 + 绑带内裤', desc: '整套高定直入目标[藏品]衣柜。' },
  { id: 'set_gala', cat: '高定全套礼盒', name: '银座T台晚礼全套礼盒', cost: 16, req: 21, isOutfit: true, outfitLine: '[藏品] 银座深V珠片露背晚礼服 + 5D黑亮连体袜 + 及肘缎面长手套 + 12cm红底细高跟 + 一键开裆裤', desc: '整套高定直入目标[藏品]衣柜。' },
  { id: 'set_succubus', cat: '高定全套礼盒', name: '暗夜魅魔漆皮全套礼盒', cost: 18, req: 21, isOutfit: true, outfitLine: '[藏品] 暗夜魅魔露乳漆皮束腰礼服 + 渔网油亮连裤袜 + 漆皮武装长手套 + 过膝细跟靴', desc: '整套高定直入目标[藏品]衣柜。' },
  { id: 'set_ol', cat: '高定全套礼盒', name: '熟妇开裆OL全套礼盒', cost: 16, req: 21, isOutfit: true, outfitLine: '[藏品] 半透真丝白衬衫 + 一键开裆包臀OL裙 + 15D油亮肉黑丝 + 缎面长手套 + 10cm尖头高跟', desc: '整套高定直入目标[藏品]衣柜。' },
  { id: 'cam', cat: '安全屋与CAD玩具', name: '隐形高清留证微镜', cost: 8, req: 0, desc: '零察觉拍床照/录像，所有留证类悬赏报酬 +20%。' },
  { id: 'safehouse', cat: '安全屋与CAD玩具', name: '副都心隔音暗房月卡', cost: 12, req: 0, desc: '校外无限次免登记调校与拍片私密安全屋。' },
  { id: 'toy_egg', cat: '安全屋与CAD玩具', name: 'CAD暗频遥控跳蛋', cost: 5, req: 0, desc: '直连手机密聊 App 12 档变频遥控，随时引爆高潮。' },
  { id: 'toy_nip', cat: '安全屋与CAD玩具', name: 'CAD施法分流乳夹贴', cost: 7, req: 0, desc: '目标越催动魔力电击挑逗越猛烈，支持手机遥控。' },
  { id: 'toy_ear', cat: '安全屋与CAD玩具', name: '洗脑骨传导耳钉', cost: 11, req: 21, desc: '颅内循环播报淫靡调教口令，彻底瓦解高傲防线。' },
  { id: 'toy_jam', cat: '安全屋与CAD玩具', name: '高阶结界干扰仪', cost: 20, req: 51, desc: '强破三阶~五阶魔导结界与护身术式。' }
];

export function renderWillBadge(rawWill, corr = 0) {
  const s = String(rawWill || '普通');
  if (/脆|弱/.test(s)) return `<span class="dp-badge sakura">${ico('willFragile')}脆弱 · ×1.5</span>`;
  if (/坚|强|磐/.test(s)) {
    return Number(corr) >= 60
      ? `<span class="dp-badge rose">${ico('willBroken')}坚固 · 崩坏反差</span>`
      : `<span class="dp-badge violet">${ico('willSolid')}坚固 · 高身材</span>`;
  }
  return `<span class="dp-badge">${ico('willNormal')}普通</span>`;
}

/* ==================== APP 1: 暗网悬赏 ==================== */
export function renderBountyApp(ctxUi) {
  const sd = readMvuVars().stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  const rates = getRates(rep);
  const slots = getTierSlots(sd);
  const tasks = Object.entries(sd.暗网委托 || {});
  const availTiers = rep >= 81 ? ['C', 'B', 'A', 'S'] : rep >= 51 ? ['C', 'B', 'A'] : rep >= 21 ? ['C', 'B'] : ['C'];
  const pickTier = ctxUi.bountyTier || availTiers[availTiers.length - 1];
  const allTargets = [...new Set([...Object.keys(sd.魔导士 || {}), ...Object.keys(sd.暗网情报库 || {})])];

  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('bounty')}四档固定槽位（全4槽 · 向下兼容）</span>
        <span class="dp-badge gold">${rates.tokenName} · 声望 ${rep}</span>
      </div>
      <div class="dp-row" style="margin-bottom:9px">
        ${['C', 'B', 'A', 'S'].map(t => {
          const ok = availTiers.includes(t);
          const act = pickTier === t;
          return `<button class="dp-btn sm ${act ? 'active' : ''}" data-act="bounty-pick-tier" data-tier="${t}" ${ok ? '' : 'disabled'}>${ok ? '' : ico('lock')}${t}级 (${slots[t]}/4)</button>`;
        }).join('')}
      </div>
      <div class="dp-row">
        <button class="dp-btn primary" data-act="bounty-api-gen" data-tier="${pickTier}" ${ctxUi.busy ? 'disabled' : ''}>${ico('spark')}API 精细刷一单 (${pickTier}级)</button>
        <button class="dp-btn sm ${ctxUi.forceForeign ? 'active' : ''}" data-act="toggle-foreign" title="开启后100%限定跨国/混血人种，体型严格 H/3 丰艳型起跳">${ico('crown')}${ctxUi.forceForeign ? '外籍H3+专场:开' : '外籍H3+专场'}</button>
        <button class="dp-btn" data-act="bounty-open-custom" ${ctxUi.busy ? 'disabled' : ''}>${ico('plus')}5点定制</button>
      </div>
      <div style="font-size:10.5px;color:var(--dp-text-2);margin-top:6px">常规含约 35% 世界书内置角色与 25% 跨国/混血(H/3~L/7)；开启「外籍H3+专场」则 100% 出跨国/混血大洋马（仅锁肤色范围，52款东西方发型与发瞳独立随机）。</div>
    </div>

    ${ctxUi.showCustomBounty ? `
    <div class="dp-card" style="border-color:var(--dp-border-hi)">
      <div class="dp-card-head"><span class="dp-card-title">${ico('crown')}花 5 暗网点 · 点名定制专属委托</span><button class="dp-btn sm" data-act="bounty-close-custom">收起</button></div>
      <div class="dp-row" style="margin-bottom:7px">
        <input class="dp-input" id="dp-cb-target" list="dp-cb-list" placeholder="输入或选择目标女性姓名（内置/情报库/已建档均可）" value="${esc(ctxUi.customBountyTarget || '')}" />
        <datalist id="dp-cb-list">${allTargets.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
      </div>
      <textarea class="dp-textarea" id="dp-cb-note" placeholder="可选：指定想玩的恶俗玩法偏好（如遮脸床照、办公室签批、电车暗频、熟妇NTR、指定受孕等）"></textarea>
      <div class="dp-row" style="margin-top:8px;justify-content:flex-end">
        <button class="dp-btn primary" data-act="bounty-custom-submit" ${ctxUi.busy ? 'disabled' : ''}>${ico('spark')}扣除 5 点并生成定制单</button>
      </div>
    </div>` : ''}

    ${tasks.length ? tasks.map(([title, t]) => {
      const lv = String(t.等级 || 'C').match(/[CBAS]/)?.[0] || 'C';
      const st = String(t.状态 || '可接取');
      const isAct = st === '进行中';
      const isDone = st === '已完成';
      const pen = PENALTY_MAP[lv] || PENALTY_MAP.C;
      const rels = Array.isArray(t.相关人员) ? t.相关人员 : (t.目标 ? [t.目标] : []);
      const badgeCls = lv === 'S' ? 'rose' : lv === 'A' ? 'gold' : lv === 'B' ? 'violet' : 'cyan';
      return `
      <div class="dp-card" style="${isAct ? 'border-color:rgba(244,114,182,0.5)' : ''}">
        <div class="dp-card-head">
          <div class="dp-row">
            <span class="dp-badge ${badgeCls}">${ico('bounty')}${lv}级</span>
            ${t.魔导阶级 ? `<span class="dp-badge">${esc(t.魔导阶级)}</span>` : ''}
            ${t.完成难度 ? `<span class="dp-badge gold">${esc(t.完成难度)}</span>` : ''}
            ${String(t.来源 || '').includes('内置') ? `<span class="dp-badge violet">${ico('crown')}内置角色单</span>` : ''}
            <span class="dp-badge ${isAct ? 'sakura' : isDone ? 'emerald' : ''}">${esc(st)}</span>
          </div>
          <span class="dp-badge gold">${esc(t.报酬 || '')}</span>
        </div>
        <div style="font-size:13px;font-weight:700;margin-bottom:5px">${esc(title)}</div>
        <div style="font-size:11.5px;color:var(--dp-text-1);line-height:1.55">${esc(t.要求 || '')}</div>
        ${t.目标档案 && t.目标档案.偶遇地点 ? `<div style="font-size:11px;color:var(--dp-cyan);margin-top:5px">偶遇切入点：${esc(t.目标档案.偶遇地点)}</div>` : ''}
        <div class="dp-row" style="margin-top:7px">
          <span style="font-size:10.5px;color:var(--dp-text-2)">相关人员：</span>
          ${rels.map(r => {
            const nm = String(r).split(/[（(·:\s]/)[0].trim();
            return `<button class="dp-pill" data-act="open-person" data-name="${esc(nm)}" data-task="${esc(title)}">${ico('user')}${esc(r)}</button>`;
          }).join('')}
        </div>
        <div class="dp-row" style="margin-top:9px;padding-top:8px;border-top:1px dashed rgba(255,255,255,0.08)">
          ${st === '可接取' ? `<button class="dp-btn primary sm" data-act="bounty-accept" data-title="${esc(title)}">${ico('check')}0回合秒接单</button>` : ''}
          ${isAct ? `<button class="dp-btn gold sm" data-act="bounty-complete" data-title="${esc(title)}">${ico('crown')}交单领奖</button>` : ''}
          <button class="dp-btn sm" data-act="bounty-gen-img" data-title="${esc(title)}">${ico('image')}智绘姬生图</button>
          <button class="dp-btn danger sm" data-act="bounty-delete" data-title="${esc(title)}">${ico('trash')}${isAct ? `弃单(-${pen.p}点/-${pen.r}声望)` : '免费删单'}</button>
        </div>
      </div>`;
    }).join('') : `<div class="dp-empty">当前公告栏为空。<br>点击上方「API 精细刷一单」，立刻通过独立 API 补齐槽位并自动同步到 MVU 状态栏。</div>`}
  `;
}

export async function generateBountyByAPI(tier, ctxUi, customSpec = null) {
  const sd = readMvuVars().stat_data;
  const slots = getTierSlots(sd);
  if (!customSpec && slots[tier] >= 4) throw new Error(`${tier}级槽位已满 (4/4)，请先删除或完成一单`);

  const parsed = await refreshParsedWorldbook(false);
  const wbCtx = await getSelectedContextForAPI();
  const cfg = loadConfig();

  let skeletonText = '';
  let targetProfile = {};
  let sourceTag = 'EJS抽取';
  let targetName = '';
  let chosenRank = pick(TIER_RANK_POOL[tier] || TIER_RANK_POOL.C);

  if (customSpec && customSpec.targetName) {
    targetName = customSpec.targetName;
    const existIntel = sd.暗网情报库 && sd.暗网情报库[targetName];
    const existChar = sd.魔导士 && sd.魔导士[targetName];
    if (existIntel) {
      chosenRank = existIntel.魔导阶级 || chosenRank;
      targetProfile = { ...existIntel };
      sourceTag = '情报库定制';
      skeletonText = `指定定制目标：${targetName}\n完整情报：${JSON.stringify(existIntel)}\n玩家玩法偏好：${customSpec.note || '无'}`;
    } else if (existChar) {
      chosenRank = existChar.境界 || chosenRank;
      sourceTag = '已建档定制';
      skeletonText = `指定定制目标：${targetName}（身份:${existChar.身份 || ''} / 境界:${chosenRank} / 意志:${existChar.意志等级 || '普通'} / 堕落:${existChar.堕落值 || 0}）\n玩家玩法偏好：${customSpec.note || '无'}`;
    } else {
      const sk = rollFullSkeleton(parsed.pools);
      targetProfile = { 魔导阶级: chosenRank, 身材体型: sk.body, 意志等级: sk.will, 性格: sk.personality, 五官肌发: sk.faceHair, 日常穿搭: sk.outfit, 五维预备名器: sk.meiki5d };
      sourceTag = '内置/定制';
      skeletonText = `指定定制目标：${targetName}（认证阶级:${chosenRank}）\n玩家玩法偏好：${customSpec.note || '无'}`;
    }
  } else {
    // 35% chance built-in Worldbook character (skipped when 外籍H3+专场 is ON)
    const bPool = (parsed.builtin && parsed.builtin[tier]) || [];
    const useBuiltin = !ctxUi.forceForeign && bPool.length > 0 && Math.random() < 0.35;
    if (useBuiltin) {
      const pickedChar = pick(bPool);
      sourceTag = '内置角色';
      targetName = pickedChar.name;
      chosenRank = pickedChar.rank || chosenRank;
      skeletonText = `【世界书内置在籍角色命中】\n目标姓名：${pickedChar.name}\n魔导认证阶级：${chosenRank}\n官方身份：${pickedChar.identity}\n目标档位：${tier}级`;
    } else {
      const sk = rollFullSkeleton(parsed.pools, { forceForeign: !!ctxUi.forceForeign });
      const age = tier === 'C' ? (18 + Math.floor(Math.random() * 14)) : (20 + Math.floor(Math.random() * 35));
      targetName = sk.name;
      sourceTag = sk.isForeign ? '跨国EJS抽取' : 'EJS抽取';
      targetProfile = {
        年龄: `${age}岁`, 人种血统: sk.isForeign ? `${sk.raceLabel}（${sk.residency}·腔调:${sk.lang}）` : '本土和风系',
        魔导阶级: chosenRank, 职业类别: age <= 20 ? '兼职' : (Math.random() < 0.35 ? '副职' : '正式全职'),
        身材体型: sk.body, 意志等级: sk.will, 性格: sk.personality,
        五官肌发: sk.faceHair, 日常穿搭: sk.outfit, 五维预备名器: sk.meiki5d,
        生图提示词: sk.imgPromptHint
      };
      skeletonText = `【全抽签库实抽骨架（严禁篡改以下属性；若为外籍高潮破防仅允许1~3词常见外语感叹+中文直译）】\n目标姓名：${targetName}（${age}岁）｜ 血统：${targetProfile.人种血统} ｜ 档位：${tier}级 ｜ 魔导认证阶级：${chosenRank}\n体型：${sk.body} ｜ 意志：${sk.will}\n性格：${sk.personality}\n五官肌发：${sk.faceHair}\n日常穿搭：${sk.outfit}\n五维预备名器：${sk.meiki5d}`;
    }
  }

  const sysMsg = cfg.prompts.bounty + (wbCtx.text ? `\n\n【勾选的世界书参考背景】\n${wbCtx.text.slice(0, 12000)}` : '');
  const raw = await callDarknetLLM([
    { role: 'system', content: sysMsg },
    { role: 'user', content: `请为暗网生成一份完整的【${tier}级】悬赏委托 JSON。\n\n${skeletonText}` }
  ]);
  const obj = extractJsonBlock(raw);
  if (!obj || !obj.标题) throw new Error('API 返回未能解析为有效委托 JSON，请重试');

  const finalTitle = String(obj.标题).trim();
  const pen = PENALTY_MAP[tier] || PENALTY_MAP.C;
  await writeMvuVars((data) => {
    if (customSpec && customSpec.cost) {
      data.主角.暗网点数 = Math.max(0, (Number(data.主角.暗网点数) || 0) - customSpec.cost);
    }
    const prof = sourceTag === '内置角色' ? { 偶遇地点: obj.偶遇地点 || '', 常去原因: obj.常去原因 || '' } : {
      ...targetProfile,
      偶遇地点: obj.偶遇地点 || targetProfile.偶遇地点 || '',
      常去原因: obj.常去原因 || targetProfile.常去原因 || ''
    };
    data.暗网委托[finalTitle] = {
      等级: tier,
      魔导阶级: obj.魔导阶级 || chosenRank,
      完成难度: obj.完成难度 || '★★★',
      来源: sourceTag,
      目标: obj.目标 || targetName,
      相关人员: Array.isArray(obj.相关人员) && obj.相关人员.length ? obj.相关人员 : [`${obj.目标 || targetName}（核心目标）`],
      目标档案: prof,
      委托人: obj.委托人 || '匿名高阶金主',
      类型: obj.类型 || `${tier}级专项委托`,
      要求: obj.要求 || '',
      报酬: obj.报酬 || '20暗网点 + 8声望',
      期限: obj.期限 || '7天',
      状态: customSpec ? '进行中' : '可接取',
      风险: obj.风险 || '中',
      违约惩罚: obj.违约惩罚 || `扣${pen.p}暗网点/-${pen.r}声望`
    };
  });
  return finalTitle;
}

/* ==================== APP 2: 情报档案（自选阶级 + 转正写入世界书） ==================== */
export function renderIntelApp(ctxUi) {
  const sd = readMvuVars().stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  const { maxRankLv, tokenName } = getRates(rep);
  const rankSpecs = [
    { lv: 0, name: '未入阶·见习', tip: '青铜0+可选' },
    { lv: 1, name: '一阶魔导士', tip: '青铜0+可选' },
    { lv: 2, name: '二阶魔导士', tip: '白银21+解锁' },
    { lv: 3, name: '三阶魔导士', tip: '黑金51+解锁' },
    { lv: 4, name: '四阶魔导士', tip: '绯红81+解锁' },
    { lv: 5, name: '五阶圣域魔导士', tip: '绯红81+解锁' }
  ];
  if (ctxUi.intelRankLv == null || ctxUi.intelRankLv > maxRankLv) ctxUi.intelRankLv = Math.min(1, maxRankLv);
  const chosenRank = rankSpecs[ctxUi.intelRankLv].name;
  const intels = Object.entries(sd.暗网情报库 || {});

  return `
    <div class="dp-card" style="border-color:var(--dp-border-hi)">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('intel')}自选目标魔导阶级（受 ${tokenName} 上限保护）</span>
        <span class="dp-badge sakura">已选：${esc(chosenRank)}</span>
      </div>
      <div class="dp-row" style="margin-bottom:9px">
        ${rankSpecs.map(r => {
          const locked = r.lv > maxRankLv;
          const act = !locked && ctxUi.intelRankLv === r.lv;
          return `<button class="dp-btn sm ${act ? 'active' : ''}" data-act="intel-pick-rank" data-lv="${r.lv}" ${locked ? 'disabled' : ''} title="${r.tip}">${locked ? ico('lock') : ico('spark')}${r.name.replace('魔导士', '')}</button>`;
        }).join('')}
      </div>
      <div class="dp-row" style="margin-bottom:6px">
        <button class="dp-btn primary sm" data-act="intel-buy" data-cat="职场佳人情报" data-cost="10" ${ctxUi.busy ? 'disabled' : ''}>职场佳人 · 10点</button>
        <button class="dp-btn primary sm" data-act="intel-buy" data-cat="魅影红人/高岭之花情报" data-cost="18" ${ctxUi.busy || rep < 21 ? 'disabled' : ''}>${rep < 21 ? ico('lock') : ''}魅影红人 · 18点</button>
        <button class="dp-btn gold sm" data-act="intel-buy" data-cat="已婚熟妇NTR情报" data-cost="22" ${ctxUi.busy || rep < 21 ? 'disabled' : ''}>${rep < 21 ? ico('lock') : ''}已婚熟妇NTR · 22点</button>
        <button class="dp-btn sm ${ctxUi.forceForeign ? 'active' : ''}" data-act="toggle-foreign">${ico('crown')}${ctxUi.forceForeign ? '外籍H3+专场:开' : '外籍H3+专场'}</button>
      </div>
      <div style="font-size:10.5px;color:var(--dp-text-2);margin-top:4px">全抽签库实抽（含人种血统/52款东西方发型/里番母猪与10字性格/五维名器）+ 独立 API 补全；熟妇 NTR 严守正式全职与校外偶遇规则。</div>
    </div>

    ${intels.length ? intels.map(([nm, d]) => {
      const syncOn = d.同步正文 !== false;
      const rels = Array.isArray(d.相关人员) ? d.相关人员 : [nm];
      return `
      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-row">
            <span class="dp-badge gold">${esc(d.情报类别 || '定向情报')}</span>
            <strong style="font-size:13.5px">${esc(nm)}</strong>
            ${d.年龄 ? `<span class="dp-badge">${esc(d.年龄)}</span>` : ''}
            ${d.魔导阶级 ? `<span class="dp-badge cyan">${esc(d.魔导阶级)}</span>` : ''}
            ${renderWillBadge(d.意志等级)}
          </div>
          <button class="dp-btn sm ${syncOn ? 'active' : ''}" data-act="intel-toggle-sync" data-name="${esc(nm)}" title="开启后正文 AI 将完整收到此角色的全套抽签设定与偶遇线索">${syncOn ? '正文同步:开' : '已静音归档'}</button>
        </div>
        <div class="dp-kv"><span class="dp-kv-k">身材/职业</span><span class="dp-kv-v">${esc(d.身材体型 || '')} ｜ <strong>[${esc(d.职业类别 || '正式全职')}]</strong> ${esc(d.具体职业 || '')}</span></div>
        ${d.性格 ? `<div class="dp-kv"><span class="dp-kv-k">性格抽签</span><span class="dp-kv-v" style="color:var(--dp-sakura)">${esc(d.性格)}</span></div>` : ''}
        ${d.五官肌发 ? `<div class="dp-kv"><span class="dp-kv-k">五官肌发</span><span class="dp-kv-v">${esc(d.五官肌发)}</span></div>` : ''}
        ${d.日常穿搭 ? `<div class="dp-kv"><span class="dp-kv-k">日常穿搭</span><span class="dp-kv-v">${esc(d.日常穿搭)}</span></div>` : ''}
        ${d.五维预备名器 ? `<div class="dp-kv"><span class="dp-kv-k">五维名器</span><span class="dp-kv-v" style="color:var(--dp-gold)">${esc(d.五维预备名器)}</span></div>` : ''}
        ${d.配偶与家庭 ? `<div class="dp-kv"><span class="dp-kv-k">家庭配偶</span><span class="dp-kv-v">${esc(d.配偶与家庭)}</span></div>` : ''}
        ${d.偶遇地点 ? `<div class="dp-kv"><span class="dp-kv-k">偶遇切入</span><span class="dp-kv-v" style="color:var(--dp-cyan)">${esc(d.偶遇地点)}（${esc(d.常去原因 || '')}）</span></div>` : ''}
        ${d.隐秘弱点与背景 ? `<div class="dp-kv"><span class="dp-kv-k">弱点背景</span><span class="dp-kv-v">${esc(d.隐秘弱点与背景)}</span></div>` : ''}
        <div class="dp-row" style="margin-top:6px">
          ${rels.map(r => `<button class="dp-pill" data-act="open-person" data-name="${esc(String(r).split(/[（(·:\s]/)[0].trim())}">${ico('user')}${esc(r)}</button>`).join('')}
        </div>
        <div class="dp-row" style="margin-top:9px;padding-top:8px;border-top:1px dashed rgba(255,255,255,0.08)">
          <button class="dp-btn primary sm" data-act="intel-to-lore" data-name="${esc(nm)}" ${ctxUi.busy ? 'disabled' : ''}>${ico('lorebook')}转正写入世界书</button>
          <button class="dp-btn sm" data-act="intel-gen-img" data-name="${esc(nm)}">${ico('image')}智绘姬出立绘</button>
          <button class="dp-btn sm" data-act="intel-to-bounty" data-name="${esc(nm)}">${ico('bounty')}5点定制发单</button>
          <button class="dp-btn sm" data-act="intel-to-chat" data-name="${esc(nm)}">${ico('chat')}加密私聊</button>
          <button class="dp-btn danger sm" data-act="intel-delete" data-name="${esc(nm)}">${ico('trash')}</button>
        </div>
      </div>`;
    }).join('') : `<div class="dp-empty">情报库暂空。<br>在上方选择目标魔导阶级后购买三大定向情报，所有抽签库要素将完整保存并可一键转正写进你的世界书！</div>`}
  `;
}

export async function buyIntelByAPI(cat, cost, rankLv, forceForeign = false) {
  const sd = readMvuVars().stat_data;
  if ((Number(sd.主角.暗网点数) || 0) < cost) throw new Error(`暗网点数不足（需要 ${cost} 点，当前 ${sd.主角.暗网点数} 点）`);
  const rankNames = ['未入阶·见习', '一阶魔导士', '二阶魔导士', '三阶魔导士', '四阶魔导士', '五阶圣域魔导士'];
  const { maxRankLv } = getRates(sd.主角.暗网声望);
  const safeLv = Math.min(Math.max(0, Number(rankLv) || 0), maxRankLv);
  const chosenRank = rankNames[safeLv];

  const parsed = await refreshParsedWorldbook(false);
  const wbCtx = await getSelectedContextForAPI();
  const cfg = loadConfig();

  const isNtr = cat.includes('熟妇');
  const isStar = cat.includes('红人');
  const age = isNtr ? (35 + Math.floor(Math.random() * 42)) : isStar ? (19 + Math.floor(Math.random() * 38)) : (18 + Math.floor(Math.random() * 36));
  const jobType = isNtr ? '正式全职' : (age <= 20 ? (Math.random() < 0.7 ? '兼职' : '副职') : (isStar ? '副职' : '正式全职'));
  const sk = rollFullSkeleton(parsed.pools, { origin: isNtr ? '华族名门' : (isStar ? '财阀官僚' : '庶民'), forceForeign: !!forceForeign });
  const raceLine = sk.isForeign ? `${sk.raceLabel}（${sk.residency}·腔调:${sk.lang}）` : '本土和风系';

  const userPrompt = `请补全以下【${cat}】机密档案 JSON（严禁篡改硬性抽签结果；若为外籍/混血，日常用中文，仅高潮破防允许1~3词常见外语感叹+中文直译）：
姓名：${sk.name}
人种血统与由来：${raceLine}
年龄：${age}岁
魔导认证阶级：${chosenRank}
职业类别：${jobType}${isNtr ? '（已婚熟妇NTR严格仅限正式全职，必有配偶男/百合，子女必≥19岁，严禁在校内偶遇！）' : ''}
身材体型：${sk.body}
意志等级：${sk.will}
性格（抽签库）：${sk.personality}
五官肌发（抽签库）：${sk.faceHair}
日常穿搭（抽签库）：${sk.outfit}
五维预备名器（抽签库）：${sk.meiki5d}
发型精准生图基底：${sk.imgPromptHint}`;

  const sysMsg = cfg.prompts.intel + (wbCtx.text ? `\n\n【勾选的世界书参考背景】\n${wbCtx.text.slice(0, 12000)}` : '');
  const raw = await callDarknetLLM([{ role: 'system', content: sysMsg }, { role: 'user', content: userPrompt }]);
  const obj = extractJsonBlock(raw) || {};

  await writeMvuVars((data) => {
    data.主角.暗网点数 = Math.max(0, (Number(data.主角.暗网点数) || 0) - cost);
    data.暗网情报库[sk.name] = {
      情报类别: cat,
      人种血统: raceLine,
      年龄: `${age}岁`,
      魔导阶级: chosenRank,
      职业类别: jobType,
      具体职业: obj.具体职业 || (isNtr ? '财阀高管/主任医师(全职)' : '魔导职场佳人'),
      身材体型: sk.body,
      意志等级: sk.will,
      性格: sk.personality,
      五官肌发: sk.faceHair,
      日常穿搭: sk.outfit,
      五维预备名器: sk.meiki5d,
      配偶与家庭: obj.配偶与家庭 || (isNtr ? '已婚（配偶常年出差/床笫虚弱）' : '单身独居'),
      偶遇地点: obj.偶遇地点 || '校外新东京副都心/特快列车',
      常去原因: obj.常去原因 || '下班固定路线，人流盲区易切入',
      隐秘弱点与背景: obj.隐秘弱点与背景 || '',
      相关人员: Array.isArray(obj.相关人员) && obj.相关人员.length ? obj.相关人员 : [`${sk.name}（情报目标）`],
      生图提示词: obj.生图英文提示词 ? `${sk.hairImg}, ${obj.生图英文提示词}` : sk.imgPromptHint,
      同步正文: true
    };
  });
  return sk.name;
}

export async function forgeIntelToWorldbookDraft(name) {
  const sd = readMvuVars().stat_data;
  const info = sd.暗网情报库 && sd.暗网情报库[name];
  if (!info) throw new Error('未在情报库中找到该角色');
  const cfg = loadConfig();
  const wbCtx = await getSelectedContextForAPI();
  const sysMsg = cfg.prompts.loreWriteChar + (wbCtx.text ? `\n\n【当前世界书格式与背景参考】\n${wbCtx.text.slice(0, 10000)}` : '');
  const content = await callDarknetLLM([
    { role: 'system', content: sysMsg },
    { role: 'user', content: `请将以下暗网情报角色【${name}】编写为可直接写入世界书的完整设定条目：\n${JSON.stringify(info, null, 2)}` }
  ]);
  return {
    comment: `角色/${name}/基础信息`,
    key: [name],
    constant: false,
    content: content.replace(/^```[a-z]*\n?/i, '').replace(/```$/i, '').trim()
  };
}

/* ==================== APP 3: 黑市商城 & 自定义物品工坊 ==================== */
export function renderMarketApp(ctxUi) {
  const sd = readMvuVars().stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  const dnPts = Number(sd.主角.暗网点数) || 0;
  const crPts = Number(sd.主角.魔导信用点) || 0;
  const { rateOut, rateIn } = getRates(rep);
  const bag = Object.entries(sd.主角.物品栏 || {});
  const girls = Object.keys(sd.魔导士 || {});
  const cats = ['全部', '补给与公关', '情欲催化', '通行证与黑料', '高定全套礼盒', '安全屋与CAD玩具', '随身物品栏'];
  const curCat = ctxUi.marketCat || '全部';

  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('market')}双货币双向实时互换（0回合生效）</span>
        <span class="dp-badge sakura">${dnPts} 暗网点 ｜ ${crPts} 信用点</span>
      </div>
      <div class="dp-row" style="margin-bottom:6px">
        <button class="dp-btn sm gold" data-act="mkt-ex-out" data-amt="5">5暗网点 → ${5 * rateOut}信用点</button>
        <button class="dp-btn sm gold" data-act="mkt-ex-out" data-amt="20">20暗网点 → ${20 * rateOut}信用点</button>
        <button class="dp-btn sm cyan" data-act="mkt-ex-in" data-amt="5">${5 * rateIn}信用点 → 5暗网点</button>
        <button class="dp-btn sm cyan" data-act="mkt-ex-in" data-amt="20">${20 * rateIn}信用点 → 20暗网点</button>
      </div>
      <div class="dp-row" style="margin-top:6px">
        <input class="dp-input" id="dp-custom-item-req" style="flex:1" placeholder="自定义道具/礼盒工坊：输入想让API现造的暗网物品..." />
        <button class="dp-btn primary sm" data-act="mkt-forge-item" ${ctxUi.busy ? 'disabled' : ''}>${ico('spark')}现造</button>
      </div>
    </div>

    <div class="dp-tabs">
      ${cats.map(c => `<button class="dp-tab ${curCat === c ? 'active' : ''}" data-act="mkt-cat" data-cat="${c}">${c}${c === '随身物品栏' ? ` (${bag.length})` : ''}</button>`).join('')}
    </div>

    ${curCat === '随身物品栏'
      ? (bag.length ? bag.map(([k, v]) => `
        <div class="dp-card">
          <div class="dp-card-head">
            <span class="dp-card-title">${esc(k)} <span class="dp-badge cyan">×${Number(v && v.数量) || 1}</span></span>
            <div class="dp-row">
              <button class="dp-btn sm primary" data-act="bag-use" data-item="${esc(k)}">使用/消耗</button>
              <button class="dp-btn sm danger" data-act="bag-drop" data-item="${esc(k)}">${ico('trash')}</button>
            </div>
          </div>
          <div style="font-size:11.5px;color:var(--dp-text-2)">${esc(v && v.描述 ? v.描述 : '')}</div>
        </div>`).join('') : '<div class="dp-empty">物品栏暂空。</div>')
      : SHOP_CATALOG.filter(it => curCat === '全部' || it.cat === curCat).map(it => {
          const locked = rep < it.req;
          return `
          <div class="dp-card">
            <div class="dp-card-head">
              <div class="dp-row">
                <span class="dp-badge">${esc(it.cat)}</span>
                <strong style="font-size:12.5px">${esc(it.name)}</strong>
              </div>
              <span class="dp-badge gold">${it.cost} 暗网点</span>
            </div>
            <div style="font-size:11.5px;color:var(--dp-text-2);margin-bottom:8px">${esc(it.desc)}</div>
            <div class="dp-row">
              <button class="dp-btn primary sm" data-act="mkt-buy" data-id="${it.id}" ${locked ? 'disabled' : ''}>${locked ? `${ico('lock')}需声望${it.req}` : '一键购入'}</button>
              ${it.isOutfit && girls.length ? `
                <select class="dp-select" style="width:auto;padding:3px 7px;font-size:11px" id="dp-gift-${it.id}">
                  ${girls.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}
                </select>
                <button class="dp-btn gold sm" data-act="mkt-buy-gift" data-id="${it.id}" ${locked ? 'disabled' : ''}>直塞她[藏品]衣柜</button>
              ` : ''}
            </div>
          </div>`;
        }).join('')}
  `;
}

export async function forgeCustomItemByAPI(reqText) {
  const cfg = loadConfig();
  const raw = await callDarknetLLM([
    { role: 'system', content: cfg.prompts.customItem },
    { role: 'user', content: `玩家定制需求：${reqText}` }
  ]);
  const obj = extractJsonBlock(raw);
  if (!obj || !obj.名称) throw new Error('API 未返回合法物品 JSON');
  const cost = Math.max(2, Number(obj.定价点数) || 10);
  const sd = readMvuVars().stat_data;
  if ((Number(sd.主角.暗网点数) || 0) < cost) throw new Error(`定制物品定价 ${cost} 点，当前点数不足`);
  await writeMvuVars((data) => {
    data.主角.暗网点数 -= cost;
    const prev = data.主角.物品栏[obj.名称];
    data.主角.物品栏[obj.名称] = { 数量: (Number(prev && prev.数量) || 0) + 1, 描述: `[${obj.分类 || '定制'}] ${obj.描述 || ''}` };
  });
  return obj;
}

/* ==================== APP 4: 加密夜拍 ==================== */
export function renderAuctionApp(ctxUi) {
  const sd = readMvuVars().stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  const st = loadPhoneState();
  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('auction')}周末暗网加密夜拍厅（白银 21+）</span>
        <span class="dp-badge gold">余额 ${sd.主角.暗网点数} 点</span>
      </div>
      <div class="dp-row">
        <button class="dp-btn primary sm" data-act="auc-refresh" ${ctxUi.busy ? 'disabled' : ''}>${ico('spark')}API 现刷本期稀缺拍品</button>
        <button class="dp-btn sm" data-act="auc-scout">线人验场排雷 (3点)</button>
      </div>
      <div style="font-size:10.5px;color:var(--dp-text-2);margin-top:6px">绝版高定全套礼盒、名门/熟妇私房把柄、强制扩宫魔导环、CAD 底层侵染芯片实盘加价竞标。</div>
    </div>
    ${st.auctionItems.length ? st.auctionItems.map((it, idx) => `
      <div class="dp-card">
        <div class="dp-card-head">
          <strong>${esc(it.name)}</strong>
          <span class="dp-badge ${it.won ? 'emerald' : 'gold'}">${it.won ? '已拍下入包' : `当前价 ${it.price} 点`}</span>
        </div>
        <div style="font-size:11.5px;color:var(--dp-text-1);margin-bottom:7px">${esc(it.desc)}</div>
        ${it.scoutNote ? `<div style="font-size:11px;color:var(--dp-emerald);margin-bottom:6px">线人验场：${esc(it.scoutNote)}</div>` : ''}
        <div class="dp-row">
          ${!it.won ? `
            <button class="dp-btn gold sm" data-act="auc-bid" data-idx="${idx}" ${rep < 21 ? 'disabled' : ''}>加价 +2 点竞标 (${it.price + 2}点)</button>
            <button class="dp-btn primary sm" data-act="auc-buyout" data-idx="${idx}" ${rep < 21 ? 'disabled' : ''}>一口价拿下 (${it.price + 6}点)</button>
          ` : ''}
          <button class="dp-btn sm" data-act="auc-img" data-idx="${idx}">${ico('image')}拍品预览图</button>
        </div>
      </div>`).join('') : '<div class="dp-empty">点击「API 现刷本期稀缺拍品」开启加密竞拍。</div>'}
  `;
}

export async function refreshAuctionByAPI() {
  const raw = await callDarknetLLM([
    { role: 'system', content: '你是里·樱华暗网周末加密夜拍拍卖师。生成 3 件高价值稀缺拍品（如绝版高定全套礼盒、名门或已婚熟妇私房把柄、强制扩宫魔导环、CAD底层侵染芯片）。严禁战术反侦察废品。严格返回 JSON：{"items":[{"name":"...","price":16,"desc":"...","scoutNote":"无陷阱/已验真","imgPrompt":"anime item, luxury, ..."}]}' },
    { role: 'user', content: '刷新本期周末加密夜拍的 3 件稀缺拍品。' }
  ]);
  const obj = extractJsonBlock(raw);
  const items = (obj && Array.isArray(obj.items) && obj.items.length) ? obj.items : [
    { name: '绝版·黑曜绯樱高定全套礼盒', price: 14, desc: '附魔导塑形暗纹的完整礼服+5D油亮连体丝+长手套，穿戴即提升堕落共鸣。', scoutNote: '验真无雷', imgPrompt: 'luxury black crimson silk evening dress and stockings set, anime style' },
    { name: '某财阀已婚女高管私房把柄加密盘', price: 18, desc: '藏有她婚内私密录像与财务漏洞，足以瞬间撬动坚固意志防线。', scoutNote: '来源可靠', imgPrompt: 'encrypted crimson crystal drive on dark velvet, anime style' },
    { name: 'CAD 底层纯阳侵染芯片 (限定版)', price: 24, desc: '植入目标本命 CAD 后令其每次施法都触发高潮反馈，侵染 +30。', scoutNote: '需黑金以上谨慎使用', imgPrompt: 'glowing pink violet arcane microchip crystal, anime style' }
  ];
  const st = loadPhoneState();
  st.auctionItems = items.map(x => ({ ...x, price: Number(x.price) || 15, won: false }));
  savePhoneState(st);
  return st.auctionItems.length;
}

export async function generateImgForTarget(prompt, target, tag) {
  return await generateViaChatu8(prompt, { target, tag });
}

export async function writeDraftToWorldbook(bookName, draft) {
  return await applyWorldbookOps(bookName, [{ action: 'create', ...draft }]);
}
