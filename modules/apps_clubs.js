// Club Hub & MVU Sync Module: Built-in + Custom Clubs, API Rich Club Lore & Activity Generator, Selectable Club Activities, EJS Member Draw & NAI4.5 Portraits

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, upsertCharacterArchive, pushPendingMainEvent, getCachedImageUrl
} from './storage.js';
import { readMvuVars, writeMvuVars } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import {
  refreshParsedWorldbook, rollFullSkeleton, buildNai45Prompt, applyRaceWeightsToPrompt
} from './worldbook.js';
import { generateViaChatu8 } from './chatu8.js';
import { collectUnifiedCharacters, saveCharacterMedia, avatarHtml } from './apps_archive.js';

export const WORLDBOOK_CLUBS = [
  // 特殊管理组织
  { name: '大学部学生会', kind: '管理组织', faction: '学院顶层自治中枢', desc: '白金真理塔中枢，统筹全校社团预算审批、跨区通行条与高阶权限。', match: /大学部学生会|学生会中枢|学生会长|会计|书记|莉音|诺亚/ },
  { name: '高中部学生会', kind: '管理组织', faction: '高中部自治机构', desc: '管理二层高中部学区社团事务与三科生日常纪律，从属大学部学生会。', match: /高中部学生会|高中学生会|学生会干事/ },
  { name: '圣樱风纪纠察队', kind: '学院武装', faction: '学院治安特务局', desc: '拥有校内执法、搜身与扣押违纪学生实权的武装风纪机构。', match: /风纪|纠察|治安|秩序|防暴|审讯|裁决|处刑|特派女官|千鹤|朱鸢|普丽瓦蒂|梅登/ },
  { name: '学园特务预备科', kind: '学院武装', faction: '学院特务局直属', desc: '执行机密监听、反渗透与异常魔核镇压的半隐秘特务预备部门。', match: /特务|特勤|暗杀|特工|隐匿|伊芙琳|谍报/ },
  // 四大公会分支
  { name: '黑曜牙狩猎部', kind: '主要社团', faction: '公会分支·黑曜牙', desc: '四大公会直属狩猎人才孵化器，主打迷宫讨伐与高强度实战考核，资源极丰。', match: /黑曜牙|狩猎|猎兵|佣兵|波可娜/ },
  { name: '绯红断罪武斗部', kind: '主要社团', faction: '公会分支·绯红断罪', desc: '崇尚正面近战与阶级决斗的武斗社团，经常包揽星穹皇家决斗圣殿高赔率席位。', match: /绯红断罪|武斗|剑道|剑圣|骑士|决斗|擂台|摔跤|尼希利斯塔|特拉法尔加/ },
  { name: '苍穹猎兵侦察社', kind: '主要社团', faction: '公会分支·苍穹猎兵', desc: '擅长高机动侦察、地下城情报测绘与游击突袭，女生战服贴身轻便。', match: /苍穹|侦察|游击|斥候|反舌鸟|情报交易|薇薇安/ },
  { name: '深渊掠夺者攻略研', kind: '主要社团', faction: '公会分支·深渊掠夺者', desc: '专攻樱狱中深层秘宝解析与高阶魔物生态，内部淘汰与等级压迫极为残酷。', match: /深渊|掠夺|攻略|越狱|地下隧道|坎西|吉尔提/ },
  // 政府与财团
  { name: '内阁魔导青年预备团', kind: '主要社团', faction: '政府直属官僚系', desc: '名门千金与未来内阁高官跳板，极其讲究礼教表象与暗面利益交换。', match: /内阁|总务|官僚|名门|华族|外交|皇室|皇家/ },
  { name: '公安迷宫治安协助部', kind: '主要社团', faction: '政府直属公安系', desc: '公安魔导调查局驻校对接分支，负责迷宫秩序与危险违禁魔导品追查。', match: /公安|迷宫治安|调查局|虚狩|刑侦/ },
  { name: '天羽重工魔导工学社', kind: '主要社团', faction: '财团赞助·天羽重工', desc: '经费极其充裕的 CAD 军工研发社团，常暗中招募 F 级调校师充当回路测试伙伴。', match: /天羽|魔导工学|CAD|重工|工程|技师|机械|测试/ },
  { name: '神代制药炼金部', kind: '主要社团', faction: '财团赞助·神代制药', desc: '坐拥全玻璃恒温魔药温室，专注催情/强化/魔核调和药剂研发的超级氪金社团。', match: /神代|炼金|制药|药剂|医务|医疗|校医|心理抚慰/ },
  // 学院特色与独立社团
  { name: '圣樱演艺与声乐偶像社', kind: '主要社团', faction: '学院演艺文化系', desc: '承办星樱透明T台礼装大秀与国民偶像巡演，高叉战服与地下暗拍流言频出。', match: /演艺|声乐|偶像|舞台|歌姬|节拍|兔女郎|耀嘉音|布兰儿|沃纶姆/ },
  { name: '古典礼仪与家政茶道社', kind: '主要社团', faction: '名门沙龙与家政系', desc: '维多利亚家政与和风茶道礼仪交汇之处，白丝女仆装与和服下藏着极致反差。', match: /礼仪|家政|女仆|茶道|茶艺|占星|预兆|亚历山德丽娜|桃乐丝/ },
  { name: '无名迷宫互助会', kind: '主要社团', faction: '无背景独立社团', desc: '二科与三科生自发抱团取暖的独立社团，常遭大社团挤压经费，急需强力核心翻盘。', match: /互助会|无名|自由探索|更生班|杂草/ },
  // 兴趣社团（最多2个）
  { name: '水泳部', kind: '兴趣社团', faction: '学院体育系', desc: '高叉竞技泳衣贴合湿润肉体，室内恒温泳池与更衣室向来是高发禁断场所。', match: /水泳|游泳|泳装/ },
  { name: '弓道部', kind: '兴趣社团', faction: '传统武道系', desc: '露肩和服弓道服拉弓时完美绷紧巨乳弧度，讲究极致的呼吸控制与克制。', match: /弓道/ },
  { name: '轻音部', kind: '兴趣社团', faction: '文艺兴趣系', desc: '隔音极佳的独立练习室与课后乐器合奏，是绝佳的校内私密约会掩护点。', match: /轻音|音乐|乐队/ },
  { name: '料理与烘焙点心会', kind: '兴趣社团', faction: '生活兴趣系', desc: '围裙下穿着极薄丝袜的少女们亲手制作便当与甜点，充满人妻感与私房香气。', match: /料理|烘焙|点心|甜点|家政清洁/ },
  { name: '动漫与硬核网游社', kind: '兴趣社团', faction: '隐蔽兴趣系', desc: '表面宅系交流，实则集结了不少伪装身份的反差高冷御姐深夜开黑。', match: /动漫|网游|游戏|涂鸦|摄影/ },
  { name: '田径与足球部', kind: '兴趣社团', faction: '学院体育系', desc: '汗水淋漓的紧身运动短裤与赛后 CAD 肌群排酸拉伸区的绝佳据点。', match: /田径|足球|体育/ }
];

function getAllClubDefs() {
  const st = loadPhoneState();
  const custom = Array.isArray(st.customClubs) ? st.customClubs : [];
  const merged = [...WORLDBOOK_CLUBS];
  for (const c of custom) {
    if (!c || !c.name) continue;
    const idx = merged.findIndex(x => x.name === c.name);
    const entry = {
      name: c.name,
      kind: c.kind === '兴趣社团' ? '兴趣社团' : '主要社团',
      faction: c.faction || '玩家自创社团',
      desc: c.desc || '玩家自定义创建的专属社团。',
      isCustom: true,
      match: new RegExp(c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    };
    if (idx >= 0) merged[idx] = { ...merged[idx], ...entry };
    else merged.unshift(entry);
  }
  return merged;
}

function findCharMatchingClubs(ch, defs) {
  const hay = `${ch.role || ''} ${ch.source || ''} ${ch.routine || ''} ${ch.name || ''}`;
  const hits = [];
  for (const club of defs) {
    if (club.match && club.match.test(hay)) hits.push(club.name);
  }
  return hits;
}

export function getClubCatalogWithMembers() {
  const st = loadPhoneState();
  const sd = readMvuVars().stat_data;
  const mvuClub = sd.社团?.主社团 || {};
  const allChars = collectUnifiedCharacters();
  const charByName = new Map(allChars.map(c => [c.name, c]));
  const defs = getAllClubDefs();

  return defs.map(club => {
    const map = new Map();
    for (const c of allChars) {
      if (findCharMatchingClubs(c, defs).includes(club.name)) {
        const isTeacher = /老师|教师|教官|教授|顾问|校医|女仆长|大宗师|掌门|大臣|理事/.test(c.role || '');
        map.set(c.name, { ...c, clubRole: isTeacher ? '部活顾问/特聘导师' : '社团成员', isTeacher });
      }
    }
    const extra = Array.isArray(st.clubRoster?.[club.name]) ? st.clubRoster[club.name] : [];
    for (const row of extra) {
      const base = charByName.get(row.name) || {};
      map.set(row.name, {
        name: row.name,
        rank: row.rank || base.rank || '二阶魔导士',
        role: row.role || base.role || club.name,
        body: row.body || base.body || '',
        avatarId: base.avatarId || row.avatarId || '',
        naiPrompt: base.naiPrompt || row.naiPrompt || '',
        isMvuLive: !!base.isMvuLive,
        isWorldbookFixed: !!base.isWorldbookFixed,
        clubRole: row.isTeacher ? '部活顾问(成年女教师)' : (row.clubRole || '社团新进女成员'),
        isTeacher: !!row.isTeacher
      });
    }
    if (mvuClub.名称 && mvuClub.名称 === club.name && Array.isArray(mvuClub.核心成员)) {
      for (const nm of mvuClub.核心成员) {
        if (!nm) continue;
        const base = charByName.get(nm) || {};
        if (!map.has(nm)) {
          map.set(nm, {
            name: nm,
            rank: base.rank || 'MVU在册',
            role: base.role || `${club.name}核心成员`,
            body: base.body || '',
            avatarId: base.avatarId || '',
            naiPrompt: base.naiPrompt || '',
            isMvuLive: !!base.isMvuLive,
            clubRole: '核心成员(MVU)',
            isTeacher: false
          });
        }
      }
    }
    const lore = st.clubLoreMap?.[club.name] || null;
    return { ...club, members: [...map.values()], lore };
  });
}

export function renderClubsApp(ui) {
  const sd = readMvuVars().stat_data;
  const clubState = sd.社团 || {};
  const mainClub = clubState.主社团 || {};
  const interestClubs = clubState.兴趣社团 && typeof clubState.兴趣社团 === 'object' ? clubState.兴趣社团 : {};
  const invites = clubState.外社邀约 && typeof clubState.外社邀约 === 'object' ? clubState.外社邀约 : {};
  const tab = ui.clubTab || 'my'; // 'my' | 'dir' | 'create'
  const catalog = getClubCatalogWithMembers();
  const selectedClubName = ui.activeClub || mainClub.名称 || catalog[0].name;
  const activeClubObj = catalog.find(c => c.name === selectedClubName) || catalog[0];
  const filterCat = ui.clubCat || '全部';
  const filteredCatalog = filterCat === '全部' ? catalog : catalog.filter(c => c.kind === filterCat || (filterCat === '自创社团' && c.isCustom));
  const lore = activeClubObj?.lore || null;

  return `
    <div class="dp-tabs dp-tabs-wrap">
      <button class="dp-tab ${tab === 'my' ? 'active' : ''}" data-act="club-tab" data-tab="my">我的社团 & MVU</button>
      <button class="dp-tab ${tab === 'dir' ? 'active' : ''}" data-act="club-tab" data-tab="dir">社团详情与活动 (${catalog.length})</button>
      <button class="dp-tab ${tab === 'create' ? 'active' : ''}" data-act="club-tab" data-tab="create">自创社团</button>
    </div>

    ${tab === 'my' ? `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div style="min-width:0;flex:1">
            <div class="dp-card-title">圣樱院个人社团中枢（直连 MVU 状态栏）</div>
            <div class="dp-sub">每人限 <b>1 个主要社团 + 2 个兴趣社团</b>，支持点击社团查看完整设定、API 生成活动日程并直接选择参加。</div>
          </div>
          <span class="dp-badge ${mainClub.名称 ? 'emerald' : 'gold'}" style="flex:0 0 auto">${mainClub.名称 ? '已入社' : '待入社'}</span>
        </div>
        <div class="dp-kv" style="margin-top:8px">
          <div><b>主社团：</b>${esc(mainClub.名称 || '暂未加入主要社团')} ${mainClub.派系 ? `· ${esc(mainClub.派系)}` : ''} ${mainClub.评级 ? `<span class="dp-badge gold">${esc(mainClub.评级)}</span>` : ''}</div>
          <div><b>主角职务：</b>${esc(mainClub.主角职务 || '待定')}</div>
          <div><b>部活安排：</b>${esc(mainClub.部活安排 || '暂无安排')}</div>
          <div><b>对抗赛动态：</b>${esc(mainClub.对抗赛动态 || '暂无近期对抗赛')}</div>
          <div><b>核心成员：</b>${Array.isArray(mainClub.核心成员) && mainClub.核心成员.length ? esc(mainClub.核心成员.join('、')) : '暂无'}</div>
        </div>
        <div class="dp-grid-2" style="margin-top:8px">
          <button class="dp-btn primary sm full" data-act="club-open-detail" data-club="${esc(mainClub.名称 || selectedClubName)}">${ico('users')}查看社团设定与活动 (${activeClubObj.members.length}人)</button>
          <button class="dp-btn gold sm full" data-act="club-secret-meet" data-club="${esc(mainClub.名称 || selectedClubName)}">${ico('flame')}申请深夜部活秘会</button>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">编辑并同步 MVU 主社团状态</div>
        <div class="dp-field">
          <span class="dp-label">选择主社团（含自定义主社团，保存后直接写入 MVU）</span>
          <select class="dp-select" id="dp-club-main-name">
            <option value="">-- 暂不加入主社团 --</option>
            ${catalog.filter(c => c.kind !== '兴趣社团').map(c => `<option value="${esc(c.name)}" ${mainClub.名称 === c.name ? 'selected' : ''}>${esc(c.name)}${c.isCustom ? ' [自创]' : ''}（${esc(c.faction)} · ${c.members.length}人）</option>`).join('')}
          </select>
        </div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">主角职务</span><input class="dp-input" id="dp-club-role" value="${esc(mainClub.主角职务 || '')}" placeholder="如：特聘CAD回路技师/副部长"></div>
          <div class="dp-field"><span class="dp-label">社团评级</span><input class="dp-input" id="dp-club-grade" value="${esc(mainClub.评级 || 'B级')}" placeholder="S / A / B / C"></div>
        </div>
        <div class="dp-field"><span class="dp-label">部活安排</span><input class="dp-input" id="dp-club-schedule" value="${esc(mainClub.部活安排 || '')}" placeholder="如：周三周五放学后调校工房实测"></div>
        <div class="dp-field"><span class="dp-label">对抗赛动态</span><input class="dp-input" id="dp-club-match" value="${esc(mainClub.对抗赛动态 || '')}" placeholder="如：正在备战下周对阵风纪纠察队的3v3"></div>
        <button class="dp-btn emerald full" data-act="club-save-mvu">保存社团设定并同步写入 MVU 状态栏</button>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">兴趣社团（最多同时参加 2 个，当前 ${Object.keys(interestClubs).length}/2 · 点击右侧「详情」查看设定）</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${catalog.filter(c => c.kind === '兴趣社团').map(c => {
            const on = !!interestClubs[c.name];
            return `
              <div class="dp-row" style="justify-content:space-between;padding:6px 8px;border-radius:10px;background:#0e1018;border:1px solid var(--dp-line)">
                <div style="min-width:0;flex:1">
                  <div style="font-size:12.5px;font-weight:700;color:${on ? '#a7f3d0' : 'var(--dp-text-0)'}">${on ? '✓ ' : ''}${esc(c.name)} ${c.isCustom ? '<span class="dp-badge violet">自创</span>' : ''} ${c.lore ? '<span class="dp-badge gold">已生成设定</span>' : ''}</div>
                  ${on ? `<div class="dp-sub">${esc(interestClubs[c.name])}</div>` : `<div class="dp-sub">${esc(c.desc.slice(0, 40))}...</div>`}
                </div>
                <div class="dp-row" style="gap:4px;flex:0 0 auto">
                  <button class="dp-btn sm" data-act="club-open-detail" data-club="${esc(c.name)}">详情/活动</button>
                  <button class="dp-btn ${on ? 'emerald' : 'primary'} sm" data-act="club-toggle-interest" data-club="${esc(c.name)}">${on ? '退出' : '参加'}</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>

      ${Object.keys(invites).length ? `
        <div class="dp-card gold">
          <div class="dp-card-title" style="color:#fde68a;margin-bottom:6px">外社挖角与特别邀约</div>
          ${Object.entries(invites).map(([k, v]) => `
            <div class="dp-kv" style="margin-top:5px">
              <div><b>${esc(k)}：</b>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</div>
              <div class="dp-row" style="margin-top:5px">
                <button class="dp-btn emerald sm" data-act="club-accept-invite" data-club="${esc(k)}">接受转社</button>
                <button class="dp-btn sm" data-act="club-reject-invite" data-club="${esc(k)}">婉拒移除</button>
              </div>
            </div>`).join('')}
        </div>` : ''}
    ` : ''}

    ${tab === 'dir' ? `
      <div class="dp-card accent">
        <div class="dp-card-title">圣樱院社团名录、完整设定与部活选择（${activeClubObj.name}）</div>
        <div class="dp-sub" style="margin-top:3px">点击切换任意主社团或兴趣社团，可由 API 生成完整社团理念/待遇/平时周末安排/独有设定与可选活动！</div>
        <div class="dp-chip-group" style="margin-top:7px">
          ${['全部', '管理组织', '学院武装', '主要社团', '兴趣社团', '自创社团'].map(cat => `
            <button class="dp-chip ${filterCat === cat ? 'active' : ''}" data-act="club-cat" data-cat="${cat}">${cat}</button>
          `).join('')}
        </div>
        <div class="dp-field" style="margin-top:8px;margin-bottom:0">
          <span class="dp-label">切换查看社团（${filteredCatalog.length} 个）</span>
          <select class="dp-select" id="dp-club-select-dir">
            ${filteredCatalog.map(c => `<option value="${esc(c.name)}" ${c.name === activeClubObj.name ? 'selected' : ''}>[${esc(c.kind)}] ${esc(c.name)}${c.lore ? ' ★' : ''} (${c.members.length}人)</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="dp-card gold">
        <div class="dp-card-head">
          <div style="min-width:0;flex:1">
            <div class="dp-card-title" style="color:#fde68a">${esc(activeClubObj.name)} ${activeClubObj.isCustom ? '<span class="dp-badge violet">自创社团</span>' : ''}</div>
            <div class="dp-sub">${esc(activeClubObj.kind)} · ${esc(activeClubObj.faction)}</div>
          </div>
          <div class="dp-row" style="gap:5px;flex:0 0 auto">
            ${activeClubObj.kind !== '兴趣社团'
              ? `<button class="dp-btn emerald sm" data-act="club-join-main" data-club="${esc(activeClubObj.name)}">${mainClub.名称 === activeClubObj.name ? '✓ 当前主社团' : '设为主社团'}</button>`
              : `<button class="dp-btn emerald sm" data-act="club-toggle-interest" data-club="${esc(activeClubObj.name)}">${interestClubs[activeClubObj.name] ? '✓ 已参加' : '加入兴趣社'}</button>`}
            ${activeClubObj.isCustom ? `<button class="dp-btn danger sm" data-act="club-del-custom" data-club="${esc(activeClubObj.name)}">${ico('trash')}</button>` : ''}
          </div>
        </div>
        <div class="dp-body-txt" style="margin:6px 0 9px">${esc(activeClubObj.desc)}</div>

        <div class="dp-kv" style="margin-bottom:9px;border-color:rgba(234,182,118,0.32)">
          <div class="dp-card-title" style="font-size:12.5px;color:#fde68a;margin-bottom:5px">API 定制社团深度设定与活动</div>
          <div class="dp-wc-input-row">
            <input class="dp-input" id="dp-club-lore-hint" placeholder="可选补充方向（如：周末秘密温泉合宿、双修调校福利）">
            <button class="dp-btn primary sm" data-act="club-gen-lore" data-club="${esc(activeClubObj.name)}">${ico('spark')}${lore ? '重生成设定' : '生成设定'}</button>
          </div>
          ${lore ? `
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:5px">
              <div><b>社团理念与宗旨：</b>${esc(lore.社团理念)}</div>
              <div><b>平时部活安排：</b>${esc(lore.平时安排)}</div>
              <div><b>周末/假日安排：</b>${esc(lore.周末安排)}</div>
              <div><b>成员待遇与福利：</b>${esc(lore.成员待遇)}</div>
              <div style="color:#f9a8d4"><b>独有潜规则与暗面：</b>${esc(lore.独有潜规则)}</div>
            </div>
          ` : `<div class="dp-sub" style="margin-top:6px">尚未生成该社团的深度设定与可选活动，点击上方「生成设定」即可一键补全！</div>`}
        </div>

        ${lore && Array.isArray(lore.活动列表) && lore.活动列表.length ? `
          <div style="margin-bottom:10px">
            <div class="dp-card-title" style="font-size:13px;color:#a7f3d0;margin-bottom:6px">可选社团活动列表（点击直接选择并同步至 MVU & 正文）</div>
            ${lore.活动列表.map((actItem, idx) => `
              <div class="dp-kv" style="margin-top:6px;border-color:rgba(52,211,153,0.32)">
                <div class="dp-row" style="justify-content:space-between">
                  <b style="color:#a7f3d0">${esc(actItem.活动名)}</b>
                  <span class="dp-badge cyan">${esc(actItem.时段 || '日常')} · ${esc(actItem.地点 || '部活室')}</span>
                </div>
                <div class="dp-sub" style="margin:4px 0;color:var(--dp-text-1)">${esc(actItem.内容详情)}</div>
                <div class="dp-row" style="justify-content:space-between;margin-top:5px">
                  <span class="dp-sub" style="color:#fde68a">预期收益：${esc(actItem.收益 || '好感与熟练度提升')}</span>
                  <button class="dp-btn emerald sm" data-act="club-pick-activity" data-club="${esc(activeClubObj.name)}" data-idx="${idx}">${ico('check')}选择参加此活动</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="dp-grid-2">
          <button class="dp-btn primary sm full" data-act="club-draw-ejs" data-club="${esc(activeClubObj.name)}" data-kind="teacher">${ico('plus')}EJS 抽取女顾问老师</button>
          <button class="dp-btn gold sm full" data-act="club-draw-ejs" data-club="${esc(activeClubObj.name)}" data-kind="member">${ico('plus')}EJS 抽取社团女成员</button>
        </div>
      </div>

      ${activeClubObj.members.length === 0 ? `<div class="dp-empty">该社团暂无收录角色，点击上方「EJS 抽取女顾问老师 / 社团女成员」即可立刻生成并入库！</div>` : activeClubObj.members.map(m => {
        const hasImg = !!(m.avatarId && getCachedImageUrl(m.avatarId));
        return `
        <div class="dp-card">
          <div class="dp-row" style="gap:10px;align-items:center">
            <div ${hasImg ? `style="cursor:pointer;flex:0 0 auto" data-act="open-lightbox" data-gallery="archive" data-char="${esc(m.name)}" data-img-id="${esc(m.avatarId)}"` : 'style="flex:0 0 auto"'}>
              ${avatarHtml(m.name, m.avatarId, 'lg')}
            </div>
            <div style="min-width:0;flex:1">
              <div class="dp-row" style="gap:5px;margin-bottom:3px">
                <span class="dp-badge ${m.isTeacher ? 'gold' : 'rose'}">${esc(m.clubRole)}</span>
                <span class="dp-badge cyan">${esc(m.rank)}</span>
                ${m.isMvuLive ? `<span class="dp-badge emerald">MVU在册</span>` : ''}
              </div>
              <div class="dp-card-title">${esc(m.name)}</div>
              <div class="dp-sub">${esc(m.role)}${m.body ? ` · ${esc(m.body)}` : ''}</div>
            </div>
          </div>
          <div class="dp-row" style="margin-top:8px">
            <button class="dp-btn sm" data-act="archive-open-char" data-from="clubs" data-name="${esc(m.name)}">${ico('archive')}查看设定</button>
            <button class="dp-btn primary sm" data-act="club-gen-img" data-name="${esc(m.name)}">${ico('image')}${hasImg ? '重绘立绘' : 'NAI 生图'}</button>
            <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="char-avatar" data-name="${esc(m.name)}">${ico('vault')}相册换头像</button>
            <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(m.name)}">${ico('chat')}加微信</button>
            <button class="dp-btn sm" data-act="cad-jump" data-name="${esc(m.name)}">${ico('zap')}遥控</button>
          </div>
        </div>`;
      }).join('')}
    ` : ''}

    ${tab === 'create' ? `
      <div class="dp-card accent">
        <div class="dp-card-title" style="margin-bottom:4px">自定义创建专属社团（主社团 / 兴趣社团）</div>
        <div class="dp-sub" style="margin-bottom:10px">创建后可在「我的社团」设为当前主社团或参加兴趣社团，并支持立即用 API 生成完整理念、待遇、平时/周末安排及可选活动！</div>
        <div class="dp-field"><span class="dp-label">社团名称</span><input class="dp-input" id="dp-club-c-name" placeholder="如：白金丝袜品鉴研究部 / 星樱夜间温泉同好会"></div>
        <div class="dp-grid-2">
          <div class="dp-field">
            <span class="dp-label">社团类别</span>
            <select class="dp-select" id="dp-club-c-kind">
              <option value="主要社团">主要社团（计入主社团名额）</option>
              <option value="兴趣社团">兴趣社团（计入兴趣社团名额）</option>
            </select>
          </div>
          <div class="dp-field"><span class="dp-label">所属派系 / 赞助背景</span><input class="dp-input" id="dp-club-c-faction" placeholder="如：主角直属私密社团"></div>
        </div>
        <div class="dp-field"><span class="dp-label">社团简介与核心特色</span><textarea class="dp-textarea" id="dp-club-c-desc" style="min-height:86px" placeholder="写明表面活动与暗面特色，后续可继续用 API 扩展生成多种具体活动与成员待遇"></textarea></div>
        <button class="dp-btn emerald full" data-act="club-create-custom">${ico('plus')}创建社团并进入详情设定页</button>
      </div>
    ` : ''}
  `;
}

export function createCustomClub({ name, kind, faction, desc }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('请填写社团名称');
  const st = loadPhoneState();
  if (!Array.isArray(st.customClubs)) st.customClubs = [];
  const next = {
    name: cleanName,
    kind: kind === '兴趣社团' ? '兴趣社团' : '主要社团',
    faction: String(faction || '').trim() || '主角直属自定义社团',
    desc: String(desc || '').trim() || '玩家自定义建立的专属社团，支持招募顾问导师与成员并举办私密活动。'
  };
  const idx = st.customClubs.findIndex(c => c.name === cleanName);
  if (idx >= 0) st.customClubs[idx] = next;
  else st.customClubs.unshift(next);
  savePhoneState(st);
  return next;
}

export function deleteCustomClub(name) {
  const st = loadPhoneState();
  st.customClubs = (st.customClubs || []).filter(c => c.name !== name);
  if (st.clubLoreMap && st.clubLoreMap[name]) delete st.clubLoreMap[name];
  savePhoneState(st);
}

export async function apiGenerateClubLore(clubName, userHint = '') {
  const catalog = getClubCatalogWithMembers();
  const club = catalog.find(c => c.name === clubName);
  if (!club) throw new Error('未找到该社团');
  const cfg = loadConfig();
  const memberSummary = club.members.slice(0, 8).map(m => `${m.name}(${m.clubRole})`).join('、') || '待招募';
  const prompt = `社团名称：${club.name}\n类别：${club.kind}\n派系：${club.faction}\n基础简介：${club.desc}\n已知成员：${memberSummary}\n玩家补充设定要求：${userHint || '请生成丰富立体的日常+周末+暗面潜规则设定及3~5个可直接选择的社团活动'}`;
  const raw = await callDarknetLLM(cfg.prompts.clubLore, prompt, { jsonMode: true, maxTokens: 1800 });
  const parsed = extractJsonBlock(raw);
  if (!parsed || !parsed.社团理念) throw new Error('API 未能返回有效社团设定 JSON');
  const lore = {
    ts: Date.now(),
    社团理念: parsed.社团理念 || '',
    平时安排: parsed.平时安排 || '',
    周末安排: parsed.周末安排 || '',
    成员待遇: parsed.成员待遇 || '',
    独有潜规则: parsed.独有潜规则 || '',
    活动列表: Array.isArray(parsed.活动列表) ? parsed.活动列表 : []
  };
  const st = loadPhoneState();
  if (!st.clubLoreMap || typeof st.clubLoreMap !== 'object') st.clubLoreMap = {};
  st.clubLoreMap[clubName] = lore;
  savePhoneState(st);
  return lore;
}

export async function selectClubActivity(clubName, idx) {
  const st = loadPhoneState();
  const lore = st.clubLoreMap?.[clubName];
  const actItem = lore?.活动列表?.[idx];
  if (!actItem) throw new Error('未找到该活动条目');
  const catalog = getClubCatalogWithMembers();
  const club = catalog.find(c => c.name === clubName);
  const label = `【${actItem.时段 || '日常'}】${actItem.活动名}（${actItem.地点 || clubName}）：${actItem.内容详情 || ''}`;

  await writeMvuVars((d) => {
    if (!d.社团 || typeof d.社团 !== 'object') d.社团 = {};
    if (club?.kind === '兴趣社团') {
      if (!d.社团.兴趣社团 || typeof d.社团.兴趣社团 !== 'object') d.社团.兴趣社团 = {};
      d.社团.兴趣社团[clubName] = `${actItem.活动名}（${actItem.时段 || '日常'}·${actItem.地点 || '部活室'}）`;
    } else {
      if (!d.社团.主社团 || typeof d.社团.主社团 !== 'object') d.社团.主社团 = {};
      if (!d.社团.主社团.名称) {
        d.社团.主社团.名称 = clubName;
        d.社团.主社团.派系 = club?.faction || '圣樱院社团';
      }
      d.社团.主社团.部活安排 = `${actItem.活动名}（${actItem.时段 || '日常'}·${actItem.地点 || '部活室'}）`;
    }
    d.社团.近期选定活动 = `${clubName}｜${actItem.活动名}（${actItem.时段 || '日常'}·${actItem.地点 || '部活室'}）`;
  });

  pushPendingMainEvent(`社团活动参与·${clubName}`, `主角选定并参与了【${clubName}】的社团活动——${label}（预期收益：${actItem.收益 || '社团羁绊与能力提升'}）`);
  return actItem;
}

export async function saveClubToMvu(patch) {
  const catalog = getClubCatalogWithMembers();
  const obj = catalog.find(c => c.name === patch.name) || null;
  await writeMvuVars((d) => {
    if (!d.社团 || typeof d.社团 !== 'object') d.社团 = {};
    if (!patch.name) {
      d.社团.主社团 = { 名称: '', 派系: '', 评级: '', 主角职务: '', 部活安排: '', 对抗赛动态: '', 核心成员: [] };
      return;
    }
    const prev = d.社团.主社团 && typeof d.社团.主社团 === 'object' ? d.社团.主社团 : {};
    const autoMembers = obj ? obj.members.slice(0, 6).map(m => m.name) : [];
    const mergedMembers = [...new Set([...(Array.isArray(prev.核心成员) ? prev.核心成员 : []), ...autoMembers])].slice(0, 10);
    d.社团.主社团 = {
      名称: patch.name,
      派系: obj ? obj.faction : (prev.派系 || '圣樱院社团'),
      评级: patch.grade || prev.评级 || 'B级',
      主角职务: patch.role || prev.主角职务 || '部员',
      部活安排: patch.schedule || prev.部活安排 || '放学后常规部活',
      对抗赛动态: patch.match || prev.对抗赛动态 || '待定',
      核心成员: mergedMembers
    };
  });
  if (patch.name) {
    pushPendingMainEvent(`社团状态变更·${patch.name}`, `主角当前主社团更新为【${patch.name}】（职务：${patch.role || '部员'}，安排：${patch.schedule || '常规部活'}）。`);
  }
}

export async function toggleInterestClubMvu(clubName) {
  let added = false;
  await writeMvuVars((d) => {
    if (!d.社团 || typeof d.社团 !== 'object') d.社团 = {};
    if (!d.社团.兴趣社团 || typeof d.社团.兴趣社团 !== 'object') d.社团.兴趣社团 = {};
    if (d.社团.兴趣社团[clubName]) {
      delete d.社团.兴趣社团[clubName];
      added = false;
    } else {
      if (Object.keys(d.社团.兴趣社团).length >= 2) {
        throw new Error('世界书铁律：每人最多只能同时参加 2 个兴趣社团，请先取消一个！');
      }
      d.社团.兴趣社团[clubName] = '常规部活参与中（放学后兼顾）';
      added = true;
    }
  });
  return added;
}

export async function drawClubMemberEjs(clubName, kind = 'member') {
  const { pools } = await refreshParsedWorldbook();
  const isTeacher = kind === 'teacher';
  const sk = rollFullSkeleton(pools, {
    trackId: isTeacher ? 'milf' : 'campus',
    tier: isTeacher ? 'A' : 'B',
    extraScene: isTeacher
      ? 'private club advisor office, mature curvy teacher in tight blouse and sheer stockings, alluring authoritative gaze'
      : 'after school clubroom, student in sleek stockings and uniform skirt, leaning close with flustered expression'
  });
  const rank = isTeacher ? (Math.random() < 0.5 ? '三阶魔导士' : '二阶巅峰魔导士') : '二阶魔导士';
  const roleDesc = isTeacher
    ? `圣樱院成年女教师 · ${clubName} 部活顾问（${sk.identitySummary}）`
    : `${sk.identitySummary} · ${clubName} 核心成员`;
  const naiPrompt = buildNai45Prompt(
    sk,
    isTeacher
      ? 'private faculty advisor office, holding clipboard, sheer black pantyhose, mature curves'
      : 'after-school clubroom sunset glow, sheer stockings, teasing posture'
  );

  upsertCharacterArchive({
    name: sk.name,
    source: `社团抽取(${clubName})`,
    rank,
    age: sk.age,
    role: roleDesc,
    raceLabel: sk.raceLabel,
    body: sk.body,
    will: sk.will,
    personality: sk.personality,
    faceHair: sk.faceHair,
    outfit: sk.outfit,
    meiki5d: sk.meiki5d,
    routine: `${clubName}日常部活 / 顾问室值守`,
    naiPrompt
  });

  const st = loadPhoneState();
  if (!st.clubRoster || typeof st.clubRoster !== 'object') st.clubRoster = {};
  if (!Array.isArray(st.clubRoster[clubName])) st.clubRoster[clubName] = [];
  st.clubRoster[clubName].push({
    name: sk.name,
    rank,
    role: roleDesc,
    body: sk.body,
    isTeacher,
    clubRole: isTeacher ? '部活顾问(成年女教师)' : '社团女成员',
    naiPrompt
  });
  savePhoneState(st);

  const sd = readMvuVars().stat_data;
  if (sd.社团?.主社团?.名称 === clubName) {
    await writeMvuVars((d) => {
      if (!d.社团?.主社团) return;
      if (!Array.isArray(d.社团.主社团.核心成员)) d.社团.主社团.核心成员 = [];
      if (!d.社团.主社团.核心成员.includes(sk.name)) d.社团.主社团.核心成员.push(sk.name);
    });
  }
  return { name: sk.name, isTeacher, roleDesc };
}

export async function generateClubMemberImage(name) {
  const ch = collectUnifiedCharacters().find(c => c.name === name);
  const basePrompt = ch?.naiPrompt || '1girl, solo, very aesthetic, masterpiece, no text, school clubroom, sheer pantyhose, curvy volumetric figure';
  const prompt = applyRaceWeightsToPrompt(basePrompt, `${ch?.raceLabel || ''} ${ch?.faceHair || ''}`, name);
  // generateViaChatu8 already saves into IndexedDB and returns rec ({ id, dataUrl, ... })!
  const rec = await generateViaChatu8(prompt, { target: name, tag: '社团成员立绘' });
  if (rec && rec.id) saveCharacterMedia(name, rec.id, true);
  return rec;
}
