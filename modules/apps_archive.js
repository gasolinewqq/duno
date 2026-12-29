// Unified Character Archive App — aggregates ALL character dossiers across MVU StatusBar, Bounties (+ related people), Intel, 6-Streamer Live Hall, and LittleWhiteBox, with Avatar/Photo Import & NAI v4.5 Prompt/Image generation

import { ico, esc } from './icons.js';
import { loadPhoneState, getCachedImageUrl, upsertCharacterArchive } from './storage.js';
import { readMvuVars } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';

export function avatarHtml(name, avatarId, sizeCls = '') {
  const url = getCachedImageUrl(avatarId);
  const ch = String(name || '?').trim().slice(0, 1);
  if (url) return `<div class="dp-av ${sizeCls}"><img src="${url}" alt="${esc(name)}"></div>`;
  return `<div class="dp-av ${sizeCls}">${esc(ch)}</div>`;
}

export function collectUnifiedCharacters() {
  const st = loadPhoneState();
  const sd = readMvuVars().stat_data;
  const lwb = readLittleWhiteBoxMemory();
  const map = new Map();

  const merge = (name, patch) => {
    const n = String(name || '').trim();
    if (!n) return;
    const prev = map.get(n) || { name: n, sources: [], photoIds: [] };
    const sources = new Set([...prev.sources, ...(patch.source ? [patch.source] : [])]);
    const photoIds = [...new Set([...(prev.photoIds || []), ...(patch.photoIds || [])])];
    map.set(n, { ...prev, ...patch, name: n, sources: [...sources], photoIds });
  };

  // 1. Saved characterArchive (bounty targets, related people, intel, live streamers)
  for (const [nm, rec] of Object.entries(st.characterArchive || {})) {
    if (!rec) continue;
    merge(nm, rec);
  }

  // 2. MVU 魔导士 (already met in story)
  for (const [nm, m] of Object.entries(sd.魔导士 || {})) {
    if (!m || typeof m !== 'object') continue;
    merge(nm, {
      source: 'MVU目标档案',
      rank: m.魔导阶级 || m.阶级 || '',
      role: m.身份 || m.职业 || '',
      body: m.身材 || (m.外观 && m.外观.身材) || '',
      will: m.意志等级 || '',
      personality: typeof m.性格 === 'string' ? m.性格 : '',
      favor: m.好感度 != null ? `好感 ${m.好感度} · 堕落 ${m.堕落度 || 0}` : ''
    });
  }

  // 3. MVU 暗网情报库
  for (const [nm, d] of Object.entries(sd.暗网情报库 || {})) {
    if (!d || typeof d !== 'object') continue;
    merge(nm, {
      source: '暗网情报库',
      rank: d.魔导阶级 || '',
      age: d.年龄 || '',
      role: d.具体职业 || d.职业类别 || '',
      raceLabel: d.血统人种 || '',
      body: d.身材体型 || '',
      will: d.意志等级 || '',
      personality: d.性格 || '',
      faceHair: d.五官肌发 || '',
      outfit: d.日常穿搭 || '',
      meiki5d: d.五维预备名器 || '',
      routine: `${d.偶遇地点 || ''}${d.常去原因 ? '｜' + d.常去原因 : ''}`,
      weakness: d.隐秘弱点与背景 || '',
      naiPrompt: d.生图英文提示词 || ''
    });
  }

  // 4. MVU 暗网委托 targets & related people
  for (const [, t] of Object.entries(sd.暗网委托 || {})) {
    if (!t || !t.目标) continue;
    const p = t.目标档案 || {};
    merge(t.目标, {
      source: `悬赏目标(${t.等级 || 'C'}级)`,
      rank: t.魔导阶级 || p.魔导阶级 || '',
      body: p.身材体型 || '',
      will: p.意志等级 || '',
      personality: p.性格 || '',
      faceHair: p.五官肌发 || '',
      outfit: p.日常穿搭 || '',
      meiki5d: p.五维预备名器 || '',
      weakness: p.隐秘弱点与背景 || '',
      naiPrompt: p.生图英文提示词 || ''
    });
    if (Array.isArray(t.相关人员档案)) {
      for (const rp of t.相关人员档案) {
        if (!rp || !rp.姓名) continue;
        merge(rp.姓名, {
          source: `悬赏关联(${t.目标})`,
          relation: `${t.目标}的${rp.关系 || '关联人物'}`,
          age: rp.年龄 || '',
          rank: rp.魔导阶级 || '',
          role: rp.身份职业 || '',
          faceHair: rp.外貌身材 || '',
          personality: rp.性格特点 || '',
          weakness: rp.隐秘弱点 || '',
          naiPrompt: rp.生图提示词 || ''
        });
      }
    }
  }

  // 5. LittleWhiteBox (小白X) read-only characters
  if (lwb && lwb.available && Array.isArray(lwb.characters)) {
    for (const c of lwb.characters) {
      if (!c || !c.name) continue;
      merge(c.name, {
        source: '小白X记忆',
        lwbNote: c.summary || c.relation || ''
      });
    }
  }

  return [...map.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function renderArchiveApp(ui) {
  const st = loadPhoneState();
  const list = collectUnifiedCharacters();
  const friendSet = new Set((st.friends || []).map(f => f.name));
  const selectedName = ui.archiveChar || '';

  if (selectedName) {
    const ch = list.find(x => x.name === selectedName) || { name: selectedName, sources: [], photoIds: [] };
    const isFriend = friendSet.has(ch.name);
    const photos = (ch.photoIds || []).map(id => ({ id, url: getCachedImageUrl(id) })).filter(x => x.url);
    return `
      <div class="dp-card accent">
        <div class="dp-row" style="align-items:flex-start;gap:12px">
          ${avatarHtml(ch.name, ch.avatarId, 'lg')}
          <div style="flex:1;min-width:0">
            <div class="dp-card-title" style="font-size:16px">${esc(ch.name)}</div>
            <div class="dp-row" style="gap:4px;margin-top:4px">
              ${ch.rank ? `<span class="dp-badge rose">${esc(ch.rank)}</span>` : ''}
              ${ch.body ? `<span class="dp-badge gold">${esc(ch.body)}</span>` : ''}
              ${ch.will ? `<span class="dp-badge violet">意志:${esc(ch.will)}</span>` : ''}
              ${(ch.sources || []).map(s => `<span class="dp-badge">${esc(s)}</span>`).join('')}
            </div>
            ${ch.favor ? `<div class="dp-sub" style="margin-top:4px;color:#fbcfe8">${esc(ch.favor)}</div>` : ''}
          </div>
        </div>

        <div class="dp-row" style="margin-top:11px">
          <button class="dp-btn sm" data-act="archive-back">${ico('back')}返回列表</button>
          <label class="dp-btn sm" style="cursor:pointer">${ico('camera')}导入头像<input type="file" accept="image/*" style="display:none" data-act="upload-char-avatar" data-name="${esc(ch.name)}"></label>
          <label class="dp-btn sm" style="cursor:pointer">${ico('image')}导入照片<input type="file" accept="image/*" style="display:none" data-act="upload-char-photo" data-name="${esc(ch.name)}"></label>
          <button class="dp-btn ${isFriend ? 'emerald' : 'primary'} sm" data-act="${isFriend ? 'chat-open-dm' : 'chat-quick-add'}" data-name="${esc(ch.name)}">
            ${isFriend ? `${ico('chat')}去微信私聊` : `${ico('userPlus')}加为微信好友`}
          </button>
          <button class="dp-btn gold sm" data-act="archive-gen-img" data-name="${esc(ch.name)}">${ico('spark')}NAI v4.5 生图</button>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">完整人物设定档案</div>
        <div class="dp-kv">
          ${ch.age ? `<div><b>年龄：</b>${esc(ch.age)}</div>` : ''}
          ${ch.role ? `<div><b>身份/职业：</b>${esc(ch.role)}</div>` : ''}
          ${ch.relation ? `<div><b>人物关系：</b>${esc(ch.relation)}</div>` : ''}
          ${ch.raceLabel ? `<div><b>人种血统：</b>${esc(ch.raceLabel)}</div>` : ''}
          ${ch.personality ? `<div><b>性格四维：</b>${esc(ch.personality)}</div>` : ''}
          ${ch.faceHair ? `<div><b>五官肌发：</b>${esc(ch.faceHair)}</div>` : ''}
          ${ch.outfit ? `<div><b>日常穿搭：</b>${esc(ch.outfit)}</div>` : ''}
          ${ch.meiki5d ? `<div><b>五维名器：</b>${esc(ch.meiki5d)}</div>` : ''}
          ${ch.routine ? `<div><b>出没与作息：</b>${esc(ch.routine)}</div>` : ''}
          ${ch.weakness ? `<div><b>隐秘弱点：</b>${esc(ch.weakness)}</div>` : ''}
          ${ch.lwbNote ? `<div><b>小白X记忆摘要：</b>${esc(ch.lwbNote)}</div>` : ''}
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-card-title">NovelAI Diffusion V4.5 (N5) 生图提示词</div>
          <button class="dp-btn sm" data-act="copy-text" data-text="${esc(ch.naiPrompt || '')}">复制词条</button>
        </div>
        <div class="dp-kv" style="font-family:monospace;font-size:11px;color:#bae6fd">${esc(ch.naiPrompt || '（暂未生成 NAI v4.5 提示词，点击上方按钮或刷新抽取自动生成）')}</div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">人物专属相册（${photos.length} 张）</div>
        ${photos.length === 0 ? `<div class="dp-sub">暂无照片，可点击上方「导入照片」从手机相册导入，或点「NAI v4.5 生图」</div>` : `
          <div class="dp-gallery-grid">
            ${photos.map(p => `<div class="dp-gallery-card"><img src="${p.url}" alt="${esc(ch.name)}"></div>`).join('')}
          </div>`}
      </div>
    `;
  }

  const filter = ui.archiveFilter || 'all';
  const q = String(ui.archiveSearch || '').trim().toLowerCase();
  const filtered = list.filter(ch => {
    if (q && !ch.name.toLowerCase().includes(q) && !String(ch.role || '').toLowerCase().includes(q) && !String(ch.sources.join(' ')).toLowerCase().includes(q)) return false;
    if (filter === 'mvu') return ch.sources.some(s => /MVU/.test(s));
    if (filter === 'bounty') return ch.sources.some(s => /悬赏/.test(s));
    if (filter === 'intel') return ch.sources.some(s => /情报/.test(s));
    if (filter === 'live') return ch.sources.some(s => /直播|主播/.test(s));
    if (filter === 'lwb') return ch.sources.some(s => /小白X/.test(s));
    return true;
  });

  const tabs = [
    ['all', `全部 (${list.length})`],
    ['mvu', 'MVU'],
    ['bounty', '悬赏'],
    ['intel', '情报'],
    ['live', '主播'],
    ['lwb', '小白X']
  ];

  return `
    <div class="dp-card accent">
      <div class="dp-card-title">统一人物档案库（共 ${list.length} 人）</div>
      <div class="dp-sub" style="margin:3px 0 9px">自动汇集悬赏目标、相关人员、机密情报、6位夜场主播、MVU状态栏与小白X全部人物设定；支持导入头像/照片与一键加微信好友</div>
      <input class="dp-input" id="dp-archive-search" placeholder="搜索姓名、身份、血统或来源..." value="${esc(ui.archiveSearch || '')}">
    </div>

    <div class="dp-tabs">
      ${tabs.map(([id, lb]) => `<button class="dp-tab ${filter === id ? 'active' : ''}" data-act="archive-filter" data-val="${id}">${lb}</button>`).join('')}
    </div>

    ${filtered.length === 0 ? `<div class="dp-empty">暂无匹配人物档案<br>在悬赏板刷任务、定制情报或刷新 6 位夜场主播后会自动收录于此</div>` : filtered.map(ch => `
      <div class="dp-card" style="cursor:pointer" data-act="archive-open-char" data-name="${esc(ch.name)}">
        <div class="dp-row" style="gap:11px;align-items:center">
          ${avatarHtml(ch.name, ch.avatarId)}
          <div style="flex:1;min-width:0">
            <div class="dp-row" style="justify-content:space-between;gap:6px">
              <div class="dp-card-title">${esc(ch.name)}</div>
              ${ch.rank ? `<span class="dp-badge rose">${esc(ch.rank)}</span>` : ''}
            </div>
            <div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ch.role || ch.relation || ch.body || ch.sources.join(' · '))}</div>
            <div class="dp-row" style="gap:4px;margin-top:4px">
              ${ch.sources.slice(0, 2).map(s => `<span class="dp-badge">${esc(s)}</span>`).join('')}
              ${friendSet.has(ch.name) ? `<span class="dp-badge emerald">已加微信</span>` : ''}
            </div>
          </div>
        </div>
      </div>`).join('')}
  `;
}

export function saveCharacterMedia(name, imgId, isAvatar = false) {
  const patch = isAvatar ? { avatarId: imgId, photoIds: [imgId] } : { photoIds: [imgId] };
  return upsertCharacterArchive({ name, ...patch });
}
