// Native SillyTavern Worldbook read/write, per-entry selection, draw-pool & built-in roster parser, undo snapshots, and JSON import/export

import { loadConfig, saveConfig, loadPhoneState, savePhoneState } from './storage.js';

let _wiMod = null;
let _cachedParsed = { book: '', pools: null, builtin: null };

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
  if (!mod) return [];
  if (Array.isArray(mod.world_names)) return [...mod.world_names];
  if (typeof window.world_names !== 'undefined' && Array.isArray(window.world_names)) return [...window.world_names];
  return [];
}

export async function loadBookData(bookName) {
  if (!bookName) return null;
  const mod = await getWorldInfoApi();
  if (!mod) return null;
  try {
    const data = await mod.loadWorldInfo(bookName);
    return data && data.entries ? data : null;
  } catch (e) {
    console.warn('[DarkPhone] loadWorldInfo failed:', bookName, e);
    return null;
  }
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

export async function getSelectedContextForAPI() {
  const cfg = loadConfig();
  if (!cfg.selectedBook) return { text: '', tokens: 0, count: 0 };
  const list = await getBookEntriesList(cfg.selectedBook);
  const uidSet = Array.isArray(cfg.selectedEntryUids) ? new Set(cfg.selectedEntryUids.map(Number)) : null;
  const picked = list.filter(e => uidSet ? uidSet.has(e.uid) : (!e.disable && /暗网|抽签库|阶级|身材|世界观\/社会|职业/.test(e.comment)));
  const chunks = picked.map(e => `### [UID:${e.uid}] ${e.comment}\n${e.content}`);
  const text = chunks.join('\n\n');
  return { text, tokens: estimateTokens(text), count: picked.length };
}

/* --- Dynamic Draw-Pool & Built-in Roster Parser (auto-synced with user's latest Worldbook!) --- */
const FALLBACK_POOLS = {
  surF: ['早濑', '三浦', '小林', '渡边', '高桥', '佐佐木', '森下', '冈田', '长谷川', '秋山'],
  surY: ['藤原', '神崎', '白川', '桐岛', '如月', '柊木', '仓桥', '御堂', '月咲', '九条'],
  surC: ['西园寺', '鹰司', '近卫', '一条', '二条', '花山院', '绫小路', '橘', '樱庭', '北条'],
  given: ['优香', '千鹤', '织绘', '静江', '沙罗', '咲依', '怜奈', '凉音', '亚美', '弥生', '夏姬', '奈奈美', '枫', '宁宁子', '雅子', '优桃', '真白', '雪乃'],
  body: ['肉感丰满型', '熟腴诱惑型', '奶臀夸张型', '压迫型', '压迫堕臀型', '肉弹巨臀型', '巨人极臀型'],
  temper: ['清冽型', '冷艳御姐型', '端庄知性型', '纯欲柔媚型', '明艳妖娆型', '矜贵大小姐型'],
  memo: ['眼尾天生上挑', '唇珠饱满带笑涡', '左眼下泪痣', '锁骨凹陷深邃', '鼻梁精致微翘'],
  hairCol: ['玄墨黛', '暮云紫', '霜月银', '绯樱粉', '琥珀棕', '鎏金亚麻', '幽蓝夜'],
  hairCraft: ['纯色', '微挑染', '渐变发尾', '光泽顺直'],
  eyeShape: ['吊梢眼', '瑞凤眼', '杏核眼', '圆润猫系大眼', '微垂狗狗眼'],
  eyeCol: ['鎏金瞳', '翡翠绿瞳', '绯红瞳', '紫罗兰瞳', '深海蓝瞳', '琥珀瞳'],
  pupilType: ['常规清透高光瞳', '瞳缘鎏金环瞳', '竖裂妖瞳', '星芒瞳'],
  skinCol: ['象牙白', '冷瓷白', '蜜桃粉白', '柔润暖白'],
  skinQ: ['水光肌', '丝缎凝脂肌', '细腻柔雾肌'],
  base: ['完美主义控制欲', '外冷内热强自尊', '重情护短责任感', '胜负欲极强的精英主义', '渴望被绝对征服的隐藏抖M'],
  tone: ['高傲矜持', '端庄禁欲', '毒舌嘴硬', '温柔大姐姐', '表面冷漠', '娇蛮傲娇', '严谨守序'],
  dot: ['口嫌体直硬嘴猫', '耳根极易泛红', '被注视腿部就会不自觉夹紧', '私下有收集高级丝袜癖好'],
  kink: ['被注视丝袜双腿即微湿', '被叫破高阶身份反差羞耻飙升', '极度敏感于耳垂与后颈轻咬', '隔着丝袜被揉捏腿根瞬间失神'],
  top: ['白衬衫修身包臀套装', '半透真丝OL衬衫与开叉一步裙', '深V针织毛衣配高腰铅笔裙', '黑金修身旗袍', '缎面晚礼服'],
  silk: ['过膝丝袜', '超薄油亮连裤袜', 'T档无痕透肉连裤袜', '绑带吊带长筒袜', '提花蕾丝连裤袜'],
  den: ['5D超薄油亮丝', '15D透肉亮光丝', '20D哑光柔滑丝'],
  col: ['纯黑', '深炭灰', '靛蓝', '酒红', '珍珠白', '肉色油亮'],
  glv: ['标准贴臂长手套', '真丝及肘长手套', '蕾丝镂空长手套', '连袖露指长手套'],
  sho: ['尖头细高跟', '漆皮红底细高跟', '绑带凉鞋高跟', '及踝细跟短靴'],
  hei: ['8cm', '10cm', '12cm'],
  bra: ['半透蕾丝情趣内衣', '黑金刺绣法式薄杯', '无痕缎面托高内衣'],
  mqi: ['刮磨类·梯田型', '宫口深腔类·鲤鱼嘴型', '旋涡律动类·响尾蛇型', '吸吮包裹类·八爪吸附型', '层叠夹紧类·千层饼型'],
  mqiOral: ['深喉吞锁类·吞天型', '软舌缠绕类·灵蛇型', '温热吸啜类·蜜罐型'],
  mqiAnal: ['紧锁环箍类·金钱眼型', '双环绞榨类·玉环型'],
  mqiHip: ['夹持肉浪类·玉山自摆型', '巨浪拍打类·凌云夹型']
};

function parseSecLines(txt, heading) {
  if (!txt) return [];
  const idx = txt.indexOf(heading);
  if (idx < 0) return [];
  const slice = txt.slice(idx, idx + 2800).split('\n').slice(1);
  const out = [];
  for (const line of slice) {
    if (/^#{1,4}\s/.test(line) && out.length > 0) break;
    const cleaned = line.replace(/^[\s\-*·\d.]+/, '').trim();
    if (!cleaned || cleaned.length > 90) continue;
    for (const part of cleaned.split(/[、，,\/｜|]+/)) {
      const p = part.replace(/（[^）]*）|\([^)]*\)/g, '').trim();
      if (p && p.length >= 2 && p.length <= 22 && !/抽\d|说明|规则|示例/.test(p)) out.push(p);
    }
  }
  return [...new Set(out)];
}

export async function refreshParsedWorldbook(force = false) {
  const cfg = loadConfig();
  const bookName = cfg.selectedBook;
  if (!force && _cachedParsed.book === bookName && _cachedParsed.pools) return _cachedParsed;

  const data = bookName ? await loadBookData(bookName) : null;
  const pools = structuredClone(FALLBACK_POOLS);
  const builtin = { C: [], B: [], A: [], S: [] };

  if (data && data.entries) {
    const byName = {};
    const seen = new Set();
    for (const e of Object.values(data.entries)) {
      if (!e || !e.comment) continue;
      const cm = String(e.comment).split('\n')[0].trim();
      const ct = String(e.content || '');
      byName[cm] = ct;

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
        builtin[tier].push({ name: nm, rank: rk, identity: ident.split('（')[0].slice(0, 32), uid: e.uid });
      }
    }

    const wiChar = byName['世界观/抽签库_性格'] || '';
    const wiFace = byName['世界观/抽签库_外貌'] || '';
    const wiBody = byName['世界观/抽签库_体型'] || '';
    const wiMqi = byName['世界观/抽签库_名器'] || '';
    const trySet = (key, arr) => { if (arr && arr.length >= 3) pools[key] = arr; };
    trySet('base', parseSecLines(wiChar, '底色'));
    trySet('tone', parseSecLines(wiChar, '主色调'));
    trySet('dot', parseSecLines(wiChar, '点缀'));
    trySet('kink', parseSecLines(wiChar, '色气点'));
    trySet('temper', parseSecLines(wiFace, '面部气质'));
    trySet('hairCol', parseSecLines(wiFace, '发色'));
    trySet('eyeShape', parseSecLines(wiFace, '日系眼型'));
    trySet('eyeCol', parseSecLines(wiFace, '独立瞳色'));
    trySet('pupilType', parseSecLines(wiFace, '异型瞳孔'));
    trySet('skinCol', parseSecLines(wiFace, '肤色'));
    trySet('skinQ', parseSecLines(wiFace, '肌肤质感'));
    trySet('mqi', parseSecLines(wiMqi, '七大屄部名器类与型'));
    trySet('mqiOral', parseSecLines(wiMqi, '口腔名器类与型'));
    trySet('mqiAnal', parseSecLines(wiMqi, '后庭名器类与型'));
    trySet('mqiHip', parseSecLines(wiMqi, '臀部名器类与型'));
    if (wiBody) {
      const bMatches = [...wiBody.matchAll(/\|\s*([^\|\n]{2,12}型)\s*\|/g)].map(m => m[1].trim());
      if (bMatches.length >= 6) pools.body = [...new Set(bMatches)];
    }
  }

  _cachedParsed = { book: bookName, pools, builtin };
  return _cachedParsed;
}

export function pick(arr) {
  if (!arr || !arr.length) return '';
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollFullSkeleton(pools, opts = {}) {
  const origin = opts.origin || pick(['庶民', '财阀官僚', '华族名门']);
  const sur = origin === '华族名门' ? pick(pools.surC) : (origin === '财阀官僚' ? pick(pools.surY) : pick(pools.surF));
  const nm = sur + pick(pools.given);
  const hiBody = pools.body.length >= 6 ? pools.body.slice(Math.floor(pools.body.length / 2)) : pools.body;
  const rWill = Math.random() * 100;
  const will = rWill < 25 ? '脆弱' : (rWill < 80 ? '普通' : '坚固');
  const tone1 = pick(pools.tone);
  const tone2 = pick(pools.tone.filter(x => x !== tone1)) || tone1;
  const skCol = pick(pools.col);

  return {
    name: nm,
    origin,
    body: pick(hiBody),
    will,
    personality: `底色[${pick(pools.base)}] · 主色调[${tone1}/${tone2}] · 点缀[${pick(pools.dot)}] · 色气点[${pick(pools.kink)}]`,
    faceHair: `气质:${pick(pools.temper)} · 记忆点[${pick(pools.memo)}] · 发:${pick(pools.hairCol)}(${pick(pools.hairCraft)}) · 眸:${pick(pools.eyeShape)}/${pick(pools.eyeCol)}/${pick(pools.pupilType)} · 肤:${pick(pools.skinCol)}·${pick(pools.skinQ)}`,
    outfit: `上衣:${pick(pools.top)} · 丝袜:${skCol}${pick(pools.den)}${pick(pools.silk)} · 长手套:${pick(pools.glv)}(${skCol}) · 鞋:${pick(pools.sho)}(${pick(pools.hei)}) · 内衣:${pick(pools.bra)}`,
    meiki5d: `屄:${pick(pools.mqi)} ｜ 口:${pick(pools.mqiOral)} ｜ 肛:${pick(pools.mqiAnal)} ｜ 臀:${pick(pools.mqiHip)}`
  };
}

/* --- Native Worldbook Write Ops with Full Snapshot Undo (inspired by story-oracle) --- */
export async function applyWorldbookOps(bookName, ops) {
  const mod = await getWorldInfoApi();
  if (!mod || typeof mod.saveWorldInfo !== 'function') throw new Error('当前环境无法调用 SillyTavern 世界书保存接口');
  const data = await mod.loadWorldInfo(bookName);
  if (!data || !data.entries) throw new Error(`无法加载世界书：${bookName}`);

  const snapshot = structuredClone(data);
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
      entry.key = Array.isArray(op.key) ? op.key : (op.key ? [String(op.key)] : []);
      entry.constant = !!op.constant;
      entry.selective = !entry.constant;
      entry.disable = false;
      entry.content = String(op.content || '');
      entry.excludeRecursion = true;
      entry.preventRecursion = true;
      logs.push(`新增条目 [${entry.comment}] (UID:${entry.uid})`);
    } else if (act === 'patch') {
      const target = data.entries[op.uid];
      if (!target) { logs.push(`跳过：未找到 UID:${op.uid}`); continue; }
      const oldStr = String(op.old || '');
      if (!oldStr || !String(target.content || '').includes(oldStr)) {
        logs.push(`跳过：UID:${op.uid} 未匹配到原文片段`);
        continue;
      }
      target.content = String(target.content).replace(oldStr, String(op.new || ''));
      logs.push(`局部补丁修改 [${target.comment}] (UID:${op.uid})`);
    } else if (act === 'replace' || act === 'edit') {
      const target = data.entries[op.uid];
      if (!target) { logs.push(`跳过：未找到 UID:${op.uid}`); continue; }
      if (op.comment != null) target.comment = String(op.comment);
      if (Array.isArray(op.key)) target.key = op.key;
      if (typeof op.constant === 'boolean') target.constant = op.constant;
      if (op.content != null) target.content = String(op.content);
      logs.push(`覆盖更新 [${target.comment}] (UID:${op.uid})`);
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
    st.loreUndoStack.push({ ts: Date.now(), bookName, summary: '导入覆盖整本世界书前快照', snapshot: structuredClone(prev) });
    savePhoneState(st);
  }
  await mod.saveWorldInfo(bookName, jsonObj, true);
  try { if (typeof mod.reloadEditor === 'function') mod.reloadEditor(bookName); } catch {}
  _cachedParsed.book = '';
  const cfg = loadConfig();
  cfg.selectedBook = bookName;
  saveConfig(cfg);
  return Object.keys(jsonObj.entries).length;
}
