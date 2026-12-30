// Unified Character Archive App — MVU StatusBar Priority #1 + Worldbook Character Entry Extraction + Bounties/Intel/Live/LWB, Avatar/Photo Import & One-Click YAML Mother-Sow Rewrite

import { ico, esc } from './icons.js';
import { loadConfig, loadPhoneState, savePhoneState, getCachedImageUrl, upsertCharacterArchive } from './storage.js';
import { readMvuVars, writeMvuVars } from './mvu.js';
import { readLittleWhiteBoxMemory, getCharacterLwbMemory } from './lwb.js';
import { scanWorldbookCharacters, applyWorldbookOps, applyRaceWeightsToPrompt, findCrossoverCharTag, buildCharacterNaiFromWorldbook, ensureCrossoverTagInPrompt } from './worldbook.js';
import { callDarknetLLM } from './llm.js';
import { renderPromptLabHtml } from './presets_library.js';

let _wbCharListCache = [];

export async function preloadWorldbookCharacters(force = false) {
  try {
    _wbCharListCache = await scanWorldbookCharacters(force);
  } catch (e) {
    console.warn('[DarkPhone] scanWorldbookCharacters failed:', e);
  }
  return _wbCharListCache;
}

export function matchesArchiveTriState(ch, triMap = {}) {
  const cls = classifyCharacter(ch);
  const hasImg = !!(ch.avatarId || (ch.photoIds && ch.photoIds.length));
  const checks = {
    mvu: cls.mvu,
    crossover: cls.crossover,
    hasImg,
    noImg: !hasImg,
    hs: cls.hs,
    uni: cls.uni,
    adult: cls.adult
  };
  for (const [k, state] of Object.entries(triMap || {})) {
    if (!state || state === 'off') continue;
    const hit = !!checks[k];
    if (state === 'include' && !hit) return false;
    if (state === 'exclude' && hit) return false;
  }
  return true;
}

export function batchRefreshCharacterNaiPrompts(targetChars = []) {
  const list = targetChars.length ? targetChars : collectUnifiedCharacters();
  const st = loadPhoneState();
  let updated = 0;
  for (const ch of list) {
    if (!ch || !ch.name) continue;
    const base = ch.naiPrompt || buildCharacterNaiFromWorldbook(ch);
    const fixed = ensureCrossoverTagInPrompt(
      applyRaceWeightsToPrompt(base, `${ch.raceLabel || ''} ${ch.faceHair || ''}`, ch.name),
      ch.name
    );
    const prev = st.characterArchive[ch.name] || { name: ch.name, photoIds: [] };
    if (prev.naiPrompt !== fixed) {
      st.characterArchive[ch.name] = { ...prev, name: ch.name, naiPrompt: fixed, updatedAt: Date.now() };
      updated++;
    }
  }
  savePhoneState(st);
  return updated;
}

export function avatarHtml(name, avatarId, sizeCls = '') {
  const url = getCachedImageUrl(avatarId);
  const ch = String(name || '?').trim().slice(0, 1);
  if (url) return `<div class="dp-av ${sizeCls}"><img src="${url}" alt="${esc(name)}"></div>`;
  return `<div class="dp-av ${sizeCls}">${esc(ch)}</div>`;
}

function summarizeMvuRecord(m) {
  if (!m || typeof m !== 'object') return '';
  const skip = new Set(['魔导阶级', '阶级', '身份', '职业', '身材', '意志等级', '好感度', '堕落度']);
  const pairs = [];
  for (const [k, v] of Object.entries(m)) {
    if (skip.has(k) || v == null || v === '') continue;
    const val = typeof v === 'object' ? JSON.stringify(v).slice(0, 60) : String(v);
    pairs.push(`${k}:${val}`);
    if (pairs.length >= 6) break;
  }
  return pairs.join(' ｜ ');
}

export function collectUnifiedCharacters() {
  const st = loadPhoneState();
  const sd = readMvuVars().stat_data;
  const lwb = readLittleWhiteBoxMemory();
  const map = new Map();

  const merge = (name, patch, priority = 3) => {
    const n = String(name || '').trim();
    if (!n) return;
    const prev = map.get(n) || { name: n, sources: [], photoIds: [], priority: 99 };
    const sources = new Set([...prev.sources, ...(patch.source ? [patch.source] : [])]);
    const photoIds = [...new Set([...(prev.photoIds || []), ...(patch.photoIds || [])])];
    const next = { ...prev };
    // Lower priority number = higher precedence (1 = MVU StatusBar, 2 = Worldbook, 3 = Local/LWB)
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === null || v === '' || k === 'source' || k === 'photoIds') continue;
      if (!prev[k] || priority <= prev.priority) next[k] = v;
    }
    next.name = n;
    next.sources = [...sources];
    next.photoIds = photoIds;
    next.priority = Math.min(prev.priority, priority);
    map.set(n, next);
  };

  // Priority 1: MVU 魔导士 (live StatusBar characters — ALWAYS top priority, supersedes 小白X!)
  for (const [nm, m] of Object.entries(sd.魔导士 || {})) {
    if (!m || typeof m !== 'object') continue;
    const mvuFace = m.五官肌发 || m.外貌 || (m.外观 && typeof m.外观 === 'string' ? m.外观 : '') || '';
    const mvuAge = m.年龄 || '';
    const mvuRace = m.血统人种 || m.血统 || m.种族 || '';
    const mvuBody = m.身材 || m.身材体型 || (m.外观 && m.外观.身材) || '';
    const mvuOutfit = m.衣着 || m.着装 || (m.外观 && m.外观.上衣款式 ? `${m.外观.上衣款式} · ${m.外观.丝袜颜色 || ''}${m.外观.丝袜款型 || ''}` : '');
    merge(nm, {
      source: 'MVU状态栏',
      isMvuLive: true,
      age: mvuAge,
      raceLabel: mvuRace,
      rank: m.魔导阶级 || m.阶级 || '',
      role: m.身份 || m.职业 || '',
      body: mvuBody,
      will: m.意志等级 || '',
      personality: typeof m.性格 === 'string' ? m.性格 : '',
      faceHair: mvuFace,
      outfit: mvuOutfit,
      mvuExtra: summarizeMvuRecord(m),
      favor: m.好感度 != null ? `好感 ${m.好感度} · 堕落 ${m.堕落度 || 0}` : ''
    }, 1);
  }

  // Priority 1.5: MVU 暗网情报库 (Plugin API generated)
  for (const [nm, d] of Object.entries(sd.暗网情报库 || {})) {
    if (!d || typeof d !== 'object') continue;
    merge(nm, {
      source: '暗网情报库(API)',
      isApiGenerated: true,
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
      rawYaml: d.YAML设定 || '',
      naiPrompt: d.生图英文提示词 || ''
    }, 1);
  }

  // Priority 2: Worldbook Character Entries (角色/<Name>/基础信息 + 在籍名录)
  for (const wc of _wbCharListCache) {
    merge(wc.name, wc, 2);
  }

  // Priority 2.5: Saved local characterArchive (avatars, photos, YAML rewrites, EJS rolls)
  for (const [nm, rec] of Object.entries(st.characterArchive || {})) {
    if (!rec) continue;
    const isApi = /悬赏|情报|错位|论坛/.test(String(rec.source || ''));
    merge(nm, { ...rec, ...(isApi ? { isApiGenerated: true } : {}) }, 2);
  }

  // Priority 3: MVU 暗网委托 targets & related people (Plugin API generated)
  for (const [, t] of Object.entries(sd.暗网委托 || {})) {
    if (!t || !t.目标) continue;
    const p = t.目标档案 || {};
    merge(t.目标, {
      source: `悬赏目标(${t.等级 || 'C'}级)`,
      isApiGenerated: true,
      rank: t.魔导阶级 || p.魔导阶级 || '',
      role: p.身份职业 || '',
      body: p.身材体型 || '',
      will: p.意志等级 || '',
      personality: p.性格 || '',
      faceHair: p.五官肌发 || '',
      outfit: p.日常穿搭 || '',
      meiki5d: p.五维预备名器 || '',
      weakness: p.隐秘弱点与背景 || '',
      naiPrompt: p.生图英文提示词 || ''
    }, 3);
    if (Array.isArray(t.相关人员档案)) {
      for (const rp of t.相关人员档案) {
        if (!rp || !rp.姓名) continue;
        merge(rp.姓名, {
          source: `悬赏关联(${t.目标})`,
          isApiGenerated: true,
          relation: `${t.目标}的${rp.关系 || '关联人物'}`,
          age: rp.年龄 || '',
          rank: rp.魔导阶级 || '',
          role: rp.身份职业 || '',
          faceHair: rp.外貌身材 || '',
          personality: rp.性格特点 || '',
          weakness: rp.隐秘弱点 || '',
          naiPrompt: rp.生图提示词 || ''
        }, 3);
      }
    }
  }

  // Priority 4: 6-Streamer Live Hall
  for (const r of st.liveRooms || []) {
    if (!r || !r.streamer) continue;
    merge(r.streamer, {
      source: '夜场直播主播',
      rank: r.rank || '',
      age: r.age || '',
      role: r.role || `暗网夜场主播 · ${r.themeTag || ''}`,
      raceLabel: r.raceLabel || '',
      body: r.body || '',
      will: r.will || '',
      personality: r.personality || '',
      faceHair: r.faceHair || '',
      outfit: r.outfit || '',
      meiki5d: r.meiki5d || '',
      naiPrompt: r.naiPrompt || '',
      avatarId: r.coverImgId || r.lastImgId || ''
    }, 4);
  }

  // Priority 5: LittleWhiteBox (小白X) characters — ONLY used when character is NOT yet in MVU 状态栏!
  for (const c of lwb.characters || []) {
    if (!c || !c.name) continue;
    const existing = map.get(c.name);
    if (existing && existing.isMvuLive) {
      // Already formally recorded into MVU 状态栏 -> MVU supersedes 小白X!
      existing.mvuReplacedLwb = true;
      continue;
    }
    merge(c.name, { source: '小白X记忆', isLwbOnly: true, role: c.role || c.summary || '' }, 5);
  }

  return [...map.values()].map(ch => ({
    ...ch,
    isCrossover: !!(ch.isCrossover || findCrossoverCharTag(ch.name)),
    naiPrompt: ensureCrossoverTagInPrompt(ch.naiPrompt || buildCharacterNaiFromWorldbook(ch), ch.name)
  })).sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

export function classifyCharacter(ch) {
  const hay = `${ch.role || ''} ${ch.age || ''} ${ch.routine || ''}`;
  const ageNum = parseInt(String(ch.age || ''), 10) || 0;
  const isHs = /高中部|高一|高二|高三|三科生|二科生|一科生/.test(hay) && !/班主任|教师|教官/.test(hay);
  const isUni = /大学部|研究生/.test(hay) && !/讲师|教授/.test(hay);
  const isAdult = /成年|人妻|熟女|老师|教师|教官|讲师|教授|校医|高管|贵妇|财阀|妈妈桑|女优|技师|女将/.test(hay) || ageNum >= 25;
  return {
    mvu: !!ch.isMvuLive || ch.sources.some(s => /MVU状态栏/.test(s)),
    crossover: !!ch.isCrossover,
    hs: isHs,
    uni: isUni,
    adult: isAdult,
    api: !!ch.isApiGenerated || ch.sources.some(s => /悬赏|情报|暗网情报库|错位|论坛/.test(s)),
    intel: ch.sources.some(s => /情报/.test(s)),
    live: ch.sources.some(s => /直播|主播/.test(s)),
    wb: ch.sources.some(s => /世界书/.test(s)),
    lwb: !ch.isMvuLive && ch.sources.some(s => /小白X/.test(s))
  };
}

export function filterCharactersByBucket(list, bucket = 'all', q = '') {
  const query = String(q || '').trim().toLowerCase();
  return list.filter(ch => {
    if (query && !`${ch.name} ${ch.role || ''} ${ch.rank || ''} ${ch.raceLabel || ''} ${ch.sources.join(' ')}`.toLowerCase().includes(query)) return false;
    if (!bucket || bucket === 'all') return true;
    const cls = classifyCharacter(ch);
    return !!cls[bucket];
  });
}

export function renderArchiveApp(ui) {
  const list = collectUnifiedCharacters();
  const st = loadPhoneState();
  const lwbGlobal = readLittleWhiteBoxMemory();
  const selectedName = ui.archiveChar || '';

  if (selectedName) {
    const ch = list.find(x => x.name === selectedName) || { name: selectedName, sources: [], photoIds: [] };
    const isFriend = (st.friends || []).some(f => f.name === ch.name);
    const photos = (ch.photoIds || []).map(id => ({ id, url: getCachedImageUrl(id) })).filter(p => p.url);
    const lwbMem = ch.isMvuLive ? null : getCharacterLwbMemory(ch.name);
    const hasLwbData = lwbMem && (lwbMem.role || lwbMem.facts.length || lwbMem.arcs.length || lwbMem.events.length || lwbMem.chatMentions.length);

    return `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div class="dp-row" style="gap:10px;min-width:0;flex:1;flex-wrap:nowrap">
            <div style="cursor:pointer" ${ch.avatarId && getCachedImageUrl(ch.avatarId) ? `data-act="open-lightbox" data-gallery="archive" data-char="${esc(ch.name)}" data-img-id="${esc(ch.avatarId)}"` : ''}>
              ${avatarHtml(ch.name, ch.avatarId, 'lg')}
            </div>
            <div style="min-width:0;flex:1">
              <div class="dp-card-title">${esc(ch.name)} ${ch.rank ? `<span class="dp-badge rose">${esc(ch.rank)}</span>` : ''}</div>
              <div class="dp-sub">${esc(ch.sources.join(' · ') || '档案记录')} ${ch.favor ? `· <b style="color:#f9a8d4">${esc(ch.favor)}</b>` : ''}</div>
            </div>
          </div>
          <button class="dp-btn sm" data-act="archive-back">${ico('back')}返回</button>
        </div>

        <div class="dp-kv">
          ${ch.age ? `<div><b>年龄：</b>${esc(ch.age)}</div>` : ''}
          ${ch.relation ? `<div><b>关联关系：</b>${esc(ch.relation)}</div>` : ''}
          ${ch.role ? `<div><b>身份/职业：</b>${esc(ch.role)}</div>` : ''}
          ${ch.raceLabel ? `<div><b>血统人种：</b>${esc(ch.raceLabel)}</div>` : ''}
          ${ch.body ? `<div><b>身材体型：</b>${esc(ch.body)}</div>` : ''}
          ${ch.will ? `<div><b>意志等级：</b>${esc(ch.will)}</div>` : ''}
          ${ch.personality ? `<div><b>性格/四维：</b>${esc(ch.personality)}</div>` : ''}
          ${ch.faceHair ? `<div><b>五官肌发：</b>${esc(ch.faceHair)}</div>` : ''}
          ${ch.outfit ? `<div><b>穿搭着装：</b>${esc(ch.outfit)}</div>` : ''}
          ${ch.meiki5d ? `<div><b>五维名器：</b>${esc(ch.meiki5d)}</div>` : ''}
          ${ch.routine ? `<div><b>偶遇/作息：</b>${esc(ch.routine)}</div>` : ''}
          ${ch.weakness ? `<div><b>隐秘弱点：</b>${esc(ch.weakness)}</div>` : ''}
          ${ch.isMvuLive ? `<div><b>MVU状态栏实时数据（优先生效 · 已替代小白X过渡记忆）：</b>${esc(ch.mvuExtra || ch.favor || '已在 MVU 状态栏建档')}</div>` : ''}
        </div>

        ${!ch.isMvuLive ? `
          <div class="dp-kv" style="margin-top:8px;border-color:rgba(86,204,242,0.34)">
            <div style="color:#bae6fd;font-weight:700;margin-bottom:4px">
              当下记忆读取（${lwbMem.connected ? '小白X 已连接 · 尚未入 MVU 状态栏' : '暂未检测到小白X总结数据'}）
            </div>
            ${hasLwbData ? `
              ${lwbMem.role ? `<div><b>小白X角色定位：</b>${esc(lwbMem.role)}</div>` : ''}
              ${lwbMem.facts.length ? `<div><b>关系与状态事实：</b>${lwbMem.facts.map(x => `<br>• ${esc(x)}`).join('')}</div>` : ''}
              ${lwbMem.arcs.length ? `<div><b>经历弧光：</b>${lwbMem.arcs.map(x => `<br>• ${esc(x)}`).join('')}</div>` : ''}
              ${lwbMem.events.length ? `<div><b>过往事件记录：</b>${lwbMem.events.map(x => `<br>• ${esc(x)}`).join('')}</div>` : ''}
              ${lwbMem.chatMentions.length ? `<div><b>主聊天近期提及：</b>${lwbMem.chatMentions.map(x => `<br>• ${esc(x)}`).join('')}</div>` : ''}
            ` : `<div class="dp-sub">当前小白X与最近正文楼层里暂无关于【${esc(ch.name)}】的记忆记录；待正文互动触发小白X总结或正式建档入 MVU 状态栏后将自动同步替代显示。</div>`}
          </div>` : ''}

        ${ch.rawYaml ? `
          <div class="dp-kv" style="margin-top:8px;max-height:240px;overflow-y:auto;white-space:pre-wrap;font-family:monospace;font-size:10.5px;color:#e2e8f0">
            <div style="font-family:sans-serif;color:#fde68a;font-weight:700;margin-bottom:4px">完整立体 YAML 设定</div>
${esc(ch.rawYaml)}
          </div>` : ''}

        <div class="dp-kv" style="margin-top:8px;font-family:monospace;font-size:10.5px;color:#bae6fd">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-family:sans-serif;gap:6px;flex-wrap:wrap">
            <b style="color:#fde68a">NovelAI V4.5 (N5) 生图词（可直接修改）</b>
            <div class="dp-row" style="gap:5px">
              <button class="dp-btn gold sm" data-act="archive-recalc-nai" data-name="${esc(ch.name)}">🔄 重算精确生图词</button>
              <button class="dp-btn sm" data-act="archive-weight-nai" data-name="${esc(ch.name)}" data-race="${esc(`${ch.raceLabel || ''} ${ch.faceHair || ''}`)}">人种加权</button>
              <button class="dp-btn emerald sm" data-act="archive-save-nai" data-name="${esc(ch.name)}">保存词条</button>
              <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-char-nai-prompt">复制</button>
            </div>
          </div>
          <textarea class="dp-textarea" id="dp-char-nai-prompt" style="min-height:84px;font-family:monospace;font-size:11px;color:#bae6fd" placeholder="可自由编辑 NovelAI V4.5 英文标签；点「人种加权」自动按角色人种注入 NAI4.5 权重">${esc(ch.naiPrompt || applyRaceWeightsToPrompt('1girl, solo, very aesthetic, masterpiece, no text, anime style, voluptuous body, stockings, elbow gloves', `${ch.raceLabel || ''} ${ch.faceHair || ''}`))}</textarea>
          ${renderPromptLabHtml({ targetId: 'dp-char-nai-prompt', charName: ch.name, raceText: `${ch.raceLabel || ''} ${ch.faceHair || ''}`, poseSys: ui.labPoseSys, outfitCat: ui.labOutfitCat })}
        </div>

        <div class="dp-row" style="margin-top:10px">
          <label class="dp-btn sm" style="cursor:pointer">${ico('camera')}本地传头像<input type="file" accept="image/*" style="display:none" data-act="upload-char-avatar" data-name="${esc(ch.name)}"></label>
          <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="char-avatar" data-name="${esc(ch.name)}">${ico('vault')}相册选头像</button>
          <label class="dp-btn sm" style="cursor:pointer">${ico('image')}本地传照片<input type="file" accept="image/*" style="display:none" data-act="upload-char-photo" data-name="${esc(ch.name)}"></label>
          <button class="dp-btn sm" data-act="vault-pick" data-pick-mode="char-photo" data-name="${esc(ch.name)}">${ico('vault')}相册添照片</button>
          <button class="dp-btn primary sm" data-act="archive-gen-img" data-name="${esc(ch.name)}">${ico('spark')}NAI4.5 生图</button>
          <button class="dp-btn gold sm" data-act="wd-char-multiview" data-name="${esc(ch.name)}">${ico('image')}多视角套图(正/背/特写)</button>
          <button class="dp-btn sm" data-act="archive-turnaround" data-name="${esc(ch.name)}">三视图设定卡</button>
          <button class="dp-btn sm" data-act="wd-jump" data-name="${esc(ch.name)}">${ico('wardrobe')}衣柜更衣</button>
          <button class="dp-btn sm" data-act="archive-sync-to-st" data-name="${esc(ch.name)}">${ico('send')}同步人设到酒馆框</button>
          <button class="dp-btn gold sm" data-act="archive-rewrite-yaml" data-name="${esc(ch.name)}">${ico('spark')}母猪化YAML扩写写世界书</button>
          ${!ch.isMvuLive ? `<button class="dp-btn sm" data-act="archive-push-mvu" data-name="${esc(ch.name)}">${ico('plus')}建档入MVU状态栏</button>` : ''}
          ${isFriend
            ? `<button class="dp-btn emerald sm" data-act="chat-open-dm" data-name="${esc(ch.name)}">${ico('chat')}发微信</button>`
            : `<button class="dp-btn emerald sm" data-act="chat-quick-add" data-name="${esc(ch.name)}">${ico('userPlus')}加微信好友</button>`}
        </div>
      </div>

      ${photos.length ? `
        <div class="dp-card">
          <div class="dp-card-title" style="margin-bottom:8px">专属私密照片集（${photos.length} 张 · 点击全屏滑动查看）</div>
          <div class="dp-gallery-grid">
            ${photos.map((p, idx) => `<div class="dp-gallery-card" style="cursor:pointer" data-act="open-lightbox" data-gallery="archive" data-char="${esc(ch.name)}" data-idx="${idx}"><img src="${p.url}" alt="${esc(ch.name)}"></div>`).join('')}
          </div>
        </div>` : ''}
    `;
  }

  const q = String(ui.archiveSearch || '').trim().toLowerCase();
  const filter = ui.archiveFilter || 'all';
  const arTri = ui.archiveTri || {};
  const filtered = filterCharactersByBucket(list, filter, q).filter(ch => matchesArchiveTriState(ch, arTri));
  const limit = q ? filtered.length : (Number(ui.archiveLimit) || 60);
  const shown = filtered.slice(0, limit);
  const missingImgCount = filtered.filter(ch => !ch.avatarId && !(ch.photoIds && ch.photoIds.length)).length;

  const arTriChips = [
    ['mvu', 'MVU在线'],
    ['crossover', '同人原著'],
    ['hasImg', '已有图'],
    ['noImg', '缺图待补'],
    ['hs', '高中'],
    ['uni', '大学'],
    ['adult', '成年']
  ];

  const tabs = [
    ['all', `全部 (${list.length})`],
    ['mvu', `MVU在线 (${filterCharactersByBucket(list, 'mvu').length})`],
    ['crossover', `原著同人 (${filterCharactersByBucket(list, 'crossover').length})`],
    ['hs', `高中部 (${filterCharactersByBucket(list, 'hs').length})`],
    ['uni', `大学部 (${filterCharactersByBucket(list, 'uni').length})`],
    ['adult', `成年/教师/人妻 (${filterCharactersByBucket(list, 'adult').length})`],
    ['api', `API生成 (${filterCharactersByBucket(list, 'api').length})`],
    ['wb', `世界书 (${filterCharactersByBucket(list, 'wb').length})`],
    ['lwb', `小白X记忆 (${filterCharactersByBucket(list, 'lwb').length})`]
  ];

  return `
    <div class="dp-card accent">
      <div class="dp-card-head">
        <div>
          <div class="dp-card-title">统一人物档案库（共 ${list.length} 人）</div>
          <div class="dp-sub" style="margin-top:3px">
            优先读取 <b>MVU 状态栏</b>（建档后自动替代小白X记忆），已完整收录同人原著标签、世界书角色（${filterCharactersByBucket(list, 'wb').length} 人）、API 生成与夜场主播（小白X：${lwbGlobal.connected ? `已连接 · ${lwbGlobal.characters.length}人/${lwbGlobal.events.length}事件` : '未检测到总结'}）。
          </div>
        </div>
        <button class="dp-btn sm" data-act="archive-rescan-wb">${ico('refresh')}重扫世界书</button>
      </div>
      <input class="dp-input" id="dp-archive-search" placeholder="搜索姓名、高几/职业、血统或来源..." value="${esc(ui.archiveSearch || '')}" style="margin-top:8px">
      <div class="dp-chip-group" style="margin-top:7px">
        <span class="dp-sub" style="align-self:center;margin-right:2px">三态筛选:</span>
        ${arTriChips.map(([k, lb]) => {
          const tv = arTri[k] || 'off';
          const cls = tv === 'include' ? 'tri-inc' : (tv === 'exclude' ? 'tri-exc' : '');
          const prefix = tv === 'include' ? '✓ ' : (tv === 'exclude' ? '✕ ' : '');
          return `<button class="dp-chip ${cls}" data-act="archive-tri-filter" data-key="${k}">${prefix}${lb}</button>`;
        }).join('')}
      </div>
      <div class="dp-row" style="margin-top:8px;gap:6px">
        <button class="dp-btn primary sm" data-act="archive-batch-gen-missing">批量补齐当前缺图 (最多8人 · 缺${missingImgCount})</button>
        <button class="dp-btn emerald sm" data-act="archive-batch-fix-nai">一键补全同人/NAI4.5词条</button>
      </div>
    </div>

    <div class="dp-tabs dp-tabs-wrap">
      ${tabs.map(([id, lb]) => `<button class="dp-tab ${filter === id ? 'active' : ''}" data-act="archive-filter" data-val="${id}">${lb}</button>`).join('')}
    </div>

    ${filtered.length === 0 ? `<div class="dp-empty">「${esc(tabs.find(t => t[0] === filter)?.[1] || filter)}」分类下暂无匹配人物<br>点右上角「重扫世界书」或生成悬赏/情报/主播，或待正文触发小白X总结</div>` : `
      ${shown.map(ch => `
        <div class="dp-card" style="cursor:pointer" data-act="archive-open-char" data-name="${esc(ch.name)}">
          <div class="dp-row" style="justify-content:space-between;gap:10px;flex-wrap:nowrap">
            <div class="dp-row" style="gap:10px;min-width:0;flex:1;flex-wrap:nowrap">
              ${avatarHtml(ch.name, ch.avatarId)}
              <div style="min-width:0;flex:1">
                <div class="dp-card-title" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                  <span>${esc(ch.name)}</span>
                  ${ch.isMvuLive ? `<span class="dp-badge emerald">MVU在线</span>` : ''}
                  ${ch.isCrossover ? `<span class="dp-badge gold">同人原著</span>` : ''}
                  ${ch.isApiGenerated ? `<span class="dp-badge violet">API生成</span>` : ''}
                  ${ch.rank ? `<span class="dp-badge rose">${esc(ch.rank)}</span>` : ''}
                </div>
                <div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ch.role || ch.relation || ch.body || ch.sources.join(' · '))}</div>
                <div class="dp-sub" style="font-size:10px;color:var(--dp-gold)">${esc(ch.sources.slice(0, 2).join(' · '))}${ch.favor ? ' · ' + esc(ch.favor) : ''}</div>
              </div>
            </div>
            <span class="dp-badge">详情</span>
          </div>
        </div>`).join('')}
      ${filtered.length > shown.length ? `<button class="dp-btn sm full" style="margin-top:4px" data-act="archive-show-more">展开更多角色（当前显示 ${shown.length}/${filtered.length} 人）</button>` : ''}
    `}
  `;
}

export async function rewriteCharacterYamlAndSave(name) {
  const list = collectUnifiedCharacters();
  const ch = list.find(x => x.name === name);
  if (!ch) throw new Error('未找到该角色档案');
  const cfg = loadConfig();
  const raw = await callDarknetLLM(
    cfg.prompts.loreWriteChar,
    `请保留下列已知角色事实，将其彻底按色情化/母猪化/极度反差重构并写为完整 YAML 设定：\n${JSON.stringify(ch, null, 2)}`,
    { jsonMode: false, maxTokens: 3600 }
  );
  const yaml = String(raw || '').trim();
  upsertCharacterArchive({ name, rawYaml: yaml });

  const book = cfg.editBook || cfg.selectedBook;
  if (book) {
    try {
      await applyWorldbookOps(book, [{ action: 'create', comment: `角色/${name}/基础信息`, key: [name], constant: false, content: yaml }]);
      return { yaml, wroteBook: book };
    } catch {}
  }
  return { yaml, wroteBook: '' };
}

export function saveCharacterMedia(name, imgId, asAvatar = false) {
  const st = loadPhoneState();
  const prev = st.characterArchive[name] || { name, photoIds: [] };
  const photoIds = [...new Set([...(prev.photoIds || []), imgId])];
  upsertCharacterArchive({
    name,
    avatarId: asAvatar || !prev.avatarId ? imgId : prev.avatarId,
    photoIds
  });
}

export async function pushArchiveCharToMvu(name) {
  const ch = collectUnifiedCharacters().find(x => x.name === name);
  if (!ch) throw new Error('未找到该角色档案');
  const ageNum = parseInt(String(ch.age || '20'), 10) || 20;
  const cupM = String(ch.body || '').match(/([E-L])\s*\/\s*(\d)/i);
  await writeMvuVars((d) => {
    if (!d.魔导士 || typeof d.魔导士 !== 'object') d.魔导士 = {};
    const prev = d.魔导士[name] || {};
    d.魔导士[name] = {
      ...prev,
      魔导阶级: ch.rank || prev.魔导阶级 || '一阶魔导士',
      身份: ch.role || prev.身份 || '在籍魔导士',
      年龄: ageNum,
      意志等级: ch.will || prev.意志等级 || '普通',
      堕落值: prev.堕落值 ?? 0,
      性欲值: prev.性欲值 ?? 35,
      堕落阶段: prev.堕落阶段 || '端庄伪装期',
      当前衣着状态: prev.当前衣着状态 || ch.outfit || '整洁完好',
      体内残留: prev.体内残留 || '无',
      CAD后门状态: prev.CAD后门状态 || '未植入',
      容貌: ch.faceHair || prev.容貌 || '待初始化',
      衣着: ch.outfit || prev.衣着 || '待初始化',
      名器形态: ch.meiki5d || prev.名器形态 || '未觉醒',
      把柄: ch.weakness || prev.把柄 || '无',
      性格: typeof prev.性格 === 'object' && prev.性格 ? prev.性格 : {
        底色: ch.personality || '反差渴精母猪',
        主色调: ch.role || '表面端庄',
        名器类型: ch.meiki5d || '待定'
      },
      体型: typeof prev.体型 === 'object' && prev.体型 ? prev.体型 : {
        罩杯: cupM ? cupM[1].toUpperCase() : 'H',
        臀级: cupM ? Number(cupM[2]) : 4,
        身材模板: ch.body || '丰艳型'
      }
    };
  });
  return ch;
}
