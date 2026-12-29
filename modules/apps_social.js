// Apps 5-8: Nightclub Darknet Live Stream, Encrypted Private/Group Chat (+ CAD Toy Remote), Darknet Forum, Trophy Gallery & Cashout

import { ico, esc } from './icons.js';
import { loadConfig, loadPhoneState, savePhoneState, listGalleryImages, deleteGalleryImage } from './storage.js';
import { readMvuVars, writeMvuVars, getRates } from './mvu.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { generateViaChatu8 } from './chatu8.js';
import { refreshParsedWorldbook, pick, rollFullSkeleton } from './worldbook.js';
import { readLittleWhiteBoxMemory, buildCharacterMemoryContext } from './lwb.js';

/* ==================== APP 5: 暗网夜场直播 ==================== */
export function renderLiveApp(ctxUi) {
  const st = loadPhoneState();
  const sd = readMvuVars().stat_data;
  const active = st.liveRooms.find(r => r.id === st.activeRoomId) || st.liveRooms[0];

  if (active && ctxUi.liveView === 'room') {
    return `
      <div class="dp-card" style="border-color:rgba(244,114,182,0.48)">
        <div class="dp-card-head">
          <div class="dp-row">
            <button class="dp-btn sm" data-act="live-back">${ico('back')}大厅</button>
            <strong style="font-size:13px">${esc(active.title)}</strong>
          </div>
          <span class="dp-badge rose">${ico('live')}LIVE · ${active.viewers || 1280}人</span>
        </div>
        <div class="dp-row" style="margin-bottom:6px">
          <span class="dp-badge sakura">主播：${esc(active.hostName)}</span>
          <span class="dp-badge cyan">${esc(active.rank || '二阶魔导士')}</span>
          <span class="dp-badge gold">私密连麦度 ${active.intimacy || 0}/100</span>
        </div>
        <div style="font-size:11px;color:var(--dp-text-2);margin-bottom:7px">${esc(active.profileSummary || '')}</div>
        ${active.lastImgUrl ? `<div class="dp-img-frame"><img src="${active.lastImgUrl}" data-act="zoom-img" /></div>` : ''}
        <div style="font-size:12px;line-height:1.65;color:var(--dp-text-0);margin:9px 0;padding:9px;border-radius:10px;background:rgba(9,10,18,0.65);border:1px solid rgba(255,255,255,0.08)">${esc(active.scene || '灯光微暗的加密直播间内，戴着半脸蕾丝眼罩的主播正缓缓调整丝袜腿环……')}</div>
        <div class="dp-card-title" style="margin-bottom:5px;font-size:11.5px">实时暗网弹幕</div>
        <div class="dp-chat-box" style="max-height:150px">
          ${(active.danmaku || []).map(d => `<div class="dp-kv"><span class="dp-kv-k" style="color:var(--dp-gold)">${esc(d.用户 || '匿名')}</span><span class="dp-kv-v">${esc(d.内容 || '')}${d.打赏 ? ` <span class="dp-badge rose">${esc(d.打赏)}</span>` : ''}</span></div>`).join('')}
        </div>
        <div class="dp-row" style="margin-top:9px">
          <button class="dp-btn gold sm" data-act="live-gift" data-cost="3" data-gift="玫瑰束(3点)" ${ctxUi.busy ? 'disabled' : ''}>刷玫瑰 · 3点</button>
          <button class="dp-btn primary sm" data-act="live-gift" data-cost="10" data-gift="暗频震动打赏(10点)" ${ctxUi.busy ? 'disabled' : ''}>暗频打赏 · 10点</button>
          <button class="dp-btn sm" data-act="live-gen-img" ${ctxUi.busy ? 'disabled' : ''}>${ico('image')}直播截图</button>
          <button class="dp-btn sm" data-act="live-to-intel">${ico('intel')}收入情报库</button>
        </div>
        <div class="dp-row" style="margin-top:7px">
          <input class="dp-input" id="dp-live-cmd" style="flex:1" placeholder="发弹幕 / 点播丝袜展示 / 约私密连麦..." />
          <button class="dp-btn primary sm" data-act="live-send" ${ctxUi.busy ? 'disabled' : ''}>${ico('send')}发送</button>
        </div>
      </div>`;
  }

  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('live')}里·樱华深夜暗网直播大厅</span>
        <span class="dp-badge sakura">余额 ${sd.主角.暗网点数} 点</span>
      </div>
      <div class="dp-row">
        <button class="dp-btn primary sm" data-act="live-refresh" ${ctxUi.busy ? 'disabled' : ''}>${ico('spark')}刷出 3 位夜场加密主播</button>
      </div>
      <div style="font-size:10.5px;color:var(--dp-text-2);margin-top:6px">戴眼罩名门女主播、丝足女王、熟妇私房播间；打赏满进度可解锁私密连麦并一键收录进情报库！</div>
    </div>
    ${st.liveRooms.length ? st.liveRooms.map(r => `
      <div class="dp-card">
        <div class="dp-card-head">
          <strong>${esc(r.title)}</strong>
          <span class="dp-badge rose">${ico('live')}${r.viewers || 900}观看</span>
        </div>
        <div class="dp-row" style="margin-bottom:5px">
          <span class="dp-badge sakura">${esc(r.hostName)}</span>
          <span class="dp-badge cyan">${esc(r.rank)}</span>
          <span class="dp-badge">${esc(r.body)}</span>
        </div>
        <div style="font-size:11.5px;color:var(--dp-text-2);margin-bottom:8px">${esc(r.profileSummary)}</div>
        <button class="dp-btn primary sm" data-act="live-enter" data-id="${esc(r.id)}">进入加密直播间 ›</button>
      </div>`).join('') : '<div class="dp-empty">当前大厅无直播间，点击上方按钮刷出深夜暗网女主播。</div>'}
  `;
}

export async function refreshLiveRooms() {
  const parsed = await refreshParsedWorldbook(false);
  const sd = readMvuVars().stat_data;
  const { maxRankLv } = getRates(sd.主角.暗网声望);
  const rankNames = ['未入阶·见习', '一阶魔导士', '二阶魔导士', '三阶魔导士', '四阶魔导士', '五阶圣域魔导士'];
  const themes = ['【眼罩黑丝高跟·暗频远程互动】', '【熟妇深V丝缎·午夜精油独享】', '【高岭女神私密更衣·不露脸ASMR】', '【兔女郎荷官下播后台·微醺失态】'];
  const rooms = [];
  for (let i = 0; i < 3; i++) {
    const sk = rollFullSkeleton(parsed.pools);
    const rk = rankNames[Math.min(maxRankLv, Math.floor(Math.random() * (maxRankLv + 1)))];
    rooms.push({
      id: 'room_' + Date.now() + '_' + i,
      hostName: sk.name,
      title: `${pick(themes)} ${sk.name}的加密暗房`,
      rank: rk,
      body: sk.body,
      will: sk.will,
      skeleton: sk,
      profileSummary: `${sk.body} ｜ ${sk.personality} ｜ ${sk.outfit}`,
      viewers: 680 + Math.floor(Math.random() * 2400),
      intimacy: 15,
      scene: `幽暗绯樱霓虹映照着镜头，【${sk.name}】戴着半遮面的真丝眼罩，身着${sk.outfit}，正慵懒倚在天鹅绒贵妃椅上向镜头展示油亮丝袜与长手套……`,
      danmaku: [
        { 用户: '黑金大户09', 内容: '这双油亮丝袜和身材比例太绝了，今天加码点播！', 打赏: '5点' },
        { 用户: '匿名窥视者', 内容: '听说她白天还是体面的魔导士，反差感拉满', 打赏: '' }
      ],
      lastPrompt: '1girl, solo, lace eye mask, glossy stockings, long gloves, dim neon bedroom livestream, anime style',
      lastImgUrl: ''
    });
  }
  const st = loadPhoneState();
  st.liveRooms = rooms;
  st.activeRoomId = rooms[0].id;
  savePhoneState(st);
}

export async function interactLiveRoom(roomId, actionText, giftCost = 0) {
  const st = loadPhoneState();
  const room = st.liveRooms.find(r => r.id === roomId);
  if (!room) throw new Error('直播间不存在');
  if (giftCost > 0) {
    const sd = readMvuVars().stat_data;
    if ((Number(sd.主角.暗网点数) || 0) < giftCost) throw new Error(`暗网点数不足（需 ${giftCost} 点）`);
    await writeMvuVars((d) => { d.主角.暗网点数 = Math.max(0, (Number(d.主角.暗网点数) || 0) - giftCost); });
  }
  const cfg = loadConfig();
  const raw = await callDarknetLLM([
    { role: 'system', content: cfg.prompts.live },
    { role: 'user', content: `主播档案：${room.hostName}（${room.rank} / ${room.body} / 意志:${room.will}）\n设定：${room.profileSummary}\n当前画面：${room.scene}\n玩家操作：${actionText}` }
  ]);
  const obj = extractJsonBlock(raw) || {};
  room.scene = obj.画面描写 || raw;
  if (Array.isArray(obj.弹幕)) room.danmaku = [...(room.danmaku || []).slice(-6), ...obj.弹幕];
  room.intimacy = Math.min(100, (room.intimacy || 0) + (Number(obj.亲密进度增量) || (giftCost > 0 ? 18 : 6)));
  if (obj.生图英文提示词) room.lastPrompt = obj.生图英文提示词;
  savePhoneState(st);
  return room;
}

/* ==================== APP 6: 加密密聊 & 秘密群聊 (+ CAD 遥控 + 小白X自动感知 + 正文<darkmsg>自动收件) ==================== */
export function renderChatApp(ctxUi) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const lwb = readLittleWhiteBoxMemory();

  // Auto-merge contacts from 4 sources: MVU 魔导士 + 暗网情报库 + 小白X人物名册 + 已有/正文收件对话
  const mvuSet = new Set(Object.keys(sd.魔导士 || {}));
  const intelSet = new Set(Object.keys(sd.暗网情报库 || {}));
  const lwbSet = new Set(lwb.characters.map(c => c.name));
  const contacts = [...new Set([
    ...Object.keys(st.chats || {}),
    ...mvuSet,
    ...intelSet,
    ...lwbSet
  ])];
  const mode = ctxUi.chatMode || 'dm'; // 'dm' | 'group'

  if (mode === 'dm' && ctxUi.activeChatTarget) {
    const target = ctxUi.activeChatTarget;
    const msgs = st.chats[target] || [];
    return `
      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-row">
            <button class="dp-btn sm" data-act="chat-back">${ico('back')}通讯录</button>
            <strong>${esc(target)}</strong>
          </div>
          <span class="dp-badge violet">端到端加密</span>
        </div>
        <div class="dp-row" style="margin-bottom:8px">
          <button class="dp-btn sm sakura" data-act="chat-cad" data-lv="低频挑逗(3档)" ${ctxUi.busy ? 'disabled' : ''}>${ico('pulse')}CAD跳蛋3档</button>
          <button class="dp-btn sm danger" data-act="chat-cad" data-lv="极限狂震(12档·公开失禁)" ${ctxUi.busy ? 'disabled' : ''}>${ico('pulse')}CAD狂震12档</button>
          <button class="dp-btn sm" data-act="chat-sync-last" title="把最新一条密聊摘要推送给正文 AI">同步正文</button>
        </div>
        <div class="dp-chat-box">
          ${msgs.length ? msgs.map((m, i) => `
            <div class="dp-msg ${m.role === 'user' ? 'user' : 'ai'}">
              ${m.role !== 'user' ? `<div class="dp-msg-sender">${esc(m.sender || target)}</div>` : ''}
              <div>${esc(m.text)}</div>
              ${m.action ? `<div style="font-size:10.5px;color:var(--dp-sakura);margin-top:4px;font-style:italic">（${esc(m.action)}）</div>` : ''}
              ${m.imgUrl ? `<div class="dp-img-frame"><img src="${m.imgUrl}" data-act="zoom-img" /></div>` : ''}
              ${m.imgPrompt && !m.imgUrl ? `<button class="dp-btn sm" style="margin-top:6px" data-act="chat-gen-img" data-idx="${i}">${ico('image')}点开查看她发来的私密图</button>` : ''}
            </div>`).join('') : '<div class="dp-empty">发送匿名密聊、勒索指令或直接远程触发她的 CAD 暗频玩具……</div>'}
        </div>
        <div class="dp-row" style="margin-top:8px">
          <input class="dp-input" id="dp-chat-input" style="flex:1" placeholder="输入加密消息（或要求她发丝袜自拍）..." />
          <button class="dp-btn primary sm" data-act="chat-send-dm" ${ctxUi.busy ? 'disabled' : ''}>${ico('send')}</button>
        </div>
      </div>`;
  }

  if (mode === 'group' && ctxUi.activeGroupId) {
    const grp = st.groups.find(g => g.id === ctxUi.activeGroupId);
    if (grp) {
      return `
        <div class="dp-card">
          <div class="dp-card-head">
            <div class="dp-row">
              <button class="dp-btn sm" data-act="chat-back">${ico('back')}群聊</button>
              <strong>${esc(grp.name)}</strong>
            </div>
            <span class="dp-badge ${grp.stealth ? 'violet' : 'cyan'}">${grp.stealth ? '偷窥模式·我不进群' : `${grp.members.length}人秘密群`}</span>
          </div>
          <div style="font-size:11px;color:var(--dp-text-2);margin-bottom:7px">成员：${esc(grp.members.join('、'))}</div>
          <div class="dp-chat-box">
            ${(grp.msgs || []).map(m => `
              <div class="dp-msg ${m.role === 'user' ? 'user' : 'ai'}">
                <div class="dp-msg-sender">${esc(m.sender)}</div>
                <div>${esc(m.text)}</div>
                ${m.action ? `<div style="font-size:10.5px;color:var(--dp-sakura);margin-top:3px">（${esc(m.action)}）</div>` : ''}
              </div>`).join('') || '<div class="dp-empty">点击下方「让她们聊一轮」或发消息引爆群聊话题。</div>'}
          </div>
          <div class="dp-row" style="margin-top:8px">
            <input class="dp-input" id="dp-grp-input" style="flex:1" placeholder="${grp.stealth ? '输入幕后话题方向（偷窥不发言）...' : '在秘密群内发言...'}" />
            <button class="dp-btn primary sm" data-act="chat-send-grp" ${ctxUi.busy ? 'disabled' : ''}>${ico('send')}${grp.stealth ? '窥屏一轮' : '发送'}</button>
          </div>
        </div>`;
    }
  }

  return `
    <div class="dp-tabs">
      <button class="dp-tab ${mode === 'dm' ? 'active' : ''}" data-act="chat-mode" data-mode="dm">好友私聊 (${contacts.length})</button>
      <button class="dp-tab ${mode === 'group' ? 'active' : ''}" data-act="chat-mode" data-mode="group">秘密群聊 (${st.groups.length})</button>
    </div>
    ${mode === 'dm' ? `
      <div class="dp-card" style="padding:9px 11px">
        <div class="dp-card-head" style="margin-bottom:6px">
          <span class="dp-badge ${lwb.connected ? 'emerald' : 'cyan'}">${ico('pulse')}${lwb.connected ? `小白X已只读联动 · 人物${lwb.characters.length} / 事件${lwb.events.length} / 事实${lwb.facts.length}` : '自动感知 MVU + 正文 <darkmsg>（小白X总结就绪后自动接管长期记忆）'}</span>
        </div>
        <div class="dp-row">
          <input class="dp-input" id="dp-new-dm-name" style="flex:1" placeholder="添加任意角色姓名开始加密私聊..." />
          <button class="dp-btn primary sm" data-act="chat-add-dm">${ico('plus')}开聊</button>
        </div>
      </div>
      ${contacts.length ? contacts.map(c => {
        const last = (st.chats[c] || []).slice(-1)[0];
        const srcBadge = mvuSet.has(c) ? '<span class="dp-badge sakura">MVU建档</span>'
          : intelSet.has(c) ? '<span class="dp-badge gold">暗网情报</span>'
          : lwbSet.has(c) ? '<span class="dp-badge emerald">小白X识别</span>'
          : '<span class="dp-badge cyan">正文收件</span>';
        return `
        <div class="dp-card" style="cursor:pointer" data-act="chat-open-dm" data-name="${esc(c)}">
          <div class="dp-card-head" style="margin-bottom:2px">
            <div class="dp-row">${ico('user')}<strong>${esc(c)}</strong>${srcBadge}</div>
            <span class="dp-badge">${(st.chats[c] || []).length} 条</span>
          </div>
          <div style="font-size:11px;color:var(--dp-text-2)">${esc(last ? last.text.slice(0, 48) : '点击进入加密私聊 / CAD 遥控')}</div>
        </div>`;
      }).join('') : '<div class="dp-empty">通讯录暂无好友，请先建档、买情报、开启小白X剧情总结或在上方输入姓名。</div>'}
    ` : `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:7px">${ico('plus')}新建秘密群聊 / 名门太太偷窥群</div>
        <input class="dp-input" id="dp-grp-name" placeholder="群名（如：圣樱院名门茶话暗群）" style="margin-bottom:6px" />
        <input class="dp-input" id="dp-grp-members" placeholder="成员姓名，用中文顿号或逗号隔开（如：白川织绘、桐岛静江）" style="margin-bottom:6px" />
        <div class="dp-row" style="justify-content:space-between">
          <label style="font-size:11.5px;display:inline-flex;align-items:center;gap:5px"><input type="checkbox" id="dp-grp-stealth" /> 我不进群（纯偷窥她们私下互聊）</label>
          <button class="dp-btn primary sm" data-act="chat-create-grp">建群</button>
        </div>
      </div>
      ${st.groups.map(g => `
        <div class="dp-card" style="cursor:pointer" data-act="chat-open-grp" data-id="${esc(g.id)}">
          <div class="dp-card-head" style="margin-bottom:3px">
            <strong>${esc(g.name)}</strong>
            <span class="dp-badge ${g.stealth ? 'violet' : 'cyan'}">${g.stealth ? '我不进群偷窥' : `${g.members.length}人`}</span>
          </div>
          <div style="font-size:11px;color:var(--dp-text-2)">${esc(g.members.join('、'))}</div>
        </div>`).join('')}
    `}
  `;
}

export async function sendEncryptedDM(target, text, isCadRemote = false) {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  if (!st.chats[target]) st.chats[target] = [];
  st.chats[target].push({ role: 'user', sender: '我', text: isCadRemote ? `[远程触发 CAD 暗频玩具：${text}]` : text });
  savePhoneState(st);

  const info = (sd.魔导士 && sd.魔导士[target]) || (sd.暗网情报库 && sd.暗网情报库[target]) || {};
  const memCtx = buildCharacterMemoryContext(target, 1600);
  const recent = st.chats[target].slice(-8).map(m => `${m.sender}: ${m.text}`).join('\n');
  const cfg = loadConfig();
  const raw = await callDarknetLLM([
    { role: 'system', content: cfg.prompts.chat },
    { role: 'user', content: `目标角色：${target}\n角色档案摘要：${JSON.stringify(info).slice(0, 1400)}${memCtx ? `\n\n${memCtx}` : ''}\n\n近期密聊记录：\n${recent}\n请生成她的即时加密回复 JSON（若为外籍/混血角色，平时讲中文，高潮失控仅允许1~3词常见外语感叹+中文直译）。` }
  ]);
  const obj = extractJsonBlock(raw) || {};
  const replies = Array.isArray(obj.回复列表) && obj.回复列表.length ? obj.回复列表 : [{ 发言人: target, 内容: raw, 附带动作: '', 发图英文提示词: '' }];
  for (const r of replies) {
    st.chats[target].push({ role: 'ai', sender: r.发言人 || target, text: r.内容 || '', action: r.附带动作 || '', imgPrompt: r.发图英文提示词 || '', imgUrl: '' });
  }
  if (obj.正文同步摘要) st.lastChatSyncNote = `[加密私聊·${target}] ${obj.正文同步摘要}`;
  savePhoneState(st);
}

export async function sendGroupRound(groupId, promptText) {
  const st = loadPhoneState();
  const grp = st.groups.find(g => g.id === groupId);
  if (!grp) throw new Error('群聊不存在');
  if (!grp.stealth && promptText) {
    grp.msgs.push({ role: 'user', sender: '我', text: promptText });
  }
  const recent = (grp.msgs || []).slice(-10).map(m => `${m.sender}: ${m.text}`).join('\n');
  const memCtx = buildCharacterMemoryContext(grp.members[0] || '', 1200);
  const cfg = loadConfig();
  const raw = await callDarknetLLM([
    { role: 'system', content: cfg.prompts.chat },
    { role: 'user', content: `秘密群聊【${grp.name}】｜成员：${grp.members.join('、')}｜模式：${grp.stealth ? '玩家不在群内，纯粹偷窥她们私下互相聊天/攀比/泄密' : '玩家在群内发言'}\n${promptText ? `本轮话题/输入：${promptText}\n` : ''}${memCtx ? `${memCtx}\n\n` : ''}历史记录：\n${recent}\n请让群内 2~4 位成员自然互动一轮，返回回复列表 JSON。` }
  ]);
  const obj = extractJsonBlock(raw) || {};
  const replies = Array.isArray(obj.回复列表) && obj.回复列表.length ? obj.回复列表 : [{ 发言人: grp.members[0] || '群成员', 内容: raw }];
  for (const r of replies) grp.msgs.push({ role: 'ai', sender: r.发言人 || '成员', text: r.内容 || '', action: r.附带动作 || '' });
  savePhoneState(st);
}

/* ==================== APP 7: 暗网匿名论坛 ==================== */
export function renderForumApp(ctxUi) {
  const st = loadPhoneState();
  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('forum')}樱华里板 · 暗网匿名偷拍与悬赏论坛</span>
        <button class="dp-btn primary sm" data-act="forum-refresh" ${ctxUi.busy ? 'disabled' : ''}>${ico('spark')}API 刷一批热帖</button>
      </div>
      <div style="font-size:10.5px;color:var(--dp-text-2)">实时生成偷拍泄密贴、悬赏加价竞标贴、名门秘闻贴；支持智绘姬出贴图 & 一键把悬赏贴转为正式委托！</div>
    </div>
    ${st.forumPosts.length ? st.forumPosts.map((p, idx) => `
      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-row">
            <span class="dp-badge rose">${esc(p.板块 || '暗网热帖')}</span>
            <strong style="font-size:12.5px">${esc(p.标题)}</strong>
          </div>
          <span style="font-size:10.5px;color:var(--dp-text-2)">by ${esc(p.发帖人 || '匿名')}</span>
        </div>
        <div style="font-size:11.5px;line-height:1.6;color:var(--dp-text-1);margin-bottom:7px">${esc(p.正文)}</div>
        ${p.imgUrl ? `<div class="dp-img-frame"><img src="${p.imgUrl}" data-act="zoom-img" /></div>` : ''}
        ${Array.isArray(p.热评) && p.热评.length ? `<div style="margin-top:7px;padding:7px 9px;border-radius:9px;background:rgba(9,10,18,0.58);font-size:11px;color:var(--dp-text-2)">${p.热评.map(c => `<div style="padding:2px 0">${esc(c)}</div>`).join('')}</div>` : ''}
        <div class="dp-row" style="margin-top:8px">
          ${p.可转悬赏 ? `<button class="dp-btn primary sm" data-act="forum-to-bounty" data-idx="${idx}">${ico('bounty')}一键转接此悬赏</button>` : ''}
          <button class="dp-btn sm" data-act="forum-img" data-idx="${idx}">${ico('image')}智绘姬出偷拍附图</button>
        </div>
      </div>`).join('') : '<div class="dp-empty">点击「API 刷一批热帖」逛一逛里·樱华暗网匿名论坛。</div>'}
  `;
}

export async function refreshForumByAPI() {
  const sd = readMvuVars().stat_data;
  const cfg = loadConfig();
  const known = [...Object.keys(sd.魔导士 || {}).slice(0, 6), ...Object.keys(sd.暗网情报库 || {}).slice(0, 4)];
  const raw = await callDarknetLLM([
    { role: 'system', content: cfg.prompts.forum },
    { role: 'user', content: `主角当前暗网声望：${sd.主角.暗网声望}｜当前已知关联角色：${known.join('、') || '圣樱院高阶名门与校外熟妇'}。请生成 3 条最新暗网论坛热帖 JSON。` }
  ]);
  const obj = extractJsonBlock(raw);
  const posts = (obj && Array.isArray(obj.帖子) && obj.帖子.length) ? obj.帖子 : [];
  if (!posts.length) throw new Error('未能解析论坛热帖 JSON');
  const st = loadPhoneState();
  st.forumPosts = posts.map(p => ({ ...p, imgUrl: '' }));
  savePhoneState(st);
}

/* ==================== APP 8: 战绩画廊 & 特产批量变现 ==================== */
export async function renderVaultApp() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const rec = sd.主角.本周暗网记录 || {};
  const imgs = await listGalleryImages();
  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('vault')}特产一键变现（直接结算暗网点）</span>
        <span class="dp-badge gold">余额 ${sd.主角.暗网点数} 点</span>
      </div>
      <div class="dp-row">
        <button class="dp-btn sm primary" data-act="vault-sell" data-kind="panty" data-pts="3">原味私物 +3点</button>
        <button class="dp-btn sm cyan" data-act="vault-sell" data-kind="semen" data-pts="4" ${(Number(rec.精液样本已售) || 0) >= 2 ? 'disabled' : ''}>精液试管 +4点 (${Number(rec.精液样本已售) || 0}/2)</button>
        <button class="dp-btn sm sakura" data-act="vault-sell" data-kind="milk" data-pts="8" ${(Number(rec.泌乳已售) || 0) >= 3 ? 'disabled' : ''}>核心鲜乳 +8点 (${Number(rec.泌乳已售) || 0}/3)</button>
        <button class="dp-btn sm gold" data-act="vault-sell" data-kind="photo" data-pts="8">外溢床照 +8点</button>
      </div>
    </div>

    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('image')}智绘姬生图藏品画廊 (${imgs.length} 张 · IndexedDB 本地缓存)</span>
      </div>
      ${imgs.length ? `<div class="dp-grid-2">${imgs.map(im => `
        <div style="border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,0.1);background:rgba(9,10,18,0.7)">
          <img src="${im.dataUrl}" style="width:100%;height:130px;object-fit:cover;display:block;cursor:pointer" data-act="zoom-img" />
          <div style="padding:6px 7px;display:flex;justify-content:space-between;align-items:center;gap:4px">
            <span style="font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(im.target)} · ${esc(im.tag)}</span>
            <button class="dp-btn danger sm" data-act="vault-del-img" data-id="${esc(im.id)}">${ico('trash')}</button>
          </div>
        </div>`).join('')}</div>` : '<div class="dp-empty">暂未生成图片。在情报档案、悬赏、直播间、论坛点击「智绘姬生图」即可自动收藏于此。</div>'}
    </div>

    <div class="dp-card">
      <div class="dp-card-title" style="margin-bottom:6px">${ico('crown')}历史完成战绩 (${st.historyLog.length})</div>
      ${st.historyLog.length ? st.historyLog.slice(-12).reverse().map(h => `<div class="dp-kv"><span class="dp-kv-k">${esc(h.date || '')}</span><span class="dp-kv-v">${esc(h.text)}</span></div>`).join('') : '<div style="font-size:11.5px;color:var(--dp-text-2)">暂无交单记录。</div>'}
    </div>
  `;
}

export async function removeVaultImg(id) {
  await deleteGalleryImage(id);
}

export async function genImageSafe(prompt, target, tag) {
  return await generateViaChatu8(prompt, { target, tag });
}
