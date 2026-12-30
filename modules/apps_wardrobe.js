// Wardrobe Hub App — Character Dress-Up (Classified All-Roster Picker), Canon Crossover NAI V4.5 Composer, Per-Outfit Multi-Image Gallery & Switcher, MVU 外观/双区衣柜 Sync, API Designer & Zhenxin JSON Import

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, upsertCharacterArchive,
  pushPendingMainEvent, saveGalleryImage, getCachedImageUrl, compressDataUrl
} from './storage.js';
import { readMvuVars, writeMvuVars } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import {
  refreshParsedWorldbook, rollFullSkeleton, sanitizeNai45Tags, applyRaceWeightsToPrompt,
  findCrossoverCharTag, buildCharacterNaiFromWorldbook
} from './worldbook.js';
import { generateViaChatu8 } from './chatu8.js';
import {
  collectUnifiedCharacters, filterCharactersByBucket, saveCharacterMedia, avatarHtml
} from './apps_archive.js';
import { MULTIVIEW_SHOTS, TURNAROUND_SHEET_TAGS, applyPresetToPrompt, renderPromptLabHtml } from './presets_library.js';

export const SILK_DAMAGE_LABELS = ['0·完好无损', '1·微瑕勾丝', '2·抽丝纹路', '3·破洞露肉', '4·大面积撕裂'];
const SILK_DAMAGE_NAI = ['', 'snagged pantyhose', 'laddered stockings, runs in pantyhose', 'torn pantyhose, ripped stockings', 'shredded pantyhose, heavily torn stockings'];

export const WARDROBE_SLOTS = [
  { key: 'outer', label: '外套' },
  { key: 'top', label: '上装' },
  { key: 'bottom', label: '下装' },
  { key: 'dress', label: '连身' },
  { key: 'inner', label: '内衣' },
  { key: 'socks', label: '袜品' },
  { key: 'shoes', label: '鞋履' },
  { key: 'accessory', label: '配饰' }
];

const PART_SLOT_ALIASES = new Map([
  ['外套', 'outer'], ['外搭', 'outer'], ['披肩', 'outer'],
  ['上装', 'top'], ['上衣', 'top'], ['内搭', 'top'],
  ['下装', 'bottom'], ['裙装', 'bottom'], ['裤装', 'bottom'],
  ['连身', 'dress'], ['连体', 'dress'], ['连衣裙', 'dress'], ['裙身', 'dress'],
  ['内衣', 'inner'], ['内裤', 'inner'], ['文胸', 'inner'], ['情趣内衣', 'inner'],
  ['袜品', 'socks'], ['袜履', 'socks'], ['丝袜', 'socks'], ['袜子', 'socks'], ['袜', 'socks'],
  ['鞋履', 'shoes'], ['鞋子', 'shoes'], ['高跟', 'shoes'], ['鞋', 'shoes'],
  ['配饰', 'accessory'], ['饰品', 'accessory'], ['头饰', 'accessory'], ['颈饰', 'accessory'], ['手饰', 'accessory'], ['手套', 'accessory'], ['腰饰', 'accessory']
]);

export function parseBracketParts(desc = '') {
  const txt = String(desc || '');
  if (!txt.includes('【')) return [];
  const re = /【([^【】\r\n]{1,12})】/g;
  const matches = Array.from(txt.matchAll(re));
  const out = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const label = m[1].trim();
    const body = txt.slice(m.index + m[0].length, matches[i + 1]?.index).replace(/^[:：\-—\s]+/, '').trim();
    if (!body || /^(无|暂无|略|none)$/i.test(body)) continue;
    const slot = PART_SLOT_ALIASES.get(label) || '';
    if (slot) out.push({ label, slot, text: body });
  }
  return out;
}

const BUILTIN_WARDROBE_SEED = [
  {
    id: 'wd_b1', title: '极薄半透白衬衫包臀套裙', style: '都会系', category: '套装', zone: '日常',
    top: '白衬衫包臀套装', silkType: '超薄油亮连裤袜', silkColor: '纯黑', silkTexture: '高光油亮水光丝',
    gloves: '标准贴臂长手套', glovesColor: '纯黑', shoes: '漆皮红底细高跟', heelCm: 10,
    outer: '无', panty: '黑色半透蕾丝T字裤',
    desc: '【上装】极薄高导魔白衬衫，胸前纽扣绷紧隐约透出粉嫩乳晕轮廓（禁胸罩），下摆扎入高腰黑包臀短裙。【袜履】高光油亮纯黑连裤袜配10cm红底细高跟与贴臂黑长手套。',
    tags: ['都会系', '丝袜', '高跟鞋', '长手套'],
    naiTags: 'sheer white button-up shirt, no bra, tight black pencil miniskirt, glossy sheer black pantyhose, black elbow gloves, red-bottom stiletto high heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b2', title: '男友风宽松白衬衫下衣失踪装', style: '都会系', category: '套装', zone: '日常',
    top: '男友风宽松衬衫下衣失踪套装', silkType: 'T档无痕透肉连裤袜', silkColor: '肉色油亮', silkTexture: '极薄透肉蝉翼丝',
    gloves: '真丝及肘长手套', glovesColor: '珍珠白', shoes: '绑带凉鞋高跟', heelCm: 10,
    outer: '无', panty: '白色薄纱系带蕾丝内裤',
    desc: '【上装】宽大轻薄的男式白衬衫垂至大腿根部，走动晃荡间下摆随时上翻泄春光，领口歪斜露出深锁骨。【袜履】T档无痕油亮肉丝配珍珠白真丝长手套。',
    tags: ['都会系', '下衣失踪', '油亮肉丝'],
    naiTags: 'oversized sheer white dress shirt, no bra, no pants, glossy nude pantyhose, white satin elbow gloves, strappy high heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b3', title: '千金小香风粗花呢真空套裙', style: '都会系', category: '套装', zone: '日常',
    top: '千金粗花呢小香风', silkType: '过膝丝袜', silkColor: '珍珠白', silkTexture: '半透雾面天鹅绒',
    gloves: '真丝及肘长手套', glovesColor: '纯黑', shoes: '尖头细高跟', heelCm: 10,
    outer: '轻奢真丝披肩短开衫', panty: '珍珠白镂空花边内裤',
    desc: '【上装】一科名门千金标配金扣粗花呢短外套与高腰迷你A字裙，内里极薄半透无胸罩。【袜履】半透珍珠白过膝丝袜勒出绝对领域软肉，配黑真丝长手套与10cm细高跟。',
    tags: ['都会系', '过膝白丝', '名门千金'],
    naiTags: 'luxury tweed cropped jacket and miniskirt, no bra, sheer white thighhighs, absolute territory, black satin elbow gloves, pointed high heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b4', title: '教官真空风衣与高叉包臀制服', style: '都会系', category: '制服', zone: '日常',
    top: '真空风衣包臀装', silkType: '绑带吊带长筒袜', silkColor: '深炭灰', silkTexture: '极薄透肉蝉翼丝',
    gloves: '标准贴臂长手套', glovesColor: '纯黑', shoes: '及踝细跟短靴', heelCm: 12,
    outer: '长款修身风衣（敞怀搭肩）', panty: '深红细绳开裆蕾丝内裤',
    desc: '【上装】极薄半透高叉针织包臀连体裙，外罩修身长风衣，腰带紧束勒出巨乳细腰。【袜履】深炭灰蝉翼透肉吊带长筒袜配12cm细跟短靴与黑色贴臂长手套。',
    tags: ['都会系', '吊带袜', '御姐教官'],
    naiTags: 'long open trench coat, sheer ribbed turtleneck bodysuit, no bra, sheer charcoal garter straps and stockings, black long gloves, stiletto ankle boots',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b5', title: '轻奢透光真丝露肩短振袖', style: '和风系', category: '礼服', zone: '日常',
    top: '轻奢透光真丝短振袖私服', silkType: '过膝丝袜', silkColor: '纯黑', silkTexture: '高光油亮水光丝',
    gloves: '蕾丝镂空长手套', glovesColor: '纯黑', shoes: '尖头细高跟', heelCm: 10,
    outer: '樱纹透光真丝薄羽织', panty: '绯红系绳和风蕾丝内裤',
    desc: '【上装】露肩改良真丝短振袖，前襟半松垂落展现硕大奶肉轮廓，极短下摆垂至腿根。【袜履】油亮黑过膝丝袜与镂空蕾丝长手套，传统和风与极品淫靡丝袜碰撞出极致色气。',
    tags: ['和风系', '露肩振袖', '黑丝'],
    naiTags: 'off-shoulder sheer silk short kimono, floral print, no bra, glossy black thighhighs, black lace elbow gloves, stiletto heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b6', title: '改良巫女迷你短袴魔导装', style: '和风系', category: '制服', zone: '藏品',
    top: '改良巫女迷你短袴装', silkType: '过膝丝袜', silkColor: '珍珠白', silkTexture: '极薄透肉蝉翼丝',
    gloves: '连袖露指长手套', glovesColor: '纯白', shoes: '漆皮红底细高跟', heelCm: 10,
    outer: '无', panty: '绯红细带三角蕾丝内裤',
    desc: '【上装】半透白薄纱巫女袖衣配极短高腰绯红褶皱迷你袴裙，双乳曲线在薄纱下呼之欲出。【袜履】极薄透肉白过膝袜配红底细高跟，白皙大腿根与绯色袴裙对比刺目。',
    tags: ['和风系', '巫女', '白丝'],
    naiTags: 'sheer miko white top, no bra, micro red pleated hakama miniskirt, sheer white thighhighs, fingerless white long gloves, red high heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b7', title: '极薄绯红苏绣高开衩旗袍', style: '古风系', category: '礼服', zone: '藏品',
    top: '绯红苏绣半透高开衩旗袍套装', silkType: 'T档无痕透肉连裤袜', silkColor: '纯黑', silkTexture: '高光油亮水光丝',
    gloves: '真丝及肘长手套', glovesColor: '纯黑', shoes: '漆皮红底细高跟', heelCm: 12,
    outer: '墨色透光真丝长开衫', panty: '黑色极细丁字蕾丝裤',
    desc: '【连体】绯红苏绣半透真丝旗袍紧裹巨乳丰臀，侧摆开衩直抵腰胯，无胸罩凸点隐现。【袜履】T档无痕油亮黑丝与12cm红底细高跟，配黑色真丝及肘长手套。',
    tags: ['古风系', '高开衩旗袍', '油亮黑丝'],
    naiTags: 'sheer crimson embroidered high-slit cheongsam, qipao, no bra, glossy black pantyhose, black satin elbow gloves, stiletto heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b8', title: '新中式盘扣微透交领包臀套裙', style: '古风系', category: '套装', zone: '日常',
    top: '新中式盘扣微透包臀套装', silkType: '超薄油亮连裤袜', silkColor: '肉色油亮', silkTexture: '高光油亮水光丝',
    gloves: '标准贴臂长手套', glovesColor: '珍珠白', shoes: '尖头细高跟', heelCm: 10,
    outer: '无', panty: '月白真丝蕾丝内裤',
    desc: '【上装】月白盘扣微透交叉领短上衣紧勒胸脯，配高腰水墨暗纹超短包臀裙。【袜履】高光油亮肉丝配珍珠白长手套与尖头细高跟，端庄古韵下尽显肉弹压迫感。',
    tags: ['古风系', '新中式', '油亮肉丝'],
    naiTags: 'sheer white chinese mandarin collar cropped blouse, no bra, tight ink-patterned pencil miniskirt, glossy nude pantyhose, white long gloves, high heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b9', title: '水泳部高叉竞速死库水套', style: '都会系', category: '制服', zone: '藏品',
    top: '高叉湿身竞技连体泳衣', silkType: '绑带吊带长筒袜', silkColor: '珍珠白', silkTexture: '极薄透肉蝉翼丝',
    gloves: '连袖露指长手套', glovesColor: '深海蓝', shoes: '绑带凉鞋高跟', heelCm: 8,
    outer: '半透湿身防晒轻纱罩衫', panty: '无（超高叉裆部湿贴）',
    desc: '【连体】湿透后近乎透明的深海蓝高叉竞速泳衣死死勒进肉浪深缝，乳尖凸起清晰可见。【袜履】私下换穿的极薄透肉白过膝丝袜与8cm高跟凉鞋，更衣室偷欢专用。',
    tags: ['社团实技', '高叉泳衣', '白丝'],
    naiTags: 'wet sheer navy blue highleg competition swimsuit, no bra, sheer white thighhighs, blue fingerless long gloves, strappy heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b10', title: '夜场金主专宠·黑色漆皮高叉兔女郎', style: '夜场私密', category: '私密情趣', zone: '藏品',
    top: '高叉漆皮露背兔女郎连体衣', silkType: '渔网与油亮叠穿连裤袜', silkColor: '纯黑', silkTexture: '高光油亮水光丝',
    gloves: '真丝及肘长手套', glovesColor: '纯黑', shoes: '漆皮红底细高跟', heelCm: 12,
    outer: '黑金透纱睡袍（滑落臂弯）', panty: '开裆珍珠链条小内裤',
    desc: '【连体】勒肉爆乳黑色漆皮高叉兔女郎装，配毛绒兔耳、领结与蓬松白兔尾。【袜履】叠穿高光油亮黑丝袜与12cm红底恨天高、黑色长手套。',
    tags: ['夜场私密', '兔女郎', '高跟黑丝'],
    naiTags: 'shiny black highleg bunny suit, bunny ears, rabbit tail, bow tie, glossy black pantyhose, black elbow gloves, red-bottom stiletto heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b11', title: '暗网VIP·半透白纱皇家女仆装', style: '夜场私密', category: '私密情趣', zone: '藏品',
    top: '半透蕾丝围裙超短女仆裙', silkType: '绑带吊带长筒袜', silkColor: '珍珠白', silkTexture: '极薄透肉蝉翼丝',
    gloves: '蕾丝镂空长手套', glovesColor: '珍珠白', shoes: '漆皮红底细高跟', heelCm: 10,
    outer: '无', panty: '白丝蝴蝶结开裆内裤',
    desc: '【连体】胸前大面积心形镂空且轻纱透肉的超短黑白女仆装，白色蕾丝围裙轻系细腰。【袜履】珍珠白吊带过膝长筒袜配白色蕾丝长手套与红底细高跟。',
    tags: ['夜场私密', '女仆装', '白丝吊带袜'],
    naiTags: 'sheer maid outfit, keyhole cleavage, short miniskirt, white lace apron, maid headdress, sheer white garter stockings, white lace long gloves, high heels',
    imgIds: [], activeImgIdx: 0
  },
  {
    id: 'wd_b12', title: 'CAD调校室·极薄雾面黑丝针织毛衣裙', style: '都会系', category: '套装', zone: '日常',
    top: '露肩针织短裙装', silkType: '超薄油亮连裤袜', silkColor: '纯黑', silkTexture: '半透雾面天鹅绒',
    gloves: '标准贴臂长手套', glovesColor: '酒红', shoes: '尖头细高跟', heelCm: 10,
    outer: '酒红轻薄真丝长开衫', panty: '酒红半透蕾丝丁字裤',
    desc: '【连体】极软露肩高弹针织超短包臀毛衣裙，紧绷包裹巨乳肥臀且无胸罩凸点明显。【袜履】半透雾面黑连裤袜配酒红长手套与细高跟，一弯腰裙摆便滑至臀线之上。',
    tags: ['都会系', '毛衣裙', '雾面黑丝'],
    naiTags: 'off-shoulder sheer knit sweater minidress, no bra, sheer matte black pantyhose, burgundy long gloves, pointed high heels',
    imgIds: [], activeImgIdx: 0
  }
];

function normalizeOutfitImgIds(it) {
  const list = Array.isArray(it.imgIds) ? [...it.imgIds] : [];
  if (it.imgId && !list.includes(it.imgId)) list.unshift(it.imgId);
  const uniq = [...new Set(list.filter(Boolean))];
  const idx = Math.max(0, Math.min(uniq.length - 1, Number(it.activeImgIdx) || 0));
  return { imgIds: uniq, imgId: uniq[idx] || '', activeImgIdx: idx };
}

function ensureWardrobeSeeded() {
  const st = loadPhoneState();
  if (!Array.isArray(st.wardrobeItems) || st.wardrobeItems.length === 0) {
    st.wardrobeItems = BUILTIN_WARDROBE_SEED.map(x => ({ ...x, imgIds: [], activeImgIdx: 0 }));
    savePhoneState(st);
  }
  return st.wardrobeItems;
}

export function getItemImages(it) {
  return normalizeOutfitImgIds(it).imgIds;
}

export function getItemActiveImageId(it) {
  const norm = normalizeOutfitImgIds(it);
  return norm.imgIds[norm.activeImgIdx] || '';
}

export function attachImageToOutfit(itemId, imgId, makeActive = true) {
  if (!itemId || !imgId) return;
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const imgs = normalizeOutfitImgIds(it).imgIds;
  if (!imgs.includes(imgId)) imgs.push(imgId);
  it.imgIds = imgs;
  if (makeActive) {
    it.activeImgIdx = imgs.indexOf(imgId);
    it.imgId = imgId;
  } else if (!it.imgId) {
    it.imgId = imgs[0] || '';
  }
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function switchOutfitImage(itemId, delta) {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const norm = normalizeOutfitImgIds(it);
  if (norm.imgIds.length <= 1) return;
  const nextIdx = (norm.activeImgIdx + delta + norm.imgIds.length) % norm.imgIds.length;
  it.imgIds = norm.imgIds;
  it.activeImgIdx = nextIdx;
  it.imgId = norm.imgIds[nextIdx];
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function setOutfitCoverImage(itemId) {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const norm = normalizeOutfitImgIds(it);
  const curId = norm.imgIds[norm.activeImgIdx];
  if (!curId) return;
  it.imgIds = [curId, ...norm.imgIds.filter(x => x !== curId)];
  it.activeImgIdx = 0;
  it.imgId = curId;
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function removeOutfitActiveImage(itemId) {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const norm = normalizeOutfitImgIds(it);
  if (!norm.imgIds.length) return;
  norm.imgIds.splice(norm.activeImgIdx, 1);
  it.imgIds = norm.imgIds;
  it.activeImgIdx = Math.max(0, Math.min(norm.imgIds.length - 1, norm.activeImgIdx));
  it.imgId = norm.imgIds[it.activeImgIdx] || '';
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function chineseOutfitToNaiTags(title = '', desc = '', tags = []) {
  const s = `${title} ${desc} ${(tags || []).join(' ')}`;
  const out = ['no bra'];
  if (/旗袍/.test(s)) out.push('cheongsam, qipao, high slit');
  if (/和服|振袖|巫女/.test(s)) out.push(/巫女/.test(s) ? 'miko attire, red hakama miniskirt' : 'short kimono, off-shoulder');
  if (/女仆/.test(s)) out.push('maid outfit, maid headdress, lace apron');
  if (/兔女郎/.test(s)) out.push('bunny suit, bunny ears, highleg leotard');
  if (/泳衣|比基尼|死库水/.test(s)) out.push(/比基尼/.test(s) ? 'micro bikini' : 'highleg swimsuit');
  if (/衬衫|通勤/.test(s)) out.push('sheer collared shirt, fitted blouse');
  if (/包臀|短裙|A字|连衣裙/.test(s)) out.push(/长裙/.test(s) ? 'long fitted skirt' : 'tight pencil miniskirt');
  if (/深V|露胸|露下胸/.test(s)) out.push(/露下胸/.test(s) ? 'underboob, cleavage cutout' : 'deep v-neck, plunging neckline');
  if (/高叉/.test(s)) out.push('highleg');
  if (/开档|开裆/.test(s)) out.push('crotchless');
  if (/漆皮|油亮皮|胶衣/.test(s)) out.push('shiny latex, glossy patent leather');
  if (/薄纱|透肉|半透明|网纱/.test(s)) out.push('see-through, sheer chiffon, translucent fabric');
  if (/蕾丝/.test(s)) out.push('delicate lace trim');
  if (/露肩|挂脖|露背/.test(s)) {
    if (/挂脖/.test(s)) out.push('halterneck');
    if (/露背/.test(s)) out.push('backless');
    if (/露肩/.test(s)) out.push('off-shoulder');
  }
  if (/珍珠|水钻|链条/.test(s)) out.push(/珍珠/.test(s) ? 'pearl chain, jewelry' : 'rhinestone jewelry');
  if (/蝙蝠|恶魔|魅魔/.test(s)) out.push('demon wings, demon tail');
  if (/风衣|外套|西装/.test(s)) out.push(/西装/.test(s) ? 'tailored blazer' : 'open coat');
  if (/白丝|白色.*袜|珍珠白/.test(s)) out.push('sheer white stockings');
  else if (/肉丝|肉色/.test(s)) out.push('glossy nude pantyhose');
  else if (/渔网/.test(s)) out.push('fishnet pantyhose');
  else if (/吊带袜|吊袜带/.test(s)) out.push('garter belt, garter straps, thighhighs');
  else if (/黑丝|黑色.*袜|丝袜|连裤袜/.test(s)) out.push('glossy sheer black pantyhose');
  if (/手套/.test(s)) out.push(/白/.test(s) ? 'white elbow gloves' : 'black elbow gloves');
  if (/高跟|乐福|短靴|凉鞋/.test(s)) {
    if (/乐福/.test(s)) out.push('platform loafers');
    else if (/短靴/.test(s)) out.push('heeled ankle boots');
    else if (/绑带|缠腿/.test(s)) out.push('strappy high heels, ankle strap, stiletto heels');
    else out.push('stiletto high heels');
  }
  if (/眼镜/.test(s)) out.push('glasses');
  return sanitizeNai45Tags([...new Set(out)].join(', '));
}

export function inferItemSlot(it) {
  if (it?.wearSlot && WARDROBE_SLOTS.some(s => s.key === it.wearSlot)) return it.wearSlot;
  const s = `${it?.category || ''} ${it?.title || ''} ${(it?.tags || []).join(' ')}`;
  if (/单品·/.test(s)) {
    const m = s.match(/单品·([^\s]+)/);
    if (m && PART_SLOT_ALIASES.has(m[1])) return PART_SLOT_ALIASES.get(m[1]);
  }
  if (/外套|风衣|大衣|开衫/.test(it?.category || '')) return 'outer';
  if (/上装|上衣|衬衫|毛衣/.test(it?.category || '')) return 'top';
  if (/下装|短裙|裤/.test(it?.category || '')) return 'bottom';
  if (/连衣裙|连身|旗袍|睡裙/.test(it?.category || '')) return 'dress';
  if (/内衣|文胸|内裤|丁字裤|情趣内衣/.test(it?.category || '')) return 'inner';
  if (/袜|丝袜|吊袜带/.test(it?.category || '')) return 'socks';
  if (/鞋|高跟|靴/.test(it?.category || '')) return 'shoes';
  if (/配饰|手套|项圈|颈饰|头饰/.test(it?.category || '')) return 'accessory';
  return 'outfit';
}

export function matchesWardrobeTriState(it, triMap = {}) {
  const txt = `${it.title || ''} ${it.desc || ''} ${it.style || ''} ${it.zone || ''} ${it.category || ''} ${(it.tags || []).join(' ')}`;
  const hasImg = getItemImages(it).length > 0;
  const checks = {
    nsfw: it.zone === '藏品' || it.rating === 'R18' || it.style === '夜场私密' || /情趣|开档|开裆|高叉|露下胸|兔女郎|丁字裤|NSFW/.test(txt),
    sfw: it.zone === '日常' && it.rating !== 'R18' && it.style !== '夜场私密',
    silk: /丝袜|黑丝|白丝|肉丝|渔网|吊袜带|吊带袜|连裤袜/.test(txt),
    heels: /高跟|细跟|绑带|短靴|乐福/.test(txt),
    hasImg,
    singlePart: inferItemSlot(it) !== 'outfit'
  };
  for (const [k, state] of Object.entries(triMap || {})) {
    if (!state || state === 'off') continue;
    const hit = !!checks[k];
    if (state === 'include' && !hit) return false;
    if (state === 'exclude' && hit) return false;
  }
  return true;
}

export function composeOutfitNaiPrompt(charObj, item, damageStage = 0) {
  const baseChar = (charObj && charObj.naiPrompt)
    || (charObj ? buildCharacterNaiFromWorldbook(charObj) : '1girl, solo, very aesthetic, masterpiece, no text, huge breasts, wide hips, curvy volumetric figure');
  const crossoverTag = charObj ? findCrossoverCharTag(charObj.name) : '';
  // Strip ONLY old outfit tokens, preserve character tag + series tag + hair/eyes/skin/body weights!
  const charCore = baseChar.split(',').map(x => x.trim()).filter(tok => {
    if (!tok) return false;
    return !/\b(shirt|blouse|skirt|dress|pantyhose|stockings|thighhighs|heels|boots|loafers|gloves|kimono|cheongsam|qipao|swimsuit|bunny|maid|sweater|trench coat|cardigan|garter|school uniform|pleated miniskirt|chinese clothes|japanese clothes)\b/i.test(tok);
  });
  if (crossoverTag && !charCore.some(t => t.includes(crossoverTag.split(',')[0].trim()))) {
    charCore.splice(Math.min(5, charCore.length), 0, crossoverTag);
  }
  const outfitTags = item?.naiTags || chineseOutfitToNaiTags(item?.title, item?.desc, item?.tags);
  const dmgTag = SILK_DAMAGE_NAI[Math.max(0, Math.min(4, Number(damageStage) || 0))] || '';
  const merged = sanitizeNai45Tags([...new Set([...charCore, ...outfitTags.split(',').map(x => x.trim()), dmgTag, 'seductive posture', 'indoor lighting'].filter(Boolean))].join(', '));
  return applyRaceWeightsToPrompt(merged, `${charObj?.raceLabel || ''} ${charObj?.faceHair || ''}`, charObj?.name || '');
}

export function renderWardrobeApp(ui) {
  const items = ensureWardrobeSeeded();
  const sd = readMvuVars().stat_data;
  const allChars = collectUnifiedCharacters();
  const charBucket = ui.wardrobeCharBucket || 'all';
  const charQuery = String(ui.wardrobeCharSearch || '').trim();
  const filteredChars = filterCharactersByBucket(allChars, charBucket, charQuery);

  const mvuNames = Object.keys(sd.魔导士 || {});
  const targetName = (ui.wardrobeTarget && allChars.some(c => c.name === ui.wardrobeTarget))
    ? ui.wardrobeTarget
    : (filteredChars[0]?.name || mvuNames[0] || allChars[0]?.name || '');
  const targetChar = allChars.find(c => c.name === targetName) || null;
  const mvuApp = (sd.魔导士 && targetName && sd.魔导士[targetName]?.外观) || null;
  const curDamage = Number(mvuApp?.丝袜破损阶段 ?? 0);
  const mvuWardrobeArr = Array.isArray(mvuApp?.衣柜) ? mvuApp.衣柜 : [];

  const tab = ui.wardrobeTab || 'dress'; // 'dress' | 'mix' | 'manage' | 'edit'
  const filterStyle = ui.wardrobeStyle || '全部';
  const search = String(ui.wardrobeSearch || '').trim().toLowerCase();
  const triMap = ui.wardrobeTri || {};
  const filteredItems = items.filter(it => {
    if (filterStyle !== '全部' && it.style !== filterStyle && it.zone !== filterStyle && it.category !== filterStyle) return false;
    if (search && !`${it.title} ${it.desc} ${(it.tags || []).join(' ')} ${it.category || ''}`.toLowerCase().includes(search)) return false;
    if (!matchesWardrobeTriState(it, triMap)) return false;
    return true;
  });
  const limit = search ? filteredItems.length : (Number(ui.wardrobeLimit) || 40);
  const shownItems = filteredItems.slice(0, limit);
  const editingItem = ui.wardrobeEditId ? (items.find(x => x.id === ui.wardrobeEditId) || null) : null;
  const stNow = loadPhoneState();
  const mixSlots = stNow.wardrobeMixSlots || {};
  const mixPreview = composeMixMatchSummary(mixSlots, items, targetChar, ui.wardrobePreviewWithDamage ? curDamage : 0);

  const triChips = [
    ['nsfw', 'NSFW私密'],
    ['sfw', 'SFW日常'],
    ['silk', '丝袜'],
    ['heels', '高跟'],
    ['hasImg', '有图'],
    ['singlePart', '拆分单品']
  ];

  const charBuckets = [
    ['all', `全部(${allChars.length})`],
    ['mvu', `MVU(${filterCharactersByBucket(allChars, 'mvu').length})`],
    ['crossover', `同人原著(${filterCharactersByBucket(allChars, 'crossover').length})`],
    ['hs', `高中(${filterCharactersByBucket(allChars, 'hs').length})`],
    ['uni', `大学(${filterCharactersByBucket(allChars, 'uni').length})`],
    ['adult', `成年/师(${filterCharactersByBucket(allChars, 'adult').length})`],
    ['api', `API(${filterCharactersByBucket(allChars, 'api').length})`]
  ];

  const renderOutfitImageBox = (it) => {
    const imgs = getItemImages(it);
    const activeIdx = Math.max(0, Math.min(imgs.length - 1, Number(it.activeImgIdx) || 0));
    const curId = imgs[activeIdx] || '';
    const url = curId ? getCachedImageUrl(curId) : '';
    return `
      <div class="dp-kv" style="margin:6px 0 8px;padding:7px;background:#0a0c13">
        ${url ? `
          <div style="display:flex;align-items:center;gap:10px">
            <img src="${url}" alt="${esc(it.title)}" style="width:74px;height:98px;object-fit:cover;border-radius:10px;border:1px solid rgba(244,114,182,0.4);flex:0 0 auto;cursor:pointer" data-act="open-lightbox" data-gallery="wardrobe" data-outfit-id="${esc(it.id)}" data-img-id="${esc(curId)}">
            <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:5px">
              <div class="dp-sub" style="color:#fbcfe8;font-weight:700">服装配图 ${activeIdx + 1} / ${imgs.length}</div>
              <div class="dp-row" style="gap:4px">
                ${imgs.length > 1 ? `<button class="dp-btn sm" data-act="wd-img-prev" data-id="${esc(it.id)}">◀ 上一张</button><button class="dp-btn sm" data-act="wd-img-next" data-id="${esc(it.id)}">下一张 ▶</button>` : ''}
                ${imgs.length > 1 && activeIdx > 0 ? `<button class="dp-btn gold sm" data-act="wd-img-cover" data-id="${esc(it.id)}">设为封面</button>` : ''}
              </div>
              <div class="dp-row" style="gap:4px">
                <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="wardrobe-item" data-id="${esc(it.id)}">${ico('vault')}从相册添图</button>
                <button class="dp-btn danger sm" data-act="wd-img-del" data-id="${esc(it.id)}">${ico('trash')}移除此图</button>
              </div>
            </div>
          </div>
        ` : `
          <div class="dp-row" style="justify-content:space-between">
            <span class="dp-sub">此服装暂无预览图（可点「NAI 生图预览」或从私密相册绑定）</span>
            <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="wardrobe-item" data-id="${esc(it.id)}">${ico('vault')}从相册选图</button>
          </div>
        `}
      </div>
    `;
  };

  return `
    <div class="dp-tabs dp-tabs-wrap">
      <button class="dp-tab ${tab === 'dress' ? 'active' : ''}" data-act="wd-tab" data-tab="dress">角色更衣室</button>
      <button class="dp-tab ${tab === 'mix' ? 'active' : ''}" data-act="wd-tab" data-tab="mix">8槽混搭台</button>
      <button class="dp-tab ${tab === 'manage' ? 'active' : ''}" data-act="wd-tab" data-tab="manage">衣柜库 (${items.length})</button>
      <button class="dp-tab ${tab === 'edit' ? 'active' : ''}" data-act="wd-tab" data-tab="edit">${editingItem ? '编辑服装' : '添置/API定制'}</button>
    </div>

    ${(tab === 'dress' || tab === 'mix') ? `
      <div class="dp-card accent">
        <div class="dp-card-title" style="margin-bottom:4px">① 分类筛选 & 选取要更衣的角色（全库共 ${allChars.length} 位）</div>
        <div class="dp-chip-group" style="margin-bottom:6px">
          ${charBuckets.map(([id, lb]) => `<button class="dp-chip ${charBucket === id ? 'active' : ''}" data-act="wd-char-bucket" data-val="${id}">${lb}</button>`).join('')}
        </div>
        <div class="dp-grid-2" style="margin-bottom:8px">
          <input class="dp-input" id="dp-wd-char-q" value="${esc(ui.wardrobeCharSearch || '')}" placeholder="搜角色名/身份/原著...">
          <select class="dp-select" id="dp-wd-char-sel">
            ${filteredChars.length === 0
              ? `<option value="">当前分类无匹配角色</option>`
              : filteredChars.map(c => `<option value="${esc(c.name)}" ${c.name === targetName ? 'selected' : ''}>${esc(c.name)}${c.isMvuLive ? ' [MVU]' : ''}${c.isCrossover ? ' [同人]' : ''} · ${esc((c.rank || c.role || '').slice(0, 14))}</option>`).join('')}
          </select>
        </div>

        ${targetChar ? `
          <div class="dp-row" style="gap:10px;align-items:center">
            <div ${targetChar.avatarId && getCachedImageUrl(targetChar.avatarId) ? `style="cursor:pointer;flex:0 0 auto" data-act="open-lightbox" data-gallery="archive" data-char="${esc(targetChar.name)}" data-img-id="${esc(targetChar.avatarId)}"` : 'style="flex:0 0 auto"'}>
              ${avatarHtml(targetChar.name, targetChar.avatarId, 'lg')}
            </div>
            <div style="min-width:0;flex:1">
              <div class="dp-card-title">${esc(targetChar.name)} ${targetChar.isCrossover ? `<span class="dp-badge gold">同人原著词</span>` : ''} ${mvuApp ? `<span class="dp-badge emerald">MVU外观联动</span>` : `<span class="dp-badge">档案同步</span>`}</div>
              <div class="dp-sub">${esc(targetChar.body || '')} ${targetChar.role ? `· ${esc(targetChar.role.slice(0, 48))}` : ''}</div>
            </div>
          </div>

          <div class="dp-kv" style="margin-top:8px">
            ${mvuApp ? `
              <div><b>当前上衣/套装：</b>${esc(mvuApp.上衣款式 || '未记录')}</div>
              <div><b>当前丝袜：</b>${esc(mvuApp.丝袜颜色 || '')}${esc(mvuApp.丝袜款型 || '')}${mvuApp.丝袜材质质感 ? `（${esc(mvuApp.丝袜材质质感)}）` : ''} · <b style="color:#fda4af">${esc(SILK_DAMAGE_LABELS[curDamage] || curDamage)}</b></div>
              <div><b>手套/高跟/内裤：</b>${esc(mvuApp.手套颜色 || '')}${esc(mvuApp.手套款型 || '长手套')} · ${esc(mvuApp.高跟款式 || '细高跟')}(${mvuApp.高跟跟高cm ?? 10}cm) · ${esc(mvuApp.内裤款式 || '蕾丝内裤')}</div>
              <div><b>状态残留：</b>体液污染[${esc(mvuApp.体液污染 || '无')}] · 妆容[${esc(mvuApp.妆容崩坏 || '完好')}]</div>
            ` : `
              <div><b>当前记录穿搭：</b>${esc(targetChar.outfit || '暂未录入详细穿搭')}</div>
            `}
            <div style="margin-top:4px;font-family:monospace;font-size:10px;color:#bae6fd"><b>内置角色锚点词：</b>${esc(targetChar.naiPrompt || '')}</div>
          </div>

          ${mvuApp ? `
            <div style="margin-top:8px">
              <div class="dp-sub" style="margin-bottom:4px">实时调整丝袜破损阶段（写入 MVU 外观）：</div>
              <div class="dp-chip-group">
                ${SILK_DAMAGE_LABELS.map((lb, idx) => `
                  <button class="dp-chip ${curDamage === idx ? 'active' : ''}" data-act="wd-silk-dmg" data-name="${esc(targetName)}" data-lvl="${idx}">${lb}</button>
                `).join('')}
              </div>
              <label style="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11.5px;color:#fda4af">
                <input type="checkbox" id="dp-wd-preview-dmg" ${ui.wardrobePreviewWithDamage ? 'checked' : ''}> 试穿预览生图时也套用当前丝袜破损状态（默认按完好新衣生图）
              </label>
            </div>
          ` : ''}

          <div class="dp-grid-2" style="margin-top:8px">
            <button class="dp-btn primary sm full" data-act="wd-random-ejs" data-name="${esc(targetName)}">${ico('spark')}EJS 随机换装更衣</button>
            <button class="dp-btn emerald sm full" data-act="wd-clean-mvu" data-name="${esc(targetName)}">${ico('check')}沐浴补妆 & 换新袜</button>
          </div>
          <div class="dp-row" style="margin-top:6px;gap:6px">
            <button class="dp-btn gold sm" data-act="wd-sync-to-st" data-name="${esc(targetName)}">${ico('send')}同步穿搭到酒馆输入框</button>
            <button class="dp-btn primary sm" data-act="wd-char-multiview" data-name="${esc(targetName)}">${ico('image')}多视角套图(正/背/特写)</button>
          </div>

          ${mvuWardrobeArr.length ? `
            <div class="dp-kv" style="margin-top:8px;max-height:140px;overflow-y:auto">
              <b style="color:#fde68a">MVU 角色双区衣柜（${mvuWardrobeArr.length}/8 套）：</b>
              ${mvuWardrobeArr.map(line => `<div style="margin-top:3px;font-size:11px">• ${esc(line)}</div>`).join('')}
            </div>` : ''}
        ` : `<div class="dp-empty">暂无可选角色，请先从档案库或世界书加载角色</div>`}
      </div>
    ` : ''}

    ${tab === 'dress' ? `
      <div class="dp-card">
        <div class="dp-card-head" style="margin-bottom:6px">
          <div class="dp-card-title">② 挑选衣柜套装为【${esc(targetName || '角色')}】更衣</div>
          <span class="dp-sub">共 ${filteredItems.length}/${items.length} 套</span>
        </div>
        <div class="dp-chip-group" style="margin-bottom:6px">
          ${['全部', '都会系', '和风系', '古风系', '夜场私密', '藏品'].map(stName => `
            <button class="dp-chip ${filterStyle === stName ? 'active' : ''}" data-act="wd-style" data-val="${stName}">${stName}</button>
          `).join('')}
        </div>
        <div class="dp-chip-group" style="margin-bottom:7px">
          <span class="dp-sub" style="align-self:center;margin-right:2px">三态筛选(点✓含/✕排):</span>
          ${triChips.map(([k, lb]) => {
            const tv = triMap[k] || 'off';
            const cls = tv === 'include' ? 'tri-inc' : (tv === 'exclude' ? 'tri-exc' : '');
            const prefix = tv === 'include' ? '✓ ' : (tv === 'exclude' ? '✕ ' : '');
            return `<button class="dp-chip ${cls}" data-act="wd-tri-filter" data-key="${k}">${prefix}${lb}</button>`;
          }).join('')}
        </div>
        <input class="dp-input" id="dp-wd-search" value="${esc(ui.wardrobeSearch || '')}" placeholder="搜索服装名/标签/分类（如：旗袍、漆皮、白丝、女仆）...">
      </div>

      ${shownItems.map(it => {
        const canSplit = parseBracketParts(it.desc || '').length >= 2;
        return `
        <div class="dp-card">
          <div class="dp-row" style="gap:5px;margin-bottom:4px">
            <span class="dp-badge rose">${esc(it.style || '都会系')}</span>
            <span class="dp-badge gold">${esc(it.zone || '日常')}</span>
            ${it.category ? `<span class="dp-badge cyan">${esc(it.category)}</span>` : ''}
            ${inferItemSlot(it) !== 'outfit' ? `<span class="dp-badge emerald">${esc(WARDROBE_SLOTS.find(s => s.key === inferItemSlot(it))?.label || '单品')}</span>` : ''}
          </div>
          <div class="dp-card-title">${esc(it.title)}</div>
          <div class="dp-sub" style="margin-top:2px">${esc(it.silkColor || '')}${esc(it.silkType || '')} · ${esc(it.glovesColor || '')}${esc(it.gloves || '')} · ${it.heelCm || 10}cm高跟</div>
          ${renderOutfitImageBox(it)}
          <div class="dp-body-txt" style="margin:6px 0 8px;font-size:12px">${esc(it.desc || '')}</div>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn emerald sm" data-act="wd-equip" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${ico('wardrobe')}给${esc(targetName ? targetName.slice(-2) : '她')}穿上</button>
            <button class="dp-btn primary sm" data-act="wd-preview-nai" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${ico('image')}生图预览</button>
            <button class="dp-btn gold sm" data-act="wd-multiview-item" data-id="${esc(it.id)}" data-name="${esc(targetName)}">多视角3图</button>
            ${canSplit ? `<button class="dp-btn sm" data-act="wd-split-parts" data-id="${esc(it.id)}">拆为单品</button>` : ''}
            <button class="dp-btn sm" data-act="wd-copy-nai" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${ico('copy')}复制词</button>
          </div>
        </div>
      `;
      }).join('')}
      ${filteredItems.length > shownItems.length ? `<button class="dp-btn sm full" style="margin-top:6px" data-act="wd-show-more">展开更多服装（当前显示 ${shownItems.length}/${filteredItems.length} 套）</button>` : ''}
    ` : ''}

    ${tab === 'mix' ? `
      <div class="dp-card">
        <div class="dp-card-head" style="margin-bottom:6px">
          <div>
            <div class="dp-card-title">8 槽位叠穿混搭台（部件组合协议）</div>
            <div class="dp-sub">可从任意套装拆分出单品或导入单件，跨套装自由拼装专属穿搭并同步 MVU / 生图。</div>
          </div>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn gold sm" data-act="wd-mix-random">${ico('spark')}随机混搭</button>
            <button class="dp-btn sm" data-act="wd-mix-clear">清空槽位</button>
          </div>
        </div>

        <div class="dp-grid-2">
          ${WARDROBE_SLOTS.map(slot => {
            const curId = mixSlots[slot.key] || '';
            const slotItems = items.filter(it => {
              const s = inferItemSlot(it);
              if (s === slot.key) return true;
              const parts = parseBracketParts(it.desc || '');
              return parts.some(p => p.slot === slot.key);
            });
            const candidates = slotItems.length ? slotItems : items.slice(0, 30);
            return `
              <div class="dp-field">
                <span class="dp-label">${esc(slot.label)}（${candidates.length}可选）</span>
                <select class="dp-select dp-wd-mix-sel" data-slot="${esc(slot.key)}">
                  <option value="">（留空不穿）</option>
                  ${candidates.map(c => `<option value="${esc(c.id)}" ${c.id === curId ? 'selected' : ''}>${esc(c.title.slice(0, 22))}</option>`).join('')}
                </select>
              </div>
            `;
          }).join('')}
        </div>

        <div class="dp-kv" style="margin-top:6px">
          <div><b>当前混搭合成（${mixPreview.pickedCount} 个部位）：</b>${esc(mixPreview.zhSummary || '尚未选择任何部位单品')}</div>
          <div style="margin-top:4px;font-family:monospace;font-size:10.5px;color:#bae6fd"><b>合成 NAI 4.5 提示词：</b>${esc(mixPreview.naiPrompt)}</div>
        </div>

        <div class="dp-row" style="margin-top:8px;gap:6px">
          <button class="dp-btn emerald sm" data-act="wd-mix-equip" data-name="${esc(targetName)}">${ico('wardrobe')}混搭穿到${esc(targetName ? targetName.slice(-2) : '她')}身上</button>
          <button class="dp-btn primary sm" data-act="wd-mix-preview" data-name="${esc(targetName)}">${ico('image')}混搭生图</button>
          <button class="dp-btn gold sm" data-act="wd-mix-save">保存为新套装</button>
        </div>
      </div>
    ` : ''}

    ${tab === 'manage' ? `
      <div class="dp-card accent">
        <div class="dp-card-title">衣柜库总管 · 兼容甄心甄意 & <code>tw-wardrobe</code> (NSFW-114.json)</div>
        <div class="dp-sub" style="margin:4px 0 7px">支持导入 <code>wardrobe-items-*.json</code> 与 <code>NSFW-114.json</code>（自动识别分组/材质并转换 NAI4.5 标签，超大包自动压缩存 IndexedDB）。</div>
        <label style="display:flex;align-items:center;gap:6px;margin-bottom:8px;font-size:11.5px;color:#fde68a">
          <input type="checkbox" id="dp-wd-imp-skip-img" ${ui.wdImportSkipImg ? 'checked' : ''}> 导入超大 JSON（如 249MB NSFW-114）时仅导入文字描述与词条（零内存秒导，跳过提取原图）
        </label>
        <div class="dp-row" style="gap:6px">
          <label class="dp-btn primary sm" style="cursor:pointer">${ico('upload')}导入外部衣柜 JSON<input type="file" id="dp-wd-import-json" accept=".json,application/json" style="display:none"></label>
          <button class="dp-btn gold sm" data-act="wd-add-ejs-outfit">${ico('plus')}EJS 随机新增1套</button>
          <button class="dp-btn sm" data-act="wd-export-json">${ico('download')}导出衣柜 JSON</button>
        </div>
        <div class="dp-row" style="gap:6px;margin-top:6px">
          <button class="dp-btn emerald sm" data-act="wd-batch-nai">批量补全缺词 (${items.filter(x => !x.naiTags).length})</button>
          <button class="dp-btn primary sm" data-act="wd-batch-img" data-name="${esc(targetName)}">批量补全缺图 (最多8套 · 缺${items.filter(x => !getItemImages(x).length).length})</button>
        </div>
      </div>

      ${items.slice(0, Number(ui.wardrobeLimit) || 40).map(it => {
        const canSplit = parseBracketParts(it.desc || '').length >= 2;
        return `
        <div class="dp-card">
          <div class="dp-card-head">
            <div style="min-width:0;flex:1">
              <div class="dp-card-title">${esc(it.title)}</div>
              <div class="dp-sub">${esc(it.style || '都会系')} · ${esc(it.zone || '日常')} · ${(it.tags || []).map(t => '#' + esc(t)).join(' ')}</div>
            </div>
            <div class="dp-row" style="gap:5px;flex:0 0 auto">
              ${canSplit ? `<button class="dp-btn sm" data-act="wd-split-parts" data-id="${esc(it.id)}">拆分</button>` : ''}
              <button class="dp-btn sm" data-act="wd-edit-item" data-id="${esc(it.id)}">编辑</button>
              <button class="dp-btn danger sm" data-act="wd-del-item" data-id="${esc(it.id)}">${ico('trash')}</button>
            </div>
          </div>
          ${renderOutfitImageBox(it)}
          <div class="dp-sub" style="margin-top:5px">${esc((it.desc || '').slice(0, 140))}</div>
          <div class="dp-sub" style="margin-top:4px;font-family:monospace;color:#bae6fd;font-size:10.5px">${esc(it.naiTags || '')}</div>
        </div>
      `;
      }).join('')}
      ${items.length > (Number(ui.wardrobeLimit) || 40) ? `<button class="dp-btn sm full" style="margin-top:6px" data-act="wd-show-more">展开更多衣柜条目（当前 ${Math.min(items.length, Number(ui.wardrobeLimit) || 40)}/${items.length} 套）</button>` : ''}
    ` : ''}

    ${tab === 'edit' ? `
      <div class="dp-card gold">
        <div class="dp-card-title" style="color:#fde68a;margin-bottom:4px">API 一键设计高定/情趣新套装</div>
        <div class="dp-sub" style="margin-bottom:7px">想要特殊款式时用 API 定制（日常穿衣直接用内置 NAI V4.5 即时生图即可，无需额外等 API）。</div>
        <div class="dp-wc-input-row">
          <input class="dp-input" id="dp-wd-api-req" placeholder="如：半透酒红蕾丝开衩旗袍配油亮过膝白丝">
          <button class="dp-btn primary sm" data-act="wd-api-gen">${ico('spark')}API 定制</button>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">${editingItem ? `编辑服装：${esc(editingItem.title)}` : '手动添加新服装到衣柜'}</div>
        <input type="hidden" id="dp-wd-f-id" value="${esc(editingItem?.id || '')}">
        <div class="dp-field"><span class="dp-label">服装名称</span><input class="dp-input" id="dp-wd-f-title" value="${esc(editingItem?.title || '')}" placeholder="如：绯红高开衩丝绒旗袍"></div>
        <div class="dp-grid-2">
          <div class="dp-field">
            <span class="dp-label">着装风格</span>
            <select class="dp-select" id="dp-wd-f-style">
              ${['都会系', '和风系', '古风系', '夜场私密'].map(s => `<option value="${s}" ${(editingItem?.style || '都会系') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="dp-field">
            <span class="dp-label">双区归属</span>
            <select class="dp-select" id="dp-wd-f-zone">
              ${['日常', '藏品'].map(z => `<option value="${z}" ${(editingItem?.zone || '日常') === z ? 'selected' : ''}>${z}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">丝袜款型</span><input class="dp-input" id="dp-wd-f-silk" value="${esc(editingItem?.silkType || '超薄油亮连裤袜')}"></div>
          <div class="dp-field"><span class="dp-label">丝袜颜色</span><input class="dp-input" id="dp-wd-f-silkcol" value="${esc(editingItem?.silkColor || '纯黑')}"></div>
        </div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">长手套款式</span><input class="dp-input" id="dp-wd-f-gloves" value="${esc(editingItem?.gloves || '真丝及肘长手套')}"></div>
          <div class="dp-field"><span class="dp-label">高跟鞋与跟高cm</span><input class="dp-input" id="dp-wd-f-shoes" value="${esc(editingItem?.shoes || '尖头细高跟')}"></div>
        </div>
        <div class="dp-field"><span class="dp-label">外搭与内裤（或留空默认）</span><input class="dp-input" id="dp-wd-f-panty" value="${esc(editingItem?.panty || '半透蕾丝T字内裤')}"></div>
        <div class="dp-field"><span class="dp-label">中文细节描述</span><textarea class="dp-textarea" id="dp-wd-f-desc" style="min-height:80px">${esc(editingItem?.desc || '')}</textarea></div>
        <div class="dp-field"><span class="dp-label">NovelAI V4.5 (N5) 英文服装标签（留空则自动由中文描述转换）</span><textarea class="dp-textarea" id="dp-wd-f-nai" style="min-height:66px;font-family:monospace;font-size:11px">${esc(editingItem?.naiTags || '')}</textarea></div>
        ${renderPromptLabHtml({ targetId: 'dp-wd-f-nai', poseSys: ui.labPoseSys, outfitCat: ui.labOutfitCat })}
        <div class="dp-row" style="margin-top:8px">
          <button class="dp-btn emerald full" data-act="wd-save-item">保存服装到衣柜</button>
          ${editingItem ? `<button class="dp-btn sm" data-act="wd-cancel-edit">取消编辑</button>` : ''}
        </div>
      </div>
    ` : ''}
  `;
}

export async function equipOutfitToCharacter(targetName, itemId) {
  if (!targetName) throw new Error('请先选择角色');
  const items = ensureWardrobeSeeded();
  const it = items.find(x => x.id === itemId);
  if (!it) throw new Error('找不到该服装条目');

  const ch = collectUnifiedCharacters().find(c => c.name === targetName);
  const nextPrompt = composeOutfitNaiPrompt(ch, it, 0);
  const lineStr = `[${it.zone || '日常'}] ${it.title}｜上装:${it.top || it.title}｜外搭:${it.outer || '无'}｜丝袜:${it.silkColor || ''}${it.silkType || ''}(${it.silkTexture || '透肉'})｜手套:${it.glovesColor || ''}${it.gloves || '长手套'}｜鞋:${it.shoes || '细高跟'}(${it.heelCm || 10}cm)｜内裤:${it.panty || '蕾丝内裤'}`;

  let wroteMvu = false;
  const sdNow = readMvuVars().stat_data;
  if (sdNow.魔导士 && sdNow.魔导士[targetName]) {
    await writeMvuVars((d) => {
      const m = d.魔导士[targetName];
      if (!m) return;
      if (!m.外观 || typeof m.外观 !== 'object') m.外观 = {};
      m.外观.上衣款式 = it.top || it.title;
      m.外观.丝袜款型 = it.silkType || '超薄油亮连裤袜';
      m.外观.丝袜颜色 = it.silkColor || '纯黑';
      m.外观.丝袜材质质感 = it.silkTexture || '极薄透肉蝉翼丝';
      m.外观.手套款型 = it.gloves || '标准贴臂长手套';
      m.外观.手套颜色 = it.glovesColor || '纯黑';
      m.外观.高跟款式 = it.shoes || '尖头细高跟';
      m.外观.高跟跟高cm = Number(it.heelCm) || 10;
      m.外观.内裤款式 = it.panty || '半透蕾丝内裤';
      m.外观.丝袜破损阶段 = 0;
      m.外观.末次换装日 = sdNow.学园?.当前日期 || new Date().toISOString().slice(0, 10);
      if (it.outer && it.outer !== '无') m.外观.外搭轻薄真丝开衫材质 = it.outer;
      const curList = Array.isArray(m.外观.衣柜) ? [...m.外观.衣柜] : [];
      const isCol = it.zone === '藏品';
      const daily = curList.filter(x => !String(x).startsWith('[藏品]'));
      const col = curList.filter(x => String(x).startsWith('[藏品]'));
      if (isCol) {
        if (!col.some(x => x.includes(it.title))) col.push(lineStr);
        while (col.length > 5) col.shift();
      } else {
        if (!daily.some(x => x.includes(it.title))) daily.push(lineStr);
        while (daily.length > 3) daily.shift();
      }
      m.外观.衣柜 = [...col, ...daily];
      if ('当前衣着状态' in m) m.当前衣着状态 = `${it.title}（${it.silkColor || ''}${it.silkType || ''}·完好）`;
    });
    wroteMvu = true;
  }

  upsertCharacterArchive({
    name: targetName,
    outfit: `${it.title}｜${it.silkColor || ''}${it.silkType || ''}｜${it.gloves || ''}｜${it.shoes || ''}`,
    naiPrompt: nextPrompt
  });

  pushPendingMainEvent(`衣柜更衣·${targetName}`, `主角亲自为【${targetName}】挑选并换上了【${it.title}】（${it.style}，${it.silkColor || ''}${it.silkType || ''}，配${it.gloves || '长手套'}与${it.heelCm || 10}cm高跟）。`);
  return { wroteMvu, item: it, naiPrompt: nextPrompt };
}

export async function setCharacterSilkDamageMvu(targetName, lvl) {
  const n = Math.max(0, Math.min(4, Number(lvl) || 0));
  const sd = readMvuVars(true).stat_data;
  if (!sd.魔导士 || !sd.魔导士[targetName]) throw new Error(`【${targetName}】尚未写入 MVU 状态栏`);
  await writeMvuVars((d) => {
    const m = d.魔导士[targetName];
    if (!m.外观) m.外观 = {};
    m.外观.丝袜破损阶段 = n;
  });
  pushPendingMainEvent(`丝袜破损变化·${targetName}`, `【${targetName}】身上的丝袜状态变更为【${SILK_DAMAGE_LABELS[n]}】。`);
}

export async function cleanCharacterAppearanceMvu(targetName) {
  const sd = readMvuVars(true).stat_data;
  if (!sd.魔导士 || !sd.魔导士[targetName]) throw new Error(`【${targetName}】尚未写入 MVU 状态栏`);
  await writeMvuVars((d) => {
    const m = d.魔导士[targetName];
    if (!m.外观) m.外观 = {};
    m.外观.丝袜破损阶段 = 0;
    m.外观.体液污染 = '无';
    m.外观.妆容崩坏 = '完好';
    if ('体内残留' in m) m.体内残留 = '沐浴后洁净清香';
  });
}

export async function rollEjsOutfitAndEquip(targetName) {
  const { pools } = await refreshParsedWorldbook();
  const sk = rollFullSkeleton(pools, { trackId: 'campus' });
  const top = String(sk.top || '白衬衫包臀套装').trim();
  const silkType = String(sk.silkType || '油光连裤丝袜').trim();
  const silkCol = String(sk.silkCol || sk.stockingColor || '纯黑').trim();
  const silkDen = String(sk.silkDen || '极薄透肉').trim();
  const gloves = String(sk.gloves || '标准贴臂长手套').trim();
  const shoes = String(sk.shoes || '尖头细高跟').trim();
  const heelCm = parseInt(String(sk.heel || '10'), 10) || 10;
  const panty = String(sk.bra || '半透蕾丝内裤').trim();
  const detailText = String(sk.topDetail || '').replace(/｜NAI参考:[^）)]+/g, '').trim();
  const id = 'wd_ejs_' + Date.now().toString(36);
  const newItem = {
    id,
    title: `${top}（EJS抽选）`,
    style: /旗袍|新中式|交领/.test(top) ? '古风系' : (/振袖|巫女|和风|羽织|浴衣|袴/.test(top) ? '和风系' : '都会系'),
    category: '套装',
    zone: /情趣|兔女郎|乳贴|开裆|夜场|睡袍/.test(top) ? '藏品' : '日常',
    top,
    silkType,
    silkColor: silkCol,
    silkTexture: silkDen,
    gloves,
    glovesColor: silkCol,
    shoes,
    heelCm,
    outer: '无',
    panty,
    desc: detailText
      ? `${detailText}｜配套：${silkCol}${silkDen}${silkType}、${gloves}、${shoes}(${heelCm}cm)、${panty}。`
      : `${sk.outfit || `上衣:${top} · 丝袜:${silkCol}${silkDen}${silkType} · 长手套:${gloves} · 鞋:${shoes}(${heelCm}cm)`}。严格遵循禁胸罩高导魔极薄半透剪裁，配长手套与高跟。`,
    tags: ['EJS随机', `${silkCol}${silkType}`],
    naiTags: chineseOutfitToNaiTags(top, `${detailText} ${sk.outfit || ''}`, [`${silkCol}${silkType}`, gloves, shoes]),
    imgIds: [],
    activeImgIdx: 0
  };
  const st = loadPhoneState();
  // Clean up any legacy broken "undefined（EJS抽选）" items from earlier builds
  const cleaned = ensureWardrobeSeeded().filter(x => x && !/^undefined（EJS抽选）/.test(String(x.title || '')));
  st.wardrobeItems = [newItem, ...cleaned];
  savePhoneState(st);
  if (targetName) await equipOutfitToCharacter(targetName, id);
  return newItem;
}

export async function previewOutfitNai(targetName, itemId, includeDamage = false) {
  const items = ensureWardrobeSeeded();
  const it = items.find(x => x.id === itemId);
  if (!it) throw new Error('找不到服装');
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  const dmg = includeDamage ? Number(readMvuVars().stat_data?.魔导士?.[targetName]?.外观?.丝袜破损阶段 ?? 0) : 0;
  const prompt = composeOutfitNaiPrompt(ch, it, dmg);
  // generateViaChatu8 already saves into IndexedDB gallery and returns rec ({ id, dataUrl, ... })!
  const rec = await generateViaChatu8(prompt, { target: targetName || it.title, tag: `衣柜换装·${it.title}` });
  if (rec && rec.id) {
    attachImageToOutfit(it.id, rec.id, true);
    if (targetName) saveCharacterMedia(targetName, rec.id, false);
  }
  return { rec, prompt };
}

export async function apiGenerateWardrobeOutfit(requestText) {
  const cfg = loadConfig();
  const raw = await callDarknetLLM(cfg.prompts.wardrobeGen, `玩家服装定制要求：${requestText}`, { jsonMode: true, maxTokens: 1000 });
  const res = extractJsonBlock(raw);
  if (!res || !res.套装名) throw new Error('API 未返回有效服装 JSON');
  const newItem = {
    id: 'wd_api_' + Date.now().toString(36),
    title: res.套装名,
    style: res.风格 || '都会系',
    category: res.分类 || '套装',
    zone: /私密|情趣|夜场|兔女郎|女仆/.test(`${res.风格} ${res.分类} ${res.套装名}`) ? '藏品' : '日常',
    top: res.上衣款式 || res.套装名,
    silkType: res.丝袜款型 || '超薄油亮连裤袜',
    silkColor: res.丝袜颜色 || '纯黑',
    silkTexture: res.丝袜材质质感 || '高光油亮水光丝',
    gloves: res.手套款型 || '标准贴臂长手套',
    glovesColor: res.手套颜色 || '纯黑',
    shoes: res.高跟款式 || '尖头细高跟',
    heelCm: Number(res.高跟跟高cm) || 10,
    outer: res.外搭 || '无',
    panty: res.内裤款式 || '半透蕾丝内裤',
    desc: res.套装详情 || '',
    tags: Array.isArray(res.标签) ? res.标签 : ['API高定'],
    naiTags: sanitizeNai45Tags(res.生图英文标签 || chineseOutfitToNaiTags(res.套装名, res.套装详情, res.标签)),
    imgIds: [],
    activeImgIdx: 0
  };
  const st = loadPhoneState();
  st.wardrobeItems = [newItem, ...ensureWardrobeSeeded()];
  savePhoneState(st);
  return newItem;
}

export function composeMixMatchSummary(slotsObj, allItems, charObj, damageStage = 0) {
  const picked = [];
  const zhParts = [];
  const naiParts = [];
  for (const slot of WARDROBE_SLOTS) {
    const id = slotsObj?.[slot.key];
    if (!id) continue;
    const it = (allItems || []).find(x => x.id === id);
    if (!it) continue;
    const parsed = parseBracketParts(it.desc || '').find(p => p.slot === slot.key);
    const segDesc = parsed ? parsed.text : (it.desc || it.title);
    picked.push({ slot: slot.key, label: slot.label, item: it, segDesc });
    zhParts.push(`【${slot.label}】${it.title}：${segDesc.slice(0, 80)}`);
    const rawNai = it.naiTags || chineseOutfitToNaiTags(it.title, segDesc, it.tags);
    naiParts.push(rawNai);
  }
  const fakeItem = {
    title: picked.map(p => p.item.title).join('+'),
    naiTags: sanitizeNai45Tags(naiParts.join(', '))
  };
  return {
    pickedCount: picked.length,
    picked,
    zhSummary: zhParts.join(' '),
    naiTags: fakeItem.naiTags,
    naiPrompt: composeOutfitNaiPrompt(charObj, fakeItem, damageStage)
  };
}

export function splitOutfitIntoParts(itemId) {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) throw new Error('找不到该套装');
  const parts = parseBracketParts(it.desc || '');
  if (parts.length < 2) throw new Error('该服装描述中没有足够的【部位】标记（至少需要2个，如【上装】【袜品】）');

  const existingTitles = new Set(list.map(x => x.title));
  let added = 0;
  for (const p of parts) {
    const title = `${it.title} · ${p.label}`;
    if (existingTitles.has(title)) continue;
    existingTitles.add(title);
    list.unshift({
      id: 'wd_part_' + Math.random().toString(36).slice(2, 8),
      title,
      style: it.style || '都会系',
      category: `单品·${p.label}`,
      wearSlot: p.slot,
      zone: it.zone || '日常',
      top: p.slot === 'top' || p.slot === 'dress' ? p.text.slice(0, 40) : '',
      silkType: p.slot === 'socks' ? (it.silkType || '丝袜') : '',
      silkColor: p.slot === 'socks' ? (it.silkColor || '') : '',
      silkTexture: p.slot === 'socks' ? (it.silkTexture || '') : '',
      gloves: p.slot === 'accessory' ? (it.gloves || '') : '',
      glovesColor: it.glovesColor || '',
      shoes: p.slot === 'shoes' ? (it.shoes || '') : '',
      heelCm: it.heelCm || 10,
      outer: p.slot === 'outer' ? p.text.slice(0, 40) : '无',
      panty: p.slot === 'inner' ? p.text.slice(0, 40) : '',
      desc: `【${p.label}】${p.text}`,
      tags: [...new Set([...(it.tags || []), `单品:${p.label}`, '拆分单品'])],
      naiTags: chineseOutfitToNaiTags(title, p.text, [p.label]),
      imgIds: [...(it.imgIds || [])],
      imgId: it.imgId || '',
      activeImgIdx: 0
    });
    added++;
  }
  st.wardrobeItems = list;
  savePhoneState(st);
  return added;
}

export async function saveMixMatchAsOutfit() {
  const st = loadPhoneState();
  const items = ensureWardrobeSeeded();
  const summary = composeMixMatchSummary(st.wardrobeMixSlots || {}, items, null, 0);
  if (!summary.pickedCount) throw new Error('请至少在混搭台选择 1 个部位的单品');
  const title = `混搭·${summary.picked.slice(0, 3).map(p => p.item.title.split('·')[0].slice(0, 8)).join('+')}`;
  const newItem = {
    id: 'wd_mix_' + Date.now().toString(36),
    title,
    style: summary.picked[0]?.item?.style || '都会系',
    category: '套装',
    zone: summary.picked.some(p => p.item.zone === '藏品') ? '藏品' : '日常',
    top: summary.picked.find(p => p.slot === 'top' || p.slot === 'dress')?.item?.title || title,
    silkType: summary.picked.find(p => p.slot === 'socks')?.item?.silkType || '超薄油亮连裤袜',
    silkColor: summary.picked.find(p => p.slot === 'socks')?.item?.silkColor || '纯黑',
    silkTexture: summary.picked.find(p => p.slot === 'socks')?.item?.silkTexture || '高光油亮水光丝',
    gloves: summary.picked.find(p => p.slot === 'accessory')?.item?.gloves || '标准贴臂长手套',
    glovesColor: summary.picked.find(p => p.slot === 'accessory')?.item?.glovesColor || '纯黑',
    shoes: summary.picked.find(p => p.slot === 'shoes')?.item?.shoes || '尖头细高跟',
    heelCm: summary.picked.find(p => p.slot === 'shoes')?.item?.heelCm || 10,
    outer: summary.picked.find(p => p.slot === 'outer')?.item?.title || '无',
    panty: summary.picked.find(p => p.slot === 'inner')?.item?.title || '半透蕾丝内裤',
    desc: summary.zhSummary,
    tags: ['8槽混搭', ...summary.picked.map(p => p.label)],
    naiTags: summary.naiTags,
    imgIds: [],
    activeImgIdx: 0
  };
  st.wardrobeItems = [newItem, ...items];
  savePhoneState(st);
  return newItem;
}

export async function equipMixMatchToCharacter(targetName) {
  const item = await saveMixMatchAsOutfit();
  return equipOutfitToCharacter(targetName, item.id);
}

export async function previewMixMatchNai(targetName, includeDamage = false) {
  const st = loadPhoneState();
  const items = ensureWardrobeSeeded();
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  const dmg = includeDamage ? Number(readMvuVars().stat_data?.魔导士?.[targetName]?.外观?.丝袜破损阶段 ?? 0) : 0;
  const sum = composeMixMatchSummary(st.wardrobeMixSlots || {}, items, ch, dmg);
  if (!sum.pickedCount) throw new Error('请至少选择 1 个混搭部位');
  const rec = await generateViaChatu8(sum.naiPrompt, { target: targetName || '混搭穿搭', tag: '8槽混搭预览' });
  if (rec && rec.id && targetName) saveCharacterMedia(targetName, rec.id, false);
  return { rec, prompt: sum.naiPrompt };
}

export async function generateMultiViewImages(targetName, itemId = '', mode = 'multiview', includeDamage = false) {
  const items = ensureWardrobeSeeded();
  const it = itemId ? items.find(x => x.id === itemId) : null;
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  if (!ch && !it) throw new Error('请先选择角色或服装');
  const dmg = (includeDamage && targetName) ? Number(readMvuVars().stat_data?.魔导士?.[targetName]?.外观?.丝袜破损阶段 ?? 0) : 0;
  const basePrompt = it
    ? composeOutfitNaiPrompt(ch, it, dmg)
    : applyPresetToPrompt(ch.naiPrompt || buildCharacterNaiFromWorldbook(ch), {
        charName: ch.name,
        raceText: `${ch.raceLabel || ''} ${ch.faceHair || ''}`
      });

  const labelTarget = targetName || it?.title || '多视角';
  const results = [];
  if (mode === 'turnaround') {
    const prompt = applyPresetToPrompt(basePrompt, {
      replaceAngle: true,
      angleTags: TURNAROUND_SHEET_TAGS,
      charName: ch?.name || '',
      raceText: `${ch?.raceLabel || ''} ${ch?.faceHair || ''}`
    });
    const rec = await generateViaChatu8(prompt, { target: labelTarget, tag: '三视图设定卡' });
    if (rec?.id) {
      if (it) attachImageToOutfit(it.id, rec.id, true);
      if (targetName) saveCharacterMedia(targetName, rec.id, false);
      results.push(rec);
    }
    return results;
  }

  for (const shot of MULTIVIEW_SHOTS) {
    const prompt = applyPresetToPrompt(basePrompt, {
      replaceAngle: true,
      angleTags: shot.tags,
      charName: ch?.name || '',
      raceText: `${ch?.raceLabel || ''} ${ch?.faceHair || ''}`
    });
    const rec = await generateViaChatu8(prompt, { target: labelTarget, tag: `多视角·${shot.label}` });
    if (rec?.id) {
      if (it) attachImageToOutfit(it.id, rec.id, shot.key === 'front');
      if (targetName) saveCharacterMedia(targetName, rec.id, false);
      results.push(rec);
    }
  }
  return results;
}

export function batchFillWardrobeNaiTags() {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  let fixed = 0;
  for (const it of list) {
    if (!String(it.naiTags || '').trim()) {
      it.naiTags = chineseOutfitToNaiTags(it.title, it.desc, it.tags);
      fixed++;
    }
  }
  st.wardrobeItems = list;
  savePhoneState(st);
  return fixed;
}

export function buildOutfitSyncCue(targetName) {
  if (!targetName) throw new Error('请先选择角色');
  const sd = readMvuVars().stat_data;
  const m = sd.魔导士?.[targetName];
  if (m?.外观) {
    const a = m.外观;
    const dmg = SILK_DAMAGE_LABELS[Number(a.丝袜破损阶段 ?? 0)] || '完好';
    return `[暗网穿搭同步·${targetName}] 当前着装：${a.上衣款式 || '未记录'}｜丝袜：${a.丝袜颜色 || ''}${a.丝袜款型 || ''}(${a.丝袜材质质感 || '透肉'}，状态：${dmg})｜手套：${a.手套颜色 || ''}${a.手套款型 || '长手套'}｜高跟：${a.高跟款式 || '细高跟'}(${a.高跟跟高cm ?? 10}cm)｜内裤：${a.内裤款式 || '蕾丝内裤'}。请在后续正文描写中严格沿用此服饰细节。`;
  }
  const ch = collectUnifiedCharacters().find(c => c.name === targetName);
  return `[暗网穿搭同步·${targetName}] 当前记录穿搭：${ch?.outfit || '高定学院制服配超薄丝袜长手套'}。请在后续正文描写中沿用此着装。`;
}

export async function importZhenxinWardrobeJson(jsonObj, opts = {}) {
  const skipImages = !!opts.skipImages;
  const isTwWardrobe = jsonObj?.format === 'tw-wardrobe' || (Array.isArray(jsonObj?.groups) && Array.isArray(jsonObj?.items));
  const groupMap = new Map();
  if (Array.isArray(jsonObj?.groups)) {
    for (const g of jsonObj.groups) {
      if (g && g.id) groupMap.set(String(g.id), String(g.name || '').trim());
    }
  }

  const list = Array.isArray(jsonObj?.items) ? jsonObj.items : (Array.isArray(jsonObj) ? jsonObj : []);
  if (!list.length) throw new Error('未在 JSON 中找到 items 服装列表');
  const st = loadPhoneState();
  const cur = ensureWardrobeSeeded();
  const existingTitles = new Set(cur.map(x => x.title));
  let imported = 0;

  for (const row of list.slice(0, 600)) {
    const title = String(row.title || row.name || '').trim();
    if (!title || existingTitles.has(title) || /^[0-9a-f-]{20,}$/i.test(title) || /^Krea2|^03_wxwk/i.test(title)) continue;
    const desc = String(row.desc || row.description || '').trim();
    if (/根据安全规|我没有收到/.test(desc)) continue;
    existingTitles.add(title);
    const grpIds = Array.isArray(row.groupIds) ? row.groupIds : (row.groupId ? [row.groupId] : []);
    const grpNames = grpIds.map(gid => groupMap.get(String(gid)) || '').filter(Boolean);
    const grpName = grpNames[0] || '';
    const tags = [...new Set([...(Array.isArray(row.tags) ? row.tags : []), ...grpNames.slice(0, 4), isTwWardrobe ? 'tw-wardrobe' : '甄心导入'].filter(Boolean))];
    const imgIds = [];
    if (!skipImages) {
      const imgFields = [row.image, row.backImage, row.frontUrl, row.backUrl].filter(u => typeof u === 'string' && u.startsWith('data:image/'));
      for (const rawUrl of imgFields) {
        try {
          const compact = await compressDataUrl(rawUrl, 640, 0.8);
          const rec = await saveGalleryImage({ target: title, tag: '导入衣柜参考图', dataUrl: compact });
          if (rec && rec.id) imgIds.push(rec.id);
        } catch {}
      }
    }
    const textAll = `${title} ${grpName} ${desc}`;
    const isNsfw = isTwWardrobe || /情趣|开档|开裆|露下胸|兔女郎|丁字裤|调教|乳贴|肉褶/.test(textAll);
    const slotGuess = /高跟|鞋/.test(grpName) ? 'shoes'
      : (/丝袜|袜|吊袜带/.test(grpName) ? 'socks'
        : (/内衣|文胸|乳贴|丁字裤/.test(grpName) ? 'inner'
          : (/外套|大衣/.test(grpName) ? 'outer' : 'outfit')));
    cur.unshift({
      id: 'wd_imp_' + Math.random().toString(36).slice(2, 8),
      title,
      style: /旗袍|古风|新中式/.test(textAll) ? '古风系' : (/和服|振袖|巫女/.test(textAll) ? '和风系' : (isNsfw ? '夜场私密' : '都会系')),
      category: grpName || row.category || '套装',
      wearSlot: slotGuess,
      zone: isNsfw ? '藏品' : '日常',
      rating: isNsfw ? 'R18' : 'SFW',
      top: title,
      silkType: /白/.test(textAll) ? '过膝丝袜' : (/渔网/.test(textAll) ? '渔网袜' : '超薄油亮连裤袜'),
      silkColor: /白/.test(textAll) ? '珍珠白' : (/肉/.test(textAll) ? '肉色油亮' : '纯黑'),
      silkTexture: /漆皮|油亮/.test(textAll) ? '高光油亮水光丝' : '半透雾面天鹅绒',
      gloves: '标准贴臂长手套',
      glovesColor: /白/.test(textAll) ? '珍珠白' : '纯黑',
      shoes: /乐福/.test(textAll) ? '厚底乐福鞋' : (/绑带/.test(textAll) ? '绑带凉鞋高跟' : '尖头细高跟'),
      heelCm: 10,
      outer: '无',
      panty: /丁字/.test(textAll) ? '珍珠蕾丝丁字裤' : '半透蕾丝内裤',
      desc,
      tags,
      naiTags: chineseOutfitToNaiTags(title, desc, tags),
      imgId: imgIds[0] || '',
      imgIds,
      activeImgIdx: 0
    });
    imported++;
  }
  st.wardrobeItems = cur;
  savePhoneState(st);
  return imported;
}
