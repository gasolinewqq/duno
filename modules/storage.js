// Persistent settings (localStorage) + IndexedDB image vault + Customizable Prompt Workshop

const CFG_KEY = 'sakurain_darkphone_cfg_v1';
const STATE_KEY = 'sakurain_darkphone_state_v1';

export const DEFAULT_PROMPTS = {
  bounty: `你是《现代魔导学院》里·樱华暗网的顶级加密掮客。请根据下面提供的「硬性抽签骨架（含目标姓名、来源、魔导认证阶级、性格、五官肌发、日常穿搭、五维预备名器、身材、意志与声望档位）」及选中的世界书背景，生成一份极具代入感与色情张力的完整暗网悬赏委托 JSON。
【硬性要求】
1. 100% 女性目标，严禁擅自篡改骨架里的姓名、魔导认证阶级、体型、意志与抽签属性。
2. C/B/A/S 档位挂钩魔导认证阶级，完成难度(★~★★★★★)决定档内暗网点数报酬（C:8~18 / B:20~36 / A:40~65 / S:75~120）。
3. 融合遮脸床照、破防潮吹录像、职权/程序恶俗签批、公开场域暗频羞耻履约、枕边泄密采样、指定受孕播种植种等高张力玩法。
4. 必须严格返回单个合法 JSON 对象（不要多余 markdown 解释）：
{"标题":"...","等级":"C|B|A|S","魔导阶级":"...","完成难度":"★★★","来源":"内置角色|EJS抽取","目标":"...","相关人员":["目标本人（核心目标）","连带人物（关系）"],"委托人":"...","类型":"...","要求":"详细恶俗验货与履约要求(90~160字)","报酬":"XX暗网点 + X声望","期限":"X天","风险":"低|中|高","违约惩罚":"扣X暗网点/-X声望","偶遇地点":"具体可达地点与时段","常去原因":"为什么常在此处出现及下手切入点"}`,

  intel: `你是《现代魔导学院》里·樱华暗网的高级机密情报官。请严格沿用下面「抽签库全要素实抽结果（绝不篡改姓名、年龄、魔导阶级、职业类别、身材体型、意志、性格、五官肌发、日常穿搭、五维预备名器）」，为玩家深度补全这份人物情报 JSON。
【硬性要求】
1. 严格遵守【兼职(在校生)/副职(跨年龄第二身份与高危情色副业)/正式全职(成年人；已婚熟妇NTR严格仅限正式全职且严禁在校内偶遇，子女必≥19岁)】。
2. 补全她的具体职场/家庭背景、隐秘心理弱点或把柄、为什么常去偶遇地点，以及相关的配偶/上司/姐妹等【相关人员】名单。
3. 严格返回单个合法 JSON 对象：
{"具体职业":"...","配偶与家庭":"...","相关人员":["本人（情报目标）","关联人物1","关联人物2"],"偶遇地点":"具体可达地点与时段","常去原因":"详细作息与最佳切入攻略建议","隐秘弱点与背景":"120~180字精细人设与破防切入点","生图英文提示词":"1girl, solo, anime style, high quality, 详细外貌与丝袜长手套穿搭英文tags"}`,

  customItem: `你是里·樱华暗网黑市的首席魔导情趣工匠与高定设计师。请根据玩家需求，构思一件全新且贴合《现代魔导学院》世界观的暗网道具、情趣玩具、高定全套礼盒或黑料密档（严禁生成反侦察/战术安保废品，高定服装必须为完整全套含丝袜长手套）。
严格返回单个合法 JSON 对象：
{"名称":"...","分类":"补给|情欲催化|通行证|黑料把柄|高定全套礼盒|CAD情趣玩具","定价点数":12,"要求声望":0,"描述":"80~140字详尽功能、材质质感与H玩法效果","生图英文提示词":"high quality anime item illustration, 详细英文tags"}`,

  loreWriteChar: `你是《现代魔导学院》世界书架构师。请将下面这位暗网情报人物的全部抽签库设定、性格、五官肌发、日常穿搭、五维预备名器、体型、意志与背景，精炼编写为符合本世界书规范的完整【角色/<姓名>/基础信息】YAML 风格设定条目。
【硬性要求】
1. 必须保留 <姓名> 标签、Basic_Info（Name/Age/Identity/Realm/Willpower/Body）、Personality（底色/主色调/点缀/色气点）、Appearance（五官肌发/日常穿搭/丝袜长手套）、Meiki_5D（五维名器）、Secret_Weakness 与 Encounter_Routine。
2. 只输出纯设定文本，不要包裹 \`\`\` 代码块，方便直接写入 SillyTavern 世界书。`,

  loreChat: `你是 SillyTavern 世界书实时协同编辑专家。玩家正在与你对话，希望实时查询、润色、新增或局部修改当前选定世界书中的条目。
当玩家明确要求「修改 / 新增 / 删除」世界书条目时，请在自然语言回复末尾附带一个 \`\`\`json_ops\`\`\` 代码块，格式为操作数组：
\`\`\`json_ops
[
  {"action":"create","comment":"角色/示例名/基础信息","key":["示例名"],"constant":false,"content":"完整条目正文"},
  {"action":"patch","uid":123,"old":"要替换的原文精确片段","new":"替换后的新片段"},
  {"action":"replace","uid":123,"comment":"可选新标题","key":["可选新关键词"],"content":"完整替换后的正文"},
  {"action":"delete","uid":123}
]
\`\`\`
若玩家只是咨询讨论、尚未要求修改，则不要输出 \`\`\`json_ops\`\`\` 块。`,

  live: `你是里·樱华暗网深夜加密直播间的氛围导演。根据当前夜场女主播的完整抽签设定与玩家动作（刷礼物/点播/连麦），生成一段香艳刺激的实时直播画面描写与 4~6 条风格各异的暗网观众实时弹幕。
严格返回单个合法 JSON 对象：
{"画面描写":"120~200字细节生动的夜场直播实时演出与主播反应","弹幕":[{"用户":"匿名买家A","内容":"...","打赏":""}],"亲密进度增量":10,"可约线下":false,"生图英文提示词":"1girl, livestream, neon dim lighting, 详细英文tags"}`,

  chat: `你是角色扮演加密通信引擎。当前玩家正通过「里·樱华暗网加密手机」与指定角色私聊（或触发了她体内的 CAD 暗频遥控情趣玩具）或在秘密群聊中互动。
请完全贴合角色的魔导阶级、性格底色、意志等级与当前堕落状态，写出真实细腻、有强烈反差感的回复（绝不跳戏，不要写长篇大论旁白，像真实手机消息一样自然，可穿插简短动作括号）。
严格返回单个合法 JSON 对象：
{"回复列表":[{"发言人":"角色名","内容":"手机消息正文","附带动作":"可选简短实时神态/身体反应","发图英文提示词":""}],"正文同步摘要":"30~60字精炼摘要（供可选同步给正文AI）"}`,

  forum: `你是里·樱华暗网匿名论坛（樱华里板）的实时帖子生成器。请结合主角近期战绩、已购情报目标或世界书在籍名门角色，生成 3 条极具偷窥感、八卦味与悬赏张力的暗网匿名贴（包含：偷拍泄密贴 / 悬赏加价贴 / 受害者崩坏或暗网爆料贴）。
严格返回单个合法 JSON 对象：
{"帖子":[{"标题":"...","板块":"偷拍泄密|悬赏竞标|暗网八卦|名门秘闻","发帖人":"匿名代号","关联人物":"角色名","正文":"90~150字贴文","热评":["1L: ...","2L: ...","3L: ..."],"可转悬赏":{"等级":"B","魔导阶级":"二阶魔导士","完成难度":"★★★","要求":"...","报酬":"26暗网点 + 9声望"},"生图英文提示词":"1girl, candid photo, 英文tags"}]}`
};

export function loadConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
    return {
      apiMode: raw.apiMode || 'custom', // 'custom' | 'st'
      apiUrl: raw.apiUrl || '',
      apiKey: raw.apiKey || '',
      apiModel: raw.apiModel || '',
      temperature: typeof raw.temperature === 'number' ? raw.temperature : 0.85,
      maxTokens: Number(raw.maxTokens) || 2400,
      chatu8Enabled: raw.chatu8Enabled !== false,
      imgPrefix: raw.imgPrefix || 'masterpiece, best quality, anime illustration, ultra detailed, ',
      imgNegative: raw.imgNegative || 'lowres, bad anatomy, bad hands, text, watermark, blurry',
      selectedBook: raw.selectedBook || '',
      selectedEntryUids: Array.isArray(raw.selectedEntryUids) ? raw.selectedEntryUids : null,
      fabPos: raw.fabPos || null,
      wideMode: !!raw.wideMode,
      prompts: { ...DEFAULT_PROMPTS, ...(raw.prompts || {}) }
    };
  } catch {
    return {
      apiMode: 'custom', apiUrl: '', apiKey: '', apiModel: '',
      temperature: 0.85, maxTokens: 2400,
      chatu8Enabled: true,
      imgPrefix: 'masterpiece, best quality, anime illustration, ultra detailed, ',
      imgNegative: 'lowres, bad anatomy, bad hands, text, watermark, blurry',
      selectedBook: '', selectedEntryUids: null, fabPos: null, wideMode: false,
      prompts: { ...DEFAULT_PROMPTS }
    };
  }
}

export function saveConfig(cfg) {
  try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { console.warn('[DarkPhone] saveConfig failed', e); }
}

export function loadPhoneState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
    return {
      auctionItems: Array.isArray(raw.auctionItems) ? raw.auctionItems : [],
      liveRooms: Array.isArray(raw.liveRooms) ? raw.liveRooms : [],
      activeRoomId: raw.activeRoomId || '',
      chats: raw.chats && typeof raw.chats === 'object' ? raw.chats : {},
      groups: Array.isArray(raw.groups) ? raw.groups : [],
      forumPosts: Array.isArray(raw.forumPosts) ? raw.forumPosts : [],
      historyLog: Array.isArray(raw.historyLog) ? raw.historyLog : [],
      loreChatHistory: Array.isArray(raw.loreChatHistory) ? raw.loreChatHistory : [],
      loreUndoStack: Array.isArray(raw.loreUndoStack) ? raw.loreUndoStack : [],
      syncedChatNotes: Array.isArray(raw.syncedChatNotes) ? raw.syncedChatNotes : [],
      harvestedMsgIds: Array.isArray(raw.harvestedMsgIds) ? raw.harvestedMsgIds : [],
      unreadChatCount: Number(raw.unreadChatCount) || 0,
      lastChatSyncNote: String(raw.lastChatSyncNote || '')
    };
  } catch {
    return {
      auctionItems: [], liveRooms: [], activeRoomId: '',
      chats: {}, groups: [], forumPosts: [], historyLog: [],
      loreChatHistory: [], loreUndoStack: [], syncedChatNotes: [],
      harvestedMsgIds: [], unreadChatCount: 0, lastChatSyncNote: ''
    };
  }
}

export function savePhoneState(st) {
  try {
    // Keep loreUndoStack bounded so localStorage never overflows
    const safe = { ...st, loreUndoStack: (st.loreUndoStack || []).slice(-3) };
    localStorage.setItem(STATE_KEY, JSON.stringify(safe));
  } catch (e) { console.warn('[DarkPhone] savePhoneState failed', e); }
}

/* --- IndexedDB Image Vault (stores st-chatu8 generated images locally without bloating chat saves) --- */
const DB_NAME = 'SakurainDarkPhoneGallery';
const STORE_NAME = 'images';
let _dbPromise = null;

function openImgDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

export async function saveGalleryImage(meta) {
  const db = await openImgDb();
  const id = meta.id || ('img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
  const rec = { id, ts: Date.now(), target: meta.target || '暗网藏品', tag: meta.tag || '通用', prompt: meta.prompt || '', dataUrl: meta.dataUrl };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(rec);
    tx.oncomplete = () => resolve(rec);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getGalleryImage(id) {
  if (!id) return null;
  const db = await openImgDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

export async function listGalleryImages() {
  const db = await openImgDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.ts || 0) - (a.ts || 0)));
    req.onerror = () => resolve([]);
  });
}

export async function deleteGalleryImage(id) {
  const db = await openImgDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}
