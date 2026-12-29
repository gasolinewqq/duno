// Darknet Core Apps: Bounty Board (4-task batch + related person dossiers), Intel Broker (parallel rank range + 6 tracks), Luxury Black Market (auto-sorted + strict inventory sell caps), Secret Auction

import { ico, esc } from './icons.js';
import { loadConfig, loadPhoneState, savePhoneState, upsertCharacterArchive } from './storage.js';
import { readMvuVars, writeMvuVars, getRates, getTierSlots, findMatchingBagItem, consumeBagItem } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { generateViaChatu8 } from './chatu8.js';
import { refreshParsedWorldbook, getSelectedContextForAPI, pick, rollFullSkeleton, buildNai45Prompt, sanitizeNai45Tags, applyWorldbookOps } from './worldbook.js';

export const MARKET_CATALOG = [
  { id: 'c01', cat: '补给与催化', name: '暗频精力回复针剂', cost: 4, rep: 0, desc: '即刻回复 45 点体力，解除高强度实战后的魔导透支疲劳。' },
  { id: 'c02', cat: '补给与催化', name: '深渊魔导催情喷雾', cost: 6, rep: 0, desc: '无色微香雾剂，大幅降低目标意志防线并令感官敏感度倍增。' },
  { id: 'c03', cat: '情趣与调教', name: 'CAD 暗频隐形震动蛋（远程可控）', cost: 8, rep: 0, desc: '植入后可在「加密微信」中直接触发低/中/高三档暗频震动与公开场域破防演出。' },
  { id: 'c04', cat: '通行与密档', name: '伪造高阶教工/校医通行卡', cost: 9, rep: 5, desc: '自由出入禁区、医务室隔间与贵宾档案室，显著压低暴露风险。' },
  { id: 'c05', cat: '补给与催化', name: '超浓度受孕催化安瓿', cost: 11, rep: 10, desc: '显著提升指定播种植种委托的着床成功率并引发强烈母性依赖。' },
  { id: 'c06', cat: '高定全套礼盒', name: '【黑金丝绒秘会】高定全套礼盒', cost: 14, rep: 15, desc: '完整套装：露背黑金丝绒礼服 + 极薄油亮过膝黑丝 + 真丝及肘长手套 + 10cm红底细高跟。' },
  { id: 'c07', cat: '高定全套礼盒', name: '【圣樱院禁欲教官】定制全套礼盒', cost: 15, rep: 18, desc: '完整套装：修身开叉白衬衣包臀裙 + 珍珠白蝉翼连裤袜 + 镂空蕾丝长手套 + 漆皮尖头高跟。' },
  { id: 'c08', cat: '情趣与调教', name: '暗网双频穿戴式榨汁项圈套装', cost: 16, rep: 20, desc: '含蓝牙微电流颈环与暗频内置按摩棒，记录高潮数据并实时回传手机端。' },
  { id: 'c09', cat: '通行与密档', name: '三阶名门加密把柄密档（通用）', cost: 18, rep: 25, desc: '含财阀财务瑕疵或名门丑闻线索，可作为强效勒索筹码迫使目标私下赴约。' },
  { id: 'c10', cat: '情趣与调教', name: '圣域级魔导刻印纹章针', cost: 24, rep: 40, desc: '于下腹铭刻隐形奴役魔纹，高潮时自动发光并同步触发强烈顺从反射。' },
  { id: 'c11', cat: '通行与密档', name: '里·樱华黑金贵宾引荐函', cost: 28, rep: 51, desc: '直接开启四阶大魔导士与名门贵妇圈层私人酒会通道，解锁 S 级暗网资源。' }
];

export const SPECIALTY_SELL_RULES = [
  { key: 'lingerie', label: '原味私物（丝袜/内衣）', pts: 3, repKey: '原味私物已售', maxWeek: 3, bagRe: /原味|内衣|私物|换下.*丝袜|贴身/ },
  { key: 'semen', label: '精液样本试管', pts: 4, repKey: '精液样本已售', maxWeek: 2, bagRe: /精液|样本|试管/ },
  { key: 'milk', label: '核心鲜乳瓶装', pts: 8, repKey: '泌乳已售', maxWeek: 3, bagRe: /鲜乳|母乳|核心乳|乳汁/ },
  { key: 'photo', label: '高危外溢床照/密录', pts: 8, repKey: '外溢床照已售', maxWeek: 2, bagRe: /床照|密照|偷拍|录像|影像|春宫/ }
];

export const INTEL_TRACKS = [
  { id: 'noble', label: '高岭之花 / 名门贵女', cost: 12, cat: '名门贵女/高岭之花', desc: '华族大小姐、学生会高层、禁欲女神与跨国名媛，强反差破防体验。' },
  { id: 'erotic', label: '情色暗面 / 秘密副业', cost: 10, cat: '情色暗面/秘密副业', desc: '表面端庄、暗地从事高危情色副业、里番会所或暗网援交的反差目标。' },
  { id: 'career', label: '职场权力 / 精英御姐', cost: 8, cat: '职场权力/精英御姐', desc: '女教官、财阀女高管、女检事官、私人秘书与医务室精英。' },
  { id: 'milf', label: '熟妇人妻 / 家族伦理', cost: 10, cat: '熟妇人妻/正式全职', desc: '已婚名媛/人妻熟妇（严格正式全职·校外偶遇·子女≥19岁）。' },
  { id: 'campus', label: '校园青涩 / 社团兼职', cost: 6, cat: '在校生/兼职少女', desc: '圣樱院各学年魔导生、社团王牌与校外兼职女孩。' },
  { id: 'foreign', label: '异域洋马 / 跨国混血', cost: 12, cat: '异域洋马/跨国血统', desc: '锁定 6 大异域/混血人种（北欧/斯拉夫/拉美/黑皮等），H/3~L/7 巨乳爆臀。' }
];

export const RANK_LEVELS = [
  { idx: 0, id: '未入阶', label: '未入阶', full: '未入阶/见习', tier: 'C' },
  { idx: 1, id: '一阶', label: '一阶', full: '一阶魔导士', tier: 'C' },
  { idx: 2, id: '二阶', label: '二阶', full: '二阶魔导士', tier: 'B' },
  { idx: 3, id: '三阶', label: '三阶', full: '三阶魔导士', tier: 'A' },
  { idx: 4, id: '四阶', label: '四阶', full: '四阶魔导士', tier: 'S' },
  { idx: 5, id: '五阶', label: '五阶', full: '五阶圣域魔导士', tier: 'S' }
];

export function resolveRankRange(selectedIndices) {
  const arr = Array.isArray(selectedIndices) && selectedIndices.length ? selectedIndices.map(Number).filter(n => n >= 0 && n <= 5) : [1, 2];
  const min = Math.min(...arr);
  const max = Math.max(...arr);
  const range = [];
  for (let i = min; i <= max; i++) range.push(RANK_LEVELS[i]);
  return { min, max, range, label: min === max ? RANK_LEVELS[min].label : `${RANK_LEVELS[min].label} ～ ${RANK_LEVELS[max].label}` };
}

function tierBadge(lv) {
  if (lv === 'S') return 'danger';
  if (lv === 'A') return 'gold';
  if (lv === 'B') return 'violet';
  return 'cyan';
}

/* ==================== 1. 悬赏委托 (Bounty Board — 4-Task Batch + Related Person Dossiers) ==================== */
export function renderBountyApp(ui) {
  const sd = readMvuVars().stat_data;
  const rep = sd.主角.暗网声望;
  const pts = sd.主角.暗网点数;
  const tasks = Object.entries(sd.暗网委托 || {});
  const filter = ui.bountyFilter || 'all';
  const filtered = tasks.filter(([, t]) => {
    if (!t) return false;
    if (filter === 'active') return t.状态 === '进行中';
    if (filter === 'open') return t.状态 === '可接取';
    if (filter === 'done') return t.状态 === '已完成' || t.状态 === '已失败';
    return true;
  });

  const tabs = [
    ['all', `全部 (${tasks.length})`],
    ['open', `可接取 (${tasks.filter(([, t]) => t?.状态 === '可接取').length})`],
    ['active', `进行中 (${tasks.filter(([, t]) => t?.状态 === '进行中').length})`],
    ['done', `已完结 (${tasks.filter(([, t]) => t?.状态 === '已完成' || t?.状态 === '已失败').length})`]
  ];

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">里·樱华暗网悬赏总板</div>
          <div class="dp-sub">当前持有 <b style="color:#fde68a">${pts} 暗网点</b> · 声望 ${rep} · 每次一键刷新 4 单完整悬赏及全部相关人员档案</div>
        </div>
      </div>
      <div class="dp-row">
        <button class="dp-btn primary full" data-act="bounty-refresh-4">${ico('spark')}API 一键刷新 4 单悬赏（含全部相关人物档案）</button>
      </div>
    </div>

    <div class="dp-tabs">
      ${tabs.map(([id, lb]) => `<button class="dp-tab ${filter === id ? 'active' : ''}" data-act="bounty-filter" data-val="${id}">${lb}</button>`).join('')}
    </div>

    ${filtered.length === 0 ? `<div class="dp-empty">暂无此分类悬赏委托<br>点击上方按钮，一次性由 API 生成 4 单完整任务与全员档案</div>` : filtered.map(([title, t]) => {
      const p = t.目标档案 || (sd.暗网情报库 && sd.暗网情报库[t.目标]) || {};
      const relProfiles = Array.isArray(t.相关人员档案) ? t.相关人员档案 : [];
      const isOpen = t.状态 === '可接取';
      const isAct = t.状态 === '进行中';
      const stCls = isAct ? 'rose' : (isOpen ? 'cyan' : (t.状态 === '已完成' ? 'emerald' : 'danger'));
      return `
        <div class="dp-card ${isAct ? 'accent' : ''}">
          <div class="dp-card-head" style="align-items:flex-start">
            <div style="min-width:0;flex:1 1 170px">
              <div class="dp-row" style="gap:5px;margin-bottom:5px">
                <span class="dp-badge ${tierBadge(t.等级 || 'C')}">${esc(t.等级 || 'C')}级</span>
                <span class="dp-badge ${stCls}">${esc(t.状态 || '可接取')}</span>
                <span class="dp-badge gold">${esc(t.完成难度 || '★★')}</span>
                <span class="dp-badge">${esc(t.魔导阶级 || '一阶魔导士')}</span>
              </div>
              <div class="dp-card-title">${esc(title)}</div>
            </div>
            <div class="dp-shop-price" style="flex:0 1 auto">${esc(t.报酬 || '15暗网点')}</div>
          </div>
          <div class="dp-sub">核心目标：<b style="color:#fdf2f8">${esc(t.目标 || '未知')}</b> · 委托人：${esc(t.委托人 || '匿名')} · 期限：${esc(t.期限 || '7天')} · 风险：${esc(t.风险 || '中')}</div>
          <div class="dp-shop-desc">${esc(t.要求 || '')}</div>

          ${p && (p.身材体型 || p.性格 || p.五官肌发) ? `
            <div class="dp-kv">
              <div><b>核心目标设定：</b>${esc(t.目标)}（${esc(p.年龄 || '')} · ${esc(p.身材体型 || '')} · 意志:${esc(p.意志等级 || '普通')}）</div>
              ${p.性格 ? `<div><b>性格：</b>${esc(p.性格)}</div>` : ''}
              ${p.五官肌发 ? `<div><b>五官肌发：</b>${esc(p.五官肌发)}</div>` : ''}
              ${p.日常穿搭 ? `<div><b>日常穿搭：</b>${esc(p.日常穿搭)}</div>` : ''}
              ${p.偶遇地点 ? `<div><b>偶遇地点：</b>${esc(p.偶遇地点)}（${esc(p.常去原因 || '')}）</div>` : ''}
              ${p.隐秘弱点与背景 ? `<div><b>隐秘弱点：</b>${esc(p.隐秘弱点与背景)}</div>` : ''}
            </div>` : ''}

          ${relProfiles.length ? `
            <div class="dp-kv" style="border-color:rgba(167,139,250,0.3)">
              <div style="color:#ddd6fe;font-weight:700;margin-bottom:4px">相关人员完整档案（共 ${relProfiles.length} 人 · 已自动存入人物档案库）</div>
              ${relProfiles.map(rp => `
                <div style="padding:6px 0;border-top:1px solid rgba(255,255,255,0.06)">
                  <div><b>${esc(rp.姓名 || '关联人物')}</b>（${esc(rp.关系 || '关联')} · ${esc(rp.年龄 || '')} · ${esc(rp.魔导阶级 || '')} · ${esc(rp.身份职业 || '')}）</div>
                  ${rp.外貌身材 ? `<div class="dp-sub">外貌：${esc(rp.外貌身材)}</div>` : ''}
                  ${rp.性格特点 ? `<div class="dp-sub">性格：${esc(rp.性格特点)}</div>` : ''}
                  ${rp.隐秘弱点 ? `<div class="dp-sub">弱点：${esc(rp.隐秘弱点)}</div>` : ''}
                  <div class="dp-row" style="margin-top:4px">
                    <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(rp.姓名 || '')}">${ico('archive')}档案</button>
                    <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(rp.姓名 || '')}">${ico('userPlus')}加好友</button>
                  </div>
                </div>`).join('')}
            </div>` : ''}

          <div class="dp-row" style="margin-top:10px">
            ${isOpen ? `<button class="dp-btn primary sm" data-act="bounty-accept" data-title="${esc(title)}">${ico('check')}接受任务</button>` : ''}
            ${isAct ? `<button class="dp-btn emerald sm" data-act="bounty-complete" data-title="${esc(title)}">${ico('check')}交付验货领奖</button>` : ''}
            <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(t.目标 || '')}">${ico('archive')}目标档案</button>
            <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(t.目标 || '')}">${ico('userPlus')}加好友</button>
            ${!isAct ? `<button class="dp-btn danger sm" data-act="bounty-delete" data-title="${esc(title)}">${ico('trash')}移除</button>` : `<button class="dp-btn danger sm" data-act="bounty-abandon" data-title="${esc(title)}">放弃</button>`}
          </div>
        </div>`;
    }).join('')}
  `;
}

export async function apiRefreshBountyBatch() {
  const sd = readMvuVars().stat_data;
  const { pools, builtin } = await refreshParsedWorldbook();
  const wbCtx = await getSelectedContextForAPI();
  const rep = sd.主角.暗网声望;
  const allowedTiers = rep >= 81 ? ['C', 'B', 'A', 'S'] : (rep >= 51 ? ['C', 'B', 'A'] : (rep >= 21 ? ['C', 'B'] : ['C', 'B']));
  const tierToRank = { C: ['未入阶/见习', '一阶魔导士'], B: ['二阶魔导士'], A: ['三阶魔导士'], S: ['四阶魔导士', '五阶圣域魔导士'] };

  // Roll 4 full skeletons upfront
  const batchSkels = [];
  for (let i = 0; i < 4; i++) {
    const tier = allowedTiers[i % allowedTiers.length];
    const useBuiltin = builtin[tier] && builtin[tier].length && Math.random() < 0.25;
    const sk = rollFullSkeleton(pools, { forceForeign: i === 3 && Math.random() < 0.5 });
    let name = sk.name;
    let rank = pick(tierToRank[tier]);
    let src = 'EJS抽取';
    let ident = '';
    if (useBuiltin) {
      const b = pick(builtin[tier]);
      name = b.name; rank = b.rank; src = '内置角色'; ident = b.identity;
    }
    batchSkels.push({ idx: i + 1, tier, rank, src, name, ident, sk });
  }

  const cfg = loadConfig();
  const skelText = batchSkels.map(b => (
    `【第${b.idx}单骨架】等级:${b.tier}｜阶级:${b.rank}｜来源:${b.src}｜目标:${b.name}${b.ident ? `(${b.ident})` : ''}｜血统:${b.sk.raceLabel}｜体型:${b.sk.body}｜意志:${b.sk.will}｜性格:${b.sk.personality}｜五官肌发:${b.sk.faceHair}｜穿搭:${b.sk.outfit}｜五维名器:${b.sk.meiki5d}｜NAI4.5底词:${b.sk.imgPromptHint}`
  )).join('\n');

  const userPrompt = `主角暗网声望:${rep}，暗网点数:${sd.主角.暗网点数}。\n请严格基于以下 4 份实抽骨架，一次性生成【4单】完整悬赏委托（每单都必须附带 1~2 位相关女性人员的完整设定档案与 NovelAI V4.5 英文标签）：\n${skelText}\n\n【已挂载世界书参考（${wbCtx.booksCount || 0}本 / ${wbCtx.count}条）】\n${wbCtx.text.slice(0, 7000)}`;
  const raw = await callDarknetLLM(cfg.prompts.bounty, userPrompt, { jsonMode: true, maxTokens: 3800 });
  const parsed = extractJsonBlock(raw);
  const list = Array.isArray(parsed?.任务列表) ? parsed.任务列表 : (Array.isArray(parsed) ? parsed : [parsed]);
  if (!list.length || !list[0]) throw new Error('API 返回的 4 单悬赏 JSON 结构无效');

  const createdTitles = [];
  await writeMvuVars((d) => {
    for (let i = 0; i < Math.min(4, list.length); i++) {
      const item = list[i];
      const b = batchSkels[i] || batchSkels[0];
      const targetName = item.目标 || b.name;
      const title = String(item.标题 || `暗网委托·${targetName}_${Date.now().toString().slice(-3)}`).trim();
      const targetNai = sanitizeNai45Tags(item.生图提示词 || b.sk.imgPromptHint);
      const relProfiles = Array.isArray(item.相关人员档案) ? item.相关人员档案.map(rp => ({
        姓名: rp.姓名 || '关联人物',
        关系: rp.关系 || '相关人员',
        年龄: rp.年龄 || '22岁',
        魔导阶级: rp.魔导阶级 || '一阶魔导士',
        身份职业: rp.身份职业 || '',
        外貌身材: rp.外貌身材 || '',
        性格特点: rp.性格特点 || '',
        隐秘弱点: rp.隐秘弱点 || '',
        生图提示词: sanitizeNai45Tags(rp.生图提示词 || buildNai45Prompt(rollFullSkeleton(pools), 'indoor portrait'))
      })) : [];

      const relNames = [targetName + '（核心目标）', ...relProfiles.map(x => `${x.姓名}（${x.关系}）`)];
      const profile = {
        年龄: b.sk.isForeign ? '24岁' : '22岁',
        魔导阶级: item.魔导阶级 || b.rank,
        血统人种: b.sk.raceLabel,
        身材体型: b.sk.body,
        意志等级: b.sk.will,
        性格: b.sk.personality,
        五官肌发: b.sk.faceHair,
        日常穿搭: b.sk.outfit,
        五维预备名器: b.sk.meiki5d,
        偶遇地点: item.偶遇地点 || '新东京暗网接头坐标',
        常去原因: item.常去原因 || '',
        隐秘弱点与背景: item.隐秘弱点 || '',
        生图英文提示词: targetNai
      };

      d.暗网委托[title] = {
        等级: item.等级 || b.tier,
        魔导阶级: item.魔导阶级 || b.rank,
        完成难度: item.完成难度 || '★★★',
        来源: item.来源 || b.src,
        目标: targetName,
        相关人员: relNames,
        相关人员档案: relProfiles,
        委托人: item.委托人 || '里·樱华匿名金主',
        类型: item.类型 || '暗网机密委托',
        要求: item.要求 || '',
        报酬: item.报酬 || '20暗网点 + 6声望',
        期限: item.期限 || '7天',
        风险: item.风险 || '中',
        违约惩罚: item.违约惩罚 || '扣10暗网点/-4声望',
        状态: '可接取',
        目标档案: profile
      };
      createdTitles.push(title);

      // Automatically save core target & every related person into unified Character Archive!
      upsertCharacterArchive({
        name: targetName,
        source: `悬赏目标(${item.等级 || b.tier}级)`,
        rank: profile.魔导阶级,
        age: profile.年龄,
        raceLabel: b.sk.raceLabel,
        body: profile.身材体型,
        will: profile.意志等级,
        personality: profile.性格,
        faceHair: profile.五官肌发,
        outfit: profile.日常穿搭,
        meiki5d: profile.五维预备名器,
        routine: `${profile.偶遇地点}｜${profile.常去原因}`,
        weakness: profile.隐秘弱点与背景,
        naiPrompt: targetNai
      });
      for (const rp of relProfiles) {
        upsertCharacterArchive({
          name: rp.姓名,
          source: `悬赏相关人员(${targetName}·${rp.关系})`,
          relation: `${targetName}的${rp.关系}`,
          rank: rp.魔导阶级,
          age: rp.年龄,
          role: rp.身份职业,
          faceHair: rp.外貌身材,
          personality: rp.性格特点,
          weakness: rp.隐秘弱点,
          naiPrompt: rp.生图提示词
        });
      }
    }
  });
  return createdTitles;
}

/* ==================== 2. 情报档案 (Intel Broker — Parallel Rank Range + 6 Tracks) ==================== */
export function renderIntelApp(ui) {
  const sd = readMvuVars().stat_data;
  const pts = sd.主角.暗网点数;
  const trackId = ui.intelTrack || 'noble';
  const track = INTEL_TRACKS.find(x => x.id === trackId) || INTEL_TRACKS[0];
  const selRanks = Array.isArray(ui.intelRanks) && ui.intelRanks.length ? ui.intelRanks : [1, 2];
  const rangeInfo = resolveRankRange(selRanks);
  const intels = Object.entries(sd.暗网情报库 || {});

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">机密情报档案定制</div>
          <div class="dp-sub">当前持有 <b style="color:#fde68a">${pts} 暗网点</b> · 已选阶级范围：<b style="color:#f9a8d4">${rangeInfo.label}</b></div>
        </div>
      </div>

      <div class="dp-field">
        <span class="dp-label">① 选择情报赛道（高岭之花 / 情色暗面 / 职场 / 熟妇 / 校园 / 异域洋马）</span>
        <div class="dp-chip-group">
          ${INTEL_TRACKS.map(tr => `
            <button class="dp-chip ${trackId === tr.id ? 'active' : ''}" data-act="intel-set-track" data-val="${tr.id}">
              ${esc(tr.label)} · ${tr.cost}暗网点
            </button>`).join('')}
        </div>
        <div class="dp-sub" style="margin-top:6px">${esc(track.desc)}</div>
      </div>

      <div class="dp-field">
        <span class="dp-label">② 并行选择魔导阶级范围（可多选，自动覆盖首尾区间，如点「未入阶」+「三阶」= 未入阶～三阶内随机抽取）</span>
        <div class="dp-chip-group">
          ${RANK_LEVELS.map(rk => {
            const inRange = rk.idx >= rangeInfo.min && rk.idx <= rangeInfo.max;
            const isEndpoint = selRanks.includes(rk.idx);
            return `<button class="dp-chip ${inRange ? 'active' : ''}" style="${inRange && !isEndpoint ? 'opacity:0.82;border-style:dashed' : ''}" data-act="intel-toggle-rank" data-idx="${rk.idx}">${rk.label}</button>`;
          }).join('')}
        </div>
      </div>

      <button class="dp-btn primary full" data-act="intel-buy-api" ${pts < track.cost ? 'disabled' : ''}>
        ${ico('spark')}消耗 ${track.cost} 暗网点 · 定制【${esc(track.label)}】（${rangeInfo.label}）
      </button>
      ${pts < track.cost ? `<div class="dp-sub" style="color:#fecdd3;margin-top:5px">暗网点不足（当前 ${pts} 暗网点，需 ${track.cost} 暗网点）</div>` : ''}
    </div>

    <div class="dp-sub" style="margin:6px 2px 8px">已购机密情报（共 ${intels.length} 份 · 已同步写入统一人物档案库）</div>
    ${intels.length === 0 ? `<div class="dp-empty">暂无已购情报档案<br>选择赛道与阶级范围即可定制全套人物档案</div>` : intels.map(([nm, d]) => `
      <div class="dp-card">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">${esc(nm)} <span class="dp-badge rose">${esc(d.魔导阶级 || '一阶魔导士')}</span></div>
            <div class="dp-sub">${esc(d.赛道标签 || d.职业类别 || '')} · ${esc(d.具体职业 || '')} · ${esc(d.身材体型 || '')}</div>
          </div>
          <span class="dp-badge ${d.同步正文 === false ? '' : 'emerald'}">${d.同步正文 === false ? '未同步正文' : '正文同步中'}</span>
        </div>
        <div class="dp-kv">
          ${d.性格 ? `<div><b>性格：</b>${esc(d.性格)}</div>` : ''}
          ${d.五官肌发 ? `<div><b>五官肌发：</b>${esc(d.五官肌发)}</div>` : ''}
          ${d.日常穿搭 ? `<div><b>日常穿搭：</b>${esc(d.日常穿搭)}</div>` : ''}
          ${d.五维预备名器 ? `<div><b>五维名器：</b>${esc(d.五维预备名器)}</div>` : ''}
          ${d.配偶与家庭 ? `<div><b>家庭关系：</b>${esc(d.配偶与家庭)}</div>` : ''}
          ${d.偶遇地点 ? `<div><b>偶遇地点：</b>${esc(d.偶遇地点)}（${esc(d.常去原因 || '')}）</div>` : ''}
          ${d.隐秘弱点与背景 ? `<div><b>背景与弱点：</b>${esc(d.隐秘弱点与背景)}</div>` : ''}
        </div>
        <div class="dp-row" style="margin-top:9px">
          <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(nm)}">${ico('archive')}档案库</button>
          <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(nm)}">${ico('userPlus')}加微信好友</button>
          <button class="dp-btn sm" data-act="intel-toggle-sync" data-name="${esc(nm)}">${d.同步正文 === false ? '开启正文同步' : '暂停同步'}</button>
          <button class="dp-btn sm" data-act="intel-gen-img" data-name="${esc(nm)}">${ico('image')}生图</button>
          <button class="dp-btn sm" data-act="intel-write-wb" data-name="${esc(nm)}">${ico('lorebook')}写世界书</button>
          <button class="dp-btn danger sm" data-act="intel-delete" data-name="${esc(nm)}">${ico('trash')}</button>
        </div>
      </div>`).join('')}
  `;
}

export async function buyCustomIntel(trackId, selectedRankIndices) {
  const track = INTEL_TRACKS.find(x => x.id === trackId) || INTEL_TRACKS[0];
  const sd = readMvuVars().stat_data;
  if (sd.主角.暗网点数 < track.cost) throw new Error(`暗网点不足（当前 ${sd.主角.暗网点数} 暗网点，需 ${track.cost} 暗网点）`);

  const rangeInfo = resolveRankRange(selectedRankIndices);
  const pickedRank = pick(rangeInfo.range);
  const { pools } = await refreshParsedWorldbook();
  const wbCtx = await getSelectedContextForAPI();
  const sk = rollFullSkeleton(pools, {
    forceForeign: track.id === 'foreign',
    origin: track.id === 'noble' ? '华族名门' : (track.id === 'career' ? '财阀官僚' : undefined)
  });

  const age = track.id === 'milf' ? `${35 + Math.floor(Math.random() * 11)}岁` : (track.id === 'campus' ? `${19 + Math.floor(Math.random() * 3)}岁` : `${21 + Math.floor(Math.random() * 10)}岁`);
  const cfg = loadConfig();
  const userPrompt = `定制赛道：${track.label}（${track.desc}）\n魔导阶级范围：${rangeInfo.label} -> 本次实抽：${pickedRank.full}\n实抽骨架：姓名:${sk.name}｜年龄:${age}｜血统:${sk.raceLabel}｜居住:${sk.residency}｜身材:${sk.body}｜意志:${sk.will}｜性格:${sk.personality}｜五官肌发:${sk.faceHair}｜日常穿搭:${sk.outfit}｜五维名器:${sk.meiki5d}｜NAI4.5基础标签:${sk.imgPromptHint}\n\n【已挂载世界书参考】\n${wbCtx.text.slice(0, 6000)}`;
  const raw = await callDarknetLLM(cfg.prompts.intel, userPrompt, { jsonMode: true });
  const data = extractJsonBlock(raw);
  if (!data) throw new Error('情报 API 未返回有效 JSON');

  const nai = sanitizeNai45Tags(data.生图英文提示词 || sk.imgPromptHint);
  const entry = {
    年龄: age,
    魔导阶级: pickedRank.full,
    赛道标签: data.赛道标签 || track.label,
    职业类别: track.cat,
    具体职业: data.具体职业 || track.label,
    血统人种: sk.raceLabel,
    身材体型: sk.body,
    意志等级: sk.will,
    性格: sk.personality,
    五官肌发: sk.faceHair,
    日常穿搭: sk.outfit,
    五维预备名器: sk.meiki5d,
    配偶与家庭: data.配偶与家庭 || '未公开',
    相关人员: Array.isArray(data.相关人员) ? data.相关人员 : [sk.name],
    偶遇地点: data.偶遇地点 || '新东京港区',
    常去原因: data.常去原因 || '',
    隐秘弱点与背景: data.隐秘弱点与背景 || '',
    YAML设定: data.YAML设定 || '',
    生图英文提示词: nai,
    同步正文: true
  };

  await writeMvuVars((d) => {
    d.主角.暗网点数 = Math.max(0, d.主角.暗网点数 - track.cost);
    d.暗网情报库[sk.name] = entry;
  });

  upsertCharacterArchive({
    name: sk.name,
    source: `情报错位定制(${track.label})`,
    role: entry.具体职业,
    rank: entry.魔导阶级,
    age: entry.年龄,
    raceLabel: sk.raceLabel,
    body: entry.身材体型,
    will: entry.意志等级,
    personality: entry.性格,
    faceHair: entry.五官肌发,
    outfit: entry.日常穿搭,
    meiki5d: entry.五维预备名器,
    routine: `${entry.偶遇地点}｜${entry.常去原因}`,
    weakness: entry.隐秘弱点与背景,
    rawYaml: entry.YAML设定 || '',
    naiPrompt: nai
  });

  if (Array.isArray(data.相关人员档案)) {
    for (const rp of data.相关人员档案) {
      if (rp && rp.姓名) {
        upsertCharacterArchive({
          name: rp.姓名,
          source: `情报关联人物(${sk.name}·${rp.关系 || '关联'})`,
          relation: `${sk.name}的${rp.关系 || '关联人物'}`,
          age: rp.年龄 || '',
          rank: rp.魔导阶级 || '',
          role: rp.身份职业 || '',
          faceHair: rp.外貌身材 || '',
          personality: rp.性格特点 || '',
          weakness: rp.隐秘弱点 || '',
          naiPrompt: sanitizeNai45Tags(rp.生图提示词 || '')
        });
      }
    }
  }
  return { name: sk.name, entry };
}

/* ==================== 3. 黑市商城 (Luxury Black Market — Auto-Sorted + Strict Inventory Sell Caps) ==================== */
export function renderMarketApp(ui) {
  const sd = readMvuVars().stat_data;
  const pts = sd.主角.暗网点数;
  const rep = sd.主角.暗网声望;
  const credits = sd.主角.魔导信用点;
  const rates = getRates(rep);
  const tab = ui.marketTab || 'shop';
  const catFilter = ui.marketCat || '全部';
  const cats = ['全部', '补给与催化', '情趣与调教', '高定全套礼盒', '通行与密档'];

  // Sort strictly: 1) Affordable & Unlocked FIRST -> 2) Unlocked but need more points -> 3) Rep locked LAST
  const sortedItems = MARKET_CATALOG
    .filter(it => catFilter === '全部' || it.cat === catFilter)
    .map(it => {
      const repOk = rep >= it.rep;
      const ptsOk = pts >= it.cost;
      const canBuy = repOk && ptsOk;
      const priority = canBuy ? 0 : (repOk ? 1 : 2);
      return { ...it, repOk, ptsOk, canBuy, priority };
    })
    .sort((a, b) => a.priority - b.priority || a.cost - b.cost);

  const bag = sd.主角.物品栏 || {};
  const rec = sd.主角.本周暗网记录 || {};

  return `
    <div class="dp-card gold">
      <div class="dp-hero-top">
        <div>
          <div class="dp-card-title" style="color:#fde68a">里·樱华黑市典藏阁</div>
          <div class="dp-sub">当前可立即购买物品已自动置顶排序</div>
        </div>
        <span class="dp-badge gold">${esc(rates.tokenName)}</span>
      </div>
      <div class="dp-hero-stats">
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">持有暗网点</div><div class="dp-mini-stat-v" style="color:#fde68a">${pts} 暗网点</div></div>
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">暗网声望</div><div class="dp-mini-stat-v" style="color:#fbcfe8">${rep}</div></div>
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">魔导信用点</div><div class="dp-mini-stat-v" style="color:#bae6fd">${credits}</div></div>
      </div>
    </div>

    <div class="dp-tabs">
      <button class="dp-tab ${tab === 'shop' ? 'active' : ''}" data-act="market-tab" data-val="shop">黑市典藏商品</button>
      <button class="dp-tab ${tab === 'sell' ? 'active' : ''}" data-act="market-tab" data-val="sell">特产变现 / 兑换</button>
      <button class="dp-tab ${tab === 'custom' ? 'active' : ''}" data-act="market-tab" data-val="custom">AI 定制私品</button>
    </div>

    ${tab === 'shop' ? `
      <div class="dp-chip-group" style="margin-bottom:10px">
        ${cats.map(c => `<button class="dp-chip ${catFilter === c ? 'active' : ''}" data-act="market-cat" data-val="${c}">${c}</button>`).join('')}
      </div>
      ${sortedItems.map(it => `
        <div class="dp-shop-item ${it.canBuy ? 'affordable' : (it.repOk ? '' : 'locked')}">
          <div class="dp-shop-top">
            <div style="min-width:0;flex:1">
              <div class="dp-row" style="gap:5px;margin-bottom:4px">
                <span class="dp-badge ${it.canBuy ? 'emerald' : (it.repOk ? 'gold' : 'danger')}">${it.canBuy ? '可直接购买' : (it.repOk ? '暗网点不足' : `需声望 ${it.rep}`)}</span>
                <span class="dp-badge">${esc(it.cat)}</span>
              </div>
              <div class="dp-card-title">${esc(it.name)}</div>
            </div>
            <div class="dp-shop-price">${it.cost} 暗网点</div>
          </div>
          <div class="dp-shop-desc">${esc(it.desc)}</div>
          <div class="dp-shop-foot">
            <span class="dp-sub">${it.rep > 0 ? `声望门槛：${it.rep}（当前 ${rep}）` : '无声望门槛'}</span>
            <button class="dp-btn ${it.canBuy ? 'gold' : ''} sm" data-act="market-buy" data-id="${it.id}" ${it.canBuy ? '' : 'disabled'}>
              ${it.canBuy ? `${ico('check')}支付 ${it.cost} 暗网点购买` : (it.repOk ? `还差 ${it.cost - pts} 暗网点` : `需声望 ${it.rep}`)}
            </button>
          </div>
        </div>`).join('')}
    ` : ''}

    ${tab === 'sell' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:4px">暗网特产寄售变现（严格核验背包真实库存）</div>
        <div class="dp-sub" style="margin-bottom:10px">仅当 MVU 物品栏中拥有对应采集战利品且未达本周寄售上限时才可变现，寄售将扣除对应背包物品。</div>
        ${SPECIALTY_SELL_RULES.map(rule => {
          const found = findMatchingBagItem(bag, rule.bagRe);
          const used = Number(rec[rule.repKey]) || 0;
          const capReached = used >= rule.maxWeek;
          const canSell = !!found && !capReached;
          return `
            <div class="dp-shop-item ${canSell ? 'affordable' : 'locked'}" style="margin-bottom:8px">
              <div class="dp-shop-top">
                <div>
                  <div class="dp-card-title">${esc(rule.label)}</div>
                  <div class="dp-sub">本周限额：${used}/${rule.maxWeek} · 背包库存：${found ? `<b style="color:#a7f3d0">${esc(found.key)} ×${found.qty}</b>` : '<span style="color:#fecdd3">0 件（请先在正文中获取）</span>'}</div>
                </div>
                <div class="dp-shop-price">+${rule.pts} 暗网点</div>
              </div>
              <div class="dp-shop-foot">
                <span class="dp-sub">${capReached ? '本周寄售额度已满' : (found ? '点击即扣除 1 件并入账暗网点' : '无可售实物')}</span>
                <button class="dp-btn ${canSell ? 'emerald' : ''} sm" data-act="market-sell" data-key="${rule.key}" ${canSell ? '' : 'disabled'}>
                  ${canSell ? `寄售 1 件 (+${rule.pts} 暗网点)` : (capReached ? '本周已达上限' : '背包无库存')}
                </button>
              </div>
            </div>`;
        }).join('')}
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">信用点 ↔ 暗网点 实时兑换</div>
        <div class="dp-sub" style="margin-bottom:10px">当前汇率：1 暗网点 兑 ${rates.rateOut} 信用点 ｜ ${rates.rateIn} 信用点 购 1 暗网点</div>
        <div class="dp-grid-2">
          <button class="dp-btn gold sm" data-act="market-ex-out" ${pts < 5 ? 'disabled' : ''}>5 暗网点 → ${rates.rateOut * 5} 信用点</button>
          <button class="dp-btn primary sm" data-act="market-ex-in" ${credits < rates.rateIn * 5 ? 'disabled' : ''}>${rates.rateIn * 5} 信用点 → 5 暗网点</button>
        </div>
      </div>
    ` : ''}

    ${tab === 'custom' ? `
      <div class="dp-card accent">
        <div class="dp-card-title" style="margin-bottom:6px">AI 定制专属暗网道具 / 高定礼盒</div>
        <div class="dp-field">
          <span class="dp-label">描述你想要的道具功能、情趣玩法或完整穿搭主题</span>
          <textarea class="dp-textarea" id="dp-custom-item-req" placeholder="例如：一套深酒红蕾丝旗袍配油亮过膝黑丝与真丝长手套，附带暗频震动扣..."></textarea>
        </div>
        <button class="dp-btn primary full" data-act="market-custom-gen">${ico('spark')}AI 锻造并报价上架</button>
      </div>
    ` : ''}
  `;
}

export async function buyMarketItem(id) {
  const it = MARKET_CATALOG.find(x => x.id === id);
  if (!it) throw new Error('商品不存在');
  const sd = readMvuVars().stat_data;
  if (sd.主角.暗网声望 < it.rep) throw new Error(`声望不足（需 ${it.rep}）`);
  if (sd.主角.暗网点数 < it.cost) throw new Error(`暗网点不足（需 ${it.cost} 暗网点）`);
  await writeMvuVars((d) => {
    d.主角.暗网点数 -= it.cost;
    const prev = d.主角.物品栏[it.name];
    if (typeof prev === 'number') d.主角.物品栏[it.name] = prev + 1;
    else if (prev && typeof prev === 'object') d.主角.物品栏[it.name] = { ...prev, 数量: (Number(prev.数量) || 1) + 1 };
    else d.主角.物品栏[it.name] = 1;
  });
  return it;
}

export async function sellSpecialtyItem(ruleKey) {
  const rule = SPECIALTY_SELL_RULES.find(r => r.key === ruleKey);
  if (!rule) throw new Error('未知特产类型');
  const sd = readMvuVars(true).stat_data;
  const used = Number(sd.主角.本周暗网记录[rule.repKey]) || 0;
  if (used >= rule.maxWeek) throw new Error(`本周「${rule.label}」寄售已达上限 (${rule.maxWeek}/${rule.maxWeek})`);
  const found = findMatchingBagItem(sd.主角.物品栏, rule.bagRe);
  if (!found) throw new Error(`背包内没有可寄售的「${rule.label}」，请先在正文收集战利品`);

  await writeMvuVars((d) => {
    const ok = consumeBagItem(d.主角.物品栏, found.key);
    if (!ok) throw new Error('扣除背包库存失败');
    d.主角.本周暗网记录[rule.repKey] = (Number(d.主角.本周暗网记录[rule.repKey]) || 0) + 1;
    d.主角.暗网点数 += rule.pts;
  });
  return { itemName: found.key, pts: rule.pts };
}

export async function apiGenerateCustomItem(reqText) {
  const cfg = loadConfig();
  const raw = await callDarknetLLM(cfg.prompts.customItem, `玩家定制需求：${reqText}`, { jsonMode: true });
  const item = extractJsonBlock(raw);
  if (!item || !item.名称) throw new Error('未能解析定制商品 JSON');
  const cost = Math.max(4, Number(item.定价点数) || 12);
  const sd = readMvuVars().stat_data;
  if (sd.主角.暗网点数 < cost) throw new Error(`定制报价 ${cost} 暗网点，当前仅 ${sd.主角.暗网点数} 暗网点`);
  await writeMvuVars((d) => {
    d.主角.暗网点数 -= cost;
    d.主角.物品栏[item.名称] = 1;
  });
  return { ...item, cost };
}

/* ==================== 4. 秘密拍卖会 (Secret Auction) ==================== */
export function renderAuctionApp() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const items = st.auctionItems || [];
  return `
    <div class="dp-card gold">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title" style="color:#fde68a">里·樱华深夜绝密拍卖场</div>
          <div class="dp-sub">持有 <b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b> · 限量孤品/把柄/名门私密契约竞拍</div>
        </div>
      </div>
      <button class="dp-btn gold full" data-act="auction-refresh">${ico('spark')}开启新一轮深夜拍品目录</button>
    </div>
    ${items.length === 0 ? `<div class="dp-empty">拍卖场尚未开拍，点击上方按钮生成本场绝密拍品</div>` : items.map(it => `
      <div class="dp-shop-item ${it.sold ? 'locked' : 'affordable'}">
        <div class="dp-shop-top">
          <div style="min-width:0;flex:1 1 170px">
            <div class="dp-card-title">${esc(it.name)}</div>
            <div class="dp-sub">当前叫价人：${esc(it.bidder || '暗网匿名席位')}</div>
          </div>
          <div class="dp-shop-price">${it.price} 暗网点</div>
        </div>
        <div class="dp-shop-desc">${esc(it.desc)}</div>
        <div class="dp-shop-foot">
          <span class="dp-badge ${it.sold ? 'emerald' : 'gold'}">${it.sold ? '已成交落槌' : '竞价中'}</span>
          ${it.sold ? '' : `
            <div class="dp-row">
              <button class="dp-btn sm" data-act="auction-bid" data-id="${it.id}" data-inc="3">加价 +3 暗网点</button>
              <button class="dp-btn gold sm" data-act="auction-buyout" data-id="${it.id}">一口价 ${it.price + 6} 暗网点拿下</button>
            </div>`}
        </div>
      </div>`).join('')}
  `;
}

export async function apiRefreshAuction() {
  const { pools } = await refreshParsedWorldbook();
  const s1 = rollFullSkeleton(pools), s2 = rollFullSkeleton(pools, { forceForeign: true });
  const cfg = loadConfig();
  const raw = await callDarknetLLM(
    '你是里·樱华深夜地下拍卖官。请生成 3 件高张力拍卖孤品（如名门大小姐加密私照原盘、三阶魔导士暗频奴役契约、异域超模定制高定丝袜套盒），严格返回JSON：{"拍品":[{"名称":"...","起拍点数":14,"描述":"70~120字详情"}]}',
    `本场可关联参考目标：${s1.name}（${s1.body}）、${s2.name}（${s2.raceLabel}，${s2.body}）`,
    { jsonMode: true }
  );
  const parsed = extractJsonBlock(raw);
  const arr = Array.isArray(parsed?.拍品) ? parsed.拍品 : [];
  if (!arr.length) throw new Error('未能解析拍品列表');
  const st = loadPhoneState();
  st.auctionItems = arr.map((x, idx) => ({
    id: 'auc_' + Date.now() + '_' + idx,
    name: x.名称 || `绝密孤品 #${idx + 1}`,
    price: Math.max(8, Number(x.起拍点数) || 14),
    desc: x.描述 || '',
    bidder: '暗网匿名买家',
    sold: false
  }));
  savePhoneState(st);
  return st.auctionItems;
}

export async function writeIntelToWorldbook(name) {
  const sd = readMvuVars().stat_data;
  const info = sd.暗网情报库 && sd.暗网情报库[name];
  if (!info) throw new Error('未找到该情报档案');
  const cfg = loadConfig();
  const book = cfg.editBook || cfg.selectedBook;
  if (!book) throw new Error('请先在「世界书工坊」选定目标写入世界书');
  const content = (info.YAML设定 && String(info.YAML设定).includes('Basic_Info'))
    ? String(info.YAML设定).trim()
    : String(await callDarknetLLM(cfg.prompts.loreWriteChar, `人物姓名：${name}\n完整情报：${JSON.stringify(info, null, 2)}`, { jsonMode: false, maxTokens: 3600 })).trim();
  return applyWorldbookOps(book, [{ action: 'create', comment: `角色/${name}/基础信息`, key: [name], constant: false, content }]);
}

export async function generateIntelPortrait(name) {
  const sd = readMvuVars().stat_data;
  const info = sd.暗网情报库 && sd.暗网情报库[name];
  const st = loadPhoneState();
  const arc = st.characterArchive[name];
  const prompt = sanitizeNai45Tags((info && info.生图英文提示词) || (arc && arc.naiPrompt) || '1girl, solo, very aesthetic, masterpiece, no text, anime style, stockings, long gloves');
  const res = await generateViaChatu8(prompt, { target: name, tag: '人物档案立绘' });
  if (res && res.id) {
    upsertCharacterArchive({ name, avatarId: res.id, photoIds: [res.id], naiPrompt: prompt });
  }
  return res;
}
