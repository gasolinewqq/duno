// Sakurain DarkPhone OS - SillyTavern Native Extension Entry Point

import { ico, esc } from './modules/icons.js';
import { ensureDarkPhoneStyles } from './modules/styles.js';
import { loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS } from './modules/storage.js';
import { readMvuVars, writeMvuVars, getRates, getTierSlots, getSTContext } from './modules/mvu.js';
import { harvestDarkmsgsFromChat } from './modules/lwb.js';
import { abortActiveRequest } from './modules/llm.js';
import { exportBookAsJson, importJsonIntoBook, getBookEntriesList } from './modules/worldbook.js';
import {
  SHOP_CATALOG, renderWillBadge,
  renderBountyApp, generateBountyByAPI,
  renderIntelApp, buyIntelByAPI, forgeIntelToWorldbookDraft, writeDraftToWorldbook,
  renderMarketApp, forgeCustomItemByAPI,
  renderAuctionApp, refreshAuctionByAPI, generateImgForTarget
} from './modules/apps_darknet.js';
import {
  renderLiveApp, refreshLiveRooms, interactLiveRoom,
  renderChatApp, sendEncryptedDM, sendGroupRound,
  renderForumApp, refreshForumByAPI,
  renderVaultApp, removeVaultImg, genImageSafe
} from './modules/apps_social.js';
import {
  renderLorebookApp, sendLorebookChat,
  renderSettingsApp, runApiQuickTest, fetchModelsSafe,
  applyOpsSafe, undoOpsSafe, rescanBookSafe
} from './modules/apps_studio.js';

const APP_META = [
  { id: 'bounty', name: '暗网悬赏', icon: 'bounty', tone: 'dp-tone-rose' },
  { id: 'intel', name: '情报档案', icon: 'intel', tone: 'dp-tone-violet' },
  { id: 'market', name: '黑市商城', icon: 'market', tone: 'dp-tone-gold' },
  { id: 'auction', name: '加密夜拍', icon: 'auction', tone: 'dp-tone-pink' },
  { id: 'live', name: '夜场直播', icon: 'live', tone: 'dp-tone-rose' },
  { id: 'chat', name: '密聊群聊', icon: 'chat', tone: 'dp-tone-cyan' },
  { id: 'forum', name: '暗网论坛', icon: 'forum', tone: 'dp-tone-violet' },
  { id: 'vault', name: '战绩画廊', icon: 'vault', tone: 'dp-tone-emerald' },
  { id: 'lorebook', name: '世界书工坊', icon: 'lorebook', tone: 'dp-tone-cyan' },
  { id: 'settings', name: '设置与工坊', icon: 'settings', tone: 'dp-tone-slate' }
];

const ui = {
  open: false,
  app: 'home',
  busy: false,
  busyText: '',
  bountyTier: '',
  forceForeign: false,
  showCustomBounty: false,
  customBountyTarget: '',
  intelRankLv: null,
  marketCat: '全部',
  liveView: 'lobby',
  chatMode: 'dm',
  activeChatTarget: '',
  activeGroupId: '',
  loreTab: 'picker',
  loreSearch: '',
  setTab: 'api',
  promptKey: 'bounty',
  fetchedModels: []
};

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('dp-toast');
  if (!el) return;
  el.textContent = String(msg || '');
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function openModal(titleHtml, bodyHtml, footHtml = '') {
  const m = document.getElementById('dp-modal');
  if (!m) return;
  m.innerHTML = `
    <div class="dp-modal-box">
      <div class="dp-card-head" style="margin-bottom:10px">
        <div class="dp-card-title" style="font-size:13.5px">${titleHtml}</div>
        <button class="dp-icon-btn" data-act="close-modal">${ico('close')}</button>
      </div>
      <div>${bodyHtml}</div>
      ${footHtml ? `<div class="dp-row" style="margin-top:12px;justify-content:flex-end">${footHtml}</div>` : ''}
    </div>`;
  m.classList.add('open');
}

function closeModal() {
  const m = document.getElementById('dp-modal');
  if (m) m.classList.remove('open');
}

function openPersonDetailModal(name, taskTitle = '') {
  const sd = readMvuVars().stat_data;
  const reg = sd.魔导士 && sd.魔导士[name];
  const intel = sd.暗网情报库 && sd.暗网情报库[name];
  const task = taskTitle && sd.暗网委托 && sd.暗网委托[taskTitle];
  const prof = intel || (task && task.目标 === name ? task.目标档案 : null) || {};

  if (reg) {
    const p = reg.性格 || {};
    const pTxt = [p.底色, p.表性格, p.暗面性格 || p.反差性格].filter(Boolean).join(' · ');
    const ap = reg.外观 || {};
    openModal(
      `${ico('user')}${esc(name)} · 已建档角色`,
      `<div class="dp-row" style="margin-bottom:8px">
        <span class="dp-badge cyan">${esc(reg.境界 || '')}</span>
        <span class="dp-badge sakura">${esc(reg.身份 || '')}</span>
        ${renderWillBadge(reg.意志等级, reg.堕落值)}
        <span class="dp-badge rose">堕落 ${Number(reg.堕落值) || 0}</span>
      </div>
      ${pTxt ? `<div class="dp-kv"><span class="dp-kv-k">性格抽签</span><span class="dp-kv-v" style="color:var(--dp-sakura)">${esc(pTxt)}</span></div>` : ''}
      <div class="dp-kv"><span class="dp-kv-k">当前衣着</span><span class="dp-kv-v">${esc(reg.衣着 || '')}</span></div>
      ${ap.丝袜款型 ? `<div class="dp-kv"><span class="dp-kv-k">丝袜/手套</span><span class="dp-kv-v">${esc((ap.丝袜颜色 || '') + ap.丝袜款型)} ｜ ${esc((ap.手套颜色 || '') + (ap.手套款型 || ''))}</span></div>` : ''}
      <div class="dp-kv"><span class="dp-kv-k">名器形态</span><span class="dp-kv-v" style="color:var(--dp-gold)">${esc(reg.名器形态 || '未觉醒')}</span></div>`,
      `<button class="dp-btn sm" data-act="intel-to-chat" data-name="${esc(name)}">${ico('chat')}加密私聊</button>
       <button class="dp-btn primary sm" data-act="intel-to-bounty" data-name="${esc(name)}">${ico('bounty')}5点定制发单</button>`
    );
    return;
  }

  openModal(
    `${ico('intel')}${esc(name)} · 暗网人物完整抽签档案`,
    `<div class="dp-row" style="margin-bottom:8px">
      ${prof.年龄 ? `<span class="dp-badge">${esc(prof.年龄)}</span>` : ''}
      ${prof.魔导阶级 ? `<span class="dp-badge cyan">${esc(prof.魔导阶级)}</span>` : ''}
      ${prof.身材体型 ? `<span class="dp-badge sakura">${esc(prof.身材体型)}</span>` : ''}
      ${prof.意志等级 ? renderWillBadge(prof.意志等级) : ''}
    </div>
    ${prof.性格 ? `<div class="dp-kv"><span class="dp-kv-k">性格抽签</span><span class="dp-kv-v" style="color:var(--dp-sakura)">${esc(prof.性格)}</span></div>` : ''}
    ${(prof.职业类别 || prof.具体职业) ? `<div class="dp-kv"><span class="dp-kv-k">职业定位</span><span class="dp-kv-v">[${esc(prof.职业类别 || '')}] ${esc(prof.具体职业 || '')}</span></div>` : ''}
    ${prof.五官肌发 ? `<div class="dp-kv"><span class="dp-kv-k">五官肌发</span><span class="dp-kv-v">${esc(prof.五官肌发)}</span></div>` : ''}
    ${prof.日常穿搭 ? `<div class="dp-kv"><span class="dp-kv-k">日常穿搭</span><span class="dp-kv-v">${esc(prof.日常穿搭)}</span></div>` : ''}
    ${prof.五维预备名器 ? `<div class="dp-kv"><span class="dp-kv-k">五维名器</span><span class="dp-kv-v" style="color:var(--dp-gold)">${esc(prof.五维预备名器)}</span></div>` : ''}
    ${prof.配偶与家庭 ? `<div class="dp-kv"><span class="dp-kv-k">配偶家庭</span><span class="dp-kv-v">${esc(prof.配偶与家庭)}</span></div>` : ''}
    ${prof.偶遇地点 ? `<div class="dp-kv"><span class="dp-kv-k">可达偶遇</span><span class="dp-kv-v" style="color:var(--dp-cyan)">${esc(prof.偶遇地点)}（${esc(prof.常去原因 || '')}）</span></div>` : ''}
    ${prof.隐秘弱点与背景 ? `<div class="dp-kv"><span class="dp-kv-k">弱点背景</span><span class="dp-kv-v">${esc(prof.隐秘弱点与背景)}</span></div>` : ''}
    ${!prof.性格 && !prof.魔导阶级 ? `<div style="font-size:11.5px;color:var(--dp-text-2)">该角色属于世界书内置在籍名录人物（写出其姓名将直接自动装载世界书专属角色卡）。</div>` : ''}`,
    `<button class="dp-btn sm" data-act="intel-to-chat" data-name="${esc(name)}">${ico('chat')}加密私聊</button>
     <button class="dp-btn primary sm" data-act="intel-to-bounty" data-name="${esc(name)}">${ico('bounty')}5点定制发单</button>`
  );
}

function renderHomeDesktop() {
  const sd = readMvuVars().stat_data;
  const rep = Number(sd.主角.暗网声望) || 0;
  const { tokenName } = getRates(rep);
  const slots = getTierSlots(sd);
  const actTasks = Object.values(sd.暗网委托 || {}).filter(t => t && t.状态 === '进行中').length;
  const intelCnt = Object.keys(sd.暗网情报库 || {}).length;
  const unreadChat = Number(loadPhoneState().unreadChatCount) || 0;
  const counts = { bounty: actTasks || Object.keys(sd.暗网委托 || {}).length, intel: intelCnt, chat: unreadChat };

  return `
    <div class="dp-hero-card">
      <div class="dp-hero-top">
        <div>
          <div class="dp-hero-brand">里·樱华暗网 OS</div>
          <div class="dp-hero-sub">${esc(tokenName)} · 声望 ${rep}/100 · 全档固定4槽 (${slots.C}/${slots.B}/${slots.A}/${slots.S})</div>
        </div>
        <button class="dp-btn sm primary" data-act="open-app" data-app="bounty">${ico('bounty')}速进悬赏</button>
      </div>
      <div class="dp-hero-stats">
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">暗网点数</div><div class="dp-mini-stat-v" style="color:var(--dp-sakura)">${sd.主角.暗网点数}</div></div>
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">魔导信用点</div><div class="dp-mini-stat-v" style="color:var(--dp-gold)">${sd.主角.魔导信用点}</div></div>
        <div class="dp-mini-stat"><div class="dp-mini-stat-k">进行中单 / 情报</div><div class="dp-mini-stat-v" style="color:var(--dp-cyan)">${actTasks} / ${intelCnt}</div></div>
      </div>
    </div>

    <div class="dp-app-grid">
      ${APP_META.map(a => `
        <button class="dp-app-tile" data-act="open-app" data-app="${a.id}">
          <div class="dp-app-icon ${a.tone}">
            ${ico(a.icon)}
            ${counts[a.id] > 0 ? `<span class="dp-app-count">${counts[a.id]}</span>` : ''}
          </div>
          <span class="dp-app-lbl">${a.name}</span>
        </button>`).join('')}
    </div>
  `;
}

async function renderScreen() {
  ensureDarkPhoneStyles();
  const shell = document.getElementById('dp-shell');
  if (!shell) return;
  const cfg = loadConfig();
  shell.classList.toggle('wide', !!cfg.wideMode);
  shell.classList.toggle('open', !!ui.open);
  shell.style.display = ui.open ? 'flex' : 'none';
  if (ui.open && window.innerWidth <= 680) {
    shell.style.left = '0px';
    shell.style.top = '0px';
    shell.style.right = '0px';
    shell.style.bottom = '0px';
    shell.style.width = '100vw';
    shell.style.height = (window.innerHeight ? window.innerHeight + 'px' : '100vh');
  }

  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  if (ui.open && ui.app === 'chat' && st.unreadChatCount > 0) {
    st.unreadChatCount = 0;
    savePhoneState(st);
  }
  const actCount = Object.values(sd.暗网委托 || {}).filter(t => t && t.状态 === '进行中').length;
  const unreadCount = Number(st.unreadChatCount) || 0;
  const totalBadge = actCount + unreadCount;
  const fabBadge = document.getElementById('dp-fab-badge');
  if (fabBadge) {
    fabBadge.textContent = String(totalBadge);
    fabBadge.classList.toggle('show', totalBadge > 0);
  }
  if (!ui.open) return;

  const meta = APP_META.find(a => a.id === ui.app);
  const topPill = document.getElementById('dp-notch-pill');
  if (topPill) topPill.innerHTML = ui.busy ? `${ico('spark')}${esc(ui.busyText || 'API 运算中...')}` : `${ico('crown')}${sd.主角.暗网点数}点 · 声望${sd.主角.暗网声望}`;

  const appbar = document.getElementById('dp-appbar');
  if (appbar) {
    if (ui.app === 'home') {
      appbar.style.display = 'none';
    } else {
      appbar.style.display = 'flex';
      appbar.innerHTML = `
        <div class="dp-appbar-title">
          <button class="dp-icon-btn" data-act="go-home">${ico('back')}</button>
          ${ico(meta ? meta.icon : 'spark')}<span>${meta ? meta.name : '暗网终端'}</span>
        </div>
        <div class="dp-row">
          ${ui.busy ? `<button class="dp-btn danger sm" data-act="abort-api">${ico('stop')}停止</button>` : ''}
          <button class="dp-icon-btn" data-act="refresh-ui" title="同步最新 MVU 状态">${ico('refresh')}</button>
        </div>`;
    }
  }

  const screen = document.getElementById('dp-screen');
  if (!screen) return;
  try {
    let html = '';
    if (ui.app === 'home') html = renderHomeDesktop();
    else if (ui.app === 'bounty') html = renderBountyApp(ui);
    else if (ui.app === 'intel') html = renderIntelApp(ui);
    else if (ui.app === 'market') html = renderMarketApp(ui);
    else if (ui.app === 'auction') html = renderAuctionApp(ui);
    else if (ui.app === 'live') html = renderLiveApp(ui);
    else if (ui.app === 'chat') html = renderChatApp(ui);
    else if (ui.app === 'forum') html = renderForumApp(ui);
    else if (ui.app === 'vault') html = await renderVaultApp();
    else if (ui.app === 'lorebook') html = await renderLorebookApp(ui);
    else if (ui.app === 'settings') html = renderSettingsApp(ui);
    screen.innerHTML = html;
  } catch (err) {
    console.error('[DarkPhone] renderScreen error:', err);
    screen.innerHTML = `<div class="dp-card" style="border-color:#fb7185"><div class="dp-card-title">界面渲染异常（请截图反馈）</div><pre style="white-space:pre-wrap;font-size:11px;color:#fecdd3;margin-top:8px">${esc(err && err.stack ? err.stack : String(err))}</pre><button class="dp-btn primary sm" style="margin-top:8px" data-act="go-home">返回暗网桌面</button></div>`;
  }

  document.querySelectorAll('.dp-dock-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.app === ui.app);
  });
}

async function runBusy(label, fn) {
  if (ui.busy) return;
  ui.busy = true;
  ui.busyText = label;
  await renderScreen();
  try {
    await fn();
  } catch (err) {
    console.error('[DarkPhone]', err);
    showToast(err && err.message ? err.message : String(err));
  } finally {
    ui.busy = false;
    ui.busyText = '';
    await renderScreen();
  }
}

async function handleAction(el) {
  const act = el.dataset.act;
  if (!act) return;

  if (act === 'close-phone') { ui.open = false; await renderScreen(); return; }
  if (act === 'toggle-wide') { const c = loadConfig(); c.wideMode = !c.wideMode; saveConfig(c); await renderScreen(); return; }
  if (act === 'go-home') { ui.app = 'home'; await renderScreen(); return; }
  if (act === 'open-app') { ui.app = el.dataset.app || 'home'; await renderScreen(); return; }
  if (act === 'close-modal') { closeModal(); return; }
  if (act === 'refresh-ui') { showToast('已与当前楼层 MVU 同步'); await renderScreen(); return; }
  if (act === 'abort-api') { abortActiveRequest(); ui.busy = false; showToast('已中止当前 API 请求'); await renderScreen(); return; }
  if (act === 'zoom-img') { openModal(`${ico('image')}高清原图预览`, `<img src="${el.src}" style="width:100%;border-radius:10px;display:block" />`); return; }
  if (act === 'open-person') { openPersonDetailModal(el.dataset.name, el.dataset.task || ''); return; }
  if (act === 'toggle-foreign') { ui.forceForeign = !ui.forceForeign; showToast(ui.forceForeign ? '已开启【外籍/混血 H/3+ 专场】' : '已切回常规混合池（本土75%/跨国25%）'); await renderScreen(); return; }

  /* --- Bounty Actions --- */
  if (act === 'bounty-pick-tier') { ui.bountyTier = el.dataset.tier; await renderScreen(); return; }
  if (act === 'bounty-open-custom') { ui.showCustomBounty = true; await renderScreen(); return; }
  if (act === 'bounty-close-custom') { ui.showCustomBounty = false; await renderScreen(); return; }
  if (act === 'bounty-api-gen') {
    await runBusy(`API 正在刷 ${el.dataset.tier} 级委托...`, async () => {
      const title = await generateBountyByAPI(el.dataset.tier, ui);
      showToast(`已生成委托：${title}`);
    });
    return;
  }
  if (act === 'bounty-custom-submit') {
    const targetName = (document.getElementById('dp-cb-target')?.value || '').trim();
    const note = (document.getElementById('dp-cb-note')?.value || '').trim();
    if (!targetName) { showToast('请先输入目标女性姓名'); return; }
    const sd = readMvuVars().stat_data;
    if ((Number(sd.主角.暗网点数) || 0) < 5) { showToast('暗网点数不足 5 点'); return; }
    await runBusy(`定制 ${targetName} 专属单...`, async () => {
      const tier = ui.bountyTier || 'B';
      const title = await generateBountyByAPI(tier, ui, { targetName, note, cost: 5 });
      ui.showCustomBounty = false;
      showToast(`已扣除 5 点并接取定制单：${title}`);
    });
    return;
  }
  if (act === 'bounty-accept') {
    const title = el.dataset.title;
    await writeMvuVars((d) => { if (d.暗网委托[title]) d.暗网委托[title].状态 = '进行中'; });
    showToast(`已 0 回合秒接单：${title}（已同步正文 AI）`);
    await renderScreen();
    return;
  }
  if (act === 'bounty-complete') {
    const title = el.dataset.title;
    const sd = readMvuVars().stat_data;
    const t = sd.暗网委托[title];
    if (!t) return;
    const pM = String(t.报酬 || '').match(/(\d+)\s*(?:暗网)?点/);
    const rM = String(t.报酬 || '').match(/\+?\s*(\d+)\s*声望/);
    const addPts = pM ? Number(pM[1]) : 15;
    const addRep = rM ? Number(rM[1]) : 5;
    await writeMvuVars((d) => {
      d.主角.暗网点数 = (Number(d.主角.暗网点数) || 0) + addPts;
      d.主角.暗网声望 = Math.min(100, (Number(d.主角.暗网声望) || 0) + addRep);
      delete d.暗网委托[title];
    });
    const st = loadPhoneState();
    st.historyLog.push({ date: new Date().toLocaleDateString(), text: `交单《${title}》(${t.目标}) → +${addPts}暗网点 / +${addRep}声望` });
    savePhoneState(st);
    showToast(`交单结算完成：+${addPts}暗网点，+${addRep}声望！`);
    await renderScreen();
    return;
  }
  if (act === 'bounty-delete') {
    const title = el.dataset.title;
    const sd = readMvuVars().stat_data;
    const t = sd.暗网委托[title];
    if (!t) return;
    const isAct = t.状态 === '进行中';
    const lv = String(t.等级 || 'C').match(/[CBAS]/)?.[0] || 'C';
    const pen = { C: { p: 5, r: 3 }, B: { p: 10, r: 5 }, A: { p: 15, r: 8 }, S: { p: 25, r: 12 } }[lv] || { p: 5, r: 3 };
    await writeMvuVars((d) => {
      if (isAct) {
        d.主角.暗网点数 = Math.max(0, (Number(d.主角.暗网点数) || 0) - pen.p);
        d.主角.暗网声望 = Math.max(0, (Number(d.主角.暗网声望) || 0) - pen.r);
      }
      delete d.暗网委托[title];
    });
    showToast(isAct ? `已违约弃单：-${pen.p}暗网点 / -${pen.r}声望` : `已免费删除可接取委托`);
    await renderScreen();
    return;
  }
  if (act === 'bounty-gen-img') {
    const title = el.dataset.title;
    const sd = readMvuVars().stat_data;
    const t = sd.暗网委托[title];
    if (!t) return;
    await runBusy('智绘姬正在生成委托预览图...', async () => {
      const p = (t.目标档案 && t.目标档案.生图提示词) || `1girl, solo, anime style, ${t.目标 || ''}, glossy stockings, long gloves, dramatic dim lighting, seductive atmosphere`;
      const img = await generateImgForTarget(p, t.目标 || title, '悬赏预览');
      openModal(`${ico('image')}${esc(title)}`, `<img src="${img.dataUrl}" style="width:100%;border-radius:10px" />`);
    });
    return;
  }

  /* --- Intel Actions --- */
  if (act === 'intel-pick-rank') { ui.intelRankLv = Number(el.dataset.lv); await renderScreen(); return; }
  if (act === 'intel-buy') {
    await runBusy(`API 正在抽取${el.dataset.cat}...`, async () => {
      const nm = await buyIntelByAPI(el.dataset.cat, Number(el.dataset.cost), ui.intelRankLv, ui.forceForeign);
      showToast(`已买下【${nm}】完整抽签档案并同步正文！`);
    });
    return;
  }
  if (act === 'intel-toggle-sync') {
    const nm = el.dataset.name;
    await writeMvuVars((d) => {
      if (d.暗网情报库[nm]) d.暗网情报库[nm].同步正文 = d.暗网情报库[nm].同步正文 === false;
    });
    showToast('已切换正文 AI 同步开关');
    await renderScreen();
    return;
  }
  if (act === 'intel-delete') {
    const nm = el.dataset.name;
    await writeMvuVars((d) => { delete d.暗网情报库[nm]; });
    showToast(`已删除情报：${nm}`);
    await renderScreen();
    return;
  }
  if (act === 'intel-to-bounty') {
    closeModal();
    ui.app = 'bounty';
    ui.showCustomBounty = true;
    ui.customBountyTarget = el.dataset.name;
    await renderScreen();
    return;
  }
  if (act === 'intel-to-chat') {
    closeModal();
    ui.app = 'chat';
    ui.chatMode = 'dm';
    ui.activeChatTarget = el.dataset.name;
    await renderScreen();
    return;
  }
  if (act === 'intel-gen-img') {
    const nm = el.dataset.name;
    const sd = readMvuVars().stat_data;
    const info = sd.暗网情报库[nm];
    if (!info) return;
    await runBusy(`智绘姬正在为 ${nm} 生成立绘...`, async () => {
      const prompt = info.生图提示词 || `1girl, solo, anime portrait, ${info.身材体型 || ''}, glossy stockings, long gloves, ultra detailed`;
      const img = await generateImgForTarget(prompt, nm, '情报立绘');
      openModal(`${ico('image')}${esc(nm)} · 情报立绘`, `<img src="${img.dataUrl}" style="width:100%;border-radius:10px" />`);
    });
    return;
  }
  if (act === 'intel-to-lore') {
    const nm = el.dataset.name;
    const cfg = loadConfig();
    if (!cfg.selectedBook) { showToast('请先在【世界书工坊】选择一本目标世界书'); return; }
    await runBusy(`正在按模板为 ${nm} 编写世界书角色卡...`, async () => {
      const draft = await forgeIntelToWorldbookDraft(nm);
      openModal(
        `${ico('lorebook')}转正写入世界书【${esc(cfg.selectedBook)}】`,
        `<div style="font-size:11px;color:var(--dp-text-2);margin-bottom:6px">条目名：<strong>${esc(draft.comment)}</strong> ｜ 触发词：<strong>${esc(draft.key.join(', '))}</strong></div>
         <textarea class="dp-textarea" id="dp-lore-draft-box" style="min-height:240px">${esc(draft.content)}</textarea>`,
        `<button class="dp-btn sm" data-act="close-modal">取消</button>
         <button class="dp-btn primary sm" data-act="intel-lore-confirm" data-name="${esc(nm)}">${ico('check')}确认写入世界书</button>`
      );
    });
    return;
  }
  if (act === 'intel-lore-confirm') {
    const nm = el.dataset.name;
    const content = document.getElementById('dp-lore-draft-box')?.value || '';
    const cfg = loadConfig();
    await runBusy('写入世界书...', async () => {
      const logs = await writeDraftToWorldbook(cfg.selectedBook, { comment: `角色/${nm}/基础信息`, key: [nm], constant: false, content });
      closeModal();
      showToast(logs[0] || `已写入世界书：${nm}`);
    });
    return;
  }

  /* --- Market & Bag Actions --- */
  if (act === 'mkt-cat') { ui.marketCat = el.dataset.cat; await renderScreen(); return; }
  if (act === 'mkt-ex-out') {
    const amt = Number(el.dataset.amt);
    const sd = readMvuVars().stat_data;
    if ((Number(sd.主角.暗网点数) || 0) < amt) { showToast('暗网点数不足'); return; }
    const { rateOut } = getRates(sd.主角.暗网声望);
    await writeMvuVars((d) => { d.主角.暗网点数 -= amt; d.主角.魔导信用点 += amt * rateOut; });
    showToast(`已兑换：-${amt}暗网点 → +${amt * rateOut}信用点`);
    await renderScreen();
    return;
  }
  if (act === 'mkt-ex-in') {
    const amt = Number(el.dataset.amt);
    const sd = readMvuVars().stat_data;
    const { rateIn } = getRates(sd.主角.暗网声望);
    if ((Number(sd.主角.魔导信用点) || 0) < amt * rateIn) { showToast('魔导信用点不足'); return; }
    await writeMvuVars((d) => { d.主角.魔导信用点 -= amt * rateIn; d.主角.暗网点数 += amt; });
    showToast(`已充值：-${amt * rateIn}信用点 → +${amt}暗网点`);
    await renderScreen();
    return;
  }
  if (act === 'mkt-buy' || act === 'mkt-buy-gift') {
    const item = SHOP_CATALOG.find(x => x.id === el.dataset.id);
    if (!item) return;
    const sd = readMvuVars().stat_data;
    if ((Number(sd.主角.暗网点数) || 0) < item.cost) { showToast('暗网点数不足'); return; }
    const targetGirl = act === 'mkt-buy-gift' ? document.getElementById('dp-gift-' + item.id)?.value : '';
    await writeMvuVars((d) => {
      d.主角.暗网点数 -= item.cost;
      if (targetGirl && d.魔导士[targetGirl] && item.outfitLine) {
        if (!d.魔导士[targetGirl].外观) d.魔导士[targetGirl].外观 = {};
        if (!Array.isArray(d.魔导士[targetGirl].外观.衣柜)) d.魔导士[targetGirl].外观.衣柜 = [];
        d.魔导士[targetGirl].外观.衣柜.push(item.outfitLine);
      } else {
        const prev = d.主角.物品栏[item.name];
        d.主角.物品栏[item.name] = { 数量: (Number(prev && prev.数量) || 0) + 1, 描述: item.desc };
      }
    });
    showToast(targetGirl ? `已购入并直塞进【${targetGirl}】的[藏品]衣柜！` : `已购入：${item.name}`);
    await renderScreen();
    return;
  }
  if (act === 'mkt-forge-item') {
    const req = (document.getElementById('dp-custom-item-req')?.value || '').trim();
    if (!req) { showToast('请输入想让 API 现造的物品描述'); return; }
    await runBusy('正在按自定义提示词造物...', async () => {
      const obj = await forgeCustomItemByAPI(req);
      showToast(`定制成功并已入包：${obj.名称} (-${obj.定价点数}点)`);
    });
    return;
  }
  if (act === 'bag-use' || act === 'bag-drop') {
    const name = el.dataset.item;
    await writeMvuVars((d) => {
      const cur = d.主角.物品栏[name];
      if (!cur) return;
      if (act === 'bag-use') {
        if (name.includes('体力')) d.主角.体力 = Math.min(100, (Number(d.主角.体力) || 0) + 60);
        else if (name.includes('清心') || name.includes('意志')) d.主角.意志 = Math.min(100, (Number(d.主角.意志) || 0) + 50);
        else if (name.includes('洗白') || name.includes('灭火')) d.主角.暴露危机 = Math.max(0, (Number(d.主角.暴露危机) || 0) - 30);
      }
      cur.数量 = (Number(cur.数量) || 1) - 1;
      if (cur.数量 <= 0) delete d.主角.物品栏[name];
    });
    showToast(act === 'bag-use' ? `已使用：${name}` : `已丢弃：${name}`);
    await renderScreen();
    return;
  }

  /* --- Auction Actions --- */
  if (act === 'auc-refresh') {
    await runBusy('正在刷新加密夜拍拍品...', async () => { await refreshAuctionByAPI(); showToast('本期 3 件稀缺拍品已上架！'); });
    return;
  }
  if (act === 'auc-scout') {
    const sd = readMvuVars().stat_data;
    if ((Number(sd.主角.暗网点数) || 0) < 3) { showToast('点数不足 3 点'); return; }
    await writeMvuVars((d) => { d.主角.暗网点数 -= 3; });
    showToast('线人验场完成：本期无治安局钓鱼陷阱！');
    await renderScreen();
    return;
  }
  if (act === 'auc-bid' || act === 'auc-buyout') {
    const idx = Number(el.dataset.idx);
    const st = loadPhoneState();
    const it = st.auctionItems[idx];
    if (!it || it.won) return;
    const price = act === 'auc-buyout' ? it.price + 6 : it.price + 2;
    const sd = readMvuVars().stat_data;
    if ((Number(sd.主角.暗网点数) || 0) < price) { showToast(`暗网点数不足 (${price}点)`); return; }
    if (act === 'auc-buyout' || Math.random() < 0.55) {
      await writeMvuVars((d) => {
        d.主角.暗网点数 -= price;
        d.主角.物品栏[it.name] = { 数量: 1, 描述: `[夜拍稀缺] ${it.desc}` };
      });
      it.price = price;
      it.won = true;
      savePhoneState(st);
      showToast(`落槌成交！已以 ${price} 点拍下【${it.name}】`);
    } else {
      it.price = price + 2;
      savePhoneState(st);
      showToast(`对手加价抬到了 ${it.price} 点！`);
    }
    await renderScreen();
    return;
  }
  if (act === 'auc-img') {
    const it = loadPhoneState().auctionItems[Number(el.dataset.idx)];
    if (!it) return;
    await runBusy('智绘姬正在生成拍品预览图...', async () => {
      const img = await generateImgForTarget(it.imgPrompt || it.name, it.name, '夜拍稀缺');
      openModal(`${ico('image')}${esc(it.name)}`, `<img src="${img.dataUrl}" style="width:100%;border-radius:10px" />`);
    });
    return;
  }

  /* --- Live Stream Actions --- */
  if (act === 'live-refresh') { await runBusy('刷新夜场女主播...', async () => { await refreshLiveRooms(); ui.liveView = 'lobby'; showToast('3 位深夜暗网女主播已开播'); }); return; }
  if (act === 'live-enter') { const st = loadPhoneState(); st.activeRoomId = el.dataset.id; savePhoneState(st); ui.liveView = 'room'; await renderScreen(); return; }
  if (act === 'live-back') { ui.liveView = 'lobby'; await renderScreen(); return; }
  if (act === 'live-gift' || act === 'live-send') {
    const st = loadPhoneState();
    const text = act === 'live-gift' ? `豪掷打赏【${el.dataset.gift}】并要求主播近景展示高跟丝袜与羞耻反应` : (document.getElementById('dp-live-cmd')?.value || '').trim();
    if (!text) return;
    const cost = act === 'live-gift' ? Number(el.dataset.cost) : 0;
    await runBusy('直播间实时互动中...', async () => { await interactLiveRoom(st.activeRoomId, text, cost); });
    return;
  }
  if (act === 'live-gen-img') {
    const st = loadPhoneState();
    const room = st.liveRooms.find(r => r.id === st.activeRoomId);
    if (!room) return;
    await runBusy('智绘姬正在抓取直播间画面...', async () => {
      const img = await genImageSafe(room.lastPrompt, room.hostName, '夜场直播');
      room.lastImgUrl = img.dataUrl;
      savePhoneState(st);
      showToast('直播画面已生成并收藏到战绩画廊');
    });
    return;
  }
  if (act === 'live-to-intel') {
    const st = loadPhoneState();
    const room = st.liveRooms.find(r => r.id === st.activeRoomId);
    if (!room || !room.skeleton) return;
    const sk = room.skeleton;
    await writeMvuVars((d) => {
      d.暗网情报库[room.hostName] = {
        情报类别: '夜场直播锁定目标', 年龄: '23岁', 魔导阶级: room.rank, 职业类别: '副职',
        具体职业: '暗网深夜戴眼罩加密女主播', 身材体型: sk.body, 意志等级: sk.will,
        性格: sk.personality, 五官肌发: sk.faceHair, 日常穿搭: sk.outfit, 五维预备名器: sk.meiki5d,
        配偶与家庭: '保密（直播间高人气女神）', 偶遇地点: '秋叶原加密私拍摄影棚 / 银座后台',
        常去原因: '下播后独自离开摄影棚或私下接高额连麦约拍', 隐秘弱点与背景: `已在直播间累积亲密连麦度 ${room.intimacy}/100。`,
        相关人员: [`${room.hostName}（夜场主播）`], 生图提示词: room.lastPrompt, 同步正文: true
      };
    });
    showToast(`已将主播【${room.hostName}】完整档案收录进情报库！`);
    await renderScreen();
    return;
  }

  /* --- Chat & Group Actions --- */
  if (act === 'chat-mode') { ui.chatMode = el.dataset.mode; ui.activeChatTarget = ''; ui.activeGroupId = ''; await renderScreen(); return; }
  if (act === 'chat-back') { ui.activeChatTarget = ''; ui.activeGroupId = ''; await renderScreen(); return; }
  if (act === 'chat-open-dm') { ui.activeChatTarget = el.dataset.name; await renderScreen(); return; }
  if (act === 'chat-add-dm') {
    const nm = (document.getElementById('dp-new-dm-name')?.value || '').trim();
    if (!nm) return;
    ui.activeChatTarget = nm;
    await renderScreen();
    return;
  }
  if (act === 'chat-send-dm' || act === 'chat-cad') {
    const isCad = act === 'chat-cad';
    const text = isCad ? el.dataset.lv : (document.getElementById('dp-chat-input')?.value || '').trim();
    if (!text) return;
    await runBusy(`${ui.activeChatTarget} 正在回复...`, async () => { await sendEncryptedDM(ui.activeChatTarget, text, isCad); });
    return;
  }
  if (act === 'chat-sync-last') {
    const st = loadPhoneState();
    if (!st.lastChatSyncNote) { showToast('当前暂无可同步的密聊摘要'); return; }
    await writeMvuVars((d) => {
      if (!Array.isArray(d.暗网终端同步.密聊摘要)) d.暗网终端同步.密聊摘要 = [];
      d.暗网终端同步.密聊摘要.push(st.lastChatSyncNote);
    });
    showToast('已将最新密聊反应推送给正文 AI 同步区！');
    return;
  }
  if (act === 'chat-gen-img') {
    const idx = Number(el.dataset.idx);
    const st = loadPhoneState();
    const msg = (st.chats[ui.activeChatTarget] || [])[idx];
    if (!msg || !msg.imgPrompt) return;
    await runBusy('智绘姬正在接收她的私密照片...', async () => {
      const img = await genImageSafe(msg.imgPrompt, ui.activeChatTarget, '加密私聊图');
      msg.imgUrl = img.dataUrl;
      savePhoneState(st);
    });
    return;
  }
  if (act === 'chat-create-grp') {
    const name = (document.getElementById('dp-grp-name')?.value || '').trim() || '圣樱院秘密茶话群';
    const memRaw = (document.getElementById('dp-grp-members')?.value || '').trim();
    const members = memRaw.split(/[、,，\s]+/).filter(Boolean);
    if (members.length < 2) { showToast('请至少输入 2 位群成员姓名'); return; }
    const stealth = !!document.getElementById('dp-grp-stealth')?.checked;
    const st = loadPhoneState();
    const id = 'grp_' + Date.now();
    st.groups.push({ id, name, members, stealth, msgs: [] });
    savePhoneState(st);
    ui.activeGroupId = id;
    await renderScreen();
    return;
  }
  if (act === 'chat-open-grp') { ui.activeGroupId = el.dataset.id; await renderScreen(); return; }
  if (act === 'chat-send-grp') {
    const txt = (document.getElementById('dp-grp-input')?.value || '').trim();
    await runBusy('群成员正在热聊...', async () => { await sendGroupRound(ui.activeGroupId, txt); });
    return;
  }

  /* --- Forum & Vault Actions --- */
  if (act === 'forum-refresh') { await runBusy('刷新暗网匿名论坛热帖...', async () => { await refreshForumByAPI(); showToast('暗网热帖已刷新'); }); return; }
  if (act === 'forum-to-bounty') {
    const p = loadPhoneState().forumPosts[Number(el.dataset.idx)];
    if (!p || !p.可转悬赏) return;
    const b = p.可转悬赏;
    await writeMvuVars((d) => {
      d.暗网委托[`[论坛转单] ${p.标题}`] = {
        等级: b.等级 || 'B', 魔导阶级: b.魔导阶级 || '二阶魔导士', 完成难度: b.完成难度 || '★★★',
        来源: '暗网论坛转单', 目标: p.关联人物 || '匿名目标', 相关人员: [p.关联人物 || '匿名目标'],
        委托人: p.发帖人 || '论坛匿名金主', 类型: '论坛实时悬赏', 要求: b.要求 || p.正文,
        报酬: b.报酬 || '24暗网点 + 8声望', 期限: '5天', 状态: '进行中', 风险: '中', 违约惩罚: '扣10暗网点/-5声望'
      };
    });
    showToast('已一键转入「进行中委托」并同步正文 AI！');
    await renderScreen();
    return;
  }
  if (act === 'forum-img') {
    const st = loadPhoneState();
    const p = st.forumPosts[Number(el.dataset.idx)];
    if (!p) return;
    await runBusy('智绘姬正在生成偷拍附图...', async () => {
      const img = await genImageSafe(p.生图英文提示词 || '1girl, candid photo, stockings, anime style', p.关联人物 || '暗网偷拍', '论坛偷拍');
      p.imgUrl = img.dataUrl;
      savePhoneState(st);
    });
    return;
  }
  if (act === 'vault-sell') {
    const kind = el.dataset.kind;
    const pts = Number(el.dataset.pts) || 3;
    await writeMvuVars((d) => {
      d.主角.暗网点数 = (Number(d.主角.暗网点数) || 0) + pts;
      if (kind === 'semen') d.主角.本周暗网记录.精液样本已售 = (Number(d.主角.本周暗网记录.精液样本已售) || 0) + 1;
      if (kind === 'milk') d.主角.本周暗网记录.泌乳已售 = (Number(d.主角.本周暗网记录.泌乳已售) || 0) + 1;
    });
    showToast(`变现成功：+${pts} 暗网点！`);
    await renderScreen();
    return;
  }
  if (act === 'vault-del-img') { await removeVaultImg(el.dataset.id); showToast('已从画廊删除'); await renderScreen(); return; }

  /* --- Worldbook Studio Actions --- */
  if (act === 'wb-tab') { ui.loreTab = el.dataset.tab; await renderScreen(); return; }
  if (act === 'wb-rescan') {
    await runBusy('正在重新扫描所选世界书...', async () => {
      const res = await rescanBookSafe();
      const cnt = Object.values(res.builtin || {}).reduce((a, b) => a + b.length, 0);
      showToast(`扫描完成：已同步 ${cnt} 名内置角色与全套抽签库`);
    });
    return;
  }
  if (act === 'wb-preset') {
    const cfg = loadConfig();
    const list = await getBookEntriesList(cfg.selectedBook);
    const mode = el.dataset.mode;
    if (mode === 'none') cfg.selectedEntryUids = [];
    else if (mode === 'enabled') cfg.selectedEntryUids = list.filter(e => !e.disable).map(e => e.uid);
    else cfg.selectedEntryUids = list.filter(e => !e.disable && /暗网|抽签库|阶级|身材|世界观\/社会|职业/.test(e.comment)).map(e => e.uid);
    saveConfig(cfg);
    await renderScreen();
    return;
  }
  if (act === 'wb-chat-send') {
    const txt = (document.getElementById('dp-wb-chat-in')?.value || '').trim();
    if (!txt) return;
    await runBusy('世界书架构师思考中...', async () => { await sendLorebookChat(txt); });
    return;
  }
  if (act === 'wb-chat-clear') { const st = loadPhoneState(); st.loreChatHistory = []; savePhoneState(st); await renderScreen(); return; }
  if (act === 'wb-apply-ops') {
    const idx = Number(el.dataset.idx);
    const st = loadPhoneState();
    const msg = st.loreChatHistory[idx];
    const cfg = loadConfig();
    if (!msg || !Array.isArray(msg.ops) || !cfg.selectedBook) return;
    await runBusy('应用修改到世界书...', async () => {
      const logs = await applyOpsSafe(cfg.selectedBook, msg.ops);
      msg.applied = true;
      savePhoneState(st);
      showToast(`已写入世界书：${logs.join('；')}`);
    });
    return;
  }
  if (act === 'wb-undo') {
    await runBusy('正在撤销上次世界书改动...', async () => {
      const snap = await undoOpsSafe();
      showToast(`已回退世界书【${snap.bookName}】到修改前快照！`);
    });
    return;
  }
  if (act === 'wb-export') {
    const cfg = loadConfig();
    if (!cfg.selectedBook) { showToast('未选择世界书'); return; }
    await exportBookAsJson(cfg.selectedBook);
    showToast('已开始下载世界书 JSON');
    return;
  }
  if (act === 'dp-export-all') {
    const payload = { version: 1, exportedAt: new Date().toISOString(), config: { ...loadConfig(), apiKey: '' }, phoneState: loadPhoneState(), mvuDarknet: { 暗网委托: readMvuVars().stat_data.暗网委托, 暗网情报库: readMvuVars().stat_data.暗网情报库 } };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `sakurain_darkphone_backup_${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('已导出暗网手机全量备份（已脱敏 API Key）');
    return;
  }

  /* --- Settings & Prompt Workshop Actions --- */
  if (act === 'set-tab') { ui.setTab = el.dataset.tab; await renderScreen(); return; }
  if (act === 'set-api-mode') { const c = loadConfig(); c.apiMode = el.dataset.mode; saveConfig(c); await renderScreen(); return; }
  if (act === 'set-save-api') {
    const c = loadConfig();
    c.apiUrl = (document.getElementById('dp-api-url')?.value || '').trim();
    c.apiKey = (document.getElementById('dp-api-key')?.value || '').trim();
    c.apiModel = (document.getElementById('dp-api-model')?.value || '').trim();
    c.temperature = Number(document.getElementById('dp-api-temp')?.value) || 0.85;
    c.maxTokens = Number(document.getElementById('dp-api-max')?.value) || 2400;
    saveConfig(c);
    showToast('独立 API 配置已保存');
    return;
  }
  if (act === 'set-fetch-models') {
    const url = (document.getElementById('dp-api-url')?.value || '').trim();
    const key = (document.getElementById('dp-api-key')?.value || '').trim();
    await runBusy('拉取模型列表中...', async () => {
      ui.fetchedModels = await fetchModelsSafe(url, key);
      showToast(`成功拉取 ${ui.fetchedModels.length} 个模型，点击模型输入框选择`);
    });
    return;
  }
  if (act === 'set-test-api') {
    await handleAction({ dataset: { act: 'set-save-api' } });
    await runBusy('测试 API 连通性...', async () => {
      const rep = await runApiQuickTest();
      showToast(`连通正常：${rep.slice(0, 32)}`);
    });
    return;
  }
  if (act === 'set-save-img') {
    const c = loadConfig();
    c.chatu8Enabled = !!document.getElementById('dp-c8-on')?.checked;
    c.imgPrefix = document.getElementById('dp-img-pre')?.value || '';
    c.imgNegative = document.getElementById('dp-img-neg')?.value || '';
    saveConfig(c);
    showToast('智绘姬联动配置已保存');
    return;
  }
  if (act === 'set-save-prompt') {
    const k = el.dataset.key;
    const c = loadConfig();
    c.prompts[k] = document.getElementById('dp-prompt-editor')?.value || DEFAULT_PROMPTS[k];
    saveConfig(c);
    showToast('自定义提示词已保存');
    return;
  }
  if (act === 'set-reset-prompt') {
    const k = el.dataset.key;
    const c = loadConfig();
    c.prompts[k] = DEFAULT_PROMPTS[k];
    saveConfig(c);
    showToast('已恢复默认提示词');
    await renderScreen();
    return;
  }
}

function makeDraggable(el, onClickFallback, savePos = false) {
  if (!el) return;
  let dragging = false, moved = false, lastDragAt = 0, sx = 0, sy = 0, ox = 0, oy = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.closest && e.target.closest('button, input, select')) return;
    // On mobile phones, don't drag the fullscreen #dp-shell bar
    if (el.id === 'dp-drag-bar' && window.innerWidth <= 680) return;
    dragging = true; moved = false;
    const r = el.getBoundingClientRect();
    sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
    try { if (el.setPointerCapture) el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) moved = true;
    if (!moved) return;
    const target = el.id === 'dp-fab' ? el : document.getElementById('dp-shell');
    if (!target) return;
    const nx = Math.max(4, Math.min(window.innerWidth - (target.offsetWidth || 64) - 4, ox + dx));
    const ny = Math.max(4, Math.min(window.innerHeight - (target.offsetHeight || 44) - 4, oy + dy));
    target.style.left = nx + 'px';
    target.style.top = ny + 'px';
    target.style.right = 'auto';
    target.style.bottom = 'auto';
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (moved) {
      lastDragAt = Date.now();
      if (savePos) {
        const r = el.getBoundingClientRect();
        const c = loadConfig();
        c.fabPos = { left: r.left, top: r.top };
        saveConfig(c);
      }
    }
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', () => { dragging = false; });
  if (onClickFallback) {
    el.addEventListener('click', (e) => {
      if (Date.now() - lastDragAt < 280) return;
      e.stopPropagation();
      onClickFallback();
    });
  }
}

function injectSillyTavernNativeEntries() {
  // 1. SillyTavern Extensions Drawer Panel (#extensions_settings2 or #extensions_settings)
  try {
    const extHost = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (extHost && !document.getElementById('dp-st-ext-panel')) {
      const box = document.createElement('div');
      box.id = 'dp-st-ext-panel';
      box.className = 'inline-drawer';
      box.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
          <b>里·樱华暗网魔导手机 OS (v1.1.2)</b>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" style="padding:8px 4px">
          <div style="font-size:12px;opacity:0.85;margin-bottom:8px;line-height:1.5">
            《现代魔导学院》独立 API 暗网终端：含 10 款内置 App、MVU 双向同步、小白X只读记忆联动、智绘姬生图、世界书工坊与正文 &lt;darkmsg&gt; 收件箱。
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button type="button" id="dp-st-open-btn" class="menu_button" style="width:auto;padding:6px 14px">打开暗网魔导手机</button>
            <button type="button" id="dp-st-reset-fab-btn" class="menu_button" style="width:auto;padding:6px 12px">重置悬浮按钮位置</button>
          </div>
        </div>
      `;
      extHost.appendChild(box);
      box.querySelector('#dp-st-open-btn')?.addEventListener('click', () => window.SakurainDarkPhone.open('home'));
      box.querySelector('#dp-st-reset-fab-btn')?.addEventListener('click', () => {
        const c = loadConfig();
        delete c.fabPos;
        saveConfig(c);
        const f = document.getElementById('dp-fab');
        if (f) { f.style.left = 'auto'; f.style.bottom = 'auto'; f.style.right = '12px'; f.style.top = '66px'; }
        showToast('已重置右上角「暗网」悬浮按钮位置');
      });
    }
  } catch (e) { console.warn('[DarkPhone] ext panel inject failed:', e); }

  // 2. SillyTavern Magic Wand Extensions Menu (#extensionsMenu)
  try {
    const extMenu = document.getElementById('extensionsMenu');
    if (extMenu && !document.getElementById('dp-st-wand-item')) {
      const item = document.createElement('div');
      item.id = 'dp-st-wand-item';
      item.className = 'list-group-item flex-container flexGap5 interactable';
      item.tabIndex = 0;
      item.innerHTML = `<i class="fa-solid fa-mobile-screen-button"></i><span>里·樱华暗网魔导手机</span>`;
      item.addEventListener('click', () => window.SakurainDarkPhone.open('home'));
      extMenu.appendChild(item);
    }
  } catch (e) { console.warn('[DarkPhone] wand menu inject failed:', e); }
}

function mountDarkPhone() {
  if (!document.body) return;
  try {
    ensureDarkPhoneStyles();
    if (!document.getElementById('dp-fab')) {
      const cfg = loadConfig();
      const fab = document.createElement('div');
      fab.id = 'dp-fab';
      fab.title = '里·樱华暗网魔导手机 (点击打开 / 可拖动)';
      // Inline fallback styles ensure visibility even before external style.css finishes loading
      fab.style.cssText = 'position:fixed;right:12px;top:66px;z-index:99980;display:flex;align-items:center;justify-content:center;gap:5px;min-width:58px;height:42px;padding:0 11px;border-radius:999px;background:linear-gradient(135deg,#241538,#101222);color:#fbcfe8;border:1.5px solid rgba(244,114,182,0.75);font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.6)';
      fab.innerHTML = `${ico('phone')}<span>暗网</span><span id="dp-fab-badge"></span>`;
      if (cfg.fabPos && typeof cfg.fabPos.left === 'number' && typeof cfg.fabPos.top === 'number') {
        fab.style.left = Math.max(4, Math.min(window.innerWidth - 68, cfg.fabPos.left)) + 'px';
        fab.style.top = Math.max(4, Math.min(window.innerHeight - 50, cfg.fabPos.top)) + 'px';
        fab.style.right = 'auto'; fab.style.bottom = 'auto';
      }
      document.body.appendChild(fab);
      makeDraggable(fab, () => { ui.open = !ui.open; renderScreen(); }, true);
    }

    if (!document.getElementById('dp-shell')) {
      const shell = document.createElement('div');
      shell.id = 'dp-shell';
      shell.innerHTML = `
        <div class="dp-statusbar" id="dp-drag-bar">
          <div class="dp-status-left"><span>DarkPhone OS</span><span class="dp-notch-pill" id="dp-notch-pill"></span></div>
          <div class="dp-status-right">
            <button class="dp-icon-btn" data-act="toggle-wide" title="宽屏 / 手机视图切换">${ico('forum')}</button>
            <button class="dp-icon-btn" data-act="close-phone" title="收起手机">${ico('close')}</button>
          </div>
        </div>
        <div class="dp-appbar" id="dp-appbar" style="display:none"></div>
        <div class="dp-screen" id="dp-screen"></div>
        <div class="dp-dock">
          <button class="dp-dock-btn" data-act="open-app" data-app="home">${ico('home')}<span>桌面</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="bounty">${ico('bounty')}<span>悬赏</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="intel">${ico('intel')}<span>情报</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="lorebook">${ico('lorebook')}<span>世界书</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="settings">${ico('settings')}<span>设置</span></button>
        </div>
        <div id="dp-modal"></div>
        <div id="dp-toast"></div>
      `;
      document.body.appendChild(shell);
      makeDraggable(document.getElementById('dp-drag-bar'), null, false);

      shell.addEventListener('click', (e) => {
        const el = e.target.closest('[data-act]');
        if (el) handleAction(el);
      });

      shell.addEventListener('change', async (e) => {
        const t = e.target;
        if (t.id === 'dp-wb-select') {
          const c = loadConfig();
          c.selectedBook = t.value;
          c.selectedEntryUids = null;
          saveConfig(c);
          await renderScreen();
        } else if (t.id === 'dp-prompt-key') {
          ui.promptKey = t.value;
          await renderScreen();
        } else if (t.dataset.act === 'wb-toggle-uid') {
          const uid = Number(t.dataset.uid);
          const c = loadConfig();
          const list = await getBookEntriesList(c.selectedBook);
          const set = new Set(Array.isArray(c.selectedEntryUids)
            ? c.selectedEntryUids.map(Number)
            : list.filter(x => !x.disable && /暗网|抽签库|阶级|身材|世界观\/社会|职业/.test(x.comment)).map(x => x.uid));
          if (t.checked) set.add(uid); else set.delete(uid);
          c.selectedEntryUids = [...set];
          saveConfig(c);
          await renderScreen();
        } else if (t.id === 'dp-wb-import-file' && t.files?.[0]) {
          const c = loadConfig();
          if (!c.selectedBook) { showToast('请先选择目标世界书'); return; }
          const txt = await t.files[0].text();
          await runBusy('正在导入世界书 JSON...', async () => {
            const cnt = await importJsonIntoBook(c.selectedBook, JSON.parse(txt));
            showToast(`导入成功：已更新 ${cnt} 条世界书条目（支持撤销）`);
          });
        } else if (t.id === 'dp-import-all-file' && t.files?.[0]) {
          const obj = JSON.parse(await t.files[0].text());
          if (obj.config) { const prevKey = loadConfig().apiKey; saveConfig({ ...loadConfig(), ...obj.config, apiKey: prevKey || obj.config.apiKey || '' }); }
          if (obj.phoneState) savePhoneState(obj.phoneState);
          if (obj.mvuDarknet) {
            await writeMvuVars((d) => {
              if (obj.mvuDarknet.暗网委托) d.暗网委托 = obj.mvuDarknet.暗网委托;
              if (obj.mvuDarknet.暗网情报库) d.暗网情报库 = obj.mvuDarknet.暗网情报库;
            });
          }
          showToast('已恢复暗网手机全量数据包！');
          await renderScreen();
        }
      });

      shell.addEventListener('input', (e) => {
        if (e.target.id === 'dp-wb-search') {
          ui.loreSearch = e.target.value;
          clearTimeout(window.__dpSearchT);
          window.__dpSearchT = setTimeout(() => renderScreen(), 220);
        }
      });

      // Bind ST events once
      const ctx = getSTContext();
      const onChatEvent = () => {
        try {
          const added = harvestDarkmsgsFromChat();
          if (added > 0 && !ui.open) showToast(`暗网手机收到 ${added} 条来自正文的新消息`);
          renderScreen();
        } catch {}
      };
      if (ctx && ctx.eventSource && typeof ctx.eventSource.on === 'function') {
        ctx.eventSource.on('mag_variable_update_ended', () => { renderScreen(); });
        ctx.eventSource.on('CHAT_CHANGED', onChatEvent);
        ctx.eventSource.on('MESSAGE_RECEIVED', onChatEvent);
        ctx.eventSource.on('MESSAGE_UPDATED', onChatEvent);
        ctx.eventSource.on('APP_READY', () => { injectSillyTavernNativeEntries(); onChatEvent(); });
      }
      console.log('[Sakurain DarkPhone OS v1.1.1] Mounted successfully!');
    }

    injectSillyTavernNativeEntries();
    try { harvestDarkmsgsFromChat(); } catch {}
    renderScreen();
  } catch (err) {
    console.error('[Sakurain DarkPhone OS] Mount error:', err);
  }
}

// Register global launcher & postMessage listener IMMEDIATELY at module load (before DOM ready!)
window.SakurainDarkPhone = {
  open(app = 'home', target = '') {
    mountDarkPhone();
    ui.open = true;
    if (app) ui.app = app;
    if (app === 'chat' && target) {
      ui.chatMode = 'dm';
      ui.activeChatTarget = target;
    }
    try { harvestDarkmsgsFromChat(); } catch {}
    renderScreen();
  },
  close() { ui.open = false; renderScreen(); },
  refresh() { mountDarkPhone(); try { harvestDarkmsgsFromChat(); } catch {} renderScreen(); }
};

window.addEventListener('message', (ev) => {
  if (ev && ev.data && ev.data.type === 'SAKURAIN_OPEN_DARKPHONE') {
    window.SakurainDarkPhone.open(ev.data.app || 'home', ev.data.target || '');
  }
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountDarkPhone);
} else {
  mountDarkPhone();
}
// Retry injecting SillyTavern native drawer & wand menu after ST finishes async UI boot
if (typeof window.jQuery === 'function') {
  window.jQuery(() => { mountDarkPhone(); });
}
setTimeout(mountDarkPhone, 1500);
setTimeout(injectSillyTavernNativeEntries, 3500);
