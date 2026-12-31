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

const DEFAULT_CLUB_LORE_PRESETS = {
  '水泳部': {
    社团理念: '以高导魔竞速泳装锤炼魔导呼吸与水中魔力传导效率。',
    平时安排: '周二、周四放学后恒温室内泳池水下魔导耐力训与更衣室 CAD 排酸检查。',
    周末安排: '周六上午跨校水上竞速交流赛，午后开放社员专属恒温汤池放松。',
    成员待遇: '免费配发高导魔极薄光面竞速死库水、独立恒温泳池晚间钥匙与护发香氛套装。',
    独有潜规则: '晚间清场后的恒温泳池与雾气更衣室严禁监控，部活顾问允许以「心肺/水压回路监测」名义开展一对一贴身留训。',
    活动列表: [
      { 活动名: '恒温泳池闭馆水下耐力留训', 时段: '放学后傍晚', 地点: '圣樱恒温室内泳池', 内容详情: '全员换穿高叉光面竞速泳衣测试水下魔导换气，借水中浮力贴身辅助核心肌群拉伸。', 收益: '亲密接触度提升 + 体能魔导契合度上升' },
      { 活动名: '泳池更衣室赛后 CAD 肌群排酸', 时段: '夜间部活', 地点: '水泳部专属更衣室', 内容详情: '以消除乳酸堆积名义，在蒸汽弥漫的更衣室为大汗淋漓的学姐/部员进行逐寸按压调校。', 收益: '解锁湿身泳装互动事件 + 好感/堕落双线推进' },
      { 活动名: '周末水上接力交流赛与温泉放松', 时段: '周末午后', 地点: '水泳馆与附属汤池', 内容详情: '代表水泳部出战学院水上友谊赛，赛后与部员及女顾问共赴内部汤池复盘。', 收益: '社团声望上升 + 暗网点/信用点补助' }
    ]
  },
  '弓道部': {
    社团理念: '屏息凝神、引弦控魔，在极端克制的和风礼法中激发精准魔导箭术。',
    平时安排: '周一、周三放学后古式和风道场列队引弓、单侧肌脱礼法练习与呼吸调息。',
    周末安排: '周日上午传统雅乐射礼演武与名门茶席交流。',
    成员待遇: '配发真丝极薄改良弓道服与高腰短袴、优先使用华族赞助古式道场。',
    独有潜规则: '开弓姿势矫正讲究贴身扶正肩背与呼吸节奏，越高冷克制的华族弓道美人越容易在静谧道场破防。',
    活动列表: [
      { 活动名: '古式道场一对一引弓姿势矫正', 时段: '放学后黄昏', 地点: '樱庭古式弓道场', 内容详情: '从背后环抱调整开弓肩线与呼吸，单侧肌脱和服下的紧绷曲线近在咫尺。', 收益: '华族系部员好感大幅提升 + 专注魔导加成' },
      { 活动名: '月夜静心冥想与魔导箭术合训', 时段: '深夜留训', 地点: '弓道部内室', 内容详情: '熄灯仅留纸灯笼微光，测试心率波动下的箭道稳定性，极易触发克制崩坏反差。', 收益: '解锁反差驯服剧情 + 正文同步触发' },
      { 活动名: '华族弓道茶席交流演武', 时段: '周末上午', 地点: '古风射礼庭院', 内容详情: '受邀观摩并参与名门弓道演武，结识高阶和风系千金与特聘女顾问。', 收益: '声望提升 + 结识新和风系角色机会' }
    ]
  },
  '轻音部': {
    社团理念: '以旋律共鸣魔导频率，用顶级隔音练团室打造学院最自由的声乐秘密基地。',
    平时安排: '周二、周五放学后隔音室合奏排练、声乐发声气息训练与器材维护。',
    周末安排: '周六晚间学园祭 Live 预演或地下 Livehouse 秘密专场。',
    成员待遇: '24 小时门禁卡直通完全隔音练团室、顶级声学 CAD 监听设备与私藏演出服库。',
    独有潜规则: '顶级隔音室内门反锁后外界听不见一丝声响，常被核心女主们当作放学后卸下假面、秘密约会的绝佳庇护所。',
    活动列表: [
      { 活动名: '隔音练团室双人声乐气息特训', 时段: '放学后傍晚', 地点: '轻音部 2 号隔音室', 内容详情: '反锁厚重隔音门，以横膈膜发声与心跳共鸣测试为名进行近距离贴身指导。', 收益: '快速拉近私密距离 + 解锁隔音室隐藏互动' },
      { 活动名: '星樱 Live 演出服试装与舞台彩排', 时段: '周六午后', 地点: '轻音部更衣彩排间', 内容详情: '协助部员挑选并试穿高开衩/网纱打歌服，亲自调整丝袜腿环与舞台走位。', 收益: '解锁偶像/舞台系穿搭联动 + 好感上升' },
      { 活动名: '深夜地下 Livehouse 秘密专场', 时段: '周末晚间', 地点: '商业街地下音乐厅', 内容详情: '随轻音部赴校外秘演，演出结束后在后台休息室庆祝。', 收益: '暗网声望与资金收益 + 触发后台事件' }
    ]
  },
  '料理与烘焙点心会': {
    社团理念: '融合炼金魔药火候与精致私房烘焙，制作兼具魔力恢复与催情余韵的高级点心。',
    平时安排: '周一、周四放学后家政教室烘焙试做、手冲红茶品鉴与围裙仪态练习。',
    周末安排: '周日下午名媛私房下午茶沙龙与特制魔导便当评比。',
    成员待遇: '无限享用顶级魔导食材与甜点、获赠部员亲手制作并附带体香的专属便当。',
    独有潜规则: '围裙下不穿胸罩的极薄针织与过膝丝袜已是默认规矩，试吃奶油/糖霜环节常演变成近距离喂食与私房调情。',
    活动列表: [
      { 活动名: '私房奶油甜点试吃与亲手喂食', 时段: '放学后午后', 地点: '圣樱家政烘焙室', 内容详情: '在香气氤氲的料理台前品尝刚出炉的魔导甜点，替沾到奶油的部员擦拭嘴角与锁骨。', 收益: '人妻感与依恋度飙升 + 魔力恢复补给' },
      { 活动名: '魔导秘方茶点研发留校实验', 时段: '傍晚留校', 地点: '烘焙部秘密储藏室', 内容详情: '调配带微醺助兴效果的高级花果茶点，邀请核心女成员或顾问老师闭门盲测。', 收益: '解锁微醺私房事件 + 好感/欲望双升' },
      { 活动名: '周末名媛下午茶沙龙招待会', 时段: '周末午后', 地点: '花园玻璃茶室', 内容详情: '作为特邀品鉴师出席甜点会沙龙，品评各色围裙丝袜美人的手艺。', 收益: '拓展人脉 + 获取名门好感' }
    ]
  },
  '动漫与硬核网游社': {
    社团理念: '白天伪装高冷精英，夜晚在全息对战舱与 Cosplay 试衣间彻底释放真实自我。',
    平时安排: '周三、周五放学后秘密活动室联机开黑、漫展道具制作与高还原 Cos 试穿。',
    周末安排: '周六通宵全息公会战或秘密摄影棚私拍交流会。',
    成员待遇: '免费使用顶配全息潜行舱、海量二次元高还原 Cosplay 服装借用与私拍棚使用权。',
    独有潜规则: '社团内卧虎藏龙，不少学生会/名门高冷御姐在此穿着大胆 Cos 装打赌输掉后甘愿接受「惩罚游戏」。',
    活动列表: [
      { 活动名: '秘密摄影棚二次元高还原 Cos 私拍', 时段: '放学后傍晚', 地点: '社团暗房摄影棚', 内容详情: '担任专属摄影师指导极薄女仆/兔女郎/魔法少女 Cos 摆拍，可自由指定诱人姿势。', 收益: '直接联动相册/衣柜 + 大幅解锁羞耻反差' },
      { 活动名: '全息联机输家惩罚赌局', 时段: '夜间部活', 地点: '网游社隔间', 内容详情: '与高冷御姐部员展开硬核 1v1 对决，落败方必须服从胜者的贴身指令或换装要求。', 收益: '触发高反差服从事件 + 堕落/好感推进' },
      { 活动名: '梦幻漫展前夜通宵赶工合宿', 时段: '周末夜间', 地点: '社团专属秘密据点', 内容详情: '通宵试穿漫展限定礼服与排练舞台互动，独处氛围拉满。', 收益: '社团羁绊暴涨 + 暗网情报线索' }
    ]
  },
  '田径与足球部': {
    社团理念: '突破肉体极限与魔导爆发速度，打造最具张力的汗水与曲线美学。',
    平时安排: '周一、周三、周五放学后操场冲刺实测、紧身战服爆发训与赛后肌肉拉伸。',
    周末安排: '周六上午院际田径/绿茵对抗赛与运动康复中心理疗。',
    成员待遇: '配发高弹透汗导魔运动短裤/背心、优先预约理疗拉伸室与高能运动补剂。',
    独有潜规则: '高强度训练后汗湿贴肤的紧身运动服下肌群极度敏感，赛后排酸按摩室向来是最容易突破防线的禁区。',
    活动列表: [
      { 活动名: '操场夕阳爆发冲刺与贴身压腿拉伸', 时段: '放学后黄昏', 地点: '圣樱标准田径场', 内容详情: '陪练高弹紧身队服部员完成冲刺考核，随后在草坪边进行深度开胯与腿部拉伸。', 收益: '健康肉感互动 + 好感度快速增长' },
      { 活动名: '康复理疗室赛后深度排酸按摩', 时段: '夜间部活', 地点: '体育馆理疗拉伸室', 内容详情: '用魔导精油为汗水淋漓、大口喘息的运动系美人松解腰臀与大腿内侧紧绷肌群。', 收益: '解锁运动汗湿高能互动 + 身体敏感度提升' },
      { 活动名: '周末学院绿茵/田径联合对抗赛', 时段: '周末上午', 地点: '主竞技运动场', 内容详情: '出任体能与 CAD 节律指导，带领女队员赢下校际交流赛并分享赛后庆功。', 收益: '声望奖励 + 团队信任度提升' }
    ]
  }
};

export function normalizeInterestClubEntry(clubName, rawVal, clubObj = null) {
  if (rawVal && typeof rawVal === 'object' && !Array.isArray(rawVal)) {
    return {
      名称: rawVal.名称 || clubName,
      派系: rawVal.派系 || clubObj?.faction || '兴趣社团',
      评级: rawVal.评级 || 'B级',
      主角职务: rawVal.主角职务 || '兼职部员',
      部活安排: rawVal.部活安排 || '常规部活参与中（放学后兼顾）',
      对抗赛动态: rawVal.对抗赛动态 || rawVal.活动动态 || '暂无近期交流赛',
      核心成员: Array.isArray(rawVal.核心成员) ? rawVal.核心成员 : []
    };
  }
  const text = String(rawVal || '').trim();
  const pick = (re, fb) => {
    const m = text.match(re);
    return m ? m[1].trim() : fb;
  };
  const memRaw = pick(/成员[:：]([^｜|]+)/, '');
  const memList = memRaw ? memRaw.split(/[、,，]/).map(s => s.trim()).filter(Boolean) : [];
  return {
    名称: clubName,
    派系: clubObj?.faction || '兴趣社团',
    评级: pick(/评级[:：]([^｜|]+)/, 'B级'),
    主角职务: pick(/职务[:：]([^｜|]+)/, '兼职部员'),
    部活安排: pick(/安排[:：]([^｜|]+)/, text || '常规部活参与中（放学后兼顾）'),
    对抗赛动态: pick(/动态[:：]([^｜|]+)/, '暂无近期交流赛'),
    核心成员: memList
  };
}

function formatInterestClubString(obj) {
  const parts = [];
  if (obj.主角职务) parts.push(`职务:${obj.主角职务}`);
  if (obj.评级) parts.push(`评级:${obj.评级}`);
  if (obj.部活安排) parts.push(`安排:${obj.部活安排}`);
  if (obj.对抗赛动态) parts.push(`动态:${obj.对抗赛动态}`);
  if (Array.isArray(obj.核心成员) && obj.核心成员.length) parts.push(`成员:${obj.核心成员.join('、')}`);
  return parts.join('｜') || '常规部活参与中';
}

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
    const mvuInterestEntry = sd.社团?.兴趣社团?.[club.name];
    const mvuInterestMembers = (mvuInterestEntry && typeof mvuInterestEntry === 'object' && Array.isArray(mvuInterestEntry.核心成员))
      ? mvuInterestEntry.核心成员
      : [];
    const mvuMembersToMerge = [
      ...(mvuClub.名称 && mvuClub.名称 === club.name && Array.isArray(mvuClub.核心成员) ? mvuClub.核心成员 : []),
      ...mvuInterestMembers
    ];
    for (const nm of mvuMembersToMerge) {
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
    const lore = st.clubLoreMap?.[club.name] || DEFAULT_CLUB_LORE_PRESETS[club.name] || null;
    const isCustomLore = !!(st.clubLoreMap && st.clubLoreMap[club.name]);
    return { ...club, members: [...map.values()], lore, isCustomLore };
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

  const interestList = catalog.filter(c => c.kind === '兴趣社团');
  const joinedInterestNames = Object.keys(interestClubs);
  const editInterestName = ui.editInterestClub || joinedInterestNames[0] || (interestList[0]?.name || '');
  const editInterestObj = interestList.find(c => c.name === editInterestName) || interestList[0] || null;
  const editInterestVal = editInterestName && interestClubs[editInterestName]
    ? normalizeInterestClubEntry(editInterestName, interestClubs[editInterestName], editInterestObj)
    : normalizeInterestClubEntry(editInterestName, null, editInterestObj);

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
            <div class="dp-card-title">圣樱院个人社团中枢（主社团 + 兴趣社团全量直连 MVU）</div>
            <div class="dp-sub">每人限 <b>1 个主要社团 + 2 个兴趣社团</b>，<b>主社团与兴趣社团享有同等完整待遇</b>：均支持编辑职务/评级/日程/动态并同步 MVU、参加社团活动、深夜部活秘会与 EJS 抽员！</div>
          </div>
          <span class="dp-badge ${mainClub.名称 ? 'emerald' : 'gold'}" style="flex:0 0 auto">${mainClub.名称 ? '已入主社' : '待入主社'}</span>
        </div>
        <div class="dp-kv" style="margin-top:8px">
          <div><b>主社团：</b>${esc(mainClub.名称 || '暂未加入主要社团')} ${mainClub.派系 ? `· ${esc(mainClub.派系)}` : ''} ${mainClub.评级 ? `<span class="dp-badge gold">${esc(mainClub.评级)}</span>` : ''}</div>
          <div><b>主角职务：</b>${esc(mainClub.主角职务 || '待定')}</div>
          <div><b>部活安排：</b>${esc(mainClub.部活安排 || '暂无安排')}</div>
          <div><b>对抗赛动态：</b>${esc(mainClub.对抗赛动态 || '暂无近期对抗赛')}</div>
          <div><b>核心成员：</b>${Array.isArray(mainClub.核心成员) && mainClub.核心成员.length ? esc(mainClub.核心成员.join('、')) : '暂无'}</div>
          ${clubState.近期选定活动 ? `<div style="color:#a7f3d0"><b>近期选定活动：</b>${esc(clubState.近期选定活动)}</div>` : ''}
        </div>
        <div class="dp-grid-2" style="margin-top:8px">
          <button class="dp-btn primary sm full" data-act="club-open-detail" data-club="${esc(mainClub.名称 || selectedClubName)}">${ico('users')}主社团设定与活动 (${(catalog.find(c => c.name === (mainClub.名称 || selectedClubName))?.members?.length) || 0}人)</button>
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
        <button class="dp-btn emerald full" data-act="club-save-mvu">保存主社团设定并同步写入 MVU 状态栏</button>
      </div>

      ${joinedInterestNames.length ? joinedInterestNames.map(inm => {
        const cObj = catalog.find(c => c.name === inm) || null;
        const info = normalizeInterestClubEntry(inm, interestClubs[inm], cObj);
        const memList = info.核心成员.length ? info.核心成员 : (cObj ? cObj.members.slice(0, 5).map(m => m.name) : []);
        const actCount = cObj?.lore?.活动列表?.length || 0;
        return `
          <div class="dp-card gold">
            <div class="dp-card-head">
              <div style="min-width:0;flex:1">
                <div class="dp-card-title" style="color:#fde68a">兴趣社团 · ${esc(inm)} ${cObj?.isCustom ? '<span class="dp-badge violet">自创</span>' : ''}</div>
                <div class="dp-sub">${esc(info.派系)} · 享有与主社团同等的活动/秘会/MVU状态待遇</div>
              </div>
              <span class="dp-badge emerald" style="flex:0 0 auto">${esc(info.评级 || 'B级')} · 已参加</span>
            </div>
            <div class="dp-kv" style="margin-top:6px">
              <div><b>主角职务：</b>${esc(info.主角职务)}</div>
              <div><b>部活安排：</b>${esc(info.部活安排)}</div>
              <div><b>活动/交流赛动态：</b>${esc(info.对抗赛动态)}</div>
              <div><b>核心成员：</b>${memList.length ? esc(memList.join('、')) : '暂无（点详情可 EJS 抽取）'}</div>
            </div>
            <div class="dp-grid-2" style="margin-top:8px">
              <button class="dp-btn primary sm full" data-act="club-open-detail" data-club="${esc(inm)}">${ico('users')}社团设定与活动 (${actCount}活动/${cObj?.members?.length || 0}人)</button>
              <button class="dp-btn gold sm full" data-act="club-secret-meet" data-club="${esc(inm)}">${ico('flame')}申请深夜部活秘会</button>
            </div>
            <div class="dp-row" style="margin-top:6px;gap:6px">
              <button class="dp-btn sm" data-act="club-edit-interest" data-club="${esc(inm)}">编辑此兴趣社 MVU 状态</button>
              <button class="dp-btn danger sm" data-act="club-toggle-interest" data-club="${esc(inm)}">退出此兴趣社</button>
            </div>
          </div>`;
      }).join('') : ''}

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:4px">编辑并同步 MVU 兴趣社团状态（与主社团同等待遇）</div>
        <div class="dp-sub" style="margin-bottom:8px">最多同时参加 2 个兴趣社团（当前 ${joinedInterestNames.length}/2）。选中任意兴趣社团编辑职务、评级、部活安排与活动动态后，保存即可直接加入/更新并写入 MVU！</div>
        <div class="dp-field">
          <span class="dp-label">选择要编辑/加入的兴趣社团（含自创兴趣社团）</span>
          <select class="dp-select" id="dp-club-int-name">
            ${interestList.map(c => `<option value="${esc(c.name)}" ${c.name === editInterestName ? 'selected' : ''}>${interestClubs[c.name] ? '✓ ' : ''}${esc(c.name)}${c.isCustom ? ' [自创]' : ''}（${esc(c.faction)} · ${c.members.length}人）</option>`).join('')}
          </select>
        </div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">主角职务</span><input class="dp-input" id="dp-club-int-role" value="${esc(editInterestVal.主角职务 || '')}" placeholder="如：特聘体能调校师/摄影干事"></div>
          <div class="dp-field"><span class="dp-label">社团评级</span><input class="dp-input" id="dp-club-int-grade" value="${esc(editInterestVal.评级 || 'B级')}" placeholder="S / A / B / C"></div>
        </div>
        <div class="dp-field"><span class="dp-label">部活安排</span><input class="dp-input" id="dp-club-int-schedule" value="${esc(editInterestVal.部活安排 || '')}" placeholder="如：周二周四放学后恒温泳池留训"></div>
        <div class="dp-field"><span class="dp-label">活动/交流赛动态</span><input class="dp-input" id="dp-club-int-match" value="${esc(editInterestVal.对抗赛动态 || '')}" placeholder="如：备战周末水上接力交流赛与内部汤池复盘"></div>
        <button class="dp-btn emerald full" data-act="club-save-interest-mvu">${interestClubs[editInterestName] ? '保存兴趣社团设定并同步写入 MVU 状态栏' : '加入此兴趣社团并同步写入 MVU 状态栏'}</button>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">全部兴趣社团一览（当前已参加 ${joinedInterestNames.length}/2 · 点击「详情/活动」可立即选活动或抽员）</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${interestList.map(c => {
            const on = !!interestClubs[c.name];
            const info = on ? normalizeInterestClubEntry(c.name, interestClubs[c.name], c) : null;
            return `
              <div class="dp-row" style="justify-content:space-between;padding:6px 8px;border-radius:10px;background:#0e1018;border:1px solid var(--dp-line)">
                <div style="min-width:0;flex:1">
                  <div style="font-size:12.5px;font-weight:700;color:${on ? '#a7f3d0' : 'var(--dp-text-0)'}">${on ? '✓ ' : ''}${esc(c.name)} ${c.isCustom ? '<span class="dp-badge violet">自创</span>' : ''} ${c.lore ? `<span class="dp-badge gold">${c.lore.活动列表?.length || 0}个活动</span>` : ''}</div>
                  ${on ? `<div class="dp-sub">职务:${esc(info.主角职务)} · ${esc(info.部活安排)}</div>` : `<div class="dp-sub">${esc(c.desc.slice(0, 40))}...</div>`}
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
              : `<button class="dp-btn emerald sm" data-act="club-toggle-interest" data-club="${esc(activeClubObj.name)}">${interestClubs[activeClubObj.name] ? '✓ 已参加' : '加入兴趣社'}</button>
                 <button class="dp-btn sm" data-act="club-edit-interest" data-club="${esc(activeClubObj.name)}">编辑MVU</button>`}
            <button class="dp-btn gold sm" data-act="club-secret-meet" data-club="${esc(activeClubObj.name)}">${ico('flame')}深夜秘会</button>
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
        const mKey = `${activeClubObj.name}::${m.name}`;
        const isExpanded = !!(ui.clubMemberExpanded && ui.clubMemberExpanded[mKey]);
        const fullIntro = `${m.role || ''}${m.body ? ` · ${m.body}` : ''}`.trim();
        const shortIntro = fullIntro.length > 26 ? `${fullIntro.slice(0, 26)}…` : fullIntro;
        return `
        <div class="dp-card">
          <div class="dp-row" style="gap:10px;align-items:center;flex-wrap:nowrap">
            <div ${hasImg ? `style="cursor:pointer;flex:0 0 auto" data-act="open-lightbox" data-gallery="archive" data-char="${esc(m.name)}" data-img-id="${esc(m.avatarId)}"` : 'style="flex:0 0 auto"'}>
              ${avatarHtml(m.name, m.avatarId, 'lg')}
            </div>
            <div style="min-width:0;flex:1">
              <div class="dp-row" style="gap:5px;margin-bottom:3px">
                <span class="dp-badge ${m.isTeacher ? 'gold' : 'rose'}">${esc(m.clubRole)}</span>
                <span class="dp-badge cyan">${esc(m.rank)}</span>
                ${m.isMvuLive ? `<span class="dp-badge emerald">MVU在册</span>` : ''}
              </div>
              <div class="dp-row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:nowrap">
                <div class="dp-card-title" style="flex:1;min-width:0">${esc(m.name)}</div>
                ${fullIntro ? `<button class="dp-btn sm" style="padding:2px 7px;font-size:10px;flex:0 0 auto" data-act="club-toggle-member" data-key="${esc(mKey)}">${isExpanded ? '收起简介 ▲' : '展开简介 ▼'}</button>` : ''}
              </div>
              ${isExpanded
                ? `<div class="dp-sub" style="margin-top:4px;line-height:1.55;color:var(--dp-text-1)">${esc(fullIntro)}</div>`
                : (shortIntro ? `<div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px">${esc(shortIntro)}</div>` : '')}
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

    ${tab === 'create' ? (() => {
      const createMode = ui.clubCreateMode || 'ai4'; // 'ai4' | 'custom'
      const aiMainCnt = Number.isFinite(Number(ui.clubAiMainCount)) ? Math.max(0, Math.min(4, Number(ui.clubAiMainCount))) : 2;
      const aiIntCnt = 4 - aiMainCnt;
      return `
      <div class="dp-tabs" style="margin-bottom:10px">
        <button class="dp-tab ${createMode === 'ai4' ? 'active' : ''}" data-act="club-create-mode" data-val="ai4">${ico('spark')} API 一键制作 4 个社团</button>
        <button class="dp-tab ${createMode === 'custom' ? 'active' : ''}" data-act="club-create-mode" data-val="custom">${ico('edit')} 自定设定 + API 扩写</button>
      </div>

      ${createMode === 'ai4' ? `
        <div class="dp-card accent">
          <div class="dp-card-title" style="margin-bottom:4px">API 一键原创制作 4 个全新社团</div>
          <div class="dp-sub" style="margin-bottom:10px">自由指定「主要社团」与「兴趣社团」的数量配比（合计 4 个），API 会一次性为每个社团生成名称、派系、完整宗旨、平时/周末安排、成员待遇、独有潜规则与 3 个可直接参与的社团活动并入库！</div>
          <div class="dp-field">
            <span class="dp-label">选择 4 个社团的主社团 / 兴趣社团配比</span>
            <div class="dp-chip-group">
              ${[
                [4, 0, '4 主社团 + 0 兴趣'],
                [3, 1, '3 主社团 + 1 兴趣'],
                [2, 2, '2 主社团 + 2 兴趣'],
                [1, 3, '1 主社团 + 3 兴趣'],
                [0, 4, '0 主社团 + 4 兴趣']
              ].map(([mC, iC, lb]) => `<button type="button" class="dp-chip ${aiMainCnt === mC ? 'active' : ''}" data-act="club-ai-ratio" data-main="${mC}">${lb}</button>`).join('')}
            </div>
            <div class="dp-sub" style="margin-top:5px;color:#fde68a">当前配比：<b>${aiMainCnt} 个主要社团</b> + <b>${aiIntCnt} 个兴趣社团</b></div>
          </div>
          <div class="dp-field">
            <span class="dp-label">可选风格偏好 / 主题方向（留空由 API 完全自由发挥）</span>
            <textarea class="dp-textarea" id="dp-club-ai4-hint" style="min-height:76px" placeholder="例如：偏向高端名媛社交、魔导丝袜品鉴、隐秘温泉双修、暗频调教实验、格斗竞技与校外财阀赞助..."></textarea>
          </div>
          <button class="dp-btn primary full" data-act="club-ai-gen-4">${ico('spark')}API 一键生成 ${aiMainCnt} 主 + ${aiIntCnt} 兴趣（共 4 个完整社团）</button>
        </div>
      ` : `
        <div class="dp-card accent">
          <div class="dp-card-title" style="margin-bottom:4px">自定基础设定 + API 扩写制作专属社团</div>
          <div class="dp-sub" style="margin-bottom:10px">填写你的社团脑洞与核心要求，可「直接创建」或「创建并立即调用 API 扩写」成完整理念、平时/周末安排、福利潜规则与可选活动！</div>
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
          <div class="dp-field"><span class="dp-label">你的设定要点 / 表面活动与暗面特色</span><textarea class="dp-textarea" id="dp-club-c-desc" style="min-height:92px" placeholder="写明你想设定的宗旨、活动内容、着装要求或潜规则，点下方按钮由 API 自动扩写成完整深度社团设定"></textarea></div>
          <div class="dp-grid-2">
            <button class="dp-btn primary full" data-act="club-create-custom-expand">${ico('spark')}创建并 API 扩写完整设定</button>
            <button class="dp-btn emerald full" data-act="club-create-custom">${ico('plus')}仅快速创建入库</button>
          </div>
        </div>
      `}
      `;
    })() : ''}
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

export async function apiGenerateFourCustomClubs(mainCount = 2, userHint = '') {
  const mCnt = Math.max(0, Math.min(4, Number.isFinite(Number(mainCount)) ? Number(mainCount) : 2));
  const iCnt = 4 - mCnt;
  const existingNames = getAllClubDefs().map(c => c.name);
  const sys = `你是《现代魔导学院》圣樱院社团与暗网学园企划总监！
请一次性原创设计 **4 个风格截然不同、绝不与已有社团重名** 的全新社团，其中必须严格包含：
- **${mCnt} 个「主要社团」**（具备正式学园地位、训练场馆、财阀赞助与对抗赛体系）
- **${iCnt} 个「兴趣社团」**（轻快私密、福利浓厚、方便跨科系/跨学年/人妻顾问互动）

【创作要求】
1. 必须兼具明面体面设定与里·樱华暗面色气张力（油亮丝袜/长手套着装风尚、合宿福利、CAD 暗频互动、反差潜规则等）。
2. 每个社团都必须给出完整的：社团名、类别（严格为 \`主要社团\` 或 \`兴趣社团\`）、派系赞助、核心简介、社团理念、平时安排、周末安排、成员待遇、独有潜规则，以及 3 个可直接参与的「活动列表」。
3. 严禁与已有社团重名：${existingNames.join('、')}。
4. 严格返回单个合法 JSON 对象：
{"社团列表":[{"名称":"...","类别":"主要社团|兴趣社团","派系":"...","简介":"50~90字总览","社团理念":"...","平时安排":"...","周末安排":"...","成员待遇":"...","独有潜规则":"...","活动列表":[{"活动名":"...","时段":"日常|周末|深夜","地点":"...","内容详情":"...","收益":"..."}]}]}`;

  const raw = await callDarknetLLM(
    sys,
    `需要严格生成 ${mCnt} 个主要社团 + ${iCnt} 个兴趣社团（共4个）。玩家偏好方向：${userHint || '自由发挥，覆盖多元高反差主题'}`,
    { jsonMode: true, maxTokens: 4600 }
  );
  const parsed = extractJsonBlock(raw);
  const arr = Array.isArray(parsed?.社团列表) ? parsed.社团列表 : (Array.isArray(parsed) ? parsed : []);
  if (!arr.length) throw new Error('API 未能返回有效的 4 个社团 JSON');

  const st = loadPhoneState();
  if (!Array.isArray(st.customClubs)) st.customClubs = [];
  if (!st.clubLoreMap || typeof st.clubLoreMap !== 'object') st.clubLoreMap = {};

  const created = [];
  for (let i = 0; i < Math.min(4, arr.length); i++) {
    const x = arr[i];
    if (!x) continue;
    const nm = String(x.名称 || x.name || `圣樱院特设社团 #${i + 1}`).trim();
    // Enforce exact requested main/interest distribution
    const forcedKind = i < mCnt ? '主要社团' : '兴趣社团';
    const clubObj = {
      name: nm,
      kind: forcedKind,
      faction: String(x.派系 || '圣樱院特设赞助').trim(),
      desc: String(x.简介 || x.社团理念 || 'API 原创设计的圣樱院专属社团。').trim()
    };
    const idx = st.customClubs.findIndex(c => c.name === nm);
    if (idx >= 0) st.customClubs[idx] = clubObj;
    else st.customClubs.unshift(clubObj);

    st.clubLoreMap[nm] = {
      ts: Date.now(),
      社团理念: x.社团理念 || clubObj.desc,
      平时安排: x.平时安排 || '放学后 16:30~18:30 例行部活与实战交流',
      周末安排: x.周末安排 || '周六/周日午后秘会与主题合宿',
      成员待遇: x.成员待遇 || '专属活动室、高定部服补贴与学分加成',
      独有潜规则: x.独有潜规则 || '部内设有私密考核与特殊福利环节',
      活动列表: Array.isArray(x.活动列表) ? x.活动列表 : []
    };
    created.push(clubObj);
  }
  savePhoneState(st);
  return created;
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
  const catalog = getClubCatalogWithMembers();
  const club = catalog.find(c => c.name === clubName);
  const lore = st.clubLoreMap?.[clubName] || DEFAULT_CLUB_LORE_PRESETS[clubName];
  const actItem = lore?.活动列表?.[idx];
  if (!actItem) throw new Error('未找到该活动条目');
  const label = `【${actItem.时段 || '日常'}】${actItem.活动名}（${actItem.地点 || clubName}）：${actItem.内容详情 || ''}`;
  const scheduleVal = `${actItem.活动名}（${actItem.时段 || '日常'}·${actItem.地点 || '部活室'}）`;

  await writeMvuVars((d) => {
    if (!d.社团 || typeof d.社团 !== 'object') d.社团 = {};
    if (club?.kind === '兴趣社团') {
      if (!d.社团.兴趣社团 || typeof d.社团.兴趣社团 !== 'object') d.社团.兴趣社团 = {};
      if (!d.社团.兴趣社团[clubName] && Object.keys(d.社团.兴趣社团).length >= 2) {
        throw new Error('你已参加 2 个兴趣社团，请先退出一个后再选定新兴趣社团活动！');
      }
      const prev = normalizeInterestClubEntry(clubName, d.社团.兴趣社团[clubName], club);
      const autoMembers = club ? club.members.slice(0, 6).map(m => m.name) : [];
      d.社团.兴趣社团[clubName] = formatInterestClubString({
        ...prev,
        部活安排: scheduleVal,
        核心成员: [...new Set([...(prev.核心成员 || []), ...autoMembers])].slice(0, 10)
      });
    } else {
      if (!d.社团.主社团 || typeof d.社团.主社团 !== 'object') d.社团.主社团 = {};
      if (!d.社团.主社团.名称) {
        d.社团.主社团.名称 = clubName;
        d.社团.主社团.派系 = club?.faction || '圣樱院社团';
      }
      d.社团.主社团.部活安排 = scheduleVal;
    }
    d.社团.近期选定活动 = `${clubName}｜${scheduleVal}`;
  });

  pushPendingMainEvent(`社团活动参与·${clubName}`, `主角选定并参与了【${clubName}】的社团活动——${label}（预期收益：${actItem.收益 || '社团羁绊与能力提升'}）`);
  return actItem;
}

export async function saveInterestClubToMvu(patch) {
  const cname = String(patch?.name || '').trim();
  if (!cname) throw new Error('请选择兴趣社团');
  const catalog = getClubCatalogWithMembers();
  const obj = catalog.find(c => c.name === cname) || null;
  await writeMvuVars((d) => {
    if (!d.社团 || typeof d.社团 !== 'object') d.社团 = {};
    if (!d.社团.兴趣社团 || typeof d.社团.兴趣社团 !== 'object') d.社团.兴趣社团 = {};
    if (!d.社团.兴趣社团[cname] && Object.keys(d.社团.兴趣社团).length >= 2) {
      throw new Error('世界书铁律：每人最多只能同时参加 2 个兴趣社团，请先退出一个后再加入新的！');
    }
    const prev = normalizeInterestClubEntry(cname, d.社团.兴趣社团[cname], obj);
    const autoMembers = obj ? obj.members.slice(0, 6).map(m => m.name) : [];
    const mergedMembers = [...new Set([...(prev.核心成员 || []), ...autoMembers])].slice(0, 10);
    d.社团.兴趣社团[cname] = formatInterestClubString({
      评级: patch.grade || prev.评级 || 'B级',
      主角职务: patch.role || prev.主角职务 || '兼职部员',
      部活安排: patch.schedule || prev.部活安排 || '放学后常规兴趣部活',
      对抗赛动态: patch.match || prev.对抗赛动态 || '暂无近期交流赛',
      核心成员: mergedMembers
    });
  });
  pushPendingMainEvent(
    `兴趣社团状态变更·${cname}`,
    `主角兴趣社团【${cname}】状态已更新（职务：${patch.role || '兼职部员'}，评级：${patch.grade || 'B级'}，安排：${patch.schedule || '常规部活'}，动态：${patch.match || '待定'}）。`
  );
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
  const catalog = getClubCatalogWithMembers();
  const obj = catalog.find(c => c.name === clubName) || null;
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
      const autoMembers = obj ? obj.members.slice(0, 6).map(m => m.name) : [];
      d.社团.兴趣社团[clubName] = formatInterestClubString({
        评级: 'B级',
        主角职务: '兼职部员',
        部活安排: obj?.lore?.平时安排 || '常规部活参与中（放学后兼顾）',
        对抗赛动态: obj?.lore?.周末安排 || '暂无近期交流赛',
        核心成员: autoMembers
      });
      added = true;
    }
  });
  if (added) {
    pushPendingMainEvent(`加入兴趣社团·${clubName}`, `主角正式加入兴趣社团【${clubName}】，可参与日常部活、周末交流活动及深夜部活室留训。`);
  }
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
    combatClass: sk.combatClass,
    socialJob: sk.socialJob,
    origin: sk.origin,
    raceLabel: sk.raceLabel,
    skin: sk.skin,
    heightCm: sk.heightCm,
    bwh: sk.bwh,
    cup: sk.cup,
    hipLv: sk.hipLv,
    bodyTemplate: sk.bodyTemplate,
    body: sk.body,
    will: sk.will,
    personality: sk.personality,
    personalityObj: sk.personalityObj,
    appearanceObj: sk.appearanceObj,
    faceHair: sk.faceHair,
    outfit: sk.outfit,
    meiki5d: sk.meiki5d,
    meikiObj: sk.meikiObj,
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
