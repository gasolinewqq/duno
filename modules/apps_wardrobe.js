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
  collectUnifiedCharacters, filterCharactersByBucket, saveCharacterMedia, avatarHtml, syncCharacterNaiEverywhere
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

const OUTFIT_TAG_GEN_VER = 4;

function ensureWardrobeSeeded() {
  const st = loadPhoneState();
  if (!Array.isArray(st.wardrobeItems) || st.wardrobeItems.length === 0) {
    st.wardrobeItems = BUILTIN_WARDROBE_SEED.map(x => ({ ...x, imgIds: [], activeImgIdx: 0 }));
    savePhoneState(st);
  } else {
    // Auto-migrate stale legacy EJS or mis-tagged items whenever translation rules upgrade
    let fixed = false;
    for (const it of st.wardrobeItems) {
      if (!it) continue;
      const isEjs = String(it.id || '').startsWith('wd_ejs_') || /EJS抽选/.test(String(it.title || ''));
      const hasLegacyTrenchBug = typeof it.naiTags === 'string' && it.naiTags.includes('open trench coat') && !/风衣/.test(`${it.title || ''} ${it.desc || ''}`);
      if ((isEjs && Number(it.tagGenVer || 0) < OUTFIT_TAG_GEN_VER) || hasLegacyTrenchBug) {
        it.naiTags = chineseOutfitToNaiTags(it.title || '', it.desc || '', [
          it.style || '', it.silkColor ? `${it.silkColor}${it.silkType || ''}` : '', it.gloves || '', it.shoes || '', it.panty || ''
        ]);
        it.tagGenVer = OUTFIT_TAG_GEN_VER;
        fixed = true;
      }
    }
    if (fixed) savePhoneState(st);
  }
  return st.wardrobeItems;
}

export function getItemImages(it, charName = '') {
  if (!it) return [];
  const cn = String(charName || '').trim();
  if (cn) {
    const slot = it.charImgs && it.charImgs[cn];
    if (slot && Array.isArray(slot.imgIds)) {
      return [...new Set(slot.imgIds.filter(Boolean))];
    }
    return [];
  }
  return normalizeOutfitImgIds(it).imgIds;
}

export function getItemActiveImageId(it, charName = '') {
  const cn = String(charName || '').trim();
  if (cn) {
    const imgs = getItemImages(it, cn);
    const idx = Math.max(0, Math.min(imgs.length - 1, Number(it?.charImgs?.[cn]?.activeImgIdx) || 0));
    return imgs[idx] || '';
  }
  const norm = normalizeOutfitImgIds(it);
  return norm.imgIds[norm.activeImgIdx] || '';
}

export function isItemInCharCloset(it, charName = '', mvuApp = null) {
  const cn = String(charName || '').trim();
  if (!cn || !it) return false;
  if (it.ownerChar && it.ownerChar === cn) return true;
  if (it.charImgs && it.charImgs[cn] && Array.isArray(it.charImgs[cn].imgIds) && it.charImgs[cn].imgIds.length) return true;
  const st = loadPhoneState();
  const ownedIds = Array.isArray(st.charClosets?.[cn]) ? st.charClosets[cn] : [];
  if (ownedIds.includes(it.id)) return true;
  if (mvuApp && Array.isArray(mvuApp.衣柜) && mvuApp.衣柜.some(line => String(line).includes(it.title))) return true;
  return false;
}

export function addItemToCharCloset(charName, itemId) {
  const cn = String(charName || '').trim();
  if (!cn || !itemId) return;
  const st = loadPhoneState();
  if (!st.charClosets || typeof st.charClosets !== 'object') st.charClosets = {};
  if (!Array.isArray(st.charClosets[cn])) st.charClosets[cn] = [];
  if (!st.charClosets[cn].includes(itemId)) {
    st.charClosets[cn].unshift(itemId);
    savePhoneState(st);
  }
}

export function removeItemFromCharCloset(charName, itemId) {
  const cn = String(charName || '').trim();
  if (!cn || !itemId) return;
  const st = loadPhoneState();
  if (st.charClosets && Array.isArray(st.charClosets[cn])) {
    st.charClosets[cn] = st.charClosets[cn].filter(id => id !== itemId);
    savePhoneState(st);
  }
}

export function attachImageToOutfit(itemId, imgId, makeActive = true, charName = '') {
  if (!itemId || !imgId) return;
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const cn = String(charName || '').trim();
  if (cn) {
    if (!it.charImgs || typeof it.charImgs !== 'object') it.charImgs = {};
    if (!it.charImgs[cn] || !Array.isArray(it.charImgs[cn].imgIds)) {
      it.charImgs[cn] = { imgIds: [], activeImgIdx: 0 };
    }
    const imgs = it.charImgs[cn].imgIds;
    if (!imgs.includes(imgId)) imgs.push(imgId);
    if (makeActive) it.charImgs[cn].activeImgIdx = imgs.indexOf(imgId);
    if (!st.charClosets || typeof st.charClosets !== 'object') st.charClosets = {};
    if (!Array.isArray(st.charClosets[cn])) st.charClosets[cn] = [];
    if (!st.charClosets[cn].includes(itemId)) st.charClosets[cn].unshift(itemId);
  } else {
    const imgs = normalizeOutfitImgIds(it).imgIds;
    if (!imgs.includes(imgId)) imgs.push(imgId);
    it.imgIds = imgs;
    if (makeActive) {
      it.activeImgIdx = imgs.indexOf(imgId);
      it.imgId = imgId;
    } else if (!it.imgId) {
      it.imgId = imgs[0] || '';
    }
  }
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function switchOutfitImage(itemId, delta, charName = '') {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const cn = String(charName || '').trim();
  if (cn && it.charImgs?.[cn]?.imgIds?.length > 1) {
    const slot = it.charImgs[cn];
    const cur = Math.max(0, Math.min(slot.imgIds.length - 1, Number(slot.activeImgIdx) || 0));
    slot.activeImgIdx = (cur + delta + slot.imgIds.length) % slot.imgIds.length;
    st.wardrobeItems = list;
    savePhoneState(st);
    return;
  }
  const norm = normalizeOutfitImgIds(it);
  if (norm.imgIds.length <= 1) return;
  const nextIdx = (norm.activeImgIdx + delta + norm.imgIds.length) % norm.imgIds.length;
  it.imgIds = norm.imgIds;
  it.activeImgIdx = nextIdx;
  it.imgId = norm.imgIds[nextIdx];
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function setOutfitCoverImage(itemId, charName = '') {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const cn = String(charName || '').trim();
  if (cn && it.charImgs?.[cn]?.imgIds?.length) {
    const slot = it.charImgs[cn];
    const cur = Math.max(0, Math.min(slot.imgIds.length - 1, Number(slot.activeImgIdx) || 0));
    const curId = slot.imgIds[cur];
    if (!curId) return;
    slot.imgIds = [curId, ...slot.imgIds.filter(x => x !== curId)];
    slot.activeImgIdx = 0;
    st.wardrobeItems = list;
    savePhoneState(st);
    return;
  }
  const norm = normalizeOutfitImgIds(it);
  const curId = norm.imgIds[norm.activeImgIdx];
  if (!curId) return;
  it.imgIds = [curId, ...norm.imgIds.filter(x => x !== curId)];
  it.activeImgIdx = 0;
  it.imgId = curId;
  st.wardrobeItems = list;
  savePhoneState(st);
}

export function removeOutfitActiveImage(itemId, charName = '') {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) return;
  const cn = String(charName || '').trim();
  if (cn && it.charImgs?.[cn]?.imgIds?.length) {
    const slot = it.charImgs[cn];
    const cur = Math.max(0, Math.min(slot.imgIds.length - 1, Number(slot.activeImgIdx) || 0));
    slot.imgIds.splice(cur, 1);
    slot.activeImgIdx = Math.max(0, Math.min(slot.imgIds.length - 1, cur));
    st.wardrobeItems = list;
    savePhoneState(st);
    return;
  }
  const norm = normalizeOutfitImgIds(it);
  if (!norm.imgIds.length) return;
  norm.imgIds.splice(norm.activeImgIdx, 1);
  it.imgIds = norm.imgIds;
  it.activeImgIdx = Math.max(0, Math.min(norm.imgIds.length - 1, norm.activeImgIdx));
  it.imgId = norm.imgIds[it.activeImgIdx] || '';
  st.wardrobeItems = list;
  savePhoneState(st);
}

const GARMENT_COLOR_MAP = [
  [/烟黑|炭黑/, 'smoky black'],
  [/近黑|纯黑|墨黑|玄黑|黑底|黑色|黑/, 'black'],
  [/象牙白|米白|乳白|奶油白|珍珠白/, 'white'],
  [/纯白|雪白|洁白|白色|白/, 'white'],
  [/深炭灰|炭灰|深灰|铁灰|烟灰/, 'dark grey'],
  [/银灰|浅灰|淡灰|灰/, 'grey'],
  [/酒红|勃艮第|暗红|绛红/, 'burgundy'],
  [/绯红|正红|大红|赤红|火红|朱红|红色|红/, 'red'],
  [/樱粉|浅粉|淡粉|桃粉|裸粉|粉色|粉红/, 'pink'],
  [/深绀|藏青|藏蓝|海军蓝|绀蓝|深蓝/, 'navy blue'],
  [/宝蓝|宝石蓝|电光蓝|钴蓝/, 'royal blue'],
  [/冰蓝|浅蓝|水蓝|天蓝|粉蓝|蓝色|蓝/, 'blue'],
  [/墨绿|深绿|森林绿|墨翠/, 'dark green'],
  [/军绿|橄榄绿/, 'olive green'],
  [/薄荷绿|浅绿|翠绿|碧绿|绿色|绿/, 'green'],
  [/暮紫|暗紫|深紫|茄紫/, 'dark purple'],
  [/淡紫|薰衣草|丁香紫|紫色|紫/, 'purple'],
  [/香槟金|香槟/, 'champagne'],
  [/焦糖|咖啡|深棕|褐色|棕色|棕/, 'brown'],
  [/驼色|卡其|杏色|浅棕/, 'beige']
];

function extractLocalGarmentColor(seg = '') {
  // Strip hardware/lace/edge trim/stocking colors so "银灰色边框的盾形章" or "红底高跟" or "烟黑色薄丝袜" does not steal garment color!
  const cleaned = String(seg || '')
    .replace(/银灰色?边框|金属扣|金扣|银扣|漆皮红底|红底|烟黑(?:色)?(?:薄)?丝袜|黑丝(?!绒|绸|缎)|白丝(?!绒|绸|缎)|肉丝|黑发|金发|红唇/g, '');
  // Pick the FIRST color mentioned in the segment (main garment color comes before trim/belt/cuff colors!)
  let bestIdx = Infinity;
  let bestCol = '';
  for (const [re, col] of GARMENT_COLOR_MAP) {
    const m = cleaned.match(re);
    if (m && m.index !== undefined && m.index < bestIdx) {
      bestIdx = m.index;
      bestCol = col;
    }
  }
  return bestCol;
}

function translateGarmentSection(rawSeg = '', slotHint = '', fullTitle = '') {
  const seg = String(rawSeg || '')
    .replace(/漆皮[红底高跟细跟短靴凉鞋单鞋]+/g, '')
    .replace(/叠穿于[^，,。；]+外侧/g, '')
    .replace(/(?:搭配|配)[^，,。；]*(?:丝袜|长筒袜|过膝袜|连裤袜|单鞋|高跟鞋|乐福鞋|厚底鞋|平底鞋|帽饰|发饰)[^，,。；]*/g, '')
    .trim();
  if (!seg) return [];
  const out = [];
  const col = extractLocalGarmentColor(seg) || (slotHint === 'intro' ? extractLocalGarmentColor(fullTitle) : '');
  const prefix = col ? `${col} ` : '';
  const isMatte = /偏哑光|哑光|磨砂|不透/.test(seg);
  const isSheer = !isMatte && /透肤|极薄透肉|薄纱|半透明|半透|微透|轻纱|网纱|透肉|透光|隐约透|雪纺/.test(seg);
  const isShiny = /亮面|高光|油亮|漆皮|胶衣|乳胶/.test(seg);
  const isSatin = /真丝|缎面|丝绸|绸缎|缎/.test(seg);
  const isVelvet = /天鹅绒|丝绒/.test(seg);
  const isRibbed = /针织|罗纹|竖纹|毛线/.test(seg);
  const isCropped = /超短|短款|齐胸|齐腰|露脐|露腰/.test(seg);
  const isTight = /紧身|修身|贴身|裹身|收束|包裹|包臀/.test(seg);

  const qual = [
    isShiny ? 'shiny' : '',
    isSheer ? 'sheer' : '',
    isSatin ? 'satin' : (isVelvet ? 'velvet' : ''),
    isRibbed ? 'ribbed' : ''
  ].filter(Boolean).join(' ');
  const qualPrefix = [col, qual].filter(Boolean).join(' ');
  const qp = qualPrefix ? `${qualPrefix} ` : '';

  // Cultural / roleplay / whole sets
  if (/水墨/.test(seg)) out.push('ink wash floral pattern');
  if (/新中式|盘扣|交领|马面裙|汉服|肚兜/.test(seg)) {
    out.push('chinese clothes');
    if (/盘扣/.test(seg)) out.push('frog buttons');
    if (/交领/.test(seg)) out.push('crossed collar');
    if (/马面裙/.test(seg)) out.push('mamianqun');
    if (/肚兜/.test(seg)) out.push('dudou');
    if (/汉服/.test(seg)) out.push('hanfu');
    if (/长衫|长袖/.test(seg)) out.push('long sleeves');
  } else if (/旗袍/.test(seg)) {
    out.push(`${qp}cheongsam, qipao`);
    if (/开衩|开叉/.test(seg)) out.push('high slit');
  }
  if (/和服|振袖|浴衣|巫女|羽织|袴/.test(seg)) {
    if (/巫女/.test(seg)) out.push('miko, white kimono top, red hakama');
    else if (/振袖/.test(seg)) out.push(`${qp}furisode, short kimono`);
    else if (/浴衣/.test(seg)) out.push(`${qp}yukata`);
    else if (/羽织/.test(seg)) out.push(`${qp}haori`);
    else out.push(`${qp}kimono`);
  }
  if (/女仆/.test(seg)) out.push('maid, maid headdress, maid apron');
  if (/兔女郎/.test(seg)) out.push(`${qp}playboy bunny, bunny ears, highleg leotard, wrist cuffs`);
  if (/修女/.test(seg)) out.push('nun, habit, veil');
  if (/护士/.test(seg)) out.push('nurse, nurse cap');
  if (/警服|女警/.test(seg)) out.push('police uniform');
  if (/水手服/.test(seg)) out.push('serafuku, sailor collar, neckerchief');
  if (/体操服/.test(seg)) out.push('gym uniform, buruma');
  if (/比基尼|死库水|泳衣/.test(seg)) {
    if (/比基尼/.test(seg)) out.push(`${qp}micro bikini`);
    else if (/死库水/.test(seg)) out.push(`${qp}school swimsuit`);
    else out.push(`${qp}highleg swimsuit`);
  }

  // Outerwear
  if (/夹克|机车服|飞行员/.test(seg)) {
    const jKind = /皮|机车/.test(seg) ? 'leather jacket' : 'jacket';
    out.push(`${isCropped ? 'cropped ' : ''}${prefix}${jKind}`.trim());
    if (isMatte) out.push('matte fabric');
  }
  if (/西装(?!驳领|裤|短裤)|西服|小香风/.test(seg)) {
    out.push(`${prefix}${isCropped ? 'cropped ' : ''}${/小香风/.test(seg) ? 'tweed ' : ''}blazer, suit jacket`.trim());
  }
  if (/风衣/.test(seg)) out.push(`${/敞/.test(seg) ? 'open ' : ''}${prefix}trench coat`.trim());
  if (/大衣|风雪衣|长外套/.test(seg)) out.push(`${/敞/.test(seg) ? 'open ' : ''}${prefix}overcoat`.trim());
  if (/开衫/.test(seg)) out.push(`${/敞/.test(seg) ? 'open ' : ''}${qp}cardigan`.trim());
  if (/披肩|斗篷/.test(seg)) out.push(`${qp}${/斗篷/.test(seg) ? 'capelet' : 'shawl'}`.trim());
  if (/睡袍|浴袍|晨袍/.test(seg)) out.push(`${qp}bathrobe, open robe`.trim());

  // Dresses / One-piece / Bodysuits
  if (/吊带裙|吊带连衣裙|细肩带连衣裙|细吊带裙/.test(seg)) {
    out.push(`${qp}camisole dress, slip dress, spaghetti straps`.trim());
  } else if (/挂脖连衣裙|挂脖裙/.test(seg)) {
    out.push(`${qp}halter dress`.trim());
  } else if (/抹胸裙|裹胸裙|一字领连衣裙/.test(seg)) {
    out.push(`${qp}strapless dress, tube dress`.trim());
  } else if (/睡裙|情趣睡衣/.test(seg)) {
    out.push(`${qp}babydoll, negligee, nightgown`.trim());
  } else if (/晚礼服|礼服长裙|礼服裙|礼服/.test(seg)) {
    out.push(`${qp}evening gown, formal dress`.trim());
  } else if (/毛衣裙|针织连衣裙|高领毛衣裙/.test(seg)) {
    out.push(`${qp}sweater dress`.trim());
  } else if (/衬衫裙/.test(seg)) {
    out.push(`${qp}shirt dress`.trim());
  } else if (/连衣裙|连身裙|长裙/.test(seg) && (slotHint === 'dress' || /连衣裙|连身裙/.test(seg))) {
    out.push(`${qp}${isTight ? 'bodycon ' : ''}dress`.trim());
  }
  if (/连体衣|紧身连体|芭蕾连体|高叉连体|连体舞衣|连体泳装/.test(seg) && !/连衣裙|连裤袜/.test(seg)) {
    out.push(`${qp}${/泳装/.test(seg) ? 'one-piece swimsuit' : 'bodysuit, leotard'}`.trim());
  }
  if (/束腰|紧身胸衣|马甲/.test(seg)) out.push(`${qp}${/马甲/.test(seg) ? 'waistcoat, vest' : 'corset, bustier'}`.trim());

  // Tops
  if (/衬衫|衬衣|雪纺衫|通勤/.test(seg) && !/衬衫裙/.test(seg)) {
    out.push(`${qp}collared shirt, blouse`.trim());
    if (/解开|敞领|扣子绷紧/.test(seg)) out.push('unbuttoned, cleavage');
    if (/短袖/.test(seg)) out.push('short sleeves');
  }
  if (/毛衣|针织衫|套头衫/.test(seg) && !/毛衣裙|连衣裙/.test(seg)) {
    if (/露背/.test(seg) && /高领/.test(seg)) out.push(`${prefix}virgin killer sweater, turtleneck, backless`.trim());
    else out.push(`${qp}sweater`.trim());
  }
  if (/卫衣|连帽/.test(seg)) out.push(`${prefix}hoodie`.trim());
  if (/T恤|短袖T/.test(seg)) out.push(`${prefix}t-shirt`.trim());
  if (/短袖/.test(seg) && !/衬衫|衬衣|连衣裙|礼服|夹克|西装/.test(seg) && !/T恤/.test(seg)) out.push('short sleeves');
  if (/细肩带|细吊带|吊带背心|背心|(?:^|[^\u4e00-\u9fff])内搭(?!上衣|衬衫|衬衣)/.test(seg) && !/吊带袜|吊带裙|连衣裙|衬衫/.test(seg)) {
    out.push(`${qp}camisole, spaghetti straps`.trim());
  }
  if (/抹胸|裹胸/.test(seg) && !/裙/.test(seg)) out.push(`${qp}strapless, bandeau`.trim());
  if (/露脐|短款上衣/.test(seg) && !/夹克|西装/.test(seg)) out.push(`${qp}crop top, midriff`.trim());

  // Bottoms
  const hasPlaid = /格纹|格子/.test(seg);
  const plaidPrefix = hasPlaid ? 'plaid ' : '';
  if (/多带式下装/.test(seg)) {
    out.push(`${prefix}strappy bottoms, harness shorts, buckle straps`.trim());
  } else if (/包臀/.test(seg) && !/连衣裙/.test(seg)) {
    out.push(`${qp}${plaidPrefix}tight pencil miniskirt`.trim());
  } else if (/百褶.*裙/.test(seg)) {
    out.push(`${qp}${plaidPrefix}pleated ${/长裙/.test(seg) ? 'skirt' : 'miniskirt'}`.trim());
  } else if (/A字.*裙|伞裙/.test(seg)) {
    out.push(`${qp}${plaidPrefix}a-line ${/长裙/.test(seg) ? 'skirt' : 'miniskirt'}`.trim());
  } else if (/鱼尾.*裙/.test(seg)) {
    out.push(`${qp}mermaid skirt`.trim());
  } else if (/(?:格纹|格子).*裙/.test(seg)) {
    out.push(`${qp}plaid miniskirt`.trim());
  } else if (/长裙/.test(seg) && !/礼服|旗袍|连衣裙/.test(seg)) {
    out.push(`${qp}long skirt`.trim());
  } else if (/短裙|迷你裙|半身裙|裙摆/.test(seg) && !/连衣裙|水手服|旗袍|百褶|包臀/.test(seg)) {
    out.push(`${qp}${plaidPrefix}miniskirt`.trim());
  }
  if (/牛仔.*(?:短裤|热裤)/.test(seg)) out.push(`${prefix}denim shorts`.trim());
  else if (/牛仔.*长?裤/.test(seg)) out.push(`${prefix}jeans, denim`.trim());
  else if (/西装.*短裤/.test(seg)) out.push(`${prefix}tailored shorts`.trim());
  else if (/热裤|超短裤|短裤/.test(seg)) out.push(`${qp}micro shorts`.trim());
  else if (/西装裤|阔腿裤|长裤/.test(seg) && !/连裤袜/.test(seg)) out.push(`${prefix}pants, trousers`.trim());

  // Details, collars, sleeves, cuts, fabrics, tactical straps
  if (/战术/.test(seg)) out.push('tactical');
  if (/制服/.test(seg) && !/水手服/.test(seg)) out.push('uniform');
  if (/立领|短立领/.test(seg)) out.push('stand collar, high collar');
  else if (/高领/.test(seg)) out.push('turtleneck');
  if (/拉链/.test(seg)) out.push('front zipper, zipper');
  if (/织带|肩部外叠|战术背带|胸带/.test(seg)) out.push('chest harness, shoulder straps, tactical webbing');
  if (/盾形章|臂章|徽章/.test(seg)) out.push('armband, emblem patch');
  if (/带扣|搭扣|金属扣|皮带/.test(seg)) out.push('buckle, belt');
  if (/深V|V领/.test(seg)) out.push(/深V/.test(seg) ? 'deep v-neck, plunging neckline' : 'v-neck');
  if (/露下胸/.test(seg)) out.push('underboob, cleavage cutout');
  else if (/露胸|胸口镂空|锁孔/.test(seg)) out.push('cleavage cutout, keyhole cutout');
  if (/侧乳/.test(seg)) out.push('sideboob');
  if (/挂脖/.test(seg)) out.push('halterneck');
  if (/露背/.test(seg)) out.push('backless');
  if (/露肩|一字肩/.test(seg)) out.push('off-shoulder, bare shoulders');
  if (/单肩|斜肩/.test(seg)) out.push('single bare shoulder, asymmetrical clothes');
  if (/高叉/.test(seg)) out.push('highleg');
  if (/高开衩|侧开衩|开衩/.test(seg)) out.push('high slit, side slit');
  if (/开档|开裆/.test(seg)) out.push('crotchless');
  if (/无袖/.test(seg)) out.push('sleeveless');
  else if (/泡泡袖/.test(seg)) out.push('puff sleeves');
  else if (/灯笼袖/.test(seg)) out.push('lantern sleeves');
  else if (/喇叭袖/.test(seg)) out.push('bell sleeves');
  else if (/长袖/.test(seg)) out.push('long sleeves');
  if (/格纹|格子/.test(seg)) out.push('plaid');
  if (/条纹/.test(seg)) out.push('striped');
  if (/刺绣/.test(seg)) out.push('embroidery');
  if (/蝴蝶结/.test(seg)) out.push('bow');
  if (/荷叶边|花边/.test(seg)) out.push('frills, ruffles');
  if (/交叉绑带|交叉系带|绑带/.test(seg)) out.push('criss-cross straps, lace-up');
  if (/漆皮|油亮皮|胶衣|乳胶/.test(seg)) out.push('shiny latex, glossy leather');
  if (isSheer) out.push('see-through, translucent fabric');
  if (/蕾丝/.test(seg)) out.push('lace trim');
  if (/项圈|颈环/.test(seg)) out.push('choker');
  if (/腿环/.test(seg)) out.push('thigh strap');

  return out.filter(Boolean);
}

export function chineseOutfitToNaiTags(title = '', desc = '', tags = [], opts = {}) {
  const partOnly = opts?.partOnly || '';
  const s = `${title} ${desc} ${(tags || []).join(' ')}`;
  const out = partOnly && ['socks', 'shoes', 'accessory', 'outer'].includes(partOnly) ? [] : ['no bra'];

  // Strip appended 配套： / 【袜履】 / 【内衣】 from main garment analysis so socks/lingerie never bleed into outerwear!
  const mainGarmentText = s
    .replace(/[｜|]\s*配套[:：][\s\S]*$/g, '')
    .replace(/【袜履】[^【]*/g, '')
    .replace(/【袜品】[^【]*/g, '')
    .replace(/【鞋履】[^【]*/g, '')
    .replace(/【内衣】[^【]*/g, '')
    .replace(/(?:丝袜|长?手套|鞋|内衣|内裤)[:：][^\n·｜]*/g, '');

  const wantGarment = !partOnly || ['top', 'bottom', 'dress', 'outer', 'outfit'].includes(partOnly);
  const wantInner = !partOnly || partOnly === 'inner' || partOnly === 'outfit';
  const wantSocks = !partOnly || partOnly === 'socks' || partOnly === 'outfit';
  const wantShoes = !partOnly || partOnly === 'shoes' || partOnly === 'outfit';
  const wantAcc = !partOnly || partOnly === 'accessory' || partOnly === 'outfit';

  if (wantGarment) {
    const stripAux = (txt) => String(txt || '')
      .replace(/[｜|]\s*配套[:：][\s\S]*$/g, '')
      .replace(/【袜履】[^【]*/g, '')
      .replace(/【袜品】[^【]*/g, '')
      .replace(/【鞋履】[^【]*/g, '')
      .replace(/【内衣】[^【]*/g, '')
      .replace(/(?:丝袜|长?手套|鞋|内衣|内裤)[:：][^\n·｜]*/g, '');
    const descOnly = stripAux(desc);
    const bracketParts = parseBracketParts(descOnly).filter(p => ['outer', 'top', 'bottom', 'dress', 'accessory'].includes(p.slot));
    if (bracketParts.length) {
      // If >= 2 bracket sections exist, only keep global style keywords from intro (avoid duplicating/stealing garment colors!)
      const descIntro = descOnly.split('【')[0].trim();
      const hasBottomOrDress = bracketParts.some(p => p.slot === 'bottom' || p.slot === 'dress');
      if (descIntro) {
        if (bracketParts.length < 2 || !hasBottomOrDress) {
          // Split intro summary by clause separators/搭配/叠穿 so truncated 【下装】 entries still keep their skirt/pants!
          for (const sub of descIntro.split(/[、，,。；]|搭配|叠穿/).map(x => x.trim()).filter(Boolean)) {
            out.push(...translateGarmentSection(sub, 'intro', title));
          }
        } else {
          if (/战术/.test(descIntro)) out.push('tactical');
          if (/制服|学院风/.test(descIntro) && !/水手服/.test(descIntro)) out.push('uniform');
          if (/哥特/.test(descIntro)) out.push('gothic');
          if (/新中式|汉服/.test(descIntro)) out.push('chinese clothes');
        }
      }
      for (const p of bracketParts) {
        if (partOnly && partOnly !== 'outfit' && p.slot !== partOnly) continue;
        out.push(...translateGarmentSection(p.text, p.slot, title));
      }
    } else {
      const clauses = mainGarmentText.split(/[。；｜|\n]+/).map(x => x.trim()).filter(Boolean);
      for (const cl of (clauses.length ? clauses : [mainGarmentText])) {
        out.push(...translateGarmentSection(cl, partOnly || 'outfit', title));
      }
    }
  }

  if (wantInner) {
    const innerSeg = (s.match(/【内衣】[^【]*|内[裤衣][:：]?[^\s｜，,。]*/g) || []).join(' ') || s;
    if (/丁字裤|T字裤|T字内裤/.test(innerSeg)) out.push('thong, lace panties');
    else if (/开档|开裆/.test(innerSeg)) out.push('crotchless panties, lace');
    else if (/情趣内衣|蕾丝内裤|内裤|内衣/.test(innerSeg)) out.push('sheer lace lingerie, panties');
    if (/珍珠(?!白)/.test(innerSeg)) out.push('pearl chain');
  }

  if (wantSocks) {
    const sockTokens = s.split(/[。；｜|，,、\n]+/).filter(tok => /(?:丝袜|连裤袜|长筒袜|吊带袜|吊袜带|过膝袜|渔网袜|白丝|黑丝|肉丝)/.test(tok));
    const sockSeg = sockTokens.join(' ') || s;
    if (/吊带袜|吊袜带|吊带长筒袜|吊带过膝|过膝/.test(sockSeg)) {
      if (/白|珍珠白/.test(sockSeg)) out.push('sheer white thighhighs, garter straps');
      else if (/炭灰|灰/.test(sockSeg)) out.push('sheer charcoal thighhighs, garter straps');
      else if (/肉色|肤色/.test(sockSeg)) out.push('glossy nude thighhighs, garter straps');
      else out.push('glossy sheer black thighhighs, garter straps');
    } else if (/渔网/.test(sockSeg)) {
      out.push('fishnet pantyhose');
    } else if (/白丝|白色.*袜|珍珠白.*袜/.test(sockSeg)) {
      out.push('sheer white pantyhose');
    } else if (/肉丝|肉色.*袜/.test(sockSeg)) {
      out.push('glossy nude pantyhose');
    } else if (/烟黑/.test(sockSeg)) {
      out.push('smoky sheer black pantyhose');
    } else if (/黑丝|黑色.*袜|丝袜|连裤袜|水光丝/.test(sockSeg)) {
      out.push('glossy sheer black pantyhose');
    }
  }

  if (wantAcc) {
    if (/手套/.test(s)) {
      const gloveSeg = (s.match(/(?:长?手套)[:：]?[^\s｜，,。]*|[^\s｜，,。]*手套[^\s｜，,。]*/g) || []).join(' ') || s;
      if (/纯黑|黑/.test(gloveSeg)) out.push(/真丝|丝绒|高光/.test(gloveSeg) ? 'black satin elbow gloves' : 'black elbow gloves');
      else if (/白|珍珠白/.test(gloveSeg)) out.push(/真丝|丝绒|高光/.test(gloveSeg) ? 'white satin elbow gloves' : 'white elbow gloves');
      else if (/酒红|红/.test(gloveSeg)) out.push('burgundy elbow gloves');
      else out.push(/真丝|丝绒|高光/.test(gloveSeg) ? 'black satin elbow gloves' : 'black elbow gloves');
    }
    if (/珍珠(?!白)|水钻|链条/.test(s)) out.push(/珍珠(?!白)/.test(s) ? 'pearl chain, jewelry' : 'rhinestone jewelry');
    if (/蝙蝠|恶魔|魅魔/.test(s)) out.push('demon wings, demon tail');
    if (/眼镜/.test(s)) out.push('glasses');
  }

  if (wantShoes) {
    if (/高跟|细跟|乐福|短靴|凉鞋|红底/.test(s)) {
      const shoeSeg = (s.match(/(?:高跟|细跟|鞋)[:：]?[^\s｜，,。]*|[^\s｜，,。]*(?:高跟|乐福|短靴|凉鞋|红底)[^\s｜，,。]*/g) || []).join(' ') || s;
      if (/乐福/.test(shoeSeg)) out.push('platform loafers');
      else if (/短靴/.test(shoeSeg)) out.push('heeled ankle boots');
      else if (/绑带|缠腿/.test(shoeSeg)) out.push('strappy high heels, ankle strap, stiletto heels');
      else if (/红底/.test(shoeSeg)) out.push('patent leather red-bottom stiletto high heels');
      else out.push('stiletto high heels');
    }
  }

  const flatTokens = sanitizeNai45Tags(out.join(', ')).split(',').map(x => x.trim()).filter(Boolean);
  return [...new Set(flatTokens)].join(', ');
}

export function composeWardrobeFormNaiTags(form = {}, existingNai = '') {
  const baseTags = existingNai
    ? sanitizeNai45Tags(existingNai).split(',').map(x => x.trim()).filter(Boolean)
    : sanitizeNai45Tags(chineseOutfitToNaiTags(form.title || '', form.desc || '', [], { partOnly: 'dress' })).split(',').map(x => x.trim()).filter(Boolean);
  const accParts = [];
  if (form.desc && /禁胸罩|无胸罩/.test(form.desc)) accParts.push('no bra');
  if (form.desc && /半透|透肤|透肉/.test(form.desc)) accParts.push('see-through');
  if (form.panty) accParts.push(chineseOutfitToNaiTags('', form.panty, [], { partOnly: 'inner' }));
  if (form.silkType || form.silkColor) accParts.push(chineseOutfitToNaiTags('', `${form.silkColor || ''}${form.silkType || ''}`, [], { partOnly: 'socks' }));
  if (form.gloves) accParts.push(chineseOutfitToNaiTags('', form.gloves, [], { partOnly: 'accessory' }));
  if (form.shoes) accParts.push(chineseOutfitToNaiTags('', form.shoes, [], { partOnly: 'shoes' }));
  const extraTokens = sanitizeNai45Tags(accParts.filter(Boolean).join(', ')).split(',').map(x => x.trim()).filter(Boolean);
  const merged = [...baseTags];
  for (const t of extraTokens) {
    if (!merged.some(x => x.toLowerCase() === t.toLowerCase())) merged.push(t);
  }
  return sanitizeNai45Tags(merged.join(', '));
}

export function retranslateAllWardrobeItems() {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  let updated = 0;
  for (const it of list) {
    if (!it) continue;
    const nextNai = chineseOutfitToNaiTags(it.title || '', it.desc || '', [
      it.style || '', it.silkColor ? `${it.silkColor}${it.silkType || ''}` : '', it.gloves || '', it.shoes || '', it.panty || ''
    ]);
    if (nextNai && nextNai !== it.naiTags) {
      it.naiTags = nextNai;
      updated++;
    }
  }
  st.wardrobeItems = list;
  savePhoneState(st);
  return updated;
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

export function matchesWardrobeTriState(it, triMap = {}, charName = '') {
  const txt = `${it.title || ''} ${it.desc || ''} ${it.style || ''} ${it.zone || ''} ${it.category || ''} ${(it.tags || []).join(' ')}`;
  const hasImg = getItemImages(it, charName).length > 0;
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

const STRIP_OUTFIT_TOKEN_RE = /\b(shirt|blouse|skirt|miniskirt|microskirt|dress|gown|sundress|nightgown|negligee|babydoll|pantyhose|stockings|thighhighs|heels|boots|loafers|gloves|kimono|furisode|yukata|haori|hakama|miko|cheongsam|qipao|hanfu|mamianqun|dudou|swimsuit|bikini|bunny|maid|nun|nurse|serafuku|sailor|neckerchief|sweater|trench coat|overcoat|coat|jacket|blazer|cardigan|hoodie|camisole|spaghetti straps|bandeau|strapless|bodysuit|leotard|corset|bustier|shorts|pants|trousers|leggings|garter|uniform|tactical|chinese clothes|japanese clothes|latex|leather|lingerie|panties|thong|bra|lace trim|choker|collar|turtleneck|zipper|harness|webbing|armband|emblem|buckle|belt|sleeves|off-shoulder|backless|halterneck|highleg|crotchless|underboob|sideboob|cleavage|high slit|side slit|see-through|sheer|translucent|matte fabric|tweed|velvet|satin|chiffon|denim|ribbed|plaid|frills|ruffles|embroidery|bow|pearl chain|jewelry|no bra)\b/i;

export function composeOutfitNaiPrompt(charObj, item, damageStage = 0) {
  const baseChar = (charObj && charObj.naiPrompt)
    || (charObj ? buildCharacterNaiFromWorldbook(charObj) : '1girl, solo, very aesthetic, masterpiece, no text, huge breasts, wide hips, curvy volumetric figure');
  const crossoverTag = charObj ? findCrossoverCharTag(charObj.name) : '';
  // Strip ALL old outfit tokens cleanly so previous outfits NEVER bleed into newly equipped EJS outfits!
  const charCore = baseChar.split(',').map(x => x.trim()).filter(tok => {
    if (!tok) return false;
    return !STRIP_OUTFIT_TOKEN_RE.test(tok);
  });
  if (crossoverTag && !charCore.some(t => t.includes(crossoverTag.split(',')[0].trim()))) {
    charCore.splice(Math.min(5, charCore.length), 0, crossoverTag);
  }
  const auxStr = [item?.silkColor ? `${item.silkColor}${item.silkType || ''}` : '', item?.glovesColor ? `${item.glovesColor}${item.gloves || ''}` : (item?.gloves || ''), item?.shoes || '', item?.panty || ''].filter(Boolean).join('、');
  const rawDesc = String(item?.desc || '').trim();
  const fullDesc = rawDesc
    ? (auxStr && !rawDesc.includes('｜配套：') ? `${rawDesc}｜配套：${auxStr}` : rawDesc)
    : `${item?.top || ''}｜配套：${auxStr}`;
  const outfitTags = item?.naiTags || chineseOutfitToNaiTags(item?.title, fullDesc, item?.tags);
  const dmgTag = SILK_DAMAGE_NAI[Math.max(0, Math.min(4, Number(damageStage) || 0))] || '';
  const merged = sanitizeNai45Tags([...new Set([...charCore, ...outfitTags.split(',').map(x => x.trim()), dmgTag, 'seductive posture', 'indoor lighting'].filter(Boolean))].join(', '));
  return applyRaceWeightsToPrompt(merged, `${charObj?.raceLabel || ''} ${charObj?.skin || ''}`, charObj?.name || '');
}

export function buildCharacterCurrentOutfitPrompt(charObj, mvuApp, damageStage = 0) {
  if (!mvuApp && !charObj) return '1girl, solo, very aesthetic, masterpiece, no text';
  // Match equipped wardrobe item first so full EJS detail & naiTags are NEVER truncated to just 5-char mvuApp.上衣款式!
  const allItems = ensureWardrobeSeeded();
  const matchedItem = (charObj?.equippedItemId && allItems.find(x => x.id === charObj.equippedItemId))
    || (mvuApp?.上衣款式 && allItems.find(x => x.top === mvuApp.上衣款式 || x.title === mvuApp.上衣款式 || x.title === `${mvuApp.上衣款式}（EJS抽选）`))
    || null;
  if (matchedItem) {
    return composeOutfitNaiPrompt(charObj, matchedItem, damageStage);
  }
  const fakeItem = mvuApp ? {
    title: mvuApp.上衣款式 || charObj?.outfit || '日常穿搭',
    top: mvuApp.上衣款式 || '',
    desc: `上衣:${mvuApp.上衣款式 || ''} 丝袜:${mvuApp.丝袜颜色 || ''}${mvuApp.丝袜款型 || ''}(${mvuApp.丝袜材质质感 || ''}) 手套:${mvuApp.手套颜色 || ''}${mvuApp.手套款型 || ''} 高跟:${mvuApp.高跟款式 || ''} 内衣:${mvuApp.内裤款式 || ''}`,
    tags: []
  } : {
    title: charObj?.outfit || '日常穿搭',
    desc: charObj?.outfit || '',
    tags: []
  };
  return composeOutfitNaiPrompt(charObj, fakeItem, damageStage);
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
  const closetScope = ui.wardrobeClosetScope || 'all'; // 'char' | 'all'
  const filterStyle = ui.wardrobeStyle || '全部';
  const search = String(ui.wardrobeSearch || '').trim().toLowerCase();
  const triMap = ui.wardrobeTri || {};
  const charClosetCount = targetName ? items.filter(it => isItemInCharCloset(it, targetName, mvuApp)).length : 0;
  const filteredItems = items.filter(it => {
    if (closetScope === 'char' && targetName && !isItemInCharCloset(it, targetName, mvuApp)) return false;
    if (filterStyle !== '全部' && it.style !== filterStyle && it.zone !== filterStyle && it.category !== filterStyle) return false;
    if (search && !`${it.title} ${it.desc} ${(it.tags || []).join(' ')} ${it.category || ''}`.toLowerCase().includes(search)) return false;
    if (!matchesWardrobeTriState(it, triMap, targetName)) return false;
    return true;
  });
  const limit = search ? filteredItems.length : (Number(ui.wardrobeLimit) || 40);
  const shownItems = filteredItems.slice(0, limit);
  const editingItem = ui.wardrobeEditId ? (items.find(x => x.id === ui.wardrobeEditId) || null) : null;
  const stNow = loadPhoneState();
  const mixSlots = stNow.wardrobeMixSlots || {};
  const mixPreview = composeMixMatchSummary(mixSlots, items, targetChar, ui.wardrobePreviewWithDamage ? curDamage : 0);
  const curOutfitPrompt = buildCharacterCurrentOutfitPrompt(targetChar, mvuApp, ui.wardrobePreviewWithDamage ? curDamage : 0);
  const mixImgUrl = stNow.wardrobeMixPreviewImgId ? getCachedImageUrl(stNow.wardrobeMixPreviewImgId) : '';
  const draft = ui.wardrobeDraftForm || null;
  const draftImgUrl = ui.wardrobeDraftImgId ? getCachedImageUrl(ui.wardrobeDraftImgId) : '';
  const fId = draft ? draft.id : (editingItem?.id || '');
  const fTitle = draft ? draft.title : (editingItem?.title || '');
  const fStyle = draft ? draft.style : (editingItem?.style || '都会系');
  const fZone = draft ? draft.zone : (editingItem?.zone || '日常');
  const fSilk = draft ? draft.silkType : (editingItem?.silkType || '超薄油亮连裤袜');
  const fSilkCol = draft ? draft.silkColor : (editingItem?.silkColor || '纯黑');
  const fGloves = draft ? draft.gloves : (editingItem?.gloves || '真丝及肘长手套');
  const fShoes = draft ? draft.shoes : (editingItem?.shoes || '尖头细高跟');
  const fPanty = draft ? draft.panty : (editingItem?.panty || '半透蕾丝T字内裤');
  const fDesc = draft ? draft.desc : (editingItem?.desc || '');
  const fNai = draft ? draft.naiTags : (editingItem?.naiTags || '');
  const draftFullPrompt = composeOutfitNaiPrompt(targetChar, {
    title: fTitle || '定制套装',
    desc: fDesc,
    silkType: fSilk,
    silkColor: fSilkCol,
    gloves: fGloves,
    shoes: fShoes,
    panty: fPanty,
    naiTags: fNai ? sanitizeNai45Tags(fNai) : ''
  }, 0);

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
    ['live', `直播(${filterCharactersByBucket(allChars, 'live').length})`],
    ['bounty', `悬赏(${filterCharactersByBucket(allChars, 'bounty').length})`],
    ['intel', `情报(${filterCharactersByBucket(allChars, 'intel').length})`]
  ];

  const renderOutfitImageBox = (it, forChar = '') => {
    const cn = String(forChar || '').trim();
    const imgs = getItemImages(it, cn);
    const activeIdx = cn
      ? Math.max(0, Math.min(imgs.length - 1, Number(it?.charImgs?.[cn]?.activeImgIdx) || 0))
      : Math.max(0, Math.min(imgs.length - 1, Number(it.activeImgIdx) || 0));
    const curId = imgs[activeIdx] || '';
    const url = curId ? getCachedImageUrl(curId) : '';
    const ownerTag = cn ? `【${esc(cn)}】专属穿戴图` : '通用图库';
    return `
      <div class="dp-kv" style="margin:6px 0 8px;padding:7px;background:#0a0c13">
        ${url ? `
          <div style="display:flex;align-items:center;gap:10px">
            <img src="${url}" alt="${esc(it.title)}" style="width:74px;height:98px;object-fit:cover;border-radius:10px;border:1px solid rgba(244,114,182,0.4);flex:0 0 auto;cursor:pointer" data-act="open-lightbox" data-gallery="wardrobe" data-char="${esc(cn)}" data-outfit-id="${esc(it.id)}" data-img-id="${esc(curId)}">
            <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:5px">
              <div class="dp-sub" style="color:#fbcfe8;font-weight:700">${ownerTag} ${activeIdx + 1} / ${imgs.length}</div>
              <div class="dp-row" style="gap:4px">
                ${imgs.length > 1 ? `<button class="dp-btn sm" data-act="wd-img-prev" data-id="${esc(it.id)}" data-char="${esc(cn)}">◀ 上一张</button><button class="dp-btn sm" data-act="wd-img-next" data-id="${esc(it.id)}" data-char="${esc(cn)}">下一张 ▶</button>` : ''}
                ${imgs.length > 1 && activeIdx > 0 ? `<button class="dp-btn gold sm" data-act="wd-img-cover" data-id="${esc(it.id)}" data-char="${esc(cn)}">设为封面</button>` : ''}
              </div>
              <div class="dp-row" style="gap:4px">
                <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="wardrobe-item" data-id="${esc(it.id)}" data-char="${esc(cn)}">${ico('vault')}相册添专属图</button>
                <button class="dp-btn danger sm" data-act="wd-img-del" data-id="${esc(it.id)}" data-char="${esc(cn)}">${ico('trash')}移除此图</button>
              </div>
            </div>
          </div>
        ` : `
          <div class="dp-row" style="justify-content:space-between">
            <span class="dp-sub">${cn ? `【${esc(cn)}】穿这套暂无专属图（各角色独立隔离，不会混用别人的试穿图）` : '此服装暂无预览图'}</span>
            <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="wardrobe-item" data-id="${esc(it.id)}" data-char="${esc(cn)}">${ico('vault')}从相册选图</button>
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
            ${targetChar.faceHair ? `<div style="margin-top:3px"><b>五官肌发：</b>${esc(targetChar.faceHair)}</div>` : ''}
            <div style="margin-top:4px;font-family:monospace;font-size:10px;color:#bae6fd"><b>内置角色锚点词：</b>${esc(targetChar.naiPrompt || '')}</div>
            <div class="dp-row" style="margin-top:6px;gap:5px">
              <button class="dp-btn ${ui.wdEditChar ? 'gold' : ''} sm" data-act="wd-toggle-edit-char">${ico('edit')}${ui.wdEditChar ? '收起角色编辑' : '编辑角色介绍与锚点词'}</button>
              <button class="dp-btn sm" data-act="wd-toggle-cur-prompt">${ui.wdShowCurPrompt ? '收起生图提示词' : `${ico('eye')}显示当前穿搭完整生图词`}</button>
              <button class="dp-btn sm" data-act="copy-text" data-text="${esc(curOutfitPrompt)}">${ico('copy')}复制生图词</button>
            </div>
            ${ui.wdEditChar ? `
              <div class="dp-kv" style="margin-top:8px;border-color:rgba(251,191,36,0.42);background:rgba(251,191,36,0.05)">
                <div class="dp-sub" style="color:#fde68a;font-weight:700;margin-bottom:6px">编辑【${esc(targetChar.name)}】角色介绍与内置角色锚点词（保存后全局同步档案库与生图）</div>
                <div class="dp-grid-2" style="gap:6px">
                  <div class="dp-field" style="margin:0"><span class="dp-label">身份 / 职业</span><input class="dp-input" id="dp-wd-ed-role" value="${esc(targetChar.role || '')}"></div>
                  <div class="dp-field" style="margin:0"><span class="dp-label">身材体型</span><input class="dp-input" id="dp-wd-ed-body" value="${esc(targetChar.body || '')}"></div>
                </div>
                <div class="dp-field" style="margin-top:6px"><span class="dp-label">五官肌发与记忆点</span><textarea class="dp-textarea" id="dp-wd-ed-face" rows="2" style="min-height:48px">${esc(targetChar.faceHair || '')}</textarea></div>
                <div class="dp-field" style="margin-top:6px"><span class="dp-label">性格 / 隐秘弱点</span><input class="dp-input" id="dp-wd-ed-pers" value="${esc(targetChar.personality || '')}" placeholder="性格设定"></div>
                <div class="dp-field" style="margin-top:6px"><span class="dp-label">穿搭着装简介</span><input class="dp-input" id="dp-wd-ed-outfit" value="${esc(targetChar.outfit || '')}"></div>
                <div class="dp-field" style="margin-top:6px">
                  <div class="dp-row" style="justify-content:space-between;align-items:center;margin-bottom:4px">
                    <span class="dp-label" style="margin:0">内置角色锚点生图提示词（NAI V4.5）</span>
                    <button class="dp-btn gold sm" style="padding:2px 7px;font-size:10px" data-act="wd-recalc-anchor-nai" data-name="${esc(targetChar.name)}">${ico('refresh')}本地重算</button>
                  </div>
                  <textarea class="dp-textarea" id="dp-wd-ed-anchor-nai" rows="3" style="min-height:68px;font-family:monospace;font-size:11px;color:#bae6fd">${esc(targetChar.naiPrompt || '')}</textarea>
                </div>
                <div class="dp-row" style="margin-top:7px;gap:6px">
                  <button class="dp-btn emerald sm" data-act="wd-save-char-meta" data-name="${esc(targetChar.name)}">${ico('check')}保存介绍与锚点词</button>
                  <button class="dp-btn gold sm" data-act="wd-save-char-meta-mvu" data-name="${esc(targetChar.name)}">${ico('refresh')}保存并同步 MVU</button>
                  <button class="dp-btn sm" data-act="wd-toggle-edit-char">取消</button>
                </div>
              </div>
            ` : ''}
            ${ui.wdShowCurPrompt ? `
              <div style="margin-top:6px">
                <textarea class="dp-textarea" id="dp-wd-cur-prompt-box" style="min-height:76px;font-family:monospace;font-size:10.5px;color:#e0f2fe">${esc(curOutfitPrompt)}</textarea>
                <div class="dp-row" style="margin-top:5px;gap:5px">
                  <button class="dp-btn gold sm" data-act="wd-recalc-cur-nai" data-name="${esc(targetName)}">${ico('refresh')}本地重算</button>
                  <button class="dp-btn gold sm" data-act="wd-api-rewrite-cur-nai" data-name="${esc(targetName)}">${ico('spark')}API按人设+穿搭重写N5词</button>
                  <button class="dp-btn primary sm" data-act="wd-gen-custom-nai" data-name="${esc(targetName)}" data-from-id="dp-wd-cur-prompt-box">${ico('image')}按此提示词立即生图</button>
                  <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-wd-cur-prompt-box">${ico('copy')}复制</button>
                </div>
              </div>
            ` : ''}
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
            <div class="dp-kv" style="margin-top:8px;max-height:175px;overflow-y:auto">
              <b style="color:#fde68a">MVU 角色双区衣柜（${mvuWardrobeArr.length}/8 套）：</b>
              ${mvuWardrobeArr.map((line, idx) => `
                <div class="dp-row" style="margin-top:4px;gap:6px;justify-content:space-between;align-items:flex-start;border-top:1px dashed rgba(255,255,255,0.08);padding-top:4px">
                  <div style="font-size:11px;flex:1;min-width:0;word-break:break-word">• ${esc(line)}</div>
                  <button class="dp-btn danger sm" style="flex:0 0 auto;padding:2px 7px;font-size:10px" data-act="wd-mvu-del" data-name="${esc(targetName)}" data-idx="${idx}">删</button>
                </div>
              `).join('')}
            </div>` : ''}
        ` : `<div class="dp-empty">暂无可选角色，请先从档案库或世界书加载角色</div>`}
      </div>
    ` : ''}

    ${tab === 'dress' ? `
      <div class="dp-card">
        <div class="dp-card-head" style="margin-bottom:6px">
          <div class="dp-card-title">② 【${esc(targetName || '角色')}】的独立衣柜与穿搭库</div>
          <span class="dp-sub">当前显示 ${filteredItems.length}/${items.length} 套</span>
        </div>
        <div class="dp-tabs" style="margin-bottom:8px">
          <button class="dp-tab ${closetScope === 'char' ? 'active' : ''}" data-act="wd-closet-scope" data-val="char">${ico('wardrobe')} 仅看【${esc(targetName ? targetName.slice(-3) : '她')}】专属衣柜 (${charClosetCount})</button>
          <button class="dp-tab ${closetScope === 'all' ? 'active' : ''}" data-act="wd-closet-scope" data-val="all">${ico('bag')} 全部服装款式库 (${items.length})</button>
        </div>
        <div class="dp-sub" style="margin-bottom:7px;font-size:10.5px;color:#a7f3d0">✓ 独立隔离模式：每套服装的生图与绑定图均按<b>当前选中角色</b>单独保存，切到别的女孩时只看她自己的试穿图，绝不串图！</div>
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

      ${shownItems.length === 0 ? `<div class="dp-empty">${closetScope === 'char' ? `【${esc(targetName)}】的专属衣柜里还没有收录套装<br>请切到「全部服装款式库」为她穿上、生图或点「收入专属衣柜」即可！` : '暂无符合筛选条件的服装'}</div>` : shownItems.map(it => {
        const canSplit = parseBracketParts(it.desc || '').length >= 2;
        const showPrompt = !!(ui.wdShowPromptMap && ui.wdShowPromptMap[it.id]);
        const fullPrompt = showPrompt ? composeOutfitNaiPrompt(targetChar, it, ui.wardrobePreviewWithDamage ? curDamage : 0) : '';
        const inCharCloset = targetName ? isItemInCharCloset(it, targetName, mvuApp) : false;
        return `
        <div class="dp-card">
          <div class="dp-row" style="gap:5px;margin-bottom:4px">
            <span class="dp-badge rose">${esc(it.style || '都会系')}</span>
            <span class="dp-badge gold">${esc(it.zone || '日常')}</span>
            ${it.category ? `<span class="dp-badge cyan">${esc(it.category)}</span>` : ''}
            ${inCharCloset ? `<span class="dp-badge emerald">✓ ${esc(targetName.slice(-2))}衣柜</span>` : ''}
            ${inferItemSlot(it) !== 'outfit' ? `<span class="dp-badge emerald">${esc(WARDROBE_SLOTS.find(s => s.key === inferItemSlot(it))?.label || '单品')}</span>` : ''}
          </div>
          <div class="dp-card-title">${esc(it.title)}</div>
          <div class="dp-sub" style="margin-top:2px">${esc(it.silkColor || '')}${esc(it.silkType || '')} · ${esc(it.glovesColor || '')}${esc(it.gloves || '')} · ${it.heelCm || 10}cm高跟</div>
          ${renderOutfitImageBox(it, targetName)}
          <div class="dp-body-txt" style="margin:6px 0 8px;font-size:12px">${esc(it.desc || '')}</div>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn emerald sm" data-act="wd-equip" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${ico('wardrobe')}给${esc(targetName ? targetName.slice(-2) : '她')}穿上</button>
            ${targetName ? `<button class="dp-btn sm" data-act="${inCharCloset ? 'wd-closet-remove' : 'wd-closet-add'}" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${inCharCloset ? '移出她衣柜' : '+收入她衣柜'}</button>` : ''}
            <button class="dp-btn primary sm" data-act="wd-preview-nai" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${ico('image')}生图预览</button>
            <button class="dp-btn gold sm" data-act="wd-multiview-item" data-id="${esc(it.id)}" data-name="${esc(targetName)}">多视角3图</button>
            ${canSplit ? `<button class="dp-btn sm" data-act="wd-split-parts" data-id="${esc(it.id)}">拆为单品</button>` : ''}
            <button class="dp-btn sm" data-act="wd-toggle-item-prompt" data-id="${esc(it.id)}">${showPrompt ? '收起词' : `${ico('eye')}显示词`}</button>
            <button class="dp-btn sm" data-act="wd-copy-nai" data-id="${esc(it.id)}" data-name="${esc(targetName)}">${ico('copy')}复制词</button>
          </div>
          ${showPrompt ? `
            <div class="dp-kv" style="margin-top:6px;background:#0a0d16">
              <div class="dp-sub" style="color:#7dd3fc;margin-bottom:3px">完整 NAI 4.5 生图提示词（可直接修改后生图）：</div>
              <textarea class="dp-textarea" id="dp-wd-item-prompt-${esc(it.id)}" style="min-height:70px;font-family:monospace;font-size:10.5px;color:#e0f2fe">${esc(fullPrompt)}</textarea>
              <div class="dp-row" style="margin-top:5px;gap:5px">
                <button class="dp-btn gold sm" data-act="wd-recalc-item-nai" data-name="${esc(targetName)}" data-id="${esc(it.id)}">${ico('refresh')}本地重算</button>
                <button class="dp-btn primary sm" data-act="wd-gen-custom-nai" data-name="${esc(targetName)}" data-id="${esc(it.id)}" data-from-id="dp-wd-item-prompt-${esc(it.id)}">${ico('image')}按此词生图并绑定此套装</button>
                <button class="dp-btn gold sm" data-act="wd-ai-retag" data-id="${esc(it.id)}">${ico('spark')}AI精译服装Tag</button>
                <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-wd-item-prompt-${esc(it.id)}">${ico('copy')}复制</button>
              </div>
            </div>
          ` : ''}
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
            <div class="dp-sub">自动从全部套装精准拆取对应部位（绝不把整套连衣裙混进外套/内衣/袜品），跨套装拼装并直接显示生图！</div>
          </div>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn gold sm" data-act="wd-mix-random">${ico('spark')}随机混搭</button>
            <button class="dp-btn sm" data-act="wd-mix-clear">清空槽位</button>
          </div>
        </div>

        ${mixImgUrl ? `
          <div class="dp-kv" style="margin-bottom:8px;padding:8px;background:#0a0d16;border-color:rgba(244,114,182,0.4)">
            <div style="display:flex;align-items:center;gap:10px">
              <img src="${mixImgUrl}" alt="混搭预览" style="width:92px;height:124px;object-fit:cover;border-radius:10px;border:1px solid rgba(244,114,182,0.5);flex:0 0 auto;cursor:pointer" data-act="open-lightbox" data-img-id="${esc(stNow.wardrobeMixPreviewImgId)}" data-char="${esc(stNow.wardrobeMixPreviewTarget || targetName)}">
              <div style="min-width:0;flex:1">
                <div class="dp-card-title" style="color:#fbcfe8">最新混搭生图预览（点击大图）</div>
                <div class="dp-sub" style="margin-top:3px">点击下方「保存为新套装」将自动把这张预览图绑定为新套装封面。</div>
                <div class="dp-row" style="margin-top:6px;gap:5px">
                  <button class="dp-btn gold sm" data-act="wd-mix-save">保存套装(带此图)</button>
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <div class="dp-grid-2">
          ${WARDROBE_SLOTS.map(slot => {
            const curId = mixSlots[slot.key] || '';
            const candidates = buildMixSlotCandidates(slot.key, items);
            return `
              <div class="dp-field">
                <span class="dp-label">${esc(slot.label)}（${candidates.length}可选）</span>
                <select class="dp-select dp-wd-mix-sel" data-slot="${esc(slot.key)}">
                  <option value="">（留空不穿）</option>
                  ${candidates.map(c => `<option value="${esc(c.value)}" ${c.value === curId ? 'selected' : ''}>${esc(c.label.slice(0, 26))}</option>`).join('')}
                </select>
              </div>
            `;
          }).join('')}
        </div>

        <div class="dp-kv" style="margin-top:6px">
          <div><b>当前混搭合成（${mixPreview.pickedCount} 个部位）：</b>${esc(mixPreview.zhSummary || '尚未选择任何部位单品')}</div>
          <div style="margin-top:6px">
            <div class="dp-sub" style="color:#7dd3fc;margin-bottom:3px"><b>合成 NAI 4.5 提示词（可直接微调或复制）：</b></div>
            <textarea class="dp-textarea" id="dp-wd-mix-prompt-box" style="min-height:68px;font-family:monospace;font-size:10.5px;color:#bae6fd">${esc(mixPreview.naiPrompt)}</textarea>
          </div>
        </div>

        <div class="dp-row" style="margin-top:8px;gap:6px">
          <button class="dp-btn emerald sm" data-act="wd-mix-equip" data-name="${esc(targetName)}">${ico('wardrobe')}混搭穿到${esc(targetName ? targetName.slice(-2) : '她')}身上</button>
          <button class="dp-btn gold sm" data-act="wd-recalc-mix-nai" data-name="${esc(targetName)}">${ico('refresh')}本地重算</button>
          <button class="dp-btn primary sm" data-act="wd-mix-preview" data-name="${esc(targetName)}">${ico('image')}混搭生图</button>
          <button class="dp-btn gold sm" data-act="wd-mix-save">保存为新套装</button>
          <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-wd-mix-prompt-box">${ico('copy')}复制混搭词</button>
        </div>

        ${mixImgUrl ? `
          <div class="dp-kv" style="margin-top:8px;padding:8px;background:#0a0d16;border-color:rgba(244,114,182,0.5)">
            <div style="display:flex;align-items:center;gap:10px">
              <img src="${mixImgUrl}" alt="混搭成图" style="width:104px;height:138px;object-fit:cover;border-radius:10px;border:1px solid rgba(244,114,182,0.55);flex:0 0 auto;cursor:pointer" data-act="open-lightbox" data-img-id="${esc(stNow.wardrobeMixPreviewImgId)}" data-char="${esc(stNow.wardrobeMixPreviewTarget || targetName)}">
              <div style="min-width:0;flex:1">
                <div class="dp-card-title" style="color:#fbcfe8">混搭实时生图结果（点击查看大图）</div>
                <div class="dp-sub" style="margin-top:3px">已显示在本混搭台界面。点击「保存为新套装」将自动附带这张封面图。</div>
                <div class="dp-row" style="margin-top:6px;gap:5px">
                  <button class="dp-btn gold sm" data-act="wd-mix-save">保存套装(带此图)</button>
                  <button class="dp-btn danger sm" data-act="wd-mix-clear-img">清除预览图</button>
                </div>
              </div>
            </div>
          </div>
        ` : ''}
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
          <button class="dp-btn gold sm" data-act="wd-retranslate-all">${ico('refresh')}重译全部服装词 (${items.length})</button>
          <button class="dp-btn primary sm" data-act="wd-batch-img" data-name="${esc(targetName)}">为【${esc(targetName ? targetName.slice(-2) : '她')}】批量补全缺图 (最多8套 · 缺${items.filter(x => !getItemImages(x, targetName).length).length})</button>
        </div>
      </div>

      ${items.slice(0, Number(ui.wardrobeLimit) || 40).map(it => {
        const canSplit = parseBracketParts(it.desc || '').length >= 2;
        const showPrompt = !!(ui.wdShowPromptMap && ui.wdShowPromptMap[it.id]);
        const fullPrompt = showPrompt ? composeOutfitNaiPrompt(targetChar, it, ui.wardrobePreviewWithDamage ? curDamage : 0) : '';
        return `
        <div class="dp-card">
          <div class="dp-card-head">
            <div style="min-width:0;flex:1">
              <div class="dp-card-title">${esc(it.title)}</div>
              <div class="dp-sub">${esc(it.style || '都会系')} · ${esc(it.zone || '日常')} · ${(it.tags || []).map(t => '#' + esc(t)).join(' ')}</div>
            </div>
            <div class="dp-row" style="gap:5px;flex:0 0 auto">
              ${canSplit ? `<button class="dp-btn sm" data-act="wd-split-parts" data-id="${esc(it.id)}">拆分</button>` : ''}
              <button class="dp-btn sm" data-act="wd-toggle-item-prompt" data-id="${esc(it.id)}">${showPrompt ? '收起词' : `${ico('eye')}提示词`}</button>
              <button class="dp-btn sm" data-act="wd-edit-item" data-id="${esc(it.id)}">编辑</button>
              <button class="dp-btn danger sm" data-act="wd-del-item" data-id="${esc(it.id)}">${ico('trash')}</button>
            </div>
          </div>
          ${renderOutfitImageBox(it, targetName)}
          <div class="dp-sub" style="margin-top:5px">${esc((it.desc || '').slice(0, 140))}</div>
          <div class="dp-sub" style="margin-top:4px;font-family:monospace;color:#bae6fd;font-size:10.5px">${esc(it.naiTags || '')}</div>
          ${showPrompt ? `
            <div class="dp-kv" style="margin-top:6px;background:#0a0d16">
              <div class="dp-sub" style="color:#7dd3fc;margin-bottom:3px">完整 NAI 4.5 生图提示词：</div>
              <textarea class="dp-textarea" id="dp-wd-item-prompt-${esc(it.id)}" style="min-height:66px;font-family:monospace;font-size:10.5px;color:#e0f2fe">${esc(fullPrompt)}</textarea>
              <div class="dp-row" style="margin-top:5px;gap:5px">
                <button class="dp-btn primary sm" data-act="wd-gen-custom-nai" data-name="${esc(targetName)}" data-id="${esc(it.id)}" data-from-id="dp-wd-item-prompt-${esc(it.id)}">${ico('image')}按此词生图并绑定</button>
                <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-wd-item-prompt-${esc(it.id)}">${ico('copy')}复制</button>
              </div>
            </div>
          ` : ''}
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
        <div class="dp-card-title" style="margin-bottom:8px">${editingItem ? `编辑服装：${esc(editingItem.title)}` : '手动添加 / 词库快速拼装新服装'}</div>
        <input type="hidden" id="dp-wd-f-id" value="${esc(fId)}">
        <div class="dp-field"><span class="dp-label">服装名称</span><input class="dp-input" id="dp-wd-f-title" value="${esc(fTitle)}" placeholder="如：绯红高开衩丝绒旗袍（点下方词库+服装可自动填入）"></div>
        <div class="dp-grid-2">
          <div class="dp-field">
            <span class="dp-label">着装风格</span>
            <select class="dp-select" id="dp-wd-f-style">
              ${['都会系', '和风系', '古风系', '夜场私密'].map(s => `<option value="${s}" ${fStyle === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="dp-field">
            <span class="dp-label">双区归属</span>
            <select class="dp-select" id="dp-wd-f-zone">
              ${['日常', '藏品'].map(z => `<option value="${z}" ${fZone === z ? 'selected' : ''}>${z}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">丝袜款型</span><input class="dp-input" id="dp-wd-f-silk" value="${esc(fSilk)}"></div>
          <div class="dp-field"><span class="dp-label">丝袜颜色</span><input class="dp-input" id="dp-wd-f-silkcol" value="${esc(fSilkCol)}"></div>
        </div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">长手套款式</span><input class="dp-input" id="dp-wd-f-gloves" value="${esc(fGloves)}"></div>
          <div class="dp-field"><span class="dp-label">高跟鞋与跟高cm</span><input class="dp-input" id="dp-wd-f-shoes" value="${esc(fShoes)}"></div>
        </div>
        <div class="dp-field"><span class="dp-label">外搭与内裤（或留空默认）</span><input class="dp-input" id="dp-wd-f-panty" value="${esc(fPanty)}"></div>
        <div class="dp-field"><span class="dp-label">中文细节描述（内置词库会自动生成【上装/连身】【袜履】【材质】描述）</span><textarea class="dp-textarea" id="dp-wd-f-desc" style="min-height:82px">${esc(fDesc)}</textarea></div>
        <div class="dp-field">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:3px">
            <span class="dp-label" style="margin:0">NovelAI V4.5 (N5) 英文服装标签（含袜履/手套/高跟/内裤）</span>
            <div class="dp-row" style="gap:4px">
              <button type="button" class="dp-btn gold sm" style="padding:2px 7px;font-size:10px" data-act="wd-draft-ai-retag">${ico('spark')}AI精译描述</button>
              <button type="button" class="dp-btn sm" style="padding:2px 7px;font-size:10px" data-act="wd-draft-sync-nai">${ico('refresh')}同步袜履/配件</button>
            </div>
          </div>
          <textarea class="dp-textarea" id="dp-wd-f-nai" style="min-height:68px;font-family:monospace;font-size:11px">${esc(fNai)}</textarea>
        </div>
        ${renderPromptLabHtml({ targetId: 'dp-wd-f-nai', poseSys: ui.labPoseSys, outfitCat: ui.labOutfitCat, forWardrobe: true })}

        <div class="dp-kv" style="margin-top:8px;background:#0a0d16">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:4px">
            <b style="color:#fbcfe8">保存前先看生图效果 / 完整提示词预览</b>
            <button type="button" class="dp-btn sm" data-act="wd-draft-toggle-prompt">${ui.wdDraftShowPrompt ? '收起完整词' : `${ico('eye')}显示完整生图词`}</button>
          </div>
          <div class="dp-field" style="margin-bottom:6px">
            <span class="dp-label">试穿模特角色（决定人种/发色/身材锚点，可选）</span>
            <select class="dp-select" id="dp-wd-draft-char">
              <option value="">-- 通用成人女性模特 --</option>
              ${allChars.slice(0, 60).map(c => `<option value="${esc(c.name)}" ${c.name === targetName ? 'selected' : ''}>${esc(c.name)} · ${esc((c.rank || c.role || '').slice(0, 14))}</option>`).join('')}
            </select>
          </div>
          ${ui.wdDraftShowPrompt ? `
            <textarea class="dp-textarea" id="dp-wd-draft-full-prompt" style="min-height:68px;font-family:monospace;font-size:10.5px;color:#e0f2fe;margin-bottom:6px">${esc(draftFullPrompt)}</textarea>
          ` : ''}
          ${draftImgUrl ? `
            <div style="display:flex;align-items:center;gap:10px;margin:6px 0">
              <img src="${draftImgUrl}" alt="草稿预览" style="width:86px;height:114px;object-fit:cover;border-radius:10px;border:1px solid rgba(244,114,182,0.5);cursor:pointer" data-act="open-lightbox" data-img-id="${esc(ui.wardrobeDraftImgId)}">
              <div style="flex:1;min-width:0">
                <div class="dp-sub" style="color:#a7f3d0;font-weight:700">预览图已就绪！点击「保存服装到衣柜」会自动把此图绑定为该套装封面。</div>
                <button type="button" class="dp-btn danger sm" style="margin-top:5px" data-act="wd-draft-clear-img">放弃此预览图</button>
              </div>
            </div>
          ` : ''}
          <div class="dp-row" style="gap:6px">
            <button type="button" class="dp-btn primary sm" data-act="wd-draft-preview">${ico('image')}保存前先生成预览图</button>
            ${ui.wdDraftShowPrompt ? `<button type="button" class="dp-btn sm" data-act="copy-text" data-from-id="dp-wd-draft-full-prompt">${ico('copy')}复制完整词</button>` : ''}
          </div>
        </div>

        <div class="dp-row" style="margin-top:8px">
          <button class="dp-btn emerald full" data-act="wd-save-item">保存服装到衣柜${draftImgUrl ? '（自动附带预览图）' : ''}</button>
          ${(editingItem || draft) ? `<button class="dp-btn sm" data-act="wd-cancel-edit">取消/清空</button>` : ''}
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
  addItemToCharCloset(targetName, itemId);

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
      m.外观.外搭轻薄真丝开衫材质 = (it.outer && it.outer !== '无') ? it.outer : '无';
      if ('衣着' in m) m.衣着 = `${it.title}（${it.outer && it.outer !== '无' ? `外搭:${it.outer}，` : ''}${it.silkColor || ''}${it.silkType || ''}，${it.gloves || ''}，${it.shoes || ''}）`;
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

  const stPre = loadPhoneState();
  const prevOv = (stPre.characterArchive?.[targetName]?.userOverrides && typeof stPre.characterArchive[targetName].userOverrides === 'object')
    ? stPre.characterArchive[targetName].userOverrides
    : null;
  upsertCharacterArchive({
    name: targetName,
    equippedItemId: it.id,
    outfit: `${it.title}｜${it.silkColor || ''}${it.silkType || ''}｜${it.gloves || ''}｜${it.shoes || ''}`,
    naiPrompt: nextPrompt,
    ...(prevOv ? { userOverrides: { ...prevOv, naiPrompt: nextPrompt } } : {})
  });
  await syncCharacterNaiEverywhere(targetName, nextPrompt, { asOverride: !!prevOv, skipLiveRooms: true });

  pushPendingMainEvent(`衣柜更衣·${targetName}`, `主角亲自为【${targetName}】挑选并换上了【${it.title}】（${it.style}，${it.silkColor || ''}${it.silkType || ''}，配${it.gloves || '长手套'}与${it.heelCm || 10}cm高跟）。`);
  return { wroteMvu, item: it, naiPrompt: nextPrompt };
}

export async function removeMvuWardrobeEntry(targetName, idx) {
  if (!targetName) throw new Error('请先选择角色');
  const i = Number(idx);
  let removedLine = '';
  await writeMvuVars((d) => {
    const m = d.魔导士?.[targetName];
    if (!m?.外观 || !Array.isArray(m.外观.衣柜)) return;
    if (i >= 0 && i < m.外观.衣柜.length) {
      removedLine = String(m.外观.衣柜[i] || '');
      m.外观.衣柜.splice(i, 1);
    }
  });
  return removedLine;
}

export async function removeOutfitFromAllMvuWardrobes(itemTitle) {
  const cleanTitle = String(itemTitle || '').trim();
  if (!cleanTitle) return 0;
  let removedCount = 0;
  try {
    const sd = readMvuVars().stat_data;
    if (!sd?.魔导士) return 0;
    const hasMatch = Object.values(sd.魔导士).some(m => Array.isArray(m?.外观?.衣柜) && m.外观.衣柜.some(line => String(line).includes(cleanTitle)));
    if (!hasMatch) return 0;
    await writeMvuVars((d) => {
      for (const m of Object.values(d.魔导士 || {})) {
        if (m?.外观 && Array.isArray(m.外观.衣柜)) {
          const before = m.外观.衣柜.length;
          m.外观.衣柜 = m.外观.衣柜.filter(line => !String(line).includes(cleanTitle));
          removedCount += Math.max(0, before - m.外观.衣柜.length);
        }
      }
    });
  } catch {}
  return removedCount;
}

export async function previewCustomNaiPrompt(targetName, rawPrompt, itemId = '') {
  const clean = sanitizeNai45Tags(rawPrompt || '');
  if (!clean) throw new Error('提示词不能为空');
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  const prompt = applyRaceWeightsToPrompt(clean, `${ch?.raceLabel || ''} ${ch?.faceHair || ''}`, ch?.name || '');
  const rec = await generateViaChatu8(prompt, { target: targetName || '穿搭定制', tag: '自定义提示词生图' });
  if (rec && rec.id) {
    if (itemId) attachImageToOutfit(itemId, rec.id, true, targetName || '');
    if (targetName) saveCharacterMedia(targetName, rec.id, false);
  }
  return { rec, prompt };
}

export async function previewDraftOutfitNai(targetName, draftObj) {
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  const fakeItem = {
    title: draftObj?.title || '定制新套装',
    desc: draftObj?.desc || '',
    silkType: draftObj?.silkType || '',
    silkColor: draftObj?.silkColor || '',
    gloves: draftObj?.gloves || '',
    shoes: draftObj?.shoes || '',
    panty: draftObj?.panty || '',
    naiTags: draftObj?.naiTags ? sanitizeNai45Tags(draftObj.naiTags) : ''
  };
  const prompt = composeOutfitNaiPrompt(ch, fakeItem, 0);
  const rec = await generateViaChatu8(prompt, { target: targetName || fakeItem.title, tag: '添置草稿预览' });
  if (rec && rec.id && targetName) saveCharacterMedia(targetName, rec.id, false);
  return { rec, prompt };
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
  const rawDetail = String(sk.topDetail || '');
  const naiRefMatch = rawDetail.match(/[｜|]?\s*NAI参考[:：]\s*([^）)\n]+)/i);
  const worldbookNaiRef = naiRefMatch ? sanitizeNai45Tags(naiRefMatch[1]) : '';
  const detailText = rawDetail.replace(/[｜|]?\s*NAI参考[:：][^）)\n]+/gi, '').trim();
  const parsedOuter = parseBracketParts(detailText).find(p => p.slot === 'outer');
  const outerStr = parsedOuter ? parsedOuter.text.slice(0, 36) : '无';
  const hasExplicitSocks = /丝袜|连裤袜|长筒袜/.test(detailText);
  const extraPartsNai = chineseOutfitToNaiTags('', `${hasExplicitSocks ? '' : `${silkCol}${silkDen}${silkType}`} ${gloves} ${shoes}(${heelCm}cm) ${panty}`, []);
  const computedNai = worldbookNaiRef
    ? sanitizeNai45Tags([worldbookNaiRef, extraPartsNai].filter(Boolean).join(', '))
    : chineseOutfitToNaiTags(top, `${detailText}｜配套：${hasExplicitSocks ? '' : `${silkCol}${silkDen}${silkType}、`}${gloves}、${shoes}(${heelCm}cm)、${panty}`, [`${silkCol}${silkType}`, gloves, shoes]);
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
    outer: outerStr,
    panty,
    desc: detailText
      ? `${detailText}｜配套：${silkCol}${silkDen}${silkType}、${gloves}、${shoes}(${heelCm}cm)、${panty}。`
      : `${sk.outfit || `上衣:${top} · 丝袜:${silkCol}${silkDen}${silkType} · 长手套:${gloves} · 鞋:${shoes}(${heelCm}cm)`}。严格遵循禁胸罩高导魔极薄半透剪裁，配长手套与高跟。`,
    tags: ['EJS随机', `${silkCol}${silkType}`],
    naiTags: computedNai,
    tagGenVer: OUTFIT_TAG_GEN_VER,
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
    attachImageToOutfit(it.id, rec.id, true, targetName || '');
    if (targetName) saveCharacterMedia(targetName, rec.id, false);
  }
  return { rec, prompt };
}

export async function aiTranslateOutfitToNaiTags(title = '', desc = '', extra = '') {
  const sys = `你是 NovelAI V4.5 (Danbooru) 服装词条精确翻译专家。
请严格根据输入中文服装描述，翻译为精准、无多余脑补、全小写逗号分隔的 Danbooru 英文服装标签！
铁律：
1. 只输出服装、颜色、材质、剪裁、袜履、手套、配饰英文标签（不要输出 1girl, solo, masterpiece, 发色、瞳色或背景词）。
2. 每件单品必须准确带上自身颜色和材质（例如：近黑色哑光超短立领夹克 -> cropped black jacket, stand collar, front zipper, matte fabric；亮面细肩带内搭 -> shiny camisole, spaghetti straps；烟黑色薄丝袜 -> smoky sheer black pantyhose）。
3. 严禁把“哑光夹克”错译成风衣(trench coat)或透明薄纱(sheer chiffon)；严禁遗漏袜品、手套、高跟鞋或内裤（如丁字裤 thong）。
4. 仅输出单行逗号分隔的英文标签，不要解释、不要代码块、不要中文。`;
  const user = `服装名：${title}\n详细描述：${desc}\n补充袜履配件：${extra}`;
  const raw = await callDarknetLLM(sys, user, { jsonMode: false, maxTokens: 320 });
  const cleaned = sanitizeNai45Tags(String(raw || '').replace(/```[a-z]*|```/gi, '').trim());
  if (!cleaned || cleaned.length < 5) throw new Error('API 未返回有效英文服装标签');
  return cleaned;
}

export async function aiRetagWardrobeItem(itemId) {
  const st = loadPhoneState();
  const list = ensureWardrobeSeeded();
  const it = list.find(x => x.id === itemId);
  if (!it) throw new Error('找不到该服装条目');
  const extra = `${it.silkColor || ''}${it.silkTexture || ''}${it.silkType || ''}, ${it.glovesColor || ''}${it.gloves || ''}, ${it.shoes || ''}(${it.heelCm || 10}cm), ${it.panty || ''}`;
  const next = await aiTranslateOutfitToNaiTags(it.title || '', it.desc || '', extra);
  it.naiTags = next;
  it.tagGenVer = 99; // manual/AI pinned so auto-migration never overwrites
  st.wardrobeItems = list;
  savePhoneState(st);
  return it;
}

export async function apiGenerateCharacterOutfitNaiPrompt(targetName, customReq = '') {
  const ch = collectUnifiedCharacters().find(c => c.name === targetName);
  if (!ch) throw new Error(`未找到人物【${targetName}】`);
  const sd = readMvuVars().stat_data;
  const mvuApp = sd.魔导士?.[targetName]?.外观 || null;
  const items = ensureWardrobeSeeded();
  const equipped = (ch.equippedItemId && items.find(x => x.id === ch.equippedItemId))
    || (mvuApp?.上衣款式 && items.find(x => x.top === mvuApp.上衣款式 || x.title === mvuApp.上衣款式))
    || null;
  const outfitInfo = mvuApp
    ? `上衣:${mvuApp.上衣款式 || ''}｜丝袜:${mvuApp.丝袜颜色 || ''}${mvuApp.丝袜款型 || ''}(${mvuApp.丝袜材质质感 || ''})｜手套:${mvuApp.手套颜色 || ''}${mvuApp.手套款型 || ''}｜高跟:${mvuApp.高跟款式 || ''}(${mvuApp.高跟跟高cm ?? 10}cm)｜内裤:${mvuApp.内裤款式 || ''}`
    : (equipped ? `${equipped.title}｜${equipped.desc || ''}` : (ch.outfit || '高定学院制服配超薄丝袜长手套'));

  const sys = `你是 NovelAI Diffusion V4.5 / V5 (N5) 顶级视觉提示词总监。
请彻底阅读该角色的【完整人物资料】与【当前穿戴服饰细节】，从零独立创作一段兼顾她独特五官体型性格、当前服饰剪裁质感、专属场景与姿态光影的 N5 英文提示词！
铁律：
1. 严禁只做简单换衣拼接，必须结合她的性格气质与身份设计协调的动作、神态、机位与环境氛围；
2. 必须包含 1girl, solo, very aesthetic, masterpiece, no text，若有同人原著词则置于前排；
3. 全英文小写、严禁下划线 _、逗号分隔，后段加简练英文自然语言画面描述；
4. 仅返回单个合法 JSON：{"prompt":"..."}`;

  const user = `角色完整资料：
姓名：${ch.name}｜同人词：${findCrossoverCharTag(ch.name) || '无'}｜年龄：${ch.age || ''}｜阶级：${ch.rank || ''}
血统人种：${ch.raceLabel || '本土和风系'}｜肤色：${ch.skin || ''}
身份：${ch.role || ''}｜身材：${ch.body || ''}
五官肌发：${ch.faceHair || ''}
性格：${ch.personality || ''}
当前穿搭细节：${outfitInfo}
${equipped?.desc ? `穿搭详情：${equipped.desc}` : ''}
${customReq ? `用户额外要求：${customReq}` : ''}`;

  const raw = await callDarknetLLM(sys, user, { jsonMode: true, maxTokens: 900 });
  const parsed = extractJsonBlock(raw);
  const rawPrompt = String(parsed?.prompt || parsed?.nai5 || raw || '').replace(/```[a-z]*|```/gi, '').trim();
  if (!rawPrompt || rawPrompt.length < 15) throw new Error('API 未返回有效 N5 生图词');
  const next = ensureCrossoverTagInPrompt(applyRaceWeightsToPrompt(rawPrompt, `${ch.raceLabel || ''} ${ch.skin || ''}`, ch.name), ch.name);
  await syncCharacterNaiEverywhere(ch.name, next, { asOverride: true, extraArchivePatch: { nai5ApiAt: Date.now() } });
  return next;
}

export async function recalcWardrobeNaiPrompt(targetName, kind = 'cur', itemId = '', includeDamage = false) {
  const st = loadPhoneState();
  const items = ensureWardrobeSeeded();
  const sd = readMvuVars().stat_data;
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  const baseAnchor = ch ? buildCharacterNaiFromWorldbook(ch) : '1girl, solo, very aesthetic, masterpiece, no text';
  const chFresh = ch ? { ...ch, naiPrompt: baseAnchor } : null;
  const mvuApp = (sd.魔导士 && targetName && sd.魔导士[targetName]?.外观) || null;
  const dmg = includeDamage ? Number(mvuApp?.丝袜破损阶段 ?? 0) : 0;

  if (kind === 'anchor') {
    if (ch) await syncCharacterNaiEverywhere(ch.name, baseAnchor, { asOverride: true });
    return baseAnchor;
  }
  if (kind === 'item') {
    const it = items.find(x => x.id === itemId);
    if (!it) throw new Error('未找到该服装条目');
    return composeOutfitNaiPrompt(chFresh, it, dmg);
  }
  if (kind === 'mix') {
    const sum = composeMixMatchSummary(st.wardrobeMixSlots || {}, items, chFresh, dmg);
    return sum.naiPrompt || baseAnchor;
  }
  return buildCharacterCurrentOutfitPrompt(chFresh, mvuApp, dmg);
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

export function buildMixSlotCandidates(slotKey, allItems = []) {
  const seenLabels = new Set();
  const out = [];
  const push = (value, label, item, segDesc) => {
    const cleanLabel = String(label || '').trim();
    if (!cleanLabel || seenLabels.has(cleanLabel)) return;
    seenLabels.add(cleanLabel);
    out.push({ value, label: cleanLabel, item, segDesc });
  };

  // 1) Explicit split single-part items or items matching wearSlot directly
  for (const it of allItems) {
    if (!it) continue;
    const s = inferItemSlot(it);
    if (s === slotKey) {
      const parsed = parseBracketParts(it.desc || '').find(p => p.slot === slotKey);
      push(it.id, it.title, it, parsed ? parsed.text : (it.desc || it.title));
    }
  }

  // 2) Virtual single parts cleanly extracted from full outfits (zero cross-slot pollution!)
  for (const it of allItems) {
    if (!it) continue;
    const parts = parseBracketParts(it.desc || '');
    const matchPart = parts.find(p => p.slot === slotKey);

    if (slotKey === 'outer') {
      if (matchPart) push(`vpart::${it.id}::outer`, `${it.outer && it.outer !== '无' ? it.outer : it.title + '·外搭'}`, it, matchPart.text);
      else if (it.outer && it.outer !== '无') push(`vpart::${it.id}::outer`, it.outer, it, it.outer);
    } else if (slotKey === 'top') {
      if (matchPart) push(`vpart::${it.id}::top`, `${it.top || it.title}（上装）`, it, matchPart.text);
      else if (inferItemSlot(it) === 'outfit' && it.top && !/连体|旗袍|泳衣|兔女郎|女仆|毛衣裙|连衣裙/.test(`${it.top} ${it.title}`)) {
        push(`vpart::${it.id}::top`, it.top, it, it.top);
      }
    } else if (slotKey === 'bottom') {
      if (matchPart) push(`vpart::${it.id}::bottom`, `${it.title}·下装`, it, matchPart.text);
      else if (/包臀|短裙|袴|短裤|热裤/.test(`${it.title} ${it.desc}`)) {
        const m = String(it.desc || '').match(/配([^，。｜]*(?:包臀短裙|短裙|迷你裙|短袴|长裙|热裤)[^，。｜]*)/);
        const seg = m ? m[1] : (/包臀/.test(it.title) ? '高腰紧身包臀短裙' : '超短百褶迷你裙');
        push(`vpart::${it.id}::bottom`, `${seg}`, it, seg);
      }
    } else if (slotKey === 'dress') {
      if (matchPart) push(`vpart::${it.id}::dress`, `${it.title}`, it, matchPart.text);
      else if (/连衣裙|连身|旗袍|泳衣|死库水|兔女郎|女仆|毛衣裙|浴衣|振袖|礼服/.test(`${it.title} ${it.category || ''}`)) {
        push(`vpart::${it.id}::dress`, it.title, it, it.desc || it.title);
      }
    } else if (slotKey === 'inner') {
      if (matchPart) push(`vpart::${it.id}::inner`, `${it.panty && it.panty !== '无' ? it.panty : it.title + '·内衣'}`, it, matchPart.text);
      else if (it.panty && !/^无/.test(it.panty)) push(`vpart::${it.id}::inner`, it.panty, it, it.panty);
    } else if (slotKey === 'socks') {
      if (it.silkType && !/^无/.test(it.silkType)) {
        const lb = `${it.silkColor || ''}${it.silkTexture ? it.silkTexture.replace(/极薄透肉|高光油亮/g, s => s) : ''}${it.silkType}`;
        push(`vpart::${it.id}::socks`, lb, it, `${it.silkColor || ''}${it.silkTexture || ''}${it.silkType}`);
      } else if (matchPart) {
        push(`vpart::${it.id}::socks`, matchPart.text.slice(0, 24), it, matchPart.text);
      }
    } else if (slotKey === 'shoes') {
      if (it.shoes && !/^无/.test(it.shoes)) {
        const lb = `${it.shoes}(${it.heelCm || 10}cm)`;
        push(`vpart::${it.id}::shoes`, lb, it, lb);
      } else if (matchPart) {
        push(`vpart::${it.id}::shoes`, matchPart.text.slice(0, 24), it, matchPart.text);
      }
    } else if (slotKey === 'accessory') {
      if (it.gloves && !/^无/.test(it.gloves)) {
        const lb = `${it.glovesColor || ''}${it.gloves}`;
        push(`vpart::${it.id}::accessory`, lb, it, lb);
      } else if (matchPart) {
        push(`vpart::${it.id}::accessory`, matchPart.text.slice(0, 24), it, matchPart.text);
      }
    }
  }
  return out;
}

function resolveMixSlotChoice(slotKey, rawVal, allItems) {
  if (!rawVal) return null;
  if (String(rawVal).startsWith('vpart::')) {
    const [, itemId, vSlotRaw] = String(rawVal).split('::');
    const vSlot = vSlotRaw || slotKey;
    const cands = buildMixSlotCandidates(vSlot, allItems);
    const hit = cands.find(c => c.value === rawVal);
    if (hit) return { item: hit.item, label: hit.label, segDesc: hit.segDesc, isVirtual: true };
    const fb = (allItems || []).find(x => x.id === itemId);
    if (fb) {
      let label = '';
      if (vSlot === 'shoes' && fb.shoes) label = `${fb.shoes}(${fb.heelCm || 10}cm)`;
      else if (vSlot === 'socks' && fb.silkType) label = `${fb.silkColor || ''}${fb.silkTexture || ''}${fb.silkType}`;
      else if (vSlot === 'accessory' && fb.gloves) label = `${fb.glovesColor || ''}${fb.gloves}`;
      else if (vSlot === 'outer' && fb.outer && fb.outer !== '无') label = fb.outer;
      else if (vSlot === 'inner' && fb.panty && !/^无/.test(fb.panty)) label = fb.panty;
      else if (vSlot === 'top' && fb.top) label = fb.top;
      else label = fb.title;
      return { item: fb, label, segDesc: label, isVirtual: true };
    }
    return null;
  }
  const it = (allItems || []).find(x => x.id === rawVal);
  if (!it) return null;
  const parsed = parseBracketParts(it.desc || '').find(p => p.slot === slotKey);
  return { item: it, label: it.title, segDesc: parsed ? parsed.text : (it.desc || it.title), isVirtual: !!parsed };
}

export function composeMixMatchSummary(slotsObj, allItems, charObj, damageStage = 0) {
  const picked = [];
  const zhParts = [];
  const naiParts = [];
  for (const slot of WARDROBE_SLOTS) {
    const val = slotsObj?.[slot.key];
    if (!val) continue;
    const resolved = resolveMixSlotChoice(slot.key, val, allItems);
    if (!resolved) continue;
    picked.push({ slot: slot.key, label: slot.label, partTitle: resolved.label, item: resolved.item, segDesc: resolved.segDesc });
    zhParts.push(`【${slot.label}】${resolved.label}${resolved.segDesc && resolved.segDesc !== resolved.label ? `：${resolved.segDesc.slice(0, 60)}` : ''}`);
    const partNai = (!resolved.isVirtual && inferItemSlot(resolved.item) === slot.key && resolved.item.naiTags)
      ? resolved.item.naiTags
      : chineseOutfitToNaiTags(resolved.label, resolved.segDesc, [], { partOnly: slot.key });
    if (partNai) naiParts.push(partNai);
  }
  const fakeItem = {
    title: picked.map(p => p.partTitle).join('+'),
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
  const title = `混搭·${summary.picked.slice(0, 3).map(p => p.partTitle.split('·')[0].slice(0, 8)).join('+')}`;
  const previewImgId = st.wardrobeMixPreviewImgId || '';
  const newItem = {
    id: 'wd_mix_' + Date.now().toString(36),
    title,
    style: summary.picked[0]?.item?.style || '都会系',
    category: '套装',
    zone: summary.picked.some(p => p.item.zone === '藏品') ? '藏品' : '日常',
    top: summary.picked.find(p => p.slot === 'top' || p.slot === 'dress')?.partTitle || title,
    silkType: summary.picked.find(p => p.slot === 'socks')?.item?.silkType || '超薄油亮连裤袜',
    silkColor: summary.picked.find(p => p.slot === 'socks')?.item?.silkColor || '纯黑',
    silkTexture: summary.picked.find(p => p.slot === 'socks')?.item?.silkTexture || '高光油亮水光丝',
    gloves: summary.picked.find(p => p.slot === 'accessory')?.item?.gloves || '标准贴臂长手套',
    glovesColor: summary.picked.find(p => p.slot === 'accessory')?.item?.glovesColor || '纯黑',
    shoes: summary.picked.find(p => p.slot === 'shoes')?.item?.shoes || '尖头细高跟',
    heelCm: summary.picked.find(p => p.slot === 'shoes')?.item?.heelCm || 10,
    outer: summary.picked.find(p => p.slot === 'outer')?.partTitle || '无',
    panty: summary.picked.find(p => p.slot === 'inner')?.partTitle || '半透蕾丝内裤',
    desc: summary.zhSummary,
    tags: ['8槽混搭', ...summary.picked.map(p => p.label)],
    naiTags: summary.naiTags,
    imgId: previewImgId,
    imgIds: previewImgId ? [previewImgId] : [],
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

export async function previewMixMatchNai(targetName, includeDamage = false, customPrompt = '') {
  const st = loadPhoneState();
  const items = ensureWardrobeSeeded();
  const ch = targetName ? collectUnifiedCharacters().find(c => c.name === targetName) : null;
  const dmg = includeDamage ? Number(readMvuVars().stat_data?.魔导士?.[targetName]?.外观?.丝袜破损阶段 ?? 0) : 0;
  const sum = composeMixMatchSummary(st.wardrobeMixSlots || {}, items, ch, dmg);
  if (!sum.pickedCount) throw new Error('请至少选择 1 个混搭部位');
  const prompt = customPrompt && String(customPrompt).trim()
    ? applyRaceWeightsToPrompt(sanitizeNai45Tags(customPrompt), `${ch?.raceLabel || ''} ${ch?.faceHair || ''}`, ch?.name || '')
    : sum.naiPrompt;
  const rec = await generateViaChatu8(prompt, { target: targetName || '混搭穿搭', tag: '8槽混搭预览' });
  if (rec && rec.id) {
    const stNow = loadPhoneState();
    stNow.wardrobeMixPreviewImgId = rec.id;
    stNow.wardrobeMixPreviewTarget = targetName || '混搭穿搭';
    stNow.wardrobeMixPreviewPrompt = prompt;
    savePhoneState(stNow);
    if (targetName) saveCharacterMedia(targetName, rec.id, false);
  }
  return { rec, prompt };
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
        raceText: `${ch.raceLabel || ''} ${ch.skin || ''}`
      });

  const labelTarget = targetName || it?.title || '多视角';
  const results = [];
  if (mode === 'turnaround') {
    // Turnaround character sheet MUST NOT contain `solo`, single-pose tags, seductive posture, or scene backgrounds!
    const cleanForSheet = basePrompt
      .replace(/\b(solo|seductive posture|indoor lighting|looking at viewer|looking back over shoulder|dynamic angle|dutch angle|bedroom|classroom|night|neon|simple background|clean simple background|pov|cowboy shot|upper body|close-up|portrait|sitting|lying|kneeling|all fours|bent over|on back|on side)\b/gi, '')
      .replace(/,\s*,+/g, ', ')
      .replace(/^,\s*|,\s*$/g, '');
    const turnaroundPrompt = applyPresetToPrompt(
      `${TURNAROUND_SHEET_TAGS}, ${cleanForSheet}, same character, consistent design, standing straight, neutral pose, feet visible, head to toe, three views side by side (front view, side profile view, back view)`,
      {
        replaceAngle: false,
        charName: ch?.name || '',
        raceText: `${ch?.raceLabel || ''} ${ch?.skin || ''}`
      }
    );
    // Ensure `solo` didn't sneak back in (in Danbooru/NAI `solo` suppresses multi-figure reference sheets!)
    const finalTurnaround = turnaroundPrompt.replace(/\bsolo\b\s*,?\s*/gi, '').replace(/,\s*,+/g, ', ').replace(/^,\s*|,\s*$/g, '');
    const rec = await generateViaChatu8(finalTurnaround, {
      target: labelTarget,
      tag: '三视图设定卡',
      skipPrefix: true,
      negative: 'single view, solo portrait, close-up, cropped, cut off, sitting, complex background, bedroom, dynamic pose, different characters'
    });
    if (rec?.id) {
      if (it) attachImageToOutfit(it.id, rec.id, true, targetName || '');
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
      raceText: `${ch?.raceLabel || ''} ${ch?.skin || ''}`
    });
    const rec = await generateViaChatu8(prompt, { target: labelTarget, tag: `多视角·${shot.label}` });
    if (rec?.id) {
      if (it) attachImageToOutfit(it.id, rec.id, shot.key === 'front', targetName || '');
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
