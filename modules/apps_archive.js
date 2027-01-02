// Unified Character Archive App — MVU StatusBar Priority #1 + Worldbook Character Entry Extraction + Bounties/Intel/Live/LWB, Avatar/Photo Import & One-Click YAML Mother-Sow Rewrite

import { ico, esc } from './icons.js';
import { loadConfig, loadPhoneState, savePhoneState, getPhoneStateRev, getCachedImageUrl, upsertCharacterArchive, isNonCharacterName } from './storage.js';
import { readMvuVars, writeMvuVars, removeMvuCharacter, getMvuRev } from './mvu.js';
import { readLittleWhiteBoxMemory, getCharacterLwbMemory } from './lwb.js';
import { scanWorldbookCharacters, getWorldbookCacheSeq, applyWorldbookOps, upsertWorldbookCharacterEntry, resolveTargetWriteBook, applyRaceWeightsToPrompt, findCrossoverCharTag, buildCharacterNaiFromWorldbook, ensureCrossoverTagInPrompt, sanitizeNai45Tags, deriveBwhFromBodyText, parseMeiki5dObject, rollFullSkeleton, mergeFaceHairWithPriority, parseFaceHairStructuredFields, detectCharGenderMode } from './worldbook.js';
import { callDarknetLLM, extractJsonBlock } from './llm.js';
import { renderPromptLabHtml } from './presets_library.js';
import { resolveVoiceForSpeaker } from './tts.js';

let _wbCharListCache = [];
let _wbCharLoadedSeq = -1;
let _unifiedCharCache = { key: '', list: [] };

export async function preloadWorldbookCharacters(force = false) {
  const curSeq = getWorldbookCacheSeq();
  if (!force && _wbCharLoadedSeq === curSeq) return _wbCharListCache;
  try {
    _wbCharListCache = await scanWorldbookCharacters(force);
    _wbCharLoadedSeq = getWorldbookCacheSeq();
    _unifiedCharCache = { key: '', list: [] };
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
    adult: cls.adult,
    live: cls.live,
    bounty: cls.bounty,
    intel: cls.intel,
    nai5: !!ch.nai5ApiAt
  };
  for (const [k, state] of Object.entries(triMap || {})) {
    if (!state || state === 'off') continue;
    const hit = !!checks[k];
    if (state === 'include' && !hit) return false;
    if (state === 'exclude' && hit) return false;
  }
  return true;
}

export async function syncCharacterNaiEverywhere(name, rawPrompt, opts = {}) {
  const nm = String(name || '').trim();
  const sanitized = sanitizeNai45Tags(rawPrompt || '');
  if (!nm || !sanitized) return '';
  const prompt = ensureCrossoverTagInPrompt(sanitized, nm);
  const asOverride = opts.asOverride !== false;
  const extraPatch = (opts.extraArchivePatch && typeof opts.extraArchivePatch === 'object') ? opts.extraArchivePatch : {};

  const st = loadPhoneState();
  const prev = (st.characterArchive && st.characterArchive[nm]) || {};
  const nextOverrides = asOverride
    ? { ...(prev.userOverrides && typeof prev.userOverrides === 'object' ? prev.userOverrides : {}), naiPrompt: prompt }
    : prev.userOverrides;
  upsertCharacterArchive({
    name: nm,
    naiPrompt: prompt,
    ...(nextOverrides ? { userOverrides: nextOverrides } : {}),
    ...extraPatch
  });

  if (!opts.skipLiveRooms) {
    const stLive = loadPhoneState();
    let liveChanged = false;
    for (const r of (stLive.liveRooms || [])) {
      if (r && r.streamer === nm && r.naiPrompt !== prompt) {
        r.naiPrompt = prompt;
        liveChanged = true;
      }
    }
    if (liveChanged) savePhoneState(stLive);
  }

  if (!opts.skipMvu) {
    try {
      const sdCur = readMvuVars().stat_data;
      let needsMvuWrite = false;
      if (sdCur.暗网情报库) {
        for (const [owner, info] of Object.entries(sdCur.暗网情报库)) {
          if (!info || typeof info !== 'object') continue;
          if (owner === nm && info.生图英文提示词 !== prompt) needsMvuWrite = true;
          if (Array.isArray(info.相关人员档案)) {
            for (const rp of info.相关人员档案) {
              if (rp && rp.姓名 === nm && rp.生图提示词 !== prompt) needsMvuWrite = true;
            }
          }
        }
      }
      if (sdCur.暗网委托) {
        for (const t of Object.values(sdCur.暗网委托)) {
          if (!t || typeof t !== 'object') continue;
          if (t.目标 === nm && t.目标档案 && t.目标档案.生图英文提示词 !== prompt) needsMvuWrite = true;
          if (Array.isArray(t.相关人员档案)) {
            for (const rp of t.相关人员档案) {
              if (rp && rp.姓名 === nm && rp.生图提示词 !== prompt) needsMvuWrite = true;
            }
          }
        }
      }
      if (needsMvuWrite) {
        await writeMvuVars((d) => {
          if (d.暗网情报库) {
            for (const [owner, info] of Object.entries(d.暗网情报库)) {
              if (!info || typeof info !== 'object') continue;
              if (owner === nm) info.生图英文提示词 = prompt;
              if (Array.isArray(info.相关人员档案)) {
                for (const rp of info.相关人员档案) {
                  if (rp && rp.姓名 === nm) rp.生图提示词 = prompt;
                }
              }
            }
          }
          if (d.暗网委托) {
            for (const t of Object.values(d.暗网委托)) {
              if (!t || typeof t !== 'object') continue;
              if (t.目标 === nm && t.目标档案) t.目标档案.生图英文提示词 = prompt;
              if (Array.isArray(t.相关人员档案)) {
                for (const rp of t.相关人员档案) {
                  if (rp && rp.姓名 === nm) rp.生图提示词 = prompt;
                }
              }
            }
          }
        });
      }
    } catch (e) {
      console.warn('[DarkPhone] syncCharacterNaiEverywhere MVU sync failed:', e);
    }
  }
  _unifiedCharCache = { key: '', list: [] };
  return prompt;
}

export function batchRefreshCharacterNaiPrompts(targetChars = []) {
  const list = targetChars.length ? targetChars : collectUnifiedCharacters();
  const st = loadPhoneState();
  let updated = 0;
  for (const ch of list) {
    if (!ch || !ch.name) continue;
    const gMode = detectCharGenderMode(ch);
    const base = (gMode === 'femboy' && ch.naiPrompt && /\b1girl\b|japanese anime woman/i.test(ch.naiPrompt))
      ? buildCharacterNaiFromWorldbook(ch)
      : (ch.naiPrompt || buildCharacterNaiFromWorldbook(ch));
    const fixed = ensureCrossoverTagInPrompt(
      applyRaceWeightsToPrompt(base, `${ch.raceLabel || ''} ${ch.faceHair || ''}`, ch.name, gMode),
      ch.name
    );
    const prev = st.characterArchive[ch.name] || { name: ch.name, photoIds: [] };
    if (prev.naiPrompt !== fixed || prev.userOverrides?.naiPrompt !== fixed) {
      const nextOv = { ...(prev.userOverrides && typeof prev.userOverrides === 'object' ? prev.userOverrides : {}), naiPrompt: fixed };
      st.characterArchive[ch.name] = { ...prev, name: ch.name, naiPrompt: fixed, userOverrides: nextOv, updatedAt: Date.now() };
      updated++;
    }
  }
  savePhoneState(st);
  _unifiedCharCache = { key: '', list: [] };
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
  const cacheKey = getPhoneStateRev() + '|' + getMvuRev() + '|' + getWorldbookCacheSeq() + '|' + _wbCharListCache.length + '|' + (lwb.characters ? lwb.characters.length : 0);
  if (_unifiedCharCache.key === cacheKey) {
    return _unifiedCharCache.list;
  }
  const map = new Map();

  const merge = (name, patch, priority = 3, opts = {}) => {
    const n = String(name || '').trim();
    if (!n || isNonCharacterName(n, st)) return;
    const prev = map.get(n) || { name: n, sources: [], originKinds: [], photoIds: [], priority: 99 };
    const sources = new Set([...prev.sources, ...(patch.source ? [patch.source] : [])]);
    const origins = new Set(prev.originKinds || []);
    if (Array.isArray(patch.originKinds)) patch.originKinds.filter(Boolean).forEach(x => origins.add(x));
    const srcStr = String(patch.source || '');
    if (/直播|主播/.test(srcStr)) origins.add('live');
    if (/悬赏|委托/.test(srcStr)) origins.add('bounty');
    if (/情报|错位/.test(srcStr)) origins.add('intel');
    if (/世界书/.test(srcStr)) origins.add('wb');
    if (/小白X/.test(srcStr)) origins.add('lwb');
    const photoIds = [...new Set([...(prev.photoIds || []), ...(patch.photoIds || [])])];
    const next = { ...prev };
    // Lower priority number = higher precedence (1 = MVU StatusBar, 2 = Worldbook, 3 = Local/LWB)
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === null || v === '' || k === 'source' || k === 'photoIds' || k === 'originKinds') continue;
      if (k === 'wbFaceHair') { if (!prev.wbFaceHair) next.wbFaceHair = v; continue; }
      if (k === 'mvuApObj' || k === 'mvuRawFace') { next[k] = v; continue; }
      if (k === 'userOverrides' && v && typeof v === 'object') {
        next.userOverrides = { ...(prev.userOverrides || {}), ...v };
        continue;
      }
      if (k === 'naiPrompt' && opts.preferSavedNai) { next[k] = v; continue; }
      if (!prev[k] || priority <= prev.priority) next[k] = v;
    }
    next.name = n;
    next.sources = [...sources];
    next.originKinds = [...origins];
    next.photoIds = photoIds;
    next.priority = Math.min(prev.priority, priority);
    map.set(n, next);
  };

  // Priority 1: MVU 魔导士 (live StatusBar characters — ALWAYS top priority, supersedes 小白X!)
  for (const [nm, m] of Object.entries(sd.魔导士 || {})) {
    if (!m || typeof m !== 'object') continue;
    const ap = (m.外观 && typeof m.外观 === 'object') ? m.外观 : {};
    const bd = (m.体型 && typeof m.体型 === 'object') ? m.体型 : {};
    const ps = (m.性格 && typeof m.性格 === 'object') ? m.性格 : {};
    const validAp = (v) => { const s = String(v || '').trim(); return (s && s !== '待初始化' && s !== '无') ? s : ''; };
    const hairCraft = validAp(ap.发色工艺);
    const mvuFace = m.容貌 || m.五官肌发 || m.外貌 || [
      validAp(ap.面部气质) ? `气质:${ap.面部气质}` : '',
      validAp(ap.发型) ? `发型:${ap.发型}` : '',
      validAp(ap.发色) ? `发:${ap.发色}${hairCraft && hairCraft !== '纯色' ? `（工艺:${hairCraft}）` : ''}` : '',
      validAp(ap.瞳色) ? `眸:${validAp(ap.眼型) ? ap.眼型 + '/' : ''}${ap.瞳色}` : '',
      validAp(ap.肤色) ? `肤:${ap.肤色}${validAp(ap.肌肤质感) ? '·' + ap.肌肤质感 : ''}` : '',
      validAp(ap.记忆点) ? `特征:${ap.记忆点}` : ''
    ].filter(Boolean).join(' · ');
    const mvuAge = m.年龄 != null ? `${String(m.年龄).replace(/岁$/, '')}岁` : '';
    const mvuRace = m.出身 || m.血统人种 || m.血统 || m.种族 || '';
    const mvuBody = [
      bd.身高cm ? `身高${bd.身高cm}cm` : '',
      bd.三围 || '',
      (bd.罩杯 || bd.臀级 || bd.身材模板) ? `（${bd.罩杯 || '?'}杯/${bd.臀级 || '?'}级臀·${bd.身材模板 || ''}）` : ''
    ].filter(Boolean).join(' · ') || m.身材 || m.身材体型 || '';
    const shawlStr = validAp(ap.外搭薄纱披肩材质) || validAp(ap.外搭薄纱披肩颜色) ? `披肩:${validAp(ap.外搭薄纱披肩颜色)}${validAp(ap.外搭薄纱披肩材质)}${validAp(ap.外搭薄纱披肩搭法) ? '(' + ap.外搭薄纱披肩搭法 + ')' : ''}` : '';
    const cardiStr = validAp(ap.外搭轻薄真丝开衫材质) || validAp(ap.外搭轻薄真丝开衫颜色) ? `开衫:${validAp(ap.外搭轻薄真丝开衫颜色)}${validAp(ap.外搭轻薄真丝开衫材质)}` : '';
    const mvuOutfit = m.衣着 || m.着装 || [
      validAp(ap.上衣款式) ? `上衣:${ap.上衣款式}` : '',
      shawlStr,
      cardiStr,
      validAp(ap.内裤款式) ? `内裤:${ap.内裤款式}` : '',
      (validAp(ap.丝袜颜色) || validAp(ap.丝袜款型)) ? `丝袜:${validAp(ap.丝袜颜色)}${validAp(ap.丝袜材质质感)}${validAp(ap.丝袜款型)}` : '',
      validAp(ap.手套款型) ? `手套:${validAp(ap.手套颜色)}${ap.手套款型}` : '',
      validAp(ap.高跟款式) ? `鞋:${ap.高跟款式}(${ap.高跟跟高cm || 10}cm)` : ''
    ].filter(Boolean).join(' · ');
    const mvuMeikiParts = [
      ps.名器类型 ? `屄主:${ps.名器类型}` : '',
      ps.屄扩充名器 ? `屄扩:${ps.屄扩充名器}` : '',
      ps.口腔名器 ? `口:${ps.口腔名器}` : '',
      ps.后庭名器 ? `肛:${ps.后庭名器}` : '',
      ps.臀部名器 ? `臀:${ps.臀部名器}` : ''
    ].filter(Boolean);
    const mvuPers = typeof m.性格 === 'string' ? m.性格 : [
      ps.底色 ? `底色[${ps.底色}]` : '',
      ps.主色调 ? `主色调[${ps.主色调}]` : '',
      ps.点缀 ? `点缀[${ps.点缀}]` : '',
      ps.色气点 ? `色气点[${ps.色气点}]` : ''
    ].filter(Boolean).join(' · ');
    const corrVal = m.堕落值 ?? m.堕落度;
    const lustVal = m.性欲值;
    const favorStr = (corrVal != null || lustVal != null)
      ? `堕落 ${corrVal ?? 0} · 性欲 ${lustVal ?? 0}${m.堕落阶段 ? ` · ${m.堕落阶段}` : ''}`
      : (m.好感度 != null ? `好感 ${m.好感度}` : '');
    merge(nm, {
      source: 'MVU状态栏',
      isMvuLive: true,
      age: mvuAge,
      raceLabel: mvuRace,
      rank: m.境界 || m.魔导阶级 || m.阶级 || '',
      role: m.身份 || m.职业 || '',
      combatClass: m.战斗职业 || '',
      socialJob: m.社会身份或副职 || '',
      heightCm: bd.身高cm || 0,
      bwh: bd.三围 || '',
      cup: bd.罩杯 || '',
      hipLv: bd.臀级 || 0,
      body: mvuBody,
      will: m.意志等级 || '',
      personality: mvuPers,
      mvuApObj: ap,
      mvuRawFace: m.容貌 || m.五官肌发 || m.外貌 || '',
      faceHair: mvuFace,
      outfit: mvuOutfit,
      meiki5d: mvuMeikiParts.join(' ｜ ') || m.名器形态 || '',
      weakness: m.把柄 && m.把柄 !== '无' ? m.把柄 : '',
      mvuExtra: summarizeMvuRecord(m),
      favor: favorStr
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
    if (Array.isArray(d.相关人员档案)) {
      for (const rp of d.相关人员档案) {
        if (!rp || !rp.姓名) continue;
        merge(rp.姓名, {
          source: `情报关联(${nm})`,
          isApiGenerated: true,
          relation: `${nm}的${rp.关系 || '关联人物'}`,
          age: rp.年龄 || '',
          devStage: rp.发育阶段 || '',
          rank: rp.魔导阶级 || rp.境界 || '',
          role: rp.身份职业 || '',
          combatClass: rp.战斗职业 || rp.combatClass || '',
          socialJob: rp.社会身份或副职 || rp.socialJob || '',
          origin: rp.出身 || rp.origin || '',
          familyName: rp.家族名 || rp.familyName || '',
          raceLabel: rp.血统人种 || '',
          heightCm: rp.heightCm || 0,
          bwh: rp.bwh || '',
          cup: rp.cup || '',
          hipLv: rp.hipLv || 0,
          bodyTemplate: rp.bodyTemplate || '',
          body: rp.身材体型 || '',
          will: rp.意志等级 || '',
          faceHair: rp.五官肌发 || rp.外貌身材 || '',
          outfit: rp.日常穿搭 || '',
          meiki5d: rp.五维预备名器 || '',
          meikiObj: rp.meikiObj || null,
          personality: rp.性格特点 || '',
          personalityObj: rp.personalityObj || null,
          appearanceObj: rp.appearanceObj || null,
          routine: rp.偶遇地点 ? `${rp.偶遇地点}${rp.常去原因 ? '｜' + rp.常去原因 : ''}` : '',
          weakness: rp.隐秘弱点 || '',
          naiPrompt: rp.生图提示词 || ''
        }, 2);
      }
    }
  }

  // Priority 2: Worldbook Character Entries (角色/<Name>/基础信息 + 在籍名录)
  for (const wc of _wbCharListCache) {
    merge(wc.name, wc, 2);
  }

  // Priority 2.5: Saved local characterArchive (avatars, photos, YAML rewrites, EJS rolls)
  // Auto-prune polluted outfit/wardrobe titles (e.g. 改良巫女迷你短袴魔导装)
  let prunedPolluted = false;
  for (const [nm, rec] of Object.entries(st.characterArchive || {})) {
    if (!rec) continue;
    if (isNonCharacterName(nm, st)) {
      delete st.characterArchive[nm];
      prunedPolluted = true;
      continue;
    }
    const isApi = /悬赏|情报|错位|论坛/.test(String(rec.source || ''));
    merge(nm, { ...rec, ...(isApi ? { isApiGenerated: true } : {}) }, 2, { preferSavedNai: true });
  }
  if (prunedPolluted) {
    try { savePhoneState(st); } catch {}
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
      combatClass: p.战斗职业 || '',
      socialJob: p.社会身份或副职 || '',
      origin: p.出身 || '',
      familyName: p.家族名 || '',
      devStage: p.发育阶段 || '',
      body: p.身材体型 || '',
      will: p.意志等级 || '',
      personality: p.性格 || '',
      faceHair: p.五官肌发 || '',
      outfit: p.日常穿搭 || '',
      meiki5d: p.五维预备名器 || '',
      routine: p.偶遇地点 ? `${p.偶遇地点}${p.常去原因 ? '｜' + p.常去原因 : ''}` : '',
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
          devStage: rp.发育阶段 || '',
          rank: rp.魔导阶级 || rp.境界 || '',
          role: rp.身份职业 || '',
          combatClass: rp.战斗职业 || rp.combatClass || '',
          socialJob: rp.社会身份或副职 || rp.socialJob || '',
          origin: rp.出身 || rp.origin || '',
          familyName: rp.家族名 || rp.familyName || '',
          raceLabel: rp.血统人种 || '',
          heightCm: rp.heightCm || 0,
          bwh: rp.bwh || '',
          cup: rp.cup || '',
          hipLv: rp.hipLv || 0,
          bodyTemplate: rp.bodyTemplate || '',
          body: rp.身材体型 || '',
          will: rp.意志等级 || '',
          faceHair: rp.五官肌发 || rp.外貌身材 || '',
          outfit: rp.日常穿搭 || '',
          meiki5d: rp.五维预备名器 || '',
          meikiObj: rp.meikiObj || null,
          personality: rp.性格特点 || '',
          personalityObj: rp.personalityObj || null,
          appearanceObj: rp.appearanceObj || null,
          routine: rp.偶遇地点 ? `${rp.偶遇地点}${rp.常去原因 ? '｜' + rp.常去原因 : ''}` : '',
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

  const list = [...map.values()].map(ch => {
    const fhMerged = mergeFaceHairWithPriority(ch.mvuApObj || null, ch.wbFaceHair || ch.faceHair || '', ch.skin || '', ch.mvuRawFace || '');
    const mergedChar = {
      ...ch,
      faceHair: fhMerged.summary || ch.faceHair || '',
      faceHairFields: fhMerged.fields,
      isCrossover: !!(ch.isCrossover || findCrossoverCharTag(ch.name))
    };
    const ov = (ch.userOverrides && typeof ch.userOverrides === 'object') ? ch.userOverrides : null;
    if (ov) {
      for (const [ok, oval] of Object.entries(ov)) {
        if (oval !== undefined && oval !== null && String(oval).trim() !== '') {
          mergedChar[ok] = oval;
        }
      }
      if (ov.faceHair && String(ov.faceHair).trim()) {
        const ovF = parseFaceHairStructuredFields(ov.faceHair, mergedChar.skin || '');
        const baseF = mergedChar.faceHairFields || {};
        mergedChar.faceHairFields = {
          faceShape: ovF.faceShape || baseF.faceShape || '',
          temper: ovF.temper || baseF.temper || '',
          hairStyle: ovF.hairStyle || baseF.hairStyle || '',
          hairColor: ovF.hairColor || baseF.hairColor || '',
          hairCraft: ovF.hairCraft || baseF.hairCraft || '',
          eyeShape: ovF.eyeShape || baseF.eyeShape || '',
          eyeColor: ovF.eyeColor || baseF.eyeColor || '',
          skin: ovF.skin || baseF.skin || '',
          skinQ: ovF.skinQ || baseF.skinQ || '',
          memory: ovF.memory || baseF.memory || ''
        };
      }
      mergedChar.hasUserOverrides = Object.values(ov).some(v => v !== undefined && v !== null && String(v).trim() !== '');
    }
    const gMode = detectCharGenderMode(mergedChar);
    mergedChar.genderMode = gMode;
    let baseNai = (ov && ov.naiPrompt) ? ov.naiPrompt : (mergedChar.naiPrompt || buildCharacterNaiFromWorldbook(mergedChar));
    if (gMode === 'femboy' && !(ov && ov.naiPrompt) && /\b1girl\b|japanese anime woman/i.test(baseNai)) {
      baseNai = buildCharacterNaiFromWorldbook(mergedChar);
    }
    mergedChar.naiPrompt = ensureCrossoverTagInPrompt(baseNai, mergedChar.name);
    return mergedChar;
  }).sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
  const finalKey = getPhoneStateRev() + '|' + getMvuRev() + '|' + getWorldbookCacheSeq() + '|' + _wbCharListCache.length + '|' + (lwb.characters ? lwb.characters.length : 0);
  _unifiedCharCache = { key: finalKey, list };
  return list;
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
    bounty: (Array.isArray(ch.originKinds) && ch.originKinds.includes('bounty')) || ch.sources.some(s => /悬赏|委托/.test(s)),
    intel: (Array.isArray(ch.originKinds) && ch.originKinds.includes('intel')) || ch.sources.some(s => /情报|错位/.test(s)),
    live: (Array.isArray(ch.originKinds) && ch.originKinds.includes('live')) || ch.sources.some(s => /直播|主播/.test(s)),
    wb: (Array.isArray(ch.originKinds) && ch.originKinds.includes('wb')) || ch.sources.some(s => /世界书/.test(s)),
    lwb: !ch.isMvuLive && ((Array.isArray(ch.originKinds) && ch.originKinds.includes('lwb')) || ch.sources.some(s => /小白X/.test(s)))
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

        ${(() => {
          const cls = classifyCharacter(ch);
          const badges = [
            cls.live ? '<span class="dp-badge rose">夜场直播印记</span>' : '',
            cls.bounty ? '<span class="dp-badge gold">悬赏任务印记</span>' : '',
            cls.intel ? '<span class="dp-badge violet">情报档案印记</span>' : '',
            cls.wb ? '<span class="dp-badge cyan">世界书原住民</span>' : '',
            cls.crossover ? '<span class="dp-badge emerald">原著同人</span>' : '',
            ch.hasUserOverrides ? '<span class="dp-badge emerald">已手动精修</span>' : ''
          ].filter(Boolean).join(' ');
          return badges ? `<div class="dp-row" style="gap:5px;margin-bottom:7px">${badges}</div>` : '';
        })()}

        <div class="dp-kv">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <b style="color:#fbcfe8">人物介绍与核心资料（优先级：手改覆写 &gt; MVU状态栏 &gt; 世界书）</b>
            <div class="dp-row" style="gap:4px">
              <button class="dp-btn ${ui.archiveEditProfile ? 'gold' : ''} sm" data-act="archive-toggle-edit-profile">${ico('edit')}${ui.archiveEditProfile ? '收起编辑' : '编辑人物介绍'}</button>
              ${ch.hasUserOverrides ? `<button class="dp-btn danger sm" data-act="archive-reset-overrides" data-name="${esc(ch.name)}" title="清除手动覆写，恢复自动抓取">恢复自动抓取</button>` : ''}
            </div>
          </div>
          ${ui.archiveEditProfile ? `
            <div class="dp-grid-2" style="gap:6px">
              <div class="dp-field" style="margin:0"><span class="dp-label">年龄</span><input class="dp-input" id="dp-arc-ed-age" value="${esc(ch.age || '')}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">魔导境界</span><input class="dp-input" id="dp-arc-ed-rank" value="${esc(ch.rank || '')}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">身份 / 职业</span><input class="dp-input" id="dp-arc-ed-role" value="${esc(ch.role || '')}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">血统人种</span><input class="dp-input" id="dp-arc-ed-race" value="${esc(ch.raceLabel || '')}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">意志等级</span><input class="dp-input" id="dp-arc-ed-will" value="${esc(ch.will || '')}"></div>
              <div class="dp-field" style="margin:0"><span class="dp-label">关联关系</span><input class="dp-input" id="dp-arc-ed-relation" value="${esc(ch.relation || '')}"></div>
            </div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">身材体型（身高 / 三围 / 罩杯臀级）</span><input class="dp-input" id="dp-arc-ed-body" value="${esc(ch.body || '')}"></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">五官肌发与记忆点（发色/工艺/发型/眼型/瞳色/眼窝深/卧蚕等）</span><textarea class="dp-textarea" id="dp-arc-ed-face" rows="2" style="min-height:54px">${esc(ch.faceHair || '')}</textarea></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">性格 / 四维设定</span><textarea class="dp-textarea" id="dp-arc-ed-pers" rows="2" style="min-height:50px">${esc(ch.personality || '')}</textarea></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">日常穿搭着装</span><textarea class="dp-textarea" id="dp-arc-ed-outfit" rows="2" style="min-height:50px">${esc(ch.outfit || '')}</textarea></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">五维名器</span><input class="dp-input" id="dp-arc-ed-meiki" value="${esc(ch.meiki5d || '')}"></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">偶遇 / 作息</span><input class="dp-input" id="dp-arc-ed-routine" value="${esc(ch.routine || '')}"></div>
            <div class="dp-field" style="margin-top:6px"><span class="dp-label">隐秘弱点与背景</span><textarea class="dp-textarea" id="dp-arc-ed-weak" rows="2" style="min-height:54px">${esc(ch.weakness || '')}</textarea></div>
            <div class="dp-row" style="margin-top:8px;gap:6px">
              <button class="dp-btn emerald sm" data-act="archive-save-profile" data-name="${esc(ch.name)}">${ico('check')}保存人物介绍（优先锁定）</button>
              <button class="dp-btn gold sm" data-act="archive-save-profile-mvu" data-name="${esc(ch.name)}">${ico('refresh')}保存并同步覆盖 MVU</button>
              <button class="dp-btn sm" data-act="archive-toggle-edit-profile">取消</button>
            </div>
          ` : `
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
          `}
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

        <div class="dp-kv" style="margin-top:8px;border-color:rgba(251,191,36,0.34)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <span style="color:#fde68a;font-weight:700">母猪化扩写世界书 YAML 档案${ch.rawYaml ? `（${ch.rawYaml.length} 字 · 可直接编辑保存）` : '（暂未扩写 · 可填写要求生成或手动编写）'}</span>
            <div class="dp-row" style="gap:4px">
              <button class="dp-btn gold sm" data-act="archive-rewrite-yaml" data-name="${esc(ch.name)}">${ico('spark')}API 母猪化扩写 YAML</button>
              <button class="dp-btn sm" data-act="archive-toggle-yaml-edit">${ui.archiveEditYaml || ch.rawYaml ? '收起/展开编辑器' : '手动编写 YAML'}</button>
            </div>
          </div>
          <textarea class="dp-textarea" id="dp-char-yaml-note" rows="2" style="min-height:48px;font-size:11.5px;margin-bottom:6px" placeholder="可选：API 母猪化扩写前给它的要求或补充（如：重点强化某部位名器与丝袜癖、补充她对主角的隐秘憧憬或把柄、指定校内职位与特殊穿搭…）">${esc(ui.charYamlNote || '')}</textarea>
          ${(ch.rawYaml || ui.archiveEditYaml) ? `
            <textarea class="dp-textarea" id="dp-char-yaml-editor" rows="10" style="min-height:170px;max-height:420px;font-family:monospace;font-size:11px;line-height:1.5;color:#e2e8f0" placeholder="在此直接编写或精修角色的完整 YAML 世界书设定…">${esc(ch.rawYaml || '')}</textarea>
            <div class="dp-row" style="margin-top:6px;gap:6px">
              <button class="dp-btn emerald sm" data-act="archive-save-yaml" data-name="${esc(ch.name)}">${ico('check')}保存 YAML 修改</button>
              <button class="dp-btn primary sm" data-act="archive-push-yaml-wb" data-name="${esc(ch.name)}">${ico('upload')}保存并写入世界书</button>
              <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-char-yaml-editor">${ico('copy')}复制 YAML</button>
            </div>
          ` : ''}
        </div>

        <div class="dp-kv" style="margin-top:8px;font-family:monospace;font-size:10.5px;color:#bae6fd">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-family:sans-serif;gap:6px;flex-wrap:wrap">
            <b style="color:#fde68a">NovelAI V4.5 (N5) 生图词（可直接修改）</b>
            <div class="dp-row" style="gap:5px">
              <button class="dp-btn primary sm" data-act="archive-api-nai5-one" data-name="${esc(ch.name)}">${ico('spark')}API按设定重写N5词</button>
              <button class="dp-btn gold sm" data-act="archive-recalc-nai" data-name="${esc(ch.name)}">${ico('refresh')}本地重算</button>
              <button class="dp-btn sm" data-act="archive-weight-nai" data-name="${esc(ch.name)}" data-race="${esc(`${ch.raceLabel || ''} ${ch.skin || ''}`)}">人种加权</button>
              <button class="dp-btn emerald sm" data-act="archive-save-nai" data-name="${esc(ch.name)}">保存词条</button>
              <button class="dp-btn sm" data-act="copy-text" data-from-id="dp-char-nai-prompt">复制</button>
            </div>
          </div>
          <input class="dp-input" id="dp-char-nai-note" value="${esc(ui.charNaiNote || '')}" placeholder="可选：给API的重写要求（如：图书馆逆光全身、冷傲俯视、私密卧室坐姿...）" style="margin-bottom:6px;font-family:sans-serif;font-size:11px">
          <textarea class="dp-textarea" id="dp-char-nai-prompt" style="min-height:84px;font-family:monospace;font-size:11px;color:#bae6fd" placeholder="可自由编辑 NovelAI V4.5 英文标签；点「API按设定重写N5词」可彻底丢弃旧模板重新生成">${esc(ch.naiPrompt || buildCharacterNaiFromWorldbook(ch))}</textarea>
          ${renderPromptLabHtml({ targetId: 'dp-char-nai-prompt', charName: ch.name, raceText: `${ch.raceLabel || ''} ${ch.faceHair || ''}`, poseSys: ui.labPoseSys, outfitCat: ui.labOutfitCat })}
        </div>

        ${(() => {
          const cfg = loadConfig();
          const fTts = cfg.fishTts || {};
          const boundVid = (fTts.voices && fTts.voices[ch.name]) || '';
          const effVid = resolveVoiceForSpeaker(ch.name, fTts);
          return `
          <div class="dp-kv" style="margin-top:8px;border-color:rgba(244,114,182,0.34)">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
              <b style="color:#fbcfe8">Fish Audio 专属音色绑定</b>
              <span class="dp-badge ${boundVid ? 'emerald' : (effVid ? 'gold' : 'danger')}" style="font-size:10px">${boundVid ? '已独立绑定' : (effVid ? '沿用默认音色' : '未设音色')}</span>
            </div>
            <div class="dp-row" style="gap:5px;align-items:center">
              <input class="dp-input" id="dp-char-fish-vid" value="${esc(boundVid)}" placeholder="输入 Fish Audio 音色 ID（留空则沿用默认音色）" style="flex:1 1 180px;font-size:11px;font-family:monospace">
              <button class="dp-btn emerald sm" data-act="archive-save-fish-voice" data-name="${esc(ch.name)}">绑定音色</button>
              <button class="dp-btn gold sm" data-act="archive-test-fish-voice" data-name="${esc(ch.name)}">${ico('play')}试听</button>
              <button class="dp-btn sm" data-act="open-tts-settings">去语音设置</button>
            </div>
          </div>`;
        })()}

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
          <button class="dp-btn ${ch.isMvuLive ? 'violet' : 'emerald'} sm" data-act="archive-push-mvu" data-name="${esc(ch.name)}">${ico(ch.isMvuLive ? 'refresh' : 'plus')}${ch.isMvuLive ? '重新同步覆写MVU' : '建档入MVU状态栏'}</button>
          ${ch.isMvuLive ? `<button class="dp-btn danger sm" data-act="archive-remove-mvu" data-name="${esc(ch.name)}">${ico('trash')}从MVU目标档案删除</button>` : ''}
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

  const selectedSet = new Set(Array.isArray(ui.archiveSelected) ? ui.archiveSelected : []);
  const selectedCount = selectedSet.size;
  const n5DoneFilteredCount = filtered.filter(ch => !!ch.nai5ApiAt).length;
  const pendingN5Count = filtered.filter(ch => !ch.nai5ApiAt).length;

  const arTriChips = [
    ['mvu', 'MVU在线'],
    ['live', '夜场直播'],
    ['bounty', '悬赏任务'],
    ['intel', '情报档案'],
    ['crossover', '同人原著'],
    ['nai5', 'N5词'],
    ['hasImg', '已有图'],
    ['noImg', '缺图待补'],
    ['hs', '高中'],
    ['uni', '大学'],
    ['adult', '成年']
  ];

  const tabs = [
    ['all', `全部 (${list.length})`],
    ['mvu', `MVU在线 (${filterCharactersByBucket(list, 'mvu').length})`],
    ['live', `夜场直播 (${filterCharactersByBucket(list, 'live').length})`],
    ['bounty', `悬赏任务 (${filterCharactersByBucket(list, 'bounty').length})`],
    ['intel', `情报档案 (${filterCharactersByBucket(list, 'intel').length})`],
    ['crossover', `原著同人 (${filterCharactersByBucket(list, 'crossover').length})`],
    ['hs', `高中部 (${filterCharactersByBucket(list, 'hs').length})`],
    ['uni', `大学部 (${filterCharactersByBucket(list, 'uni').length})`],
    ['adult', `成年/教师/人妻 (${filterCharactersByBucket(list, 'adult').length})`],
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
      <div class="dp-kv" style="margin-top:8px;padding:8px 10px">
        <div class="dp-row" style="justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
          <span class="dp-sub" style="color:#fbcfe8;font-weight:700">勾选批量生成 / 覆盖重刷（已勾选 <b style="color:#fde68a">${selectedCount}</b> 人）</span>
          <div class="dp-row" style="gap:4px">
            <button class="dp-btn sm" data-act="archive-select-page">全选本页</button>
            <button class="dp-btn sm" data-act="archive-select-top10">选前10人</button>
            <button class="dp-btn sm" data-act="archive-select-n5done">选已生N5(${n5DoneFilteredCount})</button>
            <button class="dp-btn sm" data-act="archive-select-missing">选缺图</button>
            ${selectedCount ? `<button class="dp-btn danger sm" data-act="archive-select-clear">清空(${selectedCount})</button>` : ''}
          </div>
        </div>
        <input class="dp-input" id="dp-archive-nai5-note" value="${esc(ui.archiveNai5Note || '')}" placeholder="可选：给API的N5重写要求（如：结合人设场景全身构图/不要只换衣服/强调发色瞳色氛围...）" style="margin-bottom:7px;font-size:11px">
        <div class="dp-row" style="gap:6px">
          <button class="dp-btn gold sm" data-act="archive-batch-nai5-10">${ico('spark')}${selectedCount ? `API重写已选 ${selectedCount} 人 N5 词(覆盖旧词)` : `API生成待补 N5 词 (前${Math.min(10, pendingN5Count || filtered.length)}人)`}</button>
          <button class="dp-btn primary sm" data-act="archive-batch-gen-missing">${ico('image')}${selectedCount ? `按勾选批量生图 (${selectedCount}人)` : `批量补齐缺图 (最多8人·缺${missingImgCount})`}</button>
          <button class="dp-btn emerald sm" data-act="archive-batch-fix-nai">本地补全同人/NAI词</button>
        </div>
        <div class="dp-sub" style="margin-top:5px;font-size:10.5px;color:#cbd5e1">
          支持任意勾选人物（包括已生成过 <b>N5词</b> 或已有图的角色）：勾选后点「API重写」会彻底丢弃旧模板，让 AI 逐一阅读完整设定重新撰写专属场景、神态与体貌 N5 提示词；勾选后点「批量生图」也可直接重画已选人物立绘。
        </div>
      </div>
    </div>

    <div class="dp-tabs dp-tabs-wrap">
      ${tabs.map(([id, lb]) => `<button class="dp-tab ${filter === id ? 'active' : ''}" data-act="archive-filter" data-val="${id}">${lb}</button>`).join('')}
    </div>

    ${filtered.length === 0 ? `<div class="dp-empty">「${esc(tabs.find(t => t[0] === filter)?.[1] || filter)}」分类下暂无匹配人物<br>点右上角「重扫世界书」或生成悬赏/情报/主播，或待正文触发小白X总结</div>` : `
      ${shown.map(ch => {
        const isSel = selectedSet.has(ch.name);
        return `
        <div class="dp-card" style="cursor:pointer;${isSel ? 'border-color:rgba(244,114,182,0.7);background:rgba(244,114,182,0.06)' : ''}" data-act="archive-open-char" data-name="${esc(ch.name)}">
          <div class="dp-row" style="justify-content:space-between;gap:8px;flex-wrap:nowrap">
            <div class="dp-row" style="gap:8px;min-width:0;flex:1;flex-wrap:nowrap">
              <button type="button" class="dp-select-box ${isSel ? 'checked' : ''}" data-act="archive-toggle-select" data-name="${esc(ch.name)}" title="勾选用于API重写N5词或批量生图">${isSel ? ico('check') : ''}</button>
              ${avatarHtml(ch.name, ch.avatarId)}
              <div style="min-width:0;flex:1">
                <div class="dp-card-title" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                  <span>${esc(ch.name)}</span>
                  ${ch.isMvuLive ? `<span class="dp-badge emerald">MVU在线</span>` : ''}
                  ${(() => {
                    const cls = classifyCharacter(ch);
                    return [
                      cls.live ? '<span class="dp-badge rose">夜场直播</span>' : '',
                      cls.bounty ? '<span class="dp-badge gold">悬赏任务</span>' : '',
                      cls.intel ? '<span class="dp-badge violet">情报档案</span>' : ''
                    ].filter(Boolean).join('');
                  })()}
                  ${ch.isCrossover ? `<span class="dp-badge gold">同人原著</span>` : ''}
                  ${ch.nai5ApiAt ? `<span class="dp-badge cyan">N5词</span>` : ''}
                  ${ch.isApiGenerated ? `<span class="dp-badge violet">API生成</span>` : ''}
                  ${ch.rank ? `<span class="dp-badge rose">${esc(ch.rank)}</span>` : ''}
                </div>
                <div class="dp-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ch.role || ch.relation || ch.body || ch.sources.join(' · '))}</div>
                <div class="dp-sub" style="font-size:10px;color:var(--dp-gold)">${esc(ch.sources.slice(0, 2).join(' · '))}${ch.favor ? ' · ' + esc(ch.favor) : ''}</div>
              </div>
            </div>
            <div class="dp-row" style="gap:5px;flex-shrink:0">
              ${ch.isMvuLive ? `<button class="dp-btn danger sm" data-act="archive-remove-mvu" data-name="${esc(ch.name)}" title="从MVU状态栏目标档案删除" style="padding:4px 7px;font-size:10px">${ico('trash')}删MVU</button>` : ''}
              <span class="dp-badge">详情</span>
            </div>
          </div>
        </div>`;
      }).join('')}
      ${filtered.length > shown.length ? `<button class="dp-btn sm full" style="margin-top:4px" data-act="archive-show-more">展开更多角色（当前显示 ${shown.length}/${filtered.length} 人）</button>` : ''}
    `}
  `;
}

function buildCompactCharPromptFacts(ch) {
  const facts = {
    姓名: ch.name,
    来源: Array.isArray(ch.sources) ? ch.sources.join(' / ') : (ch.source || ''),
    年龄: ch.age || '',
    关联关系: ch.relation || '',
    魔导境界: ch.rank || '',
    身份职业: ch.role || '',
    战斗职业: ch.combatClass || '',
    社会身份或副职: ch.socialJob || '',
    出身家族: [ch.origin, ch.familyName].filter(Boolean).join(' · '),
    血统人种: ch.raceLabel || '',
    身材体型: ch.body || [ch.heightCm ? `${ch.heightCm}cm` : '', ch.bwh || '', ch.cup ? `${ch.cup}杯` : ''].filter(Boolean).join(' · '),
    意志等级: ch.will || '',
    性格特点: ch.personality || '',
    五官肌发: ch.faceHair || '',
    日常穿搭: ch.outfit || '',
    五维名器: ch.meiki5d || '',
    作息偶遇: ch.routine || '',
    隐秘弱点: ch.weakness || '',
    当前状态与好感: ch.mvuExtra || ch.favor || ''
  };
  if (ch.rawYaml) {
    facts.已有设定参考摘录 = String(ch.rawYaml).slice(0, 1800);
  }
  return Object.fromEntries(Object.entries(facts).filter(([, v]) => String(v || '').trim() !== ''));
}

function cleanGeneratedYaml(rawText) {
  let s = String(rawText || '').trim();
  const fence = s.match(/^```(?:ya?ml)?\s*\r?\n([\s\S]*?)\r?\n?```$/i);
  if (fence) s = fence[1].trim();
  return s;
}

export async function saveCharacterManualEdits(name, patch = {}, syncToMvu = false) {
  const nm = String(name || '').trim();
  if (!nm) throw new Error('缺少角色姓名');
  const cleanPatch = {};
  const allowed = ['age', 'rank', 'role', 'raceLabel', 'body', 'will', 'relation', 'personality', 'faceHair', 'outfit', 'meiki5d', 'routine', 'weakness', 'naiPrompt', 'rawYaml'];
  for (const k of allowed) {
    if (patch[k] !== undefined) cleanPatch[k] = String(patch[k] ?? '').trim();
  }
  const st = loadPhoneState();
  const prev = st.characterArchive?.[nm] || { name: nm, photoIds: [] };
  const backup = { ...(prev._preOverrideBackup && typeof prev._preOverrideBackup === 'object' ? prev._preOverrideBackup : {}) };
  for (const k of Object.keys(cleanPatch)) {
    if (!(k in backup)) backup[k] = prev[k] !== undefined ? prev[k] : '';
  }
  const nextOverrides = { ...(prev.userOverrides && typeof prev.userOverrides === 'object' ? prev.userOverrides : {}), ...cleanPatch };
  upsertCharacterArchive({
    name: nm,
    ...cleanPatch,
    userOverrides: nextOverrides,
    _preOverrideBackup: backup
  });

  // Two-way sync: automatically mirror manual edits back into 机密档案 (暗网情报库) & 暗网委托 so Archive and Intel stay 100% unified!
  try {
    const sdNow = readMvuVars().stat_data;
    const hasCoreIntel = !!(sdNow?.暗网情报库 && sdNow.暗网情报库[nm]);
    const hasRelIntel = Object.values(sdNow?.暗网情报库 || {}).some(e => Array.isArray(e?.相关人员档案) && e.相关人员档案.some(rp => rp && rp.姓名 === nm));
    const hasBounty = Object.values(sdNow?.暗网委托 || {}).some(t => t && (t.目标 === nm || (Array.isArray(t.相关人员档案) && t.相关人员档案.some(rp => rp && rp.姓名 === nm))));
    if (hasCoreIntel || hasRelIntel || hasBounty) {
      await writeMvuVars((d) => {
        if (d.暗网情报库 && d.暗网情报库[nm]) {
          const e = d.暗网情报库[nm];
          if (cleanPatch.age !== undefined) e.年龄 = cleanPatch.age;
          if (cleanPatch.rank !== undefined) e.魔导阶级 = cleanPatch.rank;
          if (cleanPatch.role !== undefined) e.具体职业 = cleanPatch.role;
          if (cleanPatch.raceLabel !== undefined) e.血统人种 = cleanPatch.raceLabel;
          if (cleanPatch.body !== undefined) e.身材体型 = cleanPatch.body;
          if (cleanPatch.will !== undefined) e.意志等级 = cleanPatch.will;
          if (cleanPatch.personality !== undefined) e.性格 = cleanPatch.personality;
          if (cleanPatch.faceHair !== undefined) e.五官肌发 = cleanPatch.faceHair;
          if (cleanPatch.outfit !== undefined) e.日常穿搭 = cleanPatch.outfit;
          if (cleanPatch.meiki5d !== undefined) e.五维预备名器 = cleanPatch.meiki5d;
          if (cleanPatch.routine !== undefined) {
            const parts = cleanPatch.routine.split(/[｜|]/);
            e.偶遇地点 = (parts[0] || '').trim();
            if (parts.length > 1) e.常去原因 = parts.slice(1).join('｜').trim();
          }
          if (cleanPatch.weakness !== undefined) e.隐秘弱点与背景 = cleanPatch.weakness;
          if (cleanPatch.naiPrompt !== undefined) e.生图英文提示词 = cleanPatch.naiPrompt;
          if (cleanPatch.rawYaml !== undefined) e.YAML设定 = cleanPatch.rawYaml;
        }
        const syncRelArr = (arr) => {
          if (!Array.isArray(arr)) return;
          for (const rp of arr) {
            if (!rp || rp.姓名 !== nm) continue;
            if (cleanPatch.age !== undefined) rp.年龄 = cleanPatch.age;
            if (cleanPatch.rank !== undefined) rp.魔导阶级 = cleanPatch.rank;
            if (cleanPatch.role !== undefined) rp.身份职业 = cleanPatch.role;
            if (cleanPatch.raceLabel !== undefined) rp.血统人种 = cleanPatch.raceLabel;
            if (cleanPatch.body !== undefined) rp.身材体型 = cleanPatch.body;
            if (cleanPatch.will !== undefined) rp.意志等级 = cleanPatch.will;
            if (cleanPatch.personality !== undefined) rp.性格特点 = cleanPatch.personality;
            if (cleanPatch.faceHair !== undefined) rp.五官肌发 = cleanPatch.faceHair;
            if (cleanPatch.outfit !== undefined) rp.日常穿搭 = cleanPatch.outfit;
            if (cleanPatch.meiki5d !== undefined) rp.五维预备名器 = cleanPatch.meiki5d;
            if (cleanPatch.weakness !== undefined) rp.隐秘弱点 = cleanPatch.weakness;
            if (cleanPatch.naiPrompt !== undefined) rp.生图提示词 = cleanPatch.naiPrompt;
          }
        };
        for (const e of Object.values(d.暗网情报库 || {})) syncRelArr(e?.相关人员档案);
        for (const t of Object.values(d.暗网委托 || {})) {
          if (!t) continue;
          if (t.目标 === nm && t.目标档案) {
            const p = t.目标档案;
            if (cleanPatch.rank !== undefined) { t.魔导阶级 = cleanPatch.rank; p.魔导阶级 = cleanPatch.rank; }
            if (cleanPatch.role !== undefined) p.身份职业 = cleanPatch.role;
            if (cleanPatch.raceLabel !== undefined) p.血统人种 = cleanPatch.raceLabel;
            if (cleanPatch.body !== undefined) p.身材体型 = cleanPatch.body;
            if (cleanPatch.will !== undefined) p.意志等级 = cleanPatch.will;
            if (cleanPatch.personality !== undefined) p.性格 = cleanPatch.personality;
            if (cleanPatch.faceHair !== undefined) p.五官肌发 = cleanPatch.faceHair;
            if (cleanPatch.outfit !== undefined) p.日常穿搭 = cleanPatch.outfit;
            if (cleanPatch.meiki5d !== undefined) p.五维预备名器 = cleanPatch.meiki5d;
            if (cleanPatch.weakness !== undefined) p.隐秘弱点与背景 = cleanPatch.weakness;
            if (cleanPatch.naiPrompt !== undefined) p.生图英文提示词 = cleanPatch.naiPrompt;
          }
          syncRelArr(t.相关人员档案);
        }
      });
    }
  } catch {}

  _unifiedCharCache = { key: '', list: [] };
  let syncedMvu = false;
  if (syncToMvu) {
    await pushArchiveCharToMvu(nm);
    syncedMvu = true;
  }
  return { ok: true, syncedMvu };
}

export function resetCharacterManualOverrides(name) {
  const nm = String(name || '').trim();
  const st = loadPhoneState();
  const rec = st.characterArchive && st.characterArchive[nm];
  if (rec) {
    if (rec._preOverrideBackup && typeof rec._preOverrideBackup === 'object') {
      for (const [k, v] of Object.entries(rec._preOverrideBackup)) {
        rec[k] = v;
      }
      delete rec._preOverrideBackup;
    }
    delete rec.userOverrides;
    savePhoneState(st);
    _unifiedCharCache = { key: '', list: [] };
    return true;
  }
  return false;
}

export async function rewriteCharacterYamlAndSave(name, extraNote = '') {
  const list = collectUnifiedCharacters();
  const ch = list.find(x => x.name === name);
  if (!ch) throw new Error('未找到该角色档案');
  const cfg = loadConfig();
  const compactFacts = buildCompactCharPromptFacts(ch);
  const reqLine = String(extraNote || '').trim()
    ? `\n\n【玩家本次生成的最高优先级补充与定制要求（务必逐条融入 YAML 设定中）】\n${String(extraNote).trim()}`
    : '';
  const raw = await callDarknetLLM(
    cfg.prompts.loreWriteChar,
    `请保留下列已知角色事实，将其彻底按色情化/母猪化/极度反差重构并写为完整 YAML 设定（只输出纯 YAML，不要加 markdown 代码块）：\n${JSON.stringify(compactFacts, null, 2)}${reqLine}`,
    { jsonMode: false, maxTokens: Math.max(5200, Number(cfg.maxTokens) || 5200) }
  );
  const yaml = cleanGeneratedYaml(raw);
  if (!yaml) throw new Error('AI 未返回有效的 YAML 文本');
  upsertCharacterArchive({ name, rawYaml: yaml, userOverrides: { rawYaml: yaml } });

  const targetBook = await resolveTargetWriteBook();
  if (!targetBook) {
    return { yaml, wroteBook: '', writeError: '未检测到可写入的世界书（请先在酒馆绑定世界书或在【世界书工坊】选定目标写入书）' };
  }
  try {
    const res = await upsertWorldbookCharacterEntry(targetBook, name, yaml);
    await preloadWorldbookCharacters(true);
    return { yaml, wroteBook: res.bookName, writeMode: res.mode, writeError: '' };
  } catch (e) {
    return { yaml, wroteBook: '', writeError: e?.message || String(e), bookAttempted: targetBook };
  }
}

export async function pushExistingYamlToWorldbook(name, editedYaml = '') {
  const list = collectUnifiedCharacters();
  const ch = list.find(x => x.name === name);
  const st = loadPhoneState();
  const yaml = cleanGeneratedYaml(editedYaml || ch?.rawYaml || st.characterArchive?.[name]?.rawYaml || '');
  if (!yaml) throw new Error('该角色还没有可写入的 YAML 设定，请先点击「API 母猪化扩写 YAML」或手动编写');
  upsertCharacterArchive({ name, rawYaml: yaml, userOverrides: { rawYaml: yaml } });
  const res = await upsertWorldbookCharacterEntry('', name, yaml);
  await preloadWorldbookCharacters(true);
  return res;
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

function clipShort(str, maxLen = 28, fallback = '') {
  const s = String(str || '').replace(/\s+/g, ' ').trim();
  if (!s) return fallback;
  return s.length > maxLen ? s.slice(0, maxLen) + '…' : s;
}

function normalizeRankForMvu(rankStr = '') {
  const s = String(rankStr || '').trim();
  const m = s.match(/(无等级\(F级\)|未入阶\/见习|未入阶|一阶[^\s，,｜|]*|二阶[^\s，,｜|]*|三阶[^\s，,｜|]*|四阶[^\s，,｜|]*|五阶[^\s，,｜|]*)/);
  if (m) return m[1].slice(0, 12);
  return clipShort(s, 12, '一阶魔导士');
}

function parsePersonalityParts(persStr = '', fallbackObj = null) {
  if (fallbackObj && typeof fallbackObj === 'object' && fallbackObj.底色) return fallbackObj;
  const s = String(persStr || '');
  const pickTag = (re) => {
    const m = s.match(re);
    return m ? m[1].trim() : '';
  };
  const base = pickTag(/底色\[([^\]]+)\]/) || clipShort(s.split(/[·｜|]/)[0], 18, '表面端庄');
  const tone = pickTag(/主色调\[([^\]]+)\]/) || '高冷反差';
  const dot = pickTag(/点缀\[([^\]]+)\]/) || '隐秘渴爱';
  const kink = pickTag(/色气点\[([^\]]+)\]/) || '反差母猪化';
  return { 底色: base, 主色调: tone, 点缀: dot, 色气点: kink };
}

function parseAppearanceParts(ch, prevAp = {}, fbAp = {}) {
  const srcAp = (ch.appearanceObj && typeof ch.appearanceObj === 'object') ? ch.appearanceObj : {};
  const out = String(ch.outfit || '');
  const fh = String(ch.faceHair || '');
  const skin = String(ch.skin || '');
  const get = (src, re, def = '') => {
    const m = src.match(re);
    return m ? m[1].trim() : def;
  };
  const SHOE_OR_ACC_RE = /(?:高跟|高跟鞋|凉鞋|短靴|长靴|单鞋|乐福鞋|小皮鞋|木屐|草履|跑鞋|拖鞋|飞机鞋|潮鞋|丝袜|连裤袜|长筒袜|过膝袜|网袜|手套|乳贴)$/;
  let rawTop = srcAp.上衣款式 || get(out, /上衣[:：]\s*([^·｜|\n]+)/, prevAp.上衣款式 || '');
  if (SHOE_OR_ACC_RE.test(String(rawTop || '').trim())) rawTop = '';
  const top = rawTop || fbAp.上衣款式 || clipShort(out, 36, '学院半透制服');
  const silkFull = get(out, /丝袜[:：]\s*([^·｜|\n]+)/, '');
  const silkColM = (silkFull || out).match(/(珍珠白|油亮纯白|纯黑|漆黑|炭灰|灰紫|深灰|酒红|肉色|黑色|白色)/);
  const silkDenM = (silkFull || out).match(/(极薄透肉|油光透肉|半透微光|雾面哑光|天鹅绒|\d+D)/);
  const silkTypeM = (silkFull || out).match(/(油光连裤丝袜|连裤丝袜|过膝丝袜|蕾丝吊带丝袜|吊带袜|大腿袜|长筒袜|丝袜)/);
  const gloveFull = get(out, /(?:长手套|手套)[:：]\s*([^·｜|\n]+)/, '');
  const shoeFull = get(out, /鞋[:：]\s*([^·｜|\n]+)/, '');
  const heelM = (shoeFull || out).match(/(\d{1,2})\s*cm/i);
  const braFull = srcAp.内裤款式 || get(out, /(?:内衣|内裤)[:：]\s*([^·｜|\n]+)/, prevAp.内裤款式 || fbAp.内裤款式 || '半透明蕾丝内裤');

  const parsedFh = parseFaceHairStructuredFields(fh, skin);
  const hairStyle = srcAp.发型 || parsedFh.hairStyle || prevAp.发型 || fbAp.发型 || '及腰长发';
  const hairCol = srcAp.发色 || parsedFh.hairColor || prevAp.发色 || fbAp.发色 || '乌黑';
  const hairCraft = srcAp.发色工艺 || parsedFh.hairCraft || prevAp.发色工艺 || fbAp.发色工艺 || '丝缎光泽';
  const eyeParts = [parsedFh.eyeShape, parsedFh.eyeColor].filter(Boolean);
  const skinParts = [parsedFh.skin, parsedFh.skinQ].filter(Boolean);
  const temper = srcAp.面部气质 || parsedFh.temper || prevAp.面部气质 || fbAp.面部气质 || '冷艳高贵';
  const memo = srcAp.记忆点 || parsedFh.memory || prevAp.记忆点 || fbAp.记忆点 || '眼角细微泪痣';

  const cleanTop = clipShort(top, 42, '学院半透制服');
  const cleanSilkType = srcAp.丝袜款型 || (silkTypeM ? silkTypeM[1] : (prevAp.丝袜款型 || fbAp.丝袜款型 || '油光连裤丝袜'));
  const cleanSilkCol = srcAp.丝袜颜色 || (silkColM ? silkColM[1] : (prevAp.丝袜颜色 || fbAp.丝袜颜色 || '纯黑'));
  const cleanSilkDen = srcAp.丝袜材质质感 || (silkDenM ? silkDenM[1] : (prevAp.丝袜材质质感 || fbAp.丝袜材质质感 || '极薄透肉'));
  const cleanGloveType = clipShort(srcAp.手套款型 || gloveFull.replace(/[（(][^）)]*[）)]/g, '').trim(), 20, prevAp.手套款型 || fbAp.手套款型 || '标准贴臂长手套');
  const cleanGloveCol = srcAp.手套颜色 || (silkColM ? silkColM[1] : (prevAp.手套颜色 || fbAp.手套颜色 || '纯黑'));
  const cleanShoeType = clipShort(srcAp.高跟款式 || shoeFull.replace(/[（(][^）)]*[）)]/g, '').trim(), 20, prevAp.高跟款式 || fbAp.高跟款式 || '尖头细高跟');
  const cleanHeelCm = Number.isFinite(Number(srcAp.高跟跟高cm)) ? Number(srcAp.高跟跟高cm) : (heelM ? Math.max(0, Math.min(20, Number(heelM[1]))) : (prevAp.高跟跟高cm ?? fbAp.高跟跟高cm ?? 10));
  const cleanBra = clipShort(braFull, 24, '半透明蕾丝内裤');

  const prevWb = Array.isArray(prevAp.衣柜) ? prevAp.衣柜.filter(Boolean) : [];
  const hasRichWb = prevWb.some(x => (String(x).includes('｜') || String(x).includes('|')) && !/上装:[^｜|]*(?:高跟|凉鞋|短靴|长靴|单鞋|乐福鞋|小皮鞋|木屐|草履|跑鞋|拖鞋|飞机鞋)/.test(String(x)));
  const structuredDaily = `[日常] ${cleanTop}（建档常服）｜上装:${cleanTop}｜丝袜:${cleanSilkCol}${cleanSilkDen}${cleanSilkType}｜手套:${cleanGloveCol}${cleanGloveType}｜鞋履:${cleanShoeType}(${cleanHeelCm}cm)｜内裤:${cleanBra}`;

  const merged = {
    上衣款式: cleanTop,
    丝袜款型: cleanSilkType,
    丝袜颜色: cleanSilkCol,
    丝袜材质质感: cleanSilkDen,
    手套款型: cleanGloveType,
    手套颜色: cleanGloveCol,
    高跟款式: cleanShoeType,
    高跟跟高cm: cleanHeelCm,
    内裤款式: cleanBra,
    发型: clipShort(hairStyle, 26, '及腰长发'),
    妆容: srcAp.妆容 || prevAp.妆容 || '精致冷艳淡妆',
    末次换装日: (typeof prevAp.末次换装日 === 'string' && prevAp.末次换装日.trim()) ? prevAp.末次换装日 : '无',
    衣柜: hasRichWb ? prevWb : [structuredDaily],
    发色: clipShort(hairCol, 16, '乌黑'),
    发色工艺: clipShort(hairCraft, 16, '丝缎柔光'),
    眼型: clipShort(srcAp.眼型 || eyeParts[0] || prevAp.眼型 || fbAp.眼型 || '修长凤眼', 16, '修长凤眼'),
    瞳色: clipShort(srcAp.瞳色 || eyeParts[1] || prevAp.瞳色 || fbAp.瞳色 || '深邃暮紫', 16, '深邃暮紫'),
    肤色: clipShort(srcAp.肤色 || skinParts[0] || prevAp.肤色 || fbAp.肤色 || '象牙白', 16, '象牙白'),
    肌肤质感: clipShort(srcAp.肌肤质感 || skinParts[1] || prevAp.肌肤质感 || fbAp.肌肤质感 || '细腻凝脂肌', 16, '细腻凝脂肌'),
    面部气质: clipShort(temper, 18, '冷艳知性'),
    记忆点: clipShort(memo, 20, '眼尾微挑'),
    丝袜破损阶段: Number.isFinite(Number(prevAp.丝袜破损阶段)) ? Math.max(0, Math.min(4, Math.round(Number(prevAp.丝袜破损阶段)))) : 0,
    手套破损: prevAp.手套破损 || '完好',
    体液污染: prevAp.体液污染 || '无',
    妆容崩坏: prevAp.妆容崩坏 || '无'
  };
  return merged;
}

export function buildCanonicalMvuMage(ch, prev = {}) {
  const ageRaw = parseInt(String(ch.age || prev.年龄 || '20'), 10) || 20;
  const ageNum = Math.max(18, Math.min(45, ageRaw));
  const isForeign = /异域|混血|北欧|斯拉夫|拉美|黑皮|欧美/.test(`${ch.raceLabel || ''} ${ch.origin || ''}`);
  // Roll a fallback EJS skeleton ONLY to backfill missing fields on older sparse / legacy related characters
  const fbSk = rollFullSkeleton({}, { forceForeign: isForeign, forceLocal: !isForeign });
  const bwhInfo = deriveBwhFromBodyText(ch.body || ch.rawYaml || '', String(ageNum), isForeign);
  const heightCm = Number(ch.heightCm) || prev?.体型?.身高cm || bwhInfo.heightCm;
  const bwhStr = ch.bwh || prev?.体型?.三围 || bwhInfo.bwh;
  const cupStr = ch.cup || prev?.体型?.罩杯 || bwhInfo.cup;
  const hipLvNum = Math.max(1, Math.min(7, Number(ch.hipLv) || prev?.体型?.臀级 || bwhInfo.hipLv));
  const tplStr = clipShort(ch.bodyTemplate || bwhInfo.template || prev?.体型?.身材模板 || fbSk.bodyTemplate || '肥美型', 12, '肥美型');

  const parsedMeiki = (ch.meikiObj && ch.meikiObj.main) ? ch.meikiObj : parseMeiki5dObject(ch.meiki5d || '');
  const prevPs = (prev.性格 && typeof prev.性格 === 'object') ? prev.性格 : {};
  const persParts = parsePersonalityParts(ch.personality || '', ch.personalityObj || fbSk.personalityObj);

  const mqiMain = clipShort(parsedMeiki.main || prevPs.名器类型 || fbSk.meikiObj?.main || '刮磨类·绵褶型', 18, '刮磨类·绵褶型');
  const mqiOverlay = clipShort(parsedMeiki.overlay || prevPs.屄扩充名器 || fbSk.meikiObj?.overlay || '含羞草', 16, '含羞草');
  const mqiOral = clipShort(parsedMeiki.oral || prevPs.口腔名器 || fbSk.meikiObj?.oral || '温热吸啜类·蜜罐型', 18, '温热吸啜类·蜜罐型');
  const mqiAnal = clipShort(parsedMeiki.anal || prevPs.后庭名器 || fbSk.meikiObj?.anal || '紧锁环箍类·金钱眼型', 18, '紧锁环箍类·金钱眼型');
  const mqiHip = clipShort(parsedMeiki.hip || prevPs.臀部名器 || fbSk.meikiObj?.hip || '夹持肉浪类·玉山自摆型', 18, '夹持肉浪类·玉山自摆型');

  // Split role into concise 身份 + 战斗职业 + 社会身份或副职 so statusbar chips NEVER overflow!
  const rawRole = String(ch.role || prev.身份 || '在籍魔导士');
  const roleMain = clipShort(rawRole.split(/[｜|]/)[0].trim(), 24, '圣樱院在籍魔导士');
  const combatM = rawRole.match(/战斗[:：]\s*([^｜|]+)/);
  const socialM = rawRole.match(/(?:兼职|副职|正式|专心学业|特聘)[^:：]*[:：]\s*([^｜|]+)/);
  const combatClass = clipShort(ch.combatClass || (combatM ? combatM[1] : '') || prev.战斗职业 || fbSk.combatClass || '均衡魔导士', 20, '均衡魔导士');
  const socialJob = clipShort(ch.socialJob || (socialM ? socialM[1] : '') || prev.社会身份或副职 || fbSk.socialJob || '无', 24, '无');
  const originRaw = String(ch.origin || ch.raceLabel || prev.出身 || fbSk.origin || '庶民');
  const originVal = /华族|名门/.test(originRaw) ? '华族名门' : (/财阀|官僚/.test(originRaw) ? '财阀官僚' : (/异域|混血|外籍|欧美|斯拉夫|拉美|北欧/.test(originRaw) ? clipShort(originRaw, 12, '外籍精英') : '庶民'));
  const familyNameVal = clipShort(ch.familyName || prev.家族名 || (originVal === '华族名门' || originVal === '财阀官僚' ? `${String(ch.name || '').slice(0, 2)}家` : '无'), 14, '无');

  const devStage = ch.devStage || prev.发育阶段 || (ageNum >= 25 ? '成年定型期' : (ageNum >= 21 ? '大学部巅峰发育期' : '高中部成长发育期'));
  const prevBd = (prev.体型 && typeof prev.体型 === 'object') ? prev.体型 : {};
  const prevAp = (prev.外观 && typeof prev.外观 === 'object') ? prev.外观 : {};
  const apObj = parseAppearanceParts(ch, prevAp, fbSk.appearanceObj || {});
  const willRaw = String(ch.will || prev.意志等级 || fbSk.will || '普通');
  const willVal = /脆弱/.test(willRaw) ? '脆弱' : (/坚固/.test(willRaw) ? '坚固' : '普通');

  const relNet = (prev.关系网 && typeof prev.关系网 === 'object') ? { ...prev.关系网 } : {};
  if (ch.relation) {
    const relM = String(ch.relation).match(/^(.+?)的(.+)$/);
    if (relM && relM[1] && relM[1] !== ch.name) relNet[relM[1].trim()] = clipShort(relM[2].trim(), 16, '关联');
  }

  const cleanPrevVal = (v) => {
    const s = String(v || '').trim();
    if (!s || /[…\.]{1,3}$/.test(s)) return '';
    return s;
  };
  const prevOutfitClean = (() => {
    const s = cleanPrevVal(prev.衣着);
    if (!s) return '';
    const firstSeg = s.split(/[·｜|\n]/)[0].trim();
    if (/(?:高跟|凉鞋|短靴|长靴|单鞋|乐福鞋|小皮鞋|木屐|草履|跑鞋|拖鞋|飞机鞋)$/.test(firstSeg)) return '';
    return s;
  })();

  return {
    ...prev,
    身份: roleMain,
    境界: normalizeRankForMvu(ch.rank || prev.境界 || prev.魔导阶级 || '一阶魔导士'),
    战斗职业: combatClass,
    社会身份或副职: socialJob,
    出身: originVal,
    家族名: familyNameVal,
    年龄: ageNum,
    发育阶段: devStage,
    堕落值: Number.isFinite(Number(prev.堕落值)) ? Number(prev.堕落值) : 0,
    性欲值: Number.isFinite(Number(prev.性欲值)) ? Number(prev.性欲值) : 35,
    意志等级: willVal,
    处女膜: prev.处女膜 || '完整',
    宫颈结界: prev.宫颈结界 || '紧闭',
    面具状态: prev.面具状态 || '完整',
    收编状态: prev.收编状态 || '未收编',
    容貌: clipShort(ch.faceHair || cleanPrevVal(prev.容貌) || `${apObj.发色}${apObj.发型} · ${apObj.瞳色} · ${apObj.肤色}`, 90, '冷艳精致'),
    衣着: clipShort(ch.outfit || prevOutfitClean || `${apObj.上衣款式} · ${apObj.丝袜颜色}${apObj.丝袜款型}`, 110, '学院制服配丝袜长手套'),
    名器形态: clipShort(`${mqiMain} / ${mqiOverlay}`, 32, mqiMain),
    把柄: clipShort(ch.weakness || cleanPrevVal(prev.把柄) || '无', 100, '无'),
    预约: prev.预约 || '无',
    堕落阶段: prev.堕落阶段 || '端庄伪装期',
    当前衣着状态: prev.当前衣着状态 || '整洁完好',
    体内残留: prev.体内残留 || '无',
    CAD后门状态: prev.CAD后门状态 || '未植入',
    关系网: relNet,
    体型: {
      罩杯: cupStr,
      臀级: hipLvNum,
      身材模板: tplStr,
      身高cm: Math.max(145, Math.min(225, heightCm)),
      三围: bwhStr,
      罩杯晋升计数: prevBd.罩杯晋升计数 ?? 0,
      臀级晋升计数: prevBd.臀级晋升计数 ?? 0,
      泌乳状态: prevBd.泌乳状态 || '无',
      日泌乳量ml: prevBd.日泌乳量ml ?? 0,
      胀奶程度: prevBd.胀奶程度 || '无'
    },
    性格: {
      底色: clipShort(persParts.底色, 18, '表面端庄'),
      主色调: clipShort(persParts.主色调, 22, '高冷反差'),
      点缀: clipShort(persParts.点缀, 18, '隐秘渴爱'),
      色气点: clipShort(persParts.色气点, 24, '反差母猪化'),
      名器类型: mqiMain,
      屄扩充名器: mqiOverlay,
      口腔名器: mqiOral,
      后庭名器: mqiAnal,
      臀部名器: mqiHip,
      反差主打方向: cleanPrevVal(prevPs.反差主打方向) || clipShort(ch.personalityObj?.反差主打方向 || ch.weakness || `${persParts.底色}×${persParts.色气点}`, 120, '端庄崩坏母猪反差')
    },
    外观: apObj,
    血纹: (prev.血纹 && typeof prev.血纹 === 'object') ? prev.血纹 : {
      有无血纹: /华族|名门|财阀/.test(originVal),
      显化部位: /华族|名门|财阀/.test(originVal) ? '额间/后腰' : '无',
      色系: /华族|名门/.test(originVal) ? '紫金' : (/财阀/.test(originVal) ? '青碧' : '无'),
      形态: /华族|名门|财阀/.test(originVal) ? '世家细枝纹' : '无',
      当前光泽状态: '微光蛰伏',
      耻辱暴露度: 0
    },
    魔核感知HUD: (prev.魔核感知HUD && typeof prev.魔核感知HUD === 'object') ? prev.魔核感知HUD : {
      脑核状态: '清醒压抑',
      乳核状态: '温热敏感',
      宫核状态: '紧闭待启',
      综合发热等级: '微热'
    },
    肉体改造: (prev.肉体改造 && typeof prev.肉体改造 === 'object') ? prev.肉体改造 : {
      乳环: '无',
      阴蒂环: '无',
      舌钉: '无',
      子宫淫纹: '无',
      改造等级: 0
    },
    本命魔导器: (prev.本命魔导器 && typeof prev.本命魔导器 === 'object') ? prev.本命魔导器 : {
      名称: `${ch.name}的定制CAD`,
      形态: '腕环/胸针型CAD',
      核心特性: combatClass,
      色情副作用: '高负荷演算时三核微微发烫潮湿'
    }
  };
}

export async function pushArchiveCharToMvu(name) {
  const ch = collectUnifiedCharacters().find(x => x.name === name);
  if (!ch) throw new Error('未找到该角色档案');
  await writeMvuVars((d) => {
    if (!d.魔导士 || typeof d.魔导士 !== 'object') d.魔导士 = {};
    const prev = d.魔导士[name] || {};
    const payload = buildCanonicalMvuMage(ch, prev);
    // Clean legacy non-schema key if previously pushed by old plugin version
    delete payload.魔导阶级;
    d.魔导士[name] = payload;
  });
  return ch;
}

export async function apiBatchGenerateNai5Tags(candidates = [], opts = 10) {
  const st = loadPhoneState();
  const list = (Array.isArray(candidates) && candidates.length ? candidates : collectUnifiedCharacters()).filter(c => c && c.name);
  const optObj = (opts && typeof opts === 'object') ? opts : { maxCount: Number(opts) || 10 };
  const forceRegen = !!optObj.forceRegen;
  const customNote = String(optObj.customNote || '').trim();
  const maxCount = forceRegen ? Math.min(30, list.length) : Math.max(1, Math.min(10, Number(optObj.maxCount) || 10));

  const n5DoneSet = new Set(Object.entries(st.characterArchive || {}).filter(([, v]) => v && v.nai5ApiAt).map(([k]) => k));
  const targets = forceRegen
    ? list.slice(0, maxCount)
    : list.filter(c => !n5DoneSet.has(c.name)).slice(0, maxCount);
  if (!targets.length) {
    throw new Error(forceRegen ? '没有勾选或匹配到可重写的角色' : '当前筛选范围内的角色均已生成过 N5 词条，请先勾选需要重写的角色（或点「选已生N5」）后再覆盖生成');
  }

  let updated = 0;
  const updatedNames = [];
  for (let start = 0; start < targets.length; start += 10) {
    const batch = targets.slice(start, start + 10);
    const payload = batch.map((ch, idx) => {
      const gMode = detectCharGenderMode(ch);
      return {
        序号: idx + 1,
        姓名: ch.name,
        性别类型: gMode === 'femboy' ? '男娘/伪娘(1boy, otokonoko, femboy, crossdressing, feminine boy — 严禁1girl/woman)' : (gMode === 'male' ? '男性(1boy)' : '女性(1girl)'),
        同人原著词: findCrossoverCharTag(ch.name) || '',
        年龄: ch.age || '',
        魔导阶级: ch.rank || '',
        血统人种: ch.raceLabel || '本土和风系',
        肤色: ch.skin || '',
        身份与职务: [ch.role, ch.combatClass, ch.socialJob, ch.origin, ch.familyName].filter(Boolean).join(' ｜ '),
        身材体型: ch.body || [ch.heightCm ? `${ch.heightCm}cm` : '', ch.bwh || '', ch.cup ? `${ch.cup}杯` : ''].filter(Boolean).join(' '),
        五官肌发: ch.faceHair || '',
        日常穿搭: ch.outfit || '',
        性格气质: ch.personality || '',
        日常作息与场景: ch.routine || '',
        隐秘弱点与背景: [ch.weakness, ch.mvuExtra, ch.rawYaml ? ch.rawYaml.slice(0, 320) : ''].filter(Boolean).join(' ｜ ')
      };
    });

    const sys = `你是 NovelAI Diffusion V4.5 / V5 (N5) 顶级视觉总监与角色提示词大师！
请彻底阅读下面【${batch.length} 位角色完整人设档案】，针对每一位角色的独立资料，从零构思、编写截然不同、极具个人魅力与专属画面感的 N5 提示词！

【核心要求——严禁套用模板】
1. 彻底看资料重新创作：绝对禁止对不同角色复用相同句式、相同光影或相同站姿，更禁止只替换衣服词！必须根据每位角色各自的性别类型、年龄、职业/学段身份、性格四维（冷傲/病娇/元气/慵懒/魅惑等）、发色发型瞳色记忆点、身材比例、服装质感、常去场所与隐秘反差，量身定制：
   - 专属构图与机位（如 cowboy shot, full body, low angle, dynamic angle, over-the-shoulder 等，因人而异，不要千篇一律）；
   - 专属肢体动作与神态（按性格驱动）；
   - 专属场景背景与光影气氛（严格契合角色身份与作息）；
   - 精准外貌特征（忠实把发色、发型、瞳色、泪痣/虎牙/耳饰等细节、正确肤色与体型曲线、真实衣着袜履手套写成准确 Danbooru 标签，不遗漏也不乱串色）。
2. N5 规范（严格区分女性与男娘/伪娘）：
   - 女性角色：以 1girl, solo, very aesthetic, masterpiece, no text, 开头；
   - **男娘/伪娘角色**：必须以 1boy, solo, otokonoko, femboy, crossdressing, feminine boy, very aesthetic, masterpiece, no text, 开头，**严禁出现 1girl / woman / female / japanese anime woman / milf / no bra**，人种请写 japanese anime boy / androgynous feminine features！
   - 若输入给了非空的 同人原著词，紧接其后放在前排；
   - 仅当角色血统/肤色为欧美/北欧/斯拉夫/拉美/黑皮/混血时使用对应 1.35::...:: 人种权重，本土东亚角色按真实肤色描写即可，勿硬塞欧美标签；
   - 全英文小写为主，词间一律用空格（严禁下划线 _），逗号分隔；后半段用生动自然的英文短句刻画神情、姿态、织物光泽与空气感（每位角色的自然语言描述必须完全原创且互相区分！）。${customNote ? `\n【用户本次指定方向/额外要求（务必融入画面构思）】\n${customNote}` : ''}
3. 严禁输出多余解释，严格返回单个合法 JSON 对象：
{"结果":[{"姓名":"与输入完全一致","prompt":"完整英文N5提示词"}]}`;

    const raw = await callDarknetLLM(sys, JSON.stringify(payload, null, 2), { jsonMode: true, maxTokens: 5200 });
    const parsed = extractJsonBlock(raw);
    const arr = Array.isArray(parsed?.结果) ? parsed.结果 : (Array.isArray(parsed?.results) ? parsed.results : (Array.isArray(parsed) ? parsed : []));
    if (!arr.length) throw new Error('API 未能返回有效的批量 N5 提示词 JSON');

    for (let i = 0; i < arr.length; i++) {
      const row = arr[i];
      if (!row) continue;
      const rawName = String(row.姓名 || row.name || '').trim();
      const matched = batch.find(c => c.name === rawName) || batch[i];
      if (!matched) continue;
      const rawPrompt = String(row.prompt || row.提示词 || row.naiPrompt || '').trim();
      if (!rawPrompt) continue;
      const gMode = detectCharGenderMode(matched);
      const weighted = applyRaceWeightsToPrompt(rawPrompt, `${matched.raceLabel || ''} ${matched.skin || ''}`, matched.name, gMode);
      const finalPrompt = ensureCrossoverTagInPrompt(weighted, matched.name);
      await syncCharacterNaiEverywhere(matched.name, finalPrompt, {
        asOverride: true,
        extraArchivePatch: { nai5ApiAt: Date.now() }
      });
      updated++;
      updatedNames.push(matched.name);
    }
  }
  if (!updated) throw new Error('解析到了返回结果，但未能匹配任何角色名');
  return { updated, total: targets.length, names: updatedNames };
}

export async function apiRegenerateSingleCharNai5(name, customNote = '') {
  const list = collectUnifiedCharacters();
  const ch = list.find(c => c && c.name === name);
  if (!ch) throw new Error(`未找到人物【${name}】的档案`);
  const res = await apiBatchGenerateNai5Tags([ch], { forceRegen: true, customNote });
  const fresh = loadPhoneState().characterArchive?.[name]?.naiPrompt || '';
  return { ...res, prompt: fresh };
}

export async function removeArchiveCharFromMvu(name) {
  const existed = await removeMvuCharacter(name);
  return existed;
}
