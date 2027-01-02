// Darknet Core Apps: Bounty Board (4-task batch + related person dossiers), Intel Broker (parallel rank range + 6 tracks), Luxury Black Market (auto-sorted + strict inventory sell caps), Secret Auction

import { ico, esc } from './icons.js';
import { loadConfig, loadPhoneState, savePhoneState, upsertCharacterArchive, getCachedImageUrl, setCharacterAvatarFromImage } from './storage.js';
import { avatarHtml, collectUnifiedCharacters } from './apps_archive.js';
import { readMvuVars, writeMvuVars, getRates, getTierSlots, findMatchingBagItem, findAllMatchingBagItems, parseBagItemEntry, consumeBagItem, addBagItem } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { generateViaChatu8 } from './chatu8.js';
import { refreshParsedWorldbook, getSelectedContextForAPI, getCachedPoolMeta, pick, cryptoRandomFloat, rollFullSkeleton, buildNai45Prompt, sanitizeNai45Tags, applyRaceWeightsToPrompt, applyWorldbookOps, upsertWorldbookCharacterEntry, resolveTargetWriteBook, findCrossoverCharTag, buildCharacterNaiFromWorldbook, ensureCrossoverTagInPrompt, detectCharGenderMode } from './worldbook.js';

export const MARKET_CATALOG = [
  { id: 'c01', cat: '补给与催化', name: '暗频精力回复针剂', cost: 4, rep: 0, useEffect: { hp: 45 }, desc: '【直接使用：体力 +45】即刻回复 45 点体力，解除高强度实战后的魔导透支疲劳。' },
  { id: 'c02', cat: '补给与催化', name: '深渊魔导催情喷雾', cost: 6, rep: 0, useEffect: { will: -10, msg: '已激活催情雾剂随身状态（下场攻略判定目标敏感度倍增）' }, desc: '【正文消耗：目标意志压制 -25%】无色微香雾剂，大幅降低目标防线并令感官敏感度倍增。' },
  { id: 'c03', cat: '情趣与调教', name: 'CAD 暗频隐形震动蛋（远程可控）', cost: 8, rep: 0, desc: '【微信遥控：触发高潮失控】植入后可在「加密微信」直接遥控低/中/高三档暗频震动与破防演出。' },
  { id: 'c04', cat: '通行与密档', name: '伪造高阶教工/校医通行卡', cost: 9, rep: 5, useEffect: { risk: -10 }, desc: '【使用：暴露危机 -10】自由出入禁区、医务室隔间与贵宾档案室，显著压低暴露风险。' },
  { id: 'c05', cat: '补给与催化', name: '超浓度受孕催化安瓿', cost: 11, rep: 10, desc: '【正文道具：受孕着床率 +40%】显著提升指定播种植种委托的着床成功率并引发强烈母性依赖。' },
  { id: 'c06', cat: '高定全套礼盒', name: '【黑金丝绒秘会】高定全套礼盒', cost: 14, rep: 15, desc: '完整套装：露背黑金丝绒礼服 + 极薄油亮过膝黑丝 + 真丝及肘长手套 + 10cm红底细高跟。' },
  { id: 'c07', cat: '高定全套礼盒', name: '【圣樱院禁欲教官】定制全套礼盒', cost: 15, rep: 18, desc: '完整套装：修身开叉白衬衣包臀裙 + 珍珠白蝉翼连裤袜 + 镂空蕾丝长手套 + 漆皮尖头高跟。' },
  { id: 'c08', cat: '情趣与调教', name: '暗网双频穿戴式榨汁项圈套装', cost: 16, rep: 20, desc: '【调教装备：好感/堕落双倍积累】含蓝牙微电流颈环与暗频内置按摩棒，记录高潮数据并实时回传手机。' },
  { id: 'c09', cat: '通行与密档', name: '三阶名门加密把柄密档（通用）', cost: 18, rep: 25, desc: '【勒索道具：强制约见一至三阶目标】含财阀财务瑕疵或名门丑闻线索，可迫使目标私下赴约。' },
  { id: 'c10', cat: '情趣与调教', name: '圣域级魔导刻印纹章针', cost: 24, rep: 40, desc: '【永久刻印：顺从度 +50%】于下腹铭刻隐形奴役魔纹，高潮时自动发光并同步触发顺从反射。' },
  { id: 'c11', cat: '通行与密档', name: '里·樱华黑金贵宾引荐函', cost: 28, rep: 51, useEffect: { ticket: '黑金贵宾引荐函' }, desc: '【使用：更新引荐凭证为四阶尊享】直接开启四阶大魔导士与名门贵妇私人酒会通道，解锁 S 级资源。' },

  // --- 新增 32 件非服装黑市商品（含明确数值影响）---
  { id: 'n01', cat: '补给与催化', name: '魔导精力浓缩安瓿（强效）', cost: 6, rep: 0, useEffect: { hp: 80, will: 30 }, desc: '【直接使用：体力 +80 · 意志 +30】高纯度魔导营养液，瞬间满血恢复并稳固精神上限。' },
  { id: 'n02', cat: '补给与催化', name: '圣樱院特供·无色发情露（滴剂）', cost: 7, rep: 0, desc: '【正文催化：目标情欲 +40 / 好感增量 +25%】滴入饮品无色无味，30分钟内令目标双颊潮红、花穴自发溢水。' },
  { id: 'n03', cat: '补给与催化', name: '超感宫口软化香薰蜡烛', cost: 9, rep: 5, desc: '【场景Buff：高潮快感 +50% / 意志防线软化】房间弥漫甜腻催情雾气，大幅放大内射与破防反应。' },
  { id: 'n04', cat: '补给与催化', name: '暴乳泌乳刺激精油（外敷）', cost: 10, rep: 8, desc: '【采集增产：必定触发泌乳，鲜乳产量×2】涂抹巨乳后 15 分钟诱导乳腺肿胀泌出甜香鲜乳（适合寄售变现）。' },
  { id: 'n05', cat: '补给与催化', name: '浓精增殖与受孕祝圣胶囊', cost: 12, rep: 12, useEffect: { hp: 20 }, desc: '【使用：体力 +20 / 正文射精量×3】主角服用后单次射精量翻三倍、粘稠度激增，指定受孕率拉满。' },
  { id: 'n06', cat: '补给与催化', name: '记忆蒙尘致幻酒心糖', cost: 11, rep: 10, useEffect: { risk: -20 }, desc: '【使用：暴露危机 -20】令目标在高潮后对过程产生“春梦幻觉”模糊记忆，大幅压低事后暴露危险。' },
  { id: 'n07', cat: '补给与催化', name: '持久耐力神经阻滞贴片', cost: 8, rep: 5, useEffect: { will: 40 }, desc: '【直接使用：意志 +40 / 体力消耗减半】贴于腰椎显著延长战斗持久力，轻松榨哭高阶巨乳目标。' },
  { id: 'n08', cat: '补给与催化', name: '娇嫩敏感度倍增按摩膏', cost: 9, rep: 6, desc: '【正文催化：局部触觉 +300%】涂抹阴蒂与乳尖后隔着丝袜轻蹭即可触发剧烈痉挛潮吹。' },
  { id: 'n09', cat: '补给与催化', name: '事后急速洁净魔导泡沫喷雾', cost: 5, rep: 0, useEffect: { risk: -15 }, desc: '【直接使用：暴露危机 -15】一喷秒清衣裙丝袜上的精斑腥味与爱液渍，偷情后极速安全脱身。' },
  { id: 'n10', cat: '补给与催化', name: '虚弱期强效安抚信息素凝胶', cost: 13, rep: 15, desc: '【正文催化：事后好感度额外 +15】高潮后涂抹于颈侧，令目标从羞耻抗拒迅速转为黏人依恋。' },

  { id: 'n11', cat: '情趣与调教', name: '双通道暗频吸吮阴蒂夹（隐形款）', cost: 10, rep: 5, desc: '【穿戴调教：堕落度积累 +30%】藏于内裤内无声吸附震动，在「加密微信」可同步联动高潮失禁。' },
  { id: 'n12', cat: '情趣与调教', name: '充气扩张型软硅胶肛塞尾饰', cost: 12, rep: 10, desc: '【后庭开发：步态羞耻压制 +35%】塞入后庭可微量充气撑开肠道，迫使名门高冷走路夹腿扭腰。' },
  { id: 'n13', cat: '情趣与调教', name: '透明硅胶自锁式防漏精液堵栓', cost: 11, rep: 10, desc: '【内射封存：耻辱持续时间 +100%】内射灌满后即刻封堵穴口，让目标顶着满腹浓精去上课开会。' },
  { id: 'n14', cat: '情趣与调教', name: '魔导微电流乳头脉冲贴（无线版）', cost: 13, rep: 12, desc: '【远程惩罚：意志削弱 +25%】贴于巨乳乳晕，在对方与闺蜜上司对话时悄悄电击乳尖破防。' },
  { id: 'n15', cat: '情趣与调教', name: '定制口球与拉丝防咬撑口环', cost: 9, rep: 5, desc: '【深喉训练：口腔名器顺从 +30%】强制张口令口水拉丝流淌，方便深喉榨精与母猪颜艺取证。' },
  { id: 'n16', cat: '情趣与调教', name: '无线透传·体内温度与潮吹传感器', cost: 14, rep: 15, desc: '【数据回传：高潮收益/暗网打赏 +20%】贴合宫颈壁实时监测宫缩与兴奋度，数据直传手机直播。' },
  { id: 'n17', cat: '情趣与调教', name: '真皮记忆金属可调式分腿束缚杆', cost: 16, rep: 20, desc: '【M字固定：体位压制 +40%】折叠可随身携带，展开将丰腴肉腿大张锁死成最羞耻 M 字角度。' },
  { id: 'n18', cat: '情趣与调教', name: '全自动拟真舌舔吸盘自慰器', cost: 15, rep: 18, desc: '【连续高潮：可单人触发破防录像】带多段温热吮吸唇舌，可绑在椅面强迫目标骑乘失禁。' },
  { id: 'n19', cat: '情趣与调教', name: '刻度透明宫颈深度测量按摩棒', cost: 14, rep: 16, desc: '【名器破防：内窥录屏悬赏验货加分】带柔光内窥镜与厘米刻度，专用于突破名器九型深处。' },
  { id: 'n20', cat: '情趣与调教', name: '阶层逆转·低频服从耳骨共振环', cost: 22, rep: 35, desc: '【跨阶压制：高阶目标顺从判定 +35%】戴在耳廓隐蔽如耳骨夹，发号施令时释放催眠级低频共振。' },

  { id: 'n21', cat: '通行与密档', name: '针孔级魔导反光镜片微型摄像仪', cost: 12, rep: 5, desc: '【取证神器：床照/录像类悬赏报酬暗网点 +20%】伪装成校徽或眼镜，无声录制高清破防画面。' },
  { id: 'n22', cat: '通行与密档', name: 'CAD 校园端历史定位与开房轨迹解密器', cost: 15, rep: 15, useEffect: { risk: -10 }, desc: '【使用：暴露危机 -10 / 精准定位】调取目标近两周夜间行踪与私密记录，轻松抓出高岭之花把柄。' },
  { id: 'n23', cat: '通行与密档', name: '声纹克隆与伪造熟人邀约短信模块', cost: 16, rep: 18, desc: '【诱骗赴约：目标戒备心 -40%】模仿目标闺蜜/导师声线发语音，将目标精准骗入无人房间。' },
  { id: 'n24', cat: '通行与密档', name: '匿名暗网直播自动剪辑推流盒', cost: 18, rep: 25, useEffect: { rep: 6 }, desc: '【使用：暗网声望 +6】自动打码截取高潮 15 秒片花发往暗网论坛，大幅拉升名气与打赏倍率。' },
  { id: 'n25', cat: '通行与密档', name: '二阶～三阶校务考核扣分威胁回执', cost: 20, rep: 30, desc: '【学园勒索：迫使一至三阶目标服从】伪造带官方印鉴的降阶警告单，足以令在读生咬牙签契约。' },
  { id: 'n26', cat: '通行与密档', name: '家族债务与地下借贷债权转移书（空头）', cost: 28, rep: 50, desc: '【终极把柄：直接锁定债奴关系】把目标或家族的高利贷记录转至主角名下，顺从度瞬间飙升。' },
  { id: 'n27', cat: '通行与密档', name: '圣樱院午夜安保巡逻盲区电子密钥', cost: 10, rep: 5, useEffect: { risk: -25 }, desc: '【直接使用：暴露危机 -25】使画室、料理社与旧校舍监控循环播放空画面，夜间校内偷情零风险。' },
  { id: 'n28', cat: '通行与密档', name: '港区高档会员制私密情趣酒店房卡（无限次）', cost: 14, rep: 12, useEffect: { risk: -15 }, desc: '【使用：暴露危机 -15 / 解锁港区秘会】含隔音结界、镜面天花板与暗拍摄像，专供人妻名媛密会。' },
  { id: 'n29', cat: '通行与密档', name: '樱花通杂货铺夜间包场与反锁权限码', cost: 9, rep: 4, desc: '【专属场景：周末闭店滞留兼职生】合法留置店内兼职美少女“盘点加班”，彻底隔绝外界视线。' },
  { id: 'n30', cat: '通行与密档', name: '医务室深度体检专用封闭隔间预约单', cost: 13, rep: 10, desc: '【专属场景：体液采样合法借口】以“魔导体液与敏感度复查”为由召见目标完成全套开发。' },
  { id: 'n31', cat: '通行与密档', name: '绝对保密·暗网母猪奴役电子契约模板', cost: 24, rep: 38, useEffect: { rep: 10 }, desc: '【使用：声望 +10 / 锁死背叛惩罚】签下指纹魔纹后如敢敷衍违背，其私密视频自动群发全校。' },
  { id: 'n32', cat: '通行与密档', name: '圣域级·名门专属私人游艇晚宴请柬', cost: 32, rep: 60, useEffect: { ticket: '圣域私人游艇请柬', rep: 12 }, desc: '【使用：声望 +12 · 解锁公海游艇调教】可携多名已攻略目标同时登船展开零风险海上调教。' },

  // --- 声望进阶升级版商品（白银 Lv.2 · 声望 21+） ---
  { id: 'u21', tierTag: '白银升级版', cat: '补给与催化', name: '【升级版·Ⅱ型】暗频高浓精力回满安瓿', cost: 12, rep: 21, useEffect: { hp: 120, will: 45 }, desc: '【白银升级 · 直接使用：体力 +120 · 意志 +45】浓缩双倍纯阳魔导液，瞬间回满体力并强化精神防线，连战多位丰腴巨乳目标毫不透支。' },
  { id: 'u22', tierTag: '白银升级版', cat: '补给与催化', name: '【升级版·Ⅱ型】深渊广域催情雾弹（无色速效）', cost: 15, rep: 21, useEffect: { will: -18, msg: '已激活Ⅱ型广域催情雾弹（下场双人/多人攻略目标敏感度×3、意志压制-45%）' }, desc: '【白银升级 · 目标意志压制 -45%】无色微甜雾剂覆盖整间教室/更衣室，可同时令 2~3 名目标花穴自发溢水、呼吸发颤。' },
  { id: 'u23', tierTag: '白银升级版', cat: '情趣与调教', name: '【升级版·Ⅱ型】CAD 双核高频隐形跳蛋+乳夹套装', cost: 18, rep: 21, desc: '【白银升级 · 微信双通道遥控】同步震动花穴与乳尖，内置五档变频脉冲与防掉落吸附锁，一按即可在人群中逼出潮吹失禁。' },
  { id: 'u24', tierTag: '白银升级版', cat: '通行与密档', name: '【升级版·Ⅱ型】圣樱院全区教职/档案室万能门禁卡', cost: 20, rep: 21, useEffect: { risk: -22 }, desc: '【白银升级 · 使用：暴露危机 -22】可自由刷开教工休息室、顶楼天台、旧校舍密室与贵宾诊疗间，并自动擦除刷卡日志。' },
  { id: 'u25', tierTag: '白银升级版', cat: '高定全套礼盒', name: '【白银高定·银雾暗纹旗袍】丝袜长手套礼盒', cost: 22, rep: 21, desc: '【白银升级套装】高开衩银黑暗纹透纱旗袍 + 15D极薄油亮过膝吊带黑丝 + 银丝蕾丝长手套 + 11cm镜面细高跟，肉浪与丝袜光泽拉满。' },

  // --- 黑金升级版商品（黑金 Lv.3 · 声望 51+ · 全场享 7.5 折） ---
  { id: 'u31', tierTag: '黑金升级版', cat: '补给与催化', name: '【升级版·Ⅲ型】纯阳暴走·无限精力与浓精三倍药剂', cost: 26, rep: 51, useEffect: { hp: 150, will: 60 }, desc: '【黑金升级 · 体力满格+150 · 意志+60】服用后单夜连续内射 6 次不倦，射精量×5、粘稠滚烫，强制拉爆三阶/四阶名门子宫渴望。' },
  { id: 'u32', tierTag: '黑金升级版', cat: '情趣与调教', name: '【升级版·Ⅲ型】暗网全景微电流奴役项圈+宫口震荡器', cost: 34, rep: 51, desc: '【黑金升级 · 堕落/好感×3倍】带高清隐藏视角直传直播间与语音指令播报，每次反抗自动电击乳尖与阴蒂直至翻白眼求饶。' },
  { id: 'u33', tierTag: '黑金升级版', cat: '通行与密档', name: '【升级版·Ⅲ型】华族财阀级深度把柄档案包（三至四阶）', cost: 38, rep: 51, useEffect: { risk: -30 }, desc: '【黑金升级 · 暴露危机 -30】涵盖理事会黑账、名门联姻丑闻与家族魔导机密，可强行召见三阶～四阶高岭之花单独赴约服从。' },
  { id: 'u34', tierTag: '黑金升级版', cat: '高定全套礼盒', name: '【黑金高定·暗夜女皇漆皮紧身】全套调教礼盒', cost: 36, rep: 51, desc: '【黑金升级套装】高光液态漆皮露胸露臀束腰礼服 + 10D液态油亮开裆连裤黑丝 + 及腋黑丝长手套 + 12cm红底恨天高。' },

  // --- 绯红最高级顶配商品（绯红尊主 Lv.4 · 声望 81+ · 专属解锁 + 享 7.5 折） ---
  { id: 'u41', tierTag: '绯红顶配', cat: '情趣与调教', name: '【最高级·绯红圣域】母猪化绝对臣服魔纹中枢（终极刻印）', cost: 68, rep: 81, useEffect: { rep: 15 }, desc: '【绯红顶配 · 声望+15 / 跨五阶绝对压制】铭刻于下腹与后腰的绯红魔导母纹，无视四阶/五阶意志抗性，一念即可远程触发群体发情潮吹与母猪颜艺臣服。' },
  { id: 'u42', tierTag: '绯红顶配', cat: '补给与催化', name: '【最高级·绯红圣域】王权纯阳圣液·永恒亢奋与必定受孕安瓿', cost: 56, rep: 81, useEffect: { hp: 150, will: 100, risk: -35 }, desc: '【绯红顶配 · 体力/意志拉满 · 危机-35】蕴含极品纯阳魔核精粹，令目标彻底沉溺主角体味并产生不可逆的发情依赖，指定播种植种着床率 100%。' },
  { id: 'u43', tierTag: '绯红顶配', cat: '通行与密档', name: '【最高级·绯红圣域】里·樱华暗网理事长全权密令（免查终极权限）', cost: 72, rep: 81, useEffect: { ticket: '绯红理事长全权密令', risk: -50, rep: 20 }, desc: '【绯红顶配 · 危机-50 · 声望+20】持有即凌驾学园风纪与财阀监控之上，全校区任意时段封锁清场、调阅五阶大魔导士绝密档案零风险。' },
  { id: 'u44', tierTag: '绯红顶配', cat: '高定全套礼盒', name: '【最高级·绯红女帝】透明真丝婚纱×极薄油亮白丝顶配礼盒', cost: 60, rep: 81, desc: '【绯红顶配套装】全透法国蕾丝露背开胸婚纱裙 + 8D极薄珠光油亮吊带白丝 + 镶钻真丝及肘长手套 + 12cm水晶细高跟 + 隐形暗频珍珠链。' }
];

export function getEffectiveMarketPrice(it, rep = 0) {
  const base = Math.max(1, Number(it?.cost) || 1);
  const rates = getRates(rep);
  const discounted = rates.shopDiscount < 1 ? Math.max(1, Math.round(base * rates.shopDiscount)) : base;
  return { base, finalCost: discounted, hasDiscount: discounted < base, discountPct: Math.round(rates.shopDiscount * 100) };
}

export function getEffectiveSellRule(rule, rep = 0) {
  const rates = getRates(rep);
  return {
    ...rule,
    maxWeekEff: (Number(rule.maxWeek) || 2) + (rates.sellCapBonus || 0),
    ptsEff: Math.max(1, Math.round((Number(rule.pts) || 3) * (rates.sellPriceMult || 1)))
  };
}

export function computeBountyRewardSpec(tier = 'C', difficulty = '★★', rawReward = '', rawBonusItem = '') {
  const lv = String(tier || 'C').trim().toUpperCase();
  const stars = (String(difficulty || '').match(/★/g) || []).length;
  const minRanges = {
    C: { minPts: 35, maxPts: 55, minRep: 6, maxRep: 10 },
    B: { minPts: 70, maxPts: 115, minRep: 12, maxRep: 18 },
    A: { minPts: 135, maxPts: 200, minRep: 20, maxRep: 28 },
    S: { minPts: 240, maxPts: 360, minRep: 32, maxRep: 48 }
  };
  const rg = minRanges[lv] || minRanges.C;
  const pM = String(rawReward || '').match(/(\d+)\s*暗网点/);
  const rM = String(rawReward || '').match(/(\d+)\s*声望/);
  let pts = pM ? Number(pM[1]) : Math.round(rg.minPts + cryptoRandomFloat() * (rg.maxPts - rg.minPts));
  let rep = rM ? Number(rM[1]) : Math.round(rg.minRep + cryptoRandomFloat() * (rg.maxRep - rg.minRep));
  if (pts < rg.minPts) pts = Math.round(rg.minPts + cryptoRandomFloat() * (rg.maxPts - rg.minPts));
  if (rep < rg.minRep) rep = Math.round(rg.minRep + cryptoRandomFloat() * (rg.maxRep - rg.minRep));
  // High-difficulty bonus (★★★+ or B/A/S tier): attach a real black market reward item!
  const isHighDiff = lv === 'S' || lv === 'A' || lv === 'B' || stars >= 3;
  let bonusItem = String(rawBonusItem || '').trim();
  if (isHighDiff && !bonusItem) {
    const pool = lv === 'S'
      ? MARKET_CATALOG.filter(x => x.rep >= 51)
      : (lv === 'A'
        ? MARKET_CATALOG.filter(x => x.rep >= 20 && x.rep <= 55)
        : MARKET_CATALOG.filter(x => x.rep >= 5 && x.rep <= 25));
    const chosen = pick(pool.length ? pool : MARKET_CATALOG);
    if (chosen) bonusItem = chosen.name;
  }
  const rewardStr = `${pts}暗网点 + ${rep}声望${bonusItem ? ` + 附赠【${bonusItem}】` : ''}`;
  return { pts, rep, bonusItem: isHighDiff ? bonusItem : '', rewardStr };
}

export const SPECIALTY_SELL_RULES = [
  { key: 'lingerie', label: '原味私物（丝袜/内衣/胖次）', pts: 3, repKey: '原味私物已售', maxWeek: 3, bagRe: /原味|内衣|内裤|胖次|丁字裤|胸罩|文胸|丝袜|黑丝|白丝|肉丝|网袜|连裤袜|过膝袜|长筒袜|渔网袜|手套|私物|贴身|沾精|湿透|换下|褪下|蕾丝|穿过的|余温/, excludeRe: /礼盒|套装|精油|药|项圈|震动|跳蛋|润滑|凭证|密钥|通行|卡/ },
  { key: 'semen', label: '精液/体液样本试管', pts: 4, repKey: '精液样本已售', maxWeek: 2, bagRe: /精液|白浊|样本|试管|采集瓶|采精|浓精|爱液|淫水|体液|避孕套|安全套|套子/, excludeRe: /礼盒|凭证|密钥|丝袜|黑丝|白丝|内裤|胖次|内衣|胸罩|手套/ },
  { key: 'milk', label: '核心鲜乳/母乳瓶装', pts: 8, repKey: '泌乳已售', maxWeek: 3, bagRe: /鲜乳|母乳|核心乳|乳汁|母奶|奶水|甜奶|奶瓶|泌乳|鲜奶/, excludeRe: /刺激精油|催乳药|礼盒|凭证|密钥/ },
  { key: 'photo', label: '高危外溢床照/视频/把柄', pts: 8, repKey: '外溢床照已售', maxWeek: 2, bagRe: /床照|密照|偷拍|录像|影像|春宫|视频|照片|裸照|私照|艳照|自拍|密录|留影|把柄|黑料|高潮照|母猪脸|音像|留证/, excludeRe: /凭证|密钥/ }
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

  const poolMeta = getCachedPoolMeta();
  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">里·樱华暗网悬赏总板</div>
          <div class="dp-sub">当前持有 <b style="color:#fde68a">${pts} 暗网点</b> · 声望 ${rep} · 每次一键刷新 4 单完整悬赏及全部相关人员档案</div>
          ${poolMeta ? `<div class="dp-sub" style="color:#a7f3d0;margin-top:2px">真随机抽签池：${poolMeta.fromWorldbook ? `已同步《${esc(poolMeta.booksUsed[0] || '世界书')}》` : '内置基础池'}（${poolMeta.surnameCount}姓×${poolMeta.givenCount}名 / ${poolMeta.bodyCount}体型 / ${poolMeta.mqiCount}名器）</div>` : ''}
        </div>
      </div>
      <div class="dp-row">
        <button class="dp-btn primary full" data-act="bounty-refresh-4">${ico('spark')}API 一键刷新 4 单悬赏（含全部相关人物档案）</button>
      </div>
    </div>

    <div class="dp-tabs">
      ${tabs.map(([id, lb]) => `<button class="dp-tab ${filter === id ? 'active' : ''}" data-act="bounty-filter" data-val="${id}">${lb}</button>`).join('')}
    </div>

    ${filtered.length > 0 ? `
      <div class="dp-row" style="justify-content:space-between;margin-bottom:8px">
        <span class="dp-sub">共 ${filtered.length} 单 · 点击卡片右侧「展开/收起」可折叠任务</span>
        <div class="dp-row" style="gap:5px">
          <button class="dp-btn sm" data-act="bounty-expand-all" data-val="1">全部展开</button>
          <button class="dp-btn sm" data-act="bounty-expand-all" data-val="0">全部收起</button>
        </div>
      </div>
    ` : ''}

    ${filtered.length === 0 ? `<div class="dp-empty">暂无此分类悬赏委托<br>点击上方按钮，一次性由 API 生成 4 单完整任务与全员档案</div>` : filtered.map(([title, t], bIdx) => {
      const stPhone = loadPhoneState();
      const renderCharAv = (charNm, sizeCls = '') => {
        const a = stPhone.characterArchive?.[charNm] || null;
        const imgId = a?.avatarId || (Array.isArray(a?.photoIds) ? a.photoIds[0] : '') || '';
        const hasImg = !!(imgId && getCachedImageUrl(imgId));
        if (hasImg) {
          return `<div style="cursor:pointer;flex:0 0 auto" data-act="open-lightbox" data-gallery="archive" data-char="${esc(charNm)}" data-img-id="${esc(imgId)}" title="点击全屏查看 / 左右滑动切图">${avatarHtml(charNm, imgId, sizeCls)}</div>`;
        }
        return `<div style="flex:0 0 auto">${avatarHtml(charNm, '', sizeCls)}</div>`;
      };
      const arc = stPhone.characterArchive?.[t.目标] || null;
      const p = t.目标档案 || (sd.暗网情报库 && sd.暗网情报库[t.目标]) || {};
      const relProfiles = Array.isArray(t.相关人员档案) ? t.相关人员档案 : [];
      const targetNai = ensureCrossoverTagInPrompt(arc?.userOverrides?.naiPrompt || p.生图英文提示词 || arc?.naiPrompt || buildCharacterNaiFromWorldbook({
        name: t.目标 || '',
        raceLabel: p.血统人种 || '',
        body: p.身材体型 || '',
        faceHair: p.五官肌发 || '',
        outfit: p.日常穿搭 || ''
      }), t.目标 || '');
      const isOpen = t.状态 === '可接取';
      const isAct = t.状态 === '进行中';
      const stCls = isAct ? 'rose' : (isOpen ? 'cyan' : (t.状态 === '已完成' ? 'emerald' : 'danger'));
      const expMap = ui.bountyExpanded && typeof ui.bountyExpanded === 'object' ? ui.bountyExpanded : {};
      const isExpanded = title in expMap ? !!expMap[title] : (filtered.length <= 2 || isAct);
      return `
        <div class="dp-card ${isAct ? 'accent' : ''}">
          <div class="dp-card-head" style="align-items:flex-start">
            ${renderCharAv(t.目标 || title)}
            <div style="min-width:0;flex:1 1 160px">
              <div class="dp-row" style="gap:5px;margin-bottom:5px">
                <span class="dp-badge ${tierBadge(t.等级 || 'C')}">${esc(t.等级 || 'C')}级</span>
                <span class="dp-badge ${stCls}">${esc(t.状态 || '可接取')}</span>
                <span class="dp-badge gold">${esc(t.完成难度 || '★★')}</span>
                <span class="dp-badge">${esc(t.魔导阶级 || '一阶魔导士')}</span>
              </div>
              <div class="dp-card-title">${esc(title)}</div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex:0 0 auto">
              <div class="dp-shop-price">${esc(t.报酬 || '15暗网点')}</div>
              <button class="dp-btn sm" data-act="bounty-toggle" data-title="${esc(title)}">${isExpanded ? '收起详情 ▲' : '展开详情 ▼'}</button>
            </div>
          </div>
          <div class="dp-sub">核心目标：<b style="color:#fdf2f8">${esc(t.目标 || '未知')}</b> · 委托人：${esc(t.委托人 || '匿名')} · 期限：${esc(t.期限 || '7天')} · 风险：${esc(t.风险 || '中')}</div>
          ${t.附带商品奖励 ? `<div class="dp-sub" style="margin-top:4px;color:#a7f3d0">${ico('gift')} <b>高难附赠商品奖励：</b>${esc(t.附带商品奖励)}（交付验货自动入包）</div>` : ''}

          ${isExpanded ? `
            <div class="dp-shop-desc">${esc(t.要求 || '')}</div>

            ${p && (p.身材体型 || p.性格 || p.五官肌发 || p.五维预备名器) ? `
              <div class="dp-kv">
                <div><b>核心目标设定：</b>${esc(t.目标)}（${esc(p.年龄 || '')} · ${esc(p.身材体型 || '')} · 意志:${esc(p.意志等级 || '普通')}）</div>
                ${p.身份职业 ? `<div><b>身份与职业：</b>${esc(p.身份职业)}</div>` : ''}
                ${p.血统人种 ? `<div><b>血统/出身：</b>${esc(p.血统人种)}</div>` : ''}
                ${p.性格 ? `<div><b>性格四维：</b>${esc(p.性格)}</div>` : ''}
                ${p.五官肌发 ? `<div><b>五官肌发：</b>${esc(p.五官肌发)}</div>` : ''}
                ${p.日常穿搭 ? `<div><b>日常穿搭：</b>${esc(p.日常穿搭)}</div>` : ''}
                ${p.五维预备名器 ? `<div><b>完整五维名器：</b>${esc(p.五维预备名器)}</div>` : ''}
                ${p.偶遇地点 ? `<div><b>偶遇地点：</b>${esc(p.偶遇地点)}（${esc(p.常去原因 || '')}）</div>` : ''}
                ${p.隐秘弱点与背景 ? `<div><b>隐秘弱点：</b>${esc(p.隐秘弱点与背景)}</div>` : ''}
              </div>` : ''}

            <div class="dp-kv" style="margin-top:7px;border-color:rgba(244,114,182,0.32)">
              <div class="dp-row" style="justify-content:space-between;margin-bottom:5px;gap:5px">
                <b style="color:#f9a8d4">核心目标生图提示词 (NAI v4.5)</b>
                <div class="dp-row" style="gap:4px">
                  <button class="dp-btn gold sm" style="padding:2px 7px;font-size:10px" data-act="bounty-recalc-nai" data-idx="${bIdx}" data-title="${esc(title)}" data-name="${esc(t.目标 || '')}">${ico('refresh')}本地重算</button>
                  <button class="dp-btn sm" style="padding:2px 7px;font-size:10px" data-act="bounty-weight-nai" data-idx="${bIdx}" data-race="${esc(p.血统人种 || '')}">+人种加权</button>
                </div>
              </div>
              <textarea class="dp-textarea" id="dp-bounty-nai-${bIdx}" style="min-height:66px;font-size:11px;font-family:monospace">${esc(targetNai)}</textarea>
              <div class="dp-row" style="margin-top:6px;gap:6px">
                <button class="dp-btn primary sm" data-act="bounty-gen-img" data-idx="${bIdx}" data-title="${esc(title)}" data-name="${esc(t.目标 || '')}">${ico('image')}${relProfiles.length ? `一键全员生图 (核心+相关${relProfiles.length}人)` : '生成核心人物图片'}</button>
                ${relProfiles.length ? `<button class="dp-btn sm" data-act="bounty-gen-core-only" data-idx="${bIdx}" data-title="${esc(title)}" data-name="${esc(t.目标 || '')}">仅生核心</button>` : ''}
                <button class="dp-btn gold sm" data-act="wd-char-multiview" data-name="${esc(t.目标 || '')}">多视角3图</button>
                <button class="dp-btn sm" data-act="bounty-save-nai" data-idx="${bIdx}" data-title="${esc(title)}" data-name="${esc(t.目标 || '')}">保存词条</button>
              </div>
              <div class="dp-chip-group" style="margin-top:6px">
                <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-bounty-nai-${bIdx}" data-angle-id="front" data-char="${esc(t.目标 || '')}">正面</button>
                <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-bounty-nai-${bIdx}" data-angle-id="back" data-char="${esc(t.目标 || '')}">背面</button>
                <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-bounty-nai-${bIdx}" data-angle-id="high" data-char="${esc(t.目标 || '')}">俯视</button>
                <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-bounty-nai-${bIdx}" data-angle-id="low" data-char="${esc(t.目标 || '')}">仰视</button>
                <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-bounty-nai-${bIdx}" data-angle-id="closeup" data-char="${esc(t.目标 || '')}">特写</button>
              </div>
            </div>

            ${relProfiles.length ? `
              <div class="dp-kv" style="border-color:rgba(167,139,250,0.3)">
                <div style="color:#ddd6fe;font-weight:700;margin-bottom:4px">相关人员完整档案（共 ${relProfiles.length} 人 · 已自动存入人物档案库）</div>
                ${relProfiles.map((rp, ri) => {
                  const rName = rp.姓名 || '关联人物';
                  const rArc = (stPhone.characterArchive && stPhone.characterArchive[rName]) || {};
                  const rMvu = (sd.魔导士 && sd.魔导士[rName]) || null;
                  const rInMvu = !!rMvu;
                  const rNai = ensureCrossoverTagInPrompt(rArc.userOverrides?.naiPrompt || rp.生图提示词 || rArc.naiPrompt || '', rName);
                  const rCombat = rp.战斗职业 || rp.combatClass || rMvu?.战斗职业 || rArc.combatClass || '';
                  const rOrigin = rp.出身 || rp.origin || rMvu?.出身 || rArc.origin || '';
                  const rFamily = rp.家族名 || rp.familyName || rMvu?.家族名 || rArc.familyName || '';
                  const rBody = rp.身材体型 || rArc.body || (rMvu?.体型 ? `身高${rMvu.体型.身高cm || '?'}cm · ${rMvu.体型.三围 || ''}（${rMvu.体型.臀级 || '?'}级臀·${rMvu.体型.身材模板 || ''}）` : '');
                  const rFaceHair = rp.五官肌发 || rArc.faceHair || rp.外貌身材 || rMvu?.容貌 || '';
                  const rOutfit = rp.日常穿搭 || rArc.outfit || rMvu?.衣着 || '';
                  const rMeiki = rp.五维预备名器 || rArc.meiki5d || '';
                  const rPers = rp.性格特点 || rArc.personality || '';
                  return `
                  <div style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.06)">
                    <div style="display:flex;align-items:flex-start;gap:9px">
                      ${renderCharAv(rName)}
                      <div style="min-width:0;flex:1">
                        <div><b>${esc(rName)}</b>${rInMvu ? ` <span class="dp-badge emerald">MVU在线</span>` : ''}${findCrossoverCharTag(rName) ? ` <span class="dp-badge gold">同人原著</span>` : ''}（${esc(rp.关系 || '关联')} · ${esc(rp.年龄 || rArc.age || '')} · ${esc(rp.魔导阶级 || rMvu?.境界 || rArc.rank || '')} · 意志:${esc(rp.意志等级 || rMvu?.意志等级 || rArc.will || '普通')}）</div>
                        ${(rp.身份职业 || rCombat || rOrigin) ? `<div class="dp-sub">身份/战职/出身：${esc(rp.身份职业 || rMvu?.身份 || rArc.role || '')}${rCombat ? ` · 战职:${esc(rCombat)}` : ''}${rOrigin ? ` · 出身:${esc(rOrigin)}${rFamily && rFamily !== '无' ? `(${esc(rFamily)})` : ''}` : ''}</div>` : ''}
                        ${rBody ? `<div class="dp-sub">身高三围：${esc(rBody)}</div>` : ''}
                        ${rFaceHair ? `<div class="dp-sub">五官肌发：${esc(rFaceHair)}</div>` : ''}
                        ${rOutfit ? `<div class="dp-sub">穿搭：${esc(rOutfit)}</div>` : ''}
                        ${rMeiki ? `<div class="dp-sub">五维名器：${esc(rMeiki)}</div>` : ''}
                        ${rPers ? `<div class="dp-sub">性格四维：${esc(rPers)}</div>` : ''}
                        ${(rp.隐秘弱点 || rArc.weakness) ? `<div class="dp-sub">弱点：${esc(rp.隐秘弱点 || rArc.weakness)}</div>` : ''}
                        ${rNai ? `<div class="dp-sub" style="font-family:monospace;font-size:10px;color:#cbd5e1;margin-top:3px">NAI：${esc(rNai.slice(0, 140))}${rNai.length > 140 ? '...' : ''}</div>` : ''}
                        <div class="dp-row" style="margin-top:5px">
                          <button class="dp-btn primary sm" data-act="bounty-gen-rel-img" data-title="${esc(title)}" data-ridx="${ri}" data-name="${esc(rName)}">${ico('image')}生图</button>
                          <button class="dp-btn gold sm" data-act="bounty-recalc-rel-nai" data-title="${esc(title)}" data-ridx="${ri}" data-name="${esc(rName)}">${ico('refresh')}本地重算</button>
                          <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(rName)}">${ico('archive')}档案</button>
                          <button class="dp-btn ${rInMvu ? 'violet' : 'emerald'} sm" data-act="archive-push-mvu" data-name="${esc(rName)}">${rInMvu ? `${ico('refresh')}同步MVU` : '+ 填入MVU'}</button>
                          ${rInMvu ? `<button class="dp-btn danger sm" data-act="archive-remove-mvu" data-name="${esc(rName)}">${ico('trash')}删MVU</button>` : ''}
                          <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(rName)}">${ico('userPlus')}加好友</button>
                        </div>
                      </div>
                    </div>
                  </div>`;
                }).join('')}
              </div>` : ''}
          ` : ''}

          <div class="dp-row" style="margin-top:10px">
            ${isOpen ? `<button class="dp-btn primary sm" data-act="bounty-accept" data-title="${esc(title)}">${ico('check')}接受任务</button>` : ''}
            ${isAct ? `<button class="dp-btn emerald sm" data-act="bounty-complete" data-title="${esc(title)}">${ico('check')}交付验货领奖</button>` : ''}
            <button class="dp-btn violet sm" data-act="bounty-gen-img" data-idx="${bIdx}" data-title="${esc(title)}" data-name="${esc(t.目标 || '')}">${ico('image')}${relProfiles.length ? `全员生图(${relProfiles.length + 1})` : '生图'}</button>
            <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(t.目标 || '')}">${ico('archive')}目标档案</button>
            ${t.目标 ? (() => {
              const tInMvu = !!(sd.魔导士 && sd.魔导士[t.目标]);
              return `<button class="dp-btn ${tInMvu ? 'violet' : 'emerald'} sm" data-act="archive-push-mvu" data-name="${esc(t.目标)}">${tInMvu ? `${ico('refresh')}同步目标MVU` : '+ 目标填入MVU'}</button>${tInMvu ? `<button class="dp-btn danger sm" data-act="archive-remove-mvu" data-name="${esc(t.目标)}">${ico('trash')}删MVU</button>` : ''}`;
            })() : ''}
            <button class="dp-btn sm" data-act="bounty-sync-to-st" data-title="${esc(title)}">${ico('send')}同步到酒馆框</button>
            <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(t.目标 || '')}">${ico('userPlus')}加好友</button>
            ${!isAct ? `<button class="dp-btn danger sm" data-act="bounty-delete" data-title="${esc(title)}">${ico('trash')}移除</button>` : `<button class="dp-btn danger sm" data-act="bounty-abandon" data-title="${esc(title)}">放弃</button>`}
          </div>
        </div>`;
    }).join('')}
  `;
}

function makeBuiltinSkeleton(b, pools) {
  const fallback = rollFullSkeleton(pools, { forceLocal: true });
  const idStr = b.fullIdentity || b.identity || '圣樱院在籍人员';
  const sk = {
    name: b.name,
    isForeign: /异域|混血|北欧|斯拉夫|拉美|黑皮/.test(b.raceLabel || ''),
    age: b.age || '18岁',
    gradeLabel: idStr,
    combatClass: fallback.combatClass,
    jobType: '内置设定身份',
    socialJob: idStr,
    identitySummary: `${idStr}｜战斗:${fallback.combatClass}`,
    raceLabel: b.raceLabel || '世界书内置角色',
    skin: b.skin || fallback.skin,
    origin: b.raceLabel || fallback.origin,
    residency: idStr,
    heightCm: b.heightCm || fallback.heightCm,
    bwh: b.bwh || fallback.bwh,
    cup: b.cup || fallback.cup,
    hipLv: b.hipLv || fallback.hipLv,
    bodyTemplate: b.bodyTemplate || fallback.bodyTemplate,
    body: b.body || fallback.body,
    will: /四阶|五阶|圣域/.test(b.rank) ? '坚固' : '普通',
    personality: b.personality || fallback.personality,
    personalityObj: fallback.personalityObj,
    appearanceObj: fallback.appearanceObj,
    faceHair: b.faceHair || fallback.faceHair,
    outfit: b.outfit || fallback.outfit,
    meikiObj: (b.meikiObj && b.meikiObj.main) ? b.meikiObj : fallback.meikiObj,
    meiki5d: b.meiki5d || fallback.meiki5d,
    background: b.background || ''
  };
  sk.imgPromptHint = buildCharacterNaiFromWorldbook({
    name: b.name,
    age: sk.age,
    raceLabel: b.raceLabel,
    skin: sk.skin,
    body: sk.body,
    faceHair: sk.faceHair,
    outfit: sk.outfit
  });
  return sk;
}

export async function apiRefreshBountyBatch() {
  const sd = readMvuVars().stat_data;
  const { pools, builtin } = await refreshParsedWorldbook();
  const wbCtx = await getSelectedContextForAPI();
  const rep = sd.主角.暗网声望;
  const allowedTiers = rep >= 81 ? ['C', 'B', 'A', 'S'] : (rep >= 51 ? ['C', 'B', 'A'] : (rep >= 21 ? ['C', 'B'] : ['C', 'B']));
  const tierToRank = { C: ['未入阶/见习', '一阶魔导士'], B: ['二阶魔导士'], A: ['三阶魔导士'], S: ['四阶魔导士', '五阶圣域魔导士'] };

  // Roll 4 core targets (with real Worldbook traits if a builtin character is drawn!) + 2 EJS sub-skeletons per task (4 + 8 = 12 rolls)
  const batchSkels = [];
  const usedNames = new Set();
  for (let i = 0; i < 4; i++) {
    const tier = allowedTiers[i % allowedTiers.length];
    const useBuiltin = builtin[tier] && builtin[tier].length && cryptoRandomFloat() < 0.3;
    let sk = null, name = '', rank = pick(tierToRank[tier]), src = 'EJS抽取', ident = '';

    if (useBuiltin) {
      const avail = builtin[tier].filter(x => !usedNames.has(x.name));
      const b = pick(avail.length ? avail : builtin[tier]);
      if (b) {
        name = b.name;
        rank = b.rank;
        src = '内置角色';
        ident = b.fullIdentity || b.identity || '';
        sk = makeBuiltinSkeleton(b, pools);
      }
    }
    if (!sk) {
      sk = rollFullSkeleton(pools, { tier, forceForeign: i === 3 && cryptoRandomFloat() < 0.5 });
      name = sk.name;
    }
    usedNames.add(name);

    // Roll 2 independent related-person skeletons from EJS/crypto pools
    const relSkels = [];
    for (let j = 0; j < 2; j++) {
      let rSk = rollFullSkeleton(pools, { forceForeign: sk.isForeign && cryptoRandomFloat() < 0.6 });
      if (usedNames.has(rSk.name)) rSk = rollFullSkeleton(pools);
      usedNames.add(rSk.name);
      relSkels.push(rSk);
    }

    batchSkels.push({ idx: i + 1, tier, rank, src, name, ident, sk, relSkels });
  }

  const cfg = loadConfig();
  const skelText = batchSkels.map(b => {
    const relLine = b.relSkels.map((rs, k) =>
      `  - 关联人物${k + 1}实抽骨架：姓名:${rs.name}｜年龄:${rs.age}｜身份:${rs.identitySummary}｜血统:${rs.raceLabel}｜肤色:${rs.skin}｜身高三围:${rs.body}｜意志:${rs.will}｜性格:${rs.personality}｜五官肌发:${rs.faceHair}｜穿搭:${rs.outfit}｜完整五维名器:${rs.meiki5d}`
    ).join('\n');
    return `【第${b.idx}单核心骨架】等级:${b.tier}｜阶级:${b.rank}｜来源:${b.src}｜目标:${b.name}${b.ident ? `(${b.ident})` : ''}｜年龄:${b.sk.age}｜学段身份:${b.sk.identitySummary}｜血统:${b.sk.raceLabel}｜肤色:${b.sk.skin}｜身高三围体型:${b.sk.body}｜意志:${b.sk.will}｜性格:${b.sk.personality}｜五官肌发:${b.sk.faceHair}｜穿搭:${b.sk.outfit}｜完整五维名器:${b.sk.meiki5d}${b.sk.background ? `｜背景:${b.sk.background}` : ''}\n${relLine}`;
  }).join('\n\n');

  const userPrompt = `主角暗网声望:${rep}，暗网点数:${sd.主角.暗网点数}。\n请严格保留以下【4份核心骨架 + 8份关联人物实抽骨架】（不可篡改任何姓名、年龄、高几/大学/成年身份与兼职/副职/全职职业、身高/三围/罩杯臀级、五官、四维性格、完整五维名器；若来源为「内置角色」则务必忠实沿用她在世界书中的原设背景与关系），一次性生成【4单】完整悬赏委托：\n${skelText}\n\n【已挂载世界书参考（${wbCtx.booksCount || 0}本 / ${wbCtx.count}条）】\n${wbCtx.text.slice(0, 7000)}`;
  const raw = await callDarknetLLM(cfg.prompts.bounty, userPrompt, { jsonMode: true, maxTokens: 4200 });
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
      const targetNai = applyRaceWeightsToPrompt(item.生图提示词 || b.sk.imgPromptHint, `${b.sk.raceLabel || ''} ${b.sk.skin || ''}`, targetName);
      const rawRels = Array.isArray(item.相关人员档案) && item.相关人员档案.length
        ? item.相关人员档案
        : b.relSkels.map(rs => ({ 姓名: rs.name, 关系: '关联人物' }));
      const relProfiles = rawRels.map((rp, rIdx) => {
        const rs = b.relSkels[rIdx] || rollFullSkeleton(pools);
        const rName = rp.姓名 || rs.name;
        const rBody = (rp.身材体型 && /身高|B\d+/.test(rp.身材体型)) ? rp.身材体型 : rs.body;
        const rMeiki = (rp.五维预备名器 && /屄|口|肛|臀/.test(rp.五维预备名器)) ? rp.五维预备名器 : rs.meiki5d;
        return {
          姓名: rName,
          关系: rp.关系 || '相关人员',
          年龄: rp.年龄 || rs.age || '20岁',
          发育阶段: rs.devStage || '成型期',
          魔导阶级: rp.魔导阶级 || '一阶魔导士',
          身份职业: rp.身份职业 || rs.identitySummary || '',
          战斗职业: rs.combatClass,
          社会身份或副职: rs.socialJob,
          出身: rs.origin,
          家族名: rs.familyName,
          血统人种: rp.血统人种 || rs.raceLabel || '',
          skin: rs.skin,
          身材体型: rBody,
          heightCm: rs.heightCm,
          bwh: rs.bwh,
          cup: rs.cup,
          hipLv: rs.hipLv,
          bodyTemplate: rs.bodyTemplate,
          意志等级: rp.意志等级 || rs.will || '普通',
          五官肌发: rp.五官肌发 || rs.faceHair || rp.外貌身材 || '',
          外貌身材: rp.外貌身材 || `${rBody} · ${rs.faceHair}`,
          日常穿搭: rp.日常穿搭 || rs.outfit || '',
          五维预备名器: rMeiki,
          meikiObj: rs.meikiObj,
          personalityObj: rs.personalityObj,
          appearanceObj: rs.appearanceObj,
          combatClass: rs.combatClass,
          socialJob: rs.socialJob,
          origin: rs.origin,
          familyName: rs.familyName,
          devStage: rs.devStage,
          性格特点: rp.性格特点 || rs.personality || '',
          隐秘弱点: rp.隐秘弱点 || '',
          生图提示词: applyRaceWeightsToPrompt(rp.生图提示词 || rs.imgPromptHint, `${rs.raceLabel || ''} ${rs.skin || ''} ${rp.外貌身材 || ''}`, rName)
        };
      });

      const relNames = [targetName + '（核心目标）', ...relProfiles.map(x => `${x.姓名}（${x.关系}）`)];
      const profile = {
        年龄: b.sk.age || '20岁',
        发育阶段: b.sk.devStage || '成型期',
        魔导阶级: item.魔导阶级 || b.rank,
        身份职业: b.sk.identitySummary || '',
        战斗职业: b.sk.combatClass || '',
        社会身份或副职: b.sk.socialJob || '',
        出身: b.sk.origin || '庶民',
        家族名: b.sk.familyName || '无',
        血统人种: b.sk.raceLabel,
        身材体型: b.sk.body,
        意志等级: b.sk.will,
        性格: b.sk.personality,
        五官肌发: b.sk.faceHair,
        日常穿搭: b.sk.outfit,
        五维预备名器: b.sk.meiki5d,
        偶遇地点: item.偶遇地点 || '新东京暗网接头坐标',
        常去原因: item.常去原因 || '',
        隐秘弱点与背景: item.隐秘弱点 || b.sk.background || '',
        生图英文提示词: targetNai
      };

      const rewardSpec = computeBountyRewardSpec(
        item.等级 || b.tier,
        item.完成难度 || (b.tier === 'S' ? '★★★★★' : b.tier === 'A' ? '★★★★' : b.tier === 'B' ? '★★★' : '★★'),
        item.报酬 || '',
        item.附带商品奖励 || ''
      );
      d.暗网委托[title] = {
        等级: item.等级 || b.tier,
        魔导阶级: item.魔导阶级 || b.rank,
        完成难度: item.完成难度 || (b.tier === 'S' ? '★★★★★' : b.tier === 'A' ? '★★★★' : b.tier === 'B' ? '★★★' : '★★'),
        来源: item.来源 || b.src,
        目标: targetName,
        相关人员: relNames,
        相关人员档案: relProfiles,
        委托人: item.委托人 || '里·樱华匿名金主',
        类型: item.类型 || '暗网机密委托',
        要求: item.要求 || '',
        报酬: rewardSpec.rewardStr,
        附带商品奖励: rewardSpec.bonusItem || '',
        期限: item.期限 || '7天',
        风险: item.风险 || '中',
        违约惩罚: item.违约惩罚 || '扣15暗网点/-5声望',
        状态: '可接取',
        目标档案: profile
      };
      createdTitles.push(title);

      // Automatically save core target & every related person with FULL EJS + MVU fields into unified Character Archive!
      upsertCharacterArchive({
        name: targetName,
        originKinds: ['bounty'],
        source: `悬赏目标(${item.等级 || b.tier}级)`,
        role: profile.身份职业 || '',
        combatClass: b.sk.combatClass,
        socialJob: b.sk.socialJob,
        origin: b.sk.origin,
        familyName: b.sk.familyName,
        devStage: b.sk.devStage,
        rank: profile.魔导阶级,
        age: profile.年龄,
        raceLabel: b.sk.raceLabel,
        skin: b.sk.skin,
        heightCm: b.sk.heightCm,
        bwh: b.sk.bwh,
        cup: b.sk.cup,
        hipLv: b.sk.hipLv,
        bodyTemplate: b.sk.bodyTemplate,
        body: profile.身材体型,
        will: profile.意志等级,
        personality: profile.性格,
        personalityObj: b.sk.personalityObj,
        appearanceObj: b.sk.appearanceObj,
        faceHair: profile.五官肌发,
        outfit: profile.日常穿搭,
        meiki5d: profile.五维预备名器,
        meikiObj: b.sk.meikiObj,
        routine: `${profile.偶遇地点}｜${profile.常去原因}`,
        weakness: profile.隐秘弱点与背景,
        naiPrompt: targetNai
      });
      for (const rp of relProfiles) {
        upsertCharacterArchive({
          name: rp.姓名,
          originKinds: ['bounty'],
          source: `悬赏相关人员(${targetName}·${rp.关系})`,
          relation: `${targetName}的${rp.关系}`,
          rank: rp.魔导阶级,
          age: rp.年龄,
          devStage: rp.devStage,
          role: rp.身份职业,
          combatClass: rp.combatClass,
          socialJob: rp.socialJob,
          origin: rp.origin,
          familyName: rp.familyName,
          raceLabel: rp.血统人种,
          skin: rp.skin,
          heightCm: rp.heightCm,
          bwh: rp.bwh,
          cup: rp.cup,
          hipLv: rp.hipLv,
          bodyTemplate: rp.bodyTemplate,
          body: rp.身材体型,
          will: rp.意志等级,
          faceHair: rp.五官肌发 || rp.外貌身材,
          outfit: rp.日常穿搭,
          meiki5d: rp.五维预备名器,
          meikiObj: rp.meikiObj,
          personality: rp.性格特点,
          personalityObj: rp.personalityObj,
          appearanceObj: rp.appearanceObj,
          weakness: rp.隐秘弱点,
          naiPrompt: rp.生图提示词
        });
      }
    }
  });
  return createdTitles;
}

/* ==================== 2. 情报档案 (Intel Broker — Parallel Rank Range + 6 Tracks) ==================== */
const INTEL_LUXURY_FIXED_ITEMS = [
  { name: '高定全套礼盒', qty: 2, desc: '暗网顶奢定制礼盒（真丝晚礼服/超薄吊带丝袜/细高跟/蕾丝情趣内衣成套），赠予或强制换装极易拉高羞耻与好感' },
  { name: 'CAD暗频全套情趣玩具箱', qty: 1, desc: '含暗频遥控跳蛋、震动肛塞、乳夹与束缚环的全套魔导情趣调教箱，可直接接入CAD暗频遥控' },
  { name: '暴乳泌乳刺激精油', qty: 2, desc: '黑市高纯度草本魔导精油，涂抹胸乳可迅速令乳晕充血敏感、诱发饱满涨奶与泌乳潮吹反应' },
  { name: '高浓度催情润滑油', qty: 2, desc: '无色无味速效催情润滑液，接触黏膜30秒即令下体滚烫泛滥、理性松动' },
  { name: '超频暗网调校芯片', qty: 1, desc: '高阶魔导暗频增幅芯片，可令CAD催情脉冲与傀儡印记穿透高阶魔导士意志防线' },
  { name: '加密免检通行令', qty: 1, desc: '圣樱院安保暗门与VIP私密密室通用免检凭证，夜间跨区潜入与封闭审讯零阻力' }
];

const INTEL_LUXURY_RANDOM_POOL = [
  { name: '暗频远程双频跳蛋套装', qty: 1, desc: '可同时植入两位目标体内的双通道隐蔽遥控跳蛋，支持同步震频共鸣' },
  { name: '极薄透肉油光丝袜礼盒', qty: 2, desc: '0D超薄油光亮面连裤丝袜与开档吊带袜组合，撕扯手感极佳' },
  { name: '魅魔费洛蒙香薰蜡烛', qty: 2, desc: '密室点燃10分钟内释放高浓度催情费洛蒙，令室内女性呼吸急促、主动贴近' },
  { name: '魔导丝绸拘束绳套', qty: 1, desc: '吸魔柔韧真丝捆绑绳，越挣扎越贴合曲线并微微传导酥麻电流' },
  { name: '深喉脱敏蜜桃喷雾', qty: 2, desc: '瞬间消除咽喉干呕反射并强化口腔敏感度，令口交吞吐更深更持久' },
  { name: '隐形微针留影魔导镜', qty: 1, desc: '可悄无声息记录密室调教高清画面的隐蔽留影装置，专治嘴硬目标的终极把柄' }
];

export function inferIntelPurchaseCost(d = {}) {
  const direct = Number(d?.购买价格 ?? d?.cost ?? 0);
  if (Number.isFinite(direct) && direct > 0) return Math.round(direct);
  const label = String(d?.赛道标签 || d?.职业类别 || '');
  const matched = INTEL_TRACKS.find(tr => label && (label.includes(tr.label) || label.includes(tr.cat) || tr.label.includes(label)));
  return matched ? matched.cost : 10;
}

export function getIntelRelatedProfiles(nm, d = {}, stPhone = null) {
  const st = stPhone || loadPhoneState();
  if (Array.isArray(d?.相关人员档案) && d.相关人员档案.length) {
    return d.相关人员档案;
  }
  return Object.values(st.characterArchive || {})
    .filter(x => x && x.name && x.name !== nm && String(x.relation || '').startsWith(`${nm}的`))
    .map(x => ({
      姓名: x.name,
      关系: String(x.relation || '').replace(`${nm}的`, ''),
      年龄: x.age || '',
      魔导阶级: x.rank || '',
      身份职业: x.role || '',
      外貌身材: x.faceHair || x.body || '',
      性格特点: x.personality || '',
      隐秘弱点: x.weakness || '',
      生图提示词: x.naiPrompt || ''
    }));
}

export function getIntelThreePersonProgress(nm, d = {}, sdArg = null, stArg = null) {
  const sd = sdArg || readMvuVars().stat_data;
  const st = stArg || loadPhoneState();
  const rels = getIntelRelatedProfiles(nm, d, st);
  const mvuMap = sd.魔导士 || {};
  const makeMember = (name, relation, isCore, fallbackObj = {}) => {
    const m = mvuMap[name] || null;
    const inMvu = !!m;
    const corruption = inMvu ? (Number(m.堕落值 ?? m.堕落度 ?? 0) || 0) : 0;
    const favor = inMvu ? (Number(m.好感值 ?? m.好感度 ?? 0) || 0) : 0;
    const lust = inMvu ? (Number(m.性欲值 ?? 0) || 0) : 0;
    return {
      name,
      relation,
      isCore,
      inMvu,
      corruption,
      favor,
      lust,
      reached50: inMvu && corruption >= 50,
      breached25: inMvu && corruption >= 25,
      role: m?.身份 || fallbackObj.role || '',
      rank: m?.境界 || m?.魔导阶级 || fallbackObj.rank || '',
      weakness: m?.把柄 || fallbackObj.weakness || '',
      personality: (typeof m?.性格 === 'string' ? m.性格 : [m?.性格?.底色, m?.性格?.主色调, m?.性格?.反差主打方向].filter(Boolean).join('/')) || fallbackObj.personality || ''
    };
  };
  const members = [
    makeMember(nm, '核心目标', true, {
      role: d.具体职业 || d.赛道标签 || '',
      rank: d.魔导阶级 || '',
      weakness: d.隐秘弱点与背景 || '',
      personality: d.性格 || ''
    }),
    ...rels.slice(0, 2).map(rp => makeMember(rp.姓名 || '关联人物', rp.关系 || '关联人员', false, {
      role: rp.身份职业 || '',
      rank: rp.魔导阶级 || '',
      weakness: rp.隐秘弱点 || '',
      personality: rp.性格特点 || ''
    }))
  ];
  const purchaseCost = inferIntelPurchaseCost(d);
  const rewardPts = purchaseCost * 10;
  const claimedInfo = (st.intelClaimedRewards && st.intelClaimedRewards[nm]) || null;
  const reachedCount = members.filter(m => m.reached50).length;
  const hasFullThree = members.length >= 3;
  return {
    key: nm,
    members,
    hasFullThree,
    reachedCount,
    totalCount: members.length,
    purchaseCost,
    rewardPts,
    claimed: !!claimedInfo,
    claimedInfo,
    canClaim: hasFullThree && reachedCount >= 3 && !claimedInfo
  };
}

export async function claimIntelTripleCorruptionReward(nm) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const d = sd.暗网情报库 && sd.暗网情报库[nm];
  if (!d) throw new Error('未在暗网情报库中找到该情报卷宗');
  const prog = getIntelThreePersonProgress(nm, d, sd, st);
  if (prog.claimed) throw new Error('该情报卷宗的 10 倍全员堕落赏金已经领取过了');
  if (!prog.hasFullThree) throw new Error('当前卷宗不足 3 人，请先补全第 3 名关联人物');
  if (prog.reachedCount < 3) {
    const pending = prog.members.filter(m => !m.reached50).map(m => `${m.name}(${m.inMvu ? m.corruption + '/50' : '未入MVU'})`).join('、');
    throw new Error(`尚未达成全员 3 人堕落≥50，待攻略：${pending}`);
  }

  // Pick 2 distinct random rare black-market items
  const shuffled = [...INTEL_LUXURY_RANDOM_POOL].sort(() => cryptoRandomFloat() - 0.5);
  const randomBonus = shuffled.slice(0, 2);
  const allLoot = [...INTEL_LUXURY_FIXED_ITEMS, ...randomBonus];

  await writeMvuVars((draft) => {
    if (!draft.主角) draft.主角 = {};
    draft.主角.暗网点数 = (Number(draft.主角.暗网点数) || 0) + prog.rewardPts;
    draft.主角.暗网声望 = (Number(draft.主角.暗网声望) || 0) + 40;
    if (!draft.主角.物品栏 || typeof draft.主角.物品栏 !== 'object') draft.主角.物品栏 = {};
    for (const item of allLoot) {
      const prev = draft.主角.物品栏[item.name];
      const prevQty = (prev && typeof prev === 'object') ? (Number(prev.数量) || 0) : 0;
      draft.主角.物品栏[item.name] = {
        数量: prevQty + item.qty,
        描述: item.desc
      };
    }
  });

  const stNow = loadPhoneState();
  if (!stNow.intelClaimedRewards || typeof stNow.intelClaimedRewards !== 'object') stNow.intelClaimedRewards = {};
  const lootSummary = allLoot.map(x => `${x.name}×${x.qty}`).join('、');
  stNow.intelClaimedRewards[nm] = {
    claimedAt: Date.now(),
    cost: prog.purchaseCost,
    rewardPts: prog.rewardPts,
    prestige: 40,
    members: prog.members.map(m => `${m.name}(堕落${m.corruption})`),
    loot: lootSummary
  };
  stNow.arenaNotes = stNow.arenaNotes || [];
  stNow.arenaNotes.unshift({
    ts: Date.now(),
    text: `🏆 情报密卷【${nm}】三人组（${prog.members.map(m => m.name).join(' / ')}）全员堕落≥50验收通过！获得 10 倍返点 +${prog.rewardPts} 暗网点、+40 暗网声望及暗网豪华礼包（${lootSummary}）。`
  });
  stNow.arenaNotes = stNow.arenaNotes.slice(0, 60);
  savePhoneState(stNow);
  return stNow.intelClaimedRewards[nm];
}

export async function apiSupplementIntelThirdMember(nm) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const d = sd.暗网情报库 && sd.暗网情报库[nm];
  if (!d) throw new Error('未找到该情报卷宗');
  const existingRels = getIntelRelatedProfiles(nm, d, st);
  const needCount = Math.max(0, 2 - existingRels.length);
  if (needCount === 0) return { added: 0, members: existingRels };

  const pools = await getLiveEjsPools();
  const usedNames = new Set([nm, ...existingRels.map(r => r.姓名), ...Object.keys(sd.魔导士 || {})]);
  const newSkels = [];
  for (let i = 0; i < needCount; i++) {
    const rs = rollFullSkeleton(pools, { forceTier: '普通' });
    let tries = 0;
    while (usedNames.has(rs.name) && tries < 6) {
      rs.name = rollFullSkeleton(pools).name;
      tries++;
    }
    usedNames.add(rs.name);
    newSkels.push(rs);
  }
  const sys = `你是《现代魔导学院》暗网情报补全官。请为核心目标【${nm}】补全 ${needCount} 位女性关联人物，必须与核心人物及已有亲友构成强情感/利益/伦理纠葛，方便长线连锁攻略！返回单个合法 JSON：{"补全人员":[{"姓名":"...","关系":"闺蜜/姐姐/母亲/学生/女上司/对手等","年龄":"...","魔导阶级":"...","身份职业":"...","隐秘弱点":"具体可被利用的秘密与对核心目标的微妙心结","生图提示词":"完整英文NAI标签"}]}`;
  const userMsg = JSON.stringify({
    核心目标: { 姓名: nm, 职业: d.具体职业, 性格: d.性格, 弱点: d.隐秘弱点与背景, 家庭: d.配偶与家庭 },
    已有关联人物: existingRels.map(r => ({ 姓名: r.姓名, 关系: r.关系, 身份: r.身份职业 })),
    强制套用骨架: newSkels.map(s => ({ 姓名: s.name, 年龄: s.age, 身份: s.identitySummary, 身材: s.body, 五官肌发: s.faceHair, 性格: s.personality, 穿搭: s.outfit, 名器: s.meiki5d }))
  });
  const raw = await callDarknetLLM(sys, userMsg, { jsonMode: true, maxTokens: 2000 });
  const parsed = extractJsonBlock(raw) || {};
  const arr = Array.isArray(parsed.补全人员) ? parsed.补全人员 : [];
  const addedProfiles = newSkels.map((rs, idx) => {
    const rp = arr[idx] || {};
    const rName = rp.姓名 || rs.name;
    return {
      姓名: rName,
      关系: rp.关系 || '闺蜜兼密友',
      年龄: rp.年龄 || rs.age || '',
      发育阶段: rs.devStage || '成型期',
      魔导阶级: rp.魔导阶级 || '一阶魔导士',
      身份职业: rp.身份职业 || rs.identitySummary || '',
      战斗职业: rs.combatClass,
      社会身份或副职: rs.socialJob,
      出身: rs.origin,
      家族名: rs.familyName,
      血统人种: rs.raceLabel || '',
      skin: rs.skin,
      身材体型: rs.body,
      heightCm: rs.heightCm,
      bwh: rs.bwh,
      cup: rs.cup,
      hipLv: rs.hipLv,
      bodyTemplate: rs.bodyTemplate,
      意志等级: rs.will || '普通',
      五官肌发: rs.faceHair || '',
      外貌身材: `${rs.body} · ${rs.faceHair}`,
      日常穿搭: rs.outfit || '',
      五维预备名器: rs.meiki5d || '',
      meikiObj: rs.meikiObj,
      personalityObj: rs.personalityObj,
      appearanceObj: rs.appearanceObj,
      性格特点: rs.personality || '',
      隐秘弱点: rp.隐秘弱点 || '暗中嫉妒并攀比核心目标，渴望被秘密偏爱',
      生图提示词: applyRaceWeightsToPrompt(rp.生图提示词 || rs.imgPromptHint || '', `${rs.raceLabel || ''} ${rs.skin || ''}`, rName)
    };
  });

  const mergedRels = [...existingRels, ...addedProfiles];
  await writeMvuVars((draft) => {
    if (draft.暗网情报库 && draft.暗网情报库[nm]) {
      draft.暗网情报库[nm].相关人员档案 = mergedRels;
      draft.暗网情报库[nm].相关人员 = [nm, ...mergedRels.map(x => `${x.姓名}（${x.关系}）`)];
    }
  });
  for (const rp of addedProfiles) {
    upsertCharacterArchive({
      name: rp.姓名,
      originKinds: ['intel'],
      source: `情报相关人员(${nm}·${rp.关系})`,
      relation: `${nm}的${rp.关系}`,
      rank: rp.魔导阶级,
      age: rp.年龄,
      role: rp.身份职业,
      raceLabel: rp.血统人种,
      skin: rp.skin,
      body: rp.身材体型,
      will: rp.意志等级,
      faceHair: rp.五官肌发,
      outfit: rp.日常穿搭,
      meiki5d: rp.五维预备名器,
      personality: rp.性格特点,
      weakness: rp.隐秘弱点,
      naiPrompt: rp.生图提示词
    });
  }
  return { added: addedProfiles.length, members: mergedRels };
}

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
        <span class="dp-label">② 人物来源模式（含是否抽取世界书 140+ 内置角色）</span>
        <div class="dp-chip-group">
          <button class="dp-chip ${(ui.intelSource || 'mixed') === 'mixed' ? 'active' : ''}" data-act="intel-set-source" data-val="mixed">混合抽签 (30%内置 / 70%真随机)</button>
          <button class="dp-chip ${ui.intelSource === 'random' ? 'active' : ''}" data-act="intel-set-source" data-val="random">纯真随机新人物</button>
          <button class="dp-chip ${ui.intelSource === 'builtin' ? 'active' : ''}" data-act="intel-set-source" data-val="builtin">锁定世界书内置角色</button>
        </div>
      </div>

      <div class="dp-field">
        <span class="dp-label">③ 并行选择魔导阶级范围（可多选，自动覆盖首尾区间，如点「未入阶」+「三阶」= 未入阶～三阶内随机抽取）</span>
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

    <div class="dp-row" style="justify-content:space-between;align-items:center;margin:6px 2px 8px">
      <div class="dp-sub" style="margin:0">已购机密情报密卷（共 ${intels.length} 份 · 3人组全员堕落≥50可领 10 倍赏金+豪礼）</div>
      ${intels.length > 0 ? `
        <div class="dp-row" style="gap:4px">
          <button class="dp-btn sm" style="padding:3px 7px;font-size:10px" data-act="intel-expand-all">全部展开</button>
          <button class="dp-btn sm" style="padding:3px 7px;font-size:10px" data-act="intel-collapse-all">全部折叠</button>
        </div>
      ` : ''}
    </div>
    ${intels.length === 0 ? `<div class="dp-empty">暂无已购情报档案<br>选择赛道与阶级范围即可定制全套人物档案</div>` : intels.map(([nm, d], iIdx) => {
      const stPhone = loadPhoneState();
      const renderCharAv = (charNm, sizeCls = '') => {
        const a = stPhone.characterArchive?.[charNm] || null;
        const imgId = a?.avatarId || (Array.isArray(a?.photoIds) ? a.photoIds[0] : '') || '';
        const hasImg = !!(imgId && getCachedImageUrl(imgId));
        if (hasImg) {
          return `<div style="cursor:pointer;flex:0 0 auto" data-act="open-lightbox" data-gallery="archive" data-char="${esc(charNm)}" data-img-id="${esc(imgId)}" title="点击全屏查看 / 左右滑动切图">${avatarHtml(charNm, imgId, sizeCls)}</div>`;
        }
        return `<div style="flex:0 0 auto">${avatarHtml(charNm, '', sizeCls)}</div>`;
      };
      const arc = stPhone.characterArchive?.[nm] || null;
      const unifiedMap = new Map(collectUnifiedCharacters().map(c => [c.name, c]));
      const uni = unifiedMap.get(nm) || null;
      const mergedDisp = {
        rank: uni?.rank || d.魔导阶级 || '一阶魔导士',
        age: uni?.age || d.年龄 || '',
        role: uni?.role || d.具体职业 || d.职业类别 || '',
        raceLabel: uni?.raceLabel || d.血统人种 || '',
        body: uni?.body || d.身材体型 || '',
        will: uni?.will || d.意志等级 || '',
        personality: uni?.personality || d.性格 || '',
        faceHair: uni?.faceHair || d.五官肌发 || '',
        outfit: uni?.outfit || d.日常穿搭 || '',
        meiki5d: uni?.meiki5d || d.五维预备名器 || '',
        routine: uni?.routine || (d.偶遇地点 ? `${d.偶遇地点}${d.常去原因 ? '｜' + d.常去原因 : ''}` : ''),
        weakness: uni?.weakness || d.隐秘弱点与背景 || ''
      };
      const corePhotos = [...new Set([arc?.avatarId, ...(arc?.photoIds || [])].filter(Boolean))]
        .map(id => ({ id, url: getCachedImageUrl(id) })).filter(p => p.url);
      const isEditingCore = !!(ui.intelEditMap && ui.intelEditMap[nm]);
      const intelNai = ensureCrossoverTagInPrompt(arc?.userOverrides?.naiPrompt || uni?.naiPrompt || d.生图英文提示词 || arc?.naiPrompt || buildCharacterNaiFromWorldbook({
        name: nm,
        raceLabel: mergedDisp.raceLabel,
        body: mergedDisp.body,
        faceHair: mergedDisp.faceHair,
        outfit: mergedDisp.outfit,
        personality: mergedDisp.personality,
        role: mergedDisp.role
      }), nm);
      const relProfiles = getIntelRelatedProfiles(nm, d, stPhone);
      const prog = getIntelThreePersonProgress(nm, d, sd, stPhone);
      const isExpanded = !!(ui.intelExpandedMap && ui.intelExpandedMap[nm]);
      return `
      <div class="dp-card dp-intel-scroll ${isExpanded ? 'is-open' : ''}">
        <div class="dp-card-head" style="cursor:pointer" data-act="intel-toggle-scroll" data-name="${esc(nm)}">
          ${renderCharAv(nm)}
          <div style="flex:1;min-width:0">
            <div class="dp-card-title" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
              <span>${isExpanded ? '▼' : '▶'} ${esc(nm)}</span>
              <span class="dp-badge rose">${esc(mergedDisp.rank)}</span>
              <span class="dp-badge gold">购价 ${prog.purchaseCost}点 → 10倍奖 ${prog.rewardPts}点</span>
            </div>
            <div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.赛道标签 || d.职业类别 || '')} · ${esc(mergedDisp.role)} · ${esc(mergedDisp.body)}</div>
            <div class="dp-row" style="gap:4px;margin-top:5px">
              ${prog.members.map(m => {
                const cls = m.reached50 ? 'emerald' : (m.breached25 ? 'gold' : (m.inMvu ? 'cyan' : ''));
                const txt = m.inMvu ? `${m.name} ${m.corruption}/50` : `${m.name} 未入MVU`;
                return `<span class="dp-badge ${cls}" style="font-size:9.5px">${m.isCore ? '★' : '•'}${esc(txt)}</span>`;
              }).join('')}
              ${!prog.hasFullThree ? `<span class="dp-badge danger" style="font-size:9.5px">缺关联人</span>` : ''}
            </div>
          </div>
          <span class="dp-badge ${d.同步正文 === false ? '' : 'emerald'}" style="flex:0 0 auto">${d.同步正文 === false ? '暂停' : '同步中'}</span>
        </div>

        <div class="dp-row" style="gap:6px;margin-top:6px">
          <button class="dp-btn sm" data-act="intel-toggle-scroll" data-name="${esc(nm)}">${isExpanded ? '▲ 收起密卷详情' : '▼ 展开密卷与关联人'}</button>
          <button class="dp-btn primary sm" data-act="intel-send-to-deduce" data-name="${esc(nm)}">${ico('compass')}送入机密情报推演</button>
          ${prog.claimed
            ? `<span class="dp-badge emerald">✅ 10倍赏金已领(+${prog.rewardPts}点)</span>`
            : (prog.canClaim
              ? `<button class="dp-btn gold sm" data-act="intel-claim-reward" data-name="${esc(nm)}">${ico('award')}验收领10倍赏金(+${prog.rewardPts}点+豪礼)</button>`
              : `<span class="dp-badge" style="opacity:0.8">验收进度 ${prog.reachedCount}/3人堕落≥50</span>`)}
          ${!prog.hasFullThree ? `<button class="dp-btn violet sm" data-act="intel-supplement-rel" data-name="${esc(nm)}">${ico('spark')}补全3人网</button>` : ''}
        </div>

        ${isExpanded ? `
        <div class="dp-intel-scroll-body" style="margin-top:8px">
        <div class="dp-kv" style="margin-bottom:7px;border-color:${prog.canClaim ? 'rgba(251,191,36,0.55)' : 'rgba(167,139,250,0.28)'};background:${prog.canClaim ? 'rgba(251,191,36,0.08)' : 'rgba(167,139,250,0.05)'}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
            <b style="color:#fde68a">🏆 全员三人堕落验收悬赏（核心 + 2名关联人物全部堕落值 ≥ 50）</b>
            <span class="dp-badge ${prog.claimed ? 'emerald' : (prog.canClaim ? 'gold' : 'violet')}">${prog.claimed ? '已验收领奖' : `${prog.reachedCount}/3 达成`}</span>
          </div>
          <div class="dp-sub" style="margin-top:4px">达标一键领取：<b>+${prog.rewardPts} 暗网点</b>（原购价 ${prog.purchaseCost} × 10）+ <b>+40 暗网声望</b> + 暗网豪华物品礼包（高定全套礼盒×2、CAD暗频情趣玩具箱×1、暴乳泌乳刺激精油×2、高浓度催情润滑油×2、超频调校芯片×1、免检通行令×1 + 2件随机黑市稀有物品，严格按 Zod 格式写入主角物品栏）。</div>
          ${prog.claimedInfo ? `<div class="dp-sub" style="color:#a7f3d0;margin-top:4px">已发放：${esc(prog.claimedInfo.loot || '')}</div>` : ''}
        </div>
        <div class="dp-kv">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
            <b style="color:#fbcfe8">人物介绍与核心资料（与「人物档案馆」实时双向同步）</b>
            <button class="dp-btn ${isEditingCore ? 'gold' : ''} sm" style="padding:2px 8px;font-size:10.5px" data-act="intel-toggle-edit" data-name="${esc(nm)}">${ico('edit')}${isEditingCore ? '收起编辑' : '编辑资料(双向同步)'}</button>
          </div>
          ${isEditingCore ? `
            <div class="dp-grid-2" style="gap:6px">
              <div class="dp-field" style="margin:0"><span class="dp-label">年龄</span><input class="dp-input" id="dp-intel-ed-age-${iIdx}" value="${esc(mergedDisp.age)}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">魔导境界</span><input class="dp-input" id="dp-intel-ed-rank-${iIdx}" value="${esc(mergedDisp.rank)}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">身份 / 职业</span><input class="dp-input" id="dp-intel-ed-role-${iIdx}" value="${esc(mergedDisp.role)}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">血统人种</span><input class="dp-input" id="dp-intel-ed-race-${iIdx}" value="${esc(mergedDisp.raceLabel)}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">意志等级</span><input class="dp-input" id="dp-intel-ed-will-${iIdx}" value="${esc(mergedDisp.will)}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">身材体型</span><input class="dp-input" id="dp-intel-ed-body-${iIdx}" value="${esc(mergedDisp.body)}"></div>
            </div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">五官肌发与记忆点</span><textarea class="dp-textarea" id="dp-intel-ed-face-${iIdx}" rows="2" style="min-height:48px">${esc(mergedDisp.faceHair)}</textarea></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">性格 / 四维设定</span><textarea class="dp-textarea" id="dp-intel-ed-pers-${iIdx}" rows="2" style="min-height:44px">${esc(mergedDisp.personality)}</textarea></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">日常穿搭</span><textarea class="dp-textarea" id="dp-intel-ed-outfit-${iIdx}" rows="2" style="min-height:44px">${esc(mergedDisp.outfit)}</textarea></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">五维名器</span><input class="dp-input" id="dp-intel-ed-meiki-${iIdx}" value="${esc(mergedDisp.meiki5d)}"></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">偶遇地点｜常去原因</span><input class="dp-input" id="dp-intel-ed-routine-${iIdx}" value="${esc(mergedDisp.routine)}"></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">背景与隐秘弱点</span><textarea class="dp-textarea" id="dp-intel-ed-weak-${iIdx}" rows="2" style="min-height:48px">${esc(mergedDisp.weakness)}</textarea></div>
            <div class="dp-row" style="margin-top:6px;gap:6px">
              <button class="dp-btn primary sm" data-act="intel-save-profile" data-idx="${iIdx}" data-name="${esc(nm)}" data-sync-mvu="0">💾 保存（同步机密档案+人物档案馆）</button>
              <button class="dp-btn emerald sm" data-act="intel-save-profile" data-idx="${iIdx}" data-name="${esc(nm)}" data-sync-mvu="1">💾 保存并同步MVU</button>
            </div>
          ` : `
            ${mergedDisp.body ? `<div><b>身材体型：</b>${esc(mergedDisp.body)}</div>` : ''}
            ${mergedDisp.personality ? `<div><b>性格：</b>${esc(mergedDisp.personality)}</div>` : ''}
            ${mergedDisp.faceHair ? `<div><b>五官肌发：</b>${esc(mergedDisp.faceHair)}</div>` : ''}
            ${mergedDisp.outfit ? `<div><b>日常穿搭：</b>${esc(mergedDisp.outfit)}</div>` : ''}
            ${mergedDisp.meiki5d ? `<div><b>五维名器：</b>${esc(mergedDisp.meiki5d)}</div>` : ''}
            ${d.配偶与家庭 ? `<div><b>家庭关系：</b>${esc(d.配偶与家庭)}</div>` : ''}
            ${mergedDisp.routine ? `<div><b>偶遇作息：</b>${esc(mergedDisp.routine)}</div>` : ''}
            ${mergedDisp.weakness ? `<div><b>背景与弱点：</b>${esc(mergedDisp.weakness)}</div>` : ''}
          `}
        </div>
        ${corePhotos.length ? `
        <div class="dp-kv" style="margin-top:7px;border-color:rgba(244,114,182,0.3)">
          <div style="font-size:11px;font-weight:700;color:#fbcfe8;margin-bottom:5px">🖼️ 已绑定角色写真（${corePhotos.length} 张 · 与人物档案馆互通 · 点击全屏查看）</div>
          <div class="dp-gallery-grid" style="grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:6px">
            ${corePhotos.map((p, pi) => `<div class="dp-gallery-card" style="cursor:pointer;aspect-ratio:3/4" data-act="open-lightbox" data-gallery="archive" data-char="${esc(nm)}" data-img-id="${esc(p.id)}" data-idx="${pi}"><img src="${p.url}" alt="${esc(nm)}"></div>`).join('')}
          </div>
        </div>` : ''}
        <div class="dp-kv" style="margin-top:7px;border-color:rgba(167,139,250,0.34)">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:5px;gap:5px">
            <b style="color:#ddd6fe">NAI v4.5 生图提示词（可直接微调后生图）</b>
            <div class="dp-row" style="gap:4px">
              <button class="dp-btn gold sm" style="padding:2px 7px;font-size:10px" data-act="intel-recalc-nai" data-idx="${iIdx}" data-name="${esc(nm)}">${ico('refresh')}本地重算</button>
              <button class="dp-btn sm" style="padding:2px 7px;font-size:10px" data-act="intel-weight-nai" data-idx="${iIdx}" data-race="${esc(d.血统人种 || '')}">+人种加权</button>
            </div>
          </div>
          <textarea class="dp-textarea" id="dp-intel-nai-${iIdx}" style="min-height:66px;font-size:11px;font-family:monospace">${esc(intelNai)}</textarea>
          <div class="dp-row" style="margin-top:6px;gap:6px">
            <button class="dp-btn primary sm" data-act="intel-gen-img" data-idx="${iIdx}" data-name="${esc(nm)}">${ico('image')}${relProfiles.length ? `一键全员生图 (核心+相关${relProfiles.length}人)` : '生成图片'}</button>
            ${relProfiles.length ? `<button class="dp-btn sm" data-act="intel-gen-core-only" data-idx="${iIdx}" data-name="${esc(nm)}">仅生本人</button>` : ''}
            <button class="dp-btn gold sm" data-act="wd-char-multiview" data-name="${esc(nm)}">多视角3图</button>
            <button class="dp-btn sm" data-act="intel-save-nai" data-idx="${iIdx}" data-name="${esc(nm)}">保存词条</button>
          </div>
          <div class="dp-chip-group" style="margin-top:6px">
            <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-intel-nai-${iIdx}" data-angle-id="front" data-char="${esc(nm)}">正面</button>
            <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-intel-nai-${iIdx}" data-angle-id="back" data-char="${esc(nm)}">背面</button>
            <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-intel-nai-${iIdx}" data-angle-id="high" data-char="${esc(nm)}">俯视</button>
            <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-intel-nai-${iIdx}" data-angle-id="low" data-char="${esc(nm)}">仰视</button>
            <button class="dp-chip" data-act="lab-apply-angle" data-target-id="dp-intel-nai-${iIdx}" data-angle-id="closeup" data-char="${esc(nm)}">特写</button>
          </div>
        </div>
        ${relProfiles.length ? `
          <div class="dp-kv" style="margin-top:7px;border-color:rgba(167,139,250,0.28)">
            <div style="color:#ddd6fe;font-weight:700;margin-bottom:4px">相关人员档案（共 ${relProfiles.length} 人）</div>
                ${relProfiles.map((rp, ri) => {
                  const rName = rp.姓名 || '关联人物';
                  const rUni = unifiedMap.get(rName) || null;
                  const rArc = (stPhone.characterArchive && stPhone.characterArchive[rName]) || {};
                  const rMvu = (sd.魔导士 && sd.魔导士[rName]) || null;
                  const rInMvu = !!rMvu;
                  const rNai = ensureCrossoverTagInPrompt(rArc.userOverrides?.naiPrompt || rUni?.naiPrompt || rp.生图提示词 || rArc.naiPrompt || '', rName);
                  const rCombat = rp.战斗职业 || rp.combatClass || rMvu?.战斗职业 || rArc.combatClass || '';
                  const rOrigin = rp.出身 || rp.origin || rMvu?.出身 || rArc.origin || '';
                  const rFamily = rp.家族名 || rp.familyName || rMvu?.家族名 || rArc.familyName || '';
                  const rBody = rUni?.body || rp.身材体型 || rArc.body || (rMvu?.体型 ? `身高${rMvu.体型.身高cm || '?'}cm · ${rMvu.体型.三围 || ''}（${rMvu.体型.臀级 || '?'}级臀·${rMvu.体型.身材模板 || ''}）` : '');
                  const rFaceHair = rUni?.faceHair || rp.五官肌发 || rArc.faceHair || rp.外貌身材 || rMvu?.容貌 || '';
                  const rOutfit = rUni?.outfit || rp.日常穿搭 || rArc.outfit || rMvu?.衣着 || '';
                  const rMeiki = rUni?.meiki5d || rp.五维预备名器 || rArc.meiki5d || '';
                  const rPers = rUni?.personality || rp.性格特点 || rArc.personality || '';
                  const rWeak = rUni?.weakness || rp.隐秘弱点 || rArc.weakness || '';
                  const rPhotos = [...new Set([rArc.avatarId, ...(rArc.photoIds || [])].filter(Boolean))]
                    .map(id => ({ id, url: getCachedImageUrl(id) })).filter(p => p.url);
                  return `
                  <div style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.06)">
                    <div style="display:flex;align-items:flex-start;gap:9px">
                      ${renderCharAv(rName)}
                      <div style="min-width:0;flex:1">
                        <div><b>${esc(rName)}</b>${rInMvu ? ` <span class="dp-badge emerald">MVU在线</span>` : ''}${findCrossoverCharTag(rName) ? ` <span class="dp-badge gold">同人原著</span>` : ''}（${esc(rp.关系 || '关联')} · ${esc(rUni?.age || rp.年龄 || rArc.age || '')} · ${esc(rUni?.rank || rp.魔导阶级 || rMvu?.境界 || rArc.rank || '')} · 意志:${esc(rUni?.will || rp.意志等级 || rMvu?.意志等级 || rArc.will || '普通')}）</div>
                        ${(rUni?.role || rp.身份职业 || rCombat || rOrigin) ? `<div class="dp-sub">身份/战职/出身：${esc(rUni?.role || rp.身份职业 || rMvu?.身份 || rArc.role || '')}${rCombat ? ` · 战职:${esc(rCombat)}` : ''}${rOrigin ? ` · 出身:${esc(rOrigin)}${rFamily && rFamily !== '无' ? `(${esc(rFamily)})` : ''}` : ''}</div>` : ''}
                        ${rBody ? `<div class="dp-sub">身高三围：${esc(rBody)}</div>` : ''}
                        ${rFaceHair ? `<div class="dp-sub">五官肌发：${esc(rFaceHair)}</div>` : ''}
                        ${rOutfit ? `<div class="dp-sub">穿搭：${esc(rOutfit)}</div>` : ''}
                        ${rMeiki ? `<div class="dp-sub">五维名器：${esc(rMeiki)}</div>` : ''}
                        ${rPers ? `<div class="dp-sub">性格四维：${esc(rPers)}</div>` : ''}
                        ${rWeak ? `<div class="dp-sub">弱点：${esc(rWeak)}</div>` : ''}
                        ${rPhotos.length ? `
                          <div class="dp-row" style="gap:5px;margin-top:5px;flex-wrap:wrap">
                            ${rPhotos.slice(0, 4).map((p, pi) => `<img src="${p.url}" alt="${esc(rName)}" style="width:42px;height:56px;object-fit:cover;border-radius:6px;border:1px solid rgba(244,114,182,0.35);cursor:pointer" data-act="open-lightbox" data-gallery="archive" data-char="${esc(rName)}" data-img-id="${esc(p.id)}" data-idx="${pi}">`).join('')}
                          </div>` : ''}
                        ${rNai ? `<div class="dp-sub" style="font-family:monospace;font-size:10px;color:#cbd5e1;margin-top:3px">NAI：${esc(rNai.slice(0, 140))}${rNai.length > 140 ? '...' : ''}</div>` : ''}
                        <div class="dp-row" style="margin-top:5px">
                          <button class="dp-btn primary sm" data-act="intel-gen-rel-img" data-owner="${esc(nm)}" data-ridx="${ri}" data-name="${esc(rName)}">${ico('image')}生图</button>
                          <button class="dp-btn gold sm" data-act="intel-recalc-rel-nai" data-owner="${esc(nm)}" data-ridx="${ri}" data-name="${esc(rName)}">${ico('refresh')}本地重算</button>
                          <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(rName)}">${ico('archive')}档案</button>
                          <button class="dp-btn ${rInMvu ? 'violet' : 'emerald'} sm" data-act="archive-push-mvu" data-name="${esc(rName)}">${rInMvu ? `${ico('refresh')}同步MVU` : '+ 填入MVU'}</button>
                          ${rInMvu ? `<button class="dp-btn danger sm" data-act="archive-remove-mvu" data-name="${esc(rName)}">${ico('trash')}删MVU</button>` : ''}
                          <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(rName)}">${ico('userPlus')}加好友</button>
                        </div>
                      </div>
                    </div>
                  </div>`;
                }).join('')}
              </div>` : ''}
        <div class="dp-row" style="margin-top:9px">
          <button class="dp-btn sm" data-act="archive-open-char" data-name="${esc(nm)}">${ico('archive')}档案库</button>
          ${(() => {
            const inMvu = !!(sd.魔导士 && sd.魔导士[nm]);
            return `<button class="dp-btn ${inMvu ? 'violet' : 'emerald'} sm" data-act="archive-push-mvu" data-name="${esc(nm)}">${inMvu ? `${ico('refresh')}同步MVU` : '+ 填入MVU'}</button>${inMvu ? `<button class="dp-btn danger sm" data-act="archive-remove-mvu" data-name="${esc(nm)}">${ico('trash')}删MVU</button>` : ''}`;
          })()}
          <button class="dp-btn sm" data-act="intel-sync-to-st" data-name="${esc(nm)}">${ico('send')}同步到酒馆框</button>
          <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(nm)}">${ico('userPlus')}加微信好友</button>
          <button class="dp-btn sm" data-act="intel-toggle-sync" data-name="${esc(nm)}">${d.同步正文 === false ? '开启正文同步' : '暂停同步'}</button>
          <button class="dp-btn sm" data-act="intel-write-wb" data-name="${esc(nm)}">${ico('lorebook')}写世界书</button>
          <button class="dp-btn danger sm" data-act="intel-delete" data-name="${esc(nm)}">${ico('trash')}</button>
        </div>
        </div>` : ''}
      </div>`;
    }).join('')}
  `;
}

export async function buyCustomIntel(trackId, selectedRankIndices, sourceMode = 'mixed') {
  const track = INTEL_TRACKS.find(x => x.id === trackId) || INTEL_TRACKS[0];
  const sd = readMvuVars().stat_data;
  if (sd.主角.暗网点数 < track.cost) throw new Error(`暗网点不足（当前 ${sd.主角.暗网点数} 暗网点，需 ${track.cost} 暗网点）`);

  const rangeInfo = resolveRankRange(selectedRankIndices);
  const pickedRank = pick(rangeInfo.range);
  const { pools, builtin } = await refreshParsedWorldbook();
  const wbCtx = await getSelectedContextForAPI();

  let sk = null;
  let age = '';
  let sourceLabel = 'EJS真随机抽取';
  const builtinPool = (builtin[pickedRank.tier] && builtin[pickedRank.tier].length)
    ? builtin[pickedRank.tier]
    : Object.values(builtin).flat();
  const tryBuiltin = sourceMode === 'builtin' || (sourceMode !== 'random' && builtinPool.length && cryptoRandomFloat() < 0.3);

  if (tryBuiltin && builtinPool.length && track.id !== 'foreign') {
    const b = pick(builtinPool);
    sk = makeBuiltinSkeleton(b, pools);
    age = b.age || '18岁';
    sourceLabel = `世界书内置角色(${b.name})`;
  } else {
    sk = rollFullSkeleton(pools, {
      trackId: track.id,
      tier: pickedRank.tier,
      forceForeign: track.id === 'foreign',
      origin: track.id === 'noble' ? '华族名门' : (track.id === 'career' ? '财阀官僚' : undefined)
    });
    age = sk.age;
  }

  // Also roll 2 independent related-person skeletons so related people come from true crypto-random pools too!
  const relSkels = [0, 1].map(() => rollFullSkeleton(pools, { forceForeign: track.id === 'foreign' && cryptoRandomFloat() < 0.6 }));
  const relText = relSkels.map((r, i) => `关联人物${i + 1}实抽骨架：姓名:${r.name}｜年龄:${r.age}｜身份:${r.identitySummary}｜血统:${r.raceLabel}｜肤色:${r.skin}｜身高三围体型:${r.body}｜意志:${r.will}｜性格:${r.personality}｜五官肌发:${r.faceHair}｜穿搭:${r.outfit}｜完整五维名器:${r.meiki5d}`).join('\n');

  const cfg = loadConfig();
  const userPrompt = `定制赛道：${track.label}（${track.desc}）\n来源：${sourceLabel}\n魔导阶级范围：${rangeInfo.label} -> 本次实抽：${pickedRank.full}\n核心目标实抽骨架：姓名:${sk.name}｜年龄:${age}｜学段身份:${sk.identitySummary}｜血统:${sk.raceLabel}｜肤色:${sk.skin}｜居住:${sk.residency}｜身高三围体型:${sk.body}｜意志:${sk.will}｜性格:${sk.personality}｜五官肌发:${sk.faceHair}｜日常穿搭:${sk.outfit}｜完整五维名器:${sk.meiki5d}${sk.background ? `｜已有背景:${sk.background}` : ''}\n\n请根据上述完整资料自行构思原创生图英文提示词（禁止套用固定模板），并同时严格保留以下 2 份【关联人物实抽骨架】（不可遗漏身高/三围/罩杯臀级/完整五维名器/穿搭/四维性格）补全 \`相关人员档案\`：\n${relText}\n\n【已挂载世界书参考】\n${wbCtx.text.slice(0, 6000)}`;
  const raw = await callDarknetLLM(cfg.prompts.intel, userPrompt, { jsonMode: true });
  const data = extractJsonBlock(raw);
  if (!data) throw new Error('情报 API 未返回有效 JSON');

  const rawRels = Array.isArray(data.相关人员档案) && data.相关人员档案.length
    ? data.相关人员档案
    : relSkels.map(r => ({ 姓名: r.name, 关系: '关联人物' }));
  const relProfiles = rawRels.map((rp, idx) => {
    const rs = relSkels[idx] || rollFullSkeleton(pools);
    const rName = rp.姓名 || rs.name || '关联人物';
    const rBody = (rp.身材体型 && /身高|B\d+/.test(rp.身材体型)) ? rp.身材体型 : rs.body;
    const rMeiki = (rp.五维预备名器 && /屄|口|肛|臀/.test(rp.五维预备名器)) ? rp.五维预备名器 : rs.meiki5d;
    return {
      姓名: rName,
      关系: rp.关系 || '关联',
      年龄: rp.年龄 || rs.age || '',
      发育阶段: rs.devStage || '成型期',
      魔导阶级: rp.魔导阶级 || '一阶魔导士',
      身份职业: rp.身份职业 || rs.identitySummary || '',
      战斗职业: rs.combatClass,
      社会身份或副职: rs.socialJob,
      出身: rs.origin,
      家族名: rs.familyName,
      血统人种: rp.血统人种 || rs.raceLabel || '',
      skin: rs.skin,
      身材体型: rBody,
      heightCm: rs.heightCm,
      bwh: rs.bwh,
      cup: rs.cup,
      hipLv: rs.hipLv,
      bodyTemplate: rs.bodyTemplate,
      意志等级: rp.意志等级 || rs.will || '普通',
      五官肌发: rp.五官肌发 || rs.faceHair || rp.外貌身材 || '',
      外貌身材: rp.外貌身材 || `${rBody} · ${rs.faceHair}`,
      日常穿搭: rp.日常穿搭 || rs.outfit || '',
      五维预备名器: rMeiki,
      meikiObj: rs.meikiObj,
      personalityObj: rs.personalityObj,
      appearanceObj: rs.appearanceObj,
      combatClass: rs.combatClass,
      socialJob: rs.socialJob,
      origin: rs.origin,
      familyName: rs.familyName,
      devStage: rs.devStage,
      性格特点: rp.性格特点 || rs.personality || '',
      隐秘弱点: rp.隐秘弱点 || '',
      生图提示词: applyRaceWeightsToPrompt(rp.生图提示词 || rs.imgPromptHint || '', `${rs.raceLabel || ''} ${rs.skin || ''} ${rp.外貌身材 || ''}`, rName)
    };
  });

  const nai = applyRaceWeightsToPrompt(data.生图英文提示词 || sk.imgPromptHint, `${sk.raceLabel || ''} ${sk.skin || ''}`, sk.name);
  const entry = {
    年龄: age,
    发育阶段: sk.devStage || '成型期',
    魔导阶级: pickedRank.full,
    购买价格: track.cost,
    赛道标签: data.赛道标签 || track.label,
    职业类别: sk.jobType || track.cat,
    具体职业: sk.identitySummary || data.具体职业 || track.label,
    学段科别: sk.gradeLabel || '',
    战斗职业: sk.combatClass || '',
    社会身份或副职: sk.socialJob || '',
    出身: sk.origin || '庶民',
    家族名: sk.familyName || '无',
    血统人种: sk.raceLabel,
    身材体型: sk.body,
    意志等级: sk.will,
    性格: sk.personality,
    五官肌发: sk.faceHair,
    日常穿搭: sk.outfit,
    五维预备名器: sk.meiki5d,
    配偶与家庭: data.配偶与家庭 || '未公开',
    相关人员: Array.isArray(data.相关人员) ? data.相关人员 : [sk.name, ...relProfiles.map(x => `${x.姓名}（${x.关系}）`)],
    相关人员档案: relProfiles,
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
    originKinds: ['intel'],
    source: `情报错位定制(${track.label})`,
    role: entry.具体职业,
    combatClass: sk.combatClass,
    socialJob: sk.socialJob,
    origin: sk.origin,
    familyName: sk.familyName,
    devStage: sk.devStage,
    rank: entry.魔导阶级,
    age: entry.年龄,
    raceLabel: sk.raceLabel,
    skin: sk.skin,
    heightCm: sk.heightCm,
    bwh: sk.bwh,
    cup: sk.cup,
    hipLv: sk.hipLv,
    bodyTemplate: sk.bodyTemplate,
    body: entry.身材体型,
    will: entry.意志等级,
    personality: entry.性格,
    personalityObj: sk.personalityObj,
    appearanceObj: sk.appearanceObj,
    faceHair: entry.五官肌发,
    outfit: entry.日常穿搭,
    meiki5d: entry.五维预备名器,
    meikiObj: sk.meikiObj,
    routine: `${entry.偶遇地点}｜${entry.常去原因}`,
    weakness: entry.隐秘弱点与背景,
    rawYaml: entry.YAML设定 || '',
    naiPrompt: nai
  });

  if (Array.isArray(relProfiles)) {
    for (const rp of relProfiles) {
      if (rp && rp.姓名) {
        upsertCharacterArchive({
          name: rp.姓名,
          source: `情报关联人物(${sk.name}·${rp.关系 || '关联'})`,
          relation: `${sk.name}的${rp.关系 || '关联人物'}`,
          age: rp.年龄 || '',
          devStage: rp.devStage || '',
          rank: rp.魔导阶级 || '',
          role: rp.身份职业 || '',
          combatClass: rp.combatClass,
          socialJob: rp.socialJob,
          origin: rp.origin,
          familyName: rp.familyName,
          raceLabel: rp.血统人种 || '',
          skin: rp.skin || '',
          heightCm: rp.heightCm,
          bwh: rp.bwh,
          cup: rp.cup,
          hipLv: rp.hipLv,
          bodyTemplate: rp.bodyTemplate,
          body: rp.身材体型 || '',
          will: rp.意志等级 || '普通',
          faceHair: rp.五官肌发 || rp.外貌身材 || '',
          outfit: rp.日常穿搭 || '',
          meiki5d: rp.五维预备名器 || '',
          meikiObj: rp.meikiObj,
          personality: rp.性格特点 || '',
          personalityObj: rp.personalityObj,
          appearanceObj: rp.appearanceObj,
          weakness: rp.隐秘弱点 || '',
          naiPrompt: rp.生图提示词 || ''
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
  const cats = ['全部', '声望升级/顶配', '补给与催化', '情趣与调教', '高定全套礼盒', '通行与密档'];

  const st = loadPhoneState();
  const bag = sd.主角.物品栏 || {};
  const rec = sd.主角.本周暗网记录 || {};
  const fullCatalog = [...MARKET_CATALOG, ...(st.customMarketItems || [])];

  // Sort strictly: 1) Affordable & Unlocked FIRST -> 2) Unlocked but need more points -> 3) Rep locked LAST
  const sortedItems = fullCatalog
    .filter(it => {
      if (catFilter === '全部') return true;
      if (catFilter === '声望升级/顶配') return !!it.tierTag;
      return it.cat === catFilter;
    })
    .map(it => {
      const priceInfo = getEffectiveMarketPrice(it, rep);
      const repOk = rep >= (Number(it.rep) || 0);
      const ptsOk = pts >= priceInfo.finalCost;
      const canBuy = repOk && ptsOk;
      const priority = canBuy ? 0 : (repOk ? 1 : 2);
      return { ...it, ...priceInfo, repOk, ptsOk, canBuy, priority };
    })
    .sort((a, b) => a.priority - b.priority || (b.tierTag ? 1 : 0) - (a.tierTag ? 1 : 0) || a.finalCost - b.finalCost);

  const bagEntries = Object.entries(bag).filter(([, v]) => {
    const q = typeof v === 'number' ? v : (v && typeof v === 'object' ? Number(v.数量 || v.count || 0) : 0);
    return q > 0;
  });

  return `
    <div class="dp-card gold">
      <div class="dp-hero-top">
        <div>
          <div class="dp-card-title" style="color:#fde68a">里·樱华黑市典藏阁（共 ${fullCatalog.length} 件常驻）</div>
          <div class="dp-sub">声望阶梯特权：Lv.2(21+)解锁白银升级版 · Lv.3(51+)解锁黑金升级版且<b>全品类 7.5 折</b> · Lv.4(81+)解锁<b>绯红最高级顶配</b>（享7.5折）</div>
        </div>
        <span class="dp-badge gold">${esc(rates.repTitle)}</span>
      </div>
      <div class="dp-hero-stats">
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">持有暗网点</div><div class="dp-mini-stat-v" style="color:#fde68a">${pts} 暗网点</div></div>
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">暗网声望 (${esc(rates.tokenName)})</div><div class="dp-mini-stat-v" style="color:#fbcfe8">${rep}${rates.shopDiscount < 1 ? ' · 7.5折生效' : ''}</div></div>
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">魔导信用点</div><div class="dp-mini-stat-v" style="color:#bae6fd">${credits}</div></div>
      </div>
    </div>

    <div class="dp-tabs">
      <button class="dp-tab ${tab === 'shop' ? 'active' : ''}" data-act="market-tab" data-val="shop">黑市商品 (${fullCatalog.length})</button>
      <button class="dp-tab ${tab === 'bag' ? 'active' : ''}" data-act="market-tab" data-val="bag">我的背包 (${bagEntries.length})</button>
      <button class="dp-tab ${tab === 'sell' ? 'active' : ''}" data-act="market-tab" data-val="sell">变现 / 兑换</button>
      <button class="dp-tab ${tab === 'custom' ? 'active' : ''}" data-act="market-tab" data-val="custom">AI 定制</button>
    </div>

    ${tab === 'shop' ? `
      <div class="dp-chip-group" style="margin-bottom:10px">
        ${cats.map(c => `<button class="dp-chip ${catFilter === c ? 'active' : ''}" data-act="market-cat" data-val="${c}">${c}</button>`).join('')}
      </div>
      ${sortedItems.map(it => `
        <div class="dp-shop-item ${it.canBuy ? 'affordable' : (it.repOk ? '' : 'locked')}">
          <div class="dp-shop-top">
            <div style="min-width:0;flex:1 1 170px">
              <div class="dp-row" style="gap:5px;margin-bottom:4px">
                <span class="dp-badge ${it.canBuy ? 'emerald' : (it.repOk ? 'gold' : 'danger')}">${it.canBuy ? '可直接购买' : (it.repOk ? '暗网点不足' : `需声望 ${it.rep}`)}</span>
                <span class="dp-badge">${esc(it.cat)}</span>
                ${it.tierTag ? `<span class="dp-badge ${it.rep >= 81 ? 'rose' : (it.rep >= 51 ? 'gold' : 'cyan')}">${esc(it.tierTag)}</span>` : ''}
                ${it.hasDiscount ? `<span class="dp-badge emerald">7.5折</span>` : ''}
                ${it.isCustom ? `<span class="dp-badge violet">定制常驻</span>` : ''}
              </div>
              <div class="dp-card-title">${esc(it.name)}</div>
            </div>
            <div class="dp-shop-price">
              ${it.hasDiscount ? `<span style="text-decoration:line-through;opacity:.55;font-size:10px;margin-right:4px">${it.base}</span>` : ''}${it.finalCost} 暗网点
            </div>
          </div>
          <div class="dp-shop-desc">${esc(it.desc)}</div>
          <div class="dp-shop-foot">
            <span class="dp-sub">${it.rep > 0 ? `声望门槛：${it.rep}（当前 ${rep}）` : '无声望门槛 · 永久常驻'}</span>
            <button class="dp-btn ${it.canBuy ? 'gold' : ''} sm" data-act="market-buy" data-id="${esc(it.id)}" ${it.canBuy ? '' : 'disabled'}>
              ${it.canBuy ? `${ico('check')}支付 ${it.finalCost} 暗网点购买` : (it.repOk ? `还差 ${it.finalCost - pts} 暗网点` : `需声望 ${it.rep}`)}
            </button>
          </div>
        </div>`).join('')}
    ` : ''}

    ${tab === 'bag' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:4px">主角当前物品栏（MVU 实时同步）</div>
        <div class="dp-sub">体力：<b>${sd.主角.体力}</b> · 意志：<b>${sd.主角.意志}</b> · 暴露危机：<b>${sd.主角.暴露危机}%</b></div>
      </div>
      ${bagEntries.length === 0 ? `<div class="dp-empty">背包空空如也，快去黑市商城采购暗网装备吧</div>` : bagEntries.map(([name, val]) => {
        const qty = typeof val === 'number' ? val : Number(val.数量 || val.count || 1);
        const catItem = fullCatalog.find(x => x.name === name);
        const usable = !!(catItem && catItem.useEffect);
        return `
          <div class="dp-card">
            <div class="dp-card-head">
              <div style="min-width:0;flex:1">
                <div class="dp-card-title">${esc(name)} <span class="dp-badge gold">×${qty}</span></div>
                ${catItem ? `<div class="dp-sub">${esc(catItem.desc)}</div>` : ''}
              </div>
              ${usable ? `<button class="dp-btn emerald sm" data-act="market-use-item" data-name="${esc(name)}">${ico('spark')}使用 1 件</button>` : `<span class="dp-badge">正文/场景道具</span>`}
            </div>
          </div>`;
      }).join('')}
    ` : ''}

    ${tab === 'sell' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:4px">暗网特产寄售变现（声望越高端限额与单价越高）</div>
        <div class="dp-sub" style="margin-bottom:10px">当前声望阶梯 <b>${esc(rates.repTitle)}</b>：全品类每周寄售上限 <b>+${rates.sellCapBonus} 件</b>，收购价倍率 <b>×${rates.sellPriceMult}</b>（Lv.1 +0 / Lv.2 +1 / Lv.3 +3 / Lv.4 +5）。</div>
        ${SPECIALTY_SELL_RULES.map(rawRule => {
          const rule = getEffectiveSellRule(rawRule, rep);
          const matches = findAllMatchingBagItems(bag, rule.bagRe, rule.excludeRe);
          const totalMatchedQty = matches.reduce((s, x) => s + x.qty, 0);
          const found = matches[0] || null;
          const used = Number(rec[rule.repKey]) || 0;
          const capReached = used >= rule.maxWeekEff;
          const canSell = !!found && !capReached;
          return `
            <div class="dp-shop-item ${canSell ? 'affordable' : 'locked'}" style="margin-bottom:8px">
              <div class="dp-shop-top">
                <div style="min-width:0;flex:1">
                  <div class="dp-card-title">${esc(rule.label)}</div>
                  <div class="dp-sub">本周限额：${used}/${rule.maxWeekEff}（基础${rule.maxWeek}+声望${rates.sellCapBonus}） · 匹配库存：${found ? `<b style="color:#a7f3d0">共 ${totalMatchedQty} 件（${matches.slice(0, 3).map(m => `${esc(m.key)}×${m.qty}`).join('、')}${matches.length > 3 ? '…' : ''}）</b>` : '<span style="color:#fecdd3">0 件（若背包有其它命名战利品，可在下方直售台出售）</span>'}</div>
                </div>
                <div class="dp-shop-price">+${rule.ptsEff} 暗网点</div>
              </div>
              ${matches.length > 1 && !capReached ? `
                <div class="dp-row" style="gap:4px;margin:5px 0">
                  ${matches.slice(0, 8).map(m => `<button class="dp-btn emerald sm" style="padding:3px 7px;font-size:10.5px" data-act="market-sell" data-key="${rule.key}" data-item="${esc(m.key)}">卖「${esc(m.key)}」(+${rule.ptsEff})</button>`).join('')}
                </div>
              ` : ''}
              <div class="dp-shop-foot">
                <span class="dp-sub">${capReached ? '本周寄售额度已满（提升声望可扩充上限）' : (found ? `点击即扣除 1 件「${esc(found.key)}」并入账暗网点` : '暂未命中该分类关键词')}</span>
                <button class="dp-btn ${canSell ? 'emerald' : ''} sm" data-act="market-sell" data-key="${rule.key}" data-item="${found ? esc(found.key) : ''}" ${canSell ? '' : 'disabled'}>
                  ${canSell ? `寄售 1 件 (+${rule.ptsEff} 暗网点)` : (capReached ? '本周已达上限' : '背包无库存')}
                </button>
              </div>
            </div>`;
        }).join('')}
      </div>

      <div class="dp-card" style="border-color:rgba(251,191,36,0.34)">
        <div class="dp-card-title" style="margin-bottom:4px">${ico('plus')} 手动补录战利品进 MVU 背包（防正文漏写）</div>
        <div class="dp-sub" style="margin-bottom:7px">如果正文剧情里拿到了丝袜/内衣/鲜乳/视频但 AI 忘记写进底部 MVU 物品栏，可在此一键补录并立刻变现。</div>
        <div class="dp-row" style="gap:5px;margin-bottom:6px">
          <button type="button" class="dp-chip" data-act="market-quick-loot" data-name="原味沾精丝袜" data-desc="刚褪下还带着余温与拉丝精液的高定丝袜">+原味丝袜</button>
          <button type="button" class="dp-chip" data-act="market-quick-loot" data-name="精液样本试管" data-desc="高浓度魔导精液样本">+精液试管</button>
          <button type="button" class="dp-chip" data-act="market-quick-loot" data-name="核心鲜乳瓶装" data-desc="现挤温热香甜核心鲜乳">+鲜乳瓶</button>
          <button type="button" class="dp-chip" data-act="market-quick-loot" data-name="高危母猪脸密录视频" data-desc="失神翻白眼高潮密录影像">+密录视频</button>
        </div>
        <div class="dp-row" style="gap:6px">
          <input class="dp-input" id="dp-manual-loot-name" style="flex:2 1 130px;padding:6px 8px;font-size:12px" placeholder="物品名（如：林初雪的湿透黑丝）">
          <input class="dp-input" id="dp-manual-loot-qty" type="number" min="1" value="1" style="flex:0 0 60px;padding:6px 6px;font-size:12px">
          <button class="dp-btn gold sm" data-act="market-add-manual-loot">${ico('plus')}入包</button>
        </div>
        <input class="dp-input" id="dp-manual-loot-desc" style="margin-top:5px;padding:5px 8px;font-size:11.5px" placeholder="可选描述（如：刚从调校室脱下的破洞油亮丝袜）">
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:4px">背包实物直接黑市变现（兜底识别所有命名物品）</div>
        <div class="dp-sub" style="margin-bottom:8px">无论正文里获得了什么名称的私物、纪念品、影像或战利品，只要已进入 MVU 物品栏都可直接在此一键变现（按声望倍率 ×${rates.sellPriceMult} 实时估价）。</div>
        ${(() => {
          const sellable = Object.entries(bag || {}).map(([k, v]) => {
            const { qty, desc } = parseBagItemEntry(v);
            return { key: k, qty, desc };
          }).filter(it => it.qty > 0 && !/密钥|引荐凭证|通行证/.test(it.key));
          if (!sellable.length) return '<div class="dp-sub" style="color:#fecdd3">当前 MVU 物品栏为空（若你刚在正文获得物品，请确认正文底部 MVU 变量已写入「主角.物品栏」，或点右上角刷新按钮同步）。</div>';
          return sellable.map(it => {
            const estPts = estimateBagItemSellPrice(it.key, it.desc, rep);
            return `
              <div class="dp-kv" style="margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <div style="min-width:0;flex:1 1 150px">
                  <div style="font-weight:700;color:#f8fafc;font-size:12px">${esc(it.key)} <span class="dp-badge gold">×${it.qty}</span></div>
                  ${it.desc ? `<div class="dp-sub" style="margin-top:2px">${esc(it.desc.slice(0, 80))}${it.desc.length > 80 ? '…' : ''}</div>` : ''}
                </div>
                <button class="dp-btn gold sm" data-act="market-sell-bag-item" data-item="${esc(it.key)}">直售 1 件 (+${estPts}暗网点)</button>
              </div>`;
          }).join('');
        })()}
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">信用点 ↔ 暗网点 实时兑换（随声望提额优汇率）</div>
        <div class="dp-sub" style="margin-bottom:10px">当前阶梯 <b>${esc(rates.repTitle)}</b>：1 暗网点 兑 <b>${rates.rateOut}</b> 信用点 ｜ <b>${rates.rateIn}</b> 信用点 购 1 暗网点 · 单次大额通道：<b>${rates.exBatchPts} 暗网点</b></div>
        <div class="dp-grid-2">
          <button class="dp-btn gold sm" data-act="market-ex-out" data-amt="5" ${pts < 5 ? 'disabled' : ''}>5 暗网点 → ${rates.rateOut * 5} 信用点</button>
          <button class="dp-btn primary sm" data-act="market-ex-in" data-amt="5" ${credits < rates.rateIn * 5 ? 'disabled' : ''}>${rates.rateIn * 5} 信用点 → 5 暗网点</button>
          ${rates.exBatchPts > 5 ? `
            <button class="dp-btn gold sm" data-act="market-ex-out" data-amt="${rates.exBatchPts}" ${pts < rates.exBatchPts ? 'disabled' : ''}>大额 ${rates.exBatchPts} 点 → ${rates.rateOut * rates.exBatchPts} 信用点</button>
            <button class="dp-btn primary sm" data-act="market-ex-in" data-amt="${rates.exBatchPts}" ${credits < rates.rateIn * rates.exBatchPts ? 'disabled' : ''}>大额 ${rates.rateIn * rates.exBatchPts} 信用 → ${rates.exBatchPts} 点</button>
          ` : ''}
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
  const st = loadPhoneState();
  const fullCatalog = [...MARKET_CATALOG, ...(st.customMarketItems || [])];
  const it = fullCatalog.find(x => x.id === id);
  if (!it) throw new Error('商品不存在');
  const sd = readMvuVars().stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  if (rep < (Number(it.rep) || 0)) throw new Error(`声望不足（需 ${it.rep}）`);
  const { finalCost } = getEffectiveMarketPrice(it, rep);
  if (sd.主角.暗网点数 < finalCost) throw new Error(`暗网点不足（需 ${finalCost} 暗网点）`);
  await writeMvuVars((d) => {
    d.主角.暗网点数 -= finalCost;
    addBagItem(d.主角.物品栏, it.name, 1, it.desc || '暗网黑市采购道具');
  });
  return { ...it, cost: finalCost };
}

export async function useMarketBagItem(name) {
  const st = loadPhoneState();
  const fullCatalog = [...MARKET_CATALOG, ...(st.customMarketItems || [])];
  const it = fullCatalog.find(x => x.name === name);
  if (!it || !it.useEffect) throw new Error('该道具属于场景/调教常驻道具，请在正文中直接使用');
  const eff = it.useEffect;
  const changes = [];
  await writeMvuVars((d) => {
    const ok = consumeBagItem(d.主角.物品栏, name);
    if (!ok) throw new Error('背包数量不足');
    if (eff.hp) {
      d.主角.体力 = Math.min(150, Math.max(0, (Number(d.主角.体力) || 0) + eff.hp));
      changes.push(`体力 ${eff.hp > 0 ? '+' : ''}${eff.hp}`);
    }
    if (eff.will) {
      d.主角.意志 = Math.min(150, Math.max(0, (Number(d.主角.意志) || 0) + eff.will));
      changes.push(`意志 ${eff.will > 0 ? '+' : ''}${eff.will}`);
    }
    if (eff.risk) {
      d.主角.暴露危机 = Math.max(0, (Number(d.主角.暴露危机) || 0) + eff.risk);
      changes.push(`暴露危机 ${eff.risk > 0 ? '+' : ''}${eff.risk}%`);
    }
    if (eff.rep) {
      d.主角.暗网声望 = Math.max(0, (Number(d.主角.暗网声望) || 0) + eff.rep);
      changes.push(`声望 +${eff.rep}`);
    }
    if (eff.ticket) {
      d.主角.引荐凭证 = { 档位: 'S级尊享', 目标姓名: '名门贵宾圈', 接触路径: eff.ticket, 剩余日: 7 };
      changes.push(`已激活凭证：${eff.ticket}`);
    }
  });
  return changes.join(' · ') || eff.msg || '已生效';
}

export function estimateBagItemSellPrice(itemName, desc = '', rep = 0) {
  const hay = `${itemName || ''} ${desc || ''}`;
  const rates = getRates(rep);
  let base = 4;
  for (const r of SPECIALTY_SELL_RULES) {
    if (r.bagRe.test(hay)) { base = Math.max(base, r.pts); }
  }
  if (/礼盒|高定|圣域|五阶|四阶|限量|孤品|密档|把柄|黑金|绯红/.test(hay)) base = Math.max(base, 10);
  else if (/三阶|精液|鲜乳|母乳|床照|视频|录像|项圈|震动|跳蛋/.test(hay)) base = Math.max(base, 6);
  return Math.max(2, Math.round(base * rates.sellPriceMult));
}

export async function sellSpecialtyItem(ruleKey, preferredItemName = '') {
  const rawRule = SPECIALTY_SELL_RULES.find(r => r.key === ruleKey);
  if (!rawRule) throw new Error('未知特产类型');
  const sd = readMvuVars(true).stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  const rule = getEffectiveSellRule(rawRule, rep);
  const used = Number(sd.主角.本周暗网记录[rule.repKey]) || 0;
  if (used >= rule.maxWeekEff) throw new Error(`本周「${rule.label}」寄售已达上限 (${rule.maxWeekEff}/${rule.maxWeekEff})，提升声望可扩充额度`);
  const matches = findAllMatchingBagItems(sd.主角.物品栏, rule.bagRe, rule.excludeRe);
  const found = (preferredItemName && matches.find(m => m.key === preferredItemName)) || matches[0] || null;
  if (!found) throw new Error(`背包内没有可寄售的「${rule.label}」，若物品名称特殊请在下方「背包实物直接黑市变现」出售`);

  await writeMvuVars((d) => {
    const ok = consumeBagItem(d.主角.物品栏, found.key);
    if (!ok) throw new Error('扣除背包库存失败');
    d.主角.本周暗网记录[rule.repKey] = (Number(d.主角.本周暗网记录[rule.repKey]) || 0) + 1;
    d.主角.暗网点数 += rule.ptsEff;
  });
  return { itemName: found.key, pts: rule.ptsEff };
}

export async function addManualLootToBag(name, qty = 1, desc = '') {
  const n = String(name || '').trim();
  if (!n) throw new Error('请输入要补录的战利品名称');
  const q = Math.max(1, Math.min(99, Math.floor(Number(qty) || 1)));
  await writeMvuVars((d) => {
    addBagItem(d.主角.物品栏, n, q, String(desc || '正文战利品手动补录').trim());
  });
  return { name: n, qty: q };
}

export async function sellAnyBagItem(itemName) {
  const key = String(itemName || '').trim();
  if (!key) throw new Error('未指定要变现的物品');
  const sd = readMvuVars(true).stat_data;
  const bag = sd.主角.物品栏 || {};
  if (!(key in bag)) throw new Error(`背包中未找到「${key}」`);
  const { qty, desc } = parseBagItemEntry(bag[key]);
  if (qty <= 0) throw new Error(`「${key}」当前库存为 0`);
  const rep = Number(sd.主角.暗网声望) || 0;
  const pts = estimateBagItemSellPrice(key, desc, rep);
  await writeMvuVars((d) => {
    const ok = consumeBagItem(d.主角.物品栏, key);
    if (!ok) throw new Error('扣除背包库存失败');
    d.主角.暗网点数 += pts;
  });
  return { itemName: key, pts };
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
    addBagItem(d.主角.物品栏, item.名称, 1, item.描述 || '暗网定制道具');
  });
  const st = loadPhoneState();
  if (!Array.isArray(st.customMarketItems)) st.customMarketItems = [];
  st.customMarketItems.unshift({
    id: 'cust_' + Date.now(),
    cat: item.分类 || '情趣与调教',
    name: item.名称,
    cost,
    rep: Number(item.要求声望) || 0,
    desc: item.描述 || '',
    isCustom: true
  });
  savePhoneState(st);
  return { ...item, cost };
}

/* ==================== 4. 秘密拍卖会 (Secret Auction) ==================== */
export function renderAuctionApp() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const items = st.auctionItems || [];
  const activeCount = items.filter(i => !i.sold).length;
  return `
    <div class="dp-auction-wrap">
      <div class="dp-card gold" style="margin-bottom:0">
        <div class="dp-card-head" style="margin-bottom:8px;flex-wrap:nowrap;align-items:flex-start">
          <div style="min-width:0;flex:1 1 0%">
            <div class="dp-card-title" style="color:#fde68a">里·樱华深夜绝密拍卖场</div>
            <div class="dp-sub" style="margin-top:2px">持有 <b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b> · 声望 ${sd.主角.暗网声望} · 限量孤品/把柄/契约竞拍</div>
          </div>
          <span class="dp-badge gold" style="flex:0 0 auto;white-space:nowrap">${activeCount} 件在拍</span>
        </div>
        <button class="dp-btn gold full" data-act="auction-refresh">${ico('spark')}开启新一轮深夜拍品目录</button>
      </div>
      ${items.length === 0 ? `
        <div class="dp-card" style="margin-bottom:0">
          <div class="dp-card-head" style="margin-bottom:6px">
            <div class="dp-card-title">深夜暗拍场 · 待开槌席位总览</div>
            <span class="dp-badge">VIP 席位已就绪</span>
          </div>
          <div class="dp-sub" style="line-height:1.65;margin-bottom:10px">
            每轮暗拍将从《现代魔导学院》世界观与随机目标中抽出 <b>3 件绝密拍品</b>，支持逐轮加价（<b>+3 暗网点</b>）或直接一口价（<b>+6 暗网点</b>）秒拍入库至 MVU <code>主角.物品栏</code>。
          </div>
          <div class="dp-auction-preview-grid">
            <div class="dp-auction-slot">
              <div class="dp-auction-slot-head">${ico('film')}<span>席位 I · 绝密影像与把柄原盘</span></div>
              <div class="dp-sub" style="font-size:11px;line-height:1.5">名门千金/风纪骨干私密录像、更衣室窃照原盘或脆弱把柄卷宗，可用于正面要挟破防。</div>
            </div>
            <div class="dp-auction-slot">
              <div class="dp-auction-slot-head">${ico('lock')}<span>席位 II · CAD后门与私密奴役契约</span></div>
              <div class="dp-sub" style="font-size:11px;line-height:1.5">高阶魔导器暗频接入码、强制服从抵债契约或校园权力签批授权凭证。</div>
            </div>
            <div class="dp-auction-slot">
              <div class="dp-auction-slot-head">${ico('gift')}<span>席位 III · 异域高定丝袜与稀缺触媒</span></div>
              <div class="dp-sub" style="font-size:11px;line-height:1.5">特制高光油亮丝袜礼盒、感官放大催化药剂等高定孤品，成交即刻带入正文剧情兑现。</div>
            </div>
          </div>
        </div>
        <div class="dp-card" style="margin-bottom:0">
          <div class="dp-row" style="justify-content:space-between;align-items:center;gap:8px">
            <div class="dp-sub" style="flex:1;min-width:0">当前可用资金：<b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b>（常规拍品起拍约 10~24 点）</div>
            <button class="dp-btn primary sm" data-act="auction-refresh">${ico('zap')}立即开拍</button>
          </div>
        </div>` : items.map(it => {
        const descTxt = String(it.desc || '').trim() || '暗网匿名席位寄售的高张力绝密孤品，成交即刻归入主角物品栏并可直接带入正文剧情兑现。';
        return `
        <div class="dp-card ${it.sold ? '' : 'gold'} dp-auction-card" style="margin-bottom:0;${it.sold ? 'opacity:.66;' : ''}">
          <div class="dp-row" style="justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
            <div class="dp-row" style="gap:5px;min-width:0;flex:1">
              <span class="dp-badge ${it.sold ? 'emerald' : 'gold'}">${it.sold ? '已落槌' : '竞价中'}</span>
              <span class="dp-badge">叫价：${esc(it.bidder || '暗网匿名席位')}</span>
            </div>
            <span class="dp-shop-price" style="flex:0 0 auto">${it.price} 暗网点</span>
          </div>
          <div class="dp-card-title" style="margin-bottom:6px;white-space:normal;overflow:visible">${esc(it.name)}</div>
          <div class="dp-auction-desc">${esc(descTxt)}</div>
          <div style="margin-top:10px">
            ${it.sold ? `<span class="dp-sub" style="color:#6ee7b7;font-weight:700">✓ 已归入主角物品栏</span>` : `
              <div class="dp-grid-2" style="width:100%">
                <button class="dp-btn sm full" data-act="auction-bid" data-id="${it.id}" data-inc="3">加价 +3 点</button>
                <button class="dp-btn gold sm full" data-act="auction-buyout" data-id="${it.id}">一口价 ${it.price + 6} 点</button>
              </div>`}
          </div>
        </div>`;
      }).join('')}
    </div>
  `;
}

export async function apiRefreshAuction() {
  const { pools } = await refreshParsedWorldbook();
  const s1 = rollFullSkeleton(pools), s2 = rollFullSkeleton(pools, { forceForeign: true });
  const raw = await callDarknetLLM(
    '你是里·樱华深夜地下拍卖官。请生成 3 件高张力拍卖孤品（如名门大小姐加密私照原盘、三阶魔导士暗频奴役契约、异域超模定制高定丝袜套盒），严格返回JSON，每件拍品必须包含完整70~120字的「描述」字段：{"拍品":[{"名称":"...","起拍点数":14,"描述":"70~120字下流肉欲细节与把柄/调教价值详情"}]}',
    `本场可关联参考目标：${s1.name}（${s1.body}）、${s2.name}（${s2.raceLabel}，${s2.body}）`,
    { jsonMode: true, maxTokens: 1800 }
  );
  const parsed = extractJsonBlock(raw);
  const arr = Array.isArray(parsed?.拍品) ? parsed.拍品 : (Array.isArray(parsed?.items) ? parsed.items : []);
  if (!arr.length) throw new Error('未能解析拍品列表');
  const st = loadPhoneState();
  st.auctionItems = arr.map((x, idx) => ({
    id: 'auc_' + Date.now() + '_' + idx,
    name: x.名称 || x.name || `绝密孤品 #${idx + 1}`,
    price: Math.max(8, Number(x.起拍点数 || x.price) || 14),
    desc: String(x.描述 || x.详情 || x.简介 || x.拍品描述 || x.效果 || x.说明 || x.desc || '').trim() || '里·樱华深夜地下拍品，含高价值把柄或独家调教实用效果。',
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
  const book = await resolveTargetWriteBook();
  if (!book) throw new Error('请先在「世界书工坊」选定目标写入世界书');
  let content = (info.YAML设定 && String(info.YAML设定).includes('Basic_Info'))
    ? String(info.YAML设定).trim()
    : String(await callDarknetLLM(cfg.prompts.loreWriteChar, `人物姓名：${name}\n完整情报：${JSON.stringify(info, null, 2)}`, { jsonMode: false, maxTokens: Math.max(5200, Number(cfg.maxTokens) || 5200) })).trim();
  const fence = content.match(/^```(?:ya?ml)?\s*\r?\n([\s\S]*?)\r?\n?```$/i);
  if (fence) content = fence[1].trim();
  const res = await upsertWorldbookCharacterEntry(book, name, content);
  return res.logs;
}

export async function generateIntelPortrait(name, customPrompt = '') {
  const sd = readMvuVars().stat_data;
  const info = sd.暗网情报库 && sd.暗网情报库[name];
  const st = loadPhoneState();
  const arc = st.characterArchive[name];

  let bountyPrompt = '';
  let bountyRace = '';
  for (const t of Object.values(sd.暗网委托 || {})) {
    if (!t) continue;
    if (t.目标 === name && t.目标档案?.生图英文提示词) {
      bountyPrompt = t.目标档案.生图英文提示词;
      bountyRace = t.目标档案.血统人种 || '';
      break;
    }
    const rel = Array.isArray(t.相关人员档案) ? t.相关人员档案.find(rp => rp && rp.姓名 === name) : null;
    if (rel && rel.生图提示词) {
      bountyPrompt = rel.生图提示词;
      bountyRace = rel.外貌身材 || '';
      break;
    }
  }

  const overrideNai = arc?.userOverrides?.naiPrompt || '';
  const hasCustom = !!(customPrompt && String(customPrompt).trim());
  const gMode = detectCharGenderMode({ ...(arc || {}), ...(info || {}), name });
  const rawPrompt = (hasCustom ? String(customPrompt).trim() : '')
    || overrideNai
    || (arc && arc.naiPrompt)
    || (info && info.生图英文提示词)
    || bountyPrompt
    || buildCharacterNaiFromWorldbook({ ...(arc || {}), name });
  const prompt = ensureCrossoverTagInPrompt(
    applyRaceWeightsToPrompt(rawPrompt, `${info?.血统人种 || arc?.raceLabel || bountyRace || ''}`, name, gMode),
    name
  );
  const res = await generateViaChatu8(prompt, { target: name, tag: '人物档案立绘' });
  if (res && res.id) {
    const patch = { name, avatarId: res.id, photoIds: [res.id] };
    if (hasCustom) {
      patch.naiPrompt = prompt;
      patch.userOverrides = { ...(arc?.userOverrides && typeof arc.userOverrides === 'object' ? arc.userOverrides : {}), naiPrompt: prompt };
    } else if (!overrideNai && !(arc && arc.naiPrompt)) {
      patch.naiPrompt = prompt;
    }
    upsertCharacterArchive(patch);
    setCharacterAvatarFromImage(name, res.id);
  }
  return res;
}
