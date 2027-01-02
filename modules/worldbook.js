// Native SillyTavern Worldbook read/write, true crypto-random EJS draw-pool parser, Worldbook Character scanner, undo snapshots, and JSON import/export

import { loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_RACE_NAI_WEIGHTS, pushLoreUndoSnapshot, popLoreUndoSnapshot } from './storage.js';

function safeClone(obj) {
  try { if (typeof structuredClone === 'function') return structuredClone(obj); } catch {}
  return JSON.parse(JSON.stringify(obj));
}

let _wiMod = null;
let _cachedParsed = { book: '', pools: null, builtin: null, meta: null };
let _cachedWbChars = { key: null, list: [] };
let _wbCacheSeq = 1;
export function getWorldbookCacheSeq() { return _wbCacheSeq; }

export async function getWorldInfoApi() {
  if (_wiMod !== null) return _wiMod;
  const candidates = ['/scripts/world-info.js', '../../../../world-info.js', '../../../world-info.js'];
  for (const path of candidates) {
    try {
      const mod = await import(path);
      if (mod && typeof mod.loadWorldInfo === 'function') {
        _wiMod = mod;
        return _wiMod;
      }
    } catch (e) {
      console.warn('[DarkPhone] WorldInfo import attempt failed:', path, e?.message || e);
    }
  }
  _wiMod = false;
  return false;
}

function getStHeadersSafe() {
  try {
    const ctx = window.SillyTavern && typeof window.SillyTavern.getContext === 'function' ? window.SillyTavern.getContext() : null;
    if (ctx && typeof ctx.getRequestHeaders === 'function') return ctx.getRequestHeaders();
  } catch {}
  return { 'Content-Type': 'application/json' };
}

async function fetchWorldInfoJson(bookName) {
  const res = await fetch('/api/worldinfo/get', {
    method: 'POST',
    headers: getStHeadersSafe(),
    body: JSON.stringify({ name: bookName })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} 读取世界书失败`);
  const data = await res.json();
  if (!data || typeof data.entries !== 'object') throw new Error(`世界书《${bookName}》数据缺少 entries`);
  return data;
}

export async function saveWorldInfoJson(bookName, data) {
  const mod = await getWorldInfoApi();
  if (mod && typeof mod.saveWorldInfo === 'function') {
    await mod.saveWorldInfo(bookName, data, true);
    try { if (typeof mod.reloadEditor === 'function') mod.reloadEditor(bookName); } catch {}
    return 'native';
  }
  // Tier 2: Direct SillyTavern backend API (/api/worldinfo/edit)
  try {
    const res = await fetch('/api/worldinfo/edit', {
      method: 'POST',
      headers: getStHeadersSafe(),
      body: JSON.stringify({ name: bookName, data })
    });
    if (res.ok) return 'api';
  } catch {}
  // Tier 3: TavernHelper bridge (JS-Slash-Runner)
  if (window.TavernHelper && typeof window.TavernHelper.replaceWorldbook === 'function') {
    const arr = Object.values(data.entries || {}).filter(Boolean).map(e => ({
      uid: Number(e.uid) || 0,
      name: String(e.comment || ''),
      comment: String(e.comment || ''),
      enabled: !e.disable,
      strategy: {
        type: e.constant ? 'constant' : 'selective',
        keys: Array.isArray(e.key) ? e.key : [],
        keys_secondary: { logic: 'and_any', keys: Array.isArray(e.keysecondary) ? e.keysecondary : [] },
        scan_depth: 'same_as_global'
      },
      content: String(e.content || ''),
      position: { type: 'before_character_definition', order: Number(e.order) || 100 },
      recursion: { prevent_incoming: !!e.preventRecursion, prevent_outgoing: !!e.excludeRecursion, delay_until: null }
    }));
    await window.TavernHelper.replaceWorldbook(bookName, arr);
    return 'tavernHelper';
  }
  throw new Error('无法调用 SillyTavern 世界书保存接口（/scripts/world-info.js、/api/worldinfo/edit 与 TavernHelper 均不可用）');
}

export async function resolveTargetWriteBook(preferredBook = '') {
  const cfg = loadConfig();
  const books = await listWorldbooks();
  const candidates = [preferredBook, cfg.editBook, cfg.selectedBook].filter(Boolean);
  for (const c of candidates) {
    if (!books.length || books.includes(c)) return c;
  }
  const active = await resolveActiveBookNames();
  const picked = (active && active[0])
    || books.find(n => /现代魔导学院|魔导/.test(n))
    || books[0]
    || '';
  if (picked && cfg.editBook !== picked) {
    cfg.editBook = picked;
    cfg.selectedBook = picked;
    saveConfig(cfg);
  }
  return picked;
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
  _cachedWbChars = { key: null, list: [] };
  _wbCacheSeq++;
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
    const data = await fetchWorldInfoJson(bookName);
    if (data && data.entries) return data;
  } catch {}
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
      tokens: estimateTokens(e.content || ''),
      bytes: typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(String(e.content || '')).length : String(e.content || '').length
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
  const voiceBook = String(cfg.fishTts?.voiceBookName || '').trim();
  const books = (await resolveActiveBookNames()).filter(b => b && b !== voiceBook);
  if (!books.length) return { text: '', tokens: 0, bytes: 0, count: 0, booksCount: 0 };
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
  const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text).length : text.length;
  return { text, tokens: estimateTokens(text), bytes, count: totalCount, booksCount: books.length };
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
  dot: ['挨操破防瞬间阿嘿颜', '受辱越狠高潮痉挛越猛', '挨操被骂母猪立刻潮吹', '嘴越端架子下面越狂湿', '挨操破防沦为抖M母猪', '嗅到浓精腥气立刻腿软', '挨操被夸乖就骚水直流'],
  kink: ['真空口交响亮水声', '极品母猪口交颜艺', '飞扑八爪鱼锁腰干', '隔极薄丝袜磨阴蒂', '浓精涂抹锁骨镜片', '骚水淌地脚趾乱蹭', '骑乘自主打桩不停', '母语破防喘息求饶'],
  top: ['白衬衫包臀套装', '黑衬衫开衩套装', '半透高领毛衣裙', '露肩针织短裙装', '挂脖露背针织包臀', '真空风衣包臀装', '新派改良露肩振袖短裙'],
  silk: ['过膝丝袜', '超薄油亮连裤袜', 'T档无痕透肉连裤袜', '绑带吊带长筒袜', '提花蕾丝连裤袜'],
  den: ['极薄透肉蝉翼丝', '高光油亮水光丝', '半透雾面天鹅绒'],
  col: ['纯黑', '珍珠白', '深炭灰', '靛蓝', '酒红', '肉色油亮'],
  glv: ['标准贴臂长手套', '真丝及肘长手套', '蕾丝镂空长手套', '连袖露指长手套'],
  sho: ['尖头细高跟', '漆皮红底细高跟', '绑带凉鞋高跟', '及踝细跟短靴'],
  hei: ['8cm', '10cm', '12cm'],
  bra: ['半透蕾丝情趣内衣', '黑金刺绣法式薄杯', '无痕缎面托高内衣'],
  mqi: ['刮磨类·粒砂型', '刮磨类·梯田型', '吸裹类·章鱼型', '刮磨类·海葵型', '刮磨类·绵褶型', '吸裹类·紧咬型', '吸裹类·吸盘型', '吸裹类·前垂型', '吸裹类·闭蚌型', '旋涡律动类·盘龙柱型', '旋涡律动类·螺蛳旋型', '温差蜜泉类·玉泉型', '宫口深腔类·玉门关型'],
  mqiOverlay: ['蚯蚓岭', '满天星', '鱼子酱', '猫舌', '百褶莲', '千重门', '水蛭', '吸星', '马眼扣', '花心锁', '千斤闸', '锁阳关', '印笼', '一线天', '含羞草', '玄贝'],
  mqiOral: ['深喉吞锁类·吞天型', '软舌缠绕类·灵蛇型', '温热吸啜类·蜜罐型', '暖玉含珠类·玉壶型'],
  mqiAnal: ['紧锁环箍类·金钱眼型', '双环绞榨类·玉环型', '温润吸吮类·菊蕊型'],
  mqiHip: ['夹持肉浪类·玉山自摆型', '巨浪拍打类·凌云夹型', '磨盘压榨类·安产丰臀型'],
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
      if (p && p.length >= 1 && p.length <= 28 && !/抽\d|说明|规则|示例|用途|双字常见|单项|常见姓|铁律|注[:：]/.test(p)) out.push(p);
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
    const wiMqiOverlay = byName['锚点/名器_叠加复合屄扩充']
      || Object.entries(byName).find(([k]) => /叠加复合|屄扩充/.test(k))?.[1]
      || wiMqi;
    if (wiMqiOverlay) {
      const ovM = wiMqiOverlay.match(/适用词条[:：]\s*([^\n]+)/);
      if (ovM) {
        const ovArr = ovM[1].split(/[\/、,，\s]+/).map(x => x.trim()).filter(x => x.length >= 2 && x.length <= 10);
        if (ovArr.length >= 5) trySet('mqiOverlay', ovArr);
      }
    }

    // 5. 发妆 & 着装 & 体型
    const hList = parseHairEntries(wiHair);
    if (hList.length >= 6) { pools.hairList = hList; parsedEntriesCount++; }
    const detMap = {};
    if (wiWear) {
      const tops = [];
      const silks = [];
      const glvs = [];
      const shos = [];
      const bras = [];
      let wearSec = 'top';
      const NOT_TOP_RE = /(?:高跟|凉鞋|短靴|长靴|单鞋|乐福鞋|小皮鞋|木屐|草履|跑鞋|拖鞋|飞机鞋|潮鞋|丝袜|连裤袜|长筒袜|过膝袜|网袜|夹趾袜|手套|乳贴)$/;
      for (const rawLn of wiWear.split('\n')) {
        const trimmed = rawLn.trim();
        if (/^丝袜款型/.test(trimmed)) { wearSec = 'silk'; continue; }
        if (/^丝袜材质质感/.test(trimmed)) { wearSec = 'silkMat'; continue; }
        if (/^丝袜颜色|^丝袜细节工艺/.test(trimmed)) { wearSec = 'silkCol'; continue; }
        if (/^手套款型/.test(trimmed)) { wearSec = 'glv'; continue; }
        if (/^手套颜色/.test(trimmed)) { wearSec = 'glvCol'; continue; }
        if (/^鞋履款式/.test(trimmed)) { wearSec = 'sho'; continue; }
        if (/^鞋跟高度/.test(trimmed)) { wearSec = 'heel'; continue; }
        if (/^蕾丝内裤款式/.test(trimmed)) { wearSec = 'bra'; continue; }
        if (/^外搭外套|^轮换规则|^暴露铁律|^裆部层数锁定/.test(trimmed)) { wearSec = 'other'; continue; }
        if (/扩展情趣胸饰与乳贴/.test(trimmed)) { wearSec = 'other'; continue; }

        const m = rawLn.match(/^\s{2,6}([^\s\[\]:：—]{2,26})\s+\[(?:全境界|一阶|二阶|三阶|四阶)[^\]]*\](.*)$/);
        if (!m) continue;
        const name = m[1].trim();
        if (/^(丝袜|材质|颜色|手套|鞋跟|内裤|暴露铁律|轮换|平底|低跟|中跟|高跟10|超高12|极高14)/.test(name)) continue;
        const inlineDesc = String(m[2] || '').replace(/^[\s—\-:：|｜]+/, '').trim();
        if (inlineDesc && !detMap[name]) detMap[name] = inlineDesc;

        if (wearSec === 'top') {
          if (!NOT_TOP_RE.test(name)) tops.push(name);
        } else if (wearSec === 'silk') {
          silks.push(name);
        } else if (wearSec === 'glv') {
          glvs.push(name);
        } else if (wearSec === 'sho') {
          shos.push(name);
        } else if (wearSec === 'bra') {
          if (!/乳贴/.test(name)) bras.push(name);
        }
      }
      if (tops.length >= 6) { pools.top = [...new Set(tops)]; parsedEntriesCount++; }
      if (silks.length >= 5) pools.silk = [...new Set(silks)];
      if (glvs.length >= 4) pools.glv = [...new Set(glvs)];
      if (shos.length >= 6) pools.sho = [...new Set(shos)];
      if (bras.length >= 4) pools.bra = [...new Set(bras)];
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
  const cfg = loadConfig();
  if (!force && _cachedWbChars.key !== null && cfg.hasConfiguredBooks) {
    const cfgKey = (Array.isArray(cfg.selectedBooks) ? cfg.selectedBooks.filter(Boolean) : []).join('|');
    if (cfgKey === _cachedWbChars.key) return _cachedWbChars.list;
  }
  const books = await resolveActiveBookNames();
  const key = books.join('|');
  if (!force && _cachedWbChars.key === key) return _cachedWbChars.list;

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
        const skin = (ct.match(/Skin:\s*"([^"]+)"/) || [])[1] || '';
        const faceHair = (ct.match(/Face_Hair:\s*"([^"]+)"/) || [])[1] || '';
        // Full Figure block without arbitrary 500-char truncation
        const figM = ct.match(/Figure:\s*\|\s*\n([\s\S]+?)(?=\n\s{0,4}(?:Genitals|Personality_Traits|Fashion|Sex_Parameters|Backstory):|$)/)
          || ct.match(/Figure:\s*"([^"]+)"/);
        const figure = figM ? figM[1].replace(/\n\s+/g, ' ').trim() : '';
        const genM = ct.match(/Genitals:\s*\n([\s\S]+?)(?=\n\s{0,2}(?:Personality_Traits|Fashion|Sex_Parameters|Backstory|Body_Features):|$)/);
        const genBlock = genM ? genM[1] : '';
        const gType = (genBlock.match(/(?:Type|Main|屄部主型):\s*"?([^"\n]+)"?/) || [])[1] || '';
        const gOver = (genBlock.match(/(?:Overlay|Sub_Type|Extra|屄扩充|叠加):\s*"?([^"\n]+)"?/) || [])[1] || '';
        const gOral = (genBlock.match(/(?:Oral|口腔):\s*"?([^"\n]+)"?/) || [])[1] || '';
        const gAnal = (genBlock.match(/(?:Anal|后庭):\s*"?([^"\n]+)"?/) || [])[1] || '';
        const gHip = (genBlock.match(/(?:Hip|Butt|臀部):\s*"?([^"\n]+)"?/) || [])[1] || '';
        const meikiParts = [
          gType ? `屄主:${gType.trim()}` : '',
          gOver ? `屄扩:${gOver.trim()}` : '',
          gOral ? `口:${gOral.trim()}` : '',
          gAnal ? `肛:${gAnal.trim()}` : '',
          gHip ? `臀:${gHip.trim()}` : ''
        ].filter(Boolean);
        const meiki5d = meikiParts.join(' ｜ ');
        const bwhInfo = deriveBwhFromBodyText(figure, age);
        const style1 = (ct.match(/Style_1:\s*"([^"]+)"/) || [])[1] || '';
        const rkM = (ident + ' ' + ct.slice(0, 800)).match(/((?:未入阶|无等级\(F级\)|一阶|二阶|三阶|四阶|五阶)[^\s\/|，。]*)/);
        const charBase = {
          source: `世界书条目(${bookName})`,
          bookName,
          uid: e.uid,
          name: nm,
          age: age ? (/\d$/.test(age) ? age + '岁' : age) : '',
          role: ident,
          rank: rkM ? rkM[1] : '',
          raceLabel: race,
          skin,
          heightCm: bwhInfo.heightCm,
          bwh: bwhInfo.bwh,
          cup: bwhInfo.cup,
          hipLv: bwhInfo.hipLv,
          body: figure || bwhInfo.summary,
          personality: arch,
          wbFaceHair: faceHair,
          faceHair: skin ? `${faceHair} · 肤色:${skin.slice(0, 48)}` : faceHair,
          outfit: style1,
          meiki5d,
          meikiObj: meikiParts.length ? {
            main: gType.trim(),
            overlay: gOver.trim(),
            oral: gOral.trim(),
            anal: gAnal.trim(),
            hip: gHip.trim()
          } : null,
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
  _wbCacheSeq++;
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
  [/玄墨黛|玄墨|乌黑|墨黑|浓黑|深黑|纯黑|漆黑|黑茶|黑长直|黑短发|黑卷发|黑发|黑色/, 'black hair', 'black'],
  [/紫黑|黑紫|夜空.*紫黑/, 'dark purple hair', 'dark purple'],
  [/蓝黑|鸦青黑/, 'dark blue-black hair', 'dark blue-black'],
  [/银紫|紫银|烟紫灰/, 'silver-purple hair', 'silver-purple'],
  [/蓝白|银蓝/, 'light blue-white hair', 'light blue-white'],
  [/霜月银|月光银|银白|月银|白银|冰银|银发|银色/, 'silver hair', 'silver'],
  [/雪白|纯白|象牙白|白发|白色/, 'white hair', 'white'],
  [/铂金|浅金|淡金|白金|香槟金|缃叶/, 'platinum blonde hair', 'platinum blonde'],
  [/橙金|烈阳熔金|金橘|棕橙|棕黄|蜜糖金/, 'orange-blonde hair', 'orange-blonde'],
  [/流霞金|流金|鎏金|灿金|金黄|耀金|金发|金色/, 'blonde hair', 'blonde'],
  [/暮云紫|丁香紫|深紫|淡紫|堇紫|紫罗兰|薰衣草|葡萄紫|紫发|紫色/, 'purple hair', 'purple'],
  [/绯樱粉|樱吹淡粉|蔷薇粉|玫瑰粉|樱粉|桃粉|浅粉|粉发|粉色/, 'pink hair', 'pink'],
  [/琥珀绯|深酒红|酒红|暗红|红棕|枣红|波尔多红/, 'wine red hair', 'wine red'],
  [/朱绯赤|绯赤|烈焰红|深红|绯红|赤红|火红|正红|红发|赤发|绯发|红色/, 'red hair', 'red'],
  [/橙红|蜜橘|橘红|珊瑚橘|橘发|橙发|橙色|橘色/, 'orange hair', 'orange'],
  [/深海绀蓝|午夜蓝|深蓝|绀蓝|藏蓝|宝蓝|夜蓝|群青/, 'dark blue hair', 'dark blue'],
  [/冰蓝|浅蓝|水蓝|天蓝|蔚蓝|雾霾蓝|苍蓝|蓝发|蓝色/, 'blue hair', 'blue'],
  [/碧落青|松石绿|孔雀绿|苍青|青碧|湖光绿|青绿|薄荷绿|青色/, 'aqua green hair', 'aqua green'],
  [/翡翠碧绿|翡翠绿|祖母绿|苍翠绿|翠碧|墨绿|翠绿|碧绿|森林绿|浅绿|绿发|绿色/, 'green hair', 'green'],
  [/秋栗暖棕|焦糖栗|栗木|深褐|赤褐|栗棕|栗色|栗发/, 'chestnut brown hair', 'chestnut brown'],
  [/深棕|琥珀棕|暖棕|浅棕|冷茶棕|焦糖棕|茶棕|奶茶棕|咖啡|棕发|褐色|棕色/, 'brown hair', 'brown'],
  [/烟雨灰|雾灰|浅灰|银灰|亚麻灰|亚麻|青灰|灰棕|灰发|灰色/, 'grey hair', 'grey']
];

const HIGHLIGHT_COLOR_WORDS = [
  [/烟雨灰|银灰|浅灰|灰色/, 'grey inner hair, grey streaks'],
  [/深酒红|酒红/, 'wine red inner hair, red streaks'],
  [/绯红|深红|赤红|朱绯|红色/, 'red inner hair, red streaks'],
  [/深蓝|水蓝|天蓝|冰蓝|绀蓝|蓝色/, 'blue inner hair, blue streaks'],
  [/淡紫|暮紫|深紫|紫色/, 'purple inner hair, purple streaks'],
  [/樱粉|浅粉|桃粉|粉色/, 'pink inner hair, pink streaks'],
  [/鎏金|淡金|金色/, 'blonde inner hair, blonde streaks'],
  [/银白|纯白|银色|白色/, 'silver inner hair, white streaks'],
  [/翠绿|碧绿|青碧|绿色/, 'green inner hair, green streaks']
];

function stripHairAccessoriesNoise(seg = '') {
  return String(seg || '')
    // Remove parenthetical situational notes (e.g. 发疯交欢时... / 女仆装时...)
    .replace(/（[^）]{0,160}）/g, ' ')
    .replace(/\([^)]{0,160}\)/g, ' ')
    // Remove hairpins / ornaments / headbands / blood-marks that carry metal/gem colors!
    .replace(/(?:满插|横插|插一枚|别着|戴着|佩戴|并用|箍着|点缀|缀有)[^，。；,.]*(?:发夹|发簪|发钗|主簪|步摇|发带|额带|发箍|额饰|耳珰|发饰|发卡|血纹)/g, ' ')
    .replace(/(?:冷银|赤金|素银|紫金|鎏金|纯金|银白|红宝石|祖母绿|翡翠|珍珠|黄玉|琥珀|白金)[^，。；,.]{0,10}(?:发夹|发簪|发钗|主簪|步摇|发带|额带|发箍|额饰|耳珰|发饰|发卡|金约|血纹)/g, ' ');
}

function stripNonStyleParentheticals(seg = '') {
  return String(seg || '')
    // Remove purely situational/costume notes like 泳装形态下 / 女仆装时 / 发疯交欢时
    .replace(/[（(][^）)]*(?:泳装|女仆装|交欢|高潮|发疯|换装)[^）)]*[）)]/g, ' ')
    // Strip accessory color descriptions after 搭配 while preserving actual hair structure mentions
    .replace(/(?:头顶|左侧|右侧|额前)?(?:斜戴|佩戴|戴着|别着|点缀|缀有)[^，。；,.)）]*(?:发卡|发夹|发饰|发箍|贝雷帽|礼帽|遮阳帽|军帽|月桂环冠|发带|蝴蝶结|丝带|耳环|耳钉|耳珰)/g, ' ');
}

function isolateHairClause(txt = '') {
  const s = String(txt || '');
  // Pattern 1: Structured EJS format `发:XXX(...)` / `发型:XXX`
  const ejsHair = s.match(/(?:发型|发色|头发)[:：]\s*([^·｜|\n]+)(?:\s*·\s*发[:：]\s*([^·｜|\n]+))?/);
  if (ejsHair) {
    const fCol = s.match(/(?:^|[·｜|\s])发[:：]\s*([^·｜|\n]+)/);
    return `${ejsHair[0]} ${fCol ? fCol[1] : ''}`;
  }
  // Pattern 2: Worldbook prose `Face_Hair` — hair is always described BEFORE face/eyes/lips clause!
  const beforeSemi = s.split(/[；;]/)[0] || s;
  const cutFace = beforeSemi.split(/(?:生着一张|有着一张|标准[^，。]{0,8}脸|艳丽[^，。]{0,8}轮廓|五官|眉眼|黛墨色[^，。]{0,4}眉|一双|配一双|额间|容颜|容貌|面容|脸庞|瓜子脸|鹅蛋脸)/)[0] || beforeSemi;
  return cutFace;
}

function findEarliestColorMatch(seg, table) {
  let bestIdx = Infinity;
  let bestTag = '';
  for (const [re, tag] of table) {
    const m = seg.match(re);
    if (m && m.index != null && m.index < bestIdx) {
      bestIdx = m.index;
      bestTag = tag;
    }
  }
  return bestTag;
}

function extractHairDetailsFromText(txt = '') {
  const raw = String(txt || '');
  const out = [];
  const hairClauseRaw = isolateHairClause(raw);
  const hairColorSrc = stripHairAccessoriesNoise(hairClauseRaw);
  const hairStyleSrc = stripNonStyleParentheticals(hairClauseRaw);

  // Split base hair vs highlight/inner-dye segment so secondary dye color never overrides primary color!
  const hlSplit = hairColorSrc.match(/(?:带|夹杂|挑染|内层|发尾(?:挑染|渐变)|挂耳染)([^，。；]{1,22})/);
  const baseSeg = hlSplit ? hairColorSrc.slice(0, hlSplit.index) : hairColorSrc;
  let primaryColor = findEarliestColorMatch(baseSeg, HAIR_COLOR_MAP)
    || findEarliestColorMatch(hairColorSrc, HAIR_COLOR_MAP);
  if (!primaryColor) {
    // Literary compound color fallback (e.g. "xxx绿", "xxx紫", "xxx棕")
    const compM = hairColorSrc.match(/[\u4e00-\u9fa5]{1,4}(绿|翠|碧|青|蓝|紫|粉|红|绯|赤|金|银|白|黑|棕|褐|栗|灰|橘|橙)(?:色|发|长发|短发|卷发|秀发|直发)?/);
    if (compM) {
      const rootMap = {
        '绿': 'green hair', '翠': 'green hair', '碧': 'aqua green hair', '青': 'aqua green hair',
        '蓝': 'blue hair', '紫': 'purple hair', '粉': 'pink hair', '红': 'red hair', '绯': 'red hair', '赤': 'red hair',
        '金': 'blonde hair', '银': 'silver hair', '白': 'white hair', '黑': 'black hair',
        '棕': 'brown hair', '褐': 'brown hair', '栗': 'chestnut brown hair', '灰': 'grey hair', '橘': 'orange hair', '橙': 'orange hair'
      };
      primaryColor = rootMap[compM[1]] || '';
    }
  }
  if (primaryColor) out.push(primaryColor);

  // Highlights / Inner-color / Gradient / Two-tone (ONLY inspect hairColorSrc, never cheeks/lips/accessories!)
  let matchedHighlightCol = false;
  if (hlSplit && /挑染|内层|渐变|挂耳染|双色|夹杂/.test(hairColorSrc)) {
    const hlSeg = hlSplit[1] || '';
    const hlTag = findEarliestColorMatch(hlSeg, HIGHLIGHT_COLOR_WORDS);
    if (hlTag) { out.push(hlTag); matchedHighlightCol = true; }
  }
  if (/内层双色挑染|内层微卷挑染|内层挑染|双色挑染/.test(hairColorSrc)) out.push('two-tone hair, inner hair color, multicolored hair');
  else if (/挂耳染|耳后隐藏/.test(hairColorSrc)) out.push('peekaboo bangs, inner hair color, hair highlights');
  else if (/发尾渐变|渐变染|渐变发|渐变/.test(hairColorSrc)) out.push('gradient hair, ombre hair');
  else if (/挑染|双色发|混色/.test(hairColorSrc) && !matchedHighlightCol) out.push('streaked hair, hair highlights, multicolored hair');
  else if (matchedHighlightCol) out.push('multicolored hair');

  // Hair structure (tied/updo/braids/hime) from hairStyleSrc
  if (/低双马尾/.test(hairStyleSrc)) out.push('low twintails');
  else if (/双股长马尾|双马尾/.test(hairStyleSrc)) out.push('twintails');
  else if (/侧低马尾|低侧马尾/.test(hairStyleSrc)) out.push('low side ponytail');
  else if (/侧马尾/.test(hairStyleSrc)) out.push('side ponytail');
  else if (/高马尾/.test(hairStyleSrc)) out.push('high ponytail');
  else if (/低马尾/.test(hairStyleSrc)) out.push('low ponytail');
  else if (/短马尾|马尾/.test(hairStyleSrc)) out.push('ponytail');

  if (/双包子头|双丸子头|双丫髻|双环髻|两个[^，。]{0,6}(?:丸子头|环状发髻|发髻)/.test(hairStyleSrc)) out.push('double bun');
  else if (/高盘髻|凌云高髻|飞仙.*髻|堕马髻|朝云近香髻|低盘髻|低垂.*发髻|低挽发髻|侧垂云髻|盘发|盘髻|发髻|丸子头|花苞头|道姑头/.test(hairStyleSrc)) out.push('hair bun, updo');

  if (/半扎披肩|高颅顶公主头|半扎|半挽|公主头/.test(hairStyleSrc)) out.push('half updo');

  if (/双长辫|双麻花|双辫/.test(hairStyleSrc)) out.push('twin braids');
  else if (/单侧长辫|侧辫/.test(hairStyleSrc)) out.push('side braid, braided hair');
  else if (/麻花发辫|麻花小辫|细麻花|麻花辫|长辫|小辫|编发|鱼骨辫|辫子/.test(hairStyleSrc)) out.push('braided hair');

  if (/姬发式|公主切/.test(hairStyleSrc)) out.push('hime cut, blunt bangs');

  // Decoupled Length x Texture resolution (NEVER treat 碎发 as short hair!)
  const isVeryLong = /超长|及臀|及膝|及踝|拖地|过腰|至大腿|及大腿|极长/.test(hairStyleSrc);
  const isShoulderShort = /(?:及肩|齐肩)[^，。；]{0,4}短发/.test(hairStyleSrc);
  const isShortPure = !isShoulderShort && (/齐耳|齐脖|超短|波波头|妹妹头|中短发|男生头|bob/i.test(hairStyleSrc)
    || /(?:微卷|内扣|利落|清爽|呆毛|碎)?短发/.test(hairStyleSrc));
  const isMedium = !isVeryLong && !isShortPure && !/披肩(?:直长发|长直发|长发|大波浪)/.test(hairStyleSrc) && (/及肩|齐肩|锁骨发|中长发|披肩中发|披肩发/.test(hairStyleSrc) || isShoulderShort);
  const isLong = isVeryLong || (!isShortPure && !isMedium && /披肩(?:直长发|长直发|长发|大波浪)|齐腰长发|长发|长直|直长发|黑长直|及腰|垂腰|大波浪|长波浪|长卷发|秀发|【直发】|【卷发】/.test(hairStyleSrc));

  const isDrill = /钻头卷|大螺旋|螺旋纵卷|纵卷双卷|纵卷/.test(hairStyleSrc);
  const isWavy = /水波纹|羊毛卷|波浪|大波浪|长波浪|大卷|微卷|卷发|自然卷|蛋卷/.test(hairStyleSrc);
  const isStraight = /【直发】|披肩直长发|披肩长直发|层次碎直发|碎直发|直发|直长发|黑长直|顺直|垂顺|长直/.test(hairStyleSrc);
  if (/内扣短发|内扣/.test(hairStyleSrc) && isShortPure) out.push('bob cut, inward curls');
  if (/层次碎直发|狼尾/.test(hairStyleSrc)) out.push('layered hair');

  if (isDrill) {
    if (isVeryLong) out.push('very long hair');
    else if (isLong) out.push('long hair');
    out.push(/对称|双卷|双钻|钻头卷/.test(hairStyleSrc) ? 'twin drills, drill hair, ringlets' : 'drill hair, ringlets');
  } else if (isWavy) {
    if (isShortPure) out.push('short wavy hair');
    else if (isShoulderShort) out.push('medium wavy hair, short wavy hair, bob cut');
    else if (isMedium) out.push('medium wavy hair');
    else if (isVeryLong) out.push('very long wavy hair, voluminous curls');
    else out.push('long wavy hair, voluminous curls');
    if (isStraight && /发梢.*微卷|自然直中带波浪|顺直.*卷/.test(hairStyleSrc)) out.push('straight hair');
  } else if (isStraight) {
    if (isShortPure) out.push('short straight hair');
    else if (isShoulderShort) out.push('medium hair, short hair, bob cut');
    else if (isMedium) out.push('medium straight hair');
    else if (isVeryLong) out.push('very long straight hair');
    else out.push('long straight hair');
  } else {
    if (isShortPure) out.push('short hair');
    else if (isShoulderShort) out.push('medium hair, short hair, bob cut');
    else if (isMedium) out.push('medium hair');
    else if (isVeryLong) out.push('very long hair');
    else if (isLong) out.push('long hair');
  }

  // Bangs & Ahoge (guard against negated bangs like 没有厚重齐刘海)
  const bangsSrc = hairStyleSrc.replace(/(?:没有|无|并非|不是)[^，。；,.]{0,8}(?:齐刘海|平刘海|空气刘海|斜刘海|刘海)/g, ' ');
  if (/空气刘海|薄刘海|轻薄.*刘海/.test(bangsSrc)) out.push('wispy bangs');
  else if (/齐刘海|平刘海|整齐.*刘海/.test(bangsSrc)) out.push('blunt bangs');
  else if (/中偏分|中分/.test(bangsSrc)) out.push('center parting, parted bangs');
  else if (/侧分|斜刘海|偏分/.test(bangsSrc)) out.push('side bangs, parted bangs');
  else if (/八字刘海|龙须刘海/.test(bangsSrc)) out.push('parted bangs, sidelocks');
  else if (/M形刘海/i.test(bangsSrc)) out.push('hair between eyes, bangs');
  if (/呆毛/.test(hairStyleSrc)) out.push('ahoge');
  return [...new Set(out)];
}

const EYE_COLOR_MAP = [
  [/金红/, 'red-gold eyes'],
  [/鎏金|黄金|灿金|金黄|金琥珀|琥珀金|璀璨金|金色|金瞳|金眸/, 'golden eyes'],
  [/翡翠绿|翠绿|碧绿|湖绿|青绿|浅绿|绿瞳|翠瞳|绿眸|绿色/, 'emerald green eyes'],
  [/碧空|孔雀蓝|碧蓝|青蓝|天蓝|蔚蓝/, 'aqua blue eyes'],
  [/深海蓝|深海瞳|深蓝|海蓝|冰蓝|浅蓝|淡蓝|浅冰蓝|蓝瞳|蓝眸|蓝色/, 'blue eyes'],
  [/紫红|深紫红/, 'magenta eyes'],
  [/绯焰|猩红|鲜红|正红|红宝石|红曜石|深邃红|暗红|深酒红|绯红|赤红|血红|红瞳|红眸|赤眸|红色/, 'crimson eyes'],
  [/亮玫红|玫红|樱粉|桃粉|浅粉|粉瞳|粉眸|粉色/, 'pink eyes'],
  [/粉紫/, 'pink-purple eyes'],
  [/淡蓝紫|蓝紫/, 'blue-purple eyes'],
  [/暮紫|深紫|澄澈紫|紫水晶|紫罗兰|紫调|淡紫|紫瞳|紫眸|紫色/, 'violet eyes'],
  [/琥珀红/, 'red-amber eyes'],
  [/橙黄|琥珀橙|浅琥珀|琥珀色|琥珀瞳|琥珀|橙瞳|橘瞳|橙色|橘色/, 'amber eyes'],
  [/暖栗|深棕|浅棕|茶棕|棕瞳|茶瞳|褐瞳|深褐|棕色|栗色|褐色/, 'brown eyes'],
  [/冰魄银|烟雨灰|烟雨瞳|深灰|浅蓝灰|浅灰|银灰|银白|银瞳|灰瞳|银眸|灰眸|银色|灰色/, 'silver-grey eyes'],
  [/玄墨|深邃墨玉|深邃黑亮|漆黑|乌黑|墨瞳|黑瞳|黑眸|黑色/, 'black eyes']
];

function extractEyeDetailsFromText(txt = '') {
  const s = stripHairAccessoriesNoise(String(txt || ''));
  const out = [];
  // Isolate dedicated eye phrases (`眸:xxx`, `一双/配一双...`, `【...美眸/大眼】`, `瞳孔...`, `...眼眸/双眸/瞳/虹膜`)
  const eyeMatches = [
    ...(s.match(/眸[:：]\s*[^·｜|\n]+/g) || []),
    ...(s.match(/(?:一双|配一双|生着一双)[^，。；,.]{1,28}/g) || []),
    ...(s.match(/【[^】]{1,14}(?:瞳|眸|眼)】/g) || []),
    ...(s.match(/(?:右眼|左眼|虹膜|瞳孔|眼瞳|双眸|眼眸)[^，。；,.]{0,18}/g) || []),
    ...(s.match(/[^，。；,.]{1,14}(?:眼眸|美眸|双眸|凤眼|杏眼|桃花眼|大眼睛|大眼|眼瞳|瞳)/g) || [])
  ];
  const eyeSeg = eyeMatches.join(' ');

  if (/异色瞳|左右.*异色|双色瞳|异色星光/.test(eyeSeg || s)) {
    out.push('heterochromia');
    const cols = [];
    if (/金|鎏金/.test(eyeSeg)) cols.push('golden');
    if (/红|赤|绯|猩/.test(eyeSeg)) cols.push('red');
    if (/蓝|海蓝|冰蓝/.test(eyeSeg)) cols.push('blue');
    if (/紫|暮紫/.test(eyeSeg)) cols.push('purple');
    if (/绿|翠|碧/.test(eyeSeg)) cols.push('green');
    if (/银|灰/.test(eyeSeg)) cols.push('silver');
    if (cols.length >= 2) out.push(`${cols[0]} and ${cols[1]} eyes`);
  } else if (eyeSeg) {
    const colTag = findEarliestColorMatch(eyeSeg, EYE_COLOR_MAP);
    if (colTag) out.push(colTag);
  }
  if (/金环|环瞳|瞳缘鎏金/.test(s)) out.push('ringed eyes, golden pupils');
  if (/竖裂|竖瞳|猫眼/.test(s)) out.push('slit pupils');
  if (/心形.*瞳/.test(s)) out.push('heart-shaped pupils');
  if (/眼窝深|深邃眼窝|混血深目|深目/.test(s)) out.push('deep-set eyes');
  if (/吊梢|眼尾.*上挑|丹凤眼|狭长凤眼|细长凤眸|细长冷眸|凤眼/.test(s)) out.push('tsurime, sharp eyes');
  else if (/狐狸眼/.test(s)) out.push('fox eyes, tsurime');
  else if (/桃花眼/.test(s)) out.push('seductive eyes');
  else if (/杏眼/.test(s)) out.push('almond eyes');
  else if (/半睁|慵懒眼|下垂眼/.test(s)) out.push('tareme, half-closed eyes');
  else if (/猫系大眼|圆润.*大眼/.test(s)) out.push('large round eyes');
  if (/卧蚕/.test(s)) out.push('aegyo sal');
  if (/泪痣|眼角.*痣|眼下.*痣/.test(s)) out.push('mole under eye');
  return [...new Set(out)];
}

function extractMemoryAndSkinTags(faceText = '', skinText = '') {
  const s = stripHairAccessoriesNoise(`${faceText} ${skinText}`);
  const out = [];
  for (const [k, v] of Object.entries(SKIN_EN)) {
    if (s.includes(k)) { out.push(v); break; }
  }
  if (!out.length) {
    if (/冷白瓷|冰雪肌|冷白|白皙|玫瑰瓷/.test(s)) out.push('fair porcelain skin');
    else if (/暖白|象牙暖白|凝脂肌|蜜糖肌/.test(s)) out.push('warm fair skin');
  }
  if (/眼窝深|深邃眼窝|混血深目|深目/.test(s)) out.push('deep-set eyes');
  if (/高鼻梁|挺拔鼻梁|立体鼻梁/.test(s)) out.push('defined nose bridge');
  if (/立体眉骨|深邃眉骨/.test(s)) out.push('defined brow');
  if (/护目镜/.test(s)) out.push('goggles');
  if (/单片眼镜/.test(s)) out.push('monocle');
  if (/无框.*眼镜|金丝眼镜/.test(s)) out.push('rimless eyewear, glasses');
  else if (/半框.*眼镜/.test(s)) out.push('semi-rimless eyewear, glasses');
  else if (/眼镜|金丝镜|黑框/.test(s)) out.push('glasses');
  if (/虎牙/.test(s)) out.push('fang');
  if (/深红|红酒|玫瑰红|红唇|深酒红.*唇/.test(s)) out.push('red lips, glossy lips');
  else if (/下唇.*厚|厚唇|丰唇|唇珠|丰润饱满.*双唇/.test(s)) out.push('plump lips, glossy lips');
  if (/唇痣|嘴角.*痣/.test(s)) out.push('mole near mouth');
  if (/鼻梁痣/.test(s)) out.push('mole on nose');
  if (/脖颈.*痣|颈侧.*痣|锁骨.*痣/.test(s)) out.push('mole on neck');
  if (/额纹|额间.*纹|眉心.*印/.test(s)) out.push('forehead mark');
  if (/雀斑/.test(s)) out.push('freckles');
  if (/兔耳/.test(s) && !/女仆装时佩戴/.test(s)) out.push('bunny ears');
  if (/狐耳/.test(s)) out.push('fox ears');
  if (/猫耳/.test(s)) out.push('cat ears');
  if (/犬耳|狗耳/.test(s)) out.push('dog ears');
  if (/精灵耳|尖耳/.test(s)) out.push('pointy ears');
  if (/龙角|犄角|魔角/.test(s)) out.push('horns');
  if (/恶魔翼|蝙蝠翼/.test(s)) out.push('demon wings');
  if (/后腰.*腰窝|腰窝/.test(s)) out.push('dimples of venus');
  if (/苍白|病弱/.test(s)) out.push('pale skin');
  return [...new Set(out)];
}

export function parseFaceHairStructuredFields(rawText = '', skinFallback = '') {
  const s = String(rawText || '').trim();
  const res = {
    faceShape: '', temper: '', hairStyle: '', hairColor: '', hairCraft: '',
    eyeShape: '', eyeColor: '', skin: String(skinFallback || '').trim(), skinQ: '', memory: ''
  };
  if (!s) return res;

  // 1. Explicit key:value tags (EJS / MVU formatted strings)
  const pickTag = (re) => { const m = s.match(re); return m ? m[1].trim() : ''; };
  res.faceShape = pickTag(/脸型[:：]\s*([^·｜|\n]+)/);
  res.temper = pickTag(/气质[:：]\s*([^·｜|\n]+)/);
  res.hairStyle = pickTag(/发型[:：]\s*([^·｜|\n]+)/);
  const rawHairCol = pickTag(/(?:^|[·｜|\s])发(?:色)?[:：]\s*([^·｜|\n]+)/);
  if (rawHairCol) {
    const cm = rawHairCol.match(/^([^（(]+)[（(](?:工艺[:：])?([^)）]+)[)）]/);
    if (cm) { res.hairColor = cm[1].trim(); res.hairCraft = cm[2].trim(); }
    else res.hairColor = rawHairCol.trim();
  }
  const rawEye = pickTag(/眸[:：]\s*([^·｜|\n]+)/);
  if (rawEye) {
    const ep = rawEye.split('/').map(x => x.trim()).filter(Boolean);
    if (ep.length >= 2) { res.eyeShape = ep[0]; res.eyeColor = ep[1]; }
    else if (ep.length === 1) res.eyeColor = ep[0];
  }
  const rawSkin = pickTag(/肤(?:色)?[:：]\s*([^·｜|\n]+)/);
  if (rawSkin) {
    const sp = rawSkin.split(/[·、]/).map(x => x.trim()).filter(Boolean);
    if (sp[0]) res.skin = sp[0];
    if (sp[1]) res.skinQ = sp[1];
  }
  res.memory = pickTag(/记忆点\[([^\]]+)\]/) || pickTag(/(?:特征|记忆点)[:：]\s*([^·｜|\n]+)/);

  // 2. Prose extraction fallback for Worldbook Face_Hair entries
  const hairClauseRaw = stripHairAccessoriesNoise(isolateHairClause(s));
  // Strip skin/eye descriptors so words like 象牙白皙冷肌 / 暖黄肌 never hijack hair color
  const hairClause = hairClauseRaw
    .replace(/[^，。；,.·｜|]*(?:冷白|雪白|象牙白|冷粉白|小麦|古铜|蜜桃|瓷白|白皙|暖黄|黑皮|棕皮|橄榄)[^，。；,.·｜|]*(?:肌|肤|皮)/g, ' ')
    .replace(/[^，。；,.·｜|]*(?:眼眸|美眸|双眸|眼瞳|凤眸|丹凤眼|杏眼|桃花眼|瞳色|眸色)/g, ' ');
  const hairStyleClause = stripNonStyleParentheticals(isolateHairClause(s));
  if (!res.hairColor) {
    const dictRe = /(玄墨黛|翡翠碧绿|翡翠绿|祖母绿|松石绿|孔雀绿|苍翠绿|湖光绿|碧落青|琥珀绯|暮云紫|紫罗兰黑|霜月银|烟雨灰|流霞金|绯樱粉|樱吹淡粉|深海绀蓝|秋栗暖棕|焦糖栗|冷茶棕|香槟金|蜜糖金|雾霾蓝|午夜蓝|烟紫灰|黑茶色|栗木|亚麻灰|亚麻|深酒红|酒红|暗红|朱绯赤|绯红|猩红|赤红|铂金|白金|淡金|浅金|金黄|鎏金|灿金|雪白|银白|月银|乌黑|墨黑|漆黑|紫黑|蓝黑|棕黄|深棕|暖棕|浅棕|茶棕|栗棕|深褐|翠绿|碧绿|墨绿|冰蓝|浅蓝|深蓝|天蓝|蔚蓝|紫罗兰|淡紫|深紫|樱粉|桃粉|橘红|蜜橘)(?:色|披肩|齐腰|及踝|及臀|长|短|直|卷|秀|发|大波浪|波浪|水波纹|马尾|双马尾|髻|辫|渐层|渐变)?/;
    const m1 = hairClause.match(dictRe);
    if (m1) {
      res.hairColor = m1[1];
    } else {
      const m2 = hairClause.match(/([\u4e00-\u9fa5]{1,3}(?:绿|翠|碧|青|蓝|紫|粉|红|绯|金|银|白|黑|棕|褐|栗|灰|橘|橙))(?:色?(?:披肩|齐腰|及踝|及臀|长|短|直|卷|秀|发|波浪|水波纹|马尾|髻|辫|渐层|渐变))/);
      if (m2) res.hairColor = m2[1];
    }
  }
  if (!res.hairCraft) {
    const cm = hairClause.match(/(内层双色挑染|内层微卷挑染|内层挑染|双色挑染|发尾渐变染|发尾渐变|发尾挑染|耳后隐藏挂耳染|挂耳染|细碎高光挑染丝|挑染|渐变染|双色发)/);
    if (cm) res.hairCraft = cm[1];
  }
  if (!res.hairStyle) {
    const sm = hairStyleClause.match(/(披肩直长发|披肩长直发|披肩长发|披肩大波浪|披肩发|齐腰长发|及踝超长发|及臀长发|及膝长发|姬发式|公主切|飞仙髻|凌云高髻|堕马髻|朝云近香髻|低垂发髻|低挽发髻|双丫髻|双环髻|双丸子头|双包子头|高盘髻|低盘髻|单侧长辫|双长辫|双麻花辫|鱼骨辫|双股长马尾|低双马尾|高双马尾|双马尾|高马尾|低马尾|侧马尾|半扎披肩|高颅顶公主头|公主头|水波纹大卷|大波浪卷发|大波浪|波浪卷发|羊毛卷|钻头卷|螺旋纵卷|齐脖短发|齐耳短发|呆毛短发|内扣短发|层次碎直发|锁骨发|中长发|波波头|黑长直|长直发|直长发|长卷发|丸子头|盘发)/);
    if (sm) res.hairStyle = sm[1];
  }
  if (!res.eyeShape) {
    const esm = s.match(/(细长凤眸|细长冷眸|狭长凤眼|丹凤眼|吊梢眼|微眯狐狸眼|狐狸眼|桃花眼|杏眼|圆润猫系大眼|猫系大眼|半睁慵懒眼|慵懒眼|下垂眼|圆润大眼|瑞凤眼)/);
    if (esm) res.eyeShape = esm[1];
  }
  if (!res.eyeColor) {
    const ecm = s.match(/(左右完全异色瞳|异色瞳|鎏金瞳|翡翠绿瞳|翡翠碧绿|碧绿|翠绿|绯红瞳|猩红|血红|深海蓝瞳|冰蓝|蔚蓝|暮紫瞳|紫罗兰|琥珀橙瞳|琥珀红|金红|银灰|冰魄银|烟雨灰|深棕|茶棕|漆黑|墨玉)(?:眼眸|美眸|双眸|眼瞳|瞳|眸)?/);
    if (ecm && /瞳|眸|眼/.test(s.slice(Math.max(0, (ecm.index || 0) - 8), (ecm.index || 0) + ecm[0].length + 8))) {
      res.eyeColor = ecm[1];
    }
  }
  if (!res.faceShape) {
    const fsm = s.match(/(深邃立体欧式棱角脸|高级微方御姐脸|鹅蛋百搭脸|圆润纯欲脸|娇俏心形脸|瓜子脸|鹅蛋脸|心形脸|立体混血脸)/);
    if (fsm) res.faceShape = fsm[1];
  }
  const memHits = [];
  const memPatterns = [
    /眼窝深邃|深邃眼窝|眼窝深|混血深目/,
    /高鼻梁|挺拔鼻梁|立体鼻梁/,
    /立体眉骨|深邃眉骨/,
    /下眼睑卧蚕[^，。；,.]{0,6}|卧蚕/,
    /眼尾天生上挑|眼尾微挑/,
    /眼角[^，。；,.]{0,4}泪痣|眼下[^，。；,.]{0,4}泪痣|泪痣/,
    /嘴角[^，。；,.]{0,4}痣|唇痣/,
    /鼻梁痣|脖颈[^，。；,.]{0,4}痣|锁骨[^，。；,.]{0,4}痣/,
    /嘴角天生微翘|唇珠|下唇比上唇厚一倍|丰润饱满[^，。；,.]{0,4}双唇/,
    /一边虎牙[^，。；,.]{0,6}|小虎牙|虎牙/,
    /瞳孔边缘一圈金环|瞳缘鎏金环瞳|竖裂猫眼瞳|心形高光瞳/,
    /额纹|眉心[^，。；,.]{0,4}印记/,
    /无框[^，。；,.]{0,4}眼镜|半框[^，。；,.]{0,4}眼镜|金丝眼镜|金丝镜|黑框眼镜|护目镜|单片眼镜/,
    /雀斑|酒窝|后腰[^，。；,.]{0,6}腰窝|锁骨深窝/
  ];
  for (const re of memPatterns) {
    const mm = s.match(re);
    if (mm && !res.memory.includes(mm[0])) memHits.push(mm[0]);
  }
  if (memHits.length) {
    res.memory = [res.memory, ...memHits].filter(Boolean).join('、');
  }
  return res;
}

export function mergeFaceHairWithPriority(mvuAp = null, wbFaceHair = '', wbSkin = '', mvuRawFace = '') {
  const valid = (v) => {
    const t = String(v || '').trim();
    return (t && !/^(待初始化|待抽签|无|未知|暂无|-|none)$/i.test(t)) ? t : '';
  };
  const wbF = parseFaceHairStructuredFields(wbFaceHair, wbSkin);
  const mvuF = parseFaceHairStructuredFields(mvuRawFace, '');
  const ap = (mvuAp && typeof mvuAp === 'object') ? mvuAp : {};

  // Strict priority: MVU StatusBar > Worldbook raw entry
  const faceShape = valid(ap.脸型) || valid(mvuF.faceShape) || valid(wbF.faceShape);
  const temper = valid(ap.面部气质) || valid(mvuF.temper) || valid(wbF.temper);
  const hairStyle = valid(ap.发型) || valid(mvuF.hairStyle) || valid(wbF.hairStyle);
  const hairColor = valid(ap.发色) || valid(mvuF.hairColor) || valid(wbF.hairColor);
  const hairCraft = valid(ap.发色工艺) || valid(mvuF.hairCraft) || valid(wbF.hairCraft);
  const eyeShape = valid(ap.眼型) || valid(mvuF.eyeShape) || valid(wbF.eyeShape);
  const eyeColor = valid(ap.瞳色) || valid(mvuF.eyeColor) || valid(wbF.eyeColor);
  const skin = valid(ap.肤色) || valid(mvuF.skin) || valid(wbF.skin);
  const skinQ = valid(ap.肌肤质感) || valid(mvuF.skinQ) || valid(wbF.skinQ);
  const mvuMem = valid(ap.记忆点) || valid(ap.脸部记忆点) || valid(mvuF.memory);
  const wbMem = valid(wbF.memory);
  const memory = mvuMem && wbMem && !mvuMem.includes(wbMem) ? `${mvuMem}、${wbMem}` : (mvuMem || wbMem);

  const parts = [
    faceShape ? `脸型:${faceShape}` : '',
    temper ? `气质:${temper}` : '',
    hairStyle ? `发型:${hairStyle}` : '',
    hairColor ? `发:${hairColor}${hairCraft && hairCraft !== '纯色' ? `（${hairCraft}）` : ''}` : '',
    (eyeShape || eyeColor) ? `眸:${[eyeShape, eyeColor].filter(Boolean).join('/')}` : '',
    (skin || skinQ) ? `肤:${[skin, skinQ].filter(Boolean).join('·')}` : '',
    memory ? `记忆点[${memory}]` : ''
  ].filter(Boolean);

  return {
    summary: parts.join(' · ') || valid(mvuRawFace) || valid(wbFaceHair),
    fields: { faceShape, temper, hairStyle, hairColor, hairCraft, eyeShape, eyeColor, skin, skinQ, memory }
  };
}

export function detectCharGenderMode(charOrText = null) {
  if (!charOrText) return 'female';
  let text = '';
  if (typeof charOrText === 'string') {
    text = charOrText;
  } else if (typeof charOrText === 'object') {
    text = [
      charOrText.gender, charOrText.性别, charOrText.role, charOrText.身份, charOrText.身份职业,
      charOrText.archetype, charOrText.personality, charOrText.body, charOrText.faceHair,
      charOrText.weakness, charOrText.source, charOrText.raceLabel,
      charOrText.rawYaml ? String(charOrText.rawYaml).slice(0, 700) : '',
      charOrText.naiPrompt ? String(charOrText.naiPrompt).slice(0, 260) : ''
    ].filter(Boolean).join(' ');
  }
  if (/男娘|伪娘|女装大佬|女装少年|绝色伪娘|天然伪娘|伪娘新生|娇柔美少年|女装美少年|otokonoko|femboy|crossdressing|\btrap\b|feminine\s+boy/i.test(text)) {
    return 'femboy';
  }
  if (/(?:Gender|性别)\s*[:：]\s*["']?男/i.test(text) || /\b1boy\b/i.test(text)) {
    if (/女装|伪娘|男娘|长发美少年|娇美|妩媚/.test(text)) return 'femboy';
    return 'male';
  }
  return 'female';
}

function adaptRaceWeightForGender(tagStr, genderMode = 'female') {
  const s = String(tagStr || '').trim();
  if (!s || genderMode === 'female') return s;
  if (genderMode === 'femboy') {
    return s
      .replace(/japanese anime woman/gi, 'japanese anime boy, androgynous feminine face')
      .replace(/japanese woman/gi, 'japanese anime boy, androgynous feminine face')
      .replace(/mediterranean woman/gi, 'mediterranean feminine boy')
      .replace(/slavic beauty/gi, 'slavic feminine boy')
      .replace(/latina/gi, 'latino feminine boy')
      .replace(/dark-skinned beauty/gi, 'dark-skinned feminine boy')
      .replace(/eurasian hafu beauty/gi, 'eurasian hafu feminine boy')
      .replace(/tall curvy volumetric figure|extreme hourglass curves|voluptuous hourglass body|extreme curvy body|hyper thick thighs,\s*massive round ass/gi, 'slender feminine boy body, narrow waist, smooth thighs')
      .replace(/\bwoman\b/gi, 'feminine boy')
      .replace(/\bfemale\b/gi, 'feminine boy');
  }
  return s
    .replace(/japanese anime woman/gi, 'japanese anime man')
    .replace(/japanese woman/gi, 'japanese man')
    .replace(/mediterranean woman/gi, 'mediterranean man')
    .replace(/slavic beauty/gi, 'slavic man')
    .replace(/latina/gi, 'latino man')
    .replace(/dark-skinned beauty/gi, 'dark-skinned man')
    .replace(/eurasian hafu beauty/gi, 'eurasian hafu man')
    .replace(/tall curvy volumetric figure|extreme hourglass curves|voluptuous hourglass body|extreme curvy body|hyper thick thighs,\s*massive round ass/gi, 'athletic masculine build')
    .replace(/\bwoman\b/gi, 'man')
    .replace(/\bfemale\b/gi, 'male');
}

function extractAgeAndBodyTags(ageStr = '', bodyStr = '', genderMode = 'female') {
  const out = [];
  const ageNum = parseInt(String(ageStr || ''), 10) || 0;
  const b = String(bodyStr || '');
  const hM = b.match(/身高\s*(\d{3})/);
  const hVal = hM ? Number(hM[1]) : 0;

  if (genderMode === 'femboy') {
    if (ageNum >= 23) out.push('androgynous young man, feminine face');
    else out.push('youthful feminine boy, delicate face');
    const explicitBust = /(?:泰坦|巨人|压迫|巨乳|[E-N]\+?罩杯|[E-N]\+?\/|女体化)/.test(b);
    if (explicitBust) {
      out.push('slender waist, curvy hips, smooth thighs');
    } else {
      out.push('flat chest, slender feminine boy body, narrow waist, soft feminine thighs');
    }
    if (hVal >= 175 || /高挑|17[5-9]|18\d|19\d/.test(b)) out.push('tall, long legs');
    return out;
  }
  if (genderMode === 'male') {
    if (ageNum >= 28) out.push('mature male, handsome');
    else out.push('young man, handsome');
    out.push('toned body, flat chest');
    if (hVal >= 175 || /高挑|17[5-9]|18\d|19\d/.test(b)) out.push('tall male');
    return out;
  }

  if (ageNum >= 30) out.push('mature female, milf');
  else if (ageNum >= 23) out.push('mature young woman');
  else if (ageNum >= 18) out.push('young woman');
  else if (ageNum >= 15) out.push('youthful, slim waist');

  if (/泰坦|巨人|极臀|L罩杯|K\+罩杯|K罩杯|L\/|K\//.test(b)) {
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
  if (hVal >= 175 || /高挑|17[5-9]|18\d|19\d|20\d|21\d/.test(b)) out.push('tall female, long legs');
  if (/丰腴|肉感|蜜臀|肥臀|极臀/.test(b)) out.push('voluptuous, plump thighs');
  return out;
}

export function buildCharacterNaiFromWorldbook(ch) {
  const crossoverTag = findCrossoverCharTag(ch.name);
  const genderMode = detectCharGenderMode(ch);
  // STRICTLY isolate Face_Hair & Skin from personality / race / outfit so NO cross-field color pollution occurs!
  const faceOnly = `${ch.faceHair || ''}`;
  const skinOnly = `${ch.skin || ''}`;
  const outText = `${ch.outfit || ''}`;
  const hairTags = extractHairDetailsFromText(faceOnly);
  const eyeTags = extractEyeDetailsFromText(faceOnly);
  const memSkinTags = extractMemoryAndSkinTags(faceOnly, skinOnly);
  const ageBodyTags = extractAgeAndBodyTags(ch.age || '', ch.body || '', genderMode);

  const outfitHints = [];
  if (/黑丝|纯黑.*丝袜|黑色.*丝袜/.test(outText)) outfitHints.push('sheer black pantyhose');
  else if (/白丝|珍珠白.*袜|纯白.*袜/.test(outText)) outfitHints.push('sheer white stockings');
  else if (/肉丝|肉色.*袜/.test(outText)) outfitHints.push('glossy nude pantyhose');
  else if (/灰紫.*丝袜|深灰.*丝袜|炭灰.*袜/.test(outText)) outfitHints.push('sheer grey stockings');
  else if (/酒红.*丝袜/.test(outText)) outfitHints.push('sheer burgundy pantyhose');
  if (/吊带袜|长筒袜|过膝丝袜|大腿袜/.test(outText)) outfitHints.push('thighhighs, garter straps');
  if (/长手套|手套/.test(outText)) outfitHints.push('elbow gloves');
  if (/旗袍/.test(outText)) outfitHints.push('cheongsam');
  else if (/和服|振袖|巫女/.test(outText)) outfitHints.push('japanese clothes');
  else if (/礼服|主母|晚礼/.test(outText)) outfitHints.push('evening dress, high slit');
  else if (/水手服|制服|百褶裙/.test(outText)) outfitHints.push('school uniform, pleated miniskirt');
  else if (/西装|衬衫|包臀|OL|讲师/.test(outText)) outfitHints.push(genderMode === 'female' ? 'office lady, tight pencil skirt, blouse' : 'blouse, fitted skirt');
  else if (/女仆/.test(outText)) outfitHints.push('maid outfit');
  else if (/夹克|战术/.test(outText)) outfitHints.push('cropped jacket, uniform');

  const raceWeight = resolveRaceWeightTag(`${ch.raceLabel || ''} ${skinOnly}`, genderMode);
  const subjectHead = genderMode === 'femboy'
    ? ['1boy', 'solo', 'otokonoko', 'femboy', 'crossdressing', 'feminine boy', 'very aesthetic', 'masterpiece', 'no text']
    : (genderMode === 'male'
      ? ['1boy', 'solo', 'very aesthetic', 'masterpiece', 'no text']
      : ['1girl', 'solo', 'very aesthetic', 'masterpiece', 'no text']);
  const parts = [
    ...subjectHead,
    crossoverTag,
    raceWeight,
    ...hairTags,
    ...eyeTags,
    ...memSkinTags,
    ...ageBodyTags,
    ...outfitHints,
    genderMode === 'female' ? 'no bra' : '',
    'detailed face, indoor lighting'
  ].filter(Boolean);
  return sanitizeNai45Tags(parts.join(', '));
}

export function deriveBwhFromBodyText(bodyText = '', ageStr = '', isForeign = false) {
  const b = String(bodyText || '');
  const ageNum = parseInt(String(ageStr || ''), 10) || 20;
  const hM = b.match(/身高\s*(\d{3})/);
  const bwhM = b.match(/B\s*(\d{2,3})(?:\s*[（(]([A-Z]\+?)(?:罩杯|杯)?[）)])?\s*[-—/]\s*W\s*(\d{2,3})\s*[-—/]\s*H\s*(\d{2,3})/i);
  const cupM = b.match(/([E-N]\+?)\s*(?:罩杯|杯)|([E-N]\+?)\s*\/\s*(\d)/i);
  const hipLvM = b.match(/(\d)\s*级(?:极臀|堕臀|蜜臀|肥臀|安产|臀)|[E-N]\+?\s*\/\s*(\d)/i);
  const tplM = b.match(/【([^】]{2,10}型)】|([^\s(（·，]{2,6}型)/);

  const cup = (bwhM?.[2] || cupM?.[1] || cupM?.[2] || (/泰坦|巨人|极臀/.test(b) ? 'K' : (/压迫|巨乳/.test(b) ? 'I' : (/肥美|丰艳/.test(b) ? 'H' : 'G')))).toUpperCase();
  const cupLetter = (cup.match(/[A-Z]/) || ['H'])[0];
  let hipLv = Number(hipLvM?.[1] || hipLvM?.[2] || 0);
  if (!hipLv) {
    if (/极臀|泰坦/.test(b)) hipLv = 6;
    else if (/压迫|巨人/.test(b)) hipLv = 5;
    else if (/肥美|丰艳|丰满/.test(b)) hipLv = 4;
    else hipLv = 3;
  }
  hipLv = Math.max(1, Math.min(7, hipLv));

  let heightCm = hM ? Number(hM[1]) : 0;
  if (!heightCm) {
    const baseH = /泰坦|巨人/.test(b) ? 196 : (/压迫/.test(b) ? 182 : (/肥美|丰艳/.test(b) ? 174 : (/娇小/.test(b) ? 162 : 171)));
    const ageBonus = ageNum >= 25 ? 4 : (ageNum >= 21 ? 2 : 0);
    const foreignBonus = isForeign ? 6 : 0;
    const jitter = Math.floor(cryptoRandomFloat() * 9) - 3;
    heightCm = Math.max(158, Math.min(216, baseH + ageBonus + foreignBonus + jitter));
  }

  let bust, waist, hip;
  if (bwhM) {
    bust = Number(bwhM[1]);
    waist = Number(bwhM[3]);
    hip = Number(bwhM[4]);
  } else {
    const cupMap = { A: 78, B: 81, C: 84, D: 87, E: 90, F: 93, G: 96, H: 100, I: 105, J: 109, K: 113, L: 118, M: 123, N: 128 };
    const hipMap = { 1: 92, 2: 98, 3: 104, 4: 110, 5: 117, 6: 124, 7: 131 };
    bust = (cupMap[cupLetter] || 100) + Math.round((heightCm - 172) * 0.14);
    waist = Math.max(55, Math.min(82, Math.round(heightCm * 0.352)));
    hip = (hipMap[hipLv] || 109) + Math.round((heightCm - 172) * 0.16);
  }
  const template = (tplM?.[1] || tplM?.[2] || (hipLv >= 6 ? '巨人极臀型' : (hipLv >= 5 ? '压迫型' : (hipLv >= 4 ? '肥美型' : '丰艳型')))).trim();
  const bwh = `B${bust}(${cup})-W${waist}-H${hip}`;
  const summary = `身高${heightCm}cm · ${bwh}（${hipLv}级臀·${template}）`;
  return { heightCm, bwh, cup, hipLv, template, summary };
}

export function parseMeiki5dObject(meikiStr = '') {
  const s = String(meikiStr || '');
  const get = (re) => {
    const m = s.match(re);
    return m ? m[1].trim() : '';
  };
  const main = get(/(?:屄主|屄部主型|主型|屄)[:：]\s*([^｜|\n]+)/);
  const overlay = get(/(?:屄扩|屄扩充|叠加|扩充)[:：]\s*([^｜|\n]+)/);
  const oral = get(/(?:口腔|口)[:：]\s*([^｜|\n]+)/);
  const anal = get(/(?:后庭|肛)[:：]\s*([^｜|\n]+)/);
  const hip = get(/(?:臀部|臀)[:：]\s*([^｜|\n]+)/);
  return {
    main: main || (s && !/[｜|]/.test(s) ? s.trim() : ''),
    overlay,
    oral,
    anal,
    hip
  };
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

export function resolveRaceWeightTag(raceOrText = '', genderMode = 'female') {
  const raw = String(raceOrText || '')
    .replace(/(?:发型|发|眸|眼)[:：][^·｜|\n]+/g, ' ')
    .replace(/记忆点\[[^\]]*\]/g, ' ');
  const gMode = genderMode === 'femboy' || genderMode === 'male'
    ? genderMode
    : detectCharGenderMode(raceOrText);
  const rw = (loadConfig().raceWeights) || DEFAULT_RACE_NAI_WEIGHTS;
  let picked = rw.local || DEFAULT_RACE_NAI_WEIGHTS.local;
  if (/黑皮|棕皮|黑曜丝绒|深巧克力|暖可可|琥珀蜜棕|ebony|dark-skinned/i.test(raw)) picked = rw.ebony || DEFAULT_RACE_NAI_WEIGHTS.ebony;
  else if (/拉美|巴西|健康古铜|焦糖蜜色|蜂蜜小麦|latina|latino/i.test(raw)) picked = rw.latina || DEFAULT_RACE_NAI_WEIGHTS.latina;
  else if (/斯拉夫|东欧|俄罗斯|俄裔|slavic/i.test(raw)) picked = rw.slavic || DEFAULT_RACE_NAI_WEIGHTS.slavic;
  else if (/地中海|南欧|法语|意语|西语|mediterranean/i.test(raw)) picked = rw.med || DEFAULT_RACE_NAI_WEIGHTS.med;
  else if (/北欧|日耳曼|英美|欧陆|白人|caucasian|nordic/i.test(raw)) picked = rw.nordic || DEFAULT_RACE_NAI_WEIGHTS.nordic;
  else if (/混血|日欧|跨国|hafu|eurasian/i.test(raw)) picked = rw.hafu || DEFAULT_RACE_NAI_WEIGHTS.hafu;
  return adaptRaceWeightForGender(picked, gMode);
}

export function applyRaceWeightsToPrompt(rawPrompt, raceOrText = '', charName = '', genderHint = '') {
  const gMode = (genderHint === 'femboy' || genderHint === 'male' || genderHint === 'female')
    ? genderHint
    : detectCharGenderMode(`${genderHint || ''} ${raceOrText || ''} ${rawPrompt || ''}`);
  let base = sanitizeNai45Tags(rawPrompt || (gMode === 'femboy'
    ? '1boy, solo, otokonoko, femboy, crossdressing, feminine boy, very aesthetic, masterpiece, no text'
    : (gMode === 'male' ? '1boy, solo, very aesthetic, masterpiece, no text' : '1girl, solo, very aesthetic, masterpiece, no text')));
  if (gMode === 'femboy') {
    base = base
      .replace(/\b1girl\b/gi, '1boy, otokonoko, femboy, crossdressing, feminine boy')
      .replace(/\b(?:japanese anime woman|japanese woman|mature female|mature young woman|young woman|tall female|milf|no bra|office lady)\b\s*,?\s*/gi, '')
      .replace(/(\d\.\d+::[^:]*)\bwoman\b([^:]*::)/gi, '$1feminine boy$2');
    base = sanitizeNai45Tags(base);
  }
  const raceWeight = sanitizeNai45Tags(resolveRaceWeightTag(raceOrText + ' ' + base, gMode));
  let res = base;
  // If user already has ::weight:: around race keywords, preserve/upgrade; otherwise insert weighted race block right after no text/solo
  if (!/\d\.\d+::[^:]*(japanese|caucasian|slavic|mediterranean|latina|latino|dark-skinned|ebony|hafu|eurasian)/.test(base)) {
    const cleaned = base
      .replace(/\b(japanese anime woman|japanese woman|japanese anime boy|caucasian|slavic beauty|slavic feminine boy|mediterranean woman|mediterranean feminine boy|latina|latino feminine boy|dark-skinned beauty|dark-skinned feminine boy|eurasian hafu beauty|eurasian hafu feminine boy)\b\s*,?\s*/gi, '')
      .replace(/,\s*,+/g, ', ')
      .replace(/^,\s*|,\s*$/g, '');
    if (!cleaned) {
      res = sanitizeNai45Tags(`${gMode === 'femboy' ? '1boy, solo, otokonoko, femboy, crossdressing, feminine boy' : (gMode === 'male' ? '1boy, solo' : '1girl, solo')}, very aesthetic, masterpiece, no text, ${raceWeight}`);
    } else {
      const anchor = cleaned.match(/((?:1girl|1boy),\s*solo(?:,\s*(?:otokonoko|femboy|crossdressing|feminine boy|very aesthetic|masterpiece|no text))*)/i);
      res = anchor
        ? sanitizeNai45Tags(cleaned.replace(anchor[1], `${anchor[1]}, ${raceWeight}`))
        : sanitizeNai45Tags(`${raceWeight}, ${cleaned}`);
    }
  }
  return charName ? ensureCrossoverTagInPrompt(res, charName) : res;
}

export function buildNai45Prompt(sk, extraScene = '') {
  const genderMode = detectCharGenderMode(sk);
  const phys = `${sk.hairColor || ''} ${sk.eyeColor || ''} ${sk.skin || ''} ${sk.faceHair || ''}`;
  const hairTags = extractHairDetailsFromText(phys);
  const eyeTags = extractEyeDetailsFromText(phys);
  const memSkinTags = extractMemoryAndSkinTags(phys);
  const ageBodyTags = extractAgeAndBodyTags(sk.age || '', sk.body || '', genderMode);
  const stc = Object.entries(STOCKING_COL_EN).find(([k]) => (sk.stockingColor || sk.outfit || '').includes(k))?.[1] || 'black';
  const raceWeight = resolveRaceWeightTag(`${sk.raceLabel || ''} ${sk.skin || ''} ${sk.raceImg || ''}`, genderMode);
  const subjectHead = genderMode === 'femboy'
    ? ['1boy', 'solo', 'otokonoko', 'femboy', 'crossdressing', 'feminine boy', 'very aesthetic', 'masterpiece', 'no text']
    : (genderMode === 'male'
      ? ['1boy', 'solo', 'very aesthetic', 'masterpiece', 'no text']
      : ['1girl', 'solo', 'very aesthetic', 'masterpiece', 'no text']);
  const parts = [
    ...subjectHead,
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

export function rollFullSkeleton(rawPools, opts = {}) {
  const pools = {};
  for (const k of Object.keys(FALLBACK_POOLS)) {
    pools[k] = (rawPools && Array.isArray(rawPools[k]) && rawPools[k].length) ? rawPools[k] : FALLBACK_POOLS[k];
  }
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

  const pBase = pick(pools.base);
  const pDot = pick(pools.dot);
  const temper = pick(pools.temper);
  const memo = pick(pools.memo);
  const hairCraft = pick(pools.hairCraft);
  const eyeShape = pick(pools.eyeShape);
  const pupilType = pick(pools.pupilType);
  const skinQ = pick(pools.skinQ);

  // Full 5-dimension meiki roll (屄主 + 屄扩充 + 口 + 肛 + 臀)
  const mqiMain = pick(pools.mqi);
  const mqiOverlay = pick((pools.mqiOverlay && pools.mqiOverlay.length) ? pools.mqiOverlay : FALLBACK_POOLS.mqiOverlay);
  const mqiOral = pick(pools.mqiOral);
  const mqiAnal = pick(pools.mqiAnal);
  const mqiHip = pick(pools.mqiHip);
  const meikiObj = { main: mqiMain, overlay: mqiOverlay, oral: mqiOral, anal: mqiAnal, hip: mqiHip };
  const meiki5d = `屄主:${mqiMain} ｜ 屄扩:${mqiOverlay} ｜ 口:${mqiOral} ｜ 肛:${mqiAnal} ｜ 臀:${mqiHip}`;

  // Full height + BWH + cup + hipLv roll aligned with MVU Schema v2.5
  const bwhInfo = deriveBwhFromBodyText(body, age, isForeign);
  const fullBodyStr = `${bwhInfo.summary}${body && !bwhInfo.summary.includes(body) ? ` [${body}]` : ''}`;

  const ageNumVal = parseInt(String(age), 10) || 19;
  const devStage = ageNumVal <= 17 ? '发育期' : (ageNumVal <= 22 ? '成型期' : (ageNumVal <= 29 ? '成熟期' : '极熟期'));
  const surMatch = !isForeign ? String(nm || '').slice(0, 2) : String(nm || '').split('·').pop();
  const familyName = (origin === '华族名门' || origin === '财阀官僚') ? `${surMatch}家` : '无';
  const contrastDir = `${pBase}表面 × ${kink1}反差`;

  const sk = {
    name: nm,
    age,
    devStage,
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
    origin: origin,
    familyName,
    heightCm: bwhInfo.heightCm,
    bwh: bwhInfo.bwh,
    cup: bwhInfo.cup,
    hipLv: bwhInfo.hipLv,
    bodyTemplate: bwhInfo.template,
    body: fullBodyStr,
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
    personalityObj: {
      底色: pBase,
      主色调: `${tone1}/${tone2}`,
      点缀: pDot,
      色气点: `${kink1}/${kink2}`,
      反差主打方向: contrastDir
    },
    appearanceObj: {
      上衣款式: topPicked,
      丝袜款型: silkTypePicked,
      丝袜颜色: skCol,
      丝袜材质质感: silkDenPicked,
      手套款型: glovesPicked,
      手套颜色: skCol,
      高跟款式: shoesPicked,
      高跟跟高cm: parseInt(String(heelPicked), 10) || 10,
      内裤款式: braPicked,
      发型: hairObj.name,
      发色: hCol,
      发色工艺: hairCraft,
      眼型: eyeShape,
      瞳色: eCol,
      肤色: skin,
      肌肤质感: skinQ,
      面部气质: temper,
      记忆点: memo
    },
    personality: `底色[${pBase}] · 主色调[${tone1}/${tone2}] · 点缀[${pDot}] · 色气点[${kink1}/${kink2}]`,
    faceHair: `血统:${raceLabel} · 脸型:${faceShape} · 气质:${temper} · 记忆点[${memo}] · 发型:${hairObj.name} · 发:${hCol}(${hairCraft}) · 眸:${eyeShape}/${eCol}/${pupilType} · 肤:${skin}·${skinQ}`,
    outfit: `上衣:${topPicked} · 丝袜:${skCol}${silkDenPicked}${silkTypePicked} · 长手套:${glovesPicked}(${skCol}) · 鞋:${shoesPicked}(${heelPicked}) · 内衣:${braPicked}`,
    meikiObj,
    meiki5d
  };
  sk.imgPromptHint = buildNai45Prompt(sk, opts.extraScene || 'soft luxury interior lighting');
  return sk;
}

export async function findWorldbookRuleExcerpts(keywords = []) {
  const cfg = loadConfig();
  const books = await resolveActiveBookNames();
  if (!books.length) return [];
  const kws = (Array.isArray(keywords) ? keywords : [keywords]).map(x => String(x || '').trim().toLowerCase()).filter(Boolean);
  if (!kws.length) return [];
  const hits = [];
  const seen = new Set();
  for (const bookName of books) {
    const list = await getBookEntriesList(bookName);
    const mapArr = cfg.selectedEntryMap && Array.isArray(cfg.selectedEntryMap[bookName]) ? cfg.selectedEntryMap[bookName] : null;
    const legacyArr = (bookName === cfg.selectedBook && Array.isArray(cfg.selectedEntryUids)) ? cfg.selectedEntryUids : null;
    const uidSet = mapArr ? new Set(mapArr.map(Number)) : (legacyArr ? new Set(legacyArr.map(Number)) : null);
    // Prioritize entries checked in the plugin (even if disabled in ST), then other enabled entries
    const ordered = uidSet
      ? [...list.filter(e => uidSet.has(e.uid)), ...list.filter(e => !uidSet.has(e.uid) && !e.disable)]
      : list.filter(e => !e.disable);
    for (const e of ordered) {
      const cm = String(e.comment || '').toLowerCase();
      const keysStr = Array.isArray(e.key) ? e.key.join(' ').toLowerCase() : '';
      if (kws.some(kw => cm.includes(kw) || keysStr.includes(kw)) && !seen.has(`${bookName}:${e.uid}`)) {
        seen.add(`${bookName}:${e.uid}`);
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
  let data = null;
  if (mod && typeof mod.loadWorldInfo === 'function') {
    try { data = await mod.loadWorldInfo(bookName); } catch {}
  }
  if (!data || !data.entries) {
    try { data = await fetchWorldInfoJson(bookName); } catch {}
  }
  if (!data || !data.entries) {
    data = await loadBookData(bookName);
  }
  if (!data || !data.entries) throw new Error(`无法加载世界书《${bookName}》，请先在酒馆确认该世界书存在`);

  const snapshot = safeClone(data);
  const logs = [];

  for (const op of ops) {
    const act = String(op.action || '').toLowerCase();
    if (act === 'create') {
      const entry = (mod && typeof mod.createWorldInfoEntry === 'function')
        ? mod.createWorldInfoEntry(bookName, data)
        : (() => {
            const numericUids = Object.keys(data.entries).map(Number).filter(Number.isFinite);
            const nextUid = (numericUids.length ? Math.max(0, ...numericUids) : 0) + 1;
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
      if (mod && typeof mod.deleteWorldInfoEntry === 'function') await mod.deleteWorldInfoEntry(data, op.uid, { silent: true });
      else delete data.entries[op.uid];
      logs.push(`删除条目 [${title}] (UID:${op.uid})`);
    }
  }

  await saveWorldInfoJson(bookName, data);
  _cachedParsed.book = '';
  _cachedWbChars = { key: null, list: [] };

  await pushLoreUndoSnapshot({ bookName, summary: logs.join('；'), snapshot });
  return logs;
}

export async function upsertWorldbookCharacterEntry(bookName, charName, yamlContent) {
  const targetBook = await resolveTargetWriteBook(bookName);
  if (!targetBook) throw new Error('未检测到可写入的世界书，请先在酒馆或【世界书工坊】挂载/选择一本世界书');
  const data = await loadBookData(targetBook);
  if (!data || !data.entries) throw new Error(`无法读取世界书《${targetBook}》`);

  const targetComment = `角色/${charName}/基础信息`;
  const altComment = `角色/${charName}`;
  const entries = Object.values(data.entries).filter(Boolean);
  const existing = entries.find(e => {
    const cm = String(e.comment || '').split('\n')[0].trim();
    if (cm === targetComment || cm === altComment) return true;
    if (cm.startsWith(`角色/${charName}/`) && !cm.includes('关系')) return true;
    return false;
  });

  if (existing) {
    const oldKeys = Array.isArray(existing.key) ? existing.key : [];
    const mergedKeys = [...new Set([charName, ...oldKeys].filter(Boolean))];
    const logs = await applyWorldbookOps(targetBook, [{
      action: 'replace',
      uid: existing.uid,
      comment: targetComment,
      key: mergedKeys,
      constant: false,
      disable: false,
      content: yamlContent
    }]);
    return { bookName: targetBook, mode: 'updated', uid: existing.uid, logs };
  }

  const logs = await applyWorldbookOps(targetBook, [{
    action: 'create',
    comment: targetComment,
    key: [charName],
    constant: false,
    content: yamlContent
  }]);
  return { bookName: targetBook, mode: 'created', uid: null, logs };
}

export async function undoLastWorldbookOp() {
  const last = await popLoreUndoSnapshot();
  if (!last) throw new Error('没有可撤销的世界书修改记录');
  await saveWorldInfoJson(last.bookName, last.snapshot);
  _cachedParsed.book = '';
  _cachedWbChars = { key: null, list: [] };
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
    await pushLoreUndoSnapshot({ bookName, summary: '导入覆盖整本世界书前快照', snapshot: safeClone(prev) });
  }
  await mod.saveWorldInfo(bookName, jsonObj, true);
  try { if (typeof mod.reloadEditor === 'function') mod.reloadEditor(bookName); } catch {}
  _cachedParsed.book = '';
  _cachedWbChars = { key: null, list: [] };
  const cfg = loadConfig();
  cfg.selectedBook = bookName;
  saveConfig(cfg);
  return Object.keys(jsonObj.entries).length;
}
