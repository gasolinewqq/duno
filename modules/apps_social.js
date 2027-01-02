// Social & Entertainment Apps: 6-Streamer EJS Live Broadcast (with NAI v4.5 prompts), WeChat 1.3-aligned Encrypted Chat (selective Add Friend + avatar/photo import + CAD remote), Anonymous Forum, Private Media Vault

import { ico, esc } from './icons.js';
import {
  loadConfig, loadPhoneState, savePhoneState, pushPendingMainEvent, DEFAULT_PROMPTS,
  listGalleryImages, deleteGalleryImage, computeGalleryStatsFromList, pruneOrphanGalleryImages, clearAllGalleryImages,
  getCachedImageUrl, upsertCharacterArchive, addWeChatFriend, listExternalChatu8Images, isProtagonistName
} from './storage.js';
import { readMvuVars, writeMvuVars } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { generateViaChatu8 } from './chatu8.js';
import { refreshParsedWorldbook, pick, cryptoRandomFloat, rollFullSkeleton, buildNai45Prompt, sanitizeNai45Tags, applyRaceWeightsToPrompt, buildCharacterNaiFromWorldbook, detectCharGenderMode } from './worldbook.js';
import { readLittleWhiteBoxMemory, buildCharacterMemoryContext } from './lwb.js';
import { avatarHtml, collectUnifiedCharacters, filterCharactersByBucket, syncCharacterNaiEverywhere, saveCharacterMedia } from './apps_archive.js';
import { getTtsPlayState } from './tts.js';

const LIVE_THEMES = [
  { tag: '丝袜足控专场', scene: 'dim neon pink bedroom, sitting on velvet sofa, close up legs in glossy pantyhose, seductive teasing pose, livestream camera angle', title: '深夜油亮丝袜足尖挑逗私播' },
  { tag: '女教官禁欲破防', scene: 'dimly lit private office, unbuttoned crisp white shirt, pencil skirt, sheer black stockings, long gloves, flushed face, hidden webcam livestream', title: '严厉教官下班后独处暗频直播' },
  { tag: '名媛私密换装秀', scene: 'luxury penthouse dressing room, evening gown slipping off shoulder, lingerie reveal, chandelier warm bokeh, smartphone live stream', title: '港区贵妇深夜私人试衣间秘播' },
  { tag: '异域辣妹震动挑战', scene: 'neon purple lounge, curvy voluptuous body, biting lip, holding remote vibrator controller, sweaty glossy skin, livestream overlay aesthetic', title: '大洋马高强度暗频震动耐力挑战' },
  { tag: '医务室秘密体检', scene: 'nighttime infirmary curtain glow, white lab coat over sheer lace lingerie, thigh high stockings, stethoscope, alluring gaze at camera', title: '圣樱院夜班校医私密声控喘息间' },
  { tag: '华族千金违禁自慰', scene: 'japanese luxury tatami suite, silk kimono half off, white stockings, blushing deeply, teary eyes, dim amber lamp, secret broadcast', title: '华族名门千金背德暗网私密秀' }
];

function buildDiverseInitialDanmaku(sk, theme) {
  const name = String(sk.name || sk.streamer || '主播');
  const nameShort = name.slice(-2);
  const stk = sk.stockingColor ? `${sk.stockingColor}丝袜` : '油亮丝袜';
  const body = sk.body || '极品巨乳肥臀';
  const dept = (sk.dept || sk.role || '圣樱院').slice(0, 6);
  const race = sk.raceLabel || '本土和风系';
  const will = sk.will || '普通';
  const tag = (theme && theme.tag) || sk.themeTag || '夜场私播';
  const pool = [
    { 用户: '港口财阀少主', 内容: `${nameShort}这${body}一晃起来我鸡巴直接硬炸了，先把开播红包收下，快把${stk}脚底贴镜头！`, 打赏: '12暗网点' },
    { 用户: `${dept}偷窥同僚`, 内容: `卧槽这不是平时装得一本正经的${name}吗？白天端着架子晚上在暗网夹腿流水，反差绝了！`, 打赏: '' },
    { 用户: '丝袜肉浪鉴定师', 内容: `这${stk}勒进大腿根肉浪的弧度太极品了，而且还是${race}，开高震档看看会不会当场吐舌破防？`, 打赏: '5暗网点' },
    { 用户: '银座匿名金主', 内容: `直接问个实在价：私约线下狠狠操一顿要多少暗网点？老子包夜加倍砸！`, 打赏: '18暗网点' },
    { 用户: '白嫖起哄怪', 内容: `别光舔嘴唇啊，听说她意志才「${will}」，谁砸个5点暗频强震看她几秒喷水求饶！`, 打赏: '' },
    { 用户: 'CAD调频技师', 内容: `这身材配「${tag}」简直犯罪，建议直接开三档脉冲共振，我想听她带着哭腔报出自己阶级！`, 打赏: '3暗网点' },
    { 用户: '风纪线人_X', 内容: `已录屏存档，就等她翻白眼露出母猪脸喊爸爸的时候截高清图发里板！`, 打赏: '' },
    { 用户: '老色批收藏家', 内容: `这套穿搭勒在${body}上太下流了，穴口是不是早就湿透把${stk}档部洇黑了？`, 打赏: '6暗网点' },
    { 用户: '暗网VIP_黑金09', 内容: `今天这奶浪晃得我眼晕，再把领口扯低两寸，哥哥直接给你刷皇冠！`, 打赏: '10暗网点' },
    { 用户: '圣樱院二科废狗', 内容: `女神白天在走廊从我面前走过连眼皮都不抬，结果现在在镜头前自己掰开丝袜揉阴蒂…好想舔她的鞋跟啊！`, 打赏: '' },
    { 用户: '原味丝袜囤货商', 内容: `主播下播后那双穿湿的${stk}出吗？带原味骚水封袋我出双倍点数收！`, 打赏: '8暗网点' },
    { 用户: '魔导器材发烧友', 内容: `看她小腹都在微颤，体内那个 CAD 震动核肯定已经预热到 60 度了吧？谁点个强震助助兴！`, 打赏: '' },
    { 用户: '新东京夜游神', 内容: `我就喜欢${race}这种肉欲感满满的大屁股，扭两下腰窝都要陷进肉里了！`, 打赏: '4暗网点' },
    { 用户: '毒舌打分哥', 内容: `嘴上还强装镇定呢，耳朵尖都红透了，我赌十块钱三分钟内绝对漏尿潮吹！`, 打赏: '' },
    { 用户: '港区某理事门客', 内容: `把真丝长手套咬在嘴里别出声，让大伙听听你穴里咕叽咕叽的水声！`, 打赏: '15暗网点' },
    { 用户: '深夜失眠处男', 内容: `呜呜呜姐姐骂我两句废物吧，对着你这身段我已经撸了两发了，求看母猪脸！`, 打赏: '2暗网点' },
    { 用户: '跨国猎艳客_J', 内容: `这${body}放国际暗网也是头牌货色，居然只要几十点就能私约线下？兄弟们别抢，我先冲了！`, 打赏: '20暗网点' },
    { 用户: '地下擂台荷官', 内容: `刚下班摸鱼看一眼，${name}小姐姐今天这骚媚眼神比昨晚更放得开了啊～`, 打赏: '' },
    { 用户: '肉臀崇拜者', 内容: `转身趴下撅高一点！想看臀肉像水波一样拍打在一起的慢动作特写！`, 打赏: '7暗网点' },
    { 用户: '匿名吃瓜群众', 内容: `前排瓜子已备好，坐等榜一大哥直接砸暗网点把她约去酒店干到明早！`, 打赏: '' },
    { 用户: '高跟鞋底舔狗', 内容: `把10cm细高跟踩到镜头上来，我想看${stk}足弓绷直脚趾蜷缩喷水的样子！`, 打赏: '5暗网点' },
    { 用户: '一科生小迷妹', 内容: `天呐…前辈平时看着那么高冷禁欲，私底下居然这么会榨男人…我也好想被调教…`, 打赏: '' },
    { 用户: '暗网老司机88', 内容: `重点看她呼吸节奏，胸口剧烈起伏明显已经憋到极限了，就差最后一把火！`, 打赏: '' },
    { 用户: '金主爸爸的钱包', 内容: `今晚全场消费我先兜底一半，条件只有一个：不准捂脸，高潮的时候把舌头吐出来对焦！`, 打赏: '25暗网点' },
    { 用户: 'CAD漏洞猎手', 内容: `把她手机微信挂出来没？私约完直接微信远程控她上课时候喷水岂不是爽翻！`, 打赏: '' },
    { 用户: '冷艳反差控', 内容: `越是这种「${will}」意志装正经的女人，一旦破防哭着求饶喊主人的时候越让人发疯！`, 打赏: '9暗网点' },
    { 用户: '凌晨三点饿狼', 内容: `刚通宵刷完副本进来就看见这么猛的画面，奶子大到屏幕都要装不下了！`, 打赏: '' },
    { 用户: '里樱华资深买手', 内容: `这身段配「${tag}」绝对今晚热榜前三，先收藏档案库免得一会儿被抢包夜下播了！`, 打赏: '4暗网点' }
  ];
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(cryptoRandomFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, 9);
}

export function shuffleRoomDanmaku(room) {
  return buildDiverseInitialDanmaku(room, { tag: room?.themeTag || '夜场私播' });
}

function sanitizeDanmakuArr(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map(dm => {
    let rw = String(dm?.打赏 || '').trim();
    if (rw) {
      rw = rw.replace(/(\d+)\s*(?:pt点?|pts?|点数|积分)/gi, '$1暗网点');
      if (/^\d+$/.test(rw)) rw = `${rw}暗网点`;
    }
    return {
      用户: String(dm?.用户 || '匿名观众'),
      内容: String(dm?.内容 || '').replace(/(\d+)\s*(?:pt点?|pts?)/gi, '$1暗网点'),
      打赏: rw
    };
  });
}

function getRoomDateCosts(room) {
  const baseDate = Math.max(20, Number(room.directDateCost) || 35);
  const discount = Math.min(15, Math.floor((Number(room.progress) || 0) * 0.18));
  const dateCost = Math.max(15, baseDate - discount);
  const overnightCost = Math.max(dateCost + 18, (Number(room.overnightCost) || (baseDate + 25)) - discount);
  return { dateCost, overnightCost };
}
/* ==================== 5. 夜场加密直播间 (Append EJS / API Streamers + Direct Date Rewards + NAI v4.5) ==================== */
export function renderLiveApp() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const rooms = st.liveRooms || [];
  const active = rooms.find(r => r.id === st.activeRoomId) || null;

  if (active) {
    const imgIds = [...new Set([...(Array.isArray(active.imgIds) ? active.imgIds : []), active.coverImgId, active.lastImgId].filter(Boolean))];
    const liveImgs = imgIds.map(id => ({ id, url: getCachedImageUrl(id) })).filter(x => x.url);
    const activeUrl = getCachedImageUrl(active.lastImgId || active.coverImgId) || (liveImgs[liveImgs.length - 1]?.url || '');
    const activeImgId = active.lastImgId || active.coverImgId || (liveImgs[liveImgs.length - 1]?.id || '');
    const { dateCost, overnightCost } = getRoomDateCosts(active);
    return `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div style="min-width:0;flex:1">
            <div class="dp-row" style="gap:5px;margin-bottom:4px">
              <span class="dp-badge danger">LIVE 直播中</span>
              <span class="dp-badge rose">${esc(active.themeTag || '夜场私播')}</span>
              <span class="dp-badge gold">${esc(active.rank)}</span>
            </div>
            <div class="dp-card-title">${esc(active.streamer)} · ${esc(active.title)}</div>
            <div class="dp-sub">持有 <b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b> · 亲密破防进度 <b style="color:#f9a8d4">${active.progress || 0}%</b></div>
          </div>
          <div class="dp-row" style="gap:5px;flex:0 0 auto">
            <button class="dp-btn danger sm" data-act="live-del-room" data-id="${active.id}" title="删除此直播间">${ico('trash')}</button>
            <button class="dp-btn sm" data-act="live-exit">${ico('back')}大厅</button>
          </div>
        </div>

        ${activeUrl ? `
          <div style="margin:8px 0;border-radius:12px;overflow:hidden;border:1px solid var(--dp-line);position:relative;cursor:pointer" data-act="open-lightbox" data-gallery="live" data-room-id="${esc(active.id)}" data-img-id="${esc(activeImgId)}">
            <img src="${activeUrl}" style="width:100%;max-height:260px;object-fit:cover;display:block">
            <span style="position:absolute;right:8px;bottom:8px;padding:3px 8px;border-radius:999px;background:rgba(10,11,16,0.78);border:1px solid rgba(255,255,255,0.22);color:#fff;font-size:10.5px;font-weight:700">点击全屏 / 侧转看图${liveImgs.length > 1 ? ` (${liveImgs.length}张可滑)` : ''}</span>
          </div>
          ${liveImgs.length > 1 ? `
            <div class="dp-row" style="gap:6px;margin-bottom:8px;overflow-x:auto;flex-wrap:nowrap">
              ${liveImgs.map((im, idx) => `<img src="${im.url}" data-act="open-lightbox" data-gallery="live" data-room-id="${esc(active.id)}" data-idx="${idx}" style="width:52px;height:52px;border-radius:8px;object-fit:cover;border:1px solid var(--dp-line-hi);cursor:pointer;flex:0 0 auto">`).join('')}
            </div>` : ''}` : ''}

        <div class="dp-kv">
          <div><b>完整 EJS 人设：</b>${esc(active.streamer)}（${esc(active.age)} · ${esc(active.raceLabel)} · ${esc(active.body)} · 意志:${esc(active.will)}）</div>
          <div><b>性格四维：</b>${esc(active.personality)}</div>
          <div><b>五官肌发：</b>${esc(active.faceHair)}</div>
          <div><b>直播穿搭：</b>${esc(active.outfit)}</div>
          <div><b>五维名器：</b>${esc(active.meiki5d)}</div>
        </div>

        <div class="dp-kv" style="margin-top:7px;font-family:monospace;font-size:10.5px;color:#bae6fd">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;font-family:sans-serif;gap:6px;flex-wrap:wrap">
            <b style="color:#fde68a">NovelAI V4.5 (N5) 提示词（可编辑）</b>
            <div class="dp-row" style="gap:5px">
              <button class="dp-btn gold sm" data-act="live-recalc-nai" data-id="${active.id}">${ico('refresh')}本地重算</button>
              <button class="dp-btn gold sm" data-act="live-api-nai5" data-id="${active.id}">${ico('spark')}API按人设重写N5词</button>
              <button class="dp-btn sm" data-act="live-weight-nai" data-id="${active.id}" data-race="${esc(`${active.raceLabel || ''} ${active.skin || ''}`)}">人种加权</button>
              <button class="dp-btn emerald sm" data-act="live-save-nai" data-id="${active.id}">保存</button>
              <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-live-nai-prompt">复制</button>
            </div>
          </div>
          <textarea class="dp-textarea" id="dp-live-nai-prompt" style="min-height:72px;font-family:monospace;font-size:11px;color:#bae6fd">${esc(active.naiPrompt || applyRaceWeightsToPrompt('1girl, solo, very aesthetic, masterpiece, no text, livestream camera angle, neon dim lighting', `${active.raceLabel || ''} ${active.faceHair || ''}`))}</textarea>
        </div>

        <div class="dp-row" style="margin-top:9px">
          <button class="dp-btn primary sm" data-act="live-gen-img" data-id="${active.id}">${ico('image')}按此词生成实时画面</button>
          <button class="dp-btn sm" data-act="archive-open-char" data-from="live" data-name="${esc(active.streamer)}">${ico('archive')}档案库</button>
          <button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(active.streamer)}">${ico('userPlus')}加微信好友</button>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">实时直播画面</div>
        <div class="dp-body-txt">${esc(active.scene || '主播刚刚开启暗频加密通道，正含笑对着镜头整理丝袜边沿，等待贵宾打赏点播...')}</div>
      </div>

      <div class="dp-card">
        <div class="dp-row" style="justify-content:space-between;margin-bottom:6px">
          <div class="dp-card-title">暗网观众实时弹幕（${(active.danmaku || []).length} 条）</div>
          <button class="dp-btn sm" data-act="live-shuffle-danmaku" data-id="${active.id}">${ico('refresh')}随机刷弹幕</button>
        </div>
        <div class="dp-danmaku">
          ${(active.danmaku || []).length === 0 ? `<div class="dp-sub">暂无弹幕，打赏礼物或发送点播指令即可触发实时互动</div>` : active.danmaku.map(dm => `
            <div><b style="color:#f472b6">${esc(dm.用户 || '匿名买家')}：</b>${esc(dm.内容 || '')} ${dm.打赏 ? `<span class="dp-badge gold">${esc(dm.打赏)}</span>` : ''}</div>`).join('')}
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">打赏操控 & 私约线下（消耗暗网点）</div>
        <div class="dp-row" style="margin-bottom:8px">
          <button class="dp-btn sm" data-act="live-gift" data-id="${active.id}" data-cost="2" data-gift="玫瑰挑逗">玫瑰 (2点)</button>
          <button class="dp-btn gold sm" data-act="live-gift" data-id="${active.id}" data-cost="5" data-gift="暗频强震遥控">暗频强震 (5点)</button>
          <button class="dp-btn primary sm" data-act="live-gift" data-id="${active.id}" data-cost="10" data-gift="皇冠指令秀">皇冠指令 (10点)</button>
        </div>
        <div class="dp-grid-2" style="margin-bottom:9px">
          <button class="dp-btn emerald sm full" data-act="live-book-date" data-id="${active.id}" data-cost="${dateCost}">
            ${active.bookedDate ? '✓ 再次私约见面' : `私约线下见面 (${dateCost}点)`}
          </button>
          <button class="dp-btn gold sm full" data-act="live-book-overnight" data-id="${active.id}" data-cost="${overnightCost}">
            皇冠包夜调教 (${overnightCost}点)
          </button>
        </div>
        <div class="dp-sub" style="margin-bottom:8px">
          ${active.bookedDate
            ? `<span style="color:#6ee7b7">✓ 已私约成功！她已加你加密微信并写入酒馆正文联动队列，回到主聊天即可推进线下约会！</span>`
            : `打赏亲密进度越高，私约门槛越低（当前亲密 ${active.progress || 0}%）。私约后自动加微信并同步进正文！`}
        </div>
        <div class="dp-wc-input-row">
          <input class="dp-input" id="dp-live-custom-cmd" placeholder="输入点播指令（如：脱掉高跟鞋展示黑丝脚底并报出阶级）">
          <button class="dp-btn primary sm" data-act="live-cmd" data-id="${active.id}">点播</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">里·樱华深夜暗网直播大厅（当前 ${rooms.length} 席）</div>
          <div class="dp-sub">持有 <b style="color:#fde68a">${sd.主角.暗网点数} 暗网点</b> · 支持 EJS 无消耗追加或 API 原创定制主播，所有主播同步档案库</div>
        </div>
        ${rooms.length ? `<button class="dp-btn sm" data-act="live-clear" title="清空大厅列表">${ico('trash')}清空</button>` : ''}
      </div>
      <div class="dp-field" style="margin-top:8px">
        <input class="dp-input" id="dp-live-gen-pref" placeholder="（API生成可选）输入偏好，如：黑皮拉美校医、冷艳高三风纪委员长...">
      </div>
      <div class="dp-grid-2" style="margin-top:8px">
        <button class="dp-btn primary sm full" data-act="live-append-ejs">${ico('plus')}EJS 再加 6 位主播</button>
        <button class="dp-btn gold sm full" data-act="live-append-api">${ico('spark')}API 原创生成 6 位</button>
      </div>
    </div>

    ${rooms.length === 0 ? `<div class="dp-empty">点击上方按钮，立刻通过 EJS 抽取 6 位夜场主播（含完整五官/性格/穿搭/五维名器与 NAI v4.5 提示词）</div>` : `
      <div class="dp-live-grid">
        ${rooms.map(r => {
          const coverUrl = getCachedImageUrl(r.coverImgId || r.lastImgId);
          return `
            <div class="dp-live-card">
              <div class="dp-live-cover" ${coverUrl ? `data-act="open-lightbox" data-gallery="live" data-room-id="${esc(r.id)}" data-img-id="${esc(r.lastImgId || r.coverImgId)}"` : `data-act="live-enter" data-id="${r.id}"`} style="cursor:pointer">
                ${coverUrl ? `<img src="${coverUrl}" alt="${esc(r.streamer)}">` : `
                  <div style="text-align:center;padding:10px">
                    <div style="font-size:24px;font-weight:800;color:#fbcfe8">${esc(r.streamer.slice(0, 1))}</div>
                    <div class="dp-sub" style="margin-top:4px">${esc(r.body)}</div>
                    <div class="dp-sub">${esc(r.raceLabel)}</div>
                  </div>`}
                <span class="dp-live-tag">${esc(r.themeTag)}</span>
              </div>
              <div class="dp-live-body">
                <div class="dp-card-title" style="font-size:13px">${esc(r.streamer)}</div>
                <div class="dp-sub" style="font-size:10.5px">${esc(r.age)} · ${esc(r.rank)} · ${esc(r.body)}</div>
                <div class="dp-sub" style="font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.title)}</div>
                <div class="dp-row" style="margin-top:5px;gap:5px">
                  <button class="dp-btn primary sm" style="flex:1" data-act="live-enter" data-id="${r.id}">进入</button>
                  <button class="dp-btn sm" data-act="live-gen-img" data-id="${r.id}" title="用 NAI v4.5 生图">${ico('image')}</button>
                  <button class="dp-btn danger sm" data-act="live-del-room" data-id="${r.id}" title="单独删除此主播">${ico('trash')}</button>
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>`}
  `;
}

export async function refreshLiveRooms(append = true) {
  const { pools } = await refreshParsedWorldbook();
  const st = loadPhoneState();
  const existing = append ? (st.liveRooms || []) : [];
  const usedNames = new Set(existing.map(r => r.streamer));
  const ranks = ['未入阶/见习', '一阶魔导士', '一阶魔导士', '二阶魔导士', '二阶魔导士', '三阶魔导士'];
  const added = [];
  for (let i = 0; i < 6; i++) {
    const theme = LIVE_THEMES[(existing.length + i) % LIVE_THEMES.length];
    const forceForeign = (i === 3 || i === 5);
    let sk = rollFullSkeleton(pools, { forceForeign, extraScene: theme.scene });
    for (let retry = 0; retry < 5 && usedNames.has(sk.name); retry++) {
      sk = rollFullSkeleton(pools, { forceForeign, extraScene: theme.scene });
    }
    usedNames.add(sk.name);
    const rank = pick(ranks);
    const age = sk.age;
    const naiPrompt = buildNai45Prompt(sk, theme.scene);
    const baseDate = 28 + Math.floor(cryptoRandomFloat() * 18);
    const room = {
      id: 'live_' + Date.now() + '_' + (existing.length + i),
      streamer: sk.name,
      age,
      rank,
      role: sk.identitySummary,
      raceLabel: sk.raceLabel,
      skin: sk.skin,
      body: sk.body,
      will: sk.will,
      personality: sk.personality,
      faceHair: sk.faceHair,
      outfit: sk.outfit,
      meiki5d: sk.meiki5d,
      themeTag: theme.tag,
      title: theme.title,
      naiPrompt,
      directDateCost: baseDate,
      overnightCost: baseDate + 25,
      bookedDate: false,
      scene: `${sk.name}（${sk.age} · ${sk.identitySummary} · ${sk.body}）正在「${theme.title}」直播间内整理${sk.stockingColor || ''}丝袜，微红着脸颊凝视镜头等待贵宾指令。`,
      danmaku: buildDiverseInitialDanmaku(sk, theme),
      progress: 10,
      coverImgId: '',
      lastImgId: ''
    };
    added.push(room);

    upsertCharacterArchive({
      name: sk.name,
      source: '夜场直播主播(EJS)',
      originKinds: ['live'],
      rank,
      age,
      role: `${sk.identitySummary} · 暗网主播(${theme.tag})`,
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
      routine: `深夜加密直播间（${theme.title}）`,
      naiPrompt
    });
  }
  st.liveRooms = [...existing, ...added];
  if (!append) st.activeRoomId = '';
  savePhoneState(st);
  return added;
}

export async function appendApiLiveRooms(pref = '') {
  const { pools } = await refreshParsedWorldbook();
  const cfg = loadConfig();
  const st = loadPhoneState();
  const existing = st.liveRooms || [];
  const usedNames = new Set(existing.map(r => r.streamer));
  const ranks = ['未入阶/见习', '一阶魔导士', '一阶魔导士', '二阶魔导士', '二阶魔导士', '三阶魔导士'];
  const wantsForeign = /黑皮|拉美|北欧|东欧|异域|混血|洋|洋马|金发|斯拉夫/.test(pref);

  const skeletons = [];
  for (let i = 0; i < 6; i++) {
    const theme = LIVE_THEMES[(existing.length + i) % LIVE_THEMES.length];
    const forceForeign = wantsForeign ? (i % 2 === 0 || i === 5) : (i === 3 || i === 5);
    let sk = rollFullSkeleton(pools, { forceForeign, extraScene: theme.scene });
    for (let retry = 0; retry < 6 && usedNames.has(sk.name); retry++) {
      sk = rollFullSkeleton(pools, { forceForeign, extraScene: theme.scene });
    }
    usedNames.add(sk.name);
    skeletons.push({ sk, rank: pick(ranks), theme });
  }

  const skeletonPrompt = skeletons.map((item, idx) => (
    `[${idx + 1}] 姓名:${item.sk.name} | 年龄:${item.sk.age} | 阶级:${item.rank} | 身份职业:${item.sk.identitySummary} | 血统人种:${item.sk.raceLabel} | 肤色:${item.sk.skin} | 身材:${item.sk.body} | 意志:${item.sk.will} | 四维性格:${item.sk.personality} | 五官肌发:${item.sk.faceHair} | 穿搭:${item.sk.outfit} | 五维名器:${item.sk.meiki5d} | 题材灵感:${item.theme.tag}`
  )).join('\n');

  const raw = await callDarknetLLM(
    cfg.prompts.liveGenBatch,
    `用户定制偏好：${pref || '无特定偏重，请充分发挥这6位EJS随机性格与身份的反差魅力'}\n\n必须严格锚定的 6 份 EJS 真随机抽签角色骨架（不可修改姓名、年龄、职业、人种、身材、四维性格、五维名器；生图英文提示词请完全阅读每位主播资料自行从头编写，严禁套用统一模板）：\n${skeletonPrompt}`,
    { jsonMode: true, maxTokens: 4800 }
  );
  const parsed = extractJsonBlock(raw);
  const arr = Array.isArray(parsed?.主播列表) ? parsed.主播列表 : [];
  if (!arr.length) throw new Error('API 未能返回有效主播列表');

  const added = skeletons.map((item, i) => {
    const sk = item.sk;
    const x = arr.find(row => row && row.姓名 === sk.name) || arr[i] || {};
    const naiPrompt = applyRaceWeightsToPrompt(
      x.生图英文提示词 || buildNai45Prompt(sk, item.theme.scene),
      `${sk.raceLabel || ''} ${sk.skin || ''}`,
      sk.name
    );
    const baseDate = Math.max(20, Number(x.直约点数) || (28 + Math.floor(cryptoRandomFloat() * 18)));
    const themeTag = x.主题标签 || item.theme.tag;
    const dmList = Array.isArray(x.开播弹幕) && x.开播弹幕.length
      ? sanitizeDanmakuArr(x.开播弹幕)
      : buildDiverseInitialDanmaku(sk, { tag: themeTag });
    const room = {
      id: 'live_api_' + Date.now() + '_' + i,
      streamer: sk.name,
      age: sk.age,
      rank: item.rank,
      role: sk.identitySummary,
      raceLabel: sk.raceLabel,
      body: sk.body,
      will: sk.will,
      personality: sk.personality,
      faceHair: sk.faceHair,
      outfit: sk.outfit,
      meiki5d: sk.meiki5d,
      themeTag,
      title: x.房间标题 || item.theme.title,
      naiPrompt,
      directDateCost: baseDate,
      overnightCost: Math.max(baseDate + 20, Number(x.包夜点数) || (baseDate + 25)),
      bookedDate: false,
      scene: x.初始画面 || `${sk.name}（${sk.age} · ${sk.identitySummary} · ${sk.body}）正在镜头前咬唇整理${sk.stockingColor || ''}丝袜，压抑着欲求不满的喘息凝视镜头。`,
      danmaku: dmList,
      progress: 15,
      coverImgId: '',
      lastImgId: ''
    };
    upsertCharacterArchive({
      name: room.streamer,
      source: '夜场直播主播(API+EJS)',
      originKinds: ['live'],
      isApiGenerated: true,
      rank: room.rank,
      age: room.age,
      role: `${room.role} · 暗网主播(${room.themeTag})`,
      combatClass: sk.combatClass,
      socialJob: sk.socialJob,
      origin: sk.origin,
      raceLabel: room.raceLabel,
      skin: sk.skin,
      heightCm: sk.heightCm,
      bwh: sk.bwh,
      cup: sk.cup,
      hipLv: sk.hipLv,
      bodyTemplate: sk.bodyTemplate,
      body: room.body,
      will: room.will,
      personality: room.personality,
      personalityObj: sk.personalityObj,
      appearanceObj: sk.appearanceObj,
      faceHair: room.faceHair,
      outfit: room.outfit,
      meiki5d: room.meiki5d,
      meikiObj: sk.meikiObj,
      routine: `深夜加密直播间（${room.title}）`,
      naiPrompt
    });
    return room;
  });
  st.liveRooms = [...existing, ...added];
  savePhoneState(st);
  return added;
}

export async function bookLiveDate(roomId, mode = 'date') {
  const st = loadPhoneState();
  const room = (st.liveRooms || []).find(r => r.id === roomId);
  if (!room) throw new Error('直播间不存在');
  const { dateCost, overnightCost } = getRoomDateCosts(room);
  const cost = mode === 'overnight' ? overnightCost : dateCost;
  const sd = readMvuVars(true).stat_data;
  if (sd.主角.暗网点数 < cost) throw new Error(`暗网点不足（需要 ${cost} 暗网点，当前 ${sd.主角.暗网点数}）`);

  const label = mode === 'overnight' ? '皇冠包夜调教约会' : '私约线下密会';
  await writeMvuVars((d) => {
    d.主角.暗网点数 -= cost;
    if (d.魔导士 && d.魔导士[room.streamer]) {
      d.魔导士[room.streamer].预约 = `暗网${label}（已付${cost}点·待赴约）`;
    }
    if (!d.暗网终端同步) d.暗网终端同步 = { 密聊摘要: [] };
    if (!Array.isArray(d.暗网终端同步.密聊摘要)) d.暗网终端同步.密聊摘要 = [];
    d.暗网终端同步.密聊摘要.push(`[暗网约会] 已重金砸下${cost}暗网点私约夜场主播【${room.streamer}】${label}。`);
    d.暗网终端同步.密聊摘要 = d.暗网终端同步.密聊摘要.slice(-10);
  });

  room.bookedDate = true;
  room.progress = mode === 'overnight' ? 100 : Math.min(100, (room.progress || 0) + 35);
  addWeChatFriend(room.streamer);
  if (!Array.isArray(st.chats[room.streamer])) st.chats[room.streamer] = [];
  st.chats[room.streamer].push({
    id: 'm_' + Date.now(),
    from: room.streamer,
    text: mode === 'overnight'
      ? `金主爸爸真的包夜啦…人家现在下面已经湿透了，发个地址或时间，今晚穿着这身油亮丝袜直接跪在门边等您干烂！`
      : `收到您的 ${cost} 暗网点私约券啦~ 这场播完我就戴着震动器偷偷去见您，加密微信随时联系我哦♥`,
    action: '直播镜头前羞红着脸咬唇偷看打赏提示',
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  st.historyLog.push({ ts: Date.now(), tag: '暗网约会', text: `砸下 ${cost} 暗网点与【${room.streamer}】达成${label}` });
  savePhoneState(st);
  pushPendingMainEvent(`暗网重金约会·${room.streamer}`, `主角在夜场直播间打赏 ${cost} 暗网点买下【${room.streamer}】（${room.age} · ${room.role}）的${label}，双方已互加加密微信并约好线下接头。`);

  // Also trigger live room reaction if possible
  try {
    await apiLiveAction(roomId, 0, `匿名贵宾直接拍下【${label}】(${cost}暗网点)，全弹幕炸锅起哄！`);
  } catch {}
  return { cost, label, room };
}

export async function apiLiveAction(roomId, cost, actionText) {
  const st = loadPhoneState();
  const room = (st.liveRooms || []).find(r => r.id === roomId);
  if (!room) throw new Error('直播间不存在');
  if (cost > 0) {
    const sd = readMvuVars().stat_data;
    if (sd.主角.暗网点数 < cost) throw new Error(`暗网点不足（需 ${cost} 暗网点，当前 ${sd.主角.暗网点数} 暗网点）`);
    await writeMvuVars((d) => { d.主角.暗网点数 -= cost; });
  }
  const cfg = loadConfig();
  const prompt = `主播完整档案：姓名:${room.streamer}｜年龄:${room.age}｜阶级:${room.rank}｜身份:${room.role || ''}｜人种:${room.raceLabel}｜肤色:${room.skin || ''}｜身材:${room.body}｜意志:${room.will}｜性格:${room.personality}｜五官肌发:${room.faceHair}｜穿搭:${room.outfit}｜五维名器:${room.meiki5d}\n上一幕直播画面：${room.scene || '刚开播'}\n当前亲密破防度：${room.progress}%\n玩家动作：${actionText}（打赏 ${cost} 暗网点）`;
  const raw = await callDarknetLLM(cfg.prompts.live, prompt, { jsonMode: true, tier: 'fast' });
  const res = extractJsonBlock(raw);
  if (!res) throw new Error('直播间 API 未返回有效 JSON');
  room.scene = res.画面描写 || room.scene;
  if (Array.isArray(res.弹幕)) room.danmaku = [...(room.danmaku || []).slice(-12), ...sanitizeDanmakuArr(res.弹幕)];
  room.progress = Math.min(100, (room.progress || 0) + (Number(res.亲密进度增量) || 10));
  if (res.可约线下) room.directDateCost = Math.max(15, (Number(res.directDateCost) || 35) - 8);
  if (res.生图英文提示词) room.naiPrompt = applyRaceWeightsToPrompt(res.生图英文提示词, `${room.raceLabel || ''} ${room.skin || ''}`, room.streamer);
  savePhoneState(st);
  return room;
}

export async function recalcLiveRoomNaiPrompt(roomId) {
  const st = loadPhoneState();
  const room = (st.liveRooms || []).find(r => r.id === roomId);
  if (!room) throw new Error('直播间不存在');
  const unified = collectUnifiedCharacters().find(c => c && c.name === room.streamer);
  const baseChar = {
    ...(unified || {}),
    name: room.streamer,
    age: room.age || unified?.age || '',
    rank: room.rank || unified?.rank || '',
    role: room.role || unified?.role || '',
    raceLabel: room.raceLabel || unified?.raceLabel || '',
    skin: room.skin || unified?.skin || '',
    body: room.body || unified?.body || '',
    faceHair: room.faceHair || unified?.faceHair || '',
    outfit: room.outfit || unified?.outfit || ''
  };
  const freshBase = buildCharacterNaiFromWorldbook(baseChar);
  const themeScene = LIVE_THEMES.find(t => t.tag === room.themeTag)?.scene || 'livestream camera angle, neon dim lighting, seductive gaze at camera';
  const fresh = applyRaceWeightsToPrompt(`${freshBase}, ${themeScene}`, `${baseChar.raceLabel} ${baseChar.skin}`, room.streamer);
  room.naiPrompt = fresh;
  savePhoneState(st);
  await syncCharacterNaiEverywhere(room.streamer, fresh, { asOverride: true, skipLiveRooms: true });
  return fresh;
}

export async function apiRegenerateLiveRoomNai5(roomId) {
  const st = loadPhoneState();
  const room = (st.liveRooms || []).find(r => r.id === roomId);
  if (!room) throw new Error('直播间不存在');
  const sys = `你是 NovelAI Diffusion V4.5 / V5 (N5) 顶级视觉提示词编导。
请彻底阅读该主播的完整角色资料与当前直播间主题/画面，从零独立构思一段极具画面感、完全贴合她本人外貌、身材、服装、神态表情、直播环境、灯光与机位的 N5 英文提示词。
铁律：
1. 必须包含：1girl, solo, very aesthetic, masterpiece, no text；若有欧美/斯拉夫/拉美/黑皮/混血人种请附对应 N5 权重块（如 1.35::...::），东亚/本土无需强加欧美权重。
2. 禁止偷懒套用统一句式或只改衣服，必须根据她此刻的动作、情绪、性格反差与直播环境写出独特构图、镜头角度、光影和自然语言动态描写。
3. 严禁下划线 _（必须用空格分词），全部小写英文逗号分隔。
仅返回单个合法 JSON：{"nai5":"..."}`;
  const user = `主播完整资料：
姓名：${room.streamer}｜年龄：${room.age}｜阶级：${room.rank}｜身份：${room.role || ''}
血统人种：${room.raceLabel || '本土和风系'}｜肤色：${room.skin || ''}
身材体型：${room.body || ''}
五官肌发：${room.faceHair || ''}
性格特征：${room.personality || ''}
直播穿搭：${room.outfit || ''}
房间标题/题材：${room.title || ''}（${room.themeTag || ''}）
当前实时画面：${room.scene || ''}`;
  const raw = await callDarknetLLM(sys, user, { jsonMode: true, maxTokens: 900 });
  const parsed = extractJsonBlock(raw);
  const rawNai = String(parsed?.nai5 || parsed?.生图英文提示词 || raw || '').replace(/```[a-z]*|```/gi, '').trim();
  if (!rawNai || rawNai.length < 15) throw new Error('API 未返回有效 N5 提示词');
  const next = applyRaceWeightsToPrompt(rawNai, `${room.raceLabel || ''} ${room.skin || ''}`, room.streamer);
  room.naiPrompt = next;
  savePhoneState(st);
  await syncCharacterNaiEverywhere(room.streamer, next, {
    asOverride: true,
    skipLiveRooms: true,
    extraArchivePatch: { nai5ApiAt: Date.now() }
  });
  return next;
}

export async function generateLiveRoomImage(roomId, customPrompt = '') {
  const st = loadPhoneState();
  const room = (st.liveRooms || []).find(r => r.id === roomId);
  if (!room) throw new Error('直播间不存在');
  const hasCustom = !!(customPrompt && String(customPrompt).trim());
  const arc = st.characterArchive?.[room.streamer] || null;
  if (hasCustom) {
    room.naiPrompt = sanitizeNai45Tags(customPrompt);
  }
  const baseRaw = room.naiPrompt || arc?.userOverrides?.naiPrompt || arc?.naiPrompt || '1girl, solo, very aesthetic, masterpiece, no text, livestream, neon dim lighting';
  const prompt = applyRaceWeightsToPrompt(baseRaw, `${room.raceLabel || ''} ${room.faceHair || ''}`, room.streamer);
  const rec = await generateViaChatu8(prompt, { target: room.streamer, tag: '夜场直播(NAI v4.5)' });
  if (rec && rec.id) {
    room.lastImgId = rec.id;
    if (!room.coverImgId) room.coverImgId = rec.id;
    if (!Array.isArray(room.imgIds)) room.imgIds = [];
    if (!room.imgIds.includes(rec.id)) room.imgIds.push(rec.id);
    if (hasCustom) room.naiPrompt = prompt;
    savePhoneState(st);
    if (hasCustom) {
      await syncCharacterNaiEverywhere(room.streamer, prompt, { asOverride: true, skipLiveRooms: true });
    } else if (!arc?.naiPrompt) {
      await syncCharacterNaiEverywhere(room.streamer, prompt, { asOverride: false, skipLiveRooms: true });
    }
    upsertCharacterArchive({
      name: room.streamer,
      avatarId: rec.id,
      photoIds: [rec.id]
    });
  }
  return rec;
}

/* ==================== 6. 加密微信 (WeChat 1.3-aligned Chat + Selective Add Friend + Avatar/Photo Import) ==================== */
export function renderChatApp(ui) {
  const st = loadPhoneState();
  const cfg = loadConfig();
  const friends = st.friends || [];
  const tab = ui.chatTab || 'chats'; // 'chats' | 'contacts' | 'add'

  // Active WeChat Group conversation screen (from main-chat <darkmsg channel="群聊"> etc.)
  if (ui.activeChatGroupId) {
    const grp = (st.groups || []).find(g => g.id === ui.activeChatGroupId);
    if (grp) {
      const msgs = Array.isArray(grp.msgs) ? grp.msgs : [];
      return `
        <div class="dp-wc-wrap">
          <div class="dp-wc-topbar">
            <div class="dp-row" style="gap:8px;min-width:0">
              <button class="dp-icon-btn" data-act="chat-close-group">${ico('back')}</button>
              <div style="min-width:0">
                <div class="dp-card-title" style="font-size:13.5px">${esc(grp.name || '暗网加密群聊')}</div>
                <div class="dp-sub" style="font-size:10.5px">成员：${esc((grp.members || []).join('、') || '匿名成员')}</div>
              </div>
            </div>
            <button class="dp-btn sm" data-act="chat-harvest-main">${ico('refresh')}收正文消息</button>
          </div>
          <div class="dp-wc-stream" id="dp-wc-stream">
            ${msgs.length === 0 ? '<div class="dp-empty">群内暂无消息</div>' : msgs.map(m => {
              const isMe = m.from === 'me' || m.role === 'user';
              const sender = m.sender || m.from || '匿名';
              const arc = (st.characterArchive && st.characterArchive[sender]) || {};
              return `
                <div class="dp-wc-msg ${isMe ? 'me' : ''}">
                  ${avatarHtml(isMe ? '我' : sender, isMe ? cfg.userAvatarId : (arc.avatarId || ''), 'sm')}
                  <div class="dp-wc-bubble">
                    ${!isMe ? `<div style="font-size:10px;color:#fde68a;font-weight:700;margin-bottom:2px">${esc(sender)}</div>` : ''}
                    ${m.text ? `<div>${esc(m.text)}</div>` : ''}
                    ${m.action ? `<div style="font-size:10px;color:#f9a8d4;margin-top:3px">（${esc(m.action)}）</div>` : ''}
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>
      `;
    }
  }

  // Active 1-on-1 WeChat conversation screen (full flush layout!)
  if (ui.activeChatTarget) {
    const target = ui.activeChatTarget;
    const friend = friends.find(f => f.name === target) || { name: target, avatarId: '' };
    const arc = (st.characterArchive && st.characterArchive[target]) || {};
    const avId = friend.avatarId || arc.avatarId || '';
    const msgs = st.chats[target] || [];
    const lwb = readLittleWhiteBoxMemory();

    return `
      <div class="dp-wc-wrap">
        <div class="dp-wc-topbar">
          <div class="dp-row" style="gap:8px;min-width:0">
            <button class="dp-icon-btn" data-act="chat-close-dm">${ico('back')}</button>
            ${avatarHtml(target, avId, 'sm')}
            <div style="min-width:0">
              <div class="dp-card-title" style="font-size:13.5px">${esc(friend.remark || target)}</div>
              <div class="dp-sub" style="font-size:10.5px">${esc(friend.rank || arc.rank || '加密好友')}${lwb.connected ? ' · 已接小白X记忆' : ''}</div>
            </div>
          </div>
          <div class="dp-row" style="gap:5px">
            <label class="dp-icon-btn" title="本地传对方头像" style="cursor:pointer">${ico('camera')}<input type="file" accept="image/*" style="display:none" data-act="upload-char-avatar" data-name="${esc(target)}"></label>
            <button class="dp-icon-btn" data-act="vault-pick" data-pick-mode="char-avatar" data-name="${esc(target)}" title="从私密相册选对方头像">${ico('vault')}</button>
            <button class="dp-icon-btn" data-act="archive-open-char" data-name="${esc(target)}" title="查看人物档案">${ico('archive')}</button>
          </div>
        </div>

        <div class="dp-wc-stream" id="dp-wc-stream">
          ${msgs.length === 0 ? `<div class="dp-empty">你们已成为加密微信好友<br>可以发文字/语音、发手机本地照片，或直接远程触发她的 CAD 暗频震动</div>` : msgs.map((m, mIdx) => {
            const isMe = m.from === 'me' || m.role === 'user';
            const imgUrl = m.imgId ? getCachedImageUrl(m.imgId) : '';
            const isVoice = m.msgType === 'voice';
            const isImgCard = !imgUrl && (m.msgType === 'image' || !!m.imgPrompt);
            const dur = Math.max(1, Number(m.voiceDuration) || Math.round(String(m.text || '').length / 3.5) || 6);
            const barW = Math.min(200, Math.max(88, 72 + dur * 3));
            const ttsSt = getTtsPlayState();
            const wcUiKey = `wc:${target}:${mIdx}`;
            const wcActive = ttsSt.uiKey === wcUiKey && ttsSt.phase !== 'idle';
            const wcIcon = wcActive ? (ttsSt.phase === 'generating' ? '⏳' : (ttsSt.phase === 'playing' ? '❚❚' : '▶')) : (isMe ? '🎙️' : '🔊');
            return `
              <div class="dp-wc-msg ${isMe ? 'me' : ''}">
                ${avatarHtml(isMe ? '我' : target, isMe ? cfg.userAvatarId : avId, 'sm')}
                <div class="dp-wc-bubble">
                  ${isVoice ? `
                    <div class="dp-wc-voice-bar clickable ${wcActive ? 'playing' : ''}" style="min-width:${barW}px" data-act="chat-play-voice" data-target="${esc(target)}" data-midx="${mIdx}" title="点击通过 Fish Audio 播放此条语音（单条点播）">
                      <span style="font-size:13px">${wcIcon}</span>
                      <span class="dp-wc-voice-wave">${wcActive && ttsSt.phase === 'playing' ? '播 放 中' : 'ılılılı'}</span>
                      <span style="font-weight:700;margin-left:auto">${dur}"</span>
                    </div>
                    ${m.text ? `<div class="dp-wc-voice-txt"><b>转文字：</b>${esc(m.text)}</div>` : ''}
                  ` : (m.text ? `<div>${esc(m.text)}</div>` : '')}
                  ${m.action ? `<div style="font-size:11px;color:#f9a8d4;margin-top:3px">（${esc(m.action)}）</div>` : ''}
                  ${imgUrl ? `<img src="${imgUrl}" alt="聊天照片" style="cursor:pointer" data-act="open-lightbox" data-gallery="chat" data-char="${esc(target)}" data-img-id="${esc(m.imgId)}">` : ''}
                  ${isImgCard ? `
                    <div class="dp-wc-img-card">
                      <div style="font-size:11px;font-weight:700;color:#bae6fd">📷 微信图片${m.imgDesc ? ` · ${esc(m.imgDesc.slice(0, 46))}` : ''}</div>
                      <button class="dp-btn primary sm" style="margin-top:5px;width:100%" data-act="chat-gen-msg-img" data-target="${esc(target)}" data-midx="${mIdx}">${ico('spark')}智绘姬生成并绑定此图</button>
                    </div>` : ''}
                  <div style="font-size:9.5px;opacity:0.55;margin-top:3px;text-align:${isMe ? 'right' : 'left'}">${esc(m.time || '')}${m.via === 'main-chat' ? ' · 来自正文' : ''}</div>
                </div>
              </div>`;
          }).join('')}
        </div>

        <div class="dp-wc-composer">
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn sm" data-act="chat-cad" data-target="${esc(target)}" data-lvl="微弱暗频震动">CAD微震</button>
            <button class="dp-btn gold sm" data-act="chat-cad" data-target="${esc(target)}" data-lvl="中档节律强震">CAD强震</button>
            <button class="dp-btn danger sm" data-act="chat-cad" data-target="${esc(target)}" data-lvl="满功率过载潮吹震动">CAD过载</button>
            <button class="dp-btn gold sm" data-act="chat-cmd-selfie" data-target="${esc(target)}" title="向对方发送查岗命令，要求她立刻发当前状态私密自拍">${ico('camera')}查岗自拍</button>
            <button class="dp-btn sm" data-act="chat-sync-main" data-target="${esc(target)}" style="margin-left:auto">同步正文</button>
          </div>
          <div class="dp-wc-input-row">
            <label class="dp-icon-btn" title="发送本地照片" style="cursor:pointer">${ico('image')}<input type="file" accept="image/*" style="display:none" data-act="chat-send-photo" data-target="${esc(target)}"></label>
            <button class="dp-icon-btn" data-act="vault-pick" data-pick-mode="chat-photo" data-name="${esc(target)}" title="从私密相册选图发送">${ico('vault')}</button>
            <input class="dp-input" id="dp-chat-input" placeholder="发微信消息（或输入语音内容点右侧发语音）给 ${esc(target)}..." style="flex:1">
            <button class="dp-btn sm" data-act="chat-send-voice" data-target="${esc(target)}" title="把输入框文字作为语音消息发给对方">🎙️语音</button>
            <button class="dp-btn emerald sm" data-act="chat-send-dm" data-target="${esc(target)}">${ico('send')}发送</button>
          </div>
        </div>
      </div>
    `;
  }

  const friendSet = new Set(friends.map(f => f.name));
  const candidates = collectUnifiedCharacters();
  const candidateMap = new Map(candidates.map(c => [c.name, c]));
  const addFilter = ui.addFriendSource || 'all';
  const addQuery = String(ui.addFriendSearch || '').trim();
  const filteredCandidates = filterCharactersByBucket(candidates, addFilter, addQuery);
  const addLimit = addQuery ? filteredCandidates.length : (Number(ui.addFriendLimit) || 60);
  const shownCandidates = filteredCandidates.slice(0, addLimit);

  return `
    <div style="padding:12px 13px 16px;overflow-y:auto;flex:1;min-height:0">
      <div class="dp-tabs dp-tabs-wrap">
        <button class="dp-tab ${tab === 'chats' ? 'active' : ''}" data-act="chat-tab" data-val="chats">聊天 (${friends.length})</button>
        <button class="dp-tab ${tab === 'moments' ? 'active' : ''}" data-act="chat-tab" data-val="moments">朋友圈 (${(st.moments || []).length})</button>
        <button class="dp-tab ${tab === 'contacts' ? 'active' : ''}" data-act="chat-tab" data-val="contacts">通讯录</button>
        <button class="dp-tab ${tab === 'add' ? 'active' : ''}" data-act="chat-tab" data-val="add">+ 好友</button>
      </div>

      ${tab === 'chats' ? `
        <div class="dp-row" style="justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px">
          <span class="dp-sub" style="font-size:11px">自动收取正文中的微信消息与 &lt;darkmsg&gt;</span>
          <button class="dp-btn sm" data-act="chat-harvest-main">${ico('refresh')}收取正文微信</button>
        </div>
        ${friends.length === 0 && !(st.groups || []).length ? `
          <div class="dp-empty">
            你还没有添加任何微信好友<br>
            <button class="dp-btn primary sm" style="margin-top:10px" data-act="chat-tab" data-val="add">${ico('userPlus')}从 MVU / 小白X / 档案库选择添加好友</button>
          </div>` : `
          <div style="border-radius:14px;overflow:hidden;border:1px solid var(--dp-line)">
            ${(st.groups || []).map(g => {
              const hist = g.msgs || [];
              const last = hist[hist.length - 1];
              const preview = last ? `${last.sender || ''}：${last.text || ''}` : '加密群聊';
              return `
                <div class="dp-wc-list-row" data-act="chat-open-group" data-id="${esc(g.id)}">
                  ${avatarHtml(g.name || '群', '')}
                  <div class="dp-wc-meta">
                    <div class="dp-wc-name">
                      <span>【群】${esc(g.name || '暗网群聊')}</span>
                      <span class="dp-badge violet" style="font-size:9.5px">${hist.length}条</span>
                    </div>
                    <div class="dp-wc-preview">${esc(preview)}</div>
                  </div>
                </div>`;
            }).join('')}
            ${friends.filter(f => f && f.name && !isProtagonistName(f.name)).map(f => {
              const arc = (st.characterArchive && st.characterArchive[f.name]) || {};
              const hist = st.chats[f.name] || [];
              const last = hist[hist.length - 1];
              const preview = last
                ? (last.msgType === 'voice'
                  ? `[语音 ${last.voiceDuration || 6}"] ${last.text || ''}`
                  : ((last.imgId || last.msgType === 'image' || last.imgPrompt) && !last.text ? `[图片] ${last.imgDesc || ''}` : last.text))
                : '已添加为好友，点击开始密聊';
              return `
                <div class="dp-wc-list-row" data-act="chat-open-dm" data-name="${esc(f.name)}">
                  ${avatarHtml(f.name, f.avatarId || arc.avatarId)}
                  <div class="dp-wc-meta">
                    <div class="dp-wc-name">
                      <span>${esc(f.remark || f.name)}</span>
                      <span class="dp-sub" style="font-size:10px">${esc((last && last.time) || '')}</span>
                    </div>
                    <div class="dp-wc-preview">${esc(preview)}</div>
                  </div>
                </div>`;
            }).join('')}
          </div>`}
      ` : ''}

      ${tab === 'moments' ? `
        <div class="dp-card accent" style="padding:10px">
          <div class="dp-row" style="justify-content:space-between;gap:6px">
            <div style="min-width:0;flex:1">
              <div class="dp-card-title" style="font-size:13px">${ico('spark')} 加密私密朋友圈</div>
              <div class="dp-sub">已攻略/建档角色的暗戳戳撩人动态、自拍与评论区争风吃醋（点赞/留言同步正文钩子）。</div>
            </div>
            <button class="dp-btn primary sm" data-act="moments-refresh">${ico('refresh')}刷新动态</button>
          </div>
        </div>
        ${!(st.moments || []).length ? `<div class="dp-empty">朋友圈暂时空空如也，点击上方「刷新动态」生成角色最新私密动态与评论区互动！</div>` : (st.moments || []).map(mo => {
          const authorCh = candidateMap.get(mo.author) || {};
          const avId = authorCh.avatarId || (st.characterArchive?.[mo.author]?.avatarId) || '';
          const imgUrl = mo.imgId ? getCachedImageUrl(mo.imgId) : '';
          return `
            <div class="dp-card" style="padding:10px">
              <div class="dp-row" style="gap:8px;align-items:flex-start;flex-wrap:nowrap">
                ${avatarHtml(mo.author, avId)}
                <div style="min-width:0;flex:1">
                  <div class="dp-row" style="justify-content:space-between;gap:5px">
                    <b style="color:#fbcfe8;font-size:13px;cursor:pointer" data-act="chat-open-dm" data-name="${esc(mo.author)}">${esc(mo.author)}</b>
                    <span class="dp-sub" style="font-size:10px">${esc(mo.time || '刚刚')}${mo.mood ? ` · ${esc(mo.mood)}` : ''}</span>
                  </div>
                  <div style="margin-top:5px;font-size:12.5px;line-height:1.6;color:#f1f5f9;white-space:pre-wrap">${esc(mo.text || '')}</div>
                  ${imgUrl ? `<img src="${imgUrl}" class="dp-moment-img" data-act="open-lightbox" data-gallery="vault" data-img-id="${esc(mo.imgId)}" data-char="${esc(mo.author)}">` : ''}
                  ${mo.location ? `<div class="dp-sub" style="margin-top:4px;color:#93c5fd">${ico('pin')} ${esc(mo.location)}</div>` : ''}
                  <div class="dp-row" style="gap:5px;margin-top:7px">
                    <button class="dp-btn ${mo.likedByMe ? 'primary' : ''} sm" data-act="moments-like" data-id="${esc(mo.id)}">${ico('heart')}${mo.likedByMe ? '已赞' : '点赞'} (${(mo.likes || []).length})</button>
                    ${!imgUrl && mo.imgPrompt ? `<button class="dp-btn gold sm" data-act="moments-gen-img" data-id="${esc(mo.id)}">${ico('image')}配自拍图</button>` : ''}
                    <button class="dp-btn sm" data-act="chat-open-dm" data-name="${esc(mo.author)}">${ico('chat')}私聊她</button>
                    <button class="dp-btn sm" data-act="moments-del" data-id="${esc(mo.id)}">${ico('trash')}</button>
                  </div>
                  ${(mo.likes || []).length ? `<div class="dp-sub" style="margin-top:5px;color:#f9a8d4">${ico('heart')} ${esc((mo.likes || []).join('、'))} 觉得很赞</div>` : ''}
                  <div class="dp-moment-comments">
                    ${(mo.comments || []).map(cm => `<div class="dp-moment-cm"><b style="color:${cm.author === '我' ? '#6ee7b7' : '#c4b5fd'}">${esc(cm.author)}：</b>${esc(cm.text)}</div>`).join('')}
                  </div>
                  <div class="dp-row" style="gap:5px;margin-top:6px">
                    <input class="dp-input dp-moment-cm-inp" data-id="${esc(mo.id)}" style="flex:1 1 120px;padding:5px 8px;font-size:11.5px" placeholder="评论一句（同步正文钩子）...">
                    <button class="dp-btn emerald sm" data-act="moments-comment" data-id="${esc(mo.id)}">发送</button>
                  </div>
                </div>
              </div>
            </div>`;
        }).join('')}
      ` : ''}

      ${tab === 'contacts' ? `
        <div class="dp-card">
          <div class="dp-row" style="justify-content:space-between">
            <div class="dp-row" style="gap:10px">
              ${avatarHtml('我', cfg.userAvatarId)}
              <div>
                <div class="dp-card-title">我的加密名片</div>
                <div class="dp-sub">可自定义主角聊天头像（本地导入或相册选取）</div>
              </div>
            </div>
            <div class="dp-row" style="gap:5px">
              <label class="dp-btn sm" style="cursor:pointer">${ico('camera')}本地换头像<input type="file" accept="image/*" style="display:none" data-act="upload-my-avatar"></label>
              <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="my-avatar">${ico('vault')}相册选</button>
            </div>
          </div>
        </div>
        ${friends.length === 0 ? `<div class="dp-empty">通讯录为空，切到「+ 添加好友」挑选你想加的角色</div>` : friends.map(f => {
          const arc = (st.characterArchive && st.characterArchive[f.name]) || {};
          const ch = candidateMap.get(f.name);
          const realSources = (ch && ch.sources && ch.sources.length)
            ? ch.sources.join(' · ')
            : (f.source && f.source !== '手动添加' ? f.source : '自建联系人（点击可建档）');
          const realRank = (ch && ch.rank) || f.rank || arc.rank || '';
          const avId = f.avatarId || (ch && ch.avatarId) || arc.avatarId || '';
          return `
            <div class="dp-card">
              <div class="dp-row" style="justify-content:space-between;gap:8px;flex-wrap:nowrap">
                <div class="dp-row" style="gap:10px;min-width:0;flex:1;flex-wrap:nowrap;cursor:pointer" data-act="archive-open-char" data-from="chat" data-name="${esc(f.name)}">
                  ${avatarHtml(f.name, avId)}
                  <div style="min-width:0;flex:1">
                    <div class="dp-card-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(f.name)}</div>
                    <div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(realSources)}${realRank ? ` · ${esc(realRank)}` : ''}</div>
                  </div>
                </div>
                <div class="dp-row" style="gap:5px;flex:0 0 auto;flex-wrap:nowrap">
                  <button class="dp-btn emerald sm" data-act="chat-open-dm" data-name="${esc(f.name)}">聊天</button>
                  <label class="dp-btn sm" style="cursor:pointer" title="本地传头像">${ico('camera')}<input type="file" accept="image/*" style="display:none" data-act="upload-char-avatar" data-name="${esc(f.name)}"></label>
                  <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="char-avatar" data-name="${esc(f.name)}" title="从相册选头像">${ico('vault')}</button>
                  <button class="dp-btn danger sm" data-act="chat-remove-friend" data-name="${esc(f.name)}" title="删除好友">${ico('trash')}</button>
                </div>
              </div>
            </div>`;
        }).join('')}
      ` : ''}

      ${tab === 'add' ? `
        <div class="dp-card accent">
          <div class="dp-card-title" style="margin-bottom:5px">分类筛选添加微信好友（全库共 ${candidates.length} 人）</div>
          <div class="dp-sub" style="margin-bottom:8px">点击任意角色姓名或头像即可先看完整人设与身份详情；可按类别筛选加好友，也可手动输入姓名添加。</div>
          <div class="dp-wc-input-row" style="margin-bottom:7px">
            <input class="dp-input" id="dp-manual-friend-name" placeholder="手动输入角色姓名添加好友...">
            <button class="dp-btn primary sm" data-act="chat-manual-add">${ico('userPlus')}添加</button>
          </div>
          <input class="dp-input" id="dp-add-friend-q" value="${esc(ui.addFriendSearch || '')}" placeholder="搜索候选人姓名/身份/血统..." style="margin-bottom:8px">
          <div class="dp-chip-group">
            ${[['all', '全部'], ['mvu', 'MVU在线'], ['crossover', '同人原著'], ['hs', '高中部'], ['uni', '大学部'], ['adult', '成年/师'], ['api', 'API生成'], ['live', '夜场主播'], ['lwb', '小白X记忆']].map(([id, lb]) => `
              <button class="dp-chip ${addFilter === id ? 'active' : ''}" data-act="chat-add-filter" data-val="${id}">${lb}</button>`).join('')}
          </div>
        </div>

        ${shownCandidates.length === 0 ? `<div class="dp-empty">当前筛选下暂无可选角色</div>` : shownCandidates.map(c => {
          const added = friendSet.has(c.name);
          return `
            <div class="dp-card">
              <div class="dp-row" style="justify-content:space-between;gap:8px;flex-wrap:nowrap">
                <div class="dp-row" style="gap:10px;min-width:0;flex:1;flex-wrap:nowrap;cursor:pointer" data-act="archive-open-char" data-from="chat" data-name="${esc(c.name)}">
                  ${avatarHtml(c.name, c.avatarId)}
                  <div style="min-width:0;flex:1">
                    <div class="dp-card-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)} ${c.isCrossover ? '<span class="dp-badge gold">同人</span>' : ''}</div>
                    <div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.sources.slice(0, 2).join(' · '))}${c.rank ? ` · ${esc(c.rank)}` : ''}</div>
                    ${c.role ? `<div class="dp-sub" style="font-size:10px;color:var(--dp-gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.role)}</div>` : ''}
                  </div>
                </div>
                <div class="dp-row" style="gap:5px;flex:0 0 auto;flex-wrap:nowrap">
                  <button class="dp-btn sm" data-act="archive-open-char" data-from="chat" data-name="${esc(c.name)}">详情</button>
                  ${added
                    ? `<button class="dp-btn emerald sm" data-act="chat-open-dm" data-name="${esc(c.name)}">聊天</button>`
                    : `<button class="dp-btn primary sm" data-act="chat-quick-add" data-name="${esc(c.name)}">${ico('userPlus')}加好友</button>`}
                </div>
              </div>
            </div>`;
        }).join('')}
        ${filteredCandidates.length > shownCandidates.length ? `<button class="dp-btn sm full" style="margin-top:4px" data-act="chat-add-more">展开更多候选角色 (${shownCandidates.length}/${filteredCandidates.length})</button>` : ''}
      ` : ''}
    </div>
  `;
}

export async function apiSendChatMessage(target, text, opts = {}) {
  const st = loadPhoneState();
  addWeChatFriend(target);
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (!st.chats[target]) st.chats[target] = [];
  const asVoice = !!opts.asVoice;
  const vDur = asVoice ? Math.max(2, Math.min(58, Math.round(String(text || '').length / 3.5) || 5)) : 0;
  st.chats[target].push({
    from: 'me',
    msgType: asVoice ? 'voice' : (opts.imgId ? 'image' : 'text'),
    voiceDuration: vDur,
    text: text || (opts.imgId ? '[发送了一张照片]' : ''),
    imgId: opts.imgId || '',
    time: nowStr
  });
  savePhoneState(st);

  const sd = readMvuVars().stat_data;
  const arc = (st.characterArchive && st.characterArchive[target]) || {};
  const info = (sd.暗网情报库 && sd.暗网情报库[target]) || (sd.魔导士 && sd.魔导士[target]) || {};
  const lwbCtx = buildCharacterMemoryContext(target);
  const historyTxt = st.chats[target].slice(-10).map(m => `${m.from === 'me' ? '我' : target}: ${m.msgType === 'voice' ? `[语音${m.voiceDuration || 5}"] ` : ''}${m.text}`).join('\n');
  const cfg = loadConfig();

  const playerLatest = asVoice
    ? `[玩家发来一段 ${vDur} 秒语音消息] ${text}`
    : (text || '发来一张私密照片');
  const userPrompt = `聊天对象：${target}\n角色资料：${JSON.stringify({ ...arc, ...info }).slice(0, 1400)}\n${lwbCtx ? `小白X关联记忆：\n${lwbCtx}\n` : ''}\n最近对话：\n${historyTxt}\n\n玩家最新发送：${playerLatest}`;
  const raw = await callDarknetLLM(cfg.prompts.chat, userPrompt, { jsonMode: true, tier: 'fast' });
  const parsed = extractJsonBlock(raw);
  const replies = Array.isArray(parsed?.回复列表) ? parsed.回复列表 : [{ 发言人: target, 内容: String(raw || '').slice(0, 160) }];

  const st2 = loadPhoneState();
  const genderMode = detectCharGenderMode({ ...arc, ...info });
  for (const r of replies) {
    let imgId = '';
    const rawImgPrompt = String(r.发图英文提示词 || '').trim();
    const finalImgPrompt = rawImgPrompt
      ? applyRaceWeightsToPrompt(sanitizeNai45Tags(rawImgPrompt), `${arc.raceLabel || info.血统人种 || ''} ${arc.skin || ''}`, target, genderMode)
      : '';
    if (finalImgPrompt && cfg.chatu8Enabled) {
      try {
        const gen = await generateViaChatu8(finalImgPrompt, { target, tag: '微信私聊照片' });
        if (gen && gen.id) {
          imgId = gen.id;
          saveCharacterMedia(target, gen.id, false);
        }
      } catch {}
    }
    const rText = String(r.内容 || '');
    const isVoiceReply = r.类型 === '语音' || r.msgType === 'voice' || /^[\[【（(]?\s*语音/.test(rText);
    const voiceDur = isVoiceReply ? (Number(r.语音时长) || Math.max(3, Math.min(58, Math.round(rText.length / 3.5)))) : 0;
    st2.chats[target].push({
      from: target,
      msgType: isVoiceReply ? 'voice' : (finalImgPrompt ? 'image' : 'text'),
      voiceDuration: voiceDur,
      imgDesc: r.图片说明 || (finalImgPrompt ? '私密自拍/微信照片' : ''),
      imgPrompt: finalImgPrompt,
      text: rText.replace(/^[\[【（(]\s*语音(?:消息)?(?:\s*\d+\s*(?:秒|"|s))?\s*[:：]?\s*[\]】）)]?\s*/i, ''),
      action: r.附带动作 || '',
      imgId,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  }
  if (parsed?.正文同步摘要) st2.lastChatSyncNote = `[加密微信·${target}] ${parsed.正文同步摘要}`;
  savePhoneState(st2);
  return replies;
}

export async function generateWeChatMessageImage(target, msgIdx) {
  const st = loadPhoneState();
  const list = st.chats && st.chats[target];
  const msg = Array.isArray(list) ? list[msgIdx] : null;
  if (!msg) throw new Error('未找到对应的微信消息');
  const ch = collectUnifiedCharacters().find(c => c.name === target) || st.characterArchive?.[target] || { name: target };
  const genderMode = detectCharGenderMode(ch);
  const basePrompt = msg.imgPrompt
    || `${ch.naiPrompt || buildCharacterNaiFromWorldbook(ch)}, smartphone selfie, candid photo, ${msg.imgDesc || 'intimate pose'}`;
  const finalPrompt = applyRaceWeightsToPrompt(sanitizeNai45Tags(basePrompt), `${ch.raceLabel || ''} ${ch.skin || ''}`, target, genderMode);
  const rec = await generateViaChatu8(finalPrompt, { target, tag: '微信私聊照片' });
  if (rec && rec.id) {
    const st2 = loadPhoneState();
    if (st2.chats?.[target]?.[msgIdx]) {
      st2.chats[target][msgIdx].imgId = rec.id;
      st2.chats[target][msgIdx].imgPrompt = finalPrompt;
      savePhoneState(st2);
    }
    saveCharacterMedia(target, rec.id, false);
  }
  return rec;
}

export async function apiRefreshMoments() {
  const cfg = loadConfig();
  const sd = readMvuVars().stat_data;
  const all = collectUnifiedCharacters();
  const mvuList = all.filter(c => c && c.isMvuLive).slice(0, 8);
  const pool = mvuList.length ? mvuList : all.slice(0, 8);
  const summary = pool.map(c => ({
    姓名: c.name, 身份: c.role, 性格: c.personality, 衣着: c.outfit, 发色五官: c.faceHair, 状态: c.favor
  }));
  const userPrompt = `当前 MVU/在册重点角色：${JSON.stringify(summary)}\n当前学园时间地点：${sd?.学园?.日期 || ''} ${sd?.学园?.时段 || ''} ${sd?.学园?.当前地点 || ''}\n请生成 3 条极具活人感与身份反差的加密朋友圈动态（含评论区其他角色吃醋互动）。`;
  const raw = await callDarknetLLM(cfg.prompts?.moments || DEFAULT_PROMPTS.moments, userPrompt, { jsonMode: true, maxTokens: 2600, tier: 'fast' });
  const parsed = extractJsonBlock(raw);
  const list = Array.isArray(parsed?.动态列表) ? parsed.动态列表 : [];
  if (!list.length) throw new Error('未能解析朋友圈动态 JSON');
  const st = loadPhoneState();
  const added = list.map((item, idx) => ({
    id: 'mo_' + Date.now() + '_' + idx,
    author: String(item.发布者 || pool[idx % Math.max(1, pool.length)]?.name || '神秘学姐').trim(),
    time: String(item.时间 || '刚刚'),
    location: String(item.定位 || ''),
    text: String(item.正文 || '').trim(),
    mood: String(item.心情标签 || ''),
    imgPrompt: String(item.自拍提示词 || '').trim(),
    imgId: '',
    likes: Array.isArray(item.点赞名单) ? item.点赞名单.filter(Boolean) : [],
    likedByMe: false,
    comments: Array.isArray(item.评论列表) ? item.评论列表.filter(c => c && c.内容).map(c => ({ author: String(c.评论者 || '匿名'), text: String(c.内容) })) : [],
    ts: Date.now()
  })).filter(x => x.text);
  st.moments = [...added, ...(st.moments || [])].slice(0, 30);
  savePhoneState(st);
  return added;
}

export function toggleMomentLike(momentId) {
  const st = loadPhoneState();
  const mo = (st.moments || []).find(x => x && x.id === momentId);
  if (!mo) return null;
  mo.likedByMe = !mo.likedByMe;
  if (!Array.isArray(mo.likes)) mo.likes = [];
  if (mo.likedByMe) {
    if (!mo.likes.includes('我')) mo.likes.unshift('我');
    pushPendingMainEvent(`朋友圈点赞·${mo.author}`, `你在加密朋友圈点赞了${mo.author}的私密动态「${mo.text.slice(0, 36)}」`);
  } else {
    mo.likes = mo.likes.filter(x => x !== '我');
  }
  savePhoneState(st);
  return mo;
}

export function addMomentComment(momentId, text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const st = loadPhoneState();
  const mo = (st.moments || []).find(x => x && x.id === momentId);
  if (!mo) return null;
  if (!Array.isArray(mo.comments)) mo.comments = [];
  mo.comments.push({ author: '我', text: t });
  savePhoneState(st);
  pushPendingMainEvent(`朋友圈留言·${mo.author}`, `你在${mo.author}的朋友圈动态下留言：「${t}」`);
  return mo;
}

export function deleteMoment(momentId) {
  const st = loadPhoneState();
  st.moments = (st.moments || []).filter(x => x && x.id !== momentId);
  savePhoneState(st);
  return true;
}

/* ==================== 7. 暗网匿名论坛 (Forum) ==================== */
function normalizeForumFloor(f, idx) {
  if (typeof f === 'string') {
    const m = f.match(/^(\d+)\s*[L楼]\s*[:：]?\s*(.*)$/);
    return {
      楼层号: m ? Number(m[1]) : (idx + 2),
      发言人: '匿名用户#' + String(1000 + ((idx * 317) % 8999)),
      身份标签: idx === 0 ? '热评神贴' : '吃瓜老哥',
      回复楼层: 1,
      时间: '不久前',
      赞: 5 + idx * 3,
      内容: m ? m[2] : f
    };
  }
  const obj = (f && typeof f === 'object') ? f : {};
  return {
    楼层号: Number(obj.楼层号) || (idx + 2),
    发言人: obj.发言人 || ('匿名代号#' + String(1000 + idx)),
    身份标签: obj.身份标签 || '匿名水友',
    回复楼层: obj.回复楼层 ? Number(obj.回复楼层) : 0,
    时间: obj.时间 || '刚刚',
    赞: Number(obj.赞) || 0,
    内容: String(obj.内容 || obj.text || '').trim()
  };
}

export function normalizeForumPosts(posts) {
  if (!Array.isArray(posts)) return [];
  let dirty = false;
  const out = posts.map((p, idx) => {
    const item = (p && typeof p === 'object') ? { ...p } : {};
    if (!item.id) { item.id = 'fp_' + (item.ts || idx) + '_' + Math.abs(Array.from(String(item.标题 || idx)).reduce((a, c) => a * 31 + c.charCodeAt(0), 7)); dirty = true; }
    if (!item.发帖时间) { item.发帖时间 = '刚刚'; dirty = true; }
    if (typeof item.点赞数 !== 'number') { item.点赞数 = Number(item.点赞数) || (12 + idx * 7); dirty = true; }
    if (!Array.isArray(item.楼层)) {
      const legacy = Array.isArray(item.热评) ? item.热评 : [];
      item.楼层 = legacy.map((c, ci) => normalizeForumFloor(c, ci));
      dirty = true;
    } else {
      item.楼层 = item.楼层.map((c, ci) => normalizeForumFloor(c, ci));
    }
    return item;
  });
  return { list: out, dirty };
}

export function renderForumApp(ui = {}) {
  const st = loadPhoneState();
  const { list: posts, dirty } = normalizeForumPosts(st.forumPosts || []);
  if (dirty) { st.forumPosts = posts; savePhoneState(st); }

  const activeId = ui.activeForumPostId || '';
  if (activeId) {
    const idx = posts.findIndex(p => p.id === activeId);
    const p = idx >= 0 ? posts[idx] : null;
    if (p) {
      const floors = Array.isArray(p.楼层) ? p.楼层 : [];
      return `
        <div class="dp-card accent">
          <div class="dp-row" style="justify-content:space-between;margin-bottom:8px">
            <button class="dp-btn sm" data-act="forum-back">‹ 返回樱华里板</button>
            <div class="dp-row" style="gap:5px">
              <span class="dp-badge rose">${esc(p.板块 || '暗网秘闻')}</span>
              <span class="dp-badge">${floors.length + 1} 层</span>
            </div>
          </div>
          <div class="dp-card-title" style="font-size:15px;line-height:1.4;margin-bottom:6px">${esc(p.标题 || '无题')}</div>
          <div class="dp-row" style="gap:6px;margin-bottom:8px">
            <span class="dp-badge cyan">1L 楼主 · ${esc(p.发帖人 || '匿名')}</span>
            <span class="dp-sub">${esc(p.发帖时间 || '刚刚')}</span>
            ${p.关联人物 ? `<span class="dp-badge gold" style="cursor:pointer" data-act="archive-open-char" data-from="forum" data-name="${esc(p.关联人物)}">${esc(p.关联人物)} 档案 ›</span>` : ''}
          </div>
          <div class="dp-body-txt" style="font-size:13px;line-height:1.72;padding:10px;border-radius:10px;background:rgba(15,23,42,0.52);border:1px solid rgba(255,255,255,0.08)">${esc(p.正文 || '')}</div>
          <div class="dp-row" style="margin-top:9px;justify-content:space-between">
            <div class="dp-row" style="gap:6px">
              <button class="dp-btn sm ${p._liked ? 'rose' : ''}" data-act="forum-like-post" data-id="${esc(p.id)}">${ico('thumbUp')}赞 ${p.点赞数 || 0}</button>
              ${p.可转悬赏 ? `<button class="dp-btn gold sm" data-act="forum-to-bounty" data-idx="${idx}">转为悬赏委托</button>` : ''}
              ${p.关联人物 ? `<button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(p.关联人物)}">${ico('userPlus')}加好友</button>` : ''}
            </div>
            <button class="dp-btn violet sm" data-act="forum-ai-bump" data-id="${esc(p.id)}">${ico('spark')}AI 召唤网友跟帖</button>
          </div>
        </div>

        <div class="dp-card">
          <div class="dp-card-head" style="margin-bottom:8px">
            <div class="dp-card-title">全部评论楼层（${floors.length} 条回复）</div>
            <span class="dp-sub">可点击任意楼层「引用」或直接发帖</span>
          </div>
          ${floors.length === 0 ? `<div class="dp-empty">暂无水友回复，抢占 2 楼沙发或召唤 AI 跟帖！</div>` : floors.map((fl, fi) => `
            <div class="dp-kv" style="margin-top:7px;padding:9px 10px;border-left:2px solid ${fl.身份标签 === '我(匿名)' ? '#34d399' : (String(fl.身份标签 || '').includes('本人') ? '#f472b6' : 'rgba(148,163,184,0.35)')}">
              <div class="dp-row" style="justify-content:space-between;margin-bottom:4px">
                <div class="dp-row" style="gap:5px">
                  <span class="dp-badge ${fl.身份标签 === '我(匿名)' ? 'emerald' : (String(fl.身份标签 || '').includes('本人') ? 'rose' : '')}">${fl.楼层号 || (fi + 2)}L</span>
                  <b style="font-size:12px;color:var(--dp-text-0)">${esc(fl.发言人 || '匿名水友')}</b>
                  ${fl.身份标签 ? `<span class="dp-badge gold">${esc(fl.身份标签)}</span>` : ''}
                </div>
                <span class="dp-sub" style="font-size:10px">${esc(fl.时间 || '刚刚')}</span>
              </div>
              ${fl.回复楼层 ? `<div class="dp-sub" style="font-size:10.5px;color:#93c5fd;margin-bottom:4px">↳ 回复 ${fl.回复楼层}L</div>` : ''}
              <div class="dp-body-txt" style="font-size:12.5px;line-height:1.6">${esc(fl.内容 || '')}</div>
              <div class="dp-row" style="margin-top:6px;gap:6px">
                <button class="dp-btn sm" style="padding:2px 8px;font-size:10.5px" data-act="forum-like-floor" data-id="${esc(p.id)}" data-fidx="${fi}">${ico('thumbUp')}${fl.赞 || 0}</button>
                <button class="dp-btn sm" style="padding:2px 8px;font-size:10.5px" data-act="forum-quote-floor" data-floor="${fl.楼层号 || (fi + 2)}">引用回复</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="dp-card accent">
          <div class="dp-card-title" style="margin-bottom:6px">发表匿名评论（生成新楼层）</div>
          <div class="dp-row" style="gap:6px;margin-bottom:6px">
            <span class="dp-sub">引用楼层：</span>
            <input class="dp-input" id="dp-forum-reply-to" type="number" min="1" style="width:76px;padding:4px 8px" value="1">
            <input class="dp-input" id="dp-forum-reply-nick" style="flex:1;padding:4px 8px" placeholder="可选马甲名（默认：匿名三科生）">
          </div>
          <textarea class="dp-textarea" id="dp-forum-reply-input" style="min-height:68px" placeholder="输入匿名吐槽、私密爆料、求图开盒或挑衅评论..."></textarea>
          <div class="dp-grid-2" style="margin-top:7px">
            <button class="dp-btn emerald sm" data-act="forum-reply-send" data-id="${esc(p.id)}">${ico('send')}发表评论 (${floors.length + 2}L)</button>
            <button class="dp-btn primary sm" data-act="forum-ai-bump" data-id="${esc(p.id)}">${ico('spark')}发表后召唤水友跟帖</button>
          </div>
        </div>
      `;
    }
  }

  const board = ui.forumBoard || '全部';
  const boards = ['全部', '偷拍泄密', '悬赏竞标', '暗网八卦', '名门秘闻', '玩家发帖'];
  const shown = board === '全部' ? posts : posts.filter(p => (p.板块 || '') === board);

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">樱华里板 · 暗网匿名社区</div>
          <div class="dp-sub">点击任意帖子进入真实盖楼讨论区，支持发新帖、楼层评论与 AI 网友实时跟帖</div>
        </div>
        <button class="dp-btn sm" data-act="forum-toggle-compose">${ui.forumComposeOpen ? '收起发帖' : '+ 发新帖'}</button>
      </div>
      <div class="dp-chips" style="margin:8px 0">
        ${boards.map(b => `<button class="dp-chip ${board === b ? 'on' : ''}" data-act="forum-board" data-val="${esc(b)}">${esc(b)}</button>`).join('')}
      </div>
      <button class="dp-btn primary full" data-act="forum-refresh">${ico('refresh')}API 刷新 4 条带楼层暗网热帖</button>
    </div>

    ${ui.forumComposeOpen ? `
      <div class="dp-card gold">
        <div class="dp-card-title" style="margin-bottom:6px">发布暗网匿名新帖</div>
        <div class="dp-grid-2">
          <div class="dp-field"><span class="dp-label">帖子标题</span><input class="dp-input" id="dp-forum-new-title" placeholder="如：【实拍】刚才在旧馆更衣室门口捡到的..."></div>
          <div class="dp-field"><span class="dp-label">板块</span>
            <select class="dp-select" id="dp-forum-new-board">
              <option value="暗网八卦">暗网八卦</option>
              <option value="偷拍泄密">偷拍泄密</option>
              <option value="名门秘闻">名门秘闻</option>
              <option value="悬赏竞标">悬赏竞标</option>
              <option value="玩家发帖">玩家发帖</option>
            </select>
          </div>
        </div>
        <div class="dp-field"><span class="dp-label">关联人物（可选）</span><input class="dp-input" id="dp-forum-new-char" placeholder="如：调月莉音 / 朱鸢"></div>
        <div class="dp-field"><span class="dp-label">主贴内容（1楼）</span><textarea class="dp-textarea" id="dp-forum-new-body" style="min-height:80px" placeholder="写下你想在里板投放的暗网瓜、匿名悬赏或炫耀贴..."></textarea></div>
        <button class="dp-btn emerald full" data-act="forum-create-post">正式匿名发布到樱华里板</button>
      </div>
    ` : ''}

    ${shown.length === 0 ? `<div class="dp-empty">当前板块暂无帖子，点击上方按钮刷出热帖或自己发一帖</div>` : shown.map((p) => {
      const idx = posts.indexOf(p);
      const floors = Array.isArray(p.楼层) ? p.楼层 : [];
      const preview = String(p.正文 || '').length > 110 ? String(p.正文 || '').slice(0, 110) + '...' : (p.正文 || '');
      return `
      <div class="dp-card" style="cursor:pointer" data-act="forum-open-post" data-id="${esc(p.id)}">
        <div class="dp-row" style="justify-content:space-between;margin-bottom:5px">
          <div class="dp-row" style="gap:5px">
            <span class="dp-badge rose">${esc(p.板块 || '暗网秘闻')}</span>
            <span class="dp-badge">${esc(p.发帖人 || '匿名')}</span>
            ${p.关联人物 ? `<span class="dp-badge gold">${esc(p.关联人物)}</span>` : ''}
          </div>
          <span class="dp-badge cyan">${floors.length + 1}楼 · ${ico('thumbUp')}${p.点赞数 || 0}</span>
        </div>
        <div class="dp-card-title" style="margin-bottom:5px">${esc(p.标题 || '无题')}</div>
        <div class="dp-body-txt" style="opacity:0.9">${esc(preview)}</div>
        ${floors.length ? `
          <div class="dp-kv" style="margin-top:7px">
            <div><span class="dp-badge">${floors[floors.length - 1].楼层号 || (floors.length + 1)}L</span> <b>${esc(floors[floors.length - 1].发言人)}：</b>${esc(String(floors[floors.length - 1].内容 || '').slice(0, 68))}</div>
          </div>` : ''}
        <div class="dp-row" style="margin-top:8px;justify-content:space-between">
          <span class="dp-sub" style="color:#93c5fd">点击查看全部 ${floors.length + 1} 层楼 & 评论 ›</span>
          <div class="dp-row" style="gap:5px">
            ${p.可转悬赏 ? `<button class="dp-btn gold sm" data-act="forum-to-bounty" data-idx="${idx}">转悬赏</button>` : ''}
            ${p.关联人物 ? `<button class="dp-btn sm" data-act="chat-quick-add" data-name="${esc(p.关联人物)}">${ico('userPlus')}加好友</button>` : ''}
          </div>
        </div>
      </div>`;
    }).join('')}
  `;
}

export function addForumPost({ title, board, charName, body }) {
  const cleanTitle = String(title || '').trim();
  const cleanBody = String(body || '').trim();
  if (!cleanTitle || !cleanBody) throw new Error('请填写帖子标题与正文内容');
  const st = loadPhoneState();
  const { list } = normalizeForumPosts(st.forumPosts || []);
  const post = {
    id: 'fp_' + Date.now(),
    ts: Date.now(),
    标题: cleanTitle,
    板块: board || '玩家发帖',
    发帖人: '匿名代号#' + Math.random().toString(16).slice(2, 6).toUpperCase(),
    发帖时间: '刚刚',
    点赞数: 1,
    关联人物: String(charName || '').trim(),
    正文: cleanBody,
    楼层: []
  };
  list.unshift(post);
  st.forumPosts = list;
  savePhoneState(st);
  return post;
}

export function addForumReply(postId, text, replyTo = 1, nick = '') {
  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('请输入评论内容');
  const st = loadPhoneState();
  const { list } = normalizeForumPosts(st.forumPosts || []);
  const post = list.find(p => p.id === postId);
  if (!post) throw new Error('未找到该帖子');
  const nextFloor = (post.楼层?.length || 0) + 2;
  post.楼层.push({
    楼层号: nextFloor,
    发言人: String(nick || '').trim() || ('匿名三科生#' + Math.random().toString(16).slice(2, 5).toUpperCase()),
    身份标签: '我(匿名)',
    回复楼层: Number(replyTo) || 1,
    时间: '刚刚',
    赞: 0,
    内容: cleanText
  });
  st.forumPosts = list;
  savePhoneState(st);
  return post;
}

export async function apiBumpForumPost(postId) {
  const st = loadPhoneState();
  const { list } = normalizeForumPosts(st.forumPosts || []);
  const post = list.find(p => p.id === postId);
  if (!post) throw new Error('未找到该帖子');
  const cfg = loadConfig();
  const existingFloors = (post.楼层 || []).slice(-8).map(fl => `${fl.楼层号}L ${fl.发言人}(${fl.身份标签}): ${fl.内容}`).join('\n');
  const userPrompt = `帖子板块：${post.板块}\n标题：${post.标题}\n关联人物：${post.关联人物 || '无'}\n1楼楼主(${post.发帖人})：\n${post.正文}\n\n已有后续楼层：\n${existingFloors || '（暂无后续楼层）'}\n\n请接续生成 2~4 条最新跟帖楼层！`;
  const raw = await callDarknetLLM(cfg.prompts.forumBump || DEFAULT_PROMPTS.forumBump, userPrompt, { jsonMode: true, maxTokens: 1500, tier: 'fast' });
  const parsed = extractJsonBlock(raw);
  const newFloors = Array.isArray(parsed?.新楼层) ? parsed.新楼层 : [];
  if (!newFloors.length) throw new Error('API 未能生成有效跟帖楼层');
  let curFloor = (post.楼层?.length || 0) + 2;
  for (const nf of newFloors) {
    post.楼层.push({
      楼层号: curFloor++,
      发言人: nf.发言人 || ('匿名水友#' + curFloor),
      身份标签: nf.身份标签 || '暗网水友',
      回复楼层: Number(nf.回复楼层) || (curFloor - 2),
      时间: '刚刚',
      赞: Number(nf.赞) || 3,
      内容: String(nf.内容 || '').trim()
    });
  }
  st.forumPosts = list;
  savePhoneState(st);
  return newFloors.length;
}

export async function apiRefreshForum() {
  const sd = readMvuVars().stat_data;
  const { pools } = await refreshParsedWorldbook();
  const s1 = rollFullSkeleton(pools);
  const cfg = loadConfig();
  const names = [...Object.keys(sd.魔导士 || {}), ...Object.keys(sd.暗网情报库 || {}), s1.name].slice(0, 6);
  const raw = await callDarknetLLM(cfg.prompts.forum, `主角暗网声望:${sd.主角.暗网声望}，相关热点人物参考：${names.join('、')}`, { jsonMode: true, maxTokens: 2800, tier: 'fast' });
  const parsed = extractJsonBlock(raw);
  const arr = Array.isArray(parsed?.帖子) ? parsed.帖子 : [];
  if (!arr.length) throw new Error('未能解析论坛帖子列表');
  const { list } = normalizeForumPosts(arr);
  const st = loadPhoneState();
  st.forumPosts = list;
  savePhoneState(st);
  return list;
}

/* ==================== 8. 私密相册与媒体库 (Vault) ==================== */
export async function renderVaultApp(ui = {}) {
  const cfg = loadConfig();
  const vTab = ui.vaultTab === 'chatu8' ? 'chatu8' : 'local';
  const imgs = await listGalleryImages();
  const stats = computeGalleryStatsFromList(imgs);
  const limit = Number(ui.vaultLimit) || 24;
  const extLimit = Number(ui.vaultExtLimit) || 24;
  const serverMode = cfg.vaultStorageMode !== 'local';

  let extImgs = [];
  if (vTab === 'chatu8') {
    extImgs = await listExternalChatu8Images(extLimit);
  }
  const shown = imgs.slice(0, limit);

  return `
    <div class="dp-tabs">
      <button class="dp-tab ${vTab === 'local' ? 'active' : ''}" data-act="vault-tab" data-tab="local">私密相册 (${imgs.length})</button>
      <button class="dp-tab ${vTab === 'chatu8' ? 'active' : ''}" data-act="vault-tab" data-tab="chatu8">${ico('palette')}直连智绘姬图库</button>
    </div>

    ${vTab === 'local' ? `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">私密加密相册（共 ${imgs.length} 张）</div>
            <div class="dp-sub">酒馆服务器: <b style="color:#a7f3d0">${stats.serverCount} 张 (0 MB浏览器占用)</b> · 浏览器本地DB: <b style="color:#fde68a">${stats.localCount} 张 (${stats.mb} MB)</b></div>
          </div>
          <label class="dp-btn primary sm" style="cursor:pointer">${ico('upload')}导入照片<input type="file" accept="image/*" style="display:none" data-act="vault-upload-photo"></label>
        </div>
        <div class="dp-row" style="margin-top:8px;gap:6px">
          <button class="dp-btn sm ${serverMode ? 'emerald' : ''}" data-act="vault-toggle-mode">${serverMode ? `${ico('server')}优先存酒馆服务器（省浏览器空间）` : `${ico('folder')}当前仅存浏览器本地（点此切服务器）`}</button>
          ${stats.localCount > 0 ? `<button class="dp-btn gold sm" data-act="vault-migrate-server">${ico('cloud')}将本地 ${stats.localCount} 张图转存酒馆服务器</button>` : ''}
        </div>
        ${imgs.length ? `
          <div class="dp-row" style="margin-top:6px;gap:6px">
            <button class="dp-btn sm" data-act="vault-prune">${ico('refresh')}清理无引用废图</button>
            <button class="dp-btn danger sm" data-act="vault-clear">${ico('trash')}清空相册</button>
          </div>` : ''}
      </div>
      ${imgs.length === 0 ? `<div class="dp-empty">相册为空<br>可从手机导入照片，或在「${ico('palette')}直连智绘姬图库」直接调取智绘姬已生成图片</div>` : `
        <div class="dp-gallery-grid">
          ${shown.map((im, idx) => `
            <div class="dp-gallery-card">
              <img src="${im.dataUrl}" alt="${esc(im.target)}" loading="lazy" decoding="async" style="cursor:pointer" data-act="open-lightbox" data-gallery="vault" data-idx="${idx}">
              <div class="dp-gallery-meta">
                <div style="font-weight:700;color:var(--dp-text-0);cursor:pointer" data-act="open-lightbox" data-gallery="vault" data-idx="${idx}">${esc(im.target)} ${im.storageMode === 'server' ? '<span style="color:#6ee7b7;font-size:9px">[云]</span>' : ''}</div>
                <div class="dp-row" style="justify-content:space-between;margin-top:4px">
                  <span>${esc(im.tag)}</span>
                  <button class="dp-btn danger sm" data-act="vault-del" data-id="${im.id}">${ico('trash')}</button>
                </div>
              </div>
            </div>`).join('')}
        </div>
        ${imgs.length > shown.length ? `<button class="dp-btn sm full" style="margin-top:8px" data-act="vault-show-more">加载更多照片（当前 ${shown.length}/${imgs.length} 张）</button>` : ''}`}
    ` : `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">${ico('palette')}直连智绘姬 (Chatu8) 图库（当前展示 ${extImgs.length} 张）</div>
            <div class="dp-sub">直接读取同源智绘姬 IndexedDB，不重复占双份存储空间；点击「收入相册」可按服务器模式零占用收藏。</div>
          </div>
          <button class="dp-btn sm" data-act="vault-ext-refresh">${ico('refresh')}刷新图库</button>
        </div>
      </div>
      ${extImgs.length === 0 ? `<div class="dp-empty">暂未扫描到智绘姬图库记录<br>请确认智绘姬已在本浏览器生成过图片（或浏览器允许 indexedDB.databases() 枚举）</div>` : `
        <div class="dp-gallery-grid">
          ${extImgs.map((im, idx) => `
            <div class="dp-gallery-card">
              <img src="${im.url}" alt="${esc(im.target)}" loading="lazy" decoding="async">
              <div class="dp-gallery-meta">
                <div style="font-weight:700;color:var(--dp-text-0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(im.target)}</div>
                <div class="dp-sub" style="font-size:9.5px">${esc(im.dbName)} · ${esc(im.tag)}</div>
                <div class="dp-row" style="margin-top:4px;gap:4px">
                  <button class="dp-btn emerald sm" style="width:100%;font-size:10px;padding:3px 6px" data-act="vault-import-ext" data-idx="${idx}">收入本相册(存服务器)</button>
                </div>
              </div>
            </div>`).join('')}
        </div>
        <button class="dp-btn sm full" style="margin-top:8px" data-act="vault-ext-more">加载更多智绘姬图片（当前最多 ${extLimit} 张）</button>
      `}
    `}
  `;
}

export async function deleteVaultImage(id) {
  return deleteGalleryImage(id);
}
