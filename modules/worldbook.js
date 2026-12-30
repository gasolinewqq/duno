// Native SillyTavern Worldbook read/write, true crypto-random EJS draw-pool parser, Worldbook Character scanner, undo snapshots, and JSON import/export

import { loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_RACE_NAI_WEIGHTS } from './storage.js';

function safeClone(obj) {
  try { if (typeof structuredClone === 'function') return structuredClone(obj); } catch {}
  return JSON.parse(JSON.stringify(obj));
}

let _wiMod = null;
let _cachedParsed = { book: '', pools: null, builtin: null, meta: null };
let _cachedWbChars = { key: '', list: [] };

export async function getWorldInfoApi() {
  if (_wiMod !== null) return _wiMod;
  try {
    const mod = await import('/scripts/world-info.js');
    _wiMod = mod && typeof mod.loadWorldInfo === 'function' ? mod : false;
  } catch (e) {
    console.warn('[DarkPhone] Failed to import /scripts/world-info.js', e);
    _wiMod = false;
  }
  return _wiMod;
}

export async function listWorldbooks() {
  const mod = await getWorldInfoApi();
  if (mod) {
    if (Array.isArray(mod.world_names)) return [...mod.world_names];
    if (typeof window.world_names !== 'undefined' && Array.isArray(window.world_names)) return [...window.world_names];
  }
  try {
    if (window.TavernHelper && typeof window.TavernHelper.getWorldbookNames === 'function') {
      const names = await window.TavernHelper.getWorldbookNames();
      if (Array.isArray(names)) return [...names];
    }
  } catch {}
  return [];
}

export function clearWorldbookCaches() {
  _cachedParsed = { book: '', pools: null, builtin: null, meta: null };
  _cachedWbChars = { key: '', list: [] };
}

// Auto-discover active worldbooks ONLY if user hasn't configured worldbook selection yet
export async function resolveActiveBookNames() {
  const cfg = loadConfig();
  const all = await listWorldbooks();
  let books = Array.isArray(cfg.selectedBooks) ? cfg.selectedBooks.filter(Boolean) : [];
  if (all.length) books = books.filter(b => all.includes(b));

  // If user already manually configured (including unchecking books), respect their choice strictly!
  if (cfg.hasConfiguredBooks) {
    if (books.length !== (cfg.selectedBooks || []).length) {
      cfg.selectedBooks = books;
      saveConfig(cfg);
    }
    return books;
  }

  if (books.length) return books;
  if (!all.length) return [];
  const discovered = new Set();
  try {
    const ctx = window.SillyTavern && typeof window.SillyTavern.getContext === 'function' ? window.SillyTavern.getContext() : null;
    const chatWi = ctx && ctx.chatMetadata && ctx.chatMetadata.world_info;
    if (chatWi && all.includes(chatWi)) discovered.add(chatWi);
    const ch = ctx && ctx.characters && ctx.this_chid != null ? ctx.characters[ctx.this_chid] : null;
    const charWi = ch && ch.data && ch.data.extensions && ch.data.extensions.world;
    if (charWi && all.includes(charWi)) discovered.add(charWi);
  } catch {}
  if (!discovered.size) {
    const prefs = all.filter(n => /现代魔导学院|魔导/.test(n));
    if (prefs.length) discovered.add(prefs[0]);
    else if (all[0]) discovered.add(all[0]);
  }
  books = [...discovered];
  if (books.length) {
    cfg.hasConfiguredBooks = true;
    cfg.selectedBooks = books;
    cfg.editBook = cfg.editBook || books[0];
    cfg.selectedBook = cfg.editBook;
    saveConfig(cfg);
  }
  return books;
}

export async function loadBookData(bookName) {
  if (!bookName) return null;
  const mod = await getWorldInfoApi();
  if (mod) {
    try {
      const data = await mod.loadWorldInfo(bookName);
      if (data && data.entries) return data;
    } catch (e) {
      console.warn('[DarkPhone] loadWorldInfo failed:', bookName, e);
    }
  }
  try {
    if (window.TavernHelper && typeof window.TavernHelper.getWorldbook === 'function') {
      const arr = await window.TavernHelper.getWorldbook(bookName);
      if (Array.isArray(arr)) {
        const entries = {};
        arr.forEach((e, i) => { entries[String(e?.uid ?? i)] = e; });
        return { entries };
      }
    }
  } catch {}
  return null;
}

export function estimateTokens(text) {
  const s = String(text || '');
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  return Math.ceil(cjk * 1.45 + (s.length - cjk) * 0.35);
}

export async function getBookEntriesList(bookName) {
  const data = await loadBookData(bookName);
  if (!data || !data.entries) return [];
  return Object.values(data.entries)
    .filter(Boolean)
    .map(e => ({
      uid: Number(e.uid),
      comment: String(e.comment || '').split('\n')[0].trim() || `(条目 #${e.uid})`,
      key: Array.isArray(e.key) ? e.key : [],
      constant: !!e.constant,
      disable: !!e.disable,
      content: String(e.content || ''),
      tokens: estimateTokens(e.content || '')
    }))
    .sort((a, b) => a.uid - b.uid);
}

export function isRecommendedCoreComment(comment, disable = false) {
  if (disable) return false;
  const cm = String(comment || '');
  return /世界观\/总纲|世界观\/身体法则与着装|世界观\/学院结构与社团势力|世界观\/里·樱华暗网|世界观\/校园阶层生态|世界观\/魔导五阶战力体系|世界观\/校园自然邂逅|世界观\/校园日常与对抗战锚点|世界观\/现代都市副职|世界观\/社会阶层|规则\/着装与外貌铁律|规则\/女魔导士底层行为逻辑/.test(cm);
}

export function getCachedPoolMeta() {
  return _cachedParsed.meta || null;
}

export async function getSelectedContextForAPI() {
  const cfg = loadConfig();
  const books = await resolveActiveBookNames();
  if (!books.length) return { text: '', tokens: 0, count: 0, booksCount: 0 };
  const chunks = [];
  let totalCount = 0;
  for (const bookName of books) {
    const list = await getBookEntriesList(bookName);
    const mapArr = cfg.selectedEntryMap && Array.isArray(cfg.selectedEntryMap[bookName]) ? cfg.selectedEntryMap[bookName] : null;
    const legacyArr = (bookName === cfg.selectedBook && Array.isArray(cfg.selectedEntryUids)) ? cfg.selectedEntryUids : null;
    const uidSet = mapArr ? new Set(mapArr.map(Number)) : (legacyArr ? new Set(legacyArr.map(Number)) : null);
    const picked = list.filter(e => uidSet ? uidSet.has(e.uid) : isRecommendedCoreComment(e.comment, e.disable));
    totalCount += picked.length;
    for (const e of picked) {
      chunks.push(`### [${bookName} | UID:${e.uid}] ${e.comment}\n${e.content}`);
    }
  }
  const text = chunks.join('\n\n');
  return { text, tokens: estimateTokens(text), count: totalCount, booksCount: books.length };
}

export async function importJsonAsNewBook(bookName, jsonObj) {
  const mod = await getWorldInfoApi();
  if (!mod || typeof mod.saveWorldInfo !== 'function') throw new Error('当前环境无法调用 SillyTavern 世界书保存接口');
  if (!jsonObj || !jsonObj.entries || typeof jsonObj.entries !== 'object') {
    throw new Error('所选 JSON 不是有效的 SillyTavern 世界书格式（缺少 entries 字段）');
  }
  const cleanName = String(bookName || '').trim().replace(/\.json$/i, '') || ('导入世界书_' + Date.now());
  await mod.saveWorldInfo(cleanName, jsonObj, true);
  try {
    if (Array.isArray(mod.world_names) && !mod.world_names.includes(cleanName)) mod.world_names.push(cleanName);
    if (typeof mod.updateWorldInfoList === 'function') await mod.updateWorldInfoList();
    if (typeof mod.reloadEditor === 'function') mod.reloadEditor(cleanName);
  } catch {}
  clearWorldbookCaches();
  const cfg = loadConfig();
  const books = new Set(cfg.selectedBooks || []);
  books.add(cleanName);
  cfg.hasConfiguredBooks = true;
  cfg.selectedBooks = [...books];
  cfg.editBook = cleanName;
  cfg.selectedBook = cleanName;
  saveConfig(cfg);
  return { bookName: cleanName, count: Object.keys(jsonObj.entries).length };
}

/* --- Dynamic Draw-Pool & Built-in Roster Parser (auto-synced with Worldbook v3.0!) --- */
export const RACE_PROFILES = [
  { id: 'nordic', label: '北欧/日耳曼高挑系', lang: '英语/德语', skins: ['冷雪白', '冷粉白', '陶瓷冷白', '象牙白'], bodies: ['丰艳型(H/3)', '肥美型(H/4)', '压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)', '巨人型(K/6)', '巨人极臀型(K/7)', '泰坦型(L/7)'], img: '1.35::caucasian, tall curvy volumetric figure, huge breasts, wide hips::', fn: ['芙蕾雅', '维多利亚', '艾琳娜', '索菲亚', '夏洛特', '克莱尔', '奥利维亚', '斯嘉丽', '娜塔莉', '莉莉安', '薇薇安', '塞琳娜'], ln: ['林德奎斯特', '温莎', '斯特林', '汉密尔顿', '施密特', '冯·克莱恩', '霍华德', '兰开斯特', '贝尔蒙特', '索伦森'] },
  { id: 'slavic', label: '东欧/斯拉夫冷艳系', lang: '俄语', skins: ['冷雪白', '陶瓷冷白', '冷粉白'], bodies: ['肥美型(H/4)', '压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)', '巨人型(K/6)', '巨人极臀型(K/7)', '泰坦型(L/7)'], img: '1.35::slavic beauty, pale porcelain skin, hourglass extreme curves, massive ass, huge breasts::', fn: ['卡捷琳娜', '阿纳斯塔西娅', '娜塔莎', '叶莲娜', '瓦莲京娜', '奥尔加', '塔季扬娜', '米拉', '达莉娅', '波琳娜'], ln: ['沃尔科娃', '罗曼诺娃', '索科洛娃', '莫罗佐娃', '彼得罗娃', '伊万诺娃', '奥尔洛娃', '别洛娃'] },
  { id: 'med', label: '地中海/南欧热辣系', lang: '法语/意语/西语', skins: ['象牙白', '暖杏蜜桃皮', '浅橄榄色', '浅小麦色'], bodies: ['丰艳型(H/3)', '肥美型(H/4)', '压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)', '巨人型(K/6)', '巨人极臀型(K/7)'], img: '1.35::mediterranean woman, warm fair olive skin, voluptuous hourglass body, full lips::', fn: ['伊莎贝拉', '卡米拉', '瓦伦蒂娜', '索菲', '克洛伊', '玛尔戈', '比安卡', '弗朗西斯卡', '卡门', '塞西莉亚'], ln: ['莫雷蒂', '洛朗', '贝尔纳', '罗西', '孔蒂', '费拉里', '杜邦', '瓦伦西亚'] },
  { id: 'latina', label: '拉美/巴西狂野蜜臀系', lang: '西语/葡语', skins: ['浅橄榄色', '浅小麦色', '蜂蜜小麦色', '焦糖蜜色', '健康古铜色'], bodies: ['肥美型(H/4)', '压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)', '巨人型(K/6)', '巨人极臀型(K/7)', '泰坦型(L/7)'], img: '1.4::latina, tanned caramel skin, hyper thick thighs, massive round ass, huge breasts::', fn: ['卡米拉', '瓦伦蒂娜', '伊莎贝拉', '费尔南达', '加布里埃拉', '阿德里亚娜', '索兰芝', '洛蕾娜', '卡门'], ln: ['桑托斯', '罗德里格斯', '德·拉·克鲁兹', '阿尔瓦雷斯', '门德斯', '马丁内斯', '席尔瓦'] },
  { id: 'ebony', label: '异域黑皮/棕皮御姐系', lang: '英语/法语/阿语腔', skins: ['焦糖蜜色', '健康古铜色', '琥珀蜜棕', '暖可可棕', '深巧克力色', '黑曜丝绒色'], bodies: ['压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)', '巨人型(K/6)', '巨人极臀型(K/7)', '泰坦型(L/7)'], img: '1.45::dark-skinned beauty, glossy ebony caramel skin, extreme curvy body, huge breasts, thick thighs::', fn: ['娜奥米', '茉莉', '扎拉', '萨米拉', '艾莎', '克利奥', '萨凡纳', '玛雅', '蕾拉', '塞拉菲娜'], ln: ['阿尔·曼苏尔', '哈桑', '卡普尔', '恩迪亚耶', '门萨', '奥卡福', '阿齐兹', '马利克'] },
  { id: 'hafu', label: '日欧/跨国混血系', lang: '日语+母语破防短词', skins: ['冷粉白', '象牙白', '暖杏蜜桃皮', '浅小麦色', '焦糖蜜色'], bodies: ['丰艳型(H/3)', '肥美型(H/4)', '压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)', '巨人型(K/6)', '巨人极臀型(K/7)'], img: '1.35::eurasian hafu beauty, delicate anime face, extreme huge breasts, wide curvy hips::', fn: ['维多利亚', '艾琳娜', '克莱尔', '索菲亚', '莉莉安', '克洛伊', '伊莎贝拉', '娜塔莎', '卡米拉'], ln: ['白川', '九条', '西园寺', '神崎', '桐岛', '藤原', '如月', '柊木', '绫小路'] }
];

const FOREIGN_RESIDENCIES = [
  { key: 'exchange_hs', minAge: 18, maxAge: 20, label: '国际交换生（入读圣樱院高中部）', jobMode: 'hs' },
  { key: 'exchange_uni', minAge: 21, maxAge: 24, label: '国际联合培养留学生（圣樱院大学部）', jobMode: 'uni' },
  { key: 'returnee_hs', minAge: 18, maxAge: 20, label: '外籍定居家庭归国子女（圣樱院高中部）', jobMode: 'hs' },
  { key: 'exec_model', minAge: 23, maxAge: 34, label: '跨国魔导财团驻日高管 / 国际超模（常驻港区·银座）', jobMode: 'adult', fixedJobs: ['跨国高定真丝设计师/超模', '跨国魔导财阀研发总监', '国民写真偶像（国际版）'] },
  { key: 'faculty', minAge: 25, maxAge: 40, label: '圣樱院外籍特聘实战教官 / 客座魔导医务专家', jobMode: 'adult', fixedJobs: ['圣樱院外籍特聘魔导教官', '学院专职外籍魔导校医/心理顾问'] },
  { key: 'diplomat_wife', minAge: 28, maxAge: 45, label: '外籍驻日外交官夫人 / 跨国高管已婚名媛（独居港区洋馆）', jobMode: 'adult', fixedJobs: ['驻日外交官夫人/名门沙龙主理人', '跨国财团驻日女顾问（已婚名媛）'] }
];

const COMBAT_CLASSES = [
  '广域炮台（元素轰炸）',
  '突击前卫（魔装近战）',
  '领域控场与风纪束缚',
  '侦察与隐匿斥候',
  '魔导医疗与净化',
  '魔导技师兼炼金支援'
];

const HS_CLUBS = [
  '圣樱院学生会干事', '风纪委员会巡查员', '剑道部主力', '弓道部王牌', '魔导演武社副社长',
  '水泳部特待生', '圣樱偶像部练习生', '茶道与和装礼仪部', '医疗救护社成员', '图书记事兼自习委员'
];

const FALLBACK_POOLS = {
  surF: ['早濑', '三浦', '小林', '渡边', '高桥', '佐佐木', '森下', '冈田', '长谷川', '秋山'],
  surY: ['藤原', '神崎', '白川', '桐岛', '如月', '柊木', '仓桥', '御堂', '月咲', '九条'],
  surC: ['西园寺', '鹰司', '近卫', '一条', '二条', '花山院', '绫小路', '橘', '樱庭', '北条'],
  given: ['优香', '千鹤', '织绘', '静江', '沙罗', '咲依', '怜奈', '凉音', '亚美', '弥生', '夏姬', '奈奈美', '枫', '宁宁子', '雅子', '优桃', '真白', '雪乃'],
  body: [
    '健美型(E/2)', '妖娆型(E/3)', '矫健型(F/2)', '矫健肥臀型(F/3)', '丰满型(G/3)',
    '丰艳型(H/3)', '肥美型(H/4)', '压迫型(I/5)', '压迫堕臀型(J/5)', '巨乳极臀型(J/6)',
    '巨人型(K/6)', '巨人极臀型(K/7)', '泰坦型(L/7)'
  ],
  faceShape: ['鹅蛋百搭脸', '圆润纯欲脸', '高级微方御姐脸', '娇俏心形脸', '深邃立体欧式棱角脸'],
  temper: ['清冽型', '柔和型', '冶艳型', '英气型', '幼态型', '熟艳型', '端肃型', '病弱型'],
  memo: ['眼尾天生上挑', '下唇比上唇厚一倍', '嘴角天生微翘', '唇色天生深红', '一边虎牙比另一边略尖', '瞳孔边缘一圈金环', '下眼睑卧蚕极饱满', '双眼完全异色', '后腰一对极深腰窝', '锁骨深窝可兜液'],
  hairList: [
    { name: '姬发式', img: 'hime cut, blunt bangs, long straight hair' },
    { name: '高马尾', img: 'sleek high ponytail, tight pulled-back hair' },
    { name: '侧马尾', img: 'side ponytail, asymmetric tied hair' },
    { name: '双马尾', img: 'twintails, voluminous twin ponytails' },
    { name: '钻头卷', img: 'twin drill hair, ringlets' },
    { name: '波浪卷发', img: 'hollywood waves, side-swept long wavy hair, voluminous curls' },
    { name: '齐脖短发', img: 'short bob hair, neck-length hair' },
    { name: '高盘髻', img: 'french twist updo, messy chic high bun' },
    { name: '单侧长辫', img: 'thick side braid, long over-shoulder braid' },
    { name: '双长辫', img: 'twin long braids, dutch braids' }
  ],
  hairCol: ['玄墨黛', '暮云紫', '霜月银', '绯樱粉', '琥珀棕', '流霞金', '深海绀蓝', '翡翠碧绿'],
  hairCraft: ['纯色', '发尾渐变染', '耳后隐藏挂耳染', '内层双色挑染', '细碎高光挑染丝'],
  eyeShape: ['吊梢眼', '细长冷眸', '圆润猫系大眼', '微眯狐狸眼', '半睁慵懒眼'],
  eyeCol: ['鎏金瞳', '翡翠绿瞳', '绯红瞳', '暮紫瞳', '深海蓝瞳', '琥珀橙瞳', '左右完全异色瞳'],
  pupilType: ['常规清透高光瞳', '瞳缘鎏金环瞳', '竖裂猫眼瞳', '隐约心形高光瞳'],
  skinCol: ['冷雪白', '冷粉白', '象牙白', '暖杏蜜桃皮', '浅小麦色', '焦糖蜜色'],
  skinQ: ['水光肌', '凝脂肌', '丝绒肌', '蜜糖肌', '冰雪肌'],
  base: ['里番极品母猪本能', '完美主义控制欲', '隐性渴精痴女魂', '极度性压抑母猪', '伪S真极品抖M', '洁癖反差求肮脏', '压抑受孕下崽癖'],
  tone: ['傲娇毒舌大小姐', '冰山禁欲伪圣女', '高岭之花贵千金', '贤淑隐忍大和妻', '笑面藏刀狐狸精', '辣妹骚装纯情心', '端肃守礼大家长', '温柔知心大姐姐'],
  dot: ['破防瞬间阿嘿颜', '受辱越高潮越猛', '被骂脏话即潮吹', '越端着越想失禁', '破防沦为抖M猪', '闻到精味就发软', '一被夸乖就流水'],
  kink: ['真空口交响亮水声', '极品母猪口交颜艺', '飞扑八爪鱼锁腰干', '隔极薄丝袜磨阴蒂', '浓精涂抹锁骨镜片', '骚水淌地脚趾乱蹭', '骑乘自主打桩不停', '母语破防喘息求饶'],
  top: ['白衬衫包臀套装', '黑衬衫开衩套装', '半透高领毛衣裙', '露肩针织短裙装', '挂脖露背针织包臀', '真空风衣包臀装', '新派改良露肩振袖短裙'],
  silk: ['过膝丝袜', '超薄油亮连裤袜', 'T档无痕透肉连裤袜', '绑带吊带长筒袜', '提花蕾丝连裤袜'],
  den: ['极薄透肉蝉翼丝', '高光油亮水光丝', '半透雾面天鹅绒'],
  col: ['纯黑', '珍珠白', '深炭灰', '靛蓝', '酒红', '肉色油亮'],
  glv: ['标准贴臂长手套', '真丝及肘长手套', '蕾丝镂空长手套', '连袖露指长手套'],
  sho: ['尖头细高跟', '漆皮红底细高跟', '绑带凉鞋高跟', '及踝细跟短靴'],
  hei: ['8cm', '10cm', '12cm'],
  bra: ['半透蕾丝情趣内衣', '黑金刺绣法式薄杯', '无痕缎面托高内衣'],
  mqi: ['粒砂型', '梯田型', '章鱼型', '海葵型', '绵褶型', '紧咬型', '吸盘型', '前垂型', '闭蚌型'],
  mqiOral: ['深喉吞锁类·吞天型', '软舌缠绕类·灵蛇型', '温热吸啜类·蜜罐型'],
  mqiAnal: ['紧锁环箍类·金钱眼型', '双环绞榨类·玉环型'],
  mqiHip: ['夹持肉浪类·玉山自摆型', '巨浪拍打类·凌云夹型'],
  jobHS: [
    '校园偶像(圣樱偶像部)', '魔导偶像组合(女团)', '地下偶像(地偶)', '人气Coser平模',
    '私房私拍写真模特', '美妆与CAD博主', '和风女仆茶屋侍应', '膝枕掏耳店兼职少女',
    '温泉旅馆见习仲居', '高定丝袜专柜导购', '调校工房学徒家教', 'JK伴游密室陪聊',
    '暗网视频情色主播', '暗网喘息ASMR主播', '原味丝袜盲盒卖家', '丝足高跟解压女王',
    '地下擂台兔女荷官'
  ],
  jobAdult: [
    '国民魔导歌姬明星', '国民写真偶像', '电视台王牌女解说', '高定极薄半透真丝设计师',
    '财阀高管研发总监', '精英律师魔导官员', '学院专职魔导校医', '华族本家女仆长',
    '银座头牌陪酒女', '顶级俱乐部妈妈桑', '高级料亭艺伎女将', '日式回春精油SPA',
    '18禁色情声优女优', '暗网顶流情色偶像'
  ]
};

function extractYamlSectionLines(txt, headingPrefix) {
  if (!txt) return [];
  const lines = String(txt).split('\n');
  let baseIndent = -1;
  const out = [];
  for (const line of lines) {
    if (baseIndent < 0) {
      const m = line.match(/^(\s*)([^\s].*)$/);
      if (m && m[2].startsWith(headingPrefix) && (/[:：]\s*$/.test(m[2].trim()) || (/^[一-龥A-Za-z0-9]+类.*→/.test(m[2])))) {
        baseIndent = m[1].length;
      }
      continue;
    }
    if (line.startsWith('<')) break;
    const trimmed = line.trim();
    if (!trimmed) continue;
    const indent = line.match(/^(\s*)/)[1].length;
    if (indent <= baseIndent) break;
    out.push({ indent, trimmed, raw: line });
  }
  return out;
}

function parseSecLines(txt, heading) {
  const secLines = extractYamlSectionLines(txt, heading);
  if (!secLines.length) return [];
  const minIndent = Math.min(...secLines.map(x => x.indent));
  const out = [];
  for (const { indent, trimmed } of secLines) {
    if (indent > minIndent) continue;
    if (/[:：]\s*$/.test(trimmed)) continue;
    const cleaned = trimmed.replace(/^[\-*·\d.]+\s*/, '').trim();
    if (!cleaned || cleaned.length > 140) continue;
    if (/^(说明|铁律|注|用途|设计|层级|区分|已废除|写入变量|法理|抽法|分布参考|重叠规则|家族名|真随机|抽\d)/.test(cleaned)) continue;
    if (/[。]|\$\{|→/.test(cleaned)) continue;
    for (const part of cleaned.split(/[、，,\/｜|\s]+/)) {
      const p = part.replace(/（[^）]*）|\([^)]*\)|\[[^\]]*\]/g, '').trim();
      if (p && p.length >= 1 && p.length <= 20 && !/抽\d|说明|规则|示例|用途|双字常见|单项|常见姓|铁律|注[:：]/.test(p)) out.push(p);
    }
  }
  return [...new Set(out)];
}

function parseMqiLines(txt, heading) {
  const secLines = extractYamlSectionLines(txt, heading);
  if (!secLines.length) return [];
  const out = [];
  for (const { trimmed } of secLines) {
    if (/^(说明|铁律|注|用途|设计|层级|抽签|边界|阴毛)[:：]?/.test(trimmed)) continue;
    const m = trimmed.match(/^(?:-\s*)?([^\s—\-:：]+·[^\s—\-:：]+)/);
    if (m && m[1].length >= 4 && m[1].length <= 20) out.push(m[1].trim());
  }
  return [...new Set(out)];
}

function parseBlockItems(txt, marker) {
  const secLines = extractYamlSectionLines(txt, marker);
  if (secLines.length) {
    const out = [];
    for (const { trimmed } of secLines) {
      if (/[:：]\s*$/.test(trimmed)) continue;
      if (/^(说明|铁律|全池|用途|设计|双字常见|组合铁律)/.test(trimmed)) continue;
      const m = trimmed.match(/^([^\s—\[\(]+)\s*(?:\[|—|-)/);
      if (m && m[1].length >= 2 && m[1].length <= 16) {
        out.push(m[1].trim());
        continue;
      }
      const clean = trimmed.replace(/\[[^\]]*\]/g, '').trim();
      if (clean && !/[:：]|说明|铁律|全池/.test(clean)) {
        for (const w of clean.split(/\s+/)) {
          if (w.length >= 1 && w.length <= 8) out.push(w);
        }
      }
    }
    return [...new Set(out)];
  }
  if (!txt) return [];
  const idx = txt.indexOf(marker);
  if (idx < 0) return [];
  const lines = txt.slice(idx).split('\n').slice(1);
  const out = [];
  for (const line of lines) {
    if (/^\s{0,4}[^\s]+[:：]\s*$/.test(line) && out.length > 0) break;
    if (/^\s{0,2}[一二三四五六七八九十]+[、.]/.test(line) && out.length > 0) break;
    const m = line.match(/^\s*([^\s—\[\(]+)\s*(?:\[|—|-)/);
    if (m && m[1].length >= 2 && m[1].length <= 14) {
      out.push(m[1].trim());
      continue;
    }
    const clean = line.replace(/\[[^\]]*\]/g, '').trim();
    if (clean && !/[:：]|说明|铁律|全池/.test(clean)) {
      for (const w of clean.split(/\s+/)) {
        if (w.length >= 1 && w.length <= 8) out.push(w);
      }
    }
  }
  return [...new Set(out)];
}

function parseHairEntries(txt) {
  if (!txt) return [];
  const out = [];
  for (const line of txt.split('\n')) {
    const m1 = line.match(/^\s*\d+\.\s*([^\s\[]+).*?\|\s*img:\s*(.+)$/i);
    if (m1) { out.push({ name: m1[1].trim(), img: m1[2].trim() }); continue; }
    const m2 = line.match(/^\s{2,6}([^\s\[\]:：]{2,8})\s+\[.*?\]\s+主饰[:：](.+)$/);
    if (m2) out.push({ name: `${m2[1].trim()}(${m2[2].trim()})`, img: 'detailed anime hairstyle, hair ornament' });
  }
  return out;
}

export async function refreshParsedWorldbook(force = false) {
  const books = await resolveActiveBookNames();
  const bookKey = books.join('|');
  if (!force && _cachedParsed.book === bookKey && _cachedParsed.pools) return _cachedParsed;

  const pools = safeClone(FALLBACK_POOLS);
  const builtin = { C: [], B: [], A: [], S: [] };
  const byName = {};
  const seen = new Set();

  for (const bookName of books) {
    const data = await loadBookData(bookName);
    if (!data || !data.entries) continue;
    for (const e of Object.values(data.entries)) {
      if (!e || !e.comment) continue;
      const cm = String(e.comment).split('\n')[0].trim();
      const ct = String(e.content || '');
      if (!byName[cm]) byName[cm] = ct;

      if (cm.startsWith('角色/') && cm.endsWith('/基础信息')) {
        if (/Gender:\s*"?男/.test(ct.slice(0, 600)) && !ct.slice(0, 600).includes('伪娘')) continue;
        const nmM = ct.slice(0, 600).match(/Name:\s*"([^"]+)"/);
        const nm = nmM ? nmM[1].trim() : cm.split('/')[1];
        if (!nm || seen.has(nm)) continue;
        seen.add(nm);
        const idM = ct.slice(0, 900).match(/Identity:\s*"([^"]+)"/);
        const ident = idM ? idM[1].trim() : '';
        const head = ident + ' ' + ct.slice(0, 1200);
        let rk = '一阶魔导士', tier = 'C';
        const checks = [
          [/五阶|圣域/, '五阶魔导士', 'S'],
          [/四阶|大魔导/, '四阶魔导士', 'S'],
          [/三阶/, '三阶魔导士', 'A'],
          [/二阶/, '二阶魔导士', 'B'],
          [/一阶/, '一阶魔导士', 'C'],
          [/未入阶|无等级|见习|F级/, '未入阶/见习', 'C']
        ];
        let matched = false;
        for (const [re, lb, t] of checks) {
          if (re.test(ident)) { rk = lb; tier = t; matched = true; break; }
        }
        if (!matched) {
          for (const [re, lb, t] of checks) {
            if (re.test(head)) { rk = lb; tier = t; break; }
          }
        }
        const ageM = ct.slice(0, 600).match(/Age:\s*"?([^"\n]+)"?/);
        const archM = ct.match(/Archetype:\s*"([^"]+)"/);
        const raceM = ct.match(/Race:\s*"([^"]+)"/);
        const faceM = ct.match(/Face_Hair:\s*"([^"]+)"/);
        const figM = ct.match(/Figure:\s*\|\s*\n([\s\S]{10,400}?)(?=\n\s*(?:Genitals|Personality_Traits):)/);
        const styleM = ct.match(/Style_1:\s*"([^"]+)"/);
        const p3M = ct.match(/Phase_3:\s*"([^"]+)"/);
        const ageVal = ageM ? (/\d$/.test(ageM[1].trim()) ? ageM[1].trim() + '岁' : ageM[1].trim()) : '18岁';
        const bodyVal = figM ? figM[1].replace(/\n\s+/g, ' ').trim().slice(0, 140) : '';
        const faceVal = faceM ? faceM[1].trim().slice(0, 180) : '';
        const persVal = archM ? archM[1].trim() : '';
        const outVal = styleM ? styleM[1].trim().slice(0, 180) : '';
        const bgVal = p3M ? p3M[1].trim().slice(0, 200) : '';
        builtin[tier].push({
          name: nm,
          rank: rk,
          identity: ident.split('（')[0].slice(0, 48),
          fullIdentity: ident,
          age: ageVal,
          raceLabel: raceM ? raceM[1].trim() : '世界书在籍角色',
          body: bodyVal,
          faceHair: faceVal,
          personality: persVal,
          outfit: outVal,
          background: bgVal,
          uid: e.uid,
          bookName
        });
      }
    }
  }

  let parsedEntriesCount = 0;
  if (Object.keys(byName).length) {
    const wiName = byName['世界观/抽签库_姓名'] || '';
    const wiChar = byName['世界观/抽签库_性格'] || '';
    const wiFace = byName['世界观/抽签库_外貌'] || '';
    const wiHair = byName['世界观/抽签库_发妆与首饰'] || '';
    const wiBody = byName['世界观/抽签库_体型'] || '';
    const wiMqi = byName['世界观/抽签库_名器'] || '';
    const wiWear = byName['世界观/抽签库_着装'] || '';
    const wiJob = byName['世界观/抽签库_社会职业与副职'] || '';
    const trySet = (key, arr) => { if (arr && arr.length >= 3) { pools[key] = arr; parsedEntriesCount++; } };

    // 1. 姓名池 (世界观/抽签库_姓名)
    if (wiName) {
      trySet('surF', parseBlockItems(wiName, '庶民常见姓'));
      trySet('surY', parseBlockItems(wiName, '财阀与雅姓'));
      trySet('surC', parseBlockItems(wiName, '华族与古姓'));
      const g1 = parseBlockItems(wiName, '可爱日常名');
      const g2 = parseBlockItems(wiName, '优雅大小姐名');
      const g3 = parseBlockItems(wiName, '清冷高贵名');
      const g4 = parseBlockItems(wiName, '妖艳魅惑名');
      const mergedGiven = [...new Set([...g1, ...g2, ...g3, ...g4].filter(x => x.length >= 2))];
      trySet('given', mergedGiven);
    }

    // 2. 性格池 (同时兼容 3.0 的 底色_深层驱动 / 主色调_日常面具 / 点缀_ / 色气点_)
    trySet('base', parseSecLines(wiChar, '底色'));
    trySet('tone', parseSecLines(wiChar, '主色调'));
    trySet('dot', parseSecLines(wiChar, '点缀'));
    trySet('kink', parseSecLines(wiChar, '色气点'));

    // 3. 外貌池
    trySet('temper', parseSecLines(wiFace, '面部气质'));
    const memLip = parseSecLines(wiFace, '唇齿类');
    const memEye = parseSecLines(wiFace, '眼部类');
    if (memLip.length || memEye.length) trySet('memo', [...memLip, ...memEye]);
    trySet('faceShape', parseSecLines(wiFace, '脸型'));
    trySet('hairCol', parseSecLines(wiFace, '发色'));
    trySet('eyeShape', parseSecLines(wiFace, '日系眼型'));
    trySet('eyeCol', parseSecLines(wiFace, '独立瞳色'));
    trySet('pupilType', parseSecLines(wiFace, '异型瞳孔'));
    const skinRaw = extractYamlSectionLines(wiFace, '肤色');
    const skinParsed = [];
    for (const { trimmed } of skinRaw) {
      if (/^(真随机|铁律|注)[:：]?/.test(trimmed)) continue;
      const body = trimmed.replace(/^[^:：]+[:：]\s*/, '');
      for (const s of body.split(/[\/、]+/)) {
        const clean = s.trim();
        if (clean && clean.length >= 2 && clean.length <= 12) skinParsed.push(clean);
      }
    }
    trySet('skinCol', [...new Set(skinParsed)]);
    trySet('skinQ', parseSecLines(wiFace, '肌肤质感'));

    // 4. 名器池 (优先精确提取 现代魔导学院 v3.0 48型「类·型」及三维名器)
    const mqi48 = parseMqiLines(wiMqi, '七大屄部名器类与型');
    const mqi9 = parseBlockItems(wiMqi, '九种类型');
    if (mqi48.length >= 10) trySet('mqi', mqi48);
    else if (mqi9.length >= 5) trySet('mqi', mqi9);
    else trySet('mqi', parseSecLines(wiMqi, '七大屄部名器类与型'));

    const mOral = parseMqiLines(wiMqi, '口腔名器');
    const mAnal = parseMqiLines(wiMqi, '后庭名器');
    const mHip = parseMqiLines(wiMqi, '臀部名器');
    trySet('mqiOral', mOral.length >= 5 ? mOral : parseSecLines(wiMqi, '口腔名器'));
    trySet('mqiAnal', mAnal.length >= 5 ? mAnal : parseSecLines(wiMqi, '后庭名器'));
    trySet('mqiHip', mHip.length >= 5 ? mHip : parseSecLines(wiMqi, '臀部名器'));

    // 5. 发妆 & 着装 & 体型
    const hList = parseHairEntries(wiHair);
    if (hList.length >= 6) { pools.hairList = hList; parsedEntriesCount++; }
    const detMap = {};
    if (wiWear) {
      const tops = [];
      for (const m of wiWear.matchAll(/^\s{2,6}([^\s\[\]:：—]{3,24})\s+\[(?:全境界|一阶|二阶|三阶|四阶)[^\]]*\](.*)$/gm)) {
        const name = m[1].trim();
        if (/^(丝袜|材质|颜色|手套|鞋跟|内裤|暴露铁律|轮换)/.test(name)) continue;
        tops.push(name);
        const inlineDesc = String(m[2] || '').replace(/^[\s—\-:：|｜]+/, '').trim();
        if (inlineDesc && !detMap[name]) detMap[name] = inlineDesc;
      }
      if (tops.length >= 6) { pools.top = [...new Set(tops)]; parsedEntriesCount++; }
    }
    const wiExtDet = byName['世界观/抽签库_扩展服装详情']
      || Object.entries(byName).find(([k]) => /扩展服装详情/.test(k))?.[1]
      || '';
    if (wiExtDet) {
      for (const ln of wiExtDet.split('\n')) {
        const sep = ln.indexOf(' ||| ');
        if (sep > 0) {
          const k = ln.slice(0, sep).trim();
          const v = ln.slice(sep + 5).trim();
          detMap[k] = v;
          const kBase = k.split(/[（(]/)[0].trim();
          if (kBase && !detMap[kBase]) detMap[kBase] = v;
        }
      }
    }
    if (Object.keys(detMap).length) pools.dressDetailMap = detMap;
    if (wiBody) {
      const bMatches = [...wiBody.matchAll(/^\s*([^\s\|\n]{2,8}型)\s+([E-L]\s*\/\s*\d[^\n]*)/gm)].map(m => `${m[1].trim()}(${m[2].replace(/\s+/g, '').split('/').slice(0, 2).join('/')})`);
      if (bMatches.length >= 6) { pools.body = [...new Set(bMatches)]; parsedEntriesCount++; }
    }
    if (wiJob) {
      const hsJobs = parseBlockItems(wiJob, '高中生课余兼职池').filter(x => x.length >= 3 && x.length <= 18);
      const adJobs = parseBlockItems(wiJob, '成年与大学全职池').filter(x => x.length >= 3 && x.length <= 18);
      if (hsJobs.length >= 6) { pools.jobHS = hsJobs; parsedEntriesCount++; }
      if (adJobs.length >= 6) { pools.jobAdult = adJobs; parsedEntriesCount++; }
    }
  }

  const meta = {
    booksUsed: books,
    fromWorldbook: parsedEntriesCount > 0,
    parsedEntriesCount,
    surnameCount: pools.surF.length + pools.surY.length + pools.surC.length,
    givenCount: pools.given.length,
    bodyCount: pools.body.length,
    mqiCount: pools.mqi.length,
    builtinCount: Object.values(builtin).reduce((a, b) => a + b.length, 0)
  };
  _cachedParsed = { book: bookKey, pools, builtin, meta };
  return _cachedParsed;
}

/* --- Worldbook Character Scanner (for 人物档案库) --- */
export async function scanWorldbookCharacters(force = false) {
  const books = await resolveActiveBookNames();
  const key = books.join('|');
  if (!force && _cachedWbChars.key === key && _cachedWbChars.list.length) return _cachedWbChars.list;

  const out = new Map();
  const upsert = (name, patch) => {
    const n = String(name || '').trim();
    if (!n) return;
    const prev = out.get(n) || { name: n };
    out.set(n, { ...prev, ...patch, name: n });
  };

  for (const bookName of books) {
    const data = await loadBookData(bookName);
    if (!data || !data.entries) continue;
    for (const e of Object.values(data.entries)) {
      if (!e) continue;
      const cm = String(e.comment || '').split('\n')[0].trim();
      const ct = String(e.content || '');

      // Pattern A: 角色/<Name>/基础信息 OR YAML Basic_Info:
      if ((cm.startsWith('角色/') && !cm.includes('关系')) || (/Basic_Info:/i.test(ct) && /Name:/i.test(ct))) {
        if (/Gender:\s*"?男/.test(ct.slice(0, 600)) && !ct.slice(0, 600).includes('伪娘')) continue;
        const nm = (ct.match(/Name:\s*"([^"]+)"/) || [])[1] || (cm.startsWith('角色/') ? cm.split('/')[1] : '');
        if (!nm || nm.length > 24) continue;
        const age = (ct.match(/Age:\s*"?([^"\n]+)"?/) || [])[1] || '';
        const ident = (ct.match(/Identity:\s*"([^"]+)"/) || [])[1] || '';
        const arch = (ct.match(/Archetype:\s*"([^"]+)"/) || [])[1] || '';
        const race = (ct.match(/Race:\s*"([^"]+)"/) || [])[1] || '';
        const faceHair = (ct.match(/Face_Hair:\s*"([^"]+)"/) || [])[1] || '';
        const figM = ct.match(/Figure:\s*\|\s*\n([\s\S]{10,500}?)(?=\n\s*(?:Genitals|Personality_Traits):)/);
        const figure = figM ? figM[1].replace(/\n\s+/g, ' ').trim() : '';
        const style1 = (ct.match(/Style_1:\s*"([^"]+)"/) || [])[1] || '';
        const rkM = (ident + ' ' + ct.slice(0, 800)).match(/((?:未入阶|无等级\(F级\)|一阶|二阶|三阶|四阶|五阶)[^\s\/|]*)/);
        const charBase = {
          source: `世界书条目(${bookName})`,
          bookName,
          uid: e.uid,
          name: nm,
          age: age ? (/\d$/.test(age) ? age + '岁' : age) : '',
          role: ident,
          rank: rkM ? rkM[1] : '',
          raceLabel: race,
          body: figure,
          personality: arch,
          faceHair,
          outfit: style1,
          rawYaml: ct
        };
        charBase.isCrossover = !!findCrossoverCharTag(nm);
        charBase.naiPrompt = buildCharacterNaiFromWorldbook(charBase);
        upsert(nm, charBase);
      }

      // Pattern B: 在籍预设角色名录 (- 姓名: 描述)
      if (/在籍.*角色名录/.test(cm) || /在籍预设角色名录/.test(ct)) {
        for (const line of ct.split('\n')) {
          const m = line.match(/^\s*-\s*([^\s:：]{2,14})[:：]\s*(.+)$/);
          if (!m) continue;
          const nm = m[1].trim();
          const desc = m[2].trim();
          if (/^(说明|铁律|备注)/.test(nm)) continue;
          const rkM = desc.match(/((?:无等级\(F级\)|[一二三四五]阶)[^/\n]*)/);
          const bodyM = desc.match(/([E-L]杯[^/\n]*型)/);
          if (!out.has(nm)) {
            upsert(nm, {
              source: `世界书名录(${bookName})`,
              bookName,
              role: desc,
              rank: rkM ? rkM[1].trim() : '',
              body: bodyM ? bodyM[1].trim() : '',
              isCrossover: !!findCrossoverCharTag(nm),
              naiPrompt: buildCharacterNaiFromWorldbook({ name: nm, role: desc, body: bodyM ? bodyM[1].trim() : '' })
            });
          }
        }
      }
    }
  }

  const list = [...out.values()];
  _cachedWbChars = { key, list };
  return list;
}

export const CROSSOVER_CHAR_NAI_MAP = {
  // 蔚蓝档案 Blue Archive
  '调月莉音': 'rio (blue archive)', '生盐诺亚': 'noa (blue archive)', '尾刃康纳': 'kanna (blue archive)',
  '伊洛玛丽': 'mari (blue archive)', '飞鸟马时': 'toki (blue archive)', '空崎日奈': 'hina (blue archive)',
  '早濑优香': 'yuuka (blue archive)', '浦和花子': 'hanako (blue archive)', '一之濑明日奈': 'asuna (blue archive)',
  // 绝区零 Zenless Zone Zero
  '星见雅': 'hoshimi miyabi (zenless zone zero), fox ears', '月城柳': 'tsukishiro yanagi (zenless zone zero), glasses',
  '薇薇安·班希': 'vivian banshee (zenless zone zero)', '波可娜·费雷尼': 'pulchra fellini (zenless zone zero)',
  '伊芙琳·舒瓦利耶': 'evelyn chevalier (zenless zone zero)', '亚历山德丽娜·莎芭丝缇安': 'alexandrina sebastiane (zenless zone zero)',
  '朱鸢': 'zhu yuan (zenless zone zero)', '耀嘉音': 'astra yao (zenless zone zero)',
  '叶瞬光': 'ye shunguang (zenless zone zero)', '伊德海莉·墨菲': 'yidhari murphy (zenless zone zero)', '仪玄': 'yixuan (zenless zone zero)',
  // 胜利女神 NIKKE
  '吉尔提': 'guilty (nikke)', '坎西': 'quency (nikke)', '尼希利斯塔': 'nihilister (nikke)',
  '布兰儿': 'blanc (nikke), bunny ears', '普丽瓦蒂': 'privaty (nikke)', '桃乐丝': 'dorothy (nikke)',
  '梅登': 'maiden (nikke)', '毒蛇': 'viper (nikke)', '沃纶姆': 'volume (nikke)',
  '海伦': 'helm (nikke)', '灰姑娘': 'cinderella (nikke)', '神罚': 'modernia (nikke)',
  '玛律恰那': 'marciana (nikke)', '米哈拉': 'mihara (nikke)', '索达': 'soda (nikke)',
  '艾玛': 'emma (nikke)', '诺亚尔': 'noir (nikke), bunny ears', '诺伊斯': 'noise (nikke)',
  '迪塞尔': 'diesel (nikke)', '长发公主': 'rapunzel (nikke)', '阿妮斯': 'anis (nikke)',
  '露菲': 'rupee (nikke)', '梅里': 'mary (nikke)', '特蕾娜': 'trina (nikke)',
  // 碧蓝航线 Azur Lane
  '吾妻': 'azuma (azur lane)', '云仙': 'unzen (azur lane)', '大凤': 'taihou (azur lane)',
  '土佐': 'tosa (azur lane)', '樫野': 'kashino (azur lane), cow ears', '高雄': 'takao (azur lane)',
  '鸟海': 'choukai (azur lane)', '爱宕': 'atago (azur lane), dog ears', '金刚': 'kongou (azur lane)',
  '罗德尼': 'rodney (azur lane)', '普林斯顿': 'princeton (azur lane)', '企业': 'enterprise (azur lane)',
  '光辉': 'illustrious (azur lane)', '兴登堡': 'hindenburg (azur lane), horns', '可畏': 'formidable (azur lane)',
  '特伦托': 'trento (azur lane)', '不挠': 'indomitable (azur lane)', '埃吉尔': 'agir (azur lane), horns',
  '镇海': 'chen hai (azur lane)', '凯尔圣': 'kersaint (azur lane)', '北卡罗来纳': 'north carolina (azur lane)',
  '新泽西': 'new jersey (azur lane)', '腓特烈大帝': 'friedrich der grosse (azur lane)', '贝尔法斯特': 'belfast (azur lane)',
  '圣女贞德': 'jeanne d arc (azur lane)', '圣路易斯': 'st. louis (azur lane)', '埃尔宾': 'elbing (azur lane)',
  '天鹰': 'aquila (azur lane)', '定安': 'ting an (azur lane)', '扎拉': 'zara (azur lane)',
  '新奥尔良': 'new orleans (azur lane)', '赫敏': 'hermione (azur lane)', '马赛曲': 'marseillaise (azur lane)',
  '波拉': 'pola (azur lane)', '博尔扎诺': 'bolzano (azur lane)', '海因里希亲王': 'prinz heinrich (azur lane)',
  '的里雅斯特': 'trieste (azur lane)', '苏维埃贝拉罗斯': 'sovetskaya belorussiya (azur lane)', '豪': 'howe (azur lane)',
  '伏尔加': 'volga (azur lane)', '基洛夫': 'kirov (azur lane)', '古比雪夫': 'kuybyshev (azur lane)',
  '恰巴耶夫': 'chapayev (azur lane)', '提康德罗加': 'ticonderoga (azur lane)', '吕佐夫': 'lutzow (azur lane)',
  '甘古特': 'gangut (azur lane)', '福煦': 'foch (azur lane)', '雷根斯堡': 'regensburg (azur lane)',
  '里诺': 'reno (azur lane)', '喀琅施塔得': 'kronstadt (azur lane)', '阿尔及利亚': 'algerie (azur lane)',
  '敦刻尔克': 'dunkerque (azur lane)', '阿布鲁齐公爵': 'duca degli abruzzi (azur lane)', '柴郡': 'cheshire (azur lane), cat ears',
  '哈尔滨': 'harbin (azur lane)', '黎塞留': 'richelieu (azur lane)', '阿尔汉格尔斯克': 'arkhangelsk (azur lane)',
  '黛朵': 'dido (azur lane)', '利托里奥': 'littorio (azur lane)', '天狼星': 'sirius (azur lane)',
  '特拉法尔加': 'trafalgar (azur lane)', '葛兹·冯·伯利欣根': 'gotz von berlichingen (azur lane)',
  // 原神 & 崩铁 Genshin & HSR
  '雷电将军': 'raiden shogun (genshin impact)', '千织': 'chiori (genshin impact)', '甘雨': 'ganyu (genshin impact), horns',
  '丽莎': 'lisa (genshin impact)', '优菈': 'eula (genshin impact)', '克洛琳德': 'clorinde (genshin impact)',
  '丝柯克': 'skirk (genshin impact)', '娜维娅': 'navia (genshin impact)', '爱可菲': 'escoffier (genshin impact)',
  '琴': 'jean (genshin impact)', '申鹤': 'shenhe (genshin impact)', '罗莎莉亚': 'rosaria (genshin impact)',
  '姬子': 'himeko (honkai: star rail)', '花火': 'sparkle (honkai: star rail)', '阿格莱雅': 'aglaea (honkai: star rail)',
  '飞霄': 'feixiao (honkai: star rail)', '翡翠': 'jade (honkai: star rail)', '黄泉': 'acheron (honkai: star rail)',
  '黑天鹅': 'black swan (honkai: star rail)', '阮·梅': 'ruan mei (honkai: star rail)', '镜流': 'jingliu (honkai: star rail)',
  '卡芙卡（Kafka）': 'kafka (honkai: star rail)', '停云': 'tingyun (honkai: star rail), fox ears', '娜塔莎': 'natasha (honkai: star rail)',
  '希露瓦·朗道': 'serval (honkai: star rail)', '大丽花（康士坦丝）': 'constance (honkai: star rail)',
  // 约会大作战 / 刀剑神域 / 实教 / 其他经典同人
  '樱岛麻衣': 'sakurajima mai (seishun buta yarou)', '霞之丘诗羽': 'kasumigaoka utaha (saekano)',
  '喜多川海梦': 'kitagawa marin (sono bisque doll wa koi wo suru)',
  '一之濑帆波': 'ichinose honami (youkoso jitsuryoku)', '伊吹澪': 'ibuki mio (youkoso jitsuryoku)',
  '堀北铃音': 'horikita suzune (youkoso jitsuryoku)', '栉田桔梗': 'kushida kikyou (youkoso jitsuryoku)',
  '姬岛朱乃': 'himejima akeno (high school dxd)', '古蕾菲亚·路西菲格斯': 'grayfia lucifuge (high school dxd)',
  '五河琴里': 'itsuka kotori (date a live)', '八舞夕弦': 'yamai yuzuru (date a live)', '八舞耶俱矢': 'yamai kaguya (date a live)',
  '夜刀神十香': 'yatogami tohka (date a live)', '崇宫澪': 'takamiya mio (date a live)', '时崎狂三': 'tokisaki kurumi (date a live)',
  '星宫六喰': 'hoshimiya mukuro (date a live)', '本条二亚': 'honjou nia (date a live)', '诱宵美九': 'izayoi miku (date a live)',
  '镜野七罪': 'natsumi (date a live)', '鸢一折纸': 'tobiichi origami (date a live)',
  '结城明日奈': 'asuna (sword art online)', '绀野木绵季': 'yuuki (sword art online)', '桐谷直叶': 'kirigaya suguha (sword art online)',
  '更识楯无': 'sarashiki tatenashi (infinite stratos)', '塞西莉娅·奥尔卡特': 'cecilia alcott (infinite stratos)',
  '食蜂操祈': 'shokuhou misaki (toaru kagaku no railgun)', '入间美兔': 'iruma miu (danganronpa)',
  '舞园沙耶香': 'maizono sayaka (danganronpa)', '罪木蜜柑': 'tsumiki mikan (danganronpa)',
  '千斗五十铃': 'sento isuzu (amagi brilliant park)', '约尔福杰': 'yor forger (spy x family)',
  '菲伦': 'fern (sousou no frieren)', '春丽': 'chun-li (street fighter)',
  '凯特琳': 'caitlyn (league of legends)', '卡莎': 'kaisa (league of legends)', '艾瑞莉娅': 'irelia (league of legends)',
  '斑鸠': 'ikaruga (senran kagura)', '雪泉': 'yumi (senran kagura)',
  '山城恋': 'yamashiro ren (mato seihei no slave)', '优衣': 'yui (princess connect!)',
  '佐佐木咲恋': 'saren (princess connect!)', '姬宫真步': 'maho (princess connect!)', '星野静流': 'shizuru (princess connect!)',
  '花海咲季': 'hanami saki (idolmaster)', '花海佑芽': 'hanami ume (idolmaster)', '雨夜燕': 'amaya tsubame (idolmaster)', '姬崎莉波': 'himesaki rinami (idolmaster)',
  // 棕色尘埃2 Brown Dust 2
  '墨菲亚': 'morpeah (brown dust 2)', '奥利维尔': 'olivier (brown dust 2)', '威廉明娜': 'wilhelmina (brown dust 2)',
  '伊柯利普斯': 'eclipse (brown dust 2)', '安洁莉卡': 'angelica (brown dust 2)', '卢班希亚': 'luvencia (brown dust 2)',
  '格兰希特': 'granhildr (brown dust 2)', '泰瑞丝': 'teresse (brown dust 2)', '提尔': 'tyr (brown dust 2)',
  '班塔纳': 'ventana (brown dust 2)', '米卡艾拉': 'michaela (brown dust 2)', '罗安': 'loen (brown dust 2)',
  '莉亚特里斯': 'liatris (brown dust 2)', '西尔维娅': 'sylvia (brown dust 2)', '达丽安': 'darian (brown dust 2)',
  '露比雅': 'rubia (brown dust 2)', '戴安娜': 'diana (brown dust 2)',
  // 补充 NIKKE / 原神 / 崩铁 / 绝区零 / 约战 / 哥杀 / IS
  '鲁德米拉': 'ludmilla (nikke)', '娜由塔': 'nayuta (nikke)', '阿尔卡娜': 'arcana (nikke)', '薇尔维特': 'velvet (nikke), bunny ears',
  '尼可': 'nicole (genshin impact), elf ears', '菈乌玛': 'lauma (genshin impact), antlers',
  '真珠': 'pearl (honkai: star rail)', '希希芙': 'shishifu (zenless zone zero)',
  '风待八舞': 'yamai kazamachi (date a live)', '剑之圣女': 'sword maiden (goblin slayer)', '五反田兰': 'gotanda ran (infinite stratos)'
};

const SERIES_COPYRIGHT_MAP = {
  'blue archive': 'blue archive',
  'zenless zone zero': 'zenless zone zero',
  'nikke': 'goddess of victory: nikke',
  'azur lane': 'azur lane',
  'genshin impact': 'genshin impact',
  'honkai: star rail': 'honkai: star rail',
  'brown dust 2': 'brown dust 2',
  'date a live': 'date a live',
  'sword art online': 'sword art online',
  'infinite stratos': 'infinite stratos',
  'high school dxd': 'high school dxd',
  'seishun buta yarou': 'seishun buta yarou',
  'saekano': 'saenai heroine no sodatekata',
  'sono bisque doll wa koi wo suru': 'sono bisque doll wa koi wo suru',
  'youkoso jitsuryoku': 'youkoso jitsuryoku shijou shugi no kyoushitsu e',
  'toaru kagaku no railgun': 'toaru majutsu no index, toaru kagaku no railgun',
  'danganronpa': 'danganronpa (series)',
  'amagi brilliant park': 'amagi brilliant park',
  'spy x family': 'spy x family',
  'sousou no frieren': 'sousou no frieren',
  'street fighter': 'street fighter',
  'league of legends': 'league of legends',
  'senran kagura': 'senran kagura',
  'mato seihei no slave': 'mato seihei no slave',
  'princess connect!': 'princess connect!',
  'idolmaster': 'gakuen idolmaster, idolmaster',
  'goblin slayer': 'goblin slayer!'
};

function expandCrossoverWithSeries(rawTag) {
  const t = String(rawTag || '').trim();
  if (!t) return '';
  const m = t.match(/\(([^)]+)\)/);
  if (!m) return t;
  const seriesKey = m[1].trim().toLowerCase();
  const copyright = SERIES_COPYRIGHT_MAP[seriesKey] || seriesKey;
  if (!copyright) return t;
  const parts = t.split(',').map(x => x.trim()).filter(Boolean);
  const lowerAll = parts.map(x => x.toLowerCase());
  const copyTokens = copyright.split(',').map(x => x.trim()).filter(Boolean);
  const missing = copyTokens.filter(ct => !lowerAll.includes(ct.toLowerCase()));
  if (!missing.length) return parts.join(', ');
  // Insert standalone copyright/series tag right after the character tag!
  parts.splice(1, 0, ...missing);
  return parts.join(', ');
}

function normCharKey(s = '') {
  return String(s || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[·•・\s_-]+/g, '')
    .trim();
}

export function findCrossoverCharTag(name = '') {
  const n = String(name || '').trim();
  if (!n) return '';
  if (CROSSOVER_CHAR_NAI_MAP[n]) return expandCrossoverWithSeries(CROSSOVER_CHAR_NAI_MAP[n]);
  const base = n.replace(/[（(][^）)]*[）)]/g, '').trim();
  if (CROSSOVER_CHAR_NAI_MAP[base]) return expandCrossoverWithSeries(CROSSOVER_CHAR_NAI_MAP[base]);
  const normBase = normCharKey(n);
  if (!normBase) return '';
  // Extract alias inside parens too, e.g. 康士坦丝
  const parenM = n.match(/[（(]([^）)]+)[）)]/);
  const parenNorm = parenM ? normCharKey(parenM[1]) : '';
  for (const [k, v] of Object.entries(CROSSOVER_CHAR_NAI_MAP)) {
    const nk = normCharKey(k);
    if (nk === normBase || (parenNorm && nk === parenNorm)) return expandCrossoverWithSeries(v);
    const kpM = k.match(/[（(]([^）)]+)[）)]/);
    if (kpM && normCharKey(kpM[1]) === normBase) return expandCrossoverWithSeries(v);
    // Allow prefix match ONLY when dictionary key has a middle dot/full Western surname (e.g. 薇薇安·班希 -> 薇薇安)
    if (normBase.length >= 2 && /[·•（(]/.test(k) && nk.startsWith(normBase)) return expandCrossoverWithSeries(v);
  }
  return '';
}

export function ensureCrossoverTagInPrompt(rawPrompt, charName = '') {
  const base = sanitizeNai45Tags(rawPrompt || '');
  const fullTag = sanitizeNai45Tags(findCrossoverCharTag(charName));
  if (!fullTag) return base;
  const tagParts = fullTag.split(',').map(x => x.trim()).filter(Boolean);
  const charToken = tagParts[0] || '';
  const seriesToken = tagParts[1] || '';
  const baseTokens = base ? base.split(',').map(x => x.trim()).filter(Boolean) : [];
  const lowerSet = new Set(baseTokens.map(t => t.toLowerCase()));
  const hasChar = charToken && lowerSet.has(charToken.toLowerCase());
  const hasSeries = !seriesToken || lowerSet.has(seriesToken.toLowerCase());
  if (hasChar && hasSeries) return base;

  // Remove any bare/partial duplicate of the character or series tokens so we insert the full canonical pair cleanly
  const charBare = charToken.replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();
  const filtered = baseTokens.filter(t => {
    const tl = t.toLowerCase();
    if (tagParts.some(p => p.toLowerCase() === tl)) return false;
    if (charBare && tl === charBare) return false;
    return true;
  });
  const cleaned = filtered.join(', ');
  if (!cleaned) return sanitizeNai45Tags(`1girl, solo, very aesthetic, masterpiece, no text, ${fullTag}`);
  const anchor = cleaned.match(/(1girl,\s*solo(?:,\s*very aesthetic)?(?:,\s*masterpiece)?(?:,\s*no text)?)/i);
  if (anchor) {
    return sanitizeNai45Tags(cleaned.replace(anchor[1], `${anchor[1]}, ${fullTag}`));
  }
  return sanitizeNai45Tags(`1girl, solo, ${fullTag}, ${cleaned}`);
}

const HAIR_COLOR_MAP = [
  [/玄墨黛|乌黑|黑发|黑长直|纯黑发|黑短发|黑卷发/, 'black hair', 'black'],
  [/霜月银|银白|银发|月银|白银/, 'silver hair', 'silver'],
  [/白发|雪白发|纯白发/, 'white hair', 'white'],
  [/铂金|浅金|白金/, 'platinum blonde hair', 'platinum blonde'],
  [/流霞金|金发|金色发|灿金/, 'blonde hair', 'blonde'],
  [/暮云紫|淡紫|紫发|堇紫|薰衣草/, 'purple hair', 'purple'],
  [/绯樱粉|樱粉|粉发|粉红发|桃粉/, 'pink hair', 'pink'],
  [/酒红|暗红发|绯红发/, 'wine red hair', 'wine red'],
  [/烈焰红|红发|赤红发|赤发|绯发/, 'red hair', 'red'],
  [/深海绀蓝|绀蓝|藏蓝|宝蓝|深蓝发/, 'dark blue hair', 'dark blue'],
  [/水蓝|天蓝|浅蓝发|蓝发/, 'blue hair', 'blue'],
  [/翡翠碧绿|翠绿|墨绿|绿发|碧绿/, 'green hair', 'green'],
  [/秋栗暖棕|栗棕|栗发/, 'chestnut brown hair', 'chestnut brown'],
  [/琥珀棕|茶棕|棕发|咖啡发|褐发/, 'brown hair', 'brown'],
  [/亚麻|灰棕|银灰发|灰发/, 'grey hair', 'grey'],
  [/橘发|橙发|蜜橘/, 'orange hair', 'orange']
];

const HIGHLIGHT_COLOR_WORDS = [
  [/挑染[^，。；\s]*(?:绯红|深红|赤红|酒红|红)|(?:绯红|深红|赤红|酒红|红)色?挑染|挑染红|红挑染/, 'red streaks, streaked hair'],
  [/挑染[^，。；\s]*(?:蓝|绀|蔚蓝)|(?:深蓝|水蓝|天蓝|蓝)色?挑染|蓝挑染/, 'blue streaks, streaked hair'],
  [/挑染[^，。；\s]*(?:紫|堇)|(?:淡紫|暮紫|紫)色?挑染|紫挑染/, 'purple streaks, streaked hair'],
  [/挑染[^，。；\s]*(?:粉|樱)|(?:樱粉|粉)色?挑染|粉挑染/, 'pink streaks, streaked hair'],
  [/挑染[^，。；\s]*(?:金|淡金)|(?:鎏金|金)色?挑染|金挑染/, 'blonde streaks, streaked hair'],
  [/挑染[^，。；\s]*(?:银|白)|(?:银白|白|银)色?挑染|白挑染|银挑染/, 'silver streaks, streaked hair'],
  [/挑染[^，。；\s]*(?:绿|碧|翠)|(?:翠绿|绿)色?挑染|绿挑染/, 'green streaks, streaked hair']
];

function extractHairDetailsFromText(txt = '') {
  const s = String(txt || '');
  const out = [];
  // Primary hair color: check dedicated hair segment first to avoid eye/skin words polluting hair
  const hairSeg = (s.match(/(?:发型|发色|头发|发)[:：]?\s*([^\n｜|·]+(?:[·｜][^\n]*?(?:发|染|鬓|马尾|卷|直|发髻|刘海)[^\n｜|]*)?)/) || [''])[0] || s;
  for (const [re, tag] of HAIR_COLOR_MAP) {
    if (re.test(hairSeg)) { out.push(tag); break; }
  }
  if (!out.length) {
    for (const [re, tag] of HAIR_COLOR_MAP) {
      if (re.test(s)) { out.push(tag); break; }
    }
  }
  // Highlights / Inner-color / Gradient / Two-tone
  let matchedHighlightCol = false;
  for (const [re, tag] of HIGHLIGHT_COLOR_WORDS) {
    if (re.test(s)) { out.push(tag); matchedHighlightCol = true; }
  }
  if (/内层双色挑染|内层挑染|双色挑染/.test(s)) out.push('two-tone hair, inner hair color, multicolored hair');
  else if (/挂耳染|耳后隐藏/.test(s)) out.push('peekaboo bangs, inner hair color, hair highlights');
  else if (/发尾渐变|渐变染|渐变发/.test(s)) out.push('gradient hair, ombre hair');
  else if (/挑染|双色发|混色/.test(s) && !matchedHighlightCol) out.push('streaked hair, hair highlights, multicolored hair');
  else if (matchedHighlightCol) out.push('multicolored hair');

  // Hair style & length
  if (/双马尾/.test(s)) out.push('twintails');
  else if (/侧马尾/.test(s)) out.push('side ponytail');
  else if (/高马尾/.test(s)) out.push('high ponytail');
  else if (/马尾/.test(s)) out.push('ponytail');
  if (/高盘髻|盘发|盘髻|发髻|丸子头/.test(s)) out.push('hair bun, updo');
  if (/双长辫|双麻花/.test(s)) out.push('twin braids');
  else if (/单侧长辫|长辫|麻花辫|编发/.test(s)) out.push('side braid, braided hair');
  if (/钻头卷/.test(s)) out.push('twin drills, ringlets');
  else if (/波浪卷|大波浪|大卷|卷发/.test(s)) out.push('long wavy hair, voluminous curls');
  else if (/姬发式/.test(s)) out.push('hime cut, blunt bangs, long straight hair');
  else if (/齐脖|短发|波波头|bob/.test(s)) out.push('short bob hair');
  else if (/齐肩|中长发|锁骨发/.test(s)) out.push('medium hair');
  else if (/长直|黑长直|及腰|及臀|超长发|长发/.test(s)) out.push(/超长|及臀/.test(s) ? 'very long straight hair' : 'long straight hair');

  if (/空气刘海|薄刘海/.test(s)) out.push('wispy bangs');
  else if (/齐刘海/.test(s)) out.push('blunt bangs');
  else if (/斜刘海|偏分/.test(s)) out.push('parted bangs');
  if (/呆毛/.test(s)) out.push('ahoge');
  return [...new Set(out)];
}

function extractEyeDetailsFromText(txt = '') {
  const s = String(txt || '');
  const out = [];
  const eyeSeg = (s.match(/(?:眸|眼型|瞳色|眼睛|瞳)[:：]?\s*([^\n｜|]+(?:\/[^\n｜|]+)*)/) || [''])[0] || s;

  if (/异色瞳|左右.*异色|双色瞳/.test(s)) {
    out.push('heterochromia');
    const cols = [];
    if (/金|鎏金/.test(eyeSeg)) cols.push('golden');
    if (/红|赤|绯/.test(eyeSeg)) cols.push('red');
    if (/蓝|海蓝|冰蓝/.test(eyeSeg)) cols.push('blue');
    if (/紫|暮紫/.test(eyeSeg)) cols.push('purple');
    if (/绿|翠|碧/.test(eyeSeg)) cols.push('green');
    if (/银|灰/.test(eyeSeg)) cols.push('silver');
    if (cols.length >= 2) out.push(`${cols[0]} and ${cols[1]} eyes`);
  } else {
    const eyeMap = [
      [/鎏金瞳|金瞳|金色眼|金眸|琥珀金/, 'golden eyes'],
      [/翡翠绿瞳|绿瞳|翠瞳|碧绿|绿眸/, 'emerald green eyes'],
      [/绯红瞳|赤瞳|血红|红瞳|红眸|赤眸/, 'crimson eyes'],
      [/暮紫瞳|紫瞳|淡紫|紫眸/, 'violet eyes'],
      [/深海蓝瞳|海蓝|冰蓝|蓝瞳|蓝眸/, 'blue eyes'],
      [/琥珀橙瞳|橙瞳|橘瞳|琥珀瞳/, 'amber eyes'],
      [/暖栗瞳|棕瞳|茶瞳|褐瞳/, 'brown eyes'],
      [/粉瞳|桃粉瞳/, 'pink eyes'],
      [/银瞳|灰瞳|银灰/, 'silver eyes'],
      [/黑瞳|墨瞳/, 'black eyes']
    ];
    for (const [re, tag] of eyeMap) {
      if (re.test(eyeSeg)) { out.push(tag); break; }
    }
    if (!out.length) {
      for (const [re, tag] of eyeMap) {
        if (re.test(s)) { out.push(tag); break; }
      }
    }
  }
  if (/金环|环瞳|瞳缘鎏金/.test(s)) out.push('ringed eyes, golden pupils');
  if (/竖裂|竖瞳|猫眼/.test(s)) out.push('slit pupils');
  if (/心形.*瞳/.test(s)) out.push('heart-shaped pupils');
  if (/吊梢眼|眼尾.*上挑|丹凤眼/.test(s)) out.push('tsurime, sharp eyes');
  else if (/狐狸眼/.test(s)) out.push('fox eyes, tsurime');
  else if (/半睁|慵懒眼|下垂眼/.test(s)) out.push('tareme, half-closed eyes');
  else if (/猫系大眼|圆润.*大眼/.test(s)) out.push('large round eyes');
  if (/卧蚕/.test(s)) out.push('aegyo sal');
  if (/泪痣|眼角.*痣|眼下.*痣/.test(s)) out.push('mole under eye');
  return [...new Set(out)];
}

function extractMemoryAndSkinTags(txt = '') {
  const s = String(txt || '');
  const out = [];
  for (const [k, v] of Object.entries(SKIN_EN)) {
    if (s.includes(k)) { out.push(v); break; }
  }
  if (/眼镜|金丝镜|黑框/.test(s)) out.push(/半框/.test(s) ? 'semi-rimless eyewear, glasses' : 'glasses');
  if (/虎牙/.test(s)) out.push('fang');
  if (/唇色.*深红|红唇/.test(s)) out.push('red lips, glossy lips');
  else if (/下唇.*厚|厚唇|丰唇/.test(s)) out.push('plump lips, parted lips');
  if (/唇痣|嘴角.*痣/.test(s)) out.push('mole near mouth');
  if (/雀斑/.test(s)) out.push('freckles');
  if (/兔耳/.test(s)) out.push('bunny ears');
  if (/狐耳/.test(s)) out.push('fox ears');
  if (/猫耳/.test(s)) out.push('cat ears');
  if (/犬耳|狗耳/.test(s)) out.push('dog ears');
  if (/精灵耳|尖耳/.test(s)) out.push('pointy ears');
  if (/龙角|犄角|魔角/.test(s)) out.push('horns');
  if (/恶魔翼|蝙蝠翼/.test(s)) out.push('demon wings');
  if (/后腰.*腰窝|腰窝/.test(s)) out.push('dimples of venus');
  if (/锁骨/.test(s)) out.push('collarbone');
  if (/苍白|病弱/.test(s)) out.push('pale skin');
  return [...new Set(out)];
}

function extractAgeAndBodyTags(ageStr = '', bodyStr = '') {
  const out = [];
  const ageNum = parseInt(String(ageStr || ''), 10) || 0;
  if (ageNum >= 30) out.push('mature female, milf');
  else if (ageNum >= 23) out.push('mature young woman');
  else if (ageNum >= 18) out.push('young woman');
  else if (ageNum >= 15) out.push('youthful, slim waist');

  const b = String(bodyStr || '');
  if (/泰坦|巨人|极臀|L罩杯|K罩杯|L\/|K\//.test(b)) {
    out.push('1.25::gigantic breasts, huge ass, wide hips, thick thighs, hourglass figure::');
  } else if (/压迫|巨乳|J罩杯|I罩杯|J\/|I\//.test(b)) {
    out.push('1.2::huge breasts, wide hips, thick thighs, curvy volumetric figure::');
  } else if (/肥美|丰艳|丰满|G罩杯|H罩杯|G\/|H\//.test(b)) {
    out.push('1.15::huge breasts, curvy body, wide hips, narrow waist, thick thighs::');
  } else if (/妖娆|矫健|健美|E罩杯|F罩杯|E\/|F\//.test(b)) {
    out.push('1.1::large breasts, slender waist, curvy hips, toned thighs::');
  } else if (/贫乳|微乳|飞机场|A罩杯|B罩杯/.test(b)) {
    out.push('small breasts, slender body');
  } else if (/纤细|骨感|娇小/.test(b)) {
    out.push('slender, petite, large breasts');
  } else {
    out.push('1.15::huge breasts, wide hips, curvy volumetric figure::');
  }
  if (/高挑|17[2-9]|18\d/.test(b)) out.push('tall female, long legs');
  if (/丰腴|肉感|蜜臀/.test(b)) out.push('voluptuous, plump thighs');
  return out;
}

export function buildCharacterNaiFromWorldbook(ch) {
  const crossoverTag = findCrossoverCharTag(ch.name);
  // Strictly separate physical/face text from outfit text so outfit colors never pollute hair/eyes!
  const physText = `${ch.faceHair || ''} ${ch.body || ''} ${ch.raceLabel || ''} ${ch.personality || ''}`;
  const outText = `${ch.outfit || ''}`;
  const hairTags = extractHairDetailsFromText(physText);
  const eyeTags = extractEyeDetailsFromText(physText);
  const memSkinTags = extractMemoryAndSkinTags(physText);
  const ageBodyTags = extractAgeAndBodyTags(ch.age || '', ch.body || physText);

  const outfitHints = [];
  if (/黑丝|黑色.*丝袜/.test(outText)) outfitHints.push('sheer black pantyhose');
  else if (/白丝|珍珠白.*袜/.test(outText)) outfitHints.push('sheer white stockings');
  else if (/肉丝|肉色.*袜/.test(outText)) outfitHints.push('glossy nude pantyhose');
  if (/吊带袜|长筒袜/.test(outText)) outfitHints.push('thighhighs, garter straps');
  if (/长手套|手套/.test(outText)) outfitHints.push('elbow gloves');
  if (/旗袍/.test(outText)) outfitHints.push('cheongsam');
  else if (/和服|振袖|巫女/.test(outText)) outfitHints.push('japanese clothes');
  else if (/水手服|制服|百褶裙/.test(outText)) outfitHints.push('school uniform, pleated miniskirt');
  else if (/女仆/.test(outText)) outfitHints.push('maid outfit');
  else if (/夹克|战术/.test(outText)) outfitHints.push('cropped jacket, uniform');

  const raceWeight = resolveRaceWeightTag(`${ch.raceLabel || ''} ${physText}`);
  const parts = [
    '1girl', 'solo', 'very aesthetic', 'masterpiece', 'no text',
    crossoverTag,
    raceWeight,
    ...hairTags,
    ...eyeTags,
    ...memSkinTags,
    ...ageBodyTags,
    ...outfitHints,
    'no bra', 'detailed face, indoor lighting'
  ].filter(Boolean);
  return sanitizeNai45Tags(parts.join(', '));
}

export function cryptoRandomFloat() {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
  } catch {}
  return Math.random();
}

export function pick(arr) {
  if (!arr || !arr.length) return '';
  return arr[Math.floor(cryptoRandomFloat() * arr.length)];
}

const HAIR_COLOR_EN = {
  '玄墨黛': 'black hair', '暮云紫': 'purple hair', '霜月银': 'silver hair', '绯樱粉': 'pink hair',
  '琥珀棕': 'brown hair', '秋栗暖棕': 'chestnut brown hair', '流霞金': 'blonde hair', '深海绀蓝': 'dark blue hair',
  '翡翠碧绿': 'green hair', '酒红': 'wine red hair', '烈焰红': 'red hair', '铂金': 'platinum blonde hair'
};
const EYE_COLOR_EN = {
  '鎏金瞳': 'golden eyes', '翡翠绿瞳': 'emerald green eyes', '绯红瞳': 'crimson eyes', '暮紫瞳': 'violet eyes',
  '深海蓝瞳': 'deep blue eyes', '琥珀橙瞳': 'amber eyes', '暖栗瞳': 'warm brown eyes', '左右完全异色瞳': 'heterochromia eyes'
};
const SKIN_EN = {
  '冷雪白': 'pale porcelain skin', '冷粉白': 'fair rosy skin', '陶瓷冷白': 'pale skin', '象牙白': 'ivory fair skin',
  '暖杏蜜桃皮': 'warm fair skin', '浅橄榄色': 'light olive skin', '浅小麦色': 'light tan skin',
  '蜂蜜小麦色': 'honey tanned skin', '焦糖蜜色': 'caramel tanned skin', '健康古铜色': 'sun-tanned bronze skin',
  '琥珀蜜棕': 'dark brown skin', '暖可可棕': 'cocoa dark skin', '深巧克力色': 'deep dark skin', '黑曜丝绒色': 'glossy ebony skin'
};
const STOCKING_COL_EN = {
  '纯黑': 'black', '珍珠白': 'white', '油亮纯白': 'glossy white', '深炭灰': 'charcoal grey',
  '靛蓝': 'navy blue', '酒红': 'burgundy red', '肉色油亮': 'sheer nude'
};

export function sanitizeNai45Tags(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/[\r\n]+/g, ', ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/,+/g, ',')
    .replace(/^,\s*|,\s*$/g, '');
}

export function resolveRaceWeightTag(raceOrText = '') {
  const txt = String(raceOrText || '');
  const rw = (loadConfig().raceWeights) || DEFAULT_RACE_NAI_WEIGHTS;
  if (/黑皮|棕皮|黑曜|巧克力|可可|琥珀蜜棕|ebony|dark-skinned/i.test(txt)) return rw.ebony || DEFAULT_RACE_NAI_WEIGHTS.ebony;
  if (/拉美|巴西|古铜|焦糖|蜂蜜小麦|latina/i.test(txt)) return rw.latina || DEFAULT_RACE_NAI_WEIGHTS.latina;
  if (/斯拉夫|东欧|俄|slavic/i.test(txt)) return rw.slavic || DEFAULT_RACE_NAI_WEIGHTS.slavic;
  if (/地中海|南欧|法语|意语|西语|mediterranean/i.test(txt)) return rw.med || DEFAULT_RACE_NAI_WEIGHTS.med;
  if (/北欧|日耳曼|英美|欧陆|白人|caucasian|nordic/i.test(txt)) return rw.nordic || DEFAULT_RACE_NAI_WEIGHTS.nordic;
  if (/混血|日欧|跨国|hafu|eurasian/i.test(txt)) return rw.hafu || DEFAULT_RACE_NAI_WEIGHTS.hafu;
  return rw.local || DEFAULT_RACE_NAI_WEIGHTS.local;
}

export function applyRaceWeightsToPrompt(rawPrompt, raceOrText = '', charName = '') {
  const base = sanitizeNai45Tags(rawPrompt || '1girl, solo, very aesthetic, masterpiece, no text');
  const raceWeight = sanitizeNai45Tags(resolveRaceWeightTag(raceOrText + ' ' + base));
  let res = base;
  // If user already has ::weight:: around race keywords, preserve/upgrade; otherwise insert weighted race block right after no text/solo
  if (!/\d\.\d+::[^:]*(japanese|caucasian|slavic|mediterranean|latina|dark-skinned|ebony|hafu|eurasian)/.test(base)) {
    const cleaned = base
      .replace(/\b(japanese anime woman|japanese woman|caucasian|slavic beauty|mediterranean woman|latina|dark-skinned beauty|eurasian hafu beauty)\b\s*,?\s*/gi, '')
      .replace(/,\s*,+/g, ', ')
      .replace(/^,\s*|,\s*$/g, '');
    if (!cleaned) res = sanitizeNai45Tags(`1girl, solo, very aesthetic, masterpiece, no text, ${raceWeight}`);
    else {
      const anchor = cleaned.match(/(1girl,\s*solo(?:,\s*very aesthetic)?(?:,\s*masterpiece)?(?:,\s*no text)?)/i);
      res = anchor
        ? sanitizeNai45Tags(cleaned.replace(anchor[1], `${anchor[1]}, ${raceWeight}`))
        : sanitizeNai45Tags(`${raceWeight}, ${cleaned}`);
    }
  }
  return charName ? ensureCrossoverTagInPrompt(res, charName) : res;
}

export function buildNai45Prompt(sk, extraScene = '') {
  const phys = `${sk.hairColor || ''} ${sk.eyeColor || ''} ${sk.skin || ''} ${sk.faceHair || ''}`;
  const hairTags = extractHairDetailsFromText(phys);
  const eyeTags = extractEyeDetailsFromText(phys);
  const memSkinTags = extractMemoryAndSkinTags(phys);
  const ageBodyTags = extractAgeAndBodyTags(sk.age || '', sk.body || '');
  const stc = Object.entries(STOCKING_COL_EN).find(([k]) => (sk.stockingColor || sk.outfit || '').includes(k))?.[1] || 'black';
  const raceWeight = resolveRaceWeightTag(`${sk.raceLabel || ''} ${sk.skin || ''} ${sk.raceImg || ''}`);
  const parts = [
    '1girl', 'solo', 'very aesthetic', 'masterpiece', 'no text',
    raceWeight,
    ...memSkinTags,
    ...(hairTags.length ? hairTags : ['long glossy hair']),
    sk.hairImg || '',
    ...(eyeTags.length ? eyeTags : ['detailed eyes']),
    ...ageBodyTags,
    `${stc} sheer pantyhose`, `${stc} elbow gloves`, 'high heels',
    'alluring expression', 'looking at viewer', 'depth of field', 'cinematic lighting',
    extraScene
  ].filter(Boolean);
  return sanitizeNai45Tags(parts.join(', '));
}

export function rollFullSkeleton(pools, opts = {}) {
  const isForeign = opts.forceForeign ? true : (opts.forceLocal ? false : (cryptoRandomFloat() < 0.25));
  const rw = (loadConfig().raceWeights) || DEFAULT_RACE_NAI_WEIGHTS;
  let nm = '', raceLabel = '本土和风系', residency = '本土居民', lang = '日语', body = '', skin = '', raceImg = rw.local || DEFAULT_RACE_NAI_WEIGHTS.local;

  // Step 1: Resolve Age, Academy Stage (高一/高二/高三/大学部/成年), Department & Origin
  const trackId = opts.trackId || '';
  const tier = opts.tier || '';
  let stageBucket = 'hs'; // 'hs' | 'uni' | 'adult'
  let ageNum = 19;
  let hsGrade = 2; // 1=高一, 2=高二, 3=高三
  let origin = opts.origin || pick(['庶民', '庶民', '财阀官僚', '华族名门']);
  let foreignResObj = null;

  if (isForeign) {
    let resPool = FOREIGN_RESIDENCIES;
    if (trackId === 'campus') resPool = FOREIGN_RESIDENCIES.filter(x => x.jobMode !== 'adult');
    else if (trackId === 'milf') resPool = FOREIGN_RESIDENCIES.filter(x => x.key === 'diplomat_wife' || x.key === 'faculty' || x.key === 'exec_model');
    else if (tier === 'C') resPool = FOREIGN_RESIDENCIES.filter(x => x.jobMode === 'hs' || x.jobMode === 'uni');
    else if (tier === 'S') resPool = FOREIGN_RESIDENCIES.filter(x => x.jobMode === 'adult' || x.jobMode === 'uni');
    foreignResObj = pick(resPool.length ? resPool : FOREIGN_RESIDENCIES);
    residency = foreignResObj.label;
    stageBucket = foreignResObj.jobMode;
    ageNum = foreignResObj.minAge + Math.floor(cryptoRandomFloat() * (foreignResObj.maxAge - foreignResObj.minAge + 1));
    if (stageBucket === 'hs') hsGrade = ageNum === 18 ? 1 : (ageNum === 19 ? 2 : 3);
  } else {
    if (trackId === 'campus') {
      const r = cryptoRandomFloat();
      if (r < 0.75) { stageBucket = 'hs'; hsGrade = pick([1, 2, 3]); ageNum = 17 + hsGrade; }
      else { stageBucket = 'uni'; ageNum = 21 + Math.floor(cryptoRandomFloat() * 3); }
    } else if (trackId === 'milf') {
      stageBucket = 'adult';
      ageNum = 34 + Math.floor(cryptoRandomFloat() * 13);
    } else if (trackId === 'career') {
      stageBucket = cryptoRandomFloat() < 0.3 ? 'uni' : 'adult';
      ageNum = stageBucket === 'uni' ? (21 + Math.floor(cryptoRandomFloat() * 4)) : (24 + Math.floor(cryptoRandomFloat() * 14));
    } else if (tier === 'C') {
      stageBucket = cryptoRandomFloat() < 0.8 ? 'hs' : 'uni';
      if (stageBucket === 'hs') { hsGrade = pick([1, 1, 2, 3]); ageNum = 17 + hsGrade; }
      else ageNum = 21 + Math.floor(cryptoRandomFloat() * 2);
    } else if (tier === 'S') {
      stageBucket = cryptoRandomFloat() < 0.35 ? 'uni' : 'adult';
      ageNum = stageBucket === 'uni' ? (22 + Math.floor(cryptoRandomFloat() * 3)) : (26 + Math.floor(cryptoRandomFloat() * 15));
    } else {
      const r = cryptoRandomFloat();
      if (r < 0.52) { stageBucket = 'hs'; hsGrade = pick([1, 2, 3]); ageNum = 17 + hsGrade; }
      else if (r < 0.78) { stageBucket = 'uni'; ageNum = 21 + Math.floor(cryptoRandomFloat() * 4); }
      else { stageBucket = 'adult'; ageNum = 25 + Math.floor(cryptoRandomFloat() * 14); }
    }
  }

  const age = `${ageNum}岁`;
  const gradeNames = { 1: '高一', 2: '高二', 3: '高三' };
  let dept = '';
  if (stageBucket === 'hs') {
    if (origin === '华族名门' || tier === 'A' || tier === 'S') dept = '一科生（银樱花冠）';
    else if (origin === '财阀官僚' || tier === 'B') dept = pick(['一科生（银樱花冠）', '二科生（普通实技班）']);
    else dept = pick(['二科生（普通实技班）', '三科生（杂草班）']);
  } else if (stageBucket === 'uni') {
    dept = pick(['圣樱院大学部（白金真理塔）', '圣樱院大学部（联合魔导研究所）', '圣樱院大学部（实技专修院）']);
  } else {
    dept = isForeign ? foreignResObj.label.split('（')[0] : pick(['新东京成年魔导精英', '圣樱院成年教职/校医圈', '首都圈政商名流圈']);
  }

  const gradeLabel = stageBucket === 'hs'
    ? (isForeign ? `圣樱院${gradeNames[hsGrade]}·${dept}（${foreignResObj.key === 'returnee_hs' ? '外籍归国子女' : '国际交换生'}）` : `圣樱院${gradeNames[hsGrade]}·${dept}（${origin}）`)
    : (stageBucket === 'uni'
      ? (isForeign ? `${dept}（外籍联合培养留学生）` : `${dept}（${origin}）`)
      : (isForeign ? `${foreignResObj.label.split('（')[0]}` : `${dept}（${origin}）`));

  // Step 2: Combat Class & Social Job / Part-Time / Side-Hustle
  const combatClass = pick(COMBAT_CLASSES);
  const hsPool = (pools.jobHS && pools.jobHS.length) ? pools.jobHS : FALLBACK_POOLS.jobHS;
  const adPool = (pools.jobAdult && pools.jobAdult.length) ? pools.jobAdult : FALLBACK_POOLS.jobAdult;

  let jobType = '', socialJob = '';
  if (stageBucket === 'hs') {
    // High schoolers MUST NEVER hold full-time adult posts!
    if (cryptoRandomFloat() < 0.28) {
      jobType = '专心学业与社团';
      socialJob = `${pick(HS_CLUBS)}（无校外打工）`;
    } else {
      const pickedJob = pick(hsPool);
      const isSide = /Coser|写真|博主|暗网|盲盒|陪伴|女王|荷官|地偶|伴游/.test(pickedJob);
      jobType = isSide ? '副职(在校生)' : '兼职(在校生)';
      socialJob = `${pickedJob}（兼${pick(HS_CLUBS)}）`;
    }
  } else if (stageBucket === 'uni') {
    if (cryptoRandomFloat() < 0.5) {
      const pickedJob = pick(hsPool);
      jobType = '副职/兼职(大学部)';
      socialJob = pickedJob;
    } else {
      jobType = '正式/特聘职业(大学部)';
      socialJob = pick(adPool);
    }
  } else {
    jobType = '正式全职';
    if (isForeign && foreignResObj && foreignResObj.fixedJobs && cryptoRandomFloat() < 0.65) {
      socialJob = pick(foreignResObj.fixedJobs);
    } else {
      socialJob = pick(adPool);
    }
  }

  // Step 3: Race, Name, Skin, Body (Foreign H/3+ floor strictly preserved)
  if (isForeign) {
    const r = pick(RACE_PROFILES);
    raceLabel = r.label;
    lang = r.lang;
    skin = pick(r.skins);
    body = pick(r.bodies);
    raceImg = r.img;
    nm = r.id === 'hafu' ? `${pick(r.ln)}·${pick(r.fn)}` : `${pick(r.fn)}·${pick(r.ln)}`;
  } else {
    const sur = origin === '华族名门' ? pick(pools.surC) : (origin === '财阀官僚' ? pick(pools.surY) : pick(pools.surF));
    nm = sur + pick(pools.given);
    let bodyPool = pools.body;
    if (stageBucket === 'hs') {
      bodyPool = hsGrade <= 2 ? pools.body.slice(1, Math.min(pools.body.length, 8)) : pools.body.slice(3, Math.min(pools.body.length, 10));
    } else if (pools.body.length >= 6) {
      bodyPool = pools.body.slice(Math.floor(pools.body.length / 2));
    }
    body = pick(bodyPool.length ? bodyPool : pools.body);
    skin = pick(['冷雪白', '冷粉白', '象牙白', '自然嫩黄皮', '暖杏蜜桃皮', '浅小麦色', '焦糖蜜色']);
  }

  const hairObj = pick(pools.hairList) || { name: '波浪卷发', img: 'long wavy hair' };
  const rWill = cryptoRandomFloat() * 100;
  const will = rWill < 25 ? '脆弱' : (rWill < 80 ? '普通' : '坚固');
  const tone1 = pick(pools.tone);
  const tone2 = pick(pools.tone.filter(x => x !== tone1)) || tone1;
  const kink1 = pick(pools.kink);
  const kink2 = pick(pools.kink.filter(x => x !== kink1)) || kink1;
  const darkSkin = /焦糖|古铜|琥珀|可可|巧克力|黑曜/.test(skin);
  const skCol = darkSkin && cryptoRandomFloat() < 0.55 ? pick(['珍珠白', '油亮纯白', '肉色油亮']) : pick(pools.col);
  const faceShape = pick(pools.faceShape || ['鹅蛋百搭脸']);
  const hCol = pick(pools.hairCol);
  const eCol = pick(pools.eyeCol);
  const identitySummary = `${gradeLabel}｜战斗:${combatClass}｜${jobType}:${socialJob}`;

  const topPicked = pick(pools.top) || '白衬衫包臀套装';
  const silkTypePicked = pick(pools.silk) || '油光连裤丝袜';
  const silkDenPicked = pick(pools.den) || '极薄透肉';
  const glovesPicked = pick(pools.glv) || '标准贴臂长手套';
  const shoesPicked = pick(pools.sho) || '尖头细高跟';
  const heelPicked = pick(pools.hei) || '10cm';
  const braPicked = pick(pools.bra) || '半透明平角蕾丝内裤';
  const topKey = String(topPicked).split(/[（(]/)[0].trim();
  const detMap = pools.dressDetailMap || {};
  const topDetail = detMap[topPicked] || detMap[topKey] || detMap[topKey.replace(/\s+/g, '')] || '';

  const sk = {
    name: nm,
    age,
    stageBucket,
    gradeLabel,
    dept,
    combatClass,
    jobType,
    socialJob,
    identitySummary,
    isForeign,
    raceLabel,
    raceImg,
    residency,
    lang,
    skin,
    hairColor: hCol,
    eyeColor: eCol,
    stockingColor: skCol,
    origin: isForeign ? raceLabel : origin,
    body,
    will,
    hairName: hairObj.name,
    hairImg: hairObj.img,
    top: topPicked,
    topDetail,
    silkType: silkTypePicked,
    silkCol: skCol,
    silkDen: silkDenPicked,
    gloves: glovesPicked,
    shoes: shoesPicked,
    heel: heelPicked,
    bra: braPicked,
    personality: `底色[${pick(pools.base)}] · 主色调[${tone1}/${tone2}] · 点缀[${pick(pools.dot)}] · 色气点[${kink1}/${kink2}]`,
    faceHair: `血统:${raceLabel} · 脸型:${faceShape} · 气质:${pick(pools.temper)} · 记忆点[${pick(pools.memo)}] · 发型:${hairObj.name} · 发:${hCol}(${pick(pools.hairCraft)}) · 眸:${pick(pools.eyeShape)}/${eCol}/${pick(pools.pupilType)} · 肤:${skin}·${pick(pools.skinQ)}`,
    outfit: `上衣:${topPicked} · 丝袜:${skCol}${silkDenPicked}${silkTypePicked} · 长手套:${glovesPicked}(${skCol}) · 鞋:${shoesPicked}(${heelPicked}) · 内衣:${braPicked}`,
    meiki5d: `屄:${pick(pools.mqi)} ｜ 口:${pick(pools.mqiOral)} ｜ 肛:${pick(pools.mqiAnal)} ｜ 臀:${pick(pools.mqiHip)}`
  };
  sk.imgPromptHint = buildNai45Prompt(sk, opts.extraScene || 'soft luxury interior lighting');
  return sk;
}

export async function findWorldbookRuleExcerpts(keywords = []) {
  const books = await resolveActiveBookNames();
  if (!books.length) return [];
  const kws = (Array.isArray(keywords) ? keywords : [keywords]).map(x => String(x || '').trim().toLowerCase()).filter(Boolean);
  if (!kws.length) return [];
  const hits = [];
  const seen = new Set();
  for (const bookName of books) {
    const list = await getBookEntriesList(bookName);
    for (const e of list) {
      if (e.disable) continue;
      const cm = String(e.comment || '').toLowerCase();
      if (kws.some(kw => cm.includes(kw)) && !seen.has(e.comment)) {
        seen.add(e.comment);
        hits.push({ bookName, uid: e.uid, comment: e.comment, content: e.content });
      }
    }
  }
  return hits;
}

function extractFenceBlock(text, fenceName) {
  const re = new RegExp(`<<<${fenceName}\\s*\\r?\\n([\\s\\S]*?)\\r?\\n?${fenceName}>>>`, 'i');
  const m = text.match(re);
  if (!m) return { body: null, rest: text };
  return {
    body: m[1],
    rest: text.slice(0, m.index) + text.slice(m.index + m[0].length)
  };
}

function parseBoolOpt(val) {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === '是') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === '否') return false;
  return undefined;
}

function splitKeyList(val) {
  if (Array.isArray(val)) return val.map(x => String(x).trim()).filter(Boolean);
  return String(val || '').split(/[,，]/).map(x => x.trim()).filter(Boolean);
}

// Parse BOTH story-oracle style <LorebookEdit> blocks AND legacy ```json_ops``` arrays
export function parseLorebookOpsFromReply(reply) {
  const text = String(reply || '');
  const ops = [];

  const lbRe = /<LorebookEdit>([\s\S]*?)<\/LorebookEdit>/gi;
  let m;
  while ((m = lbRe.exec(text)) !== null) {
    let inner = m[1];
    const cFence = extractFenceBlock(inner, 'content');
    inner = cFence.rest;
    const rFence = extractFenceBlock(inner, 'replace');
    inner = rFence.rest;

    const headers = {};
    let absorb = null;
    for (const rawLine of inner.split('\n')) {
      const line = rawLine.trim();
      const mm = line.match(/^([A-Za-z_]+)\s*[:：]\s*(.*)$/);
      if (mm) {
        headers[mm[1].toLowerCase()] = mm[2];
        absorb = mm[1].toLowerCase() === 'anchor' ? 'anchor' : null;
        continue;
      }
      if (!line) { if (absorb !== 'anchor') absorb = null; continue; }
      if (absorb) headers[absorb] += '\n' + line;
    }

    const action = String(headers.action || '').trim().toLowerCase();
    if (!['create', 'patch', 'edit', 'replace', 'append', 'prepend', 'delete'].includes(action)) continue;
    const uid = headers.uid != null && String(headers.uid).trim() !== '' ? parseInt(String(headers.uid).trim(), 10) : null;
    const op = { action };
    if (headers.book && headers.book.trim()) op.book = headers.book.trim();
    if (uid != null && !Number.isNaN(uid)) op.uid = uid;
    if (headers.comment != null && headers.comment.trim()) op.comment = headers.comment.trim();
    if (headers.key != null && headers.key.trim() && headers.key.trim() !== '保持不变') op.key = splitKeyList(headers.key);
    if (headers.keysecondary != null && headers.keysecondary.trim() && headers.keysecondary.trim() !== '保持不变') op.keysecondary = splitKeyList(headers.keysecondary);
    const cst = parseBoolOpt(headers.constant);
    if (cst !== undefined) op.constant = cst;
    const dis = parseBoolOpt(headers.disable);
    if (dis !== undefined) op.disable = dis;
    if (headers.order != null && Number.isFinite(Number(headers.order))) op.order = Number(headers.order);
    if (headers.position != null && Number.isFinite(Number(headers.position))) op.position = Number(headers.position);
    if (cFence.body != null) op.content = cFence.body;
    if (action === 'patch') {
      op.old = String(headers.anchor || '').trim();
      op.new = rFence.body != null ? rFence.body : (cFence.body != null ? cFence.body : '');
    }
    ops.push(op);
  }

  if (ops.length) return ops;

  const jsonMatch = text.match(/```json_ops\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const arr = JSON.parse(jsonMatch[1].trim());
      if (Array.isArray(arr) && arr.length) return arr;
    } catch {}
  }
  return null;
}

function applyPatchToContent(source, anchor, replacement) {
  const src = String(source || '');
  const anc = String(anchor || '');
  const rep = String(replacement || '');
  if (!anc) return null;

  // 1. Exact match
  const idx = src.indexOf(anc);
  if (idx >= 0) {
    return src.slice(0, idx) + rep + src.slice(idx + anc.length);
  }

  // 2. Interval anchor: "start || end"
  if (anc.includes('||')) {
    const parts = anc.split('||').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const startSeg = parts[0];
      const endSeg = parts[parts.length - 1];
      const sIdx = src.indexOf(startSeg);
      if (sIdx >= 0) {
        const eIdx = src.indexOf(endSeg, sIdx + startSeg.length);
        if (eIdx >= 0) {
          return src.slice(0, sIdx) + rep + src.slice(eIdx + endSeg.length);
        }
      }
    }
  }

  // 3. Whitespace-flexible match
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokens = anc.trim().split(/\s+/).map(escRe);
  if (tokens.length >= 2) {
    try {
      const fuzzy = new RegExp(tokens.join('\\s+'));
      if (fuzzy.test(src)) return src.replace(fuzzy, () => rep);
    } catch {}
  }
  return null;
}

/* --- Native Worldbook Write Ops with Full Snapshot Undo --- */
export async function applyWorldbookOps(bookName, ops) {
  const mod = await getWorldInfoApi();
  if (!mod || typeof mod.saveWorldInfo !== 'function') throw new Error('当前环境无法调用 SillyTavern 世界书保存接口');
  const data = await mod.loadWorldInfo(bookName);
  if (!data || !data.entries) throw new Error(`无法加载世界书：${bookName}`);

  const snapshot = safeClone(data);
  const logs = [];

  for (const op of ops) {
    const act = String(op.action || '').toLowerCase();
    if (act === 'create') {
      const entry = typeof mod.createWorldInfoEntry === 'function'
        ? mod.createWorldInfoEntry(bookName, data)
        : (() => {
            const nextUid = Math.max(0, ...Object.keys(data.entries).map(Number)) + 1;
            data.entries[nextUid] = { uid: nextUid, key: [], keysecondary: [], comment: '', content: '', constant: false, selective: true, order: 100, position: 0, disable: false };
            return data.entries[nextUid];
          })();
      entry.comment = String(op.comment || '新建条目');
      entry.key = Array.isArray(op.key) ? op.key : splitKeyList(op.key);
      if (Array.isArray(op.keysecondary)) entry.keysecondary = op.keysecondary;
      entry.constant = typeof op.constant === 'boolean' ? op.constant : (entry.key.length === 0);
      entry.selective = !entry.constant;
      entry.disable = typeof op.disable === 'boolean' ? op.disable : false;
      if (typeof op.order === 'number') entry.order = op.order;
      if (typeof op.position === 'number') entry.position = op.position;
      entry.content = String(op.content || '');
      entry.excludeRecursion = true;
      entry.preventRecursion = true;
      logs.push(`新增条目 [${entry.comment}] (UID:${entry.uid})`);
    } else if (act === 'patch') {
      const target = data.entries[op.uid];
      if (!target) { logs.push(`跳过：未找到 UID:${op.uid}`); continue; }
      const oldStr = String(op.old || op.anchor || '');
      const patched = applyPatchToContent(target.content, oldStr, op.new != null ? op.new : (op.replace || ''));
      if (patched === null) {
        logs.push(`跳过：UID:${op.uid} 未匹配到原文锚点`);
        continue;
      }
      target.content = patched;
      logs.push(`局部补丁修改 [${target.comment}] (UID:${op.uid})`);
    } else if (act === 'append' || act === 'prepend') {
      const target = data.entries[op.uid];
      if (!target) { logs.push(`跳过：未找到 UID:${op.uid}`); continue; }
      const chunk = String(op.content || '');
      if (!chunk.trim()) { logs.push(`跳过：UID:${op.uid} 追加正文为空`); continue; }
      const cur = String(target.content || '');
      target.content = act === 'append' ? (cur ? cur + '\n' + chunk : chunk) : (cur ? chunk + '\n' + cur : chunk);
      logs.push(`${act === 'append' ? '末尾追加' : '开头前插'} [${target.comment}] (UID:${op.uid})`);
    } else if (act === 'replace' || act === 'edit') {
      const target = data.entries[op.uid];
      if (!target) { logs.push(`跳过：未找到 UID:${op.uid}`); continue; }
      if (op.comment != null) target.comment = String(op.comment);
      if (Array.isArray(op.key)) target.key = op.key;
      if (Array.isArray(op.keysecondary)) target.keysecondary = op.keysecondary;
      if (typeof op.constant === 'boolean') {
        target.constant = op.constant;
        target.selective = !op.constant;
      }
      if (typeof op.disable === 'boolean') target.disable = op.disable;
      if (typeof op.order === 'number') target.order = op.order;
      if (typeof op.position === 'number') target.position = op.position;
      if (op.content != null) target.content = String(op.content);
      logs.push(`更新条目 [${target.comment}] (UID:${op.uid})`);
    } else if (act === 'delete') {
      const target = data.entries[op.uid];
      if (!target) { logs.push(`跳过：未找到 UID:${op.uid}`); continue; }
      const title = target.comment;
      if (typeof mod.deleteWorldInfoEntry === 'function') await mod.deleteWorldInfoEntry(data, op.uid, { silent: true });
      else delete data.entries[op.uid];
      logs.push(`删除条目 [${title}] (UID:${op.uid})`);
    }
  }

  await mod.saveWorldInfo(bookName, data, true);
  try { if (typeof mod.reloadEditor === 'function') mod.reloadEditor(bookName); } catch {}
  _cachedParsed.book = '';
  _cachedWbChars.key = '';

  const st = loadPhoneState();
  st.loreUndoStack.push({ ts: Date.now(), bookName, summary: logs.join('；'), snapshot });
  savePhoneState(st);
  return logs;
}

export async function undoLastWorldbookOp() {
  const st = loadPhoneState();
  const last = st.loreUndoStack.pop();
  if (!last) throw new Error('没有可撤销的世界书修改记录');
  const mod = await getWorldInfoApi();
  if (!mod || typeof mod.saveWorldInfo !== 'function') throw new Error('无法调用世界书保存接口');
  await mod.saveWorldInfo(last.bookName, last.snapshot, true);
  try { if (typeof mod.reloadEditor === 'function') mod.reloadEditor(last.bookName); } catch {}
  savePhoneState(st);
  _cachedParsed.book = '';
  _cachedWbChars.key = '';
  return last;
}

export async function exportBookAsJson(bookName) {
  const data = await loadBookData(bookName);
  if (!data) throw new Error('无法读取世界书数据');
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${bookName}_export_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function importJsonIntoBook(bookName, jsonObj) {
  const mod = await getWorldInfoApi();
  if (!mod || typeof mod.saveWorldInfo !== 'function') throw new Error('无法调用世界书保存接口');
  if (!jsonObj || !jsonObj.entries || typeof jsonObj.entries !== 'object') {
    throw new Error('所选 JSON 不是有效的 SillyTavern 世界书格式（缺少 entries 字段）');
  }
  const prev = await mod.loadWorldInfo(bookName).catch(() => null);
  if (prev && prev.entries) {
    const st = loadPhoneState();
    st.loreUndoStack.push({ ts: Date.now(), bookName, summary: '导入覆盖整本世界书前快照', snapshot: safeClone(prev) });
    savePhoneState(st);
  }
  await mod.saveWorldInfo(bookName, jsonObj, true);
  try { if (typeof mod.reloadEditor === 'function') mod.reloadEditor(bookName); } catch {}
  _cachedParsed.book = '';
  _cachedWbChars.key = '';
  const cfg = loadConfig();
  cfg.selectedBook = bookName;
  saveConfig(cfg);
  return Object.keys(jsonObj.entries).length;
}
