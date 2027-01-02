// Sakurain DarkPhone OS v3.9.0 — SillyTavern Native Extension Entry Point

import { ico, appIco, esc } from './modules/icons.js';
import { ensureDarkPhoneStyles } from './modules/styles.js';
import {
  loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS, DEFAULT_JB_HEAD, DEFAULT_JB_TAIL,
  DEFAULT_RACE_NAI_WEIGHTS, upsertCharacterArchive, setCharacterAvatarFromImage, purgeImageReferences,
  isNonCharacterName, pruneOrphanGalleryImages, clearAllGalleryImages,
  addWeChatFriend, removeWeChatFriend, saveGalleryImage, preloadImageUrls, compressImageFile,
  listGalleryImages, getCachedImageUrl, buildFullBackupPayload, restoreFullBackupPayload, pushCueToTavernInput,
  migrateVaultToServer, listExternalChatu8Images, clearExternalChatu8Cache, getLoreUndoCount, flushPhoneState,
  upsertApiProfile, applyApiProfile, deleteApiProfile, hydrateHeavyStateFromIdb, syncChatSlotForCurrentChat,
  reconcileCharacterMediaFromGallery, DEFAULT_FISH_TTS, DEFAULT_STORY_POPUP
} from './modules/storage.js';
import { readMvuVars, writeMvuVars, invalidateMvuCache, getRates, getSTContext, buildMainPromptSyncPreview, addBagItem, repairCurrentChatMvuZod } from './modules/mvu.js';
import { harvestDarkmsgsFromChat, invalidateWeChatHarvestCache } from './modules/lwb.js';
import { abortActiveRequest, callDarknetLLM } from './modules/llm.js';
import { enqueueChatu8Job, generateViaChatu8, getImageQueueState, subscribeImageQueue, clearPendingImageQueue, switchChatu8ActivePreset } from './modules/chatu8.js';
import {
  listWorldbooks, resolveActiveBookNames,
  getBookEntriesList, exportBookAsJson, importJsonAsNewBook, refreshParsedWorldbook, isRecommendedCoreComment,
  sanitizeNai45Tags, applyRaceWeightsToPrompt, ensureCrossoverTagInPrompt, clearWorldbookCaches,
  buildCharacterNaiFromWorldbook
} from './modules/worldbook.js';
import {
  renderBountyApp, apiRefreshBountyBatch,
  renderIntelApp, buyCustomIntel, resolveRankRange,
  renderMarketApp, buyMarketItem, useMarketBagItem, sellSpecialtyItem, sellAnyBagItem, addManualLootToBag, apiGenerateCustomItem,
  renderAuctionApp, apiRefreshAuction,
  writeIntelToWorldbook, generateIntelPortrait,
  claimIntelTripleCorruptionReward, apiSupplementIntelThirdMember
} from './modules/apps_darknet.js';
import {
  renderArchiveApp, collectUnifiedCharacters, filterCharactersByBucket, saveCharacterMedia,
  preloadWorldbookCharacters, rewriteCharacterYamlAndSave, pushExistingYamlToWorldbook, pushArchiveCharToMvu, removeArchiveCharFromMvu,
  matchesArchiveTriState, batchRefreshCharacterNaiPrompts, apiBatchGenerateNai5Tags, apiRegenerateSingleCharNai5,
  saveCharacterManualEdits, resetCharacterManualOverrides, syncCharacterNaiEverywhere
} from './modules/apps_archive.js';
import {
  renderLiveApp, refreshLiveRooms, appendApiLiveRooms, apiLiveAction, apiRegenerateLiveRoomNai5, recalcLiveRoomNaiPrompt, generateLiveRoomImage, bookLiveDate, shuffleRoomDanmaku,
  renderChatApp, apiSendChatMessage, generateWeChatMessageImage, apiRefreshMoments, toggleMomentLike, addMomentComment, deleteMoment,
  renderForumApp, apiRefreshForum, normalizeForumPosts, addForumPost, addForumReply, apiBumpForumPost,
  renderVaultApp, deleteVaultImage
} from './modules/apps_social.js';
import {
  renderRankingsApp, rollBuiltinBets, apiRefreshBets, placeBet, settleBet, dispatchFallenWork,
  renderCadApp, triggerCadRemote, getCharacterToyRig, updateCharacterToyRig,
  renderDeduceApp, renderDeduceChatMessagesHtml, renderExpandedBlueprintHtml,
  apiAnalyzeDeduce, apiExpandDeduceRoute, apiChatDeduce,
  editAndResendDeduceChat, resendDeduceChat, regenDeduceChat, deleteDeduceChatMsg,
  saveDeduceToMvu,
  syncDeduceGuideInjection, getDeduceGuideFallbackBlock, startDeduceGuideFromExpanded, setGuideBatchSpan, toggleGuideSelectedStage, getNormalizedGuideSelectedIdxs,
  advanceDeduceGuide, toggleDeduceGuidePause, toggleDeduceGuideMin, toggleDeduceGuidePreview,
  stopDeduceGuide, setDeduceGuideIntensity, renderGuideHudHtml,
  toggleGuideAutoFillInput, syncGuideActionToTavernInput,
  getDeduceConfig, saveDeduceConfig, apiExtendDeduceStageTwoActs, deleteDeduceStage, deleteDeduceRoute,
  clearDeduceExpanded, clearDeduceRoutes,
  deleteIntelOfflineBriefing, deleteIntelSandtable, deleteIntelPhaseSessions, deleteIntelSessionExpansion, deleteIntelSessionItem,
  DEDUCE_MODE_META, getDeduceModeState, setDeduceModeState, switchActiveGuideToMode,
  apiGenerateIntelSandtable, apiPlanIntelPhaseSessions, apiExpandIntelSession, loadIntelSessionIntoExpanded, apiExpandIntelPhase, loadIntelPhaseIntoExpanded,
  apiSyncIntelOfflineLife, apiReanchorIntelAfterGap, toggleIntelOfflineInjectToHud, getIntelCampaignState,
  renderLedgerApp, doDailyCheckin
} from './modules/apps_extra.js';
import {
  renderClubsApp, saveClubToMvu, saveInterestClubToMvu, toggleInterestClubMvu, drawClubMemberEjs, generateClubMemberImage,
  createCustomClub, deleteCustomClub, apiGenerateClubLore, apiGenerateFourCustomClubs, selectClubActivity
} from './modules/apps_clubs.js';
import {
  renderWardrobeApp, equipOutfitToCharacter, setCharacterSilkDamageMvu, cleanCharacterAppearanceMvu,
  rollEjsOutfitAndEquip, previewOutfitNai, apiGenerateWardrobeOutfit, importZhenxinWardrobeJson,
  composeOutfitNaiPrompt, chineseOutfitToNaiTags,
  attachImageToOutfit, switchOutfitImage, setOutfitCoverImage, removeOutfitActiveImage,
  addItemToCharCloset, removeItemFromCharCloset,
  splitOutfitIntoParts, saveMixMatchAsOutfit, equipMixMatchToCharacter, previewMixMatchNai,
  generateMultiViewImages, batchFillWardrobeNaiTags, buildOutfitSyncCue, getItemImages, WARDROBE_SLOTS,
  removeMvuWardrobeEntry, removeOutfitFromAllMvuWardrobes, previewCustomNaiPrompt, previewDraftOutfitNai,
  buildMixSlotCandidates, composeWardrobeFormNaiTags, retranslateAllWardrobeItems,
  aiTranslateOutfitToNaiTags, aiRetagWardrobeItem, apiGenerateCharacterOutfitNaiPrompt, recalcWardrobeNaiPrompt
} from './modules/apps_wardrobe.js';
import {
  applyPresetToPrompt, POSE_PRESETS, CAMERA_ANGLES, NSFW_STYLE_MODIFIERS, OUTFIT_PRESETS,
  getOutfitPresetZhInfo, getModifierZhInfo
} from './modules/presets_library.js';
import {
  renderLorebookApp, renderLoreChatMessagesHtml, getApiBadgeInfo,
  apiWorldbookChat, editAndResendLoreChat, resendLoreChat, regenLoreChat, deleteLoreChatMsg,
  applyLoreChatOps, undoWorldbookChange,
  renderSettingsApp, fetchModelsSafe, runApiQuickTest
} from './modules/apps_studio.js';
import {
  renderComicApp, renderComicReaderHtml, getComicDraft, saveComicDraft,
  listAvailableAiStoryTurns, loadSelectedAiTurnsIntoComicDraft,
  loadRecentChatIntoComicDraft, importDeduceStageToComic, apiGenerateComicPlan,
  recompileComicEpisode, generateComicPageImage, generateAllComicImages,
  switchEpisodePresetSet, stepPageVariant, resolveCurrentComicPresetMeta,
  normalizeComicPageVariants, deleteComicVariant, deleteComicPage, deleteComicEpisode,
  exportComicEpisodeZip, exportComicEpisodeLongPng, matchComicCharsInText, resolveEffectiveComicLockChars
} from './modules/apps_comic.js';
import {
  installChatTtsInline, refreshChatTtsInline, scheduleChatTtsInlineRefresh,
  getVoiceWorldbookStatus, installOrMountVoiceWorldbook, unmountVoiceWorldbook,
  installTalkEmoPromptRegex, fetchFishVoiceModels, playSingleTtsLine, stopTtsPlayback,
  previewFishVoice, playVoiceSampleAudio, getTtsCacheStats, clearTtsAudioCache, subscribeTtsPlayState, getTtsPlayState,
  stripTalkEmoForPrompt, resolveVoiceForSpeaker
} from './modules/tts.js';
import { applyBuiltinPromptRegexes, installAllBuiltinStRegexes } from './modules/builtin_regex.js';
import { installStoryActionPopup, refreshMessageQuickButtons } from './modules/story_popup.js';

const APP_META = [
  { id: 'bounty', name: '悬赏委托', icon: 'bounty', tone: 'dp-tone-rose' },
  { id: 'intel', name: '情报档案', icon: 'intel', tone: 'dp-tone-violet' },
  { id: 'market', name: '黑市商城', icon: 'market', tone: 'dp-tone-gold' },
  { id: 'clubs', name: '社团中枢', icon: 'users', tone: 'dp-tone-emerald' },
  { id: 'wardrobe', name: '私人衣柜', icon: 'wardrobe', tone: 'dp-tone-pink' },
  { id: 'archive', name: '人物档案库', icon: 'archive', tone: 'dp-tone-cyan' },
  { id: 'live', name: '夜场直播', icon: 'live', tone: 'dp-tone-pink' },
  { id: 'chat', name: '加密微信', icon: 'chat', tone: 'dp-tone-emerald' },
  { id: 'auction', name: '秘密拍卖', icon: 'auction', tone: 'dp-tone-gold' },
  { id: 'forum', name: '暗网论坛', icon: 'forum', tone: 'dp-tone-violet' },
  { id: 'vault', name: '私密相册', icon: 'vault', tone: 'dp-tone-pink' },
  { id: 'rankings', name: '暗网里榜', icon: 'trophy', tone: 'dp-tone-gold' },
  { id: 'cad', name: 'CAD调校', icon: 'zap', tone: 'dp-tone-rose' },
  { id: 'deduce', name: '系统推演', icon: 'compass', tone: 'dp-tone-violet' },
  { id: 'comic', name: '暗网漫画', icon: 'comic', tone: 'dp-tone-pink' },
  { id: 'ledger', name: '战绩日程', icon: 'calendar', tone: 'dp-tone-emerald' },
  { id: 'lorebook', name: '世界书工坊', icon: 'lorebook', tone: 'dp-tone-cyan' },
  { id: 'settings', name: '终端设置', icon: 'settings', tone: 'dp-tone-rose' }
];

const ui = {
  open: false,
  app: 'home',
  busy: false,
  busyText: '',
  bountyFilter: 'all',
  bountyExpanded: {},
  intelTrack: 'noble',
  intelRanks: [1, 2], // Parallel multi-select range [min..max]
  intelExpandedMap: {},
  intelCollapseTopo: false,
  intelCollapseOffline: false,
  intelCollapsedPhases: {},
  marketTab: 'shop',
  marketCat: '全部',
  archiveFilter: 'all',
  archiveTri: {},
  archiveSearch: '',
  archiveSelected: [],
  archiveNai5Note: '',
  charNaiNote: '',
  charYamlNote: '',
  archiveEditProfile: false,
  archiveEditYaml: false,
  wdEditChar: false,
  archiveLimit: 60,
  archiveChar: '',
  archiveReturnApp: '',
  labPoseSys: '全身单人・性感系',
  labOutfitCat: '全部',
  wdImportSkipImg: false,
  wardrobeTri: {},
  chatTab: 'chats',
  addFriendSource: 'all',
  addFriendSearch: '',
  addFriendLimit: 60,
  activeChatTarget: '',
  activeChatGroupId: '',
  deduceExtendDirByMode: { bounty: '', intel: '', character: '', story: '' },
  activeForumPostId: '',
  forumBoard: '全部',
  forumComposeOpen: false,
  rankTab: 'fall',
  clubTab: 'my',
  clubCat: '全部',
  activeClub: '',
  editInterestClub: '',
  wardrobeTab: 'dress',
  wardrobeTarget: '',
  wardrobeCharBucket: 'all',
  wardrobeCharSearch: '',
  wardrobePreviewWithDamage: false,
  wardrobeStyle: '全部',
  wardrobeSearch: '',
  wardrobeEditId: '',
  wardrobeLimit: 40,
  cadTarget: '',
  cadCharBucket: 'all',
  cadCharSearch: '',
  vaultPickCtx: null,
  deduceFocus: '',
  deduceFocusByMode: { bounty: '', intel: '', character: '', story: '' },
  deduceCollapsedRoutesByMode: { bounty: {}, intel: {}, character: {}, story: {} },
  deduceCollapsedStagesByMode: { bounty: {}, intel: {}, character: {}, story: {} },
  deducePickedStagesByMode: { bounty: {}, intel: {}, character: {}, story: {} },
  comicTab: 'create',
  comicCfgOpen: false,
  comicCharSearch: '',
  comicEditPageIdx: -1,
  comicReturnApp: '',
  comicReturnFsMode: '',
  comicReaderEpId: '',
  comicTurnPickerOpen: false,
  comicPickedFloors: null,
  comicConfirmDelEp: '',
  comicConfirmDelPage: '',
  comicConfirmDelVar: '',
  comicStatusText: '',
  comicErrorText: '',
  deduceEditIdx: -1,
  wbEditIdx: -1,
  fsChatMode: '',      // '' | 'deduce' | 'lorebook'
  fsDeduceTab: 'chat', // 'chat' | 'blueprint' (on narrow screens)
  streaming: false,
  composerHeight: 0,
  loreTab: 'ai',
  loreSearch: '',
  setTab: 'api',
  promptKey: 'bounty',
  fetchedModels: [],
  ttsWbStatus: null,
  ttsCacheStats: null,
  ttsFetchedModels: [],
  ttsModelSearchLang: 'zh',
  ttsModelSearchTag: '',
  ttsModelSelfOnly: false,
  ttsBindCharName: '',
  deferredRender: false
};

async function refreshTtsUiMeta() {
  try {
    const [wbSt, cStats] = await Promise.all([getVoiceWorldbookStatus(), getTtsCacheStats()]);
    ui.ttsWbStatus = wbSt;
    ui.ttsCacheStats = cStats;
  } catch {}
}

let toastTimer = null;
function showToast(msg) {
  const text = String(msg || '');
  const el = document.getElementById('dp-toast');
  if (el && ui.open) {
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
    return;
  }
  let g = document.getElementById('dp-global-toast');
  if (!g && document.body) {
    g = document.createElement('div');
    g.id = 'dp-global-toast';
    document.body.appendChild(g);
  }
  if (g) {
    g.textContent = text;
    g.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => g.classList.remove('show'), 2600);
  } else if (window.toastr && typeof window.toastr.info === 'function') {
    try { window.toastr.info(text, 'DarkPhone'); } catch {}
  }
}

let _lbState = { items: [], idx: 0, rot: 0, scale: 1, charName: '', delConfirmId: '', delTimer: null };

function resetLightboxDelConfirm() {
  if (_lbState.delTimer) { clearTimeout(_lbState.delTimer); _lbState.delTimer = null; }
  _lbState.delConfirmId = '';
}

function resolveLightboxCharName(cur) {
  if (cur && /私人衣柜|衣柜|服装|套装/.test(String(cur.tag || ''))) return '';
  const raw = String((cur && (cur.charName || cur.target)) || _lbState.charName || '').trim();
  if (!raw || isNonCharacterName(raw, loadPhoneState())) return '';
  return raw;
}

function renderLightbox() {
  ensureDarkPhoneStyles();
  let lb = document.getElementById('dp-lightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'dp-lightbox';
    lb.innerHTML = `
      <div class="dp-lb-top">
        <span id="dp-lb-count" style="font-weight:700;color:#fbcfe8;white-space:nowrap">1 / 1</span>
        <div class="dp-lb-tools">
          <button type="button" class="dp-lb-btn emerald" id="dp-lb-set-avatar" style="display:none">设为头像</button>
          <button type="button" class="dp-lb-btn" id="dp-lb-rot">侧转</button>
          <button type="button" class="dp-lb-btn" id="dp-lb-zoom">1×</button>
          <button type="button" class="dp-lb-btn" id="dp-lb-fs">全屏</button>
          <a class="dp-lb-btn" id="dp-lb-dl" download="darkphone.png" style="text-decoration:none">下载</a>
          <button type="button" class="dp-lb-btn danger" id="dp-lb-del">删除</button>
          <button type="button" class="dp-lb-btn" id="dp-lb-close">✕</button>
        </div>
      </div>
      <div class="dp-lb-stage" id="dp-lb-stage">
        <button type="button" class="dp-lb-nav prev" id="dp-lb-prev">‹</button>
        <div class="dp-lb-img-wrap" id="dp-lb-wrap"><img id="dp-lb-img" src="" alt="preview" draggable="false"></div>
        <button type="button" class="dp-lb-nav next" id="dp-lb-next">›</button>
      </div>
      <div class="dp-lb-foot" id="dp-lb-cap"></div>
    `;
    document.body.appendChild(lb);

    let sx = 0, sy = 0, mouseDown = false, didSwipe = false;
    const stage = lb.querySelector('#dp-lb-stage');
    stage.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches[0]) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; didSwipe = false; }
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 0.95) {
        didSwipe = true;
        stepLightbox(dx < 0 ? 1 : -1);
      } else if ((_lbState.rot === 90 || _lbState.rot === 270) && Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx) * 1.0) {
        didSwipe = true;
        stepLightbox(dy < 0 ? 1 : -1);
      }
    }, { passive: true });

    stage.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      mouseDown = true;
      didSwipe = false;
      sx = e.clientX;
      sy = e.clientY;
    });
    stage.addEventListener('mouseup', (e) => {
      if (!mouseDown) return;
      mouseDown = false;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.0) {
        didSwipe = true;
        stepLightbox(dx < 0 ? 1 : -1);
      }
    });

    stage.addEventListener('click', (e) => {
      if (didSwipe) { didSwipe = false; return; }
      if (e.target === stage || e.target === lb.querySelector('#dp-lb-wrap')) closeLightbox();
    });
    lb.querySelector('#dp-lb-img').addEventListener('click', (e) => {
      e.stopPropagation();
    });
    lb.querySelector('#dp-lb-img').addEventListener('dblclick', (e) => {
      e.stopPropagation();
      _lbState.scale = _lbState.scale > 1.1 ? 1 : 1.75;
      updateLightboxView();
    });
    lb.querySelector('#dp-lb-prev').addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(-1); });
    lb.querySelector('#dp-lb-next').addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(1); });
    lb.querySelector('#dp-lb-close').addEventListener('click', (e) => { e.stopPropagation(); closeLightbox(); });
    lb.querySelector('#dp-lb-set-avatar').addEventListener('click', async (e) => {
      e.stopPropagation();
      const cur = _lbState.items[_lbState.idx];
      const charNm = resolveLightboxCharName(cur);
      if (!cur || !cur.id || !charNm) return;
      setCharacterAvatarFromImage(charNm, cur.id);
      showToast(`已将此图设为【${charNm}】的头像！`);
      updateLightboxView();
      await renderScreen({ force: true });
    });
    lb.querySelector('#dp-lb-del').addEventListener('click', async (e) => {
      e.stopPropagation();
      const cur = _lbState.items[_lbState.idx];
      if (!cur || !cur.id) return;
      if (_lbState.delConfirmId !== cur.id) {
        resetLightboxDelConfirm();
        _lbState.delConfirmId = cur.id;
        _lbState.delTimer = setTimeout(() => {
          _lbState.delConfirmId = '';
          _lbState.delTimer = null;
          updateLightboxView();
        }, 3500);
        updateLightboxView();
        showToast('再次点击「确认删除」将永久删除此图片');
        return;
      }
      resetLightboxDelConfirm();
      await purgeImageReferences(cur.id);
      _lbState.items.splice(_lbState.idx, 1);
      if (!_lbState.items.length) {
        closeLightbox();
        showToast('已删除图片');
        await renderScreen({ force: true });
        return;
      }
      _lbState.idx = Math.max(0, Math.min(_lbState.idx, _lbState.items.length - 1));
      _lbState.scale = 1;
      updateLightboxView();
      showToast('已删除图片');
      await renderScreen({ force: true });
    });
    lb.querySelector('#dp-lb-rot').addEventListener('click', async (e) => {
      e.stopPropagation();
      _lbState.rot = (_lbState.rot + 90) % 360;
      updateLightboxView();
      try {
        if ((_lbState.rot === 90 || _lbState.rot === 270) && document.fullscreenElement && screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock('landscape').catch(() => {});
        }
      } catch {}
    });
    lb.querySelector('#dp-lb-zoom').addEventListener('click', (e) => {
      e.stopPropagation();
      _lbState.scale = _lbState.scale === 1 ? 1.5 : (_lbState.scale === 1.5 ? 2 : 1);
      updateLightboxView();
    });
    lb.querySelector('#dp-lb-fs').addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        if (!document.fullscreenElement) await lb.requestFullscreen();
        else await document.exitFullscreen();
      } catch {
        showToast('当前手机浏览器已启用满屏灯箱预览');
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
    });
  }
  lb.style.position = 'fixed';
  lb.style.left = '0';
  lb.style.top = '0';
  lb.style.width = '100vw';
  lb.style.height = '100dvh';
  lb.style.zIndex = '2147483647';
  lb.style.display = 'flex';
  lb.style.flexDirection = 'column';
  lb.style.background = 'rgba(4,5,9,0.97)';
  lb.classList.add('open');
  updateLightboxView();
}

function updateLightboxView() {
  const lb = document.getElementById('dp-lightbox');
  if (!lb || !_lbState.items.length) return;
  const cur = _lbState.items[_lbState.idx] || _lbState.items[0];
  const img = lb.querySelector('#dp-lb-img');
  const wrap = lb.querySelector('#dp-lb-wrap');
  const rotBtn = lb.querySelector('#dp-lb-rot');
  const zoomBtn = lb.querySelector('#dp-lb-zoom');
  const prevBtn = lb.querySelector('#dp-lb-prev');
  const nextBtn = lb.querySelector('#dp-lb-next');
  const setAvBtn = lb.querySelector('#dp-lb-set-avatar');
  const delBtn = lb.querySelector('#dp-lb-del');
  const isSide = (_lbState.rot === 90 || _lbState.rot === 270);
  lb.classList.toggle('rotated', isSide);
  img.src = cur.url;
  img.style.display = 'block';
  img.style.opacity = '1';
  img.style.visibility = 'visible';
  img.style.maxWidth = isSide ? 'calc(100dvh - 108px)' : 'calc(100vw - 16px)';
  img.style.maxHeight = isSide ? 'calc(100vw - 16px)' : 'calc(100dvh - 108px)';
  img.style.objectFit = 'contain';
  wrap.style.transform = `rotate(${_lbState.rot}deg) scale(${_lbState.scale})`;
  lb.querySelector('#dp-lb-count').textContent = `${_lbState.idx + 1} / ${_lbState.items.length}`;
  lb.querySelector('#dp-lb-cap').textContent = cur.caption || '暗网机密影像 · 左右滑动切图 · 双击缩放';
  lb.querySelector('#dp-lb-dl').href = cur.url;
  lb.querySelector('#dp-lb-dl').download = `${(cur.target || 'darkphone').replace(/[^\w\u4e00-\u9fff-]+/g, '_')}_${_lbState.idx + 1}.png`;
  rotBtn.classList.toggle('active', _lbState.rot !== 0);
  rotBtn.textContent = _lbState.rot === 0 ? '侧转' : `${_lbState.rot}°`;
  zoomBtn.textContent = `${_lbState.scale}×`;
  prevBtn.style.display = _lbState.items.length > 1 ? 'flex' : 'none';
  nextBtn.style.display = _lbState.items.length > 1 ? 'flex' : 'none';

  if (setAvBtn) {
    const charNm = resolveLightboxCharName(cur);
    if (charNm && cur.id) {
      const st = loadPhoneState();
      const isCurAv = st.characterArchive?.[charNm]?.avatarId === cur.id;
      setAvBtn.style.display = 'inline-block';
      setAvBtn.classList.toggle('active', isCurAv);
      setAvBtn.classList.toggle('emerald', !isCurAv);
      setAvBtn.textContent = isCurAv ? '✓ 当前头像' : '设为头像';
    } else {
      setAvBtn.style.display = 'none';
    }
  }
  if (delBtn) {
    if (cur && cur.id) {
      const confirming = _lbState.delConfirmId === cur.id;
      delBtn.style.display = 'inline-block';
      delBtn.classList.toggle('confirm', confirming);
      delBtn.textContent = confirming ? '确认删除?' : '删除';
    } else {
      delBtn.style.display = 'none';
    }
  }
}

function stepLightbox(delta) {
  if (_lbState.items.length <= 1) return;
  resetLightboxDelConfirm();
  _lbState.idx = (_lbState.idx + delta + _lbState.items.length) % _lbState.items.length;
  _lbState.scale = 1;
  updateLightboxView();
}

function closeLightbox() {
  resetLightboxDelConfirm();
  const lb = document.getElementById('dp-lightbox');
  if (lb) {
    lb.classList.remove('open', 'rotated');
    lb.style.display = 'none';
  }
  _lbState.rot = 0;
  _lbState.scale = 1;
  if (document.fullscreenElement) {
    try { document.exitFullscreen(); } catch {}
  }
}

async function openDarkPhoneLightbox(el) {
  const gallery = el.dataset.gallery || '';
  const st = loadPhoneState();
  let items = [];
  let startIdx = Number(el.dataset.idx || 0) || 0;
  const targetId = el.dataset.imgId || '';
  const charName = String(el.dataset.char || '').trim();

  if (gallery === 'vault') {
    const imgs = await listGalleryImages();
    items = imgs.map(im => ({ id: im.id, url: im.dataUrl, target: im.target, charName: im.target, caption: `${im.target} · ${im.tag}` }));
  } else if (gallery === 'live') {
    const room = (st.liveRooms || []).find(r => r.id === el.dataset.roomId);
    const ids = room ? [...new Set([...(room.imgIds || []), room.coverImgId, room.lastImgId].filter(Boolean))] : [];
    await preloadImageUrls(ids);
    items = ids.map(id => ({ id, url: getCachedImageUrl(id), target: room?.streamer || '主播', charName: room?.streamer || '', caption: `${room?.streamer || ''} · 夜场直播` })).filter(x => x.url);
  } else if (gallery === 'wardrobe') {
    const outfit = (st.wardrobeItems || []).find(w => w && w.id === el.dataset.outfitId);
    const ids = outfit ? getItemImages(outfit, charName) : [];
    await preloadImageUrls(ids);
    items = ids.map(id => ({ id, url: getCachedImageUrl(id), target: charName || outfit?.title || '高定服装', charName, caption: `${charName ? `${charName} · ` : ''}${outfit?.title || '高定服装'} · 专属穿搭图` })).filter(x => x.url);
  } else if (gallery === 'archive' || (charName && gallery !== 'chat')) {
    const ch = (st.characterArchive && st.characterArchive[charName]) || {};
    let extraIds = [];
    try {
      const allImgs = await listGalleryImages();
      extraIds = allImgs.filter(im => im && im.id && (im.target === charName || String(im.target || '').startsWith(`${charName}·`))).map(im => im.id);
    } catch {}
    const ids = [...new Set([ch.avatarId, ...(ch.photoIds || []), ...extraIds].filter(Boolean))];
    await preloadImageUrls(ids);
    items = ids.map(id => ({ id, url: getCachedImageUrl(id), target: charName, charName, caption: `${charName} · 人物图集（左右滑动切图）` })).filter(x => x.url);
  } else if (gallery === 'chat') {
    const msgs = (st.chats && st.chats[charName]) || [];
    const ids = [...new Set(msgs.map(m => m.imgId).filter(Boolean))];
    await preloadImageUrls(ids);
    items = ids.map(id => ({ id, url: getCachedImageUrl(id), target: charName, charName, caption: `${charName} · 微信私密照` })).filter(x => x.url);
  } else if (gallery === 'comic') {
    const ep = (st.comicEpisodes || []).find(x => x && x.id === el.dataset.epId);
    const pages = (ep && ep.pages) || [];
    pages.forEach(p => normalizeComicPageVariants(p, ep));
    const pageIdx = Number(el.dataset.idx);
    const pg = Number.isInteger(pageIdx) ? pages[pageIdx] : null;
    const pgVars = pg ? (pg.variants || []) : [];
    if (pg && pgVars.length > 1) {
      const ids = pgVars.map(v => v.imgId).filter(Boolean);
      await preloadImageUrls(ids);
      items = pgVars.map((v, vi) => ({ id: v.imgId, url: getCachedImageUrl(v.imgId), target: ep?.title || '暗网漫画', charName: '', caption: `${ep?.title || '暗网漫画'} · 第 ${pageIdx + 1} 页 · 版本 ${vi + 1}/${pgVars.length}（${v.presetLabel}）` })).filter(x => x.url);
      startIdx = Math.max(0, Math.min(items.length - 1, Number(pg.activeVarIdx) || 0));
    } else {
      const ids = pages.map(p => p && p.imgId).filter(Boolean);
      await preloadImageUrls(ids);
      items = pages.map((p, idx) => p && p.imgId ? ({ id: p.imgId, url: getCachedImageUrl(p.imgId), target: ep?.title || '暗网漫画', charName: '', caption: `${ep?.title || '暗网漫画'} · 第 ${idx + 1} / ${pages.length} 页` }) : null).filter(x => x && x.url);
    }
  }

  if (!items.length && targetId) {
    await preloadImageUrls([targetId]);
    const u = getCachedImageUrl(targetId);
    if (u) items = [{ id: targetId, url: u, target: charName || '暗网影像', charName, caption: '暗网影像预览' }];
  }
  if (!items.length) { showToast('暂无可预览图片'); return; }

  if (targetId) {
    const hit = items.findIndex(x => x.id === targetId);
    if (hit >= 0) startIdx = hit;
  }
  resetLightboxDelConfirm();
  _lbState = { items, idx: Math.max(0, Math.min(items.length - 1, startIdx)), rot: 0, scale: 1, charName, delConfirmId: '', delTimer: null };
  renderLightbox();
}

function captureWardrobeDraftForm() {
  const titleEl = document.getElementById('dp-wd-f-title');
  if (!titleEl) return null;
  return {
    id: document.getElementById('dp-wd-f-id')?.value || '',
    title: titleEl.value || '',
    style: document.getElementById('dp-wd-f-style')?.value || '都会系',
    zone: document.getElementById('dp-wd-f-zone')?.value || '日常',
    silkType: document.getElementById('dp-wd-f-silk')?.value || '超薄油亮连裤袜',
    silkColor: document.getElementById('dp-wd-f-silkcol')?.value || '纯黑',
    gloves: document.getElementById('dp-wd-f-gloves')?.value || '真丝及肘长手套',
    shoes: document.getElementById('dp-wd-f-shoes')?.value || '尖头细高跟',
    panty: document.getElementById('dp-wd-f-panty')?.value || '半透蕾丝T字内裤',
    desc: document.getElementById('dp-wd-f-desc')?.value || '',
    naiTags: document.getElementById('dp-wd-f-nai')?.value || ''
  };
}

async function openVaultPickerModal(pickCtx) {
  ui.vaultPickCtx = pickCtx;
  const modal = document.getElementById('dp-modal');
  if (!modal) return;
  const imgs = await listGalleryImages();
  const shown = imgs.slice(0, 60);
  const modeLabelMap = {
    'char-avatar': `为【${pickCtx.name || '角色'}】更换头像`,
    'char-photo': `导入照片至【${pickCtx.name || '角色'}】档案相册`,
    'my-avatar': '更换我的微信头像',
    'chat-photo': `发送私密相册照片给【${pickCtx.name || '好友'}】`,
    'wardrobe-item': '为服装绑定私密相册预览图'
  };
  modal.innerHTML = `
    <div class="dp-modal-box">
      <div class="dp-row" style="justify-content:space-between;margin-bottom:8px">
        <div>
          <div class="dp-card-title">${esc(modeLabelMap[pickCtx.mode] || '从私密相册选取图片')}</div>
          <div class="dp-sub">共 ${imgs.length} 张相册图片${imgs.length > shown.length ? `（显示最新 ${shown.length} 张）` : ''}（点击任意图片即可直接导入/应用）</div>
        </div>
        <button class="dp-btn sm" data-act="vault-pick-close">关闭</button>
      </div>
      ${imgs.length === 0 ? `<div class="dp-empty">私密相册暂无图片，请先在相册导入本地照片或使用 NAI 生图</div>` : `
        <div class="dp-vault-picker-grid">
          ${shown.map(im => `
            <div class="dp-vault-pick-item" data-act="vault-pick-select" data-img-id="${esc(im.id)}">
              <img src="${im.dataUrl}" alt="${esc(im.target || '')}" loading="lazy" decoding="async">
              <div class="dp-vault-pick-cap">${esc(im.target || '未命名')} · ${esc(im.tag || '')}</div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;
  modal.classList.add('open');
}

function closeVaultPickerModal() {
  ui.vaultPickCtx = null;
  const modal = document.getElementById('dp-modal');
  if (modal) {
    modal.classList.remove('open');
    modal.innerHTML = '';
  }
}

function updateImageQueueBar() {
  const bar = document.getElementById('dp-imgq-bar');
  if (!bar) return;
  const q = getImageQueueState();
  if (q.totalRemaining <= 0) {
    bar.classList.remove('show');
    bar.innerHTML = '';
    return;
  }
  bar.classList.add('show');
  bar.innerHTML = `
    <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-flex;align-items:center;gap:5px">
      ${ico('palette')}智绘姬队列：正在生成【${esc(q.currentLabel)}】 · 排队 <b>${q.pending}</b> 张（本轮已完成 ${q.done}）
    </span>
    <button class="dp-btn danger sm" style="padding:2px 7px;font-size:10px;flex:0 0 auto" data-act="imgq-clear">清队列</button>
  `;
}

function queueImageTask({ label, toastMsg, run, onDone, silentToast = false }) {
  const qBefore = getImageQueueState();
  enqueueChatu8Job({
    label,
    run,
    onDone: async (res) => {
      if (typeof onDone === 'function') await onDone(res);
      showToast(`【${label}】生图完成！`);
      await renderScreen({ force: true });
    },
    onError: async (err) => {
      showToast(`【${label}】生图失败：${err?.message || '请检查智绘姬'}`, true);
      updateImageQueueBar();
    }
  }).catch((err) => {
    showToast(err?.message || '无法加入智绘姬生图队列', true);
  });
  updateImageQueueBar();
  if (!silentToast) {
    showToast(qBefore.totalRemaining > 0
      ? `${toastMsg || label}已加入智绘姬队列（前面还有 ${qBefore.totalRemaining} 张，可继续点击其他生图！）`
      : `${toastMsg || label}已后台开始生图，可继续浏览或点下一张！`);
  }
}

async function runBusy(text, fn) {
  if (ui.busy) { showToast('当前任务仍在运算中，可点「停止」取消'); return; }
  ui.busy = true;
  ui.busyText = text;
  await renderScreen({ force: true });
  try {
    return await fn();
  } catch (e) {
    console.error('[DarkPhone]', e);
    showToast(e && e.message ? e.message : String(e));
  } finally {
    ui.busy = false;
    ui.busyText = '';
    await renderScreen({ force: true });
  }
}

function renderHomeDesktop() {
  const sd = readMvuVars().stat_data;
  const st = loadPhoneState();
  const cfg = loadConfig();
  const activeBounties = Object.entries(sd.暗网委托 || {}).filter(([, t]) => t && t.状态 === '进行中');
  const openCount = Object.values(sd.暗网委托 || {}).filter(t => t && t.状态 === '可接取').length;
  const archiveCount = collectUnifiedCharacters().length;
  const unreadCount = Number(st.unreadChatCount) || 0;
  const rates = getRates(sd.主角.暗网声望);
  const bagCount = Object.values(sd.主角.物品栏 || {}).filter(v => (typeof v === 'number' ? v : Number(v?.数量 || v?.count || 0)) > 0).length;

  return `
    <div class="dp-home-wrap">
      <div class="dp-hero-card">
        <div class="dp-hero-top">
          <div>
            <div class="dp-hero-brand">里·樱华暗网魔导手机 OS</div>
            <div class="dp-hero-sub">${esc(rates.tokenName)} · 多世界书(${(cfg.selectedBooks || []).length}本) · 独立API终端 v3.8.0</div>
          </div>
          <span class="dp-badge ${cfg.apiMode === 'custom' && cfg.apiUrl ? 'emerald' : 'gold'}">${cfg.apiMode === 'custom' ? (cfg.apiUrl ? '独立API' : '待配API') : '酒馆主连'}</span>
        </div>
        <div class="dp-hero-stats">
          <div class="dp-mini-stat">
            <div class="dp-mini-stat-k">持有暗网点</div>
            <div class="dp-mini-stat-v" style="color:#fde68a">${sd.主角.暗网点数} 暗网点</div>
          </div>
          <div class="dp-mini-stat">
            <div class="dp-mini-stat-k">暗网声望</div>
            <div class="dp-mini-stat-v" style="color:#fbcfe8">${sd.主角.暗网声望}</div>
          </div>
          <div class="dp-mini-stat">
            <div class="dp-mini-stat-k">人物档案库</div>
            <div class="dp-mini-stat-v" style="color:#bae6fd">${archiveCount} 人</div>
          </div>
        </div>
      </div>

      <div class="dp-app-grid">
        ${APP_META.map(a => {
          let badge = '';
          if (a.id === 'bounty' && (activeBounties.length + openCount) > 0) badge = `<span class="dp-app-count">${activeBounties.length + openCount}</span>`;
          if (a.id === 'chat' && unreadCount > 0) badge = `<span class="dp-app-count">${unreadCount}</span>`;
          if (a.id === 'bag' && bagCount > 0) badge = `<span class="dp-app-count" style="background:#059669">${bagCount}</span>`;
          if (a.id === 'archive' && archiveCount > 0) badge = `<span class="dp-app-count" style="background:#0284c7">${archiveCount}</span>`;
          if (a.id === 'comic' && (st.comicEpisodes || []).length > 0) badge = `<span class="dp-app-count" style="background:#9333ea">${(st.comicEpisodes || []).length}</span>`;
          return `
            <button class="dp-app-tile" data-act="open-app" data-app="${a.id}">
              <div class="dp-app-icon ${a.tone}">${appIco(a.icon)}${badge}</div>
              <span class="dp-app-lbl">${a.name}</span>
            </button>`;
        }).join('')}
      </div>

      <div class="dp-card" style="margin-bottom:8px">
        <div class="dp-row" style="justify-content:space-between;margin-bottom:6px">
          <div class="dp-card-title" style="font-size:13px">实时暗网概览</div>
          <span class="dp-badge ${activeBounties.length ? 'rose' : ''}">进行中 ${activeBounties.length} 单 · 待接 ${openCount} 单</span>
        </div>
        ${activeBounties.length ? activeBounties.slice(0, 2).map(([title, t]) => `
          <div class="dp-kv" style="margin-top:5px;padding:7px 9px;cursor:pointer" data-act="open-app" data-app="bounty">
            <div style="font-weight:700;color:#fbcfe8">${esc(title)}</div>
            <div class="dp-sub">目标：${esc(t.目标 || '')} · 报酬：${esc(t.报酬 || '')}</div>
          </div>`).join('') : `
          <div class="dp-sub">当前暂无进行中的悬赏委托，可点击下方快捷入口刷新 4 单完整目标与关联档案。</div>`}
        <div class="dp-grid-2" style="margin-top:9px">
          <button class="dp-btn primary sm" data-act="open-app" data-app="bounty">${ico('bounty')}进入悬赏板</button>
          <button class="dp-btn gold sm" data-act="open-app" data-app="lorebook">${ico('lorebook')}AI 改世界书</button>
        </div>
      </div>
    </div>
  `;
}

async function preloadVisibleMedia() {
  const st = loadPhoneState();
  const cfg = loadConfig();
  const ids = [];
  if (cfg.userAvatarId) ids.push(cfg.userAvatarId);
  for (const f of st.friends || []) if (f.avatarId) ids.push(f.avatarId);
  if (ui.app === 'live') {
    for (const r of st.liveRooms || []) {
      if (r.coverImgId) ids.push(r.coverImgId);
      if (r.lastImgId) ids.push(r.lastImgId);
      if (Array.isArray(r.imgIds)) ids.push(...r.imgIds);
    }
  }
  if (ui.app === 'wardrobe') {
    if (st.wardrobeMixPreviewImgId) ids.push(st.wardrobeMixPreviewImgId);
    if (ui.wardrobeDraftImgId) ids.push(ui.wardrobeDraftImgId);
    const wdLimit = Number(ui.wardrobeLimit) || 40;
    for (const wd of (st.wardrobeItems || []).slice(0, wdLimit)) {
      if (wd && wd.imgId) ids.push(wd.imgId);
      if (wd && Array.isArray(wd.imgIds)) ids.push(...wd.imgIds);
      if (wd && wd.charImgs && typeof wd.charImgs === 'object') {
        for (const slot of Object.values(wd.charImgs)) {
          if (slot && Array.isArray(slot.imgIds)) ids.push(...slot.imgIds);
        }
      }
    }
  }
  if (ui.app === 'archive' || ui.app === 'intel' || ui.app === 'bounty' || ui.app === 'chat' || ui.app === 'clubs' || ui.app === 'wardrobe' || ui.app === 'cad' || ui.app === 'rankings' || ui.app === 'deduce') {
    const focusNames = [];
    if (ui.app === 'archive' && ui.archiveChar) focusNames.push(ui.archiveChar);
    if (ui.app === 'intel' || ui.app === 'bounty') {
      try {
        const sd = readMvuVars().stat_data;
        if (ui.app === 'intel') {
          for (const [nm, d] of Object.entries(sd?.暗网情报库 || {})) {
            if (nm) focusNames.push(nm);
            for (const rp of (Array.isArray(d?.相关人员档案) ? d.相关人员档案 : [])) {
              if (rp && rp.姓名) focusNames.push(rp.姓名);
            }
          }
        }
        if (ui.app === 'bounty') {
          for (const t of Object.values(sd?.暗网委托 || {})) {
            if (t && t.目标) focusNames.push(t.目标);
            for (const rp of (Array.isArray(t?.相关人员档案) ? t.相关人员档案 : [])) {
              if (rp && rp.姓名) focusNames.push(rp.姓名);
            }
          }
        }
      } catch {}
    }
    if (ui.app === 'archive' || ui.app === 'intel' || ui.app === 'bounty') {
      try { await reconcileCharacterMediaFromGallery(focusNames, false); } catch {}
    }
    const stFresh = loadPhoneState();
    const arcMap = stFresh.characterArchive || {};
    for (const fnm of focusNames) {
      const rec = arcMap[fnm];
      if (!rec) continue;
      if (rec.avatarId) ids.push(rec.avatarId);
      if (Array.isArray(rec.photoIds)) ids.push(...rec.photoIds);
    }
    const limit = ui.app === 'archive' ? Math.max(80, Number(ui.archiveLimit) || 80) : 80;
    let cnt = 0;
    for (const rec of Object.values(arcMap)) {
      if (!rec) continue;
      if (rec.avatarId) ids.push(rec.avatarId);
      else if (Array.isArray(rec.photoIds) && rec.photoIds[0]) ids.push(rec.photoIds[0]);
      if (++cnt >= limit) break;
    }
  }
  if (ui.app === 'chat' && ui.activeChatTarget) {
    for (const m of st.chats[ui.activeChatTarget] || []) if (m.imgId) ids.push(m.imgId);
  }
  if (ui.app === 'chat' && ui.chatTab === 'moments') {
    for (const mo of st.moments || []) if (mo && mo.imgId) ids.push(mo.imgId);
  }
  if (ui.comicReaderEpId) {
    const ep = (st.comicEpisodes || []).find(x => x && x.id === ui.comicReaderEpId);
    for (const pg of ep?.pages || []) {
      if (!pg) continue;
      if (pg.imgId) ids.push(pg.imgId);
      for (const v of pg.variants || []) if (v && v.imgId) ids.push(v.imgId);
    }
  } else if (ui.app === 'comic') {
    const eps = st.comicEpisodes || [];
    if (ui.comicTab === 'library') {
      for (const ep of eps) {
        const cov = (ep?.pages || []).find(p => p && p.imgId);
        if (cov && cov.imgId) ids.push(cov.imgId);
      }
    } else {
      const actId = st.comicDraft?.activeEpisodeId || eps[0]?.id;
      const ep = eps.find(x => x && x.id === actId);
      for (const pg of ep?.pages || []) {
        if (!pg) continue;
        if (pg.imgId) ids.push(pg.imgId);
        for (const v of pg.variants || []) if (v && v.imgId) ids.push(v.imgId);
      }
    }
  }
  if (ids.length) await preloadImageUrls(ids);
}

function syncMobileShellGeometry() {
  const shell = document.getElementById('dp-shell');
  if (!shell || !ui.open) return;
  if (window.innerWidth <= 680) {
    const vh = (window.visualViewport && window.visualViewport.height) ? Math.round(window.visualViewport.height) : (window.innerHeight || 0);
    const vTop = (window.visualViewport && typeof window.visualViewport.offsetTop === 'number') ? Math.round(window.visualViewport.offsetTop) : 0;
    shell.style.left = '0px';
    shell.style.top = vTop + 'px';
    shell.style.right = '0px';
    shell.style.bottom = 'auto';
    shell.style.width = '100vw';
    shell.style.height = vh ? (vh + 'px') : '100dvh';
  } else {
    shell.style.width = '';
    shell.style.height = '';
    shell.style.bottom = 'auto';
  }
}

let _renderSeq = 0;

function syncTtsSettingsPlayControls(stSnap = null) {
  const st = stSnap || getTtsPlayState();
  const active = st && st.phase && st.phase !== 'idle';
  const stopBtn = document.getElementById('dp-tts-live-stop');
  if (stopBtn) stopBtn.style.display = active ? '' : 'none';
  const statusEl = document.getElementById('dp-tts-live-status');
  if (statusEl) {
    statusEl.style.display = active ? '' : 'none';
    statusEl.textContent = st.phase === 'generating'
      ? '⏳ 合成中…'
      : (st.phase === 'playing' ? '🔊 播放中' : (st.phase === 'paused' ? '❚❚ 已暂停' : ''));
  }
}

async function renderScreen(opts = {}) {
  const mySeq = ++_renderSeq;
  const force = opts === true || (opts && opts.force === true);
  const preserveFocusId = (opts && typeof opts === 'object') ? (opts.preserveFocusId || '') : '';
  ensureDarkPhoneStyles();
  const shell = document.getElementById('dp-shell');
  if (!shell) return;
  const cfg = loadConfig();
  shell.classList.toggle('wide', !!cfg.wideMode);
  shell.classList.toggle('open', !!ui.open);
  shell.style.display = ui.open ? 'flex' : 'none';
  syncMobileShellGeometry();

  if (ui.open && ui.app === 'chat') {
    try { harvestDarkmsgsFromChat(); } catch {}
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

  const screen = document.getElementById('dp-screen');
  if (!screen) return;
  const activeEl = document.activeElement;
  const isEditingInScreen = !!(activeEl && screen.contains(activeEl) && /^(INPUT|TEXTAREA|SELECT)$/.test(activeEl.tagName));
  if (!force && !preserveFocusId && isEditingInScreen) {
    ui.deferredRender = true;
    return;
  }
  ui.deferredRender = false;
  const selStart = preserveFocusId && activeEl && activeEl.id === preserveFocusId ? activeEl.selectionStart : null;
  const selEnd = preserveFocusId && activeEl && activeEl.id === preserveFocusId ? activeEl.selectionEnd : null;

  if (ui.app === 'home' || ui.app === 'archive' || ui.app === 'chat' || ui.app === 'rankings' || ui.app === 'cad' || ui.app === 'clubs' || ui.app === 'wardrobe' || ui.app === 'deduce' || ui.app === 'comic') {
    await preloadWorldbookCharacters();
  }
  if (ui.app !== 'vault' && ui.app !== 'settings') {
    await preloadVisibleMedia();
  }
  if (mySeq !== _renderSeq) return;

  const meta = APP_META.find(a => a.id === ui.app);
  const topPill = document.getElementById('dp-notch-pill');
  if (topPill) {
    topPill.textContent = ui.busy
      ? (ui.busyText || 'API 运算中...')
      : `${sd.主角.暗网点数} 暗网点 · 声望 ${sd.主角.暗网声望}`;
  }

  const isFlush = (ui.app === 'chat') || (ui.app === 'lorebook' && (ui.loreTab || 'ai') === 'ai');
  const appbar = document.getElementById('dp-appbar');
  if (appbar) {
    if (ui.app === 'home' || (ui.app === 'chat' && (ui.activeChatTarget || ui.activeChatGroupId))) {
      appbar.style.display = 'none';
      appbar.innerHTML = '';
    } else {
      appbar.style.display = 'flex';
      appbar.innerHTML = `
        <div class="dp-appbar-title">
          <button class="dp-icon-btn" data-act="go-home">${ico('back')}</button>
          ${appIco(meta ? meta.icon : 'spark')}<span>${meta ? meta.name : '暗网终端'}</span>
        </div>
        <div class="dp-row" style="gap:5px">
          ${ui.busy ? `<button class="dp-btn danger sm" data-act="abort-api">${ico('stop')}停止</button>` : ''}
          <button class="dp-icon-btn" data-act="refresh-ui" title="同步最新状态">${ico('refresh')}</button>
        </div>`;
    }
  }

  const prevApp = screen.dataset.curApp || '';
  const prevScrollTop = prevApp === ui.app ? screen.scrollTop : 0;
  const prevTabScroll = prevApp === ui.app ? (screen.querySelector('.dp-tabs')?.scrollLeft || 0) : 0;
  const prevInnerScrolls = new Map();
  if (prevApp === ui.app) {
    screen.querySelectorAll('[data-scroll-id]').forEach(node => {
      if (node.dataset.scrollId) prevInnerScrolls.set(node.dataset.scrollId, node.scrollTop);
    });
    screen.querySelectorAll('.dp-entry-list').forEach((node, idx) => {
      if (!node.dataset.scrollId) prevInnerScrolls.set(`__entry_${idx}`, node.scrollTop);
    });
  }
  screen.dataset.curApp = ui.app;
  screen.classList.toggle('dp-screen-flush', isFlush);

  try {
    if (ui.app === 'bag') { ui.app = 'market'; ui.marketTab = 'bag'; }
    let html = '';
    if (ui.app === 'home') html = renderHomeDesktop();
    else if (ui.app === 'bounty') html = renderBountyApp(ui);
    else if (ui.app === 'intel') html = renderIntelApp(ui);
    else if (ui.app === 'market') html = renderMarketApp(ui);
    else if (ui.app === 'clubs') html = renderClubsApp(ui);
    else if (ui.app === 'wardrobe') html = renderWardrobeApp(ui);
    else if (ui.app === 'archive') html = renderArchiveApp(ui);
    else if (ui.app === 'auction') html = renderAuctionApp();
    else if (ui.app === 'live') html = renderLiveApp();
    else if (ui.app === 'chat') html = renderChatApp(ui);
    else if (ui.app === 'forum') html = renderForumApp(ui);
    else if (ui.app === 'vault') html = await renderVaultApp(ui);
    else if (ui.app === 'rankings') html = renderRankingsApp(ui);
    else if (ui.app === 'cad') html = renderCadApp(ui);
    else if (ui.app === 'deduce') html = renderDeduceApp(ui);
    else if (ui.app === 'comic') html = renderComicApp(ui);
    else if (ui.app === 'ledger') html = renderLedgerApp();
    else if (ui.app === 'lorebook') html = await renderLorebookApp(ui);
    else if (ui.app === 'settings') html = renderSettingsApp(ui);
    screen.innerHTML = html;
    if (preserveFocusId) {
      const refocused = document.getElementById(preserveFocusId);
      if (refocused) {
        refocused.focus({ preventScroll: true });
        if (selStart != null && typeof refocused.setSelectionRange === 'function') {
          try { refocused.setSelectionRange(selStart, selEnd ?? selStart); } catch {}
        }
      }
    }
    const restoreScrolls = () => {
      if (prevScrollTop > 0) screen.scrollTop = prevScrollTop;
      const newTabs = screen.querySelector('.dp-tabs');
      if (newTabs && prevTabScroll > 0) newTabs.scrollLeft = prevTabScroll;
      if (prevInnerScrolls.size) {
        screen.querySelectorAll('[data-scroll-id]').forEach(node => {
          const val = prevInnerScrolls.get(node.dataset.scrollId);
          if (val > 0) node.scrollTop = val;
        });
        screen.querySelectorAll('.dp-entry-list').forEach((node, idx) => {
          if (!node.dataset.scrollId) {
            const val = prevInnerScrolls.get(`__entry_${idx}`);
            if (val > 0) node.scrollTop = val;
          }
        });
      }
    };
    restoreScrolls();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restoreScrolls);
    if (ui.app === 'chat' && ui.activeChatTarget) {
      const stream = document.getElementById('dp-wc-stream');
      if (stream) stream.scrollTop = stream.scrollHeight;
    } else if (ui.app === 'lorebook' && (ui.loreTab || 'ai') === 'ai') {
      const lStream = document.getElementById('dp-lore-stream');
      if (lStream) lStream.scrollTop = lStream.scrollHeight;
    }
  } catch (err) {
    console.error('[DarkPhone] renderScreen error:', err);
    screen.innerHTML = `<div class="dp-card" style="border-color:#fb7185"><div class="dp-card-title">界面渲染异常</div><pre style="white-space:pre-wrap;font-size:11px;color:#fecdd3;margin-top:8px">${esc(err && err.stack ? err.stack : String(err))}</pre><button class="dp-btn primary sm" style="margin-top:8px" data-act="go-home">返回桌面</button></div>`;
  }

  document.querySelectorAll('.dp-dock-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.app === ui.app);
  });
  if (ui.fsChatMode) {
    renderFullscreenOverlay().catch(() => {});
  }
  if (ui.comicReaderEpId) {
    renderComicReaderOverlay().catch(() => {});
  }
}

let _comicDelConfirmTimer = null;
function armComicDeleteConfirm(kind, val) {
  clearTimeout(_comicDelConfirmTimer);
  ui.comicConfirmDelEp = kind === 'ep' ? val : '';
  ui.comicConfirmDelPage = kind === 'page' ? val : '';
  ui.comicConfirmDelVar = kind === 'var' ? val : '';
  _comicDelConfirmTimer = setTimeout(() => {
    ui.comicConfirmDelEp = '';
    ui.comicConfirmDelPage = '';
    ui.comicConfirmDelVar = '';
    if (ui.comicReaderEpId) renderComicReaderOverlay().catch(() => {});
    if (ui.open && ui.app === 'comic') renderScreen().catch(() => {});
  }, 4200);
}

async function renderComicReaderOverlay(scrollToPageIdx = -1) {
  const ov = document.getElementById('dp-comic-reader');
  if (!ov) return;
  if (!ui.comicReaderEpId) {
    ov.classList.remove('open');
    ov.innerHTML = '';
    return;
  }
  const st = loadPhoneState();
  const ep = (st.comicEpisodes || []).find(x => x && x.id === ui.comicReaderEpId);
  if (ep && Array.isArray(ep.pages)) {
    const ids = [];
    for (const p of ep.pages) {
      if (!p) continue;
      if (p.imgId) ids.push(p.imgId);
      for (const v of p.variants || []) if (v && v.imgId) ids.push(v.imgId);
    }
    if (ids.length) await preloadImageUrls([...new Set(ids)]);
  }
  const prevScroll = ov.querySelector('#dp-cr-scroll');
  const prevTop = prevScroll ? prevScroll.scrollTop : 0;
  ov.classList.add('open');
  ov.innerHTML = renderComicReaderHtml(ui);
  const nextScroll = ov.querySelector('#dp-cr-scroll');
  if (nextScroll) {
    if (scrollToPageIdx >= 0) {
      const target = nextScroll.querySelector('.dp-cr-page[data-page-idx="' + scrollToPageIdx + '"]');
      if (target) target.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else if (prevTop > 0) {
      nextScroll.scrollTop = prevTop;
    }
  }
}

async function renderFullscreenOverlay() {
  const ov = document.getElementById('dp-fs-overlay');
  if (!ov) return;
  const mode = ui.fsChatMode;
  if (!mode) {
    ov.classList.remove('open');
    ov.innerHTML = '';
    return;
  }

  // Preserve draft input text if user was typing
  const prevTa = ov.querySelector('#dp-fs-chat-input');
  const prevDraft = prevTa ? prevTa.value : '';
  const prevSelStart = prevTa ? prevTa.selectionStart : null;
  const prevSelEnd = prevTa ? prevTa.selectionEnd : null;
  const wasFocused = prevTa && document.activeElement === prevTa;

  const cfg = loadConfig();
  const st = loadPhoneState();
  const apiBadge = getApiBadgeInfo(cfg);
  const compH = Math.max(48, Math.min(480, Number(ui.composerHeight || cfg.composerHeight) || 104));

  ov.classList.add('open');

  if (mode === 'deduce') {
    const dCfg = getDeduceConfig(st);
    const curMode = dCfg.mode;
    const modeMeta = DEDUCE_MODE_META[curMode] || DEDUCE_MODE_META.bounty;
    const dState = getDeduceModeState(st, curMode);
    const expanded = dState.expanded || null;
    const chatHist = Array.isArray(dState.chatHistory) ? dState.chatHistory : [];
    const tab = ui.fsDeduceTab || 'chat';
    const route = dState.routesData?.推演路线?.[dState.activeRouteIdx] || null;
    ov.innerHTML = `
      <div class="dp-fs-header">
        <div class="dp-fs-title-wrap">
          <div class="dp-fs-title">${ico('film')} 120帧4K 导演室 · 全屏讨论与改稿工作台</div>
          <div class="dp-fs-sub">
            <span class="dp-badge ${apiBadge.cls}">${esc(apiBadge.label)}</span>
            <span class="dp-badge emerald">空间：${esc(modeMeta.label)}</span>
            ${route ? `<span class="dp-badge violet">路线：${esc(String(route.路线名 || '').slice(0, 22))}</span>` : ''}
            ${Object.values(DEDUCE_MODE_META).map(m => `
              <button class="dp-btn sm ${curMode === m.id ? 'primary' : ''}" style="padding:1px 6px;font-size:10px" data-act="deduce-set-mode" data-val="${m.id}">${esc(m.label.split(' ')[0])}</button>
            `).join('')}
          </div>
        </div>
        <div class="dp-row" style="gap:6px;flex:0 0 auto">
          <div class="dp-fs-mobile-tabs">
            <button class="dp-btn sm ${tab === 'chat' ? 'primary' : ''}" data-act="fs-deduce-tab" data-val="chat">${ico('chat')}讨论 (${chatHist.length})</button>
            <button class="dp-btn sm ${tab === 'blueprint' ? 'primary' : ''}" data-act="fs-deduce-tab" data-val="blueprint">${ico('scroll')}细纲/提示词</button>
          </div>
          ${chatHist.length && !ui.streaming ? `<button class="dp-btn sm" data-act="deduce-chat-clear">清空讨论</button>` : ''}
          <button class="dp-btn sm" data-act="open-app-from-fs" data-app="settings" title="前往API设置">${ico('settings')}</button>
          <button class="dp-btn rose sm" data-act="close-fs-chat">${ico('close')}退出全屏</button>
        </div>
      </div>

      <div class="dp-fs-body dp-fs-split ${tab === 'blueprint' ? 'show-blueprint' : 'show-chat'}">
        <div class="dp-fs-pane dp-fs-chat-pane">
          <div class="dp-fs-stream" id="dp-fs-stream">
            ${renderDeduceChatMessagesHtml(chatHist, ui)}
          </div>
          <div class="dp-fs-composer">
            <div class="dp-composer-resizer" data-resize-target="dp-fs-chat-input" title="按住向上/向下拖动自由调节输入框高度">
              <span class="dp-resizer-grip"></span>
              <span class="dp-resizer-hint">▲ 上下拉高输入框 ▼</span>
              <div class="dp-resizer-btns">
                <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-fs-chat-input" data-delta="-44" title="调矮">－</button>
                <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-fs-chat-input" data-delta="56" title="拉高">＋</button>
              </div>
            </div>
            <div class="dp-wc-input-row">
              <textarea class="dp-textarea dp-resizable-ta" id="dp-fs-chat-input" data-fs-mode="deduce" placeholder="和导演 AI 深度讨论节奏、接近方案、道具获取、微链/链中链细节或要求直接改稿（Ctrl+Enter 发送，向上拖动上方横条可拉高输入框）..." style="height:${compH}px;min-height:48px;max-height:480px;flex:1"></textarea>
              <div style="display:flex;flex-direction:column;gap:6px;flex:0 0 auto">
                ${ui.streaming
                  ? `<button class="dp-btn danger" data-act="abort-stream">${ico('stop')}停止</button>`
                  : `<button class="dp-btn primary" data-act="fs-chat-send">${ico('send')}发送</button>`}
              </div>
            </div>
          </div>
        </div>

        <div class="dp-fs-pane dp-fs-blueprint-pane" id="dp-fs-blueprint">
          ${renderExpandedBlueprintHtml(expanded, ui, curMode)}
        </div>
      </div>
    `;
  } else if (mode === 'lorebook') {
    const books = await listWorldbooks();
    const activeBooks = await resolveActiveBookNames();
    let editBook = (cfg.editBook && books.includes(cfg.editBook))
      ? cfg.editBook
      : (activeBooks[0] || books[0] || '');
    if (editBook && cfg.editBook !== editBook) { cfg.editBook = editBook; saveConfig(cfg); }
    const chatHist = st.loreChatHistory || [];
    const undoCount = await getLoreUndoCount();
    const ctxCount = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;

    ov.innerHTML = `
      <div class="dp-fs-header">
        <div class="dp-fs-title-wrap">
          <div class="dp-fs-title">${ico('lorebook')} 世界书 AI 架构师 · 真全屏工作台</div>
          <div class="dp-fs-sub">
            <span class="dp-badge ${apiBadge.cls}">${esc(apiBadge.label)}</span>
            <select class="dp-select" id="dp-fs-wb-select" style="padding:3px 8px;font-size:11.5px;width:auto;max-width:240px">
              ${books.length === 0 ? `<option value="">未检测到世界书</option>` : books.map(b => `<option value="${esc(b)}" ${b === editBook ? 'selected' : ''}>目标：${esc(b)}</option>`).join('')}
            </select>
            <label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--dp-sub);cursor:pointer">
              <input type="checkbox" id="dp-fs-wb-story" data-act="wb-toggle-story" ${cfg.loreIncludeStory ? 'checked' : ''}> 附带最近剧情(${ctxCount}条)
            </label>
          </div>
        </div>
        <div class="dp-row" style="gap:6px;flex:0 0 auto">
          ${undoCount > 0 ? `<button class="dp-btn gold sm" data-act="wb-undo">${ico('undo')}撤销(${undoCount})</button>` : ''}
          ${chatHist.length && !ui.streaming ? `<button class="dp-btn sm" data-act="wb-chat-clear">清空对话</button>` : ''}
          <button class="dp-btn sm" data-act="open-app-from-fs" data-app="settings" title="前往API设置">${ico('settings')}</button>
          <button class="dp-btn rose sm" data-act="close-fs-chat">${ico('close')}退出全屏</button>
        </div>
      </div>

      <div class="dp-fs-body">
        <div class="dp-fs-pane dp-fs-chat-pane" style="max-width:1040px;margin:0 auto;width:100%">
          <div class="dp-fs-stream" id="dp-fs-stream">
            ${renderLoreChatMessagesHtml(chatHist, editBook, ui)}
          </div>
          <div class="dp-fs-composer">
            <div class="dp-composer-resizer" data-resize-target="dp-fs-chat-input" title="按住向上/向下拖动自由调节输入框高度">
              <span class="dp-resizer-grip"></span>
              <span class="dp-resizer-hint">▲ 上下拉高输入框 ▼</span>
              <div class="dp-resizer-btns">
                <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-fs-chat-input" data-delta="-44" title="调矮">－</button>
                <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-fs-chat-input" data-delta="56" title="拉高">＋</button>
              </div>
            </div>
            <div class="dp-wc-input-row">
              <textarea class="dp-textarea dp-resizable-ta" id="dp-fs-chat-input" data-fs-mode="lorebook" placeholder="输入世界书提问或增改要求（支持 <LorebookEdit> 精准补丁与多轮追问；Ctrl+Enter 发送，向上拖动上方横条可拉高输入框）..." style="height:${compH}px;min-height:48px;max-height:480px;flex:1"></textarea>
              <div style="display:flex;flex-direction:column;gap:6px;flex:0 0 auto">
                ${ui.streaming
                  ? `<button class="dp-btn danger" data-act="abort-stream">${ico('stop')}停止</button>`
                  : `<button class="dp-btn primary" data-act="fs-chat-send">${ico('send')}发送</button>`}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const streamEl = ov.querySelector('#dp-fs-stream');
  if (streamEl) streamEl.scrollTop = streamEl.scrollHeight;
  const newTa = ov.querySelector('#dp-fs-chat-input');
  if (newTa && prevDraft) {
    newTa.value = prevDraft;
    if (wasFocused) {
      newTa.focus({ preventScroll: true });
      if (prevSelStart != null) {
        try { newTa.setSelectionRange(prevSelStart, prevSelEnd ?? prevSelStart); } catch {}
      }
    }
  }
}

function refreshLiveChatUI(mode) {
  const st = loadPhoneState();
  const cfg = loadConfig();
  if (mode === 'lorebook') {
    const editBook = cfg.editBook || cfg.selectedBook || '';
    const html = renderLoreChatMessagesHtml(st.loreChatHistory || [], editBook, ui);
    const s1 = document.getElementById('dp-lore-stream');
    if (s1) {
      const topNotice = s1.firstElementChild;
      const keepTop = topNotice && !topNotice.classList.contains('dp-chat-msg') && !topNotice.classList.contains('dp-empty')
        ? topNotice.outerHTML : '';
      s1.innerHTML = keepTop + html;
      s1.scrollTop = s1.scrollHeight;
    }
    if (ui.fsChatMode === 'lorebook') {
      const sFs = document.getElementById('dp-fs-stream');
      if (sFs) { sFs.innerHTML = html; sFs.scrollTop = sFs.scrollHeight; }
    }
  } else if (mode === 'deduce') {
    const curMode = getDeduceConfig(st).mode;
    const dState = getDeduceModeState(st, curMode);
    const html = renderDeduceChatMessagesHtml(dState.chatHistory || [], ui);
    const s1 = document.getElementById('dp-deduce-inline-stream');
    if (s1) { s1.innerHTML = html; s1.scrollTop = s1.scrollHeight; }
    if (ui.fsChatMode === 'deduce') {
      const sFs = document.getElementById('dp-fs-stream');
      if (sFs) { sFs.innerHTML = html; sFs.scrollTop = sFs.scrollHeight; }
      const bp = document.getElementById('dp-fs-blueprint');
      if (bp && dState.expanded) bp.innerHTML = renderExpandedBlueprintHtml(dState.expanded, ui, curMode);
    }
  }
}

async function runStreamedChat(mode, taskFn) {
  if (ui.streaming) { showToast('当前正在生成回复，可点「停止」中止'); return; }
  ui.streaming = true;
  if (mode === 'lorebook') ui.wbEditIdx = -1;
  if (mode === 'deduce') ui.deduceEditIdx = -1;
  if (ui.fsChatMode === mode) await renderFullscreenOverlay();
  else await renderScreen({ force: true });
  try {
    const res = await taskFn({
      onUpdate: () => refreshLiveChatUI(mode)
    });
    if (mode === 'lorebook' && res && Array.isArray(res.ops) && res.ops.length) {
      showToast(`AI 已生成 ${res.ops.length} 项世界书变更，请点绿色按钮确认写入`);
    } else if (mode === 'deduce' && res && res.revised) {
      showToast('已同步更新 120帧4K 分幕细纲与各幕输入词！');
    }
  } catch (err) {
    console.error(`[DarkPhone ${mode} chat]`, err);
    showToast(`请求失败：${err?.message || err}`, 4200);
  } finally {
    ui.streaming = false;
    await renderScreen({ force: true });
    if (ui.fsChatMode) await renderFullscreenOverlay();
  }
}

function setComposerHeightPx(px, targetId = '') {
  const maxH = Math.max(200, Math.floor(window.innerHeight * 0.56));
  const clamped = Math.max(48, Math.min(maxH, Math.round(Number(px) || 96)));
  ui.composerHeight = clamped;
  const c = loadConfig();
  c.composerHeight = clamped;
  saveConfig(c);
  if (targetId) {
    const ta = document.getElementById(targetId);
    if (ta) ta.style.height = clamped + 'px';
  }
  document.querySelectorAll('.dp-resizable-ta').forEach(ta => {
    ta.style.height = clamped + 'px';
  });
}

let _resizerBound = false;
function initComposerResizer() {
  if (_resizerBound) return;
  _resizerBound = true;
  let active = null;

  document.addEventListener('pointerdown', (e) => {
    const handle = e.target && e.target.closest ? e.target.closest('.dp-composer-resizer') : null;
    if (!handle) return;
    if (e.target.closest('button')) return;
    const tid = handle.dataset.resizeTarget || '';
    const ta = (tid && document.getElementById(tid)) || handle.parentElement?.querySelector('textarea');
    if (!ta) return;
    e.preventDefault();
    const startH = ta.getBoundingClientRect().height || Number(ui.composerHeight) || 96;
    active = { ta, tid: ta.id || tid, startY: e.clientY, startH, handle };
    handle.classList.add('dragging');
    try { if (handle.setPointerCapture) handle.setPointerCapture(e.pointerId); } catch {}
  });

  document.addEventListener('pointermove', (e) => {
    if (!active) return;
    // Dragging UP (clientY decreases) INCREASES textarea height; dragging DOWN decreases height!
    const dy = active.startY - e.clientY;
    const maxH = Math.max(220, Math.floor(window.innerHeight * 0.58));
    const nextH = Math.max(48, Math.min(maxH, Math.round(active.startH + dy)));
    active.ta.style.height = nextH + 'px';
    active.lastH = nextH;
  });

  const endResize = () => {
    if (!active) return;
    active.handle.classList.remove('dragging');
    if (Number.isFinite(active.lastH)) {
      setComposerHeightPx(active.lastH, active.tid);
    }
    active = null;
  };
  document.addEventListener('pointerup', endResize);
  document.addEventListener('pointercancel', endResize);
}

async function handleAction(el) {
  const act = el.dataset.act;
  if (!act) return;

  if (act === 'open-fs-chat') {
    ui.fsChatMode = el.dataset.mode || 'deduce';
    if (ui.fsChatMode === 'deduce') ui.fsDeduceTab = 'chat';
    await renderFullscreenOverlay();
    return;
  }
  if (act === 'close-fs-chat') {
    ui.fsChatMode = '';
    ui.wbEditIdx = -1;
    ui.deduceEditIdx = -1;
    await renderFullscreenOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'open-app-from-fs') {
    ui.fsChatMode = '';
    ui.app = el.dataset.app || 'settings';
    await renderFullscreenOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'fs-deduce-tab') {
    ui.fsDeduceTab = el.dataset.val || 'chat';
    await renderFullscreenOverlay();
    return;
  }
  if (act === 'abort-stream') {
    abortActiveRequest();
    ui.streaming = false;
    showToast('已停止本次生成');
    await renderScreen({ force: true });
    if (ui.fsChatMode) await renderFullscreenOverlay();
    return;
  }
  if (act === 'resize-composer') {
    const tid = el.dataset.target || '';
    const delta = Number(el.dataset.delta) || 0;
    const ta = tid ? document.getElementById(tid) : null;
    const cur = ta ? (ta.getBoundingClientRect().height || 96) : (Number(ui.composerHeight || loadConfig().composerHeight) || 96);
    setComposerHeightPx(cur + delta, tid);
    return;
  }
  if (act === 'fs-chat-send') {
    const inp = document.getElementById('dp-fs-chat-input');
    const txt = (inp?.value || '').trim();
    if (!txt) { showToast('请输入内容后再发送'); return; }
    if (inp) inp.value = '';
    const mode = ui.fsChatMode || inp?.dataset.fsMode || 'deduce';
    if (mode === 'lorebook') {
      await runStreamedChat('lorebook', (opts) => apiWorldbookChat(txt, opts));
    } else {
      await runStreamedChat('deduce', (opts) => apiChatDeduce(txt, opts));
    }
    return;
  }
  if (act === 'fill-st-input') {
    const fromId = el.dataset.fromId || '';
    const targetEl = fromId ? document.getElementById(fromId) : null;
    const txt = targetEl
      ? ((typeof targetEl.value === 'string' && targetEl.value !== '') ? targetEl.value : (targetEl.textContent || ''))
      : (el.dataset.text || '');
    if (!txt.trim()) { showToast('没有可填入的内容'); return; }
    const ok = pushCueToTavernInput(txt);
    showToast(ok ? '已一键填入酒馆底部输入框！' : '未找到酒馆输入框，已为你复制到剪贴板');
    if (!ok) await handleAction({ dataset: { act: 'copy-text', text: txt } });
    return;
  }

  if (act === 'close-phone') { ui.open = false; await renderScreen({ force: true }); renderGuideHud(); return; }
  if (act === 'toggle-wide') { const c = loadConfig(); c.wideMode = !c.wideMode; saveConfig(c); await renderScreen({ force: true }); return; }
  if (act === 'go-home') { ui.app = 'home'; ui.activeChatTarget = ''; ui.activeChatGroupId = ''; ui.archiveChar = ''; ui.archiveReturnApp = ''; await renderScreen({ force: true }); return; }
  if (act === 'open-app') {
    const reqApp = el.dataset.app || 'home';
    if (reqApp === 'bag') {
      ui.app = 'market';
      ui.marketTab = 'bag';
    } else {
      ui.app = reqApp;
    }
    if (ui.app !== 'chat') { ui.activeChatTarget = ''; ui.activeChatGroupId = ''; }
    if (ui.app !== 'archive') { ui.archiveChar = ''; ui.archiveReturnApp = ''; }
    if (ui.app === 'settings' && ui.setTab === 'tts') await refreshTtsUiMeta();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'open-lightbox') {
    await openDarkPhoneLightbox(el);
    return;
  }
  if (act === 'refresh-ui') { invalidateMvuCache(); harvestDarkmsgsFromChat(true); showToast('已同步最新 MVU 与暗网状态'); await renderScreen(); return; }
  if (act === 'abort-api') { abortActiveRequest(); ui.busy = false; showToast('已中止当前请求'); await renderScreen(); return; }
  if (act === 'copy-text') {
    const fromId = el.dataset.fromId || '';
    const targetEl = fromId ? document.getElementById(fromId) : null;
    const txt = targetEl
      ? ((typeof targetEl.value === 'string' && targetEl.value !== '') ? targetEl.value : (targetEl.textContent || ''))
      : (el.dataset.text || '');
    if (!txt) { showToast('没有可复制的内容'); return; }
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(txt);
        ok = true;
      }
    } catch {}
    if (!ok) {
      try {
        const tmp = document.createElement('textarea');
        tmp.value = txt;
        tmp.style.position = 'fixed';
        tmp.style.left = '-9999px';
        document.body.appendChild(tmp);
        tmp.select();
        ok = document.execCommand('copy');
        tmp.remove();
      } catch {}
    }
    showToast(ok ? '已复制到剪贴板' : '复制失败，请长按文本复制');
    return;
  }

  /* --- Bounty Actions (4-task batch + collapsible cards) --- */
  if (act === 'bounty-filter') { ui.bountyFilter = el.dataset.val; await renderScreen(); return; }
  if (act === 'bounty-toggle') {
    const title = el.dataset.title || '';
    if (!ui.bountyExpanded || typeof ui.bountyExpanded !== 'object') ui.bountyExpanded = {};
    const sdNow = readMvuVars().stat_data;
    const tasks = Object.entries(sdNow.暗网委托 || {});
    const cur = title in ui.bountyExpanded ? !!ui.bountyExpanded[title] : (tasks.length <= 2 || sdNow.暗网委托?.[title]?.状态 === '进行中');
    ui.bountyExpanded[title] = !cur;
    await renderScreen();
    return;
  }
  if (act === 'bounty-expand-all') {
    const expand = el.dataset.val === '1';
    const sdNow = readMvuVars().stat_data;
    const nextMap = {};
    for (const k of Object.keys(sdNow.暗网委托 || {})) nextMap[k] = expand;
    ui.bountyExpanded = nextMap;
    await renderScreen();
    return;
  }
  if (act === 'bounty-refresh-4') {
    await runBusy('正在一次性刷新 4 单悬赏及全部相关人物档案...', async () => {
      const list = await apiRefreshBountyBatch();
      showToast(`已刷出 ${list.length} 单完整悬赏，全员档案已入库！`);
    });
    return;
  }
  if (act === 'bounty-accept') {
    const title = el.dataset.title;
    await writeMvuVars((d) => { if (d.暗网委托[title]) d.暗网委托[title].状态 = '进行中'; });
    showToast(`已接受悬赏：${title}`);
    await renderScreen();
    return;
  }
  if (act === 'bounty-complete') {
    const title = el.dataset.title;
    let grantedPts = 0;
    let grantedRep = 0;
    let grantedItem = '';
    await writeMvuVars((d) => {
      const t = d.暗网委托[title];
      if (!t || t.状态 !== '进行中') return;
      t.状态 = '已完成';
      const lv = String(t.等级 || 'C').toUpperCase();
      const fallbackPts = lv === 'S' ? 280 : (lv === 'A' ? 160 : (lv === 'B' ? 88 : 42));
      const fallbackRep = lv === 'S' ? 38 : (lv === 'A' ? 24 : (lv === 'B' ? 15 : 8));
      const pM = String(t.报酬 || '').match(/(\d+)\s*暗网点/);
      const rM = String(t.报酬 || '').match(/(\d+)\s*声望/);
      grantedPts = pM ? Number(pM[1]) : fallbackPts;
      grantedRep = rM ? Number(rM[1]) : fallbackRep;
      d.主角.暗网点数 += grantedPts;
      d.主角.暗网声望 += grantedRep;
      const bonusFromText = (String(t.报酬 || '').match(/附赠【([^】]+)】/) || [])[1] || '';
      const bonusItem = String(t.附带商品奖励 || bonusFromText || '').trim();
      if (bonusItem) {
        addBagItem(d.主角.物品栏, bonusItem, 1, `完成高难暗网悬赏《${title}》附赠的黑市奖励商品`);
        grantedItem = bonusItem;
      }
    });
    showToast(`悬赏《${title}》验货结算：+${grantedPts} 暗网点、+${grantedRep} 声望${grantedItem ? `，并获得商品【${grantedItem}】` : ''}！`, 4200);
    await renderScreen();
    return;
  }
  if (act === 'bounty-abandon') {
    const title = el.dataset.title;
    await writeMvuVars((d) => { if (d.暗网委托[title]) d.暗网委托[title].状态 = '已失败'; });
    showToast(`已放弃悬赏：${title}`);
    await renderScreen();
    return;
  }
  if (act === 'bounty-delete') {
    const title = el.dataset.title;
    await writeMvuVars((d) => { delete d.暗网委托[title]; });
    showToast('已移除悬赏条目');
    await renderScreen();
    return;
  }
  if (act === 'bounty-recalc-nai') {
    const idx = el.dataset.idx;
    const title = el.dataset.title || '';
    const nm = el.dataset.name || '';
    const inp = document.getElementById(`dp-bounty-nai-${idx}`);
    if (!inp) return;
    const sd = readMvuVars().stat_data;
    const t = sd.暗网委托?.[title] || {};
    const p = t.目标档案 || {};
    const unified = nm ? collectUnifiedCharacters().find(c => c.name === nm) : null;
    const fresh = buildCharacterNaiFromWorldbook({
      ...(unified || {}),
      name: nm || unified?.name || '',
      raceLabel: p.血统人种 || unified?.raceLabel || '',
      body: p.身材体型 || unified?.body || '',
      faceHair: p.五官肌发 || unified?.faceHair || '',
      outfit: p.日常穿搭 || unified?.outfit || ''
    });
    inp.value = fresh;
    if (nm) await syncCharacterNaiEverywhere(nm, fresh, { asOverride: true });
    else if (title) {
      await writeMvuVars((d) => {
        if (d.暗网委托?.[title]?.目标档案) d.暗网委托[title].目标档案.生图英文提示词 = fresh;
      });
    }
    showToast(`已按【${nm || title}】真实特征本地重算生图提示词并同步锁定！`);
    return;
  }
  if (act === 'bounty-recalc-rel-nai') {
    const title = el.dataset.title || '';
    const ridx = Number(el.dataset.ridx);
    const nm = el.dataset.name || '';
    const sd = readMvuVars().stat_data;
    const rp = sd.暗网委托?.[title]?.相关人员档案?.[ridx] || {};
    const unified = nm ? collectUnifiedCharacters().find(c => c.name === nm) : null;
    const fresh = buildCharacterNaiFromWorldbook({
      ...(unified || {}),
      name: nm,
      raceLabel: rp.血统人种 || unified?.raceLabel || '',
      body: rp.身材体型 || unified?.body || '',
      faceHair: rp.五官肌发 || rp.外貌身材 || unified?.faceHair || '',
      outfit: rp.日常穿搭 || unified?.outfit || ''
    });
    if (nm) await syncCharacterNaiEverywhere(nm, fresh, { asOverride: true });
    showToast(`已按【${nm}】真实特征本地重算关联人物生图词并同步！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'bounty-weight-nai') {
    const idx = el.dataset.idx;
    const inp = document.getElementById(`dp-bounty-nai-${idx}`);
    if (inp) {
      inp.value = applyRaceWeightsToPrompt(inp.value, el.dataset.race || '');
      showToast('已按人种注入 NAI4.5 权重词');
    }
    return;
  }
  if (act === 'bounty-save-nai') {
    const idx = el.dataset.idx;
    const title = el.dataset.title;
    const nm = el.dataset.name;
    const raw = (document.getElementById(`dp-bounty-nai-${idx}`)?.value || '').trim();
    if (!raw) { showToast('提示词不能为空'); return; }
    const clean = nm
      ? await syncCharacterNaiEverywhere(nm, raw, { asOverride: true })
      : sanitizeNai45Tags(raw);
    await writeMvuVars((d) => {
      if (d.暗网委托?.[title]?.目标档案) d.暗网委托[title].目标档案.生图英文提示词 = clean;
    });
    showToast(`已保存并全局锁定【${nm || title}】的生图提示词`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'bounty-gen-img' || act === 'bounty-gen-core-only') {
    const idx = el.dataset.idx;
    const title = el.dataset.title;
    const nm = el.dataset.name;
    const raw = (document.getElementById(`dp-bounty-nai-${idx}`)?.value || '').trim();
    const clean = raw
      ? (nm ? await syncCharacterNaiEverywhere(nm, raw, { asOverride: true }) : ensureCrossoverTagInPrompt(sanitizeNai45Tags(raw), ''))
      : '';
    if (clean) {
      await writeMvuVars((d) => {
        if (d.暗网委托?.[title]?.目标档案) d.暗网委托[title].目标档案.生图英文提示词 = clean;
      });
    }
    const sd = readMvuVars().stat_data;
    const rels = act === 'bounty-gen-img'
      ? (Array.isArray(sd.暗网委托?.[title]?.相关人员档案) ? sd.暗网委托[title].相关人员档案 : []).filter(rp => rp && rp.姓名 && rp.姓名 !== nm)
      : [];
    const batch = rels.length > 0;
    queueImageTask({
      label: `${nm || title}·核心立绘`,
      toastMsg: `【${nm || title}】核心立绘`,
      silentToast: batch,
      run: () => generateIntelPortrait(nm, clean)
    });
    const seen = new Set([nm]);
    let relQueued = 0;
    const stB = loadPhoneState();
    for (const rp of rels) {
      if (seen.has(rp.姓名)) continue;
      seen.add(rp.姓名);
      const rArc = stB.characterArchive?.[rp.姓名];
      const rOverride = rArc?.userOverrides?.naiPrompt || '';
      const rRaw = rOverride || rp.生图提示词 || rArc?.naiPrompt || '';
      const rPrompt = rRaw ? ensureCrossoverTagInPrompt(sanitizeNai45Tags(rRaw), rp.姓名) : '';
      queueImageTask({
        label: `${rp.姓名}·关联人物`,
        toastMsg: `【${rp.姓名}】立绘`,
        silentToast: true,
        run: () => generateIntelPortrait(rp.姓名, rPrompt)
      });
      relQueued++;
    }
    if (batch) {
      showToast(`已一键入队：核心【${nm || title}】+ ${relQueued} 名相关人物（共 ${relQueued + 1} 张，顶部可查看队列进度）`);
    }
    return;
  }
  if (act === 'bounty-gen-rel-img') {
    const title = el.dataset.title;
    const ridx = Number(el.dataset.ridx);
    const nm = el.dataset.name;
    const sd = readMvuVars().stat_data;
    const stB = loadPhoneState();
    const rel = sd.暗网委托?.[title]?.相关人员档案?.[ridx];
    const rArc = stB.characterArchive?.[nm];
    const rRaw = rArc?.userOverrides?.naiPrompt || (rel && rel.生图提示词) || rArc?.naiPrompt || '';
    const prompt = rRaw ? ensureCrossoverTagInPrompt(sanitizeNai45Tags(rRaw), nm || '') : '';
    queueImageTask({
      label: `${nm}·关联人物`,
      toastMsg: `【${nm}】立绘`,
      run: () => generateIntelPortrait(nm, prompt)
    });
    return;
  }

  /* --- Intel Actions (Parallel Rank Range + 6 Tracks) --- */
  if (act === 'intel-set-track') { ui.intelTrack = el.dataset.val; await renderScreen(); return; }
  if (act === 'intel-set-source') { ui.intelSource = el.dataset.val || 'mixed'; await renderScreen(); return; }
  if (act === 'intel-toggle-rank') {
    const idx = Number(el.dataset.idx);
    const cur = Array.isArray(ui.intelRanks) ? [...ui.intelRanks] : [1, 2];
    const pos = cur.indexOf(idx);
    if (pos >= 0 && cur.length > 1) cur.splice(pos, 1);
    else if (pos < 0) cur.push(idx);
    ui.intelRanks = cur.sort((a, b) => a - b);
    const info = resolveRankRange(ui.intelRanks);
    showToast(`阶级抽取范围：${info.label}`);
    await renderScreen();
    return;
  }
  if (act === 'intel-buy-api') {
    await runBusy('正在真随机抽取本人 + 关联人物并生成全套档案...', async () => {
      const res = await buyCustomIntel(ui.intelTrack, ui.intelRanks, ui.intelSource || 'mixed');
      showToast(`机密情报【${res.name}】已送达并同步至人物档案库！`);
    });
    return;
  }
  if (act === 'intel-toggle-sync') {
    const nm = el.dataset.name;
    await writeMvuVars((d) => { if (d.暗网情报库[nm]) d.暗网情报库[nm].同步正文 = d.暗网情报库[nm].同步正文 === false; });
    await renderScreen();
    return;
  }
  if (act === 'intel-delete') {
    const nm = el.dataset.name;
    await writeMvuVars((d) => { delete d.暗网情报库[nm]; });
    showToast(`已移除情报：${nm}`);
    await renderScreen();
    return;
  }
  if (act === 'imgq-clear') {
    const n = clearPendingImageQueue();
    updateImageQueueBar();
    showToast(n ? `已取消 ${n} 张排队生图任务` : '当前没有等待中的排队任务');
    return;
  }

  /* --- Prompt Lab (Pose / Angle / Outfit / NSFW Modifiers) --- */
  if (act === 'lab-apply-angle' || act === 'lab-apply-pose' || act === 'lab-apply-outfit' || act === 'lab-apply-mod') {
    const targetId = el.dataset.targetId || 'dp-char-nai-prompt';
    const ta = document.getElementById(targetId);
    if (!ta) { showToast('未找到目标提示词输入框'); return; }
    const charName = el.dataset.char || '';
    const raceText = el.dataset.race || '';
    const isWardrobeForm = targetId === 'dp-wd-f-nai';
    const fTitle = isWardrobeForm ? document.getElementById('dp-wd-f-title') : null;
    const fStyle = isWardrobeForm ? document.getElementById('dp-wd-f-style') : null;
    const fZone = isWardrobeForm ? document.getElementById('dp-wd-f-zone') : null;
    const fSilk = isWardrobeForm ? document.getElementById('dp-wd-f-silk') : null;
    const fSilkCol = isWardrobeForm ? document.getElementById('dp-wd-f-silkcol') : null;
    const fGloves = isWardrobeForm ? document.getElementById('dp-wd-f-gloves') : null;
    const fShoes = isWardrobeForm ? document.getElementById('dp-wd-f-shoes') : null;
    const fPanty = isWardrobeForm ? document.getElementById('dp-wd-f-panty') : null;
    const fDesc = isWardrobeForm ? document.getElementById('dp-wd-f-desc') : null;
    const appendDescSegment = (seg) => {
      if (!fDesc || !seg) return;
      const cur = (fDesc.value || '').trim();
      if (!cur.includes(seg)) fDesc.value = cur ? `${cur}\n${seg}` : seg;
    };

    let next = ta.value;
    if (act === 'lab-apply-angle') {
      const ang = CAMERA_ANGLES.find(a => a.id === el.dataset.angleId);
      next = applyPresetToPrompt(ta.value, { replaceAngle: true, angleId: el.dataset.angleId, charName, raceText });
      if (isWardrobeForm && ang) appendDescSegment(`【机位视角】${ang.label}（${ang.tags}）`);
      showToast(`已切换机位视角：${ang?.label || ''}`);
    } else if (act === 'lab-apply-pose') {
      const poseId = document.getElementById('dp-lab-pose-sel')?.value || '';
      const pose = POSE_PRESETS.find(p => p.id === poseId);
      next = applyPresetToPrompt(ta.value, { poseId, charName, raceText });
      if (isWardrobeForm && pose) appendDescSegment(`【姿势动作】${pose.name}（${pose.cat}）`);
      showToast(`已注入姿势：${pose?.name || ''}`);
    } else if (act === 'lab-apply-outfit') {
      const outfitId = document.getElementById('dp-lab-outfit-sel')?.value || '';
      const preset = OUTFIT_PRESETS.find(o => o.id === outfitId);
      next = applyPresetToPrompt(ta.value, { outfitId, charName, raceText });
      if (isWardrobeForm && preset) {
        const info = getOutfitPresetZhInfo(preset);
        if (info) {
          if (fTitle && (!fTitle.value.trim() || fTitle.dataset.autoFilled === '1')) {
            fTitle.value = info.zhTitle;
            fTitle.dataset.autoFilled = '1';
          }
          if (fStyle) fStyle.value = info.style;
          if (fZone) fZone.value = info.zone;
          if (fSilk) fSilk.value = info.silkType;
          if (fSilkCol) fSilkCol.value = info.silkColor;
          if (fGloves) fGloves.value = info.gloves;
          if (fShoes) fShoes.value = info.shoes;
          if (fPanty) fPanty.value = info.panty;
          if (fDesc) fDesc.value = info.zhDesc;
        }
        showToast(`已自动填入【${info?.zhTitle || preset.name}】名称、风格、袜履及中文详情！`);
      } else {
        showToast('已注入 Danbooru 服装预设');
      }
    } else if (act === 'lab-apply-mod') {
      const mod = NSFW_STYLE_MODIFIERS.find(m => m.id === el.dataset.modId);
      next = applyPresetToPrompt(ta.value, { modId: el.dataset.modId, charName, raceText });
      if (isWardrobeForm && mod) {
        const mInfo = getModifierZhInfo(mod);
        if (mInfo?.zone && fZone) fZone.value = mInfo.zone;
        if (mInfo?.style && fStyle) fStyle.value = mInfo.style;
        if (mInfo?.silkType && fSilk) fSilk.value = mInfo.silkType;
        if (mInfo?.silkColor && fSilkCol) fSilkCol.value = mInfo.silkColor;
        if (mInfo?.gloves && fGloves) fGloves.value = mInfo.gloves;
        if (mInfo?.shoes && fShoes) fShoes.value = mInfo.shoes;
        if (mInfo?.panty && fPanty) fPanty.value = mInfo.panty;
        appendDescSegment(`【材质/情趣细节】${mInfo?.zh || mod.label}`);
        showToast(`已叠加【${mod.label}】到对应栏目与中文细节描述！`);
      } else {
        showToast('已叠加情趣/材质标签');
      }
    }
    if (isWardrobeForm) {
      next = composeWardrobeFormNaiTags({
        title: fTitle?.value || '',
        desc: fDesc?.value || '',
        silkType: fSilk?.value || '',
        silkColor: fSilkCol?.value || '',
        gloves: fGloves?.value || '',
        shoes: fShoes?.value || '',
        panty: fPanty?.value || ''
      }, next);
    }
    ta.value = next;
    return;
  }

  if (act === 'bounty-sync-to-st') {
    const title = el.dataset.title || '';
    const sd = readMvuVars().stat_data;
    const t = sd.暗网委托?.[title];
    if (!t) return;
    const p = t.目标档案 || {};
    const cue = `[暗网悬赏任务同步·${title}] 目标：${t.目标 || ''}（${p.身份职业 || ''}｜穿搭：${p.日常穿搭 || ''}｜常去地点：${p.偶遇地点 || ''}｜弱点：${p.隐秘弱点与背景 || ''}）。任务要求：${t.要求 || ''}`;
    if (pushCueToTavernInput(cue)) showToast('已将悬赏目标与任务同步写入酒馆输入框！');
    else showToast('未找到酒馆主输入框，但可继续在暗网操作');
    return;
  }
  if (act === 'intel-sync-to-st') {
    const nm = el.dataset.name || '';
    const sd = readMvuVars().stat_data;
    const d = sd.暗网情报库?.[nm];
    if (!d) return;
    const cue = `[暗网机密情报同步·${nm}] 身份：${d.具体职业 || d.赛道标签 || ''}｜穿搭：${d.日常穿搭 || ''}｜偶遇地点：${d.偶遇地点 || ''}｜隐秘弱点：${d.隐秘弱点与背景 || ''}`;
    if (pushCueToTavernInput(cue)) showToast(`已将【${nm}】情报线索同步写入酒馆输入框！`);
    else showToast('未找到酒馆主输入框');
    return;
  }
  if (act === 'intel-recalc-nai') {
    const idx = el.dataset.idx;
    const nm = el.dataset.name || '';
    const inp = document.getElementById(`dp-intel-nai-${idx}`);
    if (!nm || !inp) return;
    const sd = readMvuVars().stat_data;
    const info = sd.暗网情报库?.[nm] || {};
    const unified = collectUnifiedCharacters().find(c => c.name === nm);
    const fresh = buildCharacterNaiFromWorldbook({
      ...(unified || {}),
      name: nm,
      raceLabel: info.血统人种 || unified?.raceLabel || '',
      body: info.身材体型 || unified?.body || '',
      faceHair: info.五官肌发 || unified?.faceHair || '',
      outfit: info.日常穿搭 || unified?.outfit || ''
    });
    inp.value = fresh;
    await syncCharacterNaiEverywhere(nm, fresh, { asOverride: true });
    showToast(`已按【${nm}】真实特征本地重算生图提示词并同步锁定！`);
    return;
  }
  if (act === 'intel-recalc-rel-nai') {
    const owner = el.dataset.owner || '';
    const ridx = Number(el.dataset.ridx);
    const nm = el.dataset.name || '';
    const sd = readMvuVars().stat_data;
    const rp = sd.暗网情报库?.[owner]?.相关人员档案?.[ridx] || {};
    const unified = nm ? collectUnifiedCharacters().find(c => c.name === nm) : null;
    const fresh = buildCharacterNaiFromWorldbook({
      ...(unified || {}),
      name: nm,
      raceLabel: rp.血统人种 || unified?.raceLabel || '',
      body: rp.身材体型 || unified?.body || '',
      faceHair: rp.五官肌发 || rp.外貌身材 || unified?.faceHair || '',
      outfit: rp.日常穿搭 || unified?.outfit || ''
    });
    if (nm) await syncCharacterNaiEverywhere(nm, fresh, { asOverride: true });
    showToast(`已按【${nm}】真实特征本地重算关联人物生图词并同步！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-weight-nai') {
    const idx = el.dataset.idx;
    const inp = document.getElementById(`dp-intel-nai-${idx}`);
    if (inp) {
      inp.value = applyRaceWeightsToPrompt(inp.value, el.dataset.race || '');
      showToast('已按人种注入 NAI4.5 权重词');
    }
    return;
  }
  if (act === 'intel-save-nai') {
    const idx = el.dataset.idx;
    const nm = el.dataset.name;
    const raw = (document.getElementById(`dp-intel-nai-${idx}`)?.value || '').trim();
    if (!raw) { showToast('提示词不能为空'); return; }
    await syncCharacterNaiEverywhere(nm, raw, { asOverride: true });
    showToast(`已保存并全局锁定【${nm}】的生图提示词`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-gen-img' || act === 'intel-gen-core-only' || act === 'archive-gen-img') {
    const nm = el.dataset.name;
    const idx = el.dataset.idx;
    const edited = act === 'archive-gen-img'
      ? (document.getElementById('dp-char-nai-prompt')?.value || '').trim()
      : (idx != null ? (document.getElementById(`dp-intel-nai-${idx}`)?.value || '').trim() : '');
    const clean = edited ? await syncCharacterNaiEverywhere(nm, edited, { asOverride: true }) : '';
    let rels = [];
    if (act === 'intel-gen-img') {
      const sd = readMvuVars().stat_data;
      const d = sd.暗网情报库?.[nm] || {};
      const st = loadPhoneState();
      rels = Array.isArray(d.相关人员档案) && d.相关人员档案.length
        ? d.相关人员档案
        : Object.values(st.characterArchive || {})
            .filter(x => x && x.name && x.name !== nm && String(x.relation || '').startsWith(`${nm}的`))
            .map(x => ({ 姓名: x.name, 生图提示词: x.naiPrompt || '' }));
      rels = rels.filter(rp => rp && rp.姓名 && rp.姓名 !== nm);
    }
    const batch = rels.length > 0;
    queueImageTask({
      label: `${nm}·立绘`,
      toastMsg: `【${nm}】立绘`,
      silentToast: batch,
      run: () => generateIntelPortrait(nm, clean)
    });
    const seen = new Set([nm]);
    let relQueued = 0;
    const stI = loadPhoneState();
    for (const rp of rels) {
      if (seen.has(rp.姓名)) continue;
      seen.add(rp.姓名);
      const rArc = stI.characterArchive?.[rp.姓名];
      const rRaw = rArc?.userOverrides?.naiPrompt || rp.生图提示词 || rArc?.naiPrompt || '';
      const rPrompt = rRaw ? ensureCrossoverTagInPrompt(sanitizeNai45Tags(rRaw), rp.姓名) : '';
      queueImageTask({
        label: `${rp.姓名}·情报关联`,
        toastMsg: `【${rp.姓名}】立绘`,
        silentToast: true,
        run: () => generateIntelPortrait(rp.姓名, rPrompt)
      });
      relQueued++;
    }
    if (batch) {
      showToast(`已一键入队：核心【${nm}】+ ${relQueued} 名相关人物（共 ${relQueued + 1} 张，顶部可查看队列进度）`);
    }
    return;
  }
  if (act === 'intel-gen-rel-img') {
    const owner = el.dataset.owner || '';
    const ridx = Number(el.dataset.ridx);
    const nm = el.dataset.name;
    const sd = readMvuVars().stat_data;
    const stI = loadPhoneState();
    const rel = sd.暗网情报库?.[owner]?.相关人员档案?.[ridx];
    const rArc = stI.characterArchive?.[nm];
    const rRaw = rArc?.userOverrides?.naiPrompt || (rel && rel.生图提示词) || rArc?.naiPrompt || '';
    const prompt = rRaw ? ensureCrossoverTagInPrompt(sanitizeNai45Tags(rRaw), nm || '') : '';
    queueImageTask({
      label: `${nm}·情报关联`,
      toastMsg: `【${nm}】立绘`,
      run: () => generateIntelPortrait(nm, prompt)
    });
    return;
  }
  if (act === 'intel-write-wb') {
    const nm = el.dataset.name;
    await runBusy(`正在将【${nm}】写入世界书...`, async () => {
      const logs = await writeIntelToWorldbook(nm);
      showToast(logs[0] || '已写入世界书');
    });
    return;
  }
  if (act === 'intel-toggle-scroll') {
    const nm = el.dataset.name || '';
    if (!ui.intelExpandedMap) ui.intelExpandedMap = {};
    ui.intelExpandedMap[nm] = !ui.intelExpandedMap[nm];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-toggle-edit') {
    const nm = el.dataset.name || '';
    if (!ui.intelEditMap) ui.intelEditMap = {};
    ui.intelEditMap[nm] = !ui.intelEditMap[nm];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-save-profile') {
    const nm = el.dataset.name || '';
    const idx = el.dataset.idx;
    const syncMvu = el.dataset.syncMvu === '1';
    if (!nm || idx == null) return;
    const gv = (id) => (document.getElementById(id)?.value || '').trim();
    await runBusy(`正在保存【${nm}】核心资料并双向同步至机密档案与人物档案馆...`, async () => {
      await saveCharacterManualEdits(nm, {
        age: gv(`dp-intel-ed-age-${idx}`),
        rank: gv(`dp-intel-ed-rank-${idx}`),
        role: gv(`dp-intel-ed-role-${idx}`),
        raceLabel: gv(`dp-intel-ed-race-${idx}`),
        will: gv(`dp-intel-ed-will-${idx}`),
        body: gv(`dp-intel-ed-body-${idx}`),
        faceHair: gv(`dp-intel-ed-face-${idx}`),
        personality: gv(`dp-intel-ed-pers-${idx}`),
        outfit: gv(`dp-intel-ed-outfit-${idx}`),
        meiki5d: gv(`dp-intel-ed-meiki-${idx}`),
        routine: gv(`dp-intel-ed-routine-${idx}`),
        weakness: gv(`dp-intel-ed-weak-${idx}`)
      }, { syncToMvu: syncMvu });
      if (!ui.intelEditMap) ui.intelEditMap = {};
      ui.intelEditMap[nm] = false;
      showToast(syncMvu ? `【${nm}】资料已双向同步至机密档案、人物档案馆与 MVU！` : `【${nm}】资料已双向同步至机密档案与人物档案馆！`);
    });
    return;
  }
  if (act === 'intel-expand-all' || act === 'intel-collapse-all') {
    const sd = readMvuVars().stat_data;
    const expand = act === 'intel-expand-all';
    if (!ui.intelExpandedMap) ui.intelExpandedMap = {};
    Object.keys(sd.暗网情报库 || {}).forEach(k => { ui.intelExpandedMap[k] = expand; });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-send-to-deduce') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    saveDeduceConfig({ mode: 'intel', intelTargetKey: nm });
    const camp = getIntelCampaignState(nm);
    if (camp?.phaseExpansions && camp.phaseExpansions[camp.activePhaseIdx ?? 0]) {
      try { loadIntelPhaseIntoExpanded(nm, camp.activePhaseIdx ?? 0); } catch {}
    }
    ui.app = 'deduce';
    await renderScreen({ force: true });
    showToast(`已将【${nm}】3人情报网送入「机密情报 · 长线多米诺战略推演」！`);
    return;
  }
  if (act === 'intel-claim-reward') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    await runBusy(`正在验收【${nm}】3人满堕落(≥50) 10倍暗网赏金...`, async () => {
      const res = await claimIntelTripleCorruptionReward(nm);
      showToast(`🏆 验收成功！入账 +${res.rewardPts} 暗网点、+${res.prestigeGain} 暗网声望，并发放 ${res.grantedItems.length} 种豪华奖励道具进背包！`);
    });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-supplement-rel') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    await runBusy(`正在通过 API 为【${nm}】补齐第 3 名关联人物关系网...`, async () => {
      const res = await apiSupplementIntelThirdMember(nm);
      showToast(`已成功补全关联人物【${res.added?.姓名 || ''}】，现已凑齐 3 人完整关系网！`);
    });
    await renderScreen({ force: true });
    return;
  }

  /* --- Market & Specialty Sell (Strict Inventory Verification) --- */
  if (act === 'market-tab') { ui.marketTab = el.dataset.val; await renderScreen(); return; }
  if (act === 'market-cat') { ui.marketCat = el.dataset.val; await renderScreen(); return; }
  if (act === 'market-buy') {
    try {
      const it = await buyMarketItem(el.dataset.id);
      showToast(`购买成功：【${it.name}】已入背包`);
    } catch (e) { showToast(e.message); }
    await renderScreen();
    return;
  }
  if (act === 'market-use-item') {
    try {
      const msg = await useMarketBagItem(el.dataset.name);
      showToast(`已使用【${el.dataset.name}】：${msg}`);
    } catch (e) { showToast(e.message); }
    await renderScreen();
    return;
  }
  if (act === 'market-sell') {
    try {
      const res = await sellSpecialtyItem(el.dataset.key, el.dataset.item || '');
      showToast(`寄售成功：已扣除【${res.itemName}】，入账 +${res.pts} 暗网点`);
    } catch (e) { showToast(e.message); }
    await renderScreen({ force: true });
    return;
  }
  if (act === 'market-sell-bag-item') {
    try {
      const res = await sellAnyBagItem(el.dataset.item || '');
      showToast(`黑市直售成功：已扣除【${res.itemName}】，入账 +${res.pts} 暗网点`);
    } catch (e) { showToast(e.message); }
    await renderScreen({ force: true });
    return;
  }
  if (act === 'market-quick-loot') {
    try {
      const r = await addManualLootToBag(el.dataset.name, 1, el.dataset.desc || '');
      showToast(`已补录【${r.name} ×${r.qty}】进 MVU 背包，现在可直接黑市变现！`);
      await renderScreen({ force: true });
    } catch (e) { showToast(e?.message || String(e)); }
    return;
  }
  if (act === 'market-add-manual-loot') {
    try {
      const nm = document.getElementById('dp-manual-loot-name')?.value || '';
      const qty = Number(document.getElementById('dp-manual-loot-qty')?.value || 1);
      const desc = document.getElementById('dp-manual-loot-desc')?.value || '';
      const r = await addManualLootToBag(nm, qty, desc);
      showToast(`已补录【${r.name} ×${r.qty}】进 MVU 背包！`);
      await renderScreen({ force: true });
    } catch (e) { showToast(e?.message || String(e)); }
    return;
  }
  if (act === 'market-ex-out') {
    const sd = readMvuVars(true).stat_data;
    const amt = Math.max(1, Number(el.dataset.amt) || 5);
    const rate = getRates(sd.主角.暗网声望).rateOut;
    if (sd.主角.暗网点数 < amt) { showToast(`暗网点不足 ${amt} 暗网点`); return; }
    await writeMvuVars((d) => { d.主角.暗网点数 -= amt; d.主角.魔导信用点 += rate * amt; });
    showToast(`兑换成功：-${amt} 暗网点 → +${rate * amt} 魔导信用点`);
    await renderScreen();
    return;
  }
  if (act === 'market-ex-in') {
    const sd = readMvuVars(true).stat_data;
    const amt = Math.max(1, Number(el.dataset.amt) || 5);
    const cost = getRates(sd.主角.暗网声望).rateIn * amt;
    if (sd.主角.魔导信用点 < cost) { showToast(`魔导信用点不足 ${cost}`); return; }
    await writeMvuVars((d) => { d.主角.魔导信用点 -= cost; d.主角.暗网点数 += amt; });
    showToast(`兑换成功：-${cost} 信用点 → +${amt} 暗网点`);
    await renderScreen();
    return;
  }
  if (act === 'market-custom-gen') {
    const txt = (document.getElementById('dp-custom-item-req')?.value || '').trim();
    if (!txt) { showToast('请先输入定制需求'); return; }
    await runBusy('黑市工坊定制中...', async () => {
      const it = await apiGenerateCustomItem(txt);
      showToast(`定制成功：【${it.名称}】(-${it.cost} 暗网点)`);
    });
    return;
  }

  /* --- Archive Actions --- */
  if (act === 'archive-filter') { ui.archiveFilter = el.dataset.val; ui.archiveLimit = 60; await renderScreen(); return; }
  if (act === 'archive-tri-filter') {
    const k = el.dataset.key;
    if (!k) return;
    ui.archiveTri = ui.archiveTri || {};
    const cur = ui.archiveTri[k] || 'off';
    ui.archiveTri[k] = cur === 'off' ? 'include' : (cur === 'include' ? 'exclude' : 'off');
    ui.archiveLimit = 60;
    await renderScreen();
    return;
  }
  if (act === 'archive-batch-fix-nai') {
    const cnt = batchRefreshCharacterNaiPrompts();
    showToast(`已刷新 ${cnt} 位角色的同人原著与 NAI4.5 权重词条！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-toggle-select') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    const set = new Set(Array.isArray(ui.archiveSelected) ? ui.archiveSelected : []);
    if (set.has(nm)) set.delete(nm);
    else set.add(nm);
    ui.archiveSelected = [...set];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-select-page' || act === 'archive-select-top10' || act === 'archive-select-n5done' || act === 'archive-select-missing' || act === 'archive-select-clear') {
    if (act === 'archive-select-clear') {
      ui.archiveSelected = [];
      showToast('已清空档案库勾选');
      await renderScreen({ force: true });
      return;
    }
    const list = collectUnifiedCharacters();
    const q = String(ui.archiveSearch || '').trim().toLowerCase();
    const filtered = filterCharactersByBucket(list, ui.archiveFilter || 'all', q).filter(ch => matchesArchiveTriState(ch, ui.archiveTri || {}));
    const limit = q ? filtered.length : (Number(ui.archiveLimit) || 60);
    const shown = filtered.slice(0, limit);
    let picked = [];
    if (act === 'archive-select-page') picked = shown;
    else if (act === 'archive-select-top10') picked = filtered.slice(0, 10);
    else if (act === 'archive-select-n5done') picked = filtered.filter(ch => !!ch.nai5ApiAt);
    else if (act === 'archive-select-missing') picked = filtered.filter(ch => !ch.avatarId && !(ch.photoIds && ch.photoIds.length)).slice(0, 8);
    ui.archiveSelected = picked.map(c => c.name);
    showToast(picked.length ? `已勾选 ${picked.length} 位角色` : '当前筛选范围内没有符合条件的角色');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-api-nai5-one') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    const note = (document.getElementById('dp-char-nai-note')?.value || ui.charNaiNote || '').trim();
    ui.charNaiNote = note;
    await runBusy(`正在让 AI 通读【${nm}】完整人设重新编写 N5 生图词...`, async () => {
      const res = await apiRegenerateSingleCharNai5(nm, note);
      const sd = readMvuVars(true).stat_data;
      if (sd.暗网情报库 && sd.暗网情报库[nm] && res.prompt) {
        await writeMvuVars((d) => { if (d.暗网情报库 && d.暗网情报库[nm]) d.暗网情报库[nm].生图英文提示词 = res.prompt; });
      }
      showToast(`已根据【${nm}】完整设定重写 N5 提示词！`);
    });
    return;
  }
  if (act === 'archive-batch-nai5-10') {
    const list = collectUnifiedCharacters();
    const selNames = Array.isArray(ui.archiveSelected) ? ui.archiveSelected : [];
    const customNote = (document.getElementById('dp-archive-nai5-note')?.value || ui.archiveNai5Note || '').trim();
    ui.archiveNai5Note = customNote;
    let targets = [];
    let forceRegen = false;
    if (selNames.length > 0) {
      const byName = new Map(list.map(c => [c.name, c]));
      targets = selNames.map(n => byName.get(n)).filter(Boolean);
      forceRegen = true;
    } else {
      const q = String(ui.archiveSearch || '').trim().toLowerCase();
      targets = filterCharactersByBucket(list, ui.archiveFilter || 'all', q).filter(ch => matchesArchiveTriState(ch, ui.archiveTri || {}));
    }
    if (!targets.length) { showToast('当前筛选或勾选范围内没有角色'); return; }
    const countLabel = forceRegen ? `已选 ${targets.length} 位角色（覆盖重刷）` : '待生成前 10 位角色';
    await runBusy(`正在让 AI 通读资料为 ${countLabel} 从零编写原创 N5 生图词...`, async () => {
      const res = await apiBatchGenerateNai5Tags(targets, { maxCount: 10, forceRegen, customNote });
      showToast(`已为 ${res.updated}/${res.total} 位角色重写专属 N5 提示词：${res.names.slice(0, 4).join('、')}${res.names.length > 4 ? ' 等' : ''}！`, 5200);
    });
    return;
  }
  if (act === 'archive-batch-gen-missing') {
    const list = collectUnifiedCharacters();
    const selNames = Array.isArray(ui.archiveSelected) ? ui.archiveSelected : [];
    let targets = [];
    if (selNames.length > 0) {
      const byName = new Map(list.map(c => [c.name, c]));
      targets = selNames.map(n => byName.get(n)).filter(Boolean).slice(0, 10);
    } else {
      const q = String(ui.archiveSearch || '').trim().toLowerCase();
      const filtered = filterCharactersByBucket(list, ui.archiveFilter || 'all', q).filter(ch => matchesArchiveTriState(ch, ui.archiveTri || {}));
      targets = filtered.filter(ch => !ch.avatarId && !(ch.photoIds && ch.photoIds.length)).slice(0, 8);
    }
    if (!targets.length) { showToast(selNames.length ? '未找到已勾选角色' : '当前筛选范围内没有缺图角色'); return; }
    for (const ch of targets) {
      const prompt = ensureCrossoverTagInPrompt(ch.naiPrompt || '', ch.name);
      queueImageTask({
        label: `${ch.name}·${selNames.length ? '重绘' : '补图'}`,
        toastMsg: `【${ch.name}】立绘`,
        silentToast: true,
        run: () => generateIntelPortrait(ch.name, prompt)
      });
    }
    showToast(`已批量入队 ${targets.length} 位${selNames.length ? '已勾选' : '缺图'}角色生图（顶部可随时清队列）`);
    return;
  }
  if (act === 'archive-turnaround') {
    const nm = el.dataset.name || '';
    queueImageTask({
      label: `${nm}·三视图设定卡`,
      toastMsg: `【${nm}】三视图设定卡`,
      run: () => generateMultiViewImages(nm, '', 'turnaround', false)
    });
    return;
  }
  if (act === 'archive-sync-to-st') {
    const nm = el.dataset.name || '';
    const ch = collectUnifiedCharacters().find(x => x.name === nm);
    if (!ch) return;
    const cue = `[人物档案同步·${ch.name}] 身份：${ch.role || ''}｜外貌身材：${ch.body || ''} ${ch.faceHair || ''}｜穿搭：${ch.outfit || ''}｜隐秘弱点：${ch.weakness || ''}`;
    if (pushCueToTavernInput(cue)) showToast(`已将【${nm}】档案同步至酒馆输入框！`);
    else showToast('未找到酒馆主输入框');
    return;
  }
  if (act === 'archive-show-more') { ui.archiveLimit = (Number(ui.archiveLimit) || 60) + 60; await renderScreen(); return; }
  if (act === 'archive-open-char') {
    ui.archiveReturnApp = el.dataset.from || (ui.app !== 'archive' ? ui.app : '');
    ui.app = 'archive';
    ui.archiveChar = el.dataset.name || '';
    ui.archiveEditProfile = false;
    ui.archiveEditYaml = false;
    ui.charYamlNote = '';
    await renderScreen();
    return;
  }
  if (act === 'archive-back') {
    ui.archiveChar = '';
    if (ui.archiveReturnApp) {
      ui.app = ui.archiveReturnApp;
      ui.archiveReturnApp = '';
    }
    await renderScreen();
    return;
  }
  if (act === 'archive-recalc-nai') {
    const nm = el.dataset.name;
    const ch = collectUnifiedCharacters().find(x => x.name === nm);
    const ta = document.getElementById('dp-char-nai-prompt');
    if (!nm || !ch || !ta) return;
    const fresh = buildCharacterNaiFromWorldbook(ch);
    const synced = await syncCharacterNaiEverywhere(nm, fresh, { asOverride: true });
    ta.value = synced || fresh;
    showToast(`已按【${nm}】真实发色/挑染/瞳色/年龄/身材/记忆点重算精确生图词并全局锁定！`);
    return;
  }
  if (act === 'archive-save-nai' || act === 'archive-weight-nai') {
    const nm = el.dataset.name;
    const ta = document.getElementById('dp-char-nai-prompt');
    if (!nm || !ta) return;
    const nextRaw = act === 'archive-weight-nai'
      ? applyRaceWeightsToPrompt(ta.value, el.dataset.race || '')
      : sanitizeNai45Tags(ta.value);
    const synced = await syncCharacterNaiEverywhere(nm, nextRaw, { asOverride: true });
    ta.value = synced || nextRaw;
    showToast(act === 'archive-weight-nai' ? `已为【${nm}】注入 NAI4.5 人种权重并保存锁定` : `已保存并全局锁定【${nm}】的 NovelAI 提示词`);
    return;
  }
  if (act === 'archive-rescan-wb') {
    await refreshParsedWorldbook(true);
    const list = await preloadWorldbookCharacters(true);
    showToast(`已从世界书抓取 ${list.length} 个角色条目/名录！`);
    await renderScreen();
    return;
  }
  if (act === 'archive-toggle-edit-profile') {
    ui.archiveEditProfile = !ui.archiveEditProfile;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-save-profile' || act === 'archive-save-profile-mvu') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    const syncMvu = act === 'archive-save-profile-mvu';
    const patch = {
      age: document.getElementById('dp-arc-ed-age')?.value ?? undefined,
      rank: document.getElementById('dp-arc-ed-rank')?.value ?? undefined,
      role: document.getElementById('dp-arc-ed-role')?.value ?? undefined,
      raceLabel: document.getElementById('dp-arc-ed-race')?.value ?? undefined,
      will: document.getElementById('dp-arc-ed-will')?.value ?? undefined,
      relation: document.getElementById('dp-arc-ed-relation')?.value ?? undefined,
      body: document.getElementById('dp-arc-ed-body')?.value ?? undefined,
      faceHair: document.getElementById('dp-arc-ed-face')?.value ?? undefined,
      personality: document.getElementById('dp-arc-ed-pers')?.value ?? undefined,
      outfit: document.getElementById('dp-arc-ed-outfit')?.value ?? undefined,
      meiki5d: document.getElementById('dp-arc-ed-meiki')?.value ?? undefined,
      routine: document.getElementById('dp-arc-ed-routine')?.value ?? undefined,
      weakness: document.getElementById('dp-arc-ed-weak')?.value ?? undefined
    };
    const res = await saveCharacterManualEdits(nm, patch, syncMvu);
    ui.archiveEditProfile = false;
    showToast(res.syncedMvu
      ? `已保存【${nm}】角色介绍修改并同步覆写 MVU 状态栏（手动覆盖最高优先级）！`
      : `已保存【${nm}】角色介绍修改（手动覆盖已置为最高显示优先级）！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-reset-overrides') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    resetCharacterManualOverrides(nm);
    ui.archiveEditProfile = false;
    showToast(`已清除【${nm}】的手动覆盖字段，恢复默认 MVU/世界书读取`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-toggle-yaml-edit') {
    ui.archiveEditYaml = !ui.archiveEditYaml;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-rewrite-yaml') {
    const nm = el.dataset.name;
    const extraNote = (document.getElementById('dp-char-yaml-note')?.value ?? ui.charYamlNote ?? '').trim();
    ui.charYamlNote = extraNote;
    await runBusy(`正在按母猪化立体 YAML 扩写【${nm}】并写入世界书...`, async () => {
      const res = await rewriteCharacterYamlAndSave(nm, extraNote);
      ui.archiveEditYaml = true;
      if (res.wroteBook) {
        showToast(`【${nm}】母猪化 YAML 已${res.writeMode === 'updated' ? '覆盖更新' : '新建写入'}世界书《${res.wroteBook}》！`);
      } else {
        showToast(`【${nm}】YAML 已存入手机档案库，但写入世界书失败：${res.writeError || '未知原因'}`);
      }
    });
    return;
  }
  if (act === 'archive-save-yaml') {
    const nm = el.dataset.name;
    const ta = document.getElementById('dp-char-yaml-editor');
    if (!nm || !ta) return;
    const txt = (ta.value || '').trim();
    if (!txt) { showToast('YAML 内容不能为空'); return; }
    await saveCharacterManualEdits(nm, { rawYaml: txt }, false);
    showToast(`已保存【${nm}】编辑后的 YAML 文本！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-push-yaml-wb') {
    const nm = el.dataset.name;
    const editedYaml = document.getElementById('dp-char-yaml-editor')?.value ?? null;
    await runBusy(`正在把【${nm}】YAML 写入/同步到世界书...`, async () => {
      const res = await pushExistingYamlToWorldbook(nm, editedYaml);
      showToast(`【${nm}】YAML 已${res.mode === 'updated' ? '覆盖更新' : '新建写入'}世界书《${res.bookName}》！`);
    });
    return;
  }
  if (act === 'archive-push-mvu') {
    const nm = el.dataset.name;
    await pushArchiveCharToMvu(nm);
    showToast(`【${nm}】已按标准 MVU Schema 建档/同步覆写至状态栏！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-remove-mvu') {
    const nm = el.dataset.name;
    if (!nm) return;
    if (!window.confirm(`确定要从 MVU 目标档案（状态栏）中彻底删除【${nm}】吗？\n（仅移除 MVU 状态栏记录，暗网手机本地档案库仍会保留备份）`)) return;
    const removed = await removeArchiveCharFromMvu(nm);
    if (removed) showToast(`已从 MVU 目标档案中删除【${nm}】并通知状态栏刷新`);
    else showToast(`MVU 目标档案中未找到【${nm}】`);
    await renderScreen({ force: true });
    return;
  }

  /* --- Auction Actions --- */
  if (act === 'auction-refresh') {
    await runBusy('正在拉取深夜拍品目录...', async () => { await apiRefreshAuction(); showToast('拍品目录已刷新'); });
    return;
  }
  if (act === 'auction-bid' || act === 'auction-buyout') {
    const st = loadPhoneState();
    const it = (st.auctionItems || []).find(x => x.id === el.dataset.id);
    if (!it || it.sold) return;
    const price = act === 'auction-buyout' ? it.price + 6 : it.price + Number(el.dataset.inc || 3);
    const sd = readMvuVars(true).stat_data;
    if (sd.主角.暗网点数 < price) { showToast(`暗网点不足（需 ${price} 暗网点）`); return; }
    if (act === 'auction-buyout') {
      await writeMvuVars((d) => {
        d.主角.暗网点数 -= price;
        addBagItem(d.主角.物品栏, it.name, 1, it.desc || '暗网秘密拍卖会孤品');
      });
      it.price = price; it.bidder = '我（一口价）'; it.sold = true;
      savePhoneState(st);
      showToast(`成交！已支付 ${price} 暗网点拿下【${it.name}】`);
    } else {
      it.price = price; it.bidder = '我（领先中）';
      savePhoneState(st);
      showToast(`叫价已提升至 ${price} 暗网点`);
    }
    await renderScreen();
    return;
  }

  /* --- Live Broadcast (Append EJS / API Streamers + Direct Date Rewards + NAI v4.5) --- */
  if (act === 'live-refresh-6' || act === 'live-append-ejs') {
    await runBusy('正在通过 EJS 追加 6 位夜场主播及 NAI v4.5 提示词...', async () => {
      const added = await refreshLiveRooms(true);
      showToast(`已追加 ${added.length} 位完整 EJS 夜场主播并同步至档案库！`);
    });
    return;
  }
  if (act === 'live-append-api') {
    const pref = (document.getElementById('dp-live-gen-pref')?.value || '').trim();
    await runBusy('正在通过 API 原创生成 6 位夜场主播...', async () => {
      const added = await appendApiLiveRooms(pref);
      showToast(`API 已新增 ${added.length} 位原创夜场主播并同步至档案库！`);
    });
    return;
  }
  if (act === 'live-clear') {
    const st = loadPhoneState(); st.liveRooms = []; st.activeRoomId = ''; savePhoneState(st);
    showToast('已清空夜场直播大厅');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'live-del-room') {
    const rid = el.dataset.id;
    const st = loadPhoneState();
    const target = (st.liveRooms || []).find(r => r.id === rid);
    st.liveRooms = (st.liveRooms || []).filter(r => r.id !== rid);
    if (st.activeRoomId === rid) st.activeRoomId = '';
    savePhoneState(st);
    showToast(target ? `已删除【${target.streamer}】的直播间` : '已删除直播间');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'live-shuffle-danmaku') {
    const st = loadPhoneState();
    const room = (st.liveRooms || []).find(r => r.id === el.dataset.id);
    if (room) {
      room.danmaku = shuffleRoomDanmaku(room);
      savePhoneState(st);
      showToast('已随机抽取一批新暗网弹幕');
      await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'live-book-date' || act === 'live-book-overnight') {
    const mode = act === 'live-book-overnight' ? 'overnight' : 'date';
    await runBusy(mode === 'overnight' ? '正在拍下皇冠包夜调教约会...' : '正在锁定私约线下密会...', async () => {
      const res = await bookLiveDate(el.dataset.id, mode);
      showToast(`已支付 ${res.cost} 暗网点锁定【${res.room.streamer}】${res.label}（已加微信并写入正文同步队列）！`);
    });
    return;
  }
  if (act === 'live-enter') {
    const st = loadPhoneState(); st.activeRoomId = el.dataset.id; savePhoneState(st);
    await renderScreen();
    return;
  }
  if (act === 'live-exit') {
    const st = loadPhoneState(); st.activeRoomId = ''; savePhoneState(st);
    await renderScreen();
    return;
  }
  if (act === 'live-gift') {
    const cost = Number(el.dataset.cost) || 2;
    const gift = el.dataset.gift || '礼物';
    await runBusy(`正在打赏【${gift}】(-${cost} 暗网点)...`, async () => {
      await apiLiveAction(el.dataset.id, cost, `打赏礼物【${gift}】`);
      showToast(`打赏成功，直播画面已刷新`);
    });
    return;
  }
  if (act === 'live-cmd') {
    const cmd = (document.getElementById('dp-live-custom-cmd')?.value || '').trim();
    if (!cmd) { showToast('请输入点播指令'); return; }
    await runBusy('正在发送点播指令...', async () => {
      await apiLiveAction(el.dataset.id, 3, `点播要求：${cmd}`);
      showToast('主播已回应你的点播（-3 暗网点）');
    });
    return;
  }
  if (act === 'live-api-nai5') {
    const roomId = el.dataset.id;
    await runBusy('正在让 AI 通读主播完整资料重写 N5 实时画面提示词...', async () => {
      await apiRegenerateLiveRoomNai5(roomId);
      showToast('已按主播人设与直播画面全新重写 N5 提示词！');
    });
    return;
  }
  if (act === 'live-recalc-nai') {
    const roomId = el.dataset.id;
    const ta = document.getElementById('dp-live-nai-prompt');
    const fresh = await recalcLiveRoomNaiPrompt(roomId);
    if (ta) ta.value = fresh;
    showToast('已按主播人设与直播主题本地重算生图提示词并同步锁定！');
    return;
  }
  if (act === 'live-save-nai' || act === 'live-weight-nai') {
    const st = loadPhoneState();
    const room = (st.liveRooms || []).find(r => r.id === el.dataset.id);
    const ta = document.getElementById('dp-live-nai-prompt');
    if (!room || !ta) return;
    const nextRaw = act === 'live-weight-nai'
      ? applyRaceWeightsToPrompt(ta.value, el.dataset.race || `${room.raceLabel || ''} ${room.faceHair || ''}`)
      : sanitizeNai45Tags(ta.value);
    room.naiPrompt = nextRaw;
    savePhoneState(st);
    const synced = await syncCharacterNaiEverywhere(room.streamer, nextRaw, { asOverride: true, skipLiveRooms: true });
    ta.value = synced || nextRaw;
    showToast(act === 'live-weight-nai' ? '已注入 NAI4.5 人种权重并保存锁定直播词条' : '已保存并锁定本场直播 NAI4.5 提示词');
    return;
  }
  if (act === 'live-gen-img') {
    const roomId = el.dataset.id;
    const edited = (document.getElementById('dp-live-nai-prompt')?.value || '').trim();
    const roomObj = (loadPhoneState().liveRooms || []).find(r => r.id === roomId);
    queueImageTask({
      label: `${roomObj?.streamer || '直播'}·画面`,
      toastMsg: `直播画面`,
      run: () => generateLiveRoomImage(roomId, edited)
    });
    return;
  }

  /* --- WeChat 1.3 Chat & Selective Add Friend --- */
  if (act === 'chat-tab') { ui.chatTab = el.dataset.val; ui.activeChatTarget = ''; ui.activeChatGroupId = ''; await renderScreen(); return; }
  if (act === 'chat-add-filter') { ui.addFriendSource = el.dataset.val; ui.addFriendLimit = 60; await renderScreen(); return; }
  if (act === 'chat-add-more') { ui.addFriendLimit = (Number(ui.addFriendLimit) || 60) + 60; await renderScreen(); return; }
  if (act === 'chat-quick-add') {
    const nm = el.dataset.name;
    if (!nm) return;
    addWeChatFriend(nm);
    showToast(`已添加【${nm}】为加密微信好友！`);
    await renderScreen();
    return;
  }
  if (act === 'chat-manual-add') {
    const nm = (document.getElementById('dp-manual-friend-name')?.value || '').trim();
    if (!nm) { showToast('请输入好友姓名'); return; }
    addWeChatFriend(nm, { source: '手动添加' });
    showToast(`已添加【${nm}】为好友`);
    ui.chatTab = 'chats';
    await renderScreen();
    return;
  }
  if (act === 'chat-remove-friend') {
    removeWeChatFriend(el.dataset.name);
    showToast(`已从通讯录移除【${el.dataset.name}】`);
    await renderScreen();
    return;
  }
  if (act === 'chat-open-dm') {
    const nm = el.dataset.name;
    if (!nm) return;
    addWeChatFriend(nm);
    ui.app = 'chat';
    ui.activeChatGroupId = '';
    ui.activeChatTarget = nm;
    await renderScreen();
    return;
  }
  if (act === 'chat-close-dm') { ui.activeChatTarget = ''; await renderScreen(); return; }
  if (act === 'chat-open-group') {
    ui.app = 'chat';
    ui.activeChatTarget = '';
    ui.activeChatGroupId = el.dataset.id || '';
    await renderScreen();
    return;
  }
  if (act === 'chat-close-group') { ui.activeChatGroupId = ''; await renderScreen(); return; }
  if (act === 'chat-harvest-main') {
    const added = harvestDarkmsgsFromChat(true);
    showToast(added > 0 ? `已从正文收取 ${added} 条微信消息！` : '暂未在最近正文中发现新的微信消息');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'chat-send-dm' || act === 'chat-send-voice') {
    const target = el.dataset.target;
    const asVoice = act === 'chat-send-voice';
    const inp = document.getElementById('dp-chat-input');
    const txt = (inp?.value || '').trim();
    if (!txt) { showToast(asVoice ? '请先在输入框输入语音内容' : '请输入聊天内容'); return; }
    if (inp) inp.value = '';
    await runBusy(asVoice ? `发送语音给 ${target}，对方正在收听...` : `${target} 正在输入...`, async () => {
      await apiSendChatMessage(target, txt, { asVoice });
    });
    return;
  }
  if (act === 'chat-gen-msg-img') {
    const target = el.dataset.target || '';
    const mIdx = Number(el.dataset.midx);
    if (!target || !Number.isInteger(mIdx) || mIdx < 0) return;
    queueImageTask({
      label: `微信照片·${target}`,
      toastMsg: `【${target}】微信照片已生成并绑定档案`,
      run: () => generateWeChatMessageImage(target, mIdx)
    });
    return;
  }
  if (act === 'chat-cad') {
    const target = el.dataset.target;
    const lvl = el.dataset.lvl || '中档强震';
    await runBusy(`向 ${target} 发射暗频【${lvl}】...`, async () => {
      await apiSendChatMessage(target, `（远程启动你体内的 CAD 暗频玩具：${lvl}）`);
    });
    return;
  }
  if (act === 'chat-cmd-selfie') {
    const target = el.dataset.target;
    await runBusy(`向 ${target} 发起查岗命令并索要实时自拍...`, async () => {
      await apiSendChatMessage(target, '【加密查岗命令】立刻找个角落掀起裙摆/展示当前丝袜与私密状态拍一张私密自拍发过来，附带英文发图提示词！');
      showToast(`${target} 已回应查岗！`);
    });
    return;
  }
  if (act === 'moments-refresh') {
    await runBusy('正在拉取加密朋友圈最新动态...', async () => {
      const list = await apiRefreshMoments();
      showToast(`已刷新 ${list.length} 条私密朋友圈动态！`);
    });
    return;
  }
  if (act === 'moments-like') {
    toggleMomentLike(el.dataset.id);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'moments-comment') {
    const id = el.dataset.id;
    const inp = document.querySelector(`.dp-moment-cm-inp[data-id="${id}"]`);
    const txt = (inp?.value || '').trim();
    if (!txt) { showToast('请输入评论内容'); return; }
    addMomentComment(id, txt);
    showToast('已发表朋友圈评论并写入正文联动队列');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'moments-del') {
    deleteMoment(el.dataset.id);
    showToast('已删除该条动态');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'moments-gen-img') {
    const id = el.dataset.id;
    const st = loadPhoneState();
    const mo = (st.moments || []).find(x => x && x.id === id);
    if (!mo || !mo.imgPrompt) { showToast('该动态暂无可用自拍提示词'); return; }
    queueImageTask({
      label: `朋友圈·${mo.author}`,
      toastMsg: `${mo.author}朋友圈自拍`,
      run: () => generateViaChatu8(mo.imgPrompt, { target: mo.author, tag: '加密朋友圈自拍' }),
      onDone: (rec) => {
        const st2 = loadPhoneState();
        const mo2 = (st2.moments || []).find(x => x && x.id === id);
        if (mo2 && rec?.id) { mo2.imgId = rec.id; savePhoneState(st2); }
      }
    });
    return;
  }
  if (act === 'chat-sync-main') {
    const st = loadPhoneState();
    const note = st.lastChatSyncNote || `[加密微信·${el.dataset.target}] 玩家通过暗网手机进行了私密通信。`;
    await writeMvuVars((d) => {
      if (!Array.isArray(d.暗网终端同步.密聊摘要)) d.暗网终端同步.密聊摘要 = [];
      d.暗网终端同步.密聊摘要.push(note);
      d.暗网终端同步.密聊摘要 = d.暗网终端同步.密聊摘要.slice(-8);
    });
    showToast('已同步聊天摘要至 MVU 正文变量！');
    return;
  }

  /* --- Forum & Vault --- */
  if (act === 'forum-refresh') {
    ui.activeForumPostId = '';
    await runBusy('刷新暗网匿名热帖...', async () => { await apiRefreshForum(); showToast('热帖已更新（支持点击进楼互动）'); });
    return;
  }
  if (act === 'forum-board') { ui.forumBoard = el.dataset.val || '全部'; await renderScreen({ force: true }); return; }
  if (act === 'forum-toggle-compose') { ui.forumComposeOpen = !ui.forumComposeOpen; await renderScreen({ force: true }); return; }
  if (act === 'forum-open-post') { ui.activeForumPostId = el.dataset.id || ''; await renderScreen({ force: true }); return; }
  if (act === 'forum-back') { ui.activeForumPostId = ''; await renderScreen({ force: true }); return; }
  if (act === 'forum-create-post') {
    const title = document.getElementById('dp-forum-new-title')?.value || '';
    const board = document.getElementById('dp-forum-new-board')?.value || '玩家发帖';
    const charName = document.getElementById('dp-forum-new-char')?.value || '';
    const body = document.getElementById('dp-forum-new-body')?.value || '';
    const post = addForumPost({ title, board, charName, body });
    ui.forumComposeOpen = false;
    ui.activeForumPostId = post.id;
    showToast('匿名新帖已发布到樱华里板！可召唤 AI 网友来盖楼');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'forum-like-post') {
    const st = loadPhoneState();
    const { list } = normalizeForumPosts(st.forumPosts || []);
    const post = list.find(p => p.id === el.dataset.id);
    if (post) {
      post._liked = !post._liked;
      post.点赞数 = Math.max(0, (Number(post.点赞数) || 0) + (post._liked ? 1 : -1));
      st.forumPosts = list;
      savePhoneState(st);
      await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'forum-like-floor') {
    const st = loadPhoneState();
    const { list } = normalizeForumPosts(st.forumPosts || []);
    const post = list.find(p => p.id === el.dataset.id);
    const fl = post?.楼层?.[Number(el.dataset.fidx)];
    if (fl) {
      fl.赞 = (Number(fl.赞) || 0) + 1;
      st.forumPosts = list;
      savePhoneState(st);
      await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'forum-quote-floor') {
    const rInp = document.getElementById('dp-forum-reply-to');
    const txtInp = document.getElementById('dp-forum-reply-input');
    if (rInp) rInp.value = String(el.dataset.floor || 1);
    if (txtInp) txtInp.focus();
    showToast(`已引用 #${el.dataset.floor || 1}L`);
    return;
  }
  if (act === 'forum-reply-send') {
    const postId = el.dataset.id;
    const text = document.getElementById('dp-forum-reply-input')?.value || '';
    const replyTo = Number(document.getElementById('dp-forum-reply-to')?.value) || 1;
    const nick = document.getElementById('dp-forum-reply-nick')?.value || '';
    addForumReply(postId, text, replyTo, nick);
    showToast('评论已盖楼发布！');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'forum-ai-bump') {
    const postId = el.dataset.id;
    const pendingText = (document.getElementById('dp-forum-reply-input')?.value || '').trim();
    if (pendingText) {
      const replyTo = Number(document.getElementById('dp-forum-reply-to')?.value) || 1;
      const nick = document.getElementById('dp-forum-reply-nick')?.value || '';
      addForumReply(postId, pendingText, replyTo, nick);
    }
    await runBusy('正在召唤匿名水友与当事人马甲赶来跟帖...', async () => {
      const cnt = await apiBumpForumPost(postId);
      showToast(`已新增 ${cnt} 条真实跟帖楼层！`);
    });
    return;
  }
  if (act === 'forum-to-bounty') {
    const st = loadPhoneState();
    const p = st.forumPosts[Number(el.dataset.idx)];
    if (!p || !p.可转悬赏) return;
    const t = p.可转悬赏;
    const title = `论坛悬赏·${p.标题.slice(0, 14)}`;
    await writeMvuVars((d) => {
      d.暗网委托[title] = {
        等级: t.等级 || 'B', 魔导阶级: t.魔导阶级 || '二阶魔导士', 完成难度: t.完成难度 || '★★★',
        来源: '暗网论坛', 目标: p.关联人物 || '匿名目标', 委托人: p.发帖人 || '暗网发帖人',
        类型: p.板块 || '悬赏竞标', 要求: t.要求 || p.正文, 报酬: t.报酬 || '24暗网点 + 8声望',
        期限: '7天', 风险: '中', 状态: '可接取'
      };
    });
    showToast(`已将帖子转为悬赏《${title}》！`);
    return;
  }
  if (act === 'vault-tab') {
    ui.vaultTab = el.dataset.tab === 'chatu8' ? 'chatu8' : 'local';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-toggle-mode') {
    const cfg = loadConfig();
    cfg.vaultStorageMode = cfg.vaultStorageMode === 'local' ? 'server' : 'local';
    saveConfig(cfg);
    showToast(cfg.vaultStorageMode === 'server' ? '已切换：优先存酒馆服务器（省浏览器空间）' : '已切换：仅存浏览器本地 IndexedDB');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-migrate-server') {
    await runBusy('正在把本地图片上传转存至酒馆服务器以释放浏览器空间...', async () => {
      const res = await migrateVaultToServer();
      if (res.totalLocal === 0) showToast('当前没有需要转存的本地图片');
      else if (res.migrated > 0) showToast(`已成功转存 ${res.migrated}/${res.totalLocal} 张图片至酒馆服务器${res.failed ? `（${res.failed}张失败保留本地）` : ''}！`);
      else showToast('转存酒馆服务器失败（请确认处于正常酒馆连接状态）', true);
    });
    return;
  }
  if (act === 'vault-ext-refresh') {
    clearExternalChatu8Cache();
    showToast('正在重新扫描智绘姬图库...');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-ext-more') {
    ui.vaultExtLimit = (Number(ui.vaultExtLimit) || 24) + 24;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-import-ext') {
    const list = await listExternalChatu8Images(Number(ui.vaultExtLimit) || 24);
    const item = list[Number(el.dataset.idx)];
    if (!item || !item.url) { showToast('未找到该智绘姬图片'); return; }
    let dataUrl = item.url;
    if (dataUrl.startsWith('blob:')) {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        dataUrl = await new Promise((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result || ''));
          fr.onerror = () => resolve('');
          fr.readAsDataURL(blob);
        });
      } catch {}
    }
    if (!dataUrl) { showToast('无法读取该图片数据'); return; }
    await saveGalleryImage({ target: item.target || '智绘姬图库', tag: item.tag || '智绘姬导入', prompt: item.prompt || '', dataUrl });
    showToast('已收入本相册（已优先转存酒馆服务器）！');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-show-more') {
    ui.vaultLimit = (Number(ui.vaultLimit) || 24) + 24;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-del') {
    await deleteVaultImage(el.dataset.id);
    showToast('已从私密相册删除');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-prune') {
    const res = await pruneOrphanGalleryImages();
    showToast(`清理完成：移除 ${res.removed} 张无引用废图，保留 ${res.kept} 张`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-clear') {
    if (!window.confirm('确认清空全部私密相册图片？（不可恢复）')) return;
    await clearAllGalleryImages();
    showToast('已清空私密相册');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'vault-pick') {
    await openVaultPickerModal({
      mode: el.dataset.pickMode || 'char-avatar',
      name: el.dataset.name || '',
      id: el.dataset.id || '',
      charName: el.dataset.char || ''
    });
    return;
  }
  if (act === 'vault-pick-close') {
    closeVaultPickerModal();
    return;
  }
  if (act === 'vault-pick-select') {
    const imgId = el.dataset.imgId;
    const ctxPick = ui.vaultPickCtx;
    closeVaultPickerModal();
    if (!imgId || !ctxPick) return;
    if (ctxPick.mode === 'char-avatar' && ctxPick.name) {
      saveCharacterMedia(ctxPick.name, imgId, true);
      addWeChatFriend(ctxPick.name, { avatarId: imgId });
      showToast(`已从相册为【${ctxPick.name}】更换头像！`);
      await renderScreen({ force: true });
    } else if (ctxPick.mode === 'char-photo' && ctxPick.name) {
      saveCharacterMedia(ctxPick.name, imgId, false);
      showToast(`已从相册导入照片到【${ctxPick.name}】档案！`);
      await renderScreen({ force: true });
    } else if (ctxPick.mode === 'my-avatar') {
      const c = loadConfig(); c.userAvatarId = imgId; saveConfig(c);
      showToast('已从相册更换我的微信头像！');
      await renderScreen({ force: true });
    } else if (ctxPick.mode === 'wardrobe-item' && ctxPick.id) {
      attachImageToOutfit(ctxPick.id, imgId, true, ctxPick.charName || '');
      showToast(ctxPick.charName ? `已从相册为【${ctxPick.charName}】绑定该服装专属图！` : '已从相册绑定该服装的预览图！');
      await renderScreen({ force: true });
    } else if (ctxPick.mode === 'chat-photo' && ctxPick.name) {
      await runBusy(`发送相册照片给 ${ctxPick.name} 并等待回复...`, async () => {
        await apiSendChatMessage(ctxPick.name, '[发送了一张私密相册照片]', { imgId });
      });
    }
    return;
  }

  /* --- Rankings & Underground Betting --- */
  if (act === 'rank-tab') { ui.rankTab = el.dataset.tab; await renderScreen({ force: true }); return; }
  if (act === 'rank-dispatch') {
    await runBusy(`正在派遣【${el.dataset.name}】前往暗网创收...`, async () => {
      const res = await dispatchFallenWork(el.dataset.name, el.dataset.mode);
      showToast(`【${res.name}】${res.label}完成，赚取 +${res.earned} 暗网点（微信已收到撒娇汇报）！`);
    });
    return;
  }
  if (act === 'bet-roll-local') {
    rollBuiltinBets(true);
    showToast('已免费随机换出 3 场暗盘赌局');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'bet-refresh') {
    await runBusy('庄家正在开出 3 场地下暗盘...', async () => {
      await apiRefreshBets();
      showToast('已刷出 3 场地下暗盘赌局！');
    });
    return;
  }
  if (act === 'bet-place') {
    await placeBet(el.dataset.id, el.dataset.side, Number(el.dataset.stake) || 5);
    showToast('下注成功！可随时揭晓开奖结算');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'bet-settle') {
    const b = await settleBet(el.dataset.id);
    showToast(b.resultMsg);
    await renderScreen({ force: true });
    return;
  }

  /* --- CAD Remote Shock Terminal --- */
  if (act === 'cad-char-bucket') { ui.cadCharBucket = el.dataset.val || 'all'; await renderScreen({ force: true }); return; }
  if (act === 'cad-jump') {
    ui.app = 'cad';
    ui.cadTarget = el.dataset.name || '';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'cad-rig-toggle-active') {
    const nm = el.dataset.name;
    const rig = updateCharacterToyRig(nm, (r) => {
      r.active = !r.active;
      if (r.active && !r.slots.some(s => s.on && s.level > 0)) {
        r.slots[0].on = true; r.slots[0].level = 3;
      }
    });
    showToast(rig?.active ? `已开启【${nm}】多部位情趣玩具正文持续注入！` : `已暂停【${nm}】玩具持续注入`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'cad-rig-cycle-wave') {
    const nm = el.dataset.name;
    const sid = el.dataset.slot;
    const waves = ['持续', '脉冲', '潮汐', '随机', '爆震'];
    updateCharacterToyRig(nm, (r) => {
      const sl = r.slots.find(s => s.id === sid);
      if (sl) sl.wave = waves[(waves.indexOf(sl.wave) + 1) % waves.length];
    });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'cad-rig-all-off') {
    const nm = el.dataset.name;
    updateCharacterToyRig(nm, (r) => { r.active = false; r.slots.forEach(s => { s.on = false; s.level = 0; }); });
    showToast(`已暂停【${nm}】全部情趣玩具`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'cad-rig-sync-trigger') {
    const nm = el.dataset.name;
    const rig = getCharacterToyRig(nm);
    const actSlots = rig.slots.filter(s => s.on && s.level > 0);
    if (!actSlots.length) { showToast('请先勾选至少 1 个部位并拉高档位 Lv.1~5'); return; }
    const modeDesc = '多部位联震【' + actSlots.map(s => `${s.label} Lv.${s.level}(${s.wave})`).join(' + ') + '】';
    const note = document.getElementById('dp-cad-scene-note')?.value || rig.note || '';
    updateCharacterToyRig(nm, (r) => { r.active = true; if (note) r.note = note; });
    await runBusy(`向 ${nm} 引爆多部位情趣玩具组合...`, async () => {
      await triggerCadRemote(nm, modeDesc, 0, note);
      showToast(`${nm} 多部位情趣玩具已触发并持续同步正文！`);
    });
    return;
  }
  if (act === 'cad-trigger') {
    const sceneNote = (document.getElementById('dp-cad-scene-note')?.value || '').trim();
    const cost = Number(el.dataset.cost) || 0;
    await runBusy(`正在向【${el.dataset.name}】发射暗频信号...`, async () => {
      await triggerCadRemote(el.dataset.name, el.dataset.mode, cost, sceneNote);
      showToast(`CAD 暗频遥控已生效并写入 MVU 与正文联动队列！`);
    });
    return;
  }

  /* --- System Deduction (Multi-Stage Director Room — 3 Independent Mode Workspaces) --- */
  if (act === 'deduce-analyze') {
    const curMode = getDeduceConfig().mode;
    const focusEl = document.getElementById('dp-deduce-focus');
    const focusTxt = (focusEl?.value ?? ui.deduceFocusByMode?.[curMode] ?? '').trim();
    const seedEl = document.getElementById('dp-deduce-story-seed');
    saveDeduceConfig({
      ...(seedEl ? { storySeed: seedEl.value || '' } : {}),
      focusByMode: { [curMode]: focusTxt }
    });
    if (!ui.deduceFocusByMode) ui.deduceFocusByMode = { bounty: '', intel: '', character: '', story: '' };
    ui.deduceFocusByMode[curMode] = focusTxt;
    const mLabel = (DEDUCE_MODE_META[curMode] || {}).label || curMode;
    await runBusy(`第1步：正在推演「${mLabel}」4 条互不重复的战略路线（其它模式存档不受影响）...`, async () => {
      await apiAnalyzeDeduce(focusTxt);
      if (ui.deduceCollapsedRoutesByMode) ui.deduceCollapsedRoutesByMode[curMode] = {};
      showToast(`已生成「${mLabel}」4 条独立路线（其它模式已推路线/幕数完好保留）！`);
    });
    return;
  }
  if (act === 'deduce-expand') {
    const idx = Number(el.dataset.idx);
    const curMode = getDeduceConfig().mode;
    const mLabel = (DEDUCE_MODE_META[curMode] || {}).label || curMode;
    await runBusy(`第2步：正在为「${mLabel}」拆解 120帧4K 分幕细纲与各幕输入词...`, async () => {
      await apiExpandDeduceRoute(idx, curMode);
      if (ui.deduceCollapsedStagesByMode) ui.deduceCollapsedStagesByMode[curMode] = {};
      showToast(`「${mLabel}」120帧4K 分幕导演细纲已独立保存！`);
    });
    return;
  }
  if (act === 'deduce-chat-send') {
    const inp = document.getElementById('dp-deduce-chat-input');
    const txt = (inp?.value || '').trim();
    if (!txt) { showToast('请输入想和导演 AI 讨论或修改的剧情意见'); return; }
    if (inp) inp.value = '';
    await runStreamedChat('deduce', (opts) => apiChatDeduce(txt, opts));
    return;
  }
  if (act === 'deduce-msg-edit') {
    ui.deduceEditIdx = Number(el.dataset.idx);
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    else await renderScreen({ force: true });
    const ta = document.getElementById('dp-deduce-edit-ta');
    if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    return;
  }
  if (act === 'deduce-msg-edit-cancel') {
    ui.deduceEditIdx = -1;
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    else await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-msg-edit-save') {
    const idx = Number(el.dataset.idx);
    const ta = document.getElementById('dp-deduce-edit-ta');
    const newTxt = (ta?.value || '').trim();
    if (!newTxt) { showToast('修改内容不能为空'); return; }
    ui.deduceEditIdx = -1;
    await runStreamedChat('deduce', (opts) => editAndResendDeduceChat(idx, newTxt, opts));
    return;
  }
  if (act === 'deduce-msg-resend') {
    const idx = Number(el.dataset.idx);
    await runStreamedChat('deduce', (opts) => resendDeduceChat(idx, opts));
    return;
  }
  if (act === 'deduce-msg-regen') {
    const idx = Number(el.dataset.idx);
    await runStreamedChat('deduce', (opts) => regenDeduceChat(idx, opts));
    return;
  }
  if (act === 'deduce-msg-copy') {
    const idx = Number(el.dataset.idx);
    const st = loadPhoneState();
    const txt = getDeduceModeState(st).chatHistory?.[idx]?.text || '';
    await handleAction({ dataset: { act: 'copy-text', text: txt } });
    return;
  }
  if (act === 'deduce-msg-del') {
    deleteDeduceChatMsg(Number(el.dataset.idx));
    ui.deduceEditIdx = -1;
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-chat-clear') {
    const st = loadPhoneState();
    const curMode = getDeduceConfig(st).mode;
    const slot = getDeduceModeState(st, curMode);
    if (slot && Object.keys(slot).length) {
      slot.chatHistory = [];
      setDeduceModeState(st, curMode, slot);
    }
    savePhoneState(st);
    ui.deduceEditIdx = -1;
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-save-mvu') {
    await saveDeduceToMvu();
    showToast('已把当前模式的多阶段战略路线同步写入 MVU 状态栏「系统推演.平行路线」！');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-set-mode') {
    const prevMode = getDeduceConfig().mode;
    const focusEl = document.getElementById('dp-deduce-focus');
    const seedEl = document.getElementById('dp-deduce-story-seed');
    const mode = el.dataset.val || 'bounty';
    if (!ui.deduceFocusByMode) ui.deduceFocusByMode = { bounty: '', intel: '', character: '', story: '' };
    if (focusEl) ui.deduceFocusByMode[prevMode] = focusEl.value || '';
    saveDeduceConfig({
      mode,
      ...(seedEl ? { storySeed: seedEl.value || '' } : {}),
      ...(focusEl ? { focusByMode: { [prevMode]: focusEl.value || '' } } : {})
    });
    ui.deduceEditIdx = -1;
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    await renderScreen({ force: true });
    const mMeta = DEDUCE_MODE_META[mode] || DEDUCE_MODE_META.bounty;
    showToast(`已切入独立界面：${mMeta.label}（其它模式路线与幕数完好保留！）`);
    return;
  }
  if (act === 'intel-toggle-strategy') {
    const sid = el.dataset.val || '';
    if (!sid) return;
    const dc = getDeduceConfig();
    const set = new Set(dc.intelStrategies || []);
    if (set.has(sid)) set.delete(sid); else set.add(sid);
    saveDeduceConfig({ intelStrategies: [...set] });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-toggle-entry') {
    const eid = el.dataset.val || '';
    if (!eid) return;
    const dc = getDeduceConfig();
    const set = new Set(dc.intelEntryAngles || []);
    if (set.has(eid)) set.delete(eid); else set.add(eid);
    saveDeduceConfig({ intelEntryAngles: [...set] });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-toggle-scene') {
    const cid = el.dataset.val || '';
    if (!cid) return;
    const dc = getDeduceConfig();
    const set = new Set(dc.intelSceneVectors || []);
    if (set.has(cid)) set.delete(cid); else set.add(cid);
    saveDeduceConfig({ intelSceneVectors: [...set] });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-gen-sandtable') {
    const key = el.dataset.key || document.getElementById('dp-intel-deduce-sel')?.value || getDeduceConfig().intelTargetKey || '';
    const focusEl = document.getElementById('dp-deduce-focus');
    const focusTxt = (focusEl?.value ?? ui.deduceFocusByMode?.intel ?? '').trim();
    const firstVal = document.getElementById('dp-intel-first-target')?.value ?? getDeduceConfig().intelFirstTarget ?? '';
    saveDeduceConfig({ mode: 'intel', intelTargetKey: key, intelFirstTarget: firstVal, focusByMode: { intel: focusTxt } });
    if (!ui.deduceFocusByMode) ui.deduceFocusByMode = { bounty: '', intel: '', character: '', story: '' };
    ui.deduceFocusByMode.intel = focusTxt;
    await runBusy(`正在为【${key}】构建 3 人多米诺战略沙盘与女方对女方谋略拓扑...`, async () => {
      await apiGenerateIntelSandtable(key, focusTxt);
      ui.intelCollapseTopo = false;
      ui.intelCollapsedPhases = {};
      showToast(`【${key}】第1层战略沙盘与最弱一环已生成！请任选阶段拆解「4~5个慢热攻略场次」`);
    });
    return;
  }
  if (act === 'intel-reanchor-gap') {
    const key = el.dataset.key || document.getElementById('dp-intel-deduce-sel')?.value || getDeduceConfig().intelTargetKey || '';
    await runBusy(`正在模拟离场期间【${key}】的变化并将当前场次重锚到今天...`, async () => {
      const br = await apiReanchorIntelAfterGap(key);
      ui.intelCollapseOffline = false;
      renderGuideHud();
      showToast(`已模拟离线${br?.elapsedDays ? `${br.elapsedDays}天` : ''}变化并把当前场次重锚到今日局势！`);
    });
    return;
  }
  if (act === 'intel-sync-offline') {
    const key = el.dataset.key || document.getElementById('dp-intel-deduce-sel')?.value || getDeduceConfig().intelTargetKey || '';
    await runBusy(`正在模拟主角缺席期间【${key}】三人的离线生活与私下暗涌...`, async () => {
      await apiSyncIntelOfflineLife(key);
      ui.intelCollapseOffline = false;
      showToast(`【${key}】离线生活简报与当下切入契机已同步重锚！`);
    });
    return;
  }
  if (act === 'intel-toggle-offline') {
    ui.intelCollapseOffline = !ui.intelCollapseOffline;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-toggle-offline-hud') {
    const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
    const on = toggleIntelOfflineInjectToHud(key);
    showToast(on ? '已将离线生活简报附入悬浮引导背景锚定' : '已关闭离线生活简报附入引导');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-apply-hook') {
    const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
    const idx = Number(el.dataset.idx);
    const camp = getIntelCampaignState(key);
    const hk = camp?.offlineBriefing?.当下切入契机?.[idx];
    if (!hk) return;
    const text = `【当下切入契机·${hk.标题 || ''}】场景：${hk.切入场景 || ''}｜推进：${hk.行动建议 || ''}`;
    if (!ui.deduceFocusByMode) ui.deduceFocusByMode = { bounty: '', intel: '', character: '', story: '' };
    ui.deduceFocusByMode.intel = text;
    saveDeduceConfig({ focusByMode: { intel: text } });
    showToast('已将该切入契机写入「战略补充方向」，展开阶段时将优先衔接！');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-toggle-topo') {
    ui.intelCollapseTopo = !ui.intelCollapseTopo;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-toggle-phase') {
    const idx = Number(el.dataset.idx);
    if (!ui.intelCollapsedPhases) ui.intelCollapsedPhases = {};
    ui.intelCollapsedPhases[idx] = !ui.intelCollapsedPhases[idx];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'intel-plan-sessions' || act === 'intel-expand-phase') {
    const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
    const idx = Number(el.dataset.idx) || 0;
    const targetVal = document.getElementById(`dp-intel-ph-target-${idx}`)?.value || '';
    const noteVal = document.getElementById(`dp-intel-ph-note-${idx}`)?.value || '';
    await runBusy(`正在为【${key}】阶段 ${idx + 1} 拆解 4~5 个慢热独立攻略场次...`, async () => {
      const res = await apiPlanIntelPhaseSessions(key, idx, targetVal, noteVal);
      const cnt = res?.plan?.场次列表?.length || 4;
      showToast(`阶段 ${idx + 1} 已拆解为 ${cnt} 个慢热独立场次！请任选场次点「第3步：展开本场次 120 帧分幕」`);
    });
    return;
  }
  if (act === 'intel-expand-session') {
    const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
    const pIdx = Number(el.dataset.pidx) || 0;
    const sIdx = Number(el.dataset.sidx) || 0;
    const noteVal = document.getElementById(`dp-intel-sess-note-${pIdx}-${sIdx}`)?.value || '';
    await runBusy(`正在展开【${key}】阶段${pIdx + 1} · 场次${sIdx + 1} 的 120 帧 4K 八微链分幕...`, async () => {
      await apiExpandIntelSession(key, pIdx, sIdx, noteVal);
      if (ui.deduceCollapsedStagesByMode) ui.deduceCollapsedStagesByMode.intel = {};
      showToast(`阶段${pIdx + 1}·场次${sIdx + 1} 的 120 帧八微链细纲已展开，可直接注入悬浮引导！`);
    });
    return;
  }
  if (act === 'intel-load-session') {
    const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
    const pIdx = Number(el.dataset.pidx) || 0;
    const sIdx = Number(el.dataset.sidx) || 0;
    try {
      loadIntelSessionIntoExpanded(key, pIdx, sIdx);
      showToast(`已载入阶段${pIdx + 1}·场次${sIdx + 1} 的 120 帧细纲`);
      await renderScreen({ force: true });
    } catch (e) { showToast(e.message || String(e)); }
    return;
  }
  if (act === 'intel-load-phase') {
    const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
    const idx = Number(el.dataset.idx) || 0;
    try {
      loadIntelPhaseIntoExpanded(key, idx);
      showToast(`已载入阶段 ${idx + 1} 的已展 120 帧细纲`);
      await renderScreen({ force: true });
    } catch (e) { showToast(e.message || String(e)); }
    return;
  }
  if (act === 'deduce-guide-switch-mode') {
    const targetMode = el.dataset.val || 'bounty';
    try {
      const g = switchActiveGuideToMode(targetMode);
      const mMeta = DEDUCE_MODE_META[targetMode] || DEDUCE_MODE_META.bounty;
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`⇄ 已切轨至「${mMeta.label}」第 ${(Number(g.currentIdx) || 0) + 1}/${g.stages.length} 幕（原模式进度已挂起保留）`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'deduce-toggle-char') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    const dc = getDeduceConfig();
    let sel = [...dc.selectedChars];
    let sup = [...dc.supportChars];
    if (sel.includes(nm)) {
      sel = sel.filter(x => x !== nm);
      if (!sup.includes(nm)) sup.push(nm);
    } else if (sup.includes(nm)) {
      sup = sup.filter(x => x !== nm);
    } else {
      sel.push(nm);
    }
    saveDeduceConfig({ selectedChars: sel, supportChars: sup });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-clear-chars') {
    saveDeduceConfig({ selectedChars: [], supportChars: [] });
    await renderScreen({ force: true });
    showToast('已清空自由模式自选人物');
    return;
  }
  if (act === 'deduce-extend-two' || act === 'deduce-guide-extend-two') {
    if (ui.busy) { showToast('当前有请求正在运算，请稍候…'); return; }
    const idxArg = act === 'deduce-extend-two' ? Number(el.dataset.idx) : null;
    let extraDir = '';
    if (act === 'deduce-guide-extend-two') {
      extraDir = String(document.getElementById('dp-guide-extend-dir')?.value || '').trim();
    } else {
      const scope = typeof el.closest === 'function' ? el.closest('.dp-fs-blueprint-pane, #dp-screen') : null;
      const box = scope ? scope.querySelector('.dp-deduce-extend-dir-input') : document.querySelector('.dp-deduce-extend-dir-input');
      extraDir = String(box?.value || '').trim();
    }
    ui.busy = true;
    ui.busyText = '正在原地加写两幕（每幕8条恶俗微链与情趣玩具）…';
    showToast('⏳ 正在保持原时间、原场景原地续写两幕并同步悬浮窗…');
    try {
      const res = await apiExtendDeduceStageTwoActs(Number.isFinite(idxArg) ? idxArg : null, null, extraDir);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已原地加写 ${res.added} 幕（每幕8条全新恶俗微链与情趣玩具）并已同步悬浮窗！`);
    } catch (e) {
      showToast(`续写失败：${e.message || e}`);
    } finally {
      ui.busy = false;
      ui.busyText = '';
      if (ui.open) await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'deduce-delete-route') {
    try {
      const res = deleteDeduceRoute(Number(el.dataset.idx));
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除路线「${res.removedName}」${res.clearedExpanded ? '及其展开分幕' : ''}${res.clearedGuide ? '（悬浮引导已同步关闭）' : ''}！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'deduce-clear-expanded') {
    try {
      const res = clearDeduceExpanded(el.dataset.mode || null);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除整套展开细纲${res.clearedGuide ? '并关闭悬浮引导' : ''}！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'deduce-clear-routes') {
    try {
      const res = clearDeduceRoutes(el.dataset.mode || null);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已清空全部推演路线（共 ${res.clearedCount} 条）${res.clearedGuide ? '并关闭悬浮引导' : ''}！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'intel-delete-offline') {
    try {
      const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
      deleteIntelOfflineBriefing(key);
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除【${key}】离线生活简报！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'intel-delete-sandtable') {
    try {
      const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
      const res = deleteIntelSandtable(key);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除【${key}】第1层战略沙盘${res.clearedExpanded ? '及已展开细纲' : ''}！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'intel-delete-phase-plan') {
    try {
      const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
      const pIdx = Number(el.dataset.idx) || 0;
      const res = deleteIntelPhaseSessions(key, pIdx);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已清空阶段 ${pIdx + 1} 第2层场次列表${res.clearedExpanded ? '及对应细纲' : ''}！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'intel-delete-session-exp') {
    try {
      const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
      const pIdx = Number(el.dataset.pidx) || 0;
      const sIdx = Number(el.dataset.sidx) || 0;
      const res = deleteIntelSessionExpansion(key, pIdx, sIdx);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除阶段 ${pIdx + 1} · 场次 ${sIdx + 1} 的第3层展开细纲！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'intel-delete-session') {
    try {
      const key = el.dataset.key || getDeduceConfig().intelTargetKey || '';
      const pIdx = Number(el.dataset.pidx) || 0;
      const sIdx = Number(el.dataset.sidx) || 0;
      const res = deleteIntelSessionItem(key, pIdx, sIdx);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除场次「${res.removedTitle}」！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'deduce-delete-stage' || act === 'deduce-delete-batch' || act === 'deduce-guide-delete-stage' || act === 'deduce-guide-delete-batch') {
    try {
      const fromGuide = act === 'deduce-guide-delete-stage' || act === 'deduce-guide-delete-batch';
      const isBatch = act === 'deduce-delete-batch' || act === 'deduce-guide-delete-batch';
      const res = isBatch
        ? deleteDeduceStage(null, el.dataset.batch || '', fromGuide ? 'ACTIVE_GUIDE' : null)
        : deleteDeduceStage(Number(el.dataset.idx), '', fromGuide ? 'ACTIVE_GUIDE' : null);
      renderGuideHud();
      if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
      if (ui.open) await renderScreen({ force: true });
      showToast(`已删除 ${res.deletedCount} 幕续写并同步更新悬浮窗！`);
    } catch (e) {
      showToast(`${e.message || e}`);
    }
    return;
  }
  if (act === 'deduce-toggle-route') {
    const idx = Number(el.dataset.idx);
    if (!Number.isFinite(idx)) return;
    const curMode = getDeduceConfig().mode;
    if (!ui.deduceCollapsedRoutesByMode) ui.deduceCollapsedRoutesByMode = { bounty: {}, character: {}, story: {} };
    if (!ui.deduceCollapsedRoutesByMode[curMode]) ui.deduceCollapsedRoutesByMode[curMode] = {};
    ui.deduceCollapsedRoutesByMode[curMode][idx] = !ui.deduceCollapsedRoutesByMode[curMode][idx];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-toggle-all-routes') {
    const st = loadPhoneState();
    const curMode = getDeduceConfig(st).mode;
    const list = getDeduceModeState(st, curMode)?.routesData?.推演路线 || [];
    if (!ui.deduceCollapsedRoutesByMode) ui.deduceCollapsedRoutesByMode = { bounty: {}, character: {}, story: {} };
    if (!ui.deduceCollapsedRoutesByMode[curMode]) ui.deduceCollapsedRoutesByMode[curMode] = {};
    const map = ui.deduceCollapsedRoutesByMode[curMode];
    const allCollapsed = list.length > 0 && list.every((_, i) => !!map[i]);
    list.forEach((_, i) => { map[i] = !allCollapsed; });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-toggle-stage') {
    const idx = Number(el.dataset.idx);
    if (!Number.isFinite(idx)) return;
    const curMode = getDeduceConfig().mode;
    if (!ui.deduceCollapsedStagesByMode) ui.deduceCollapsedStagesByMode = { bounty: {}, character: {}, story: {} };
    if (!ui.deduceCollapsedStagesByMode[curMode]) ui.deduceCollapsedStagesByMode[curMode] = {};
    ui.deduceCollapsedStagesByMode[curMode][idx] = !ui.deduceCollapsedStagesByMode[curMode][idx];
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    else await renderScreen({ force: true });
    return;
  }
  if (act === 'guide-open-phone') {
    const st = loadPhoneState();
    if (st.deduceGuide?.mode && ['bounty', 'character', 'story'].includes(st.deduceGuide.mode)) {
      saveDeduceConfig({ mode: st.deduceGuide.mode });
    }
    ui.open = true;
    ui.app = 'deduce';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-toggle-pick-stage') {
    const idx = Number(el.dataset.idx);
    const curMode = el.dataset.mode || getDeduceConfig().mode;
    if (!Number.isFinite(idx)) return;
    if (!ui.deducePickedStagesByMode) ui.deducePickedStagesByMode = { bounty: {}, character: {}, story: {} };
    if (!ui.deducePickedStagesByMode[curMode]) ui.deducePickedStagesByMode[curMode] = {};
    ui.deducePickedStagesByMode[curMode][idx] = !ui.deducePickedStagesByMode[curMode][idx];
    if (ui.fsChatMode === 'deduce') await renderFullscreenOverlay();
    else await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-guide-start-picked') {
    try {
      const curMode = el.dataset.mode || getDeduceConfig().mode;
      const map = (ui.deducePickedStagesByMode && ui.deducePickedStagesByMode[curMode]) || {};
      const picked = Object.keys(map).filter(k => map[k]).map(Number).filter(Number.isInteger).sort((a, b) => a - b);
      if (!picked.length) { showToast('请先勾选至少 1 条分幕'); return; }
      const g = startDeduceGuideFromExpanded(picked[0], curMode, picked);
      const c = loadConfig();
      if (c.guideHudPos) { c.guideHudPos = null; saveConfig(c); }
      const existingHud = document.getElementById('dp-guide-hud');
      if (existingHud) { existingHud.style.left = 'auto'; existingHud.style.top = '64px'; existingHud.style.right = '12px'; existingHud.style.bottom = 'auto'; }
      ui.fsChatMode = '';
      await renderFullscreenOverlay();
      ui.open = false;
      await renderScreen({ force: true });
      renderGuideHud();
      showToast(`已开启多幕联合注入：第 ${getNormalizedGuideSelectedIdxs(g).map(i => i + 1).join('+')} / ${g.stages.length} 幕！`);
    } catch (e) { showToast(e.message || '开启多幕联合引导失败'); }
    return;
  }
  if (act === 'deduce-guide-set-span') {
    const span = Math.max(1, Number(el.dataset.val) || 1);
    const g = setGuideBatchSpan(span);
    renderGuideHud();
    if (ui.open && ui.app === 'deduce') await renderScreen({ force: true });
    if (g) showToast(`已切换为一次注入 ${getNormalizedGuideSelectedIdxs(g).length} 幕（第 ${getNormalizedGuideSelectedIdxs(g).map(i => i + 1).join('+')} 幕）`);
    return;
  }
  if (act === 'deduce-guide-toggle-idx') {
    const idx = Number(el.dataset.idx);
    const g = toggleGuideSelectedStage(idx);
    renderGuideHud();
    if (ui.open && ui.app === 'deduce') await renderScreen({ force: true });
    if (g) showToast(`当前注入分幕：第 ${getNormalizedGuideSelectedIdxs(g).map(i => i + 1).join('+')} 幕`);
    return;
  }
  if (act === 'deduce-guide-intensity') {
    const val = el.dataset.val || 'normal';
    const g = setDeduceGuideIntensity(val);
    renderGuideHud();
    if (g) showToast(`已切换节奏：${val === 'seed' ? '只铺垫' : (val === 'push' ? '尽快引爆' : '自然推进')}`);
    return;
  }
  if (act === 'deduce-guide-start') {
    try {
      const startIdx = Number(el.dataset.idx) || 0;
      const g = startDeduceGuideFromExpanded(startIdx);
      const c = loadConfig();
      if (c.guideHudPos) { c.guideHudPos = null; saveConfig(c); }
      const existingHud = document.getElementById('dp-guide-hud');
      if (existingHud) { existingHud.style.left = 'auto'; existingHud.style.top = '64px'; existingHud.style.right = '12px'; existingHud.style.bottom = 'auto'; }
      ui.fsChatMode = '';
      await renderFullscreenOverlay();
      ui.open = false;
      await renderScreen({ force: true });
      renderGuideHud();
      showToast(`已开启悬浮引导并切回正文：恒定注入任务 + 第 ${g.currentIdx + 1}/${g.stages.length} 幕导演锚定词！`);
    } catch (e) { showToast(e.message || '开启引导失败'); }
    return;
  }
  if (act === 'deduce-guide-show') {
    toggleDeduceGuideMin(true);
    const c = loadConfig();
    if (c.guideHudPos) { c.guideHudPos = null; saveConfig(c); }
    const existingHud = document.getElementById('dp-guide-hud');
    if (existingHud) { existingHud.style.left = 'auto'; existingHud.style.top = '64px'; existingHud.style.right = '12px'; existingHud.style.bottom = 'auto'; }
    ui.fsChatMode = '';
    await renderFullscreenOverlay();
    ui.open = false;
    await renderScreen({ force: true });
    renderGuideHud();
    showToast('已切回正文界面并显示导演悬浮引导窗');
    return;
  }
  if (act === 'deduce-guide-toggle-autofill') {
    const g = toggleGuideAutoFillInput();
    renderGuideHud();
    if (g) showToast(g.autoFillInput !== false ? '✅ 已开启自动填入：切幕/连注时自动填充行动指令' : '❌ 已关闭自动填入');
    return;
  }
  if (act === 'deduce-guide-fill-input') {
    const g = loadPhoneState().deduceGuide;
    if (g) {
      const res = syncGuideActionToTavernInput(g, { force: true });
      if (res.changed) showToast(`已强制填入 ${res.count} 幕行动指令`);
      else showToast('当前行动指令已在酒馆输入框内');
    }
    return;
  }
  if (act === 'deduce-guide-complete-act') {
    const res = advanceDeduceGuide(1);
    renderGuideHud();
    if (res.done) {
      showToast('全部幕次已完成！已自动清空任务与导演注入槽并结束引导。');
    } else if (res.guide) {
      showToast(`已切至第 ${res.guide.currentIdx + 1}/${res.guide.stages.length} 幕（任务详情继续恒定注入）！`);
    }
    if (ui.open) await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-guide-prev') {
    const res = advanceDeduceGuide(-1);
    renderGuideHud();
    if (res.guide) showToast(`◀ 已回退至第 ${res.guide.currentIdx + 1}/${res.guide.stages.length} 幕`);
    if (ui.open) await renderScreen({ force: true });
    return;
  }
  if (act === 'deduce-guide-toggle-pause') {
    const g = toggleDeduceGuidePause();
    renderGuideHud();
    if (g) showToast(g.paused ? '⏸ 已暂停悬浮引导注入' : '▶ 已恢复悬浮引导双槽注入');
    return;
  }
  if (act === 'deduce-guide-toggle-min') {
    toggleDeduceGuideMin();
    renderGuideHud();
    return;
  }
  if (act === 'deduce-guide-toggle-preview') {
    toggleDeduceGuidePreview();
    renderGuideHud();
    return;
  }
  if (act === 'deduce-guide-stop') {
    stopDeduceGuide();
    renderGuideHud();
    showToast('⏹ 已停止悬浮引导并清空全部正文注入槽');
    if (ui.open) await renderScreen({ force: true });
    return;
  }

  /* --- Club Hub & MVU Sync --- */
  if (act === 'club-tab') { ui.clubTab = el.dataset.tab; await renderScreen({ force: true }); return; }
  if (act === 'club-cat') { ui.clubCat = el.dataset.cat; await renderScreen({ force: true }); return; }
  if (act === 'club-open-detail') { ui.activeClub = el.dataset.club || ''; ui.clubTab = 'dir'; await renderScreen({ force: true }); return; }
  if (act === 'club-save-mvu' || act === 'club-join-main') {
    const name = act === 'club-join-main' ? (el.dataset.club || '') : (document.getElementById('dp-club-main-name')?.value || '');
    const role = document.getElementById('dp-club-role')?.value?.trim() || '';
    const grade = document.getElementById('dp-club-grade')?.value?.trim() || '';
    const schedule = document.getElementById('dp-club-schedule')?.value?.trim() || '';
    const match = document.getElementById('dp-club-match')?.value?.trim() || '';
    await saveClubToMvu({ name, role, grade, schedule, match });
    showToast(name ? `已加入【${name}】并同步写入 MVU 状态栏！` : '已清空 MVU 主社团状态');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-edit-interest') {
    ui.editInterestClub = el.dataset.club || '';
    ui.clubTab = 'my';
    await renderScreen({ force: true });
    showToast(`已载入兴趣社团【${ui.editInterestClub}】到 MVU 编辑器`);
    return;
  }
  if (act === 'club-save-interest-mvu') {
    const name = document.getElementById('dp-club-int-name')?.value || '';
    const role = document.getElementById('dp-club-int-role')?.value?.trim() || '';
    const grade = document.getElementById('dp-club-int-grade')?.value?.trim() || '';
    const schedule = document.getElementById('dp-club-int-schedule')?.value?.trim() || '';
    const match = document.getElementById('dp-club-int-match')?.value?.trim() || '';
    await saveInterestClubToMvu({ name, role, grade, schedule, match });
    ui.editInterestClub = name;
    showToast(`兴趣社团【${name}】状态已保存并同步写入 MVU 状态栏！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-toggle-interest') {
    const added = await toggleInterestClubMvu(el.dataset.club);
    showToast(added ? `已加入兴趣社团【${el.dataset.club}】并同步 MVU` : `已退出兴趣社团【${el.dataset.club}】`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-accept-invite' || act === 'club-reject-invite') {
    const cname = el.dataset.club;
    if (act === 'club-accept-invite') await saveClubToMvu({ name: cname, role: '特邀加入骨干' });
    await writeMvuVars((d) => { if (d.社团?.外社邀约) delete d.社团.外社邀约[cname]; });
    showToast(act === 'club-accept-invite' ? `已接受【${cname}】转社邀约并写入 MVU！` : `已婉拒【${cname}】邀约`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-draw-ejs') {
    const res = await drawClubMemberEjs(el.dataset.club, el.dataset.kind || 'member');
    showToast(`已通过 EJS 抽签入驻【${res.name}】(${res.isTeacher ? '成年女顾问老师' : '社团女成员'}) 并存入档案库！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-gen-img') {
    const nm = el.dataset.name;
    queueImageTask({
      label: `${nm}·社团立绘`,
      toastMsg: `【${nm}】社团立绘`,
      run: () => generateClubMemberImage(nm)
    });
    return;
  }
  if (act === 'club-secret-meet') {
    const cname = el.dataset.club || '圣樱院社团';
    const st = loadPhoneState();
    st.pendingMainEvents.push({
      id: 'evt_' + Date.now(),
      ts: Date.now(),
      title: `社团深夜秘会申请·${cname}`,
      summary: `主角以CAD三核回路实测名义申请了【${cname}】深夜部活室/调校工房使用权，部活顾问女教师或社团核心女成员可于放学后深夜留训单独接触。`
    });
    savePhoneState(st);
    showToast(`已向正文联动队列写入【${cname}】深夜部活室/调校工房秘会事件！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-toggle-member') {
    const key = el.dataset.key || '';
    if (!ui.clubMemberExpanded || typeof ui.clubMemberExpanded !== 'object') ui.clubMemberExpanded = {};
    ui.clubMemberExpanded[key] = !ui.clubMemberExpanded[key];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-create-mode') {
    ui.clubCreateMode = el.dataset.val === 'custom' ? 'custom' : 'ai4';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-ai-ratio') {
    ui.clubAiMainCount = Math.max(0, Math.min(4, Number(el.dataset.main) || 0));
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-ai-gen-4') {
    const mainCnt = Number.isFinite(Number(ui.clubAiMainCount)) ? Math.max(0, Math.min(4, Number(ui.clubAiMainCount))) : 2;
    const hint = (document.getElementById('dp-club-ai4-hint')?.value || '').trim();
    await runBusy(`正在由 API 一键原创制作 ${mainCnt} 主 + ${4 - mainCnt} 兴趣社团（共 4 个完整社团）...`, async () => {
      const list = await apiGenerateFourCustomClubs(mainCnt, hint);
      if (list.length) ui.activeClub = list[0].name;
      ui.clubTab = 'dir';
      showToast(`已成功原创制作 ${list.length} 个社团：${list.map(c => c.name).join('、')}！`, 4600);
    });
    return;
  }
  if (act === 'club-create-custom-expand') {
    const name = (document.getElementById('dp-club-c-name')?.value || '').trim();
    const kind = document.getElementById('dp-club-c-kind')?.value || '主要社团';
    const faction = document.getElementById('dp-club-c-faction')?.value || '';
    const desc = (document.getElementById('dp-club-c-desc')?.value || '').trim();
    if (!name) { showToast('请先填写社团名称'); return; }
    const created = createCustomClub({ name, kind, faction, desc });
    ui.activeClub = created.name;
    ui.clubTab = 'dir';
    await runBusy(`正在按你的设定由 API 扩写【${created.name}】完整理念、日程、待遇与可选活动...`, async () => {
      await apiGenerateClubLore(created.name, desc);
      showToast(`自创社团【${created.name}】已创建并由 API 扩写完毕！`);
    });
    return;
  }
  if (act === 'club-create-custom') {
    const name = document.getElementById('dp-club-c-name')?.value || '';
    const kind = document.getElementById('dp-club-c-kind')?.value || '主要社团';
    const faction = document.getElementById('dp-club-c-faction')?.value || '';
    const desc = document.getElementById('dp-club-c-desc')?.value || '';
    const created = createCustomClub({ name, kind, faction, desc });
    ui.activeClub = created.name;
    ui.clubTab = 'dir';
    showToast(`已创建自创社团【${created.name}】！可立即点击「生成设定」补充活动与待遇`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-del-custom') {
    const cname = el.dataset.club;
    deleteCustomClub(cname);
    if (ui.activeClub === cname) ui.activeClub = '';
    showToast(`已删除自定义社团【${cname}】`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'club-gen-lore') {
    const cname = el.dataset.club;
    const hint = (document.getElementById('dp-club-lore-hint')?.value || '').trim();
    await runBusy(`正在由 API 生成【${cname}】完整理念/待遇/日程与可选活动...`, async () => {
      await apiGenerateClubLore(cname, hint);
      showToast(`【${cname}】社团深度设定与可选活动列表已生成！`);
    });
    return;
  }
  if (act === 'club-pick-activity') {
    const cname = el.dataset.club;
    const idx = Number(el.dataset.idx);
    const actItem = await selectClubActivity(cname, idx);
    showToast(`已选定参加【${actItem.活动名}】并同步 MVU 与正文联动队列！`);
    await renderScreen({ force: true });
    return;
  }

  /* --- Wardrobe Hub --- */
  if (act === 'wd-jump') {
    ui.app = 'wardrobe';
    ui.wardrobeTab = 'dress';
    ui.wardrobeTarget = el.dataset.name || '';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-tab') { ui.wardrobeTab = el.dataset.tab; await renderScreen({ force: true }); return; }
  if (act === 'wd-char-bucket') { ui.wardrobeCharBucket = el.dataset.val || 'all'; await renderScreen({ force: true }); return; }
  if (act === 'wd-show-more') { ui.wardrobeLimit = (Number(ui.wardrobeLimit) || 40) + 40; await renderScreen({ force: true }); return; }
  if (act === 'wd-style') { ui.wardrobeStyle = el.dataset.val; ui.wardrobeLimit = 40; await renderScreen({ force: true }); return; }
  if (act === 'wd-tri-filter') {
    const k = el.dataset.key;
    if (!k) return;
    ui.wardrobeTri = ui.wardrobeTri || {};
    const cur = ui.wardrobeTri[k] || 'off';
    ui.wardrobeTri[k] = cur === 'off' ? 'include' : (cur === 'include' ? 'exclude' : 'off');
    ui.wardrobeLimit = 40;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-sync-to-st') {
    try {
      const cue = buildOutfitSyncCue(el.dataset.name);
      if (pushCueToTavernInput(cue)) showToast(`已将【${el.dataset.name}】当前穿搭同步写入酒馆输入框！`);
      else showToast('未找到酒馆主输入框');
    } catch (e) { showToast(e.message); }
    return;
  }
  if (act === 'wd-char-multiview' || act === 'wd-multiview-item') {
    const nm = el.dataset.name || '';
    const itemId = act === 'wd-multiview-item' ? (el.dataset.id || '') : '';
    const withDamage = !!ui.wardrobePreviewWithDamage;
    queueImageTask({
      label: `${nm || '角色'}·多视角3图`,
      toastMsg: `【${nm || '角色'}】正面/背面/特写多视角套图`,
      run: () => generateMultiViewImages(nm, itemId, 'multiview', withDamage)
    });
    return;
  }
  if (act === 'wd-split-parts') {
    try {
      const cnt = splitOutfitIntoParts(el.dataset.id);
      showToast(cnt ? `已成功拆出 ${cnt} 件部位单品存入衣柜（可用于8槽混搭台）！` : '这些部位单品已存在');
      await renderScreen({ force: true });
    } catch (e) { showToast(e.message); }
    return;
  }
  if (act === 'wd-mix-clear') {
    const st = loadPhoneState();
    st.wardrobeMixSlots = {};
    savePhoneState(st);
    showToast('已清空 8 槽位混搭台');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-mvu-del') {
    const nm = el.dataset.name || '';
    const idx = Number(el.dataset.idx);
    await removeMvuWardrobeEntry(nm, idx);
    showToast(`已从【${nm}】MVU 角色衣柜中移除该套装！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-toggle-cur-prompt') {
    ui.wdShowCurPrompt = !ui.wdShowCurPrompt;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-toggle-item-prompt') {
    const id = el.dataset.id || '';
    if (!ui.wdShowPromptMap || typeof ui.wdShowPromptMap !== 'object') ui.wdShowPromptMap = {};
    ui.wdShowPromptMap[id] = !ui.wdShowPromptMap[id];
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-api-rewrite-cur-nai') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    await runBusy(`正在让 AI 结合【${nm}】完整人设与当前穿搭重写 N5 提示词...`, async () => {
      await apiGenerateCharacterOutfitNaiPrompt(nm);
      showToast(`已为【${nm}】按人设与穿搭全新生成 N5 提示词！`);
    });
    return;
  }
  if (act === 'wd-gen-custom-nai') {
    const nm = el.dataset.name || '';
    const itemId = el.dataset.id || '';
    const fromId = el.dataset.fromId || '';
    const raw = (document.getElementById(fromId)?.value || '').trim();
    if (!raw) { showToast('提示词不能为空'); return; }
    queueImageTask({
      label: `${nm || '定制'}·提示词生图`,
      toastMsg: '自定义提示词生图',
      run: () => previewCustomNaiPrompt(nm, raw, itemId)
    });
    return;
  }
  if (act === 'wd-ai-retag') {
    const id = el.dataset.id;
    await runBusy('正在调用 API 按中文服装详情精译 NovelAI 标签...', async () => {
      const it = await aiRetagWardrobeItem(id);
      showToast(`已由 API 精译【${it.title}】的 NAI 4.5 服装标签！`);
    });
    return;
  }
  if (act === 'wd-draft-ai-retag') {
    const d = captureWardrobeDraftForm();
    if (!d) return;
    await runBusy('正在调用 API 按表单中文描述精译 NAI 服装标签...', async () => {
      const extra = `${d.silkColor || ''}${d.silkType || ''}, ${d.gloves || ''}, ${d.shoes || ''}, ${d.panty || ''}`;
      const tags = await aiTranslateOutfitToNaiTags(d.title || '定制服装', d.desc || '', extra);
      d.naiTags = tags;
      ui.wardrobeDraftForm = d;
      const ta = document.getElementById('dp-wd-f-nai');
      if (ta) ta.value = tags;
      showToast('已由 API 精译表单服装描述并填入英文标签框！');
    });
    return;
  }
  if (act === 'wd-draft-sync-nai') {
    const d = captureWardrobeDraftForm();
    if (!d) return;
    const ta = document.getElementById('dp-wd-f-nai');
    if (ta) {
      ta.value = composeWardrobeFormNaiTags(d, ta.value);
      showToast('已将上方袜履/手套/高跟/内裤及中文细节同步到英文生图框！');
    }
    return;
  }
  if (act === 'wd-draft-toggle-prompt') {
    const d = captureWardrobeDraftForm();
    if (d) ui.wardrobeDraftForm = d;
    ui.wdDraftShowPrompt = !ui.wdDraftShowPrompt;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-draft-clear-img') {
    const d = captureWardrobeDraftForm();
    if (d) ui.wardrobeDraftForm = d;
    ui.wardrobeDraftImgId = '';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-draft-preview') {
    const d = captureWardrobeDraftForm();
    if (!d) return;
    ui.wardrobeDraftForm = d;
    const charName = document.getElementById('dp-wd-draft-char')?.value || ui.wardrobeTarget || '';
    queueImageTask({
      label: `${d.title || '草稿'}·预览图`,
      toastMsg: '添置草稿预览图',
      run: async () => {
        const res = await previewDraftOutfitNai(charName, d);
        if (res?.rec?.id) ui.wardrobeDraftImgId = res.rec.id;
        return res;
      }
    });
    return;
  }
  if (act === 'wd-mix-random') {
    const st = loadPhoneState();
    const items = st.wardrobeItems || [];
    const next = {};
    for (const slot of WARDROBE_SLOTS) {
      if (slot.key === 'dress' && Math.random() < 0.5) continue;
      if (slot.key === 'outer' && Math.random() < 0.45) continue;
      if (next.dress && (slot.key === 'top' || slot.key === 'bottom')) continue;
      const cands = buildMixSlotCandidates(slot.key, items);
      if (cands.length) next[slot.key] = cands[Math.floor(Math.random() * cands.length)].value;
    }
    st.wardrobeMixSlots = next;
    savePhoneState(st);
    showToast('已随机组合一套纯净 8 槽位穿搭（按部位精准拆分）');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-mix-save') {
    try {
      const it = await saveMixMatchAsOutfit();
      showToast(`已保存混搭套装【${it.title}】到衣柜库！`);
      await renderScreen({ force: true });
    } catch (e) { showToast(e.message); }
    return;
  }
  if (act === 'wd-mix-equip') {
    try {
      const res = await equipMixMatchToCharacter(el.dataset.name);
      showToast(`已将混搭套装【${res.item.title}】穿到【${el.dataset.name}】身上！`);
      await renderScreen({ force: true });
    } catch (e) { showToast(e.message); }
    return;
  }
  if (act === 'wd-mix-clear-img') {
    const st = loadPhoneState();
    st.wardrobeMixPreviewImgId = '';
    savePhoneState(st);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-retranslate-all') {
    const cnt = retranslateAllWardrobeItems();
    showToast(`已按新版规则重译更新 ${cnt} 套服装的 NAI 4.5 标签！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-mix-preview') {
    const nm = el.dataset.name || '';
    const dmg = !!ui.wardrobePreviewWithDamage;
    const customPrompt = (document.getElementById('dp-wd-mix-prompt-box')?.value || '').trim();
    queueImageTask({
      label: `${nm || '混搭'}·混搭预览`,
      toastMsg: '8槽混搭生图预览',
      run: () => previewMixMatchNai(nm, dmg, customPrompt),
      onDone: async (res) => {
        ui.wardrobeTab = 'mix';
        if (res?.rec?.id) await preloadImageUrls([res.rec.id]);
      }
    });
    return;
  }
  if (act === 'wd-batch-nai') {
    const cnt = batchFillWardrobeNaiTags();
    showToast(`已批量补全 ${cnt} 套服装的 NAI4.5 英文标签！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-closet-scope') {
    ui.wardrobeClosetScope = el.dataset.val === 'char' ? 'char' : 'all';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-closet-add') {
    addItemToCharCloset(el.dataset.name, el.dataset.id);
    showToast(`已将套装收入【${el.dataset.name}】的专属衣柜！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-closet-remove') {
    removeItemFromCharCloset(el.dataset.name, el.dataset.id);
    showToast(`已从【${el.dataset.name}】的专属衣柜移出该套装`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-toggle-edit-char') {
    ui.wdEditChar = !ui.wdEditChar;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-recalc-anchor-nai' || act === 'wd-recalc-cur-nai' || act === 'wd-recalc-item-nai' || act === 'wd-recalc-mix-nai') {
    const nm = el.dataset.name || '';
    const itemId = el.dataset.id || '';
    const kind = act === 'wd-recalc-anchor-nai' ? 'anchor'
      : (act === 'wd-recalc-item-nai' ? 'item' : (act === 'wd-recalc-mix-nai' ? 'mix' : 'cur'));
    const dmg = !!ui.wardrobePreviewWithDamage;
    const fresh = await recalcWardrobeNaiPrompt(nm, kind, itemId, dmg);
    const targetId = kind === 'anchor' ? 'dp-wd-ed-anchor-nai'
      : (kind === 'item' ? `dp-wd-item-prompt-${itemId}` : (kind === 'mix' ? 'dp-wd-mix-prompt-box' : 'dp-wd-cur-prompt-box'));
    const ta = document.getElementById(targetId);
    if (ta) ta.value = fresh;
    showToast(kind === 'anchor'
      ? `已按【${nm || '角色'}】真实五官体型本地重算内置锚点词并同步锁定！`
      : `已按【${nm || '角色'}】最新特征本地重算生图提示词！`);
    return;
  }
  if (act === 'wd-save-char-meta' || act === 'wd-save-char-meta-mvu') {
    const nm = el.dataset.name || '';
    if (!nm) return;
    const syncMvu = act === 'wd-save-char-meta-mvu';
    const patch = {
      role: document.getElementById('dp-wd-ed-role')?.value ?? undefined,
      body: document.getElementById('dp-wd-ed-body')?.value ?? undefined,
      faceHair: document.getElementById('dp-wd-ed-face')?.value ?? undefined,
      personality: document.getElementById('dp-wd-ed-pers')?.value ?? undefined,
      outfit: document.getElementById('dp-wd-ed-outfit')?.value ?? undefined,
      naiPrompt: document.getElementById('dp-wd-ed-anchor-nai')?.value ?? undefined
    };
    const res = await saveCharacterManualEdits(nm, patch, syncMvu);
    if (patch.naiPrompt && String(patch.naiPrompt).trim()) {
      await syncCharacterNaiEverywhere(nm, patch.naiPrompt, { asOverride: true });
    }
    ui.wdEditChar = false;
    showToast(res.syncedMvu
      ? `已保存【${nm}】角色介绍与内置锚点 NAI 词并同步 MVU！`
      : `已保存【${nm}】角色介绍与内置锚点 NAI 词（全局通用生效）！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-batch-img') {
    const st = loadPhoneState();
    const nm = el.dataset.name || '';
    const missing = (st.wardrobeItems || []).filter(x => !getItemImages(x, nm).length).slice(0, 8);
    if (!missing.length) { showToast(nm ? `【${nm}】的所有服装均已有专属预览图` : '当前所有衣柜服装均已有预览图'); return; }
    const dmg = !!ui.wardrobePreviewWithDamage;
    for (const it of missing) {
      queueImageTask({
        label: `${nm ? `${nm}·` : ''}${it.title.slice(0, 9)}`,
        toastMsg: `【${nm || '角色'} · ${it.title}】专属试穿图`,
        silentToast: true,
        run: () => previewOutfitNai(nm, it.id, dmg)
      });
    }
    showToast(`已为【${nm || '当前角色'}】批量入队 ${missing.length} 套专属试穿图（单轮上限8套）`);
    return;
  }
  if (act === 'wd-img-prev') { switchOutfitImage(el.dataset.id, -1, el.dataset.char || ''); await renderScreen({ force: true }); return; }
  if (act === 'wd-img-next') { switchOutfitImage(el.dataset.id, 1, el.dataset.char || ''); await renderScreen({ force: true }); return; }
  if (act === 'wd-img-cover') { setOutfitCoverImage(el.dataset.id, el.dataset.char || ''); showToast('已设为该角色这套服装的主封面图'); await renderScreen({ force: true }); return; }
  if (act === 'wd-img-del') { removeOutfitActiveImage(el.dataset.id, el.dataset.char || ''); showToast('已移除当前专属试穿图'); await renderScreen({ force: true }); return; }
  if (act === 'wd-equip') {
    const res = await equipOutfitToCharacter(el.dataset.name, el.dataset.id);
    showToast(res.wroteMvu ? `已为【${el.dataset.name}】换上【${res.item.title}】并同步 MVU 外观与衣柜！` : `已为【${el.dataset.name}】换上【${res.item.title}】（档案与正文联动已更新）！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-silk-dmg') {
    await setCharacterSilkDamageMvu(el.dataset.name, Number(el.dataset.lvl));
    showToast(`【${el.dataset.name}】丝袜破损阶段已同步至 MVU！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-clean-mvu') {
    await cleanCharacterAppearanceMvu(el.dataset.name);
    showToast(`【${el.dataset.name}】已完成沐浴补妆与更换全新丝袜！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-random-ejs') {
    const it = await rollEjsOutfitAndEquip(el.dataset.name);
    showToast(`已通过 EJS 抽选【${it.title}】并为【${el.dataset.name || '衣柜'}】穿上！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-add-ejs-outfit') {
    const it = await rollEjsOutfitAndEquip('');
    showToast(`已通过 EJS 抽选新增套装【${it.title}】到衣柜库！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-preview-nai') {
    const charName = el.dataset.name || '';
    const itemId = el.dataset.id;
    const withDamage = !!ui.wardrobePreviewWithDamage;
    queueImageTask({
      label: `${charName || '服装'}·换装预览`,
      toastMsg: `换装 NAI 预览图`,
      run: () => previewOutfitNai(charName, itemId, withDamage)
    });
    return;
  }
  if (act === 'wd-copy-nai') {
    const st = loadPhoneState();
    const it = (st.wardrobeItems || []).find(x => x.id === el.dataset.id);
    const ch = el.dataset.name ? collectUnifiedCharacters().find(c => c.name === el.dataset.name) : null;
    const dmg = ui.wardrobePreviewWithDamage ? Number(readMvuVars().stat_data?.魔导士?.[el.dataset.name]?.外观?.丝袜破损阶段 ?? 0) : 0;
    const prompt = composeOutfitNaiPrompt(ch, it, dmg);
    await handleAction({ dataset: { act: 'copy-text', text: prompt } });
    return;
  }
  if (act === 'wd-api-gen') {
    const req = (document.getElementById('dp-wd-api-req')?.value || '').trim();
    if (!req) { showToast('请先输入想设计的服装款式'); return; }
    await runBusy('正在通过 API 设计暗网高定新套装...', async () => {
      const it = await apiGenerateWardrobeOutfit(req);
      ui.wardrobeTab = 'manage';
      showToast(`定制成功：【${it.title}】已加入衣柜库！`);
    });
    return;
  }
  if (act === 'wd-edit-item') {
    ui.wardrobeEditId = el.dataset.id || '';
    ui.wardrobeDraftForm = null;
    ui.wardrobeDraftImgId = '';
    ui.wardrobeTab = 'edit';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-cancel-edit') {
    ui.wardrobeEditId = '';
    ui.wardrobeDraftForm = null;
    ui.wardrobeDraftImgId = '';
    ui.wardrobeTab = 'manage';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-save-item') {
    const id = document.getElementById('dp-wd-f-id')?.value || ('wd_' + Date.now().toString(36));
    const title = (document.getElementById('dp-wd-f-title')?.value || '').trim();
    if (!title) { showToast('请填写服装名称'); return; }
    const style = document.getElementById('dp-wd-f-style')?.value || '都会系';
    const zone = document.getElementById('dp-wd-f-zone')?.value || '日常';
    const silkType = (document.getElementById('dp-wd-f-silk')?.value || '超薄油亮连裤袜').trim();
    const silkColor = (document.getElementById('dp-wd-f-silkcol')?.value || '纯黑').trim();
    const gloves = (document.getElementById('dp-wd-f-gloves')?.value || '真丝及肘长手套').trim();
    const shoes = (document.getElementById('dp-wd-f-shoes')?.value || '尖头细高跟').trim();
    const panty = (document.getElementById('dp-wd-f-panty')?.value || '半透蕾丝内裤').trim();
    const desc = (document.getElementById('dp-wd-f-desc')?.value || '').trim();
    const rawNai = (document.getElementById('dp-wd-f-nai')?.value || '').trim();
    const naiTags = rawNai ? sanitizeNai45Tags(rawNai) : chineseOutfitToNaiTags(title, `${desc} ${silkColor}${silkType} ${gloves} ${shoes}`, [style]);

    const st = loadPhoneState();
    const list = Array.isArray(st.wardrobeItems) ? [...st.wardrobeItems] : [];
    const idx = list.findIndex(x => x.id === id);
    const prevObj = idx >= 0 ? list[idx] : {};
    const draftImgId = ui.wardrobeDraftImgId || '';
    const draftChar = (document.getElementById('dp-wd-draft-char')?.value || ui.wardrobeTarget || '').trim();
    const prevImgs = Array.isArray(prevObj.imgIds) ? [...prevObj.imgIds] : [];
    const nextCharImgs = (prevObj.charImgs && typeof prevObj.charImgs === 'object') ? { ...prevObj.charImgs } : {};
    if (draftImgId) {
      if (draftChar) {
        const prevSlot = Array.isArray(nextCharImgs[draftChar]?.imgIds) ? [...nextCharImgs[draftChar].imgIds] : [];
        if (!prevSlot.includes(draftImgId)) prevSlot.unshift(draftImgId);
        nextCharImgs[draftChar] = { imgIds: prevSlot, activeImgIdx: 0 };
      } else if (!prevImgs.includes(draftImgId)) {
        prevImgs.unshift(draftImgId);
      }
    }
    const obj = {
      ...prevObj,
      id, title, style, category: zone === '藏品' ? '私密情趣' : '套装', zone,
      top: title, silkType, silkColor, silkTexture: '极薄透肉', gloves, glovesColor: silkColor,
      shoes, heelCm: 10, outer: '无', panty, desc, tags: [style, silkColor + silkType], naiTags,
      charImgs: nextCharImgs,
      imgId: (!draftChar && draftImgId) ? draftImgId : (prevObj.imgId || prevImgs[0] || ''),
      imgIds: prevImgs,
      activeImgIdx: 0
    };
    if (idx >= 0) list[idx] = obj; else list.unshift(obj);
    st.wardrobeItems = list;
    savePhoneState(st);
    if (draftChar) addItemToCharCloset(draftChar, id);
    ui.wardrobeEditId = '';
    ui.wardrobeDraftForm = null;
    ui.wardrobeDraftImgId = '';
    ui.wardrobeTab = 'manage';
    showToast(`已保存【${title}】到衣柜库！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-del-item') {
    const st = loadPhoneState();
    const targetItem = (st.wardrobeItems || []).find(x => x.id === el.dataset.id);
    st.wardrobeItems = (st.wardrobeItems || []).filter(x => x.id !== el.dataset.id);
    savePhoneState(st);
    const mvuCleaned = targetItem?.title ? await removeOutfitFromAllMvuWardrobes(targetItem.title) : 0;
    showToast(mvuCleaned > 0 ? `已从衣柜库及 ${mvuCleaned} 条 MVU 衣柜记录中同步删除` : '已从衣柜库删除该服装');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wd-export-json') {
    const st = loadPhoneState();
    const payload = { format: 'wardrobe-items', version: 1, items: st.wardrobeItems || [] };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sakurain-wardrobe-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('已导出衣柜 JSON 文件');
    return;
  }
  if (act === 'ledger-checkin') {
    const got = await doDailyCheckin();
    showToast(`暗网每日签到成功！领取 +${got} 暗网点`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-clear-pending-events') {
    const st = loadPhoneState(); st.pendingMainEvents = []; savePhoneState(st);
    showToast('已清空待同步正文事件队列');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'dp-repair-mvu-zod') {
    const res = await repairCurrentChatMvuZod();
    showToast(res.fixedCount > 0
      ? `已修复第 #${res.targetIdx} 楼共 ${res.fixedCount} 处 MVU Zod 类型异常，下一轮正文变量将恢复正常更新！`
      : `当前第 #${res.targetIdx} 楼 MVU 变量结构已完全合规，无需修复！`);
    await renderScreen({ force: true });
    return;
  }

  /* --- Multi-Worldbook Workshop & Prominent AI Chat Editor --- */
  if (act === 'wb-tab') { ui.loreTab = el.dataset.val; await renderScreen(); return; }
  if (act === 'wb-set-ctx-count' || act === 'wb-save-ctx-count') {
    const rawVal = act === 'wb-set-ctx-count' ? el.dataset.val : document.getElementById('dp-wb-ctx-count')?.value;
    const n = Math.max(0, Math.min(30, Math.round(Number(rawVal) || 0)));
    const c = loadConfig();
    c.contextMsgCount = n;
    saveConfig(c);
    showToast(`已设定读取最近 ${n} 条酒馆正文上下文`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-set-edit-book') {
    const b = el.dataset.book;
    const c = loadConfig();
    c.editBook = b;
    c.selectedBook = b;
    saveConfig(c);
    clearWorldbookCaches();
    ui.loreTab = 'entries';
    ui.loreEntryLimit = 200;
    showToast(`已切换到《${b}》条目勾选`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-only-book') {
    const b = el.dataset.book;
    const c = loadConfig();
    c.hasConfiguredBooks = true;
    c.selectedBooks = [b];
    c.editBook = b;
    c.selectedBook = b;
    saveConfig(c);
    clearWorldbookCaches();
    showToast(`已独享挂载《${b}》，其他世界书已全部卸载`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-toggle-edit-mount') {
    const b = el.dataset.book;
    const c = loadConfig();
    c.hasConfiguredBooks = true;
    const set = new Set(c.selectedBooks || []);
    const willMount = !set.has(b);
    if (willMount) set.add(b); else set.delete(b);
    c.selectedBooks = [...set];
    saveConfig(c);
    clearWorldbookCaches();
    showToast(willMount ? `已挂载《${b}》` : `已取消挂载《${b}》`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-entry-filter') {
    ui.loreEntryFilter = el.dataset.val || 'all';
    ui.loreEntryLimit = 200;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-entry-more') {
    ui.loreEntryLimit = Number(el.dataset.limit) || 400;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-select-preset' || act === 'wb-select-all' || act === 'wb-select-none') {
    const c = loadConfig();
    const book = c.editBook || c.selectedBook;
    if (!book) return;
    const list = await getBookEntriesList(book);
    if (!c.selectedEntryMap) c.selectedEntryMap = {};
    if (act === 'wb-select-all') c.selectedEntryMap[book] = list.map(x => x.uid);
    else if (act === 'wb-select-none') c.selectedEntryMap[book] = [];
    else c.selectedEntryMap[book] = list.filter(x => isRecommendedCoreComment(x.comment, x.disable)).map(x => x.uid);
    saveConfig(c);
    await renderScreen();
    return;
  }
  if (act === 'wb-chat-send') {
    const inp = document.getElementById('dp-wb-chat-input');
    const txt = (inp?.value || '').trim();
    if (!txt) { showToast('请输入你想让 AI 查询、讨论或修改的内容'); return; }
    if (inp) inp.value = '';
    await runStreamedChat('lorebook', (opts) => apiWorldbookChat(txt, opts));
    return;
  }
  if (act === 'wb-msg-edit') {
    ui.wbEditIdx = Number(el.dataset.idx);
    if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
    else await renderScreen({ force: true });
    const ta = document.getElementById('dp-wb-edit-ta');
    if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    return;
  }
  if (act === 'wb-msg-edit-cancel') {
    ui.wbEditIdx = -1;
    if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
    else await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-msg-edit-save') {
    const idx = Number(el.dataset.idx);
    const ta = document.getElementById('dp-wb-edit-ta');
    const newTxt = (ta?.value || '').trim();
    if (!newTxt) { showToast('修改内容不能为空'); return; }
    ui.wbEditIdx = -1;
    await runStreamedChat('lorebook', (opts) => editAndResendLoreChat(idx, newTxt, opts));
    return;
  }
  if (act === 'wb-msg-resend') {
    const idx = Number(el.dataset.idx);
    await runStreamedChat('lorebook', (opts) => resendLoreChat(idx, opts));
    return;
  }
  if (act === 'wb-msg-regen') {
    const idx = Number(el.dataset.idx);
    await runStreamedChat('lorebook', (opts) => regenLoreChat(idx, opts));
    return;
  }
  if (act === 'wb-msg-copy') {
    const idx = Number(el.dataset.idx);
    const txt = loadPhoneState().loreChatHistory?.[idx]?.text || '';
    await handleAction({ dataset: { act: 'copy-text', text: txt } });
    return;
  }
  if (act === 'wb-msg-del') {
    deleteLoreChatMsg(Number(el.dataset.idx));
    ui.wbEditIdx = -1;
    if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-chat-clear') {
    const st = loadPhoneState(); st.loreChatHistory = []; savePhoneState(st);
    ui.wbEditIdx = -1;
    if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'wb-apply-ops') {
    await runBusy('正在写入世界书并创建撤销快照...', async () => {
      const logs = await applyLoreChatOps(Number(el.dataset.idx));
      showToast(`写入完成：${logs.join('；')}`);
    });
    if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
    return;
  }
  if (act === 'wb-undo') {
    await runBusy('正在恢复上一个世界书快照...', async () => {
      const last = await undoWorldbookChange();
      showToast(`已撤销：《${last.bookName}》${last.summary}`);
    });
    if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
    return;
  }
  if (act === 'wb-export') {
    const c = loadConfig();
    const book = c.editBook || c.selectedBook;
    if (!book) { showToast('未选择编辑目标世界书'); return; }
    await exportBookAsJson(book);
    showToast(`已导出《${book}》JSON`);
    return;
  }

  /* --- Settings Actions --- */
  function persistFishTtsFormInputs() {
    const c = loadConfig();
    const f = { ...DEFAULT_FISH_TTS, ...(c.fishTts || {}) };
    const bindCharEl = document.getElementById('dp-tts-bind-char');
    if (bindCharEl && bindCharEl.value) ui.ttsBindCharName = bindCharEl.value;
    const bindVoiceEl = document.getElementById('dp-tts-bind-voice');
    if (bindVoiceEl) ui.ttsBindVoiceDraft = bindVoiceEl.value.trim();
    const favNoteEl = document.getElementById('dp-tts-fav-note');
    if (favNoteEl) ui.ttsFavNoteDraft = favNoteEl.value;
    const favGenEl = document.getElementById('dp-tts-fav-gender');
    if (favGenEl) ui.ttsFavGenderDraft = favGenEl.value;
    const enEl = document.getElementById('dp-tts-enabled');
    if (enEl) f.enabled = !!enEl.checked;
    const bnEl = document.getElementById('dp-tts-book-name');
    if (bnEl && bnEl.value.trim()) f.voiceBookName = bnEl.value.trim();
    const langEl = document.getElementById('dp-tts-language');
    const apiLangEl = document.getElementById('dp-tts-api-language');
    const pickedLang = apiLangEl?.value || langEl?.value;
    if (pickedLang && ['zh', 'ja', 'en'].includes(pickedLang)) f.language = pickedLang;
    const brEl = document.getElementById('dp-tts-builtin-regex');
    if (brEl) f.builtinRegexEnabled = !!brEl.checked;
    const wxModeEl = document.getElementById('dp-tts-wx-mode');
    if (wxModeEl && ['chip', 'hide', 'raw'].includes(wxModeEl.value)) f.darkmsgDisplayMode = wxModeEl.value;
    const stripEl = document.getElementById('dp-tts-strip-prompt');
    if (stripEl) f.stripPromptTalkEmo = !!stripEl.checked;
    const stripWxEl = document.getElementById('dp-tts-strip-darkmsg');
    if (stripWxEl) f.stripPromptDarkmsg = !!stripWxEl.checked;
    const fqEl = document.getElementById('dp-tts-fallback-quotes');
    if (fqEl) f.fallbackQuotes = !!fqEl.checked;
    const urlEl = document.getElementById('dp-tts-base-url');
    if (urlEl && urlEl.value.trim()) f.baseUrl = urlEl.value.trim();
    const keyEl = document.getElementById('dp-tts-api-key');
    if (keyEl) f.apiKey = keyEl.value.trim();
    const modEl = document.getElementById('dp-tts-model');
    if (modEl && modEl.value.trim()) f.model = modEl.value.trim();
    const pxEl = document.getElementById('dp-tts-proxy-mode');
    if (pxEl && ['auto', 'proxy', 'direct'].includes(pxEl.value)) f.proxyMode = pxEl.value;
    const dvEl = document.getElementById('dp-tts-default-voice');
    if (dvEl) f.defaultVoice = dvEl.value.trim();
    const spEl = document.getElementById('dp-tts-speed');
    if (spEl) f.speed = Math.max(0.5, Math.min(2.0, Number(spEl.value) || 1.0));
    const tmpEl = document.getElementById('dp-tts-temp');
    if (tmpEl) f.temperature = Math.max(0.5, Math.min(1.0, Number(tmpEl.value) || 0.88));
    const blkOnEl = document.getElementById('dp-tts-block-on');
    if (blkOnEl) f.blockEnabled = !!blkOnEl.checked;
    const blkTxtEl = document.getElementById('dp-tts-blocked-names');
    if (blkTxtEl) f.blockedNames = blkTxtEl.value;
    const mufEl = document.getElementById('dp-tts-wechat-muffle');
    if (mufEl) f.wechatMuffle = !!mufEl.checked;
    const cmEl = document.getElementById('dp-tts-cache-mb');
    if (cmEl) f.cacheMaxMB = Math.max(10, Math.min(500, Number(cmEl.value) || 80));
    c.fishTts = f;

    const sp = { ...DEFAULT_STORY_POPUP, ...(c.storyPopup || {}) };
    const spEnEl = document.getElementById('dp-sp-enabled');
    if (spEnEl) sp.enabled = !!spEnEl.checked;
    const spLpEl = document.getElementById('dp-sp-longpress');
    if (spLpEl) sp.longPressMs = Math.max(500, Math.min(2000, Number(spLpEl.value) || 900));
    const spAltEl = document.getElementById('dp-sp-altclick');
    if (spAltEl) sp.altClick = !!spAltEl.checked;
    const spBtnEl = document.getElementById('dp-sp-msgbtn');
    if (spBtnEl) sp.showMsgButton = !!spBtnEl.checked;
    sp.ver = 2;
    c.storyPopup = sp;

    saveConfig(c);
    refreshMessageQuickButtons();
    return c;
  }

  if (act === 'open-tts-settings') {
    ui.open = true;
    ui.app = 'settings';
    ui.setTab = 'tts';
    await refreshTtsUiMeta();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-tab') {
    ui.setTab = el.dataset.tab;
    if (ui.setTab === 'tts') await refreshTtsUiMeta();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-save-cfg') {
    persistFishTtsFormInputs();
    scheduleChatTtsInlineRefresh();
    await refreshTtsUiMeta();
    showToast('已保存 Fish Audio 语音设置');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-mount-wb') {
    persistFishTtsFormInputs();
    const f = loadConfig().fishTts || DEFAULT_FISH_TTS;
    await runBusy(`正在创建并挂载独立语音世界书《${f.voiceBookName}》...`, async () => {
      const res = await installOrMountVoiceWorldbook(f.voiceBookName, f.language);
      await refreshTtsUiMeta();
      showToast(`已创建并挂载独立语音世界书《${res.bookName}》（${res.language.toUpperCase()}）`);
    });
    return;
  }
  if (act === 'tts-unmount-wb') {
    persistFishTtsFormInputs();
    const f = loadConfig().fishTts || DEFAULT_FISH_TTS;
    await runBusy(`正在从全局卸下语音世界书《${f.voiceBookName}》...`, async () => {
      await unmountVoiceWorldbook(f.voiceBookName);
      await refreshTtsUiMeta();
      showToast(`已从全局世界书卸下《${f.voiceBookName}》`);
    });
    return;
  }
  if (act === 'tts-install-regex') {
    try {
      const cnt = await installAllBuiltinStRegexes();
      showToast(`已同步全套 ${cnt} 条内置正则到酒馆（语音 Talk-Emo + 微信 darkmsg/wechat + 同步标记；不依赖酒馆正则也已原生生效）`);
    } catch (e) {
      showToast(e?.message || String(e), true);
    }
    return;
  }
  if (act === 'tts-preview-default') {
    persistFishTtsFormInputs();
    syncTtsSettingsPlayControls();
    try {
      await previewFishVoice({});
    } catch (e) {
      showToast(e?.message || String(e), true);
    }
    syncTtsSettingsPlayControls();
    return;
  }
  if (act === 'tts-stop') {
    stopTtsPlayback();
    syncTtsSettingsPlayControls();
    return;
  }
  async function runFetchFishVoiceModels() {
    persistFishTtsFormInputs();
    const lang = document.getElementById('dp-tts-search-lang')?.value || ui.ttsModelSearchLang || 'zh';
    const tag = document.getElementById('dp-tts-search-tag')?.value ?? ui.ttsModelSearchTag ?? '';
    const gender = document.getElementById('dp-tts-search-gender')?.value || ui.ttsModelSearchGender || 'all';
    const sortBy = document.getElementById('dp-tts-search-sort')?.value || ui.ttsModelSearchSort || 'task_count';
    const nativeEl = document.getElementById('dp-tts-search-native');
    const nativeOnly = nativeEl ? !!nativeEl.checked : (ui.ttsModelNativeOnly !== false);
    const selfEl = document.getElementById('dp-tts-search-self');
    const selfOnly = selfEl ? !!selfEl.checked : !!ui.ttsModelSelfOnly;
    ui.ttsModelSearchLang = lang;
    ui.ttsModelSearchTag = tag;
    ui.ttsModelSearchGender = gender;
    ui.ttsModelSearchSort = sortBy;
    ui.ttsModelNativeOnly = nativeOnly;
    ui.ttsModelSelfOnly = selfOnly;
    await runBusy('正在从 Fish Audio 检索高质音色库...', async () => {
      const seen = new Map();
      let apiPage = 1;
      const res = await fetchFishVoiceModels({ language: lang, tag, gender, sortBy, nativeOnly, selfOnly, page: apiPage, pageSize: 100 });
      for (const it of (res.items || [])) seen.set(it.id, it);
      let hasMore = !!res.hasMore;
      const total = Number(res.total) || seen.size;
      if (seen.size < 30 && hasMore) {
        apiPage = 2;
        const res2 = await fetchFishVoiceModels({ language: lang, tag, gender, sortBy, nativeOnly, selfOnly, page: apiPage, pageSize: 100 });
        for (const it of (res2.items || [])) if (!seen.has(it.id)) seen.set(it.id, it);
        hasMore = !!res2.hasMore;
      }
      ui.ttsFetchedModels = [...seen.values()];
      ui.ttsFetchedTotal = total;
      ui.ttsFetchedApiPage = apiPage;
      ui.ttsFetchedHasMore = hasMore;
      ui.ttsModelPage = 1;
      showToast(`已拉取 ${ui.ttsFetchedModels.length} 个 Fish 音色（每页显示 10 条，支持翻页）`);
    });
  }

  if (act === 'tts-fetch-models') {
    await runFetchFishVoiceModels();
    return;
  }
  if (act === 'tts-models-prev') {
    ui.ttsModelPage = Math.max(1, (Number(ui.ttsModelPage) || 1) - 1);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-models-next') {
    ui.ttsModelPage = (Number(ui.ttsModelPage) || 1) + 1;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-models-more') {
    persistFishTtsFormInputs();
    const lang = ui.ttsModelSearchLang ?? 'zh';
    const tag = ui.ttsModelSearchTag ?? '';
    const gender = ui.ttsModelSearchGender ?? 'all';
    const sortBy = ui.ttsModelSearchSort ?? 'task_count';
    const nativeOnly = ui.ttsModelNativeOnly !== false;
    const selfOnly = !!ui.ttsModelSelfOnly;
    const nextApiPage = (Number(ui.ttsFetchedApiPage) || 1) + 1;
    await runBusy(`正在加载第 ${nextApiPage} 批 Fish 音色...`, async () => {
      const res = await fetchFishVoiceModels({ language: lang, tag, gender, sortBy, nativeOnly, selfOnly, page: nextApiPage, pageSize: 100 });
      const existing = Array.isArray(ui.ttsFetchedModels) ? ui.ttsFetchedModels : [];
      const seen = new Map(existing.map(x => [x.id, x]));
      let added = 0;
      for (const it of (res.items || [])) {
        if (!seen.has(it.id)) { seen.set(it.id, it); added++; }
      }
      ui.ttsFetchedModels = [...seen.values()];
      ui.ttsFetchedApiPage = nextApiPage;
      ui.ttsFetchedHasMore = !!res.hasMore && (res.items || []).length > 0;
      if (res.total) ui.ttsFetchedTotal = res.total;
      showToast(added > 0 ? `新增 ${added} 个音色（累计 ${ui.ttsFetchedModels.length} 个）` : '已无更多不重复音色');
    });
    return;
  }
  if (act === 'tts-play-sample') {
    persistFishTtsFormInputs();
    const sampleUrl = el.dataset.url || '';
    const vid = el.dataset.vid || '';
    syncTtsSettingsPlayControls();
    try {
      await playVoiceSampleAudio(sampleUrl, `sample:${vid}`);
    } catch (e) {
      showToast(e?.message || String(e), true);
    }
    syncTtsSettingsPlayControls();
    return;
  }
  if (act === 'tts-preview-model') {
    persistFishTtsFormInputs();
    const vid = el.dataset.vid || '';
    syncTtsSettingsPlayControls();
    try {
      await previewFishVoice({ voiceId: vid });
    } catch (e) {
      showToast(e?.message || String(e), true);
    }
    syncTtsSettingsPlayControls();
    return;
  }
  if (act === 'tts-toggle-fav') {
    const vid = (el.dataset.vid || '').trim();
    if (!vid) return;
    const c = persistFishTtsFormInputs();
    const favs = Array.isArray(c.fishTts.favoriteVoices) ? [...c.fishTts.favoriteVoices] : [];
    const idx = favs.findIndex(v => v.id === vid);
    if (idx >= 0) {
      const removed = favs.splice(idx, 1)[0];
      c.fishTts.favoriteVoices = favs;
      saveConfig(c);
      showToast(`已从收藏库移除「${removed?.title || vid}」`);
    } else {
      const found = (Array.isArray(ui.ttsFetchedModels) ? ui.ttsFetchedModels : []).find(m => m.id === vid);
      favs.unshift({
        id: vid,
        title: found?.title || vid,
        gender: found?.gender || 'unknown',
        languages: found?.languages || '',
        tags: Array.isArray(found?.tags) ? found.tags.slice(0, 6) : [],
        author: found?.author || '',
        sampleAudio: found?.sampleAudio || '',
        description: found?.description || '',
        savedAt: Date.now()
      });
      c.fishTts.favoriteVoices = favs;
      saveConfig(c);
      showToast(`已收藏音色「${found?.title || vid}」到我的音色库！`);
    }
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-add-manual-fav') {
    const c = persistFishTtsFormInputs();
    const vid = (document.getElementById('dp-tts-bind-voice')?.value || ui.ttsBindVoiceDraft || document.getElementById('dp-tts-default-voice')?.value || '').trim();
    if (!vid) { showToast('请先在上方输入框填入 Fish 音色 ID 再收藏'); return; }
    const note = (document.getElementById('dp-tts-fav-note')?.value || '').trim();
    const genderVal = document.getElementById('dp-tts-fav-gender')?.value || 'unknown';
    const found = (Array.isArray(ui.ttsFetchedModels) ? ui.ttsFetchedModels : []).find(m => m.id === vid);
    const favs = Array.isArray(c.fishTts.favoriteVoices) ? [...c.fishTts.favoriteVoices] : [];
    const existingIdx = favs.findIndex(v => v.id === vid);
    const entry = {
      id: vid,
      title: note || found?.title || `${ui.ttsBindCharName ? `${ui.ttsBindCharName}备选 · ` : ''}${vid.slice(0, 12)}`,
      gender: found?.gender && found.gender !== 'unknown' ? found.gender : genderVal,
      languages: found?.languages || c.fishTts.language || 'zh',
      tags: Array.isArray(found?.tags) ? found.tags.slice(0, 6) : [],
      author: found?.author || '',
      sampleAudio: found?.sampleAudio || '',
      description: found?.description || '',
      savedAt: Date.now()
    };
    if (existingIdx >= 0) favs[existingIdx] = { ...favs[existingIdx], ...entry };
    else favs.unshift(entry);
    c.fishTts.favoriteVoices = favs;
    saveConfig(c);
    ui.ttsFavNoteDraft = '';
    showToast(`已收藏音色「${entry.title}」到我的音色库！`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-remove-fav') {
    const vid = (el.dataset.vid || '').trim();
    if (!vid) return;
    const c = persistFishTtsFormInputs();
    c.fishTts.favoriteVoices = (c.fishTts.favoriteVoices || []).filter(v => v.id !== vid);
    saveConfig(c);
    showToast('已取消收藏该音色');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-fav-filter') {
    persistFishTtsFormInputs();
    ui.ttsFavFilter = el.dataset.val || 'all';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-pick-voice-default') {
    const vid = el.dataset.vid || '';
    const c = persistFishTtsFormInputs();
    c.fishTts.defaultVoice = vid;
    saveConfig(c);
    showToast(`已设为默认 Fish 音色：${vid}`);
    await renderScreen({ force: true });
    return;
  }
      if (act === 'tts-pick-voice-char') {
    const vid = el.dataset.vid || '';
    const charName = document.getElementById('dp-tts-bind-char')?.value || ui.ttsBindCharName || '';
    if (!charName) { showToast('请先在上方选择要绑定的角色'); return; }
    const c = persistFishTtsFormInputs();
    c.fishTts.voices = { ...(c.fishTts.voices || {}), [charName]: vid };
    saveConfig(c);
    ui.ttsBindCharName = charName;
    ui.ttsBindVoiceDraft = vid;
    showToast(`已将音色绑定给【${charName}】`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-bind-char-voice') {
    const charName = document.getElementById('dp-tts-bind-char')?.value || ui.ttsBindCharName || '';
    const vid = (document.getElementById('dp-tts-bind-voice')?.value || '').trim();
    if (!charName) { showToast('请先选择角色'); return; }
    if (!vid) { showToast('请输入 Fish 音色 ID'); return; }
    const c = persistFishTtsFormInputs();
    c.fishTts.voices = { ...(c.fishTts.voices || {}), [charName]: vid };
    saveConfig(c);
    ui.ttsBindCharName = charName;
    ui.ttsBindVoiceDraft = vid;
    showToast(`已绑定【${charName}】音色：${vid}`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-unbind-char-voice') {
    const charName = el.dataset.name || document.getElementById('dp-tts-bind-char')?.value || ui.ttsBindCharName || '';
    if (!charName) return;
    const c = persistFishTtsFormInputs();
    const voices = { ...(c.fishTts.voices || {}) };
    delete voices[charName];
    c.fishTts.voices = voices;
    saveConfig(c);
    if (ui.ttsBindCharName === charName || !el.dataset.name) ui.ttsBindVoiceDraft = '';
    showToast(`已清除【${charName}】的独立音色绑定`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'tts-preview-char') {
    persistFishTtsFormInputs();
    const charName = el.dataset.name || document.getElementById('dp-tts-bind-char')?.value || ui.ttsBindCharName || '';
    if (charName) ui.ttsBindCharName = charName;
    const inputVid = (document.getElementById('dp-tts-bind-voice')?.value || '').trim();
    if (!el.dataset.vid && inputVid) ui.ttsBindVoiceDraft = inputVid;
    const vid = el.dataset.vid || inputVid || resolveVoiceForSpeaker(charName);
    syncTtsSettingsPlayControls();
    try {
      await previewFishVoice({ voiceId: vid, speaker: charName });
    } catch (e) {
      showToast(e?.message || String(e), true);
    }
    syncTtsSettingsPlayControls();
    return;
  }
  if (act === 'tts-clear-cache') {
    await clearTtsAudioCache();
    await refreshTtsUiMeta();
    showToast('已清空本地 Fish Audio 语音缓存');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-save-fish-voice') {
    const nm = el.dataset.name || '';
    const vid = (document.getElementById('dp-char-fish-vid')?.value || '').trim();
    if (!nm) return;
    const c = loadConfig();
    const f = { ...DEFAULT_FISH_TTS, ...(c.fishTts || {}) };
    const voices = { ...(f.voices || {}) };
    if (vid) voices[nm] = vid;
    else delete voices[nm];
    f.voices = voices;
    c.fishTts = f;
    saveConfig(c);
    showToast(vid ? `已绑定【${nm}】Fish 音色：${vid}` : `已清除【${nm}】专属音色（将沿用默认音色）`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'archive-test-fish-voice') {
    const nm = el.dataset.name || '';
    const inputVid = (document.getElementById('dp-char-fish-vid')?.value || '').trim();
    const vid = inputVid || resolveVoiceForSpeaker(nm);
    try {
      await previewFishVoice({ voiceId: vid, speaker: nm });
    } catch (e) {
      showToast(e?.message || String(e), true);
    }
    return;
  }
  if (act === 'chat-play-voice') {
    const target = el.dataset.target || ui.activeChatTarget || '';
    const midx = Number(el.dataset.midx);
    if (!target || !Number.isFinite(midx)) return;
    const st = loadPhoneState();
    const msgs = st.chats?.[target] || [];
    const m = msgs[midx];
    if (!m || !m.text) { showToast('此条语音没有可合成的台词文本'); return; }
    const isMe = m.from === 'me' || m.role === 'user';
    const speaker = isMe ? '' : target;
    try {
      await playSingleTtsLine({
        uiKey: `wc:${target}:${midx}`,
        text: m.text,
        speaker,
        muffle: true
      });
    } catch (e) {
      showToast(`微信语音播放失败：${e?.message || e}`, true);
    }
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-api-mode') { const c = loadConfig(); c.apiMode = el.dataset.mode; saveConfig(c); await renderScreen({ force: true }); return; }
  function persistApiFormInputs() {
    const urlEl = document.getElementById('dp-api-url');
    const keyEl = document.getElementById('dp-api-key');
    const modEl = document.getElementById('dp-api-model');
    if (!urlEl && !keyEl && !modEl) return loadConfig();
    const c = loadConfig();
    if (urlEl) c.apiUrl = (urlEl.value || '').trim();
    if (keyEl) c.apiKey = (keyEl.value || '').trim();
    if (modEl) c.apiModel = (modEl.value || '').trim();
    const tmpEl = document.getElementById('dp-api-temp');
    if (tmpEl && tmpEl.value !== '') c.temperature = Number(tmpEl.value) || 0.85;
    const maxEl = document.getElementById('dp-api-max');
    if (maxEl && maxEl.value !== '') c.maxTokens = Number(maxEl.value) || 3200;
    const ppEl = document.getElementById('dp-api-postproc');
    if (ppEl) c.msgPostProc = ppEl.value || 'auto';
    const stEl = document.getElementById('dp-api-stream');
    if (stEl) c.useStream = !!stEl.checked;
    const rawEl = document.getElementById('dp-api-rawurl');
    if (rawEl) c.rawUrlMode = !!rawEl.checked;
    saveConfig(c);
    return c;
  }

  if (act === 'set-save-api-profile') {
    persistApiFormInputs();
    const c = loadConfig();
    const nm = (document.getElementById('dp-api-profile-name')?.value || '').trim() || (c.apiModel ? c.apiModel.slice(0, 18) : '自定义档位');
    const rec = upsertApiProfile(nm, c);
    showToast(`已保存并切换至 API 档位「${rec.name}」`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-apply-api-profile') {
    const hit = applyApiProfile(el.dataset.id);
    if (hit) showToast(`已秒切 API 档位：${hit.name}（${hit.apiModel || hit.apiMode}）`);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-del-api-profile') {
    deleteApiProfile(el.dataset.id);
    showToast('已删除该 API 配置档位');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-save-api') {
    persistApiFormInputs();
    showToast('浏览器直连 API 配置已保存');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'set-fetch-models') {
    // Persist user's typed URL / Key / rawUrl BEFORE runBusy triggers re-render so inputs NEVER get wiped!
    const c = persistApiFormInputs();
    await runBusy('浏览器直连拉取模型列表中...', async () => {
      ui.fetchedModels = await fetchModelsSafe(c.apiUrl, c.apiKey, c.rawUrlMode);
      showToast(`成功拉取 ${ui.fetchedModels.length} 个模型（已自动保留填写的 API 地址与密钥）`);
    });
    return;
  }
  if (act === 'set-test-api') {
    persistApiFormInputs();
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
    showToast('NAI v4.5 / 智绘姬配置已保存');
    return;
  }
  if (act === 'set-save-race-weights') {
    const c = loadConfig();
    const next = { ...(c.raceWeights || DEFAULT_RACE_NAI_WEIGHTS) };
    document.querySelectorAll('.dp-race-weight-inp').forEach(inp => {
      const k = inp.dataset.raceKey;
      if (k) next[k] = sanitizeNai45Tags(inp.value || DEFAULT_RACE_NAI_WEIGHTS[k] || '');
    });
    c.raceWeights = next;
    saveConfig(c);
    showToast('各人种 NAI4.5 权重预设已保存');
    await renderScreen();
    return;
  }
  if (act === 'set-reset-race-weights') {
    const c = loadConfig();
    c.raceWeights = { ...DEFAULT_RACE_NAI_WEIGHTS };
    saveConfig(c);
    showToast('已恢复默认人种作画权重');
    await renderScreen();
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
  if (act === 'set-jb-mode') {
    const c = loadConfig();
    c.jbMode = el.dataset.val || 'builtin';
    saveConfig(c);
    showToast(c.jbMode === 'off' ? '已关闭内置破限' : (c.jbMode === 'custom' ? '已切换为自定义头尾破限' : '已开启内置分层破限'));
    await renderScreen();
    return;
  }
  if (act === 'set-save-jb') {
    const c = loadConfig();
    c.jbHead = (document.getElementById('dp-jb-head')?.value || '').trim() || DEFAULT_JB_HEAD;
    c.jbTail = (document.getElementById('dp-jb-tail')?.value || '').trim() || DEFAULT_JB_TAIL;
    saveConfig(c);
    showToast('自定义分层破限已保存');
    return;
  }
  if (act === 'set-reset-jb') {
    const c = loadConfig();
    c.jbHead = DEFAULT_JB_HEAD;
    c.jbTail = DEFAULT_JB_TAIL;
    saveConfig(c);
    showToast('已恢复默认分层破限词');
    await renderScreen();
    return;
  }
  /* --- Comic Studio & Vertical Reader Actions --- */
  if (act === 'deduce-to-comic') {
    try {
      const mode = el.dataset.mode || getDeduceConfig().mode;
      const idx = Number(el.dataset.idx || 0);
      const res = importDeduceStageToComic(mode, idx);
      ui.comicReturnApp = 'deduce';
      ui.comicReturnFsMode = ui.fsChatMode === 'deduce' ? 'deduce' : '';
      if (ui.fsChatMode) {
        ui.fsChatMode = '';
        await renderFullscreenOverlay();
      }
      ui.app = 'comic';
      ui.comicTab = 'create';
      ui.open = true;
      showToast(`已导入「${res.stageName}」至暗网漫画${res.detected.length ? `（已锁定角色：${res.detected.join('、')}）` : ''}`);
      await renderScreen({ force: true });
    } catch (e) {
      showToast(e?.message || String(e));
    }
    return;
  }
  if (act === 'comic-return-upper') {
    const targetApp = ui.comicReturnApp || 'deduce';
    const restoreFs = ui.comicReturnFsMode || '';
    ui.comicReturnApp = '';
    ui.comicReturnFsMode = '';
    ui.app = targetApp;
    await renderScreen({ force: true });
    if (restoreFs) {
      ui.fsChatMode = restoreFs;
      await renderFullscreenOverlay();
    }
    return;
  }
  if (act === 'comic-tab') {
    ui.comicTab = el.dataset.val || 'create';
    ui.comicConfirmDelEp = '';
    ui.comicConfirmDelPage = '';
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-toggle-cfg') {
    ui.comicCfgOpen = !ui.comicCfgOpen;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-load-chat') {
    try {
      await preloadWorldbookCharacters();
      const r = loadRecentChatIntoComicDraft();
      ui.comicPickedFloors = [...(r.floors || [])];
      showToast(`已读取最新 ${r.count} 轮完整 AI 正文（共 ${r.totalChars} 字，已过滤用户输入与思维链）${r.detected.length ? ` · 识别角色：${r.detected.join('、')}` : ''}`);
      await renderScreen({ force: true });
    } catch (e) {
      showToast(e?.message || String(e));
    }
    return;
  }
  if (act === 'comic-toggle-turn-picker') {
    ui.comicTurnPickerOpen = !ui.comicTurnPickerOpen;
    if (ui.comicTurnPickerOpen && !Array.isArray(ui.comicPickedFloors)) {
      const d = getComicDraft();
      if (d.selectedAiFloors && d.selectedAiFloors.length) ui.comicPickedFloors = [...d.selectedAiFloors];
      else {
        const all = listAvailableAiStoryTurns();
        ui.comicPickedFloors = all.slice(-d.ctxCount).map(x => x.floor);
      }
    }
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-pick-recent') {
    const n = Math.max(0, Math.floor(Number(el.dataset.val) || 0));
    if (n === 0) ui.comicPickedFloors = [];
    else ui.comicPickedFloors = listAvailableAiStoryTurns().slice(-n).map(x => x.floor);
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-import-selected-turns') {
    try {
      await preloadWorldbookCharacters();
      const floors = Array.isArray(ui.comicPickedFloors) ? ui.comicPickedFloors : getComicDraft().selectedAiFloors;
      const r = loadSelectedAiTurnsIntoComicDraft(floors);
      ui.comicTurnPickerOpen = false;
      showToast(`已导入所选 ${r.count} 轮（#${r.floors.join(',#')}楼 · ${r.totalChars}字）纯净 AI 正文${r.detected.length ? ` · 识别角色：${r.detected.join('、')}` : ''}`);
      await renderScreen({ force: true });
    } catch (e) {
      showToast(e?.message || String(e));
    }
    return;
  }
  if (act === 'comic-switch-set') {
    const epId = el.dataset.id || '';
    const presetKey = el.dataset.key || '';
    if (epId && presetKey) {
      const n = switchEpisodePresetSet(epId, presetKey);
      ui.comicConfirmDelEp = ''; ui.comicConfirmDelPage = ''; ui.comicConfirmDelVar = '';
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
      showToast(`已一键切换为该套预设（同步切换 ${n} 页，保留阅读位置）`);
    }
    return;
  }
  if (act === 'comic-step-var') {
    const epId = el.dataset.id || '';
    const idx = Number(el.dataset.idx || 0);
    const delta = Number(el.dataset.delta || 1);
    const hit = stepPageVariant(epId, idx, delta);
    ui.comicConfirmDelVar = '';
    if (hit) {
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'comic-delete-var') {
    const epId = el.dataset.id || '';
    const idx = Number(el.dataset.idx || 0);
    const st = loadPhoneState();
    const ep = (st.comicEpisodes || []).find(x => x && x.id === epId);
    const pg = ep && ep.pages && ep.pages[idx];
    if (!pg) return;
    const varIdx = Number(pg.activeVarIdx) || 0;
    const key = epId + ':' + idx + ':' + varIdx;
    if (ui.comicConfirmDelVar !== key) {
      armComicDeleteConfirm('var', key);
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
      showToast('再点一次确认仅删除当前这一张版本图');
      return;
    }
    ui.comicConfirmDelVar = '';
    const r = await deleteComicVariant(epId, idx, varIdx);
    showToast(r.remaining > 0 ? `已删除该版本图，剩余 ${r.remaining} 版` : '已删除该页图片');
    if (ui.comicReaderEpId) await renderComicReaderOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-set-pages') {
    const n = Math.max(1, Math.floor(Number(el.dataset.val) || 1));
    saveComicDraft({ pages: n });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-clear-script') {
    saveComicDraft({ script: '' });
    showToast('已清空漫画台本');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-toggle-char') {
    const nm = String(el.dataset.name || '').trim();
    if (!nm) return;
    const draft = getComicDraft();
    const scriptEl = document.getElementById('dp-comic-script');
    const curScript = scriptEl ? (scriptEl.value || '') : draft.script;
    const allChars = collectUnifiedCharacters();
    const { matchedList, effectiveSet } = resolveEffectiveComicLockChars(draft, allChars, curScript);
    const matchedSet = new Set(matchedList);
    const selSet = new Set(draft.selectedChars || []);
    const exclSet = new Set(draft.excludedChars || []);
    if (effectiveSet.has(nm)) {
      // Currently locked -> unlock & exclude (so even script-mentioned chars disappear from previewLocks!)
      selSet.delete(nm);
      if (matchedSet.has(nm)) exclSet.add(nm);
    } else {
      // Currently unlocked -> lock & un-exclude
      exclSet.delete(nm);
      selSet.add(nm);
    }
    saveComicDraft({ script: curScript, selectedChars: [...selSet], excludedChars: [...exclSet] });
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-sync-matched-chars') {
    await preloadWorldbookCharacters();
    const scriptEl = document.getElementById('dp-comic-script');
    const curScript = scriptEl ? (scriptEl.value || '') : getComicDraft().script;
    const hits = matchComicCharsInText(collectUnifiedCharacters(), curScript).slice(0, 16);
    saveComicDraft({ script: curScript, selectedChars: hits, excludedChars: [] });
    showToast(hits.length ? `已锁定台本正文中提及的 ${hits.length} 位角色：${hits.join('、')}` : '当前台本暂未匹配到档案馆角色');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-clear-chars') {
    const scriptEl = document.getElementById('dp-comic-script');
    const curScript = scriptEl ? (scriptEl.value || '') : getComicDraft().script;
    const hits = matchComicCharsInText(collectUnifiedCharacters(), curScript);
    saveComicDraft({ script: curScript, selectedChars: [], excludedChars: hits });
    showToast('已全部取消定妆锁角色（不会再锁定任何角色）');
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-plan-only' || act === 'comic-plan-and-draw') {
    const autoImage = act === 'comic-plan-and-draw';
    // Sync live DOM values before runBusy re-renders so mobile edits are never lost
    const scriptEl = document.getElementById('dp-comic-script');
    const pagesEl = document.getElementById('dp-comic-pages-inp');
    const ctxEl = document.getElementById('dp-comic-ctx-inp');
    const syncPatch = {};
    if (scriptEl) syncPatch.script = scriptEl.value || '';
    if (pagesEl && Number(pagesEl.value) >= 1) syncPatch.pages = Math.floor(Number(pagesEl.value));
    if (ctxEl && Number(ctxEl.value) >= 1) syncPatch.ctxCount = Math.floor(Number(ctxEl.value));
    if (Object.keys(syncPatch).length) saveComicDraft(syncPatch);

    ui.comicErrorText = '';
    ui.comicStatusText = '正在准备发送分镜规划 API 请求...';
    const updateComicLiveBox = (msg) => {
      ui.comicStatusText = msg;
      const box = document.getElementById('dp-comic-live-box');
      if (box) {
        box.style.display = 'block';
        box.innerHTML = `<div class="dp-kv" style="border-color:rgba(86,204,242,0.5);color:#bae6fd;font-size:11.5px;padding:7px 9px">${ico('pulse')} ${esc(msg)}</div>`;
      }
      const pill = document.getElementById('dp-notch-pill');
      if (pill && ui.busy) pill.textContent = msg.slice(0, 26);
    };
    await runBusy(autoImage ? 'AI 正在规划 NovelAI V5 漫画分镜并排队制图...' : 'AI 正在规划 NovelAI V5 漫画分镜提示词...', async () => {
      try {
        const ep = await apiGenerateComicPlan({ autoImage, onProgress: updateComicLiveBox });
        ui.comicTab = 'create';
        ui.comicEditPageIdx = -1;
        ui.comicStatusText = '';
        ui.comicErrorText = '';
        showToast(autoImage ? `已生成《${ep.title}》（${ep.pages.length}页），已送入智绘姬队列制图！` : `已规划《${ep.title}》（${ep.pages.length}页分镜），可微调提示词或点击出图`);
      } catch (err) {
        ui.comicStatusText = '';
        ui.comicErrorText = err?.message || String(err);
        throw err;
      }
    });
    return;
  }
  if (act === 'comic-select-ep') {
    const epId = el.dataset.id || '';
    if (epId) {
      saveComicDraft({ activeEpisodeId: epId });
      ui.comicTab = 'create';
      ui.comicEditPageIdx = -1;
      await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'comic-recompile-ep') {
    const epId = el.dataset.id || '';
    if (recompileComicEpisode(epId)) {
      showToast('已按当前画风与 NAI V5 编译模式重新编译全部页面提示词');
      await renderScreen({ force: true });
    }
    return;
  }
  if (act === 'comic-export-zip') {
    const epId = el.dataset.id || '';
    await runBusy('正在打包本话漫画为 ZIP...', async () => {
      const r = await exportComicEpisodeZip(epId);
      showToast(`已打包导出 ${r.count} 页漫画：${r.filename}`);
    });
    return;
  }
  if (act === 'comic-export-long') {
    const epId = el.dataset.id || '';
    await runBusy('正在合成垂直条漫长图...', async () => {
      const r = await exportComicEpisodeLongPng(epId);
      showToast(`已合成 ${r.count} 页条漫长图：${r.filename}`);
    });
    return;
  }
  if (act === 'comic-toggle-edit-page') {
    const idx = Number(el.dataset.idx);
    ui.comicEditPageIdx = ui.comicEditPageIdx === idx ? -1 : idx;
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-draw-page') {
    const epId = el.dataset.id || '';
    const idx = Number(el.dataset.idx || 0);
    try {
      generateComicPageImage(epId, idx).catch((err) => showToast(err?.message || '漫画制图失败'));
      showToast(`已将第 ${idx + 1} 页加入智绘姬生图队列`);
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
    } catch (e) {
      showToast(e?.message || String(e));
    }
    return;
  }
  if (act === 'comic-draw-all') {
    const epId = el.dataset.id || '';
    const presetLabel = resolveCurrentComicPresetMeta().presetLabel;
    const n = generateAllComicImages(epId, false);
    if (n > 0) {
      showToast(`已按「${presetLabel}」将 ${n} 页全部加入智绘姬队列（将保留旧版套图不覆盖）`);
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
    } else {
      showToast('当前没有可绘制的漫画面页');
    }
    return;
  }
  if (act === 'comic-open-reader') {
    const epId = el.dataset.id || '';
    const pgIdx = el.dataset.page != null ? Number(el.dataset.page) : -1;
    if (!epId) return;
    ui.comicReaderEpId = epId;
    ui.comicConfirmDelEp = '';
    ui.comicConfirmDelPage = '';
    await renderComicReaderOverlay(pgIdx);
    return;
  }
  if (act === 'comic-close-reader') {
    ui.comicReaderEpId = '';
    ui.comicConfirmDelEp = '';
    ui.comicConfirmDelPage = '';
    await renderComicReaderOverlay();
    if (ui.open) await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-reader-top') {
    const sc = document.getElementById('dp-cr-scroll');
    if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (act === 'comic-zoom-page') {
    const epId = el.dataset.id || '';
    const idx = Number(el.dataset.idx || 0);
    const st = loadPhoneState();
    const ep = (st.comicEpisodes || []).find(x => x && x.id === epId);
    const pg = ep && ep.pages && ep.pages[idx];
    if (!pg || !pg.imgId) { showToast('该页尚未出图'); return; }
    await openDarkPhoneLightbox({ dataset: { gallery: 'comic', epId, imgId: pg.imgId, idx: String(idx) } });
    return;
  }
  if (act === 'comic-delete-page') {
    const epId = el.dataset.id || '';
    const idx = Number(el.dataset.idx || 0);
    const key = epId + ':' + idx;
    if (ui.comicConfirmDelPage !== key) {
      armComicDeleteConfirm('page', key);
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
      showToast('再点一次确认删除该页漫画及图片');
      return;
    }
    ui.comicConfirmDelPage = '';
    const r = await deleteComicPage(epId, idx);
    if (r.removedEpisode && ui.comicReaderEpId === epId) ui.comicReaderEpId = '';
    if (ui.comicEditPageIdx === idx) ui.comicEditPageIdx = -1;
    showToast(r.removedEpisode ? '已删除最后一页并移除该话' : `已删除第 ${idx + 1} 页漫画`);
    await renderComicReaderOverlay();
    await renderScreen({ force: true });
    return;
  }
  if (act === 'comic-delete-ep' || act === 'comic-delete-ep-reader') {
    const epId = el.dataset.id || '';
    if (!epId) return;
    if (ui.comicConfirmDelEp !== epId) {
      armComicDeleteConfirm('ep', epId);
      if (ui.comicReaderEpId) await renderComicReaderOverlay();
      await renderScreen({ force: true });
      showToast('再点一次确认删除整话漫画及全部图片');
      return;
    }
    ui.comicConfirmDelEp = '';
    await deleteComicEpisode(epId);
    if (ui.comicReaderEpId === epId) ui.comicReaderEpId = '';
    showToast('已删除整话漫画并清理关联图片');
    await renderComicReaderOverlay();
    await renderScreen({ force: true });
    return;
  }

  if (act === 'dp-export-all' || act === 'dp-export-all-imgs') {
    const withImgs = act === 'dp-export-all-imgs';
    await runBusy(withImgs ? '正在打包全量备份（含相册图片）...' : '正在导出轻量全量备份...', async () => {
      const payload = await buildFullBackupPayload(withImgs);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sakurain_darkphone_v3_backup${withImgs ? '_full' : ''}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(withImgs ? `已导出完整备份（含 ${payload.galleryImages?.length || 0} 张相册原图，已脱敏 Key）` : '已导出轻量全量备份（已脱敏 API Key）');
    });
    return;
  }
}

function makeDraggable(el, onClickFallback, savePos = false) {
  if (!el) return;
  let dragging = false, moved = false, lastDragAt = 0, sx = 0, sy = 0, ox = 0, oy = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.closest && e.target.closest('button, input, select')) return;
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

function renderGuideHud() {
  if (!document.body) return;
  const st = loadPhoneState();
  const guide = st.deduceGuide;
  let hud = document.getElementById('dp-guide-hud');
  if (!guide || !guide.active || !Array.isArray(guide.stages) || !guide.stages.length) {
    if (hud) hud.style.display = 'none';
    syncDeduceGuideInjection(null);
    return;
  }
  syncDeduceGuideInjection(guide);
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'dp-guide-hud';
    const cfg = loadConfig();
    if (cfg.guideHudPos && typeof cfg.guideHudPos.left === 'number' && typeof cfg.guideHudPos.top === 'number') {
      hud.style.left = Math.max(6, Math.min(window.innerWidth - 160, cfg.guideHudPos.left)) + 'px';
      hud.style.top = Math.max(6, Math.min(window.innerHeight - 60, cfg.guideHudPos.top)) + 'px';
      hud.style.right = 'auto';
      hud.style.bottom = 'auto';
    }
    hud.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
      handleAction(el);
    });
    hud.addEventListener('input', (e) => {
      const t = e.target;
      if (t && t.id === 'dp-guide-extend-dir') {
        const gMode = t.dataset.mode || getDeduceConfig().mode;
        const v = t.value || '';
        if (!ui.deduceExtendDirByMode) ui.deduceExtendDirByMode = { bounty: '', intel: '', character: '', story: '' };
        ui.deduceExtendDirByMode[gMode] = v;
        saveDeduceConfig({ extendDirByMode: { [gMode]: v } });
        document.querySelectorAll(`.dp-deduce-extend-dir-input[data-mode="${gMode}"]`).forEach(el => {
          if (el !== t && el.value !== v) el.value = v;
        });
      }
    });
    document.body.appendChild(hud);
  }
  const prevHudInput = hud.querySelector('#dp-guide-extend-dir');
  const hadHudFocus = !!(prevHudInput && document.activeElement === prevHudInput);
  const prevHudDraft = hadHudFocus ? prevHudInput.value : '';
  const prevHudSelS = hadHudFocus ? prevHudInput.selectionStart : null;
  const prevHudSelE = hadHudFocus ? prevHudInput.selectionEnd : null;
  ensureDarkPhoneStyles();
  hud.style.position = 'fixed';
  hud.style.display = 'block';
  hud.style.visibility = 'visible';
  hud.style.opacity = '1';
  hud.style.pointerEvents = 'auto';
  hud.style.zIndex = '2147483500';
  hud.innerHTML = renderGuideHudHtml(guide);
  if (hadHudFocus) {
    const nextHudInput = hud.querySelector('#dp-guide-extend-dir');
    if (nextHudInput) {
      nextHudInput.value = prevHudDraft;
      nextHudInput.focus({ preventScroll: true });
      if (prevHudSelS != null) {
        try { nextHudInput.setSelectionRange(prevHudSelS, prevHudSelE ?? prevHudSelS); } catch {}
      }
    }
  }
  // Ensure HUD is always clamped inside visible viewport (default top-right like Story-Oracle #so-plan-float)
  if (hud.style.left && hud.style.left !== 'auto') {
    const curL = parseInt(hud.style.left, 10);
    const curT = parseInt(hud.style.top, 10);
    const maxL = Math.max(8, window.innerWidth - Math.max(160, hud.offsetWidth || 280) - 8);
    const maxT = Math.max(8, window.innerHeight - Math.max(48, hud.offsetHeight || 120) - 8);
    if (!Number.isFinite(curL) || !Number.isFinite(curT) || curL < 0 || curT < 0 || curL > maxL + 40 || curT > maxT + 40) {
      hud.style.left = 'auto';
      hud.style.top = '64px';
      hud.style.right = '12px';
      hud.style.bottom = 'auto';
    } else {
      hud.style.left = Math.max(8, Math.min(maxL, curL)) + 'px';
      hud.style.top = Math.max(8, Math.min(maxT, curT)) + 'px';
      hud.style.right = 'auto';
      hud.style.bottom = 'auto';
    }
  } else {
    hud.style.left = 'auto';
    hud.style.top = '64px';
    hud.style.right = '12px';
    hud.style.bottom = 'auto';
  }

  // Attach drag to header or pill
  const handle = hud.querySelector('#dp-guide-drag-handle') || hud.querySelector('.dp-guide-pill');
  if (handle && !handle._dpDragBound) {
    handle._dpDragBound = true;
    let dragging = false, moved = false, startX = 0, startY = 0, origL = 0, origT = 0;
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true; moved = false;
      const rect = hud.getBoundingClientRect();
      startX = e.clientX; startY = e.clientY;
      origL = rect.left; origT = rect.top;
      hud.style.right = 'auto'; hud.style.bottom = 'auto';
      hud.style.left = origL + 'px'; hud.style.top = origT + 'px';
      try { handle.setPointerCapture(e.pointerId); } catch {}
    });
    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      const maxL = Math.max(6, window.innerWidth - hud.offsetWidth - 6);
      const maxT = Math.max(6, window.innerHeight - hud.offsetHeight - 6);
      const nl = Math.max(6, Math.min(maxL, origL + dx));
      const nt = Math.max(6, Math.min(maxT, origT + dy));
      hud.style.left = nl + 'px';
      hud.style.top = nt + 'px';
    });
    const stopDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        const rect = hud.getBoundingClientRect();
        const c = loadConfig();
        c.guideHudPos = { left: Math.round(rect.left), top: Math.round(rect.top) };
        saveConfig(c);
        // Suppress accidental click right after drag on pill
        const blockClick = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        hud.addEventListener('click', blockClick, { capture: true, once: true });
        setTimeout(() => hud.removeEventListener('click', blockClick, { capture: true }), 120);
      }
    };
    handle.addEventListener('pointerup', stopDrag);
    handle.addEventListener('pointercancel', () => { dragging = false; });
  }
}

function injectSillyTavernNativeEntries() {
  try {
    const extHost = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (extHost && !document.getElementById('dp-st-ext-panel')) {
      const box = document.createElement('div');
      box.id = 'dp-st-ext-panel';
      box.className = 'inline-drawer';
      box.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
          <b>里·樱华暗网魔导手机 OS (v3.8.0)</b>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" style="padding:8px 4px">
          <div style="font-size:12px;opacity:0.85;margin-bottom:8px;line-height:1.5">
            《现代魔导学院》v2.0 旗舰暗网终端：4单悬赏全员档案、6赛道并行阶级情报、统一人物档案库、微信1.3私聊+头像照片导入、6位EJS+NAI4.5夜场直播、多世界书并存与AI对话增改。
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
  } catch {}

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
  } catch {}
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
      fab.style.cssText = 'position:fixed;right:12px;top:66px;z-index:2147482900;display:flex;align-items:center;justify-content:center;gap:6px;min-width:62px;height:40px;padding:0 13px;border-radius:999px;background:linear-gradient(135deg,#251531,#11131e);color:#fce7f3;border:1px solid rgba(244,114,182,0.58);font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.52)';
      fab.innerHTML = `${ico('phone')}<span>暗网</span><span id="dp-fab-badge"></span>`;
      if (cfg.fabPos && typeof cfg.fabPos.left === 'number' && typeof cfg.fabPos.top === 'number') {
        fab.style.left = Math.max(4, Math.min(window.innerWidth - 72, cfg.fabPos.left)) + 'px';
        fab.style.top = Math.max(4, Math.min(window.innerHeight - 48, cfg.fabPos.top)) + 'px';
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
          <div class="dp-status-left">
            <span class="dp-brand-mark">DarkPhone</span>
            <span class="dp-notch-pill" id="dp-notch-pill">0 暗网点</span>
          </div>
          <div class="dp-status-right">
            <button class="dp-btn sm dp-desktop-only" data-act="toggle-wide" title="桌面宽屏切换">宽屏</button>
            <button class="dp-icon-btn" data-act="close-phone" title="收起暗网手机">${ico('close')}</button>
          </div>
        </div>
        <div class="dp-appbar" id="dp-appbar" style="display:none"></div>
        <div id="dp-imgq-bar"></div>
        <div class="dp-screen" id="dp-screen"></div>
        <div class="dp-dock">
          <button class="dp-dock-btn" data-act="open-app" data-app="home">${ico('home')}<span>桌面</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="bounty">${ico('bounty')}<span>悬赏</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="archive">${ico('archive')}<span>档案库</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="chat">${ico('chat')}<span>微信</span></button>
          <button class="dp-dock-btn" data-act="open-app" data-app="lorebook">${ico('lorebook')}<span>世界书</span></button>
        </div>
        <div id="dp-modal"></div>
        <div id="dp-toast"></div>
      `;
      document.body.appendChild(shell);
      makeDraggable(document.getElementById('dp-drag-bar'), null, false);

      shell.addEventListener('click', (e) => {
        const el = e.target.closest('[data-act]');
        if (!el) return;
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
        handleAction(el);
      });

      shell.addEventListener('change', async (e) => {
        const t = e.target;
        if (!t) return;
        const act = t.dataset && t.dataset.act;

        // Multi-worldbook toggle checkbox
        if (act === 'wb-toggle-story') {
          const c = loadConfig();
          c.loreIncludeStory = !!t.checked;
          saveConfig(c);
          showToast(c.loreIncludeStory ? '已开启：世界书 AI 对话附带最近正文剧情' : '已关闭：世界书 AI 对话仅聚焦世界书');
          await renderScreen({ force: true });
          if (ui.fsChatMode === 'lorebook') await renderFullscreenOverlay();
          return;
        }
        if (act === 'wb-toggle-book') {
          const book = t.dataset.book;
          const c = loadConfig();
          c.hasConfiguredBooks = true;
          const set = new Set(c.selectedBooks || []);
          if (t.checked) set.add(book); else set.delete(book);
          c.selectedBooks = [...set];
          if (!t.checked && c.editBook === book) {
            c.editBook = c.selectedBooks[0] || '';
            c.selectedBook = c.editBook;
          }
          saveConfig(c);
          clearWorldbookCaches();
          showToast(t.checked ? `已挂载并存：《${book}》` : `已彻底取消挂载：《${book}》`);
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-wb-edit-select' || t.id === 'dp-wb-entries-book-sel') {
          const c = loadConfig();
          c.editBook = t.value;
          c.selectedBook = t.value;
          saveConfig(c);
          clearWorldbookCaches();
          ui.loreEntryLimit = 200;
          await renderScreen({ force: true });
          return;
        }
        if (act === 'wb-toggle-uid') {
          const uid = Number(t.dataset.uid);
          const c = loadConfig();
          const book = c.editBook || c.selectedBook;
          if (!book) return;
          const list = await getBookEntriesList(book);
          if (!c.selectedEntryMap) c.selectedEntryMap = {};
          const cur = Array.isArray(c.selectedEntryMap[book])
            ? c.selectedEntryMap[book]
            : list.filter(x => isRecommendedCoreComment(x.comment, x.disable)).map(x => x.uid);
          const set = new Set(cur.map(Number));
          if (t.checked) set.add(uid); else set.delete(uid);
          c.selectedEntryMap[book] = [...set];
          saveConfig(c);
          clearWorldbookCaches();
          await renderScreen({ force: true });
          return;
        }
        // Import new standalone worldbook JSON (coexists without overwriting!)
        if (t.id === 'dp-wb-import-new' && t.files && t.files[0]) {
          const file = t.files[0];
          const baseName = file.name.replace(/\.json$/i, '');
          await runBusy(`正在导入新世界书《${baseName}》并开启并存...`, async () => {
            const jsonObj = JSON.parse(await file.text());
            const res = await importJsonAsNewBook(baseName, jsonObj);
            showToast(`已导入新世界书《${res.bookName}》（${res.count} 条），已自动并存挂载！`);
          });
          t.value = '';
          return;
        }
        // Upload character avatar
        if (act === 'upload-char-avatar' && t.files && t.files[0]) {
          const nm = t.dataset.name;
          const dataUrl = await compressImageFile(t.files[0], 360, 0.84);
          const rec = await saveGalleryImage({ target: nm, tag: '角色头像', dataUrl });
          saveCharacterMedia(nm, rec.id, true);
          addWeChatFriend(nm, { avatarId: rec.id });
          showToast(`已更新【${nm}】的头像！`);
          t.value = '';
          await renderScreen();
          return;
        }
        // Upload player's own avatar
        if (act === 'upload-my-avatar' && t.files && t.files[0]) {
          const dataUrl = await compressImageFile(t.files[0], 360, 0.84);
          const rec = await saveGalleryImage({ target: '主角', tag: '我的头像', dataUrl });
          const c = loadConfig(); c.userAvatarId = rec.id; saveConfig(c);
          showToast('已更新我的微信头像！');
          t.value = '';
          await renderScreen();
          return;
        }
        // Upload character album photo
        if (act === 'upload-char-photo' && t.files && t.files[0]) {
          const nm = t.dataset.name;
          const dataUrl = await compressImageFile(t.files[0], 900, 0.86);
          const rec = await saveGalleryImage({ target: nm, tag: '档案相册', dataUrl });
          saveCharacterMedia(nm, rec.id, false);
          showToast(`已为【${nm}】导入新照片！`);
          t.value = '';
          await renderScreen();
          return;
        }
        // Send local photo in WeChat chat
        if (act === 'chat-send-photo' && t.files && t.files[0]) {
          const target = t.dataset.target;
          const dataUrl = await compressImageFile(t.files[0], 860, 0.85);
          const rec = await saveGalleryImage({ target, tag: '微信聊天照片', dataUrl });
          t.value = '';
          await runBusy(`发送照片给 ${target} 并等待回复...`, async () => {
            await apiSendChatMessage(target, '[发送了一张照片]', { imgId: rec.id });
          });
          return;
        }
        // Upload photo into Vault
        if (act === 'vault-upload-photo' && t.files && t.files[0]) {
          const dataUrl = await compressImageFile(t.files[0], 960, 0.86);
          await saveGalleryImage({ target: t.files[0].name.replace(/\.[^.]+$/, ''), tag: '本地导入', dataUrl });
          showToast('照片已导入私密相册！');
          t.value = '';
          await renderScreen();
          return;
        }
        if (t.id === 'dp-prompt-key') {
          ui.promptKey = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-tts-bind-char') {
          ui.ttsBindCharName = t.value || '';
          const v = (loadConfig().fishTts?.voices || {})[ui.ttsBindCharName] || '';
          ui.ttsBindVoiceDraft = v;
          const inp = document.getElementById('dp-tts-bind-voice');
          if (inp) inp.value = v;
          return;
        }
        if (
          t.id === 'dp-tts-search-gender' || t.id === 'dp-tts-search-lang'
          || t.id === 'dp-tts-search-sort' || t.id === 'dp-tts-search-native' || t.id === 'dp-tts-search-self'
        ) {
          if (t.id === 'dp-tts-search-gender') ui.ttsModelSearchGender = t.value || 'all';
          else if (t.id === 'dp-tts-search-lang') ui.ttsModelSearchLang = t.value || 'zh';
          else if (t.id === 'dp-tts-search-sort') ui.ttsModelSearchSort = t.value || 'task_count';
          else if (t.id === 'dp-tts-search-native') ui.ttsModelNativeOnly = !!t.checked;
          else if (t.id === 'dp-tts-search-self') ui.ttsModelSelfOnly = !!t.checked;
          const tagEl = document.getElementById('dp-tts-search-tag');
          if (tagEl) ui.ttsModelSearchTag = tagEl.value || '';
          if (Array.isArray(ui.ttsFetchedModels) && ui.ttsFetchedModels.length > 0) {
            await handleAction({ dataset: { act: 'tts-fetch-models' } });
          } else {
            ui.ttsModelPage = 1;
          }
          return;
        }
        if (
          t.id === 'dp-tts-enabled' || t.id === 'dp-tts-builtin-regex' || t.id === 'dp-tts-wx-mode'
          || t.id === 'dp-tts-language' || t.id === 'dp-tts-api-language'
          || t.id === 'dp-tts-strip-prompt' || t.id === 'dp-tts-strip-darkmsg' || t.id === 'dp-tts-fallback-quotes'
          || t.id === 'dp-tts-block-on' || t.id === 'dp-tts-wechat-muffle'
          || t.id === 'dp-sp-enabled' || t.id === 'dp-sp-altclick' || t.id === 'dp-sp-msgbtn' || t.id === 'dp-sp-longpress'
        ) {
          const c = loadConfig();
          const f = { ...DEFAULT_FISH_TTS, ...(c.fishTts || {}) };
          const sp = { ...DEFAULT_STORY_POPUP, ...(c.storyPopup || {}) };
          if (t.id === 'dp-tts-enabled') f.enabled = !!t.checked;
          else if ((t.id === 'dp-tts-language' || t.id === 'dp-tts-api-language') && ['zh', 'ja', 'en'].includes(t.value)) {
            f.language = t.value;
            const other = document.getElementById(t.id === 'dp-tts-language' ? 'dp-tts-api-language' : 'dp-tts-language');
            if (other && other.value !== t.value) other.value = t.value;
          }
          else if (t.id === 'dp-tts-builtin-regex') f.builtinRegexEnabled = !!t.checked;
          else if (t.id === 'dp-tts-wx-mode' && ['chip', 'hide', 'raw'].includes(t.value)) f.darkmsgDisplayMode = t.value;
          else if (t.id === 'dp-tts-strip-prompt') f.stripPromptTalkEmo = !!t.checked;
          else if (t.id === 'dp-tts-strip-darkmsg') f.stripPromptDarkmsg = !!t.checked;
          else if (t.id === 'dp-tts-fallback-quotes') f.fallbackQuotes = !!t.checked;
          else if (t.id === 'dp-tts-block-on') f.blockEnabled = !!t.checked;
          else if (t.id === 'dp-tts-wechat-muffle') f.wechatMuffle = !!t.checked;
          else if (t.id === 'dp-sp-enabled') sp.enabled = !!t.checked;
          else if (t.id === 'dp-sp-altclick') sp.altClick = !!t.checked;
          else if (t.id === 'dp-sp-msgbtn') sp.showMsgButton = !!t.checked;
          else if (t.id === 'dp-sp-longpress') sp.longPressMs = Math.max(500, Math.min(2000, Number(t.value) || 900));
          sp.ver = 2;
          c.fishTts = f;
          c.storyPopup = sp;
          saveConfig(c);
          scheduleChatTtsInlineRefresh();
          refreshMessageQuickButtons();
          if (t.id === 'dp-tts-enabled' || t.id === 'dp-sp-enabled' || t.id === 'dp-tts-builtin-regex') {
            await renderScreen({ force: true });
          }
          return;
        }
        if (t.id === 'dp-cad-target-sel') {
          ui.cadTarget = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-club-select-dir') {
          ui.activeClub = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-club-int-name') {
          ui.editInterestClub = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-wd-char-sel') {
          ui.wardrobeTarget = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-lab-pose-sys') {
          const d = captureWardrobeDraftForm();
          if (d) ui.wardrobeDraftForm = d;
          ui.labPoseSys = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-lab-outfit-cat') {
          const d = captureWardrobeDraftForm();
          if (d) ui.wardrobeDraftForm = d;
          ui.labOutfitCat = t.value;
          await renderScreen({ force: true });
          return;
        }
        if (t.classList && t.classList.contains('dp-wd-mix-sel')) {
          const slot = t.dataset.slot;
          if (slot) {
            const st = loadPhoneState();
            st.wardrobeMixSlots = { ...(st.wardrobeMixSlots || {}), [slot]: t.value || '' };
            savePhoneState(st);
            await renderScreen({ force: true });
          }
          return;
        }
        if (t.id === 'dp-wd-imp-skip-img') {
          ui.wdImportSkipImg = !!t.checked;
          return;
        }
        if (t.id === 'dp-wd-preview-dmg') {
          ui.wardrobePreviewWithDamage = !!t.checked;
          showToast(ui.wardrobePreviewWithDamage ? '生图预览将套用当前丝袜破损阶段' : '生图预览已切换为完好新衣状态');
          return;
        }
        if (t.id === 'dp-wd-import-json' && t.files && t.files[0]) {
          const file = t.files[0];
          const skipImages = !!ui.wdImportSkipImg;
          await runBusy(`正在导入外部衣柜 JSON${skipImages ? '（极速纯文本模式）' : '（自动压缩存图）'}...`, async () => {
            const jsonObj = JSON.parse(await file.text());
            const cnt = await importZhenxinWardrobeJson(jsonObj, { skipImages });
            showToast(`成功导入 ${cnt} 套服装并自动生成 NAI4.5 标签！`);
          });
          t.value = '';
          return;
        }
        if (t.id === 'dp-api-url' || t.id === 'dp-api-key' || t.id === 'dp-api-model' || t.id === 'dp-api-temp' || t.id === 'dp-api-max' || t.id === 'dp-api-postproc' || t.id === 'dp-api-stream' || t.id === 'dp-api-rawurl') {
          const c = loadConfig();
          if (t.id === 'dp-api-url') c.apiUrl = (t.value || '').trim();
          else if (t.id === 'dp-api-key') c.apiKey = (t.value || '').trim();
          else if (t.id === 'dp-api-model') c.apiModel = (t.value || '').trim();
          else if (t.id === 'dp-api-temp') c.temperature = Number(t.value) || 0.85;
          else if (t.id === 'dp-api-max') c.maxTokens = Number(t.value) || 3200;
          else if (t.id === 'dp-api-postproc') c.msgPostProc = t.value || 'auto';
          else if (t.id === 'dp-api-stream') c.useStream = !!t.checked;
          else if (t.id === 'dp-api-rawurl') c.rawUrlMode = !!t.checked;
          saveConfig(c);
          return;
        }
        if (t.id === 'dp-api-model-select') {
          const inp = document.getElementById('dp-api-model');
          if (inp && t.value) inp.value = t.value;
          if (t.value) {
            const c = loadConfig();
            c.apiModel = t.value.trim();
            saveConfig(c);
          }
          return;
        }
        if (t.id === 'dp-wb-ctx-count') {
          const c = loadConfig();
          c.contextMsgCount = Math.max(0, Math.min(30, Math.round(Number(t.value) || 0)));
          saveConfig(c);
          showToast(`正文上下文条数已设为 ${c.contextMsgCount} 条`);
          await renderScreen({ force: true });
          return;
        }
        if (t.classList && t.classList.contains('dp-comic-turn-chk')) {
          const fl = Number(t.dataset.floor);
          if (Number.isInteger(fl) && fl >= 1) {
            const set = new Set(Array.isArray(ui.comicPickedFloors) ? ui.comicPickedFloors : []);
            if (t.checked) set.add(fl); else set.delete(fl);
            ui.comicPickedFloors = [...set].sort((a, b) => a - b);
            const btn = document.querySelector('[data-act="comic-import-selected-turns"]');
            if (btn) btn.innerHTML = `${ico('check')}导入已选 (${ui.comicPickedFloors.length}轮)`;
            t.closest('.dp-comic-turn-item')?.classList.toggle('checked', !!t.checked);
          }
          return;
        }
        if (t.classList && t.classList.contains('dp-c8-preset-sel')) {
          const pName = t.value;
          if (switchChatu8ActivePreset(pName)) {
            saveComicDraft({ styleId: 'chatu8_current' });
            showToast(`已直切智绘姬当前画师预设为「${pName}」`);
            if (ui.comicReaderEpId) await renderComicReaderOverlay();
            await renderScreen({ force: true });
          }
          return;
        }
        if (t.id === 'dp-comic-charlock-on') {
          saveComicDraft({ charLockEnabled: !!t.checked });
          showToast(t.checked ? '已开启角色定妆一致性锁（发色+挑染工艺+发型+同色阴毛）' : '已关闭角色定妆锁');
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-api-routing-on' || t.id === 'dp-api-fast-prof') {
          const c = loadConfig();
          if (!c.apiRouting) c.apiRouting = { enabled: false, fastProfileId: '' };
          if (t.id === 'dp-api-routing-on') c.apiRouting.enabled = !!t.checked;
          if (t.id === 'dp-api-fast-prof') c.apiRouting.fastProfileId = t.value || '';
          saveConfig(c);
          showToast(c.apiRouting.enabled ? '已开启 API 按功能智能分流' : '已关闭 API 自动分流');
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-intel-deduce-sel') {
          const k = t.value || '';
          saveDeduceConfig({ intelTargetKey: k, intelFirstTarget: '' });
          const camp = getIntelCampaignState(k);
          const stNow = loadPhoneState();
          const prevSlot = getDeduceModeState(stNow, 'intel');
          setDeduceModeState(stNow, 'intel', {
            ...prevSlot,
            mode: 'intel',
            intelKey: k,
            expanded: (camp?.phaseExpansions && camp.phaseExpansions[camp.activePhaseIdx ?? 0]) || null
          });
          savePhoneState(stNow);
          await renderScreen({ force: true });
          return;
        }
        if (t.id === 'dp-intel-first-target') {
          saveDeduceConfig({ intelFirstTarget: t.value || '' });
          return;
        }
        if (t.id === 'dp-chat-slot-iso-on') {
          const c = loadConfig();
          c.chatSlotIsolation = !!t.checked;
          saveConfig(c);
          if (c.chatSlotIsolation) {
            const stCtx = getSTContext();
            const ck = stCtx?.chatId || (typeof stCtx?.getCurrentChatId === 'function' ? stCtx.getCurrentChatId() : '') || '';
            if (ck) await syncChatSlotForCurrentChat(ck);
          }
          showToast(c.chatSlotIsolation ? '已开启多存档轻量进度隔离（衣柜/档案/漫画仍全局共享）' : '已切回全局共享模式');
          await renderScreen({ force: true });
          return;
        }
        if (t.classList && t.classList.contains('dp-toy-slot-on')) {
          const nm = t.dataset.name; const sid = t.dataset.slot;
          updateCharacterToyRig(nm, (r) => {
            const sl = r.slots.find(s => s.id === sid);
            if (sl) { sl.on = !!t.checked; if (sl.on && sl.level === 0) sl.level = 3; }
            if (r.slots.some(s => s.on && s.level > 0)) r.active = true;
          });
          await renderScreen({ force: true });
          return;
        }
        if (t.classList && t.classList.contains('dp-toy-slider')) {
          const nm = t.dataset.name; const sid = t.dataset.slot; const lv = Number(t.value) || 0;
          updateCharacterToyRig(nm, (r) => {
            const sl = r.slots.find(s => s.id === sid);
            if (sl) { sl.level = lv; sl.on = lv > 0; }
            if (r.slots.some(s => s.on && s.level > 0)) r.active = true;
          });
          await renderScreen({ force: true });
          return;
        }
        if (t.classList && t.classList.contains('dp-comic-cfg-sel')) {
          const k = t.dataset.key;
          if (k) {
            const val = (k === 'pages' || k === 'ctxCount') ? Math.max(1, Math.floor(Number(t.value) || 1)) : t.value;
            const patch = { [k]: val };
            const curStyle = getComicDraft().styleId;
            if (k === 'color' && val === 'mono' && curStyle === 'soft_round') patch.styleId = 'bw_manga';
            if (k === 'color' && val === 'full' && curStyle === 'bw_manga') patch.styleId = 'soft_round';
            saveComicDraft(patch);
            await renderScreen({ force: true });
          }
          return;
        }
        if (t.id === 'dp-comic-pages-inp') {
          const n = Math.max(1, Math.floor(Number(t.value) || 1));
          t.value = String(n);
          saveComicDraft({ pages: n });
          const lbl = document.getElementById('dp-comic-pages-lbl');
          if (lbl) lbl.textContent = String(n);
          return;
        }
        if (t.id === 'dp-comic-ctx-inp') {
          const n = Math.max(1, Math.floor(Number(t.value) || 1));
          t.value = String(n);
          saveComicDraft({ ctxCount: n });
          const loadBtn = document.querySelector('[data-act="comic-load-chat"]');
          if (loadBtn) loadBtn.innerHTML = `${ico('refresh')}读取 AI 完整正文(${n}轮)`;
          return;
        }
        if (t.id === 'dp-sync-bridge-on') {
          const c = loadConfig();
          c.syncEventsToPrompt = !!t.checked;
          saveConfig(c);
          if (!c.syncEventsToPrompt) {
            try {
              const stCtx = getSTContext();
              if (stCtx && typeof stCtx.setExtensionPrompt === 'function') {
                const pos = stCtx.extension_prompt_types?.IN_CHAT ?? 1;
                const role = stCtx.extension_prompt_roles?.SYSTEM ?? 0;
                stCtx.setExtensionPrompt('sakurain_darkphone_sync', '', pos, 1, false, role);
              }
              if (window.TavernHelper && typeof window.TavernHelper.uninjectPrompts === 'function') {
                window.TavernHelper.uninjectPrompts(['sakurain_darkphone_sync']);
              }
            } catch {}
          }
          showToast(c.syncEventsToPrompt ? '已开启酒馆正文双向联动桥' : '已关闭酒馆正文双向联动桥');
          await renderScreen({ force: true });
          return;
        }
        if ((t.id === 'dp-import-all-file' || t.id === 'dp-import-all-merge') && t.files && t.files[0]) {
          const mode = t.id === 'dp-import-all-merge' ? 'merge' : 'overwrite';
          const file = t.files[0];
          await runBusy(mode === 'merge' ? '正在智能合并恢复备份...' : '正在整机还原备份...', async () => {
            const obj = JSON.parse(await file.text());
            const res = await restoreFullBackupPayload(obj, mode);
            showToast(`${mode === 'merge' ? '已合并恢复' : '已整机还原'}暗网手机备份${res.restoredImages ? `（含 ${res.restoredImages} 张图片）` : ''}！`);
          });
          t.value = '';
          await renderScreen({ force: true });
          return;
        }
      });

      const _searchTimers = new Map();
      const debounceSearch = (id, delay) => {
        clearTimeout(_searchTimers.get(id));
        _searchTimers.set(id, setTimeout(() => renderScreen({ force: true, preserveFocusId: id }), delay));
      };
      shell.addEventListener('input', (e) => {
        if (e.target.id === 'dp-wb-search') {
          ui.loreSearch = e.target.value;
          debounceSearch('dp-wb-search', 220);
        } else if (e.target.id === 'dp-deduce-char-search') {
          ui.deduceCharSearch = e.target.value;
          debounceSearch('dp-deduce-char-search', 180);
        } else if (e.target.id === 'dp-deduce-story-seed') {
          saveDeduceConfig({ storySeed: e.target.value || '' });
        } else if (e.target.id === 'dp-deduce-focus') {
          const curMode = getDeduceConfig().mode;
          const v = e.target.value || '';
          if (!ui.deduceFocusByMode) ui.deduceFocusByMode = { bounty: '', intel: '', character: '', story: '' };
          ui.deduceFocusByMode[curMode] = v;
          saveDeduceConfig({ focusByMode: { [curMode]: v } });
          // Auto-grow textarea vertically while still allowing manual drag-resize
          e.target.style.height = 'auto';
          e.target.style.height = Math.max(76, Math.min(360, e.target.scrollHeight + 4)) + 'px';
        } else if (e.target.classList && e.target.classList.contains('dp-deduce-extend-dir-input')) {
          const m = e.target.dataset.mode || getDeduceConfig().mode;
          const v = e.target.value || '';
          if (!ui.deduceExtendDirByMode) ui.deduceExtendDirByMode = { bounty: '', intel: '', character: '', story: '' };
          ui.deduceExtendDirByMode[m] = v;
          saveDeduceConfig({ extendDirByMode: { [m]: v } });
          const hudInp = document.getElementById('dp-guide-extend-dir');
          if (hudInp && (hudInp.dataset.mode || m) === m && hudInp.value !== v) hudInp.value = v;
          document.querySelectorAll('.dp-deduce-extend-dir-input[data-mode="' + m + '"]').forEach(el => {
            if (el !== e.target && el.value !== v) el.value = v;
          });
          e.target.style.height = 'auto';
          e.target.style.height = Math.max(52, Math.min(220, e.target.scrollHeight + 4)) + 'px';
        } else if (e.target.id === 'dp-archive-search') {
          ui.archiveSearch = e.target.value;
          debounceSearch('dp-archive-search', 200);
        } else if (e.target.id === 'dp-archive-nai5-note') {
          ui.archiveNai5Note = e.target.value || '';
        } else if (e.target.id === 'dp-char-nai-note') {
          ui.charNaiNote = e.target.value || '';
        } else if (e.target.id === 'dp-char-yaml-note') {
          ui.charYamlNote = e.target.value || '';
        } else if (e.target.id === 'dp-wd-search') {
          ui.wardrobeSearch = e.target.value;
          debounceSearch('dp-wd-search', 200);
        } else if (e.target.id === 'dp-wd-char-q') {
          ui.wardrobeCharSearch = e.target.value;
          debounceSearch('dp-wd-char-q', 200);
        } else if (e.target.id === 'dp-cad-char-q') {
          ui.cadCharSearch = e.target.value;
          debounceSearch('dp-cad-char-q', 200);
        } else if (e.target.id === 'dp-add-friend-q') {
          ui.addFriendSearch = e.target.value;
          debounceSearch('dp-add-friend-q', 200);
        } else if (e.target.id === 'dp-comic-script') {
          saveComicDraft({ script: e.target.value || '' }, { defer: true });
        } else if (e.target.id === 'dp-comic-pages-inp') {
          const n = Math.floor(Number(e.target.value));
          if (Number.isFinite(n) && n >= 1) {
            saveComicDraft({ pages: n }, { defer: true });
            const lbl = document.getElementById('dp-comic-pages-lbl');
            if (lbl) lbl.textContent = String(n);
          }
        } else if (e.target.id === 'dp-comic-ctx-inp') {
          const n = Math.floor(Number(e.target.value));
          if (Number.isFinite(n) && n >= 1) {
            saveComicDraft({ ctxCount: n }, { defer: true });
            const loadBtn = document.querySelector('[data-act="comic-load-chat"]');
            if (loadBtn) loadBtn.innerHTML = `${ico('refresh')}读最新AI正文(${n}轮)`;
          }
        } else if (e.target.id === 'dp-comic-char-q') {
          ui.comicCharSearch = e.target.value;
          debounceSearch('dp-comic-char-q', 200);
        } else if (e.target.classList && e.target.classList.contains('dp-comic-custom-inp')) {
          const k = e.target.dataset.key;
          if (k) saveComicDraft({ [k]: e.target.value || '' }, { defer: true });
        } else if (e.target.classList && e.target.classList.contains('dp-comic-charlock-inp')) {
          const nm = e.target.dataset.name;
          if (nm) {
            const d = getComicDraft();
            const nextLocks = { ...(d.charLocks || {}), [nm]: e.target.value || '' };
            saveComicDraft({ charLocks: nextLocks }, { defer: true });
          }
        } else if (e.target.classList && (e.target.classList.contains('dp-comic-pg-prompt') || e.target.classList.contains('dp-comic-pg-neg'))) {
          const epId = e.target.dataset.id;
          const idx = Number(e.target.dataset.idx);
          const st = loadPhoneState();
          const ep = (st.comicEpisodes || []).find(x => x && x.id === epId);
          if (ep && ep.pages && ep.pages[idx]) {
            if (e.target.classList.contains('dp-comic-pg-prompt')) { ep.pages[idx].compiledPrompt = e.target.value || ''; ep.pages[idx].promptEditedPresetKey = resolveCurrentComicPresetMeta().presetKey; }
            else ep.pages[idx].compiledNegative = e.target.value || '';
            savePhoneState(st, { defer: true });
          }
        }
      });

      shell.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          if (e.target && e.target.id === 'dp-wb-chat-input') {
            e.preventDefault();
            handleAction({ dataset: { act: 'wb-chat-send' } });
          } else if (e.target && e.target.id === 'dp-deduce-chat-input') {
            e.preventDefault();
            handleAction({ dataset: { act: 'deduce-chat-send' } });
          } else if (e.target && e.target.id === 'dp-wb-edit-ta' && ui.wbEditIdx >= 0) {
            e.preventDefault();
            handleAction({ dataset: { act: 'wb-msg-edit-save', idx: String(ui.wbEditIdx) } });
          } else if (e.target && e.target.id === 'dp-deduce-edit-ta' && ui.deduceEditIdx >= 0) {
            e.preventDefault();
            handleAction({ dataset: { act: 'deduce-msg-edit-save', idx: String(ui.deduceEditIdx) } });
          }
        }
      });

      if (!document.getElementById('dp-fs-overlay')) {
        const fsOv = document.createElement('div');
        fsOv.id = 'dp-fs-overlay';
        fsOv.className = 'dp-fs-overlay';
        document.body.appendChild(fsOv);

        fsOv.addEventListener('click', (e) => {
          const el = e.target.closest('[data-act]');
          if (!el) return;
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
          handleAction(el);
        });

        fsOv.addEventListener('change', async (e) => {
          const t = e.target;
          if (!t) return;
          if (t.id === 'dp-fs-wb-select') {
            const c = loadConfig();
            c.editBook = t.value;
            c.selectedBook = t.value;
            saveConfig(c);
            clearWorldbookCaches();
            await renderFullscreenOverlay();
            await renderScreen({ force: true });
            return;
          }
          if (t.dataset && t.dataset.act === 'wb-toggle-story') {
            const c = loadConfig();
            c.loreIncludeStory = !!t.checked;
            saveConfig(c);
            showToast(c.loreIncludeStory ? '已开启：附带最近正文剧情' : '已关闭：仅聚焦世界书');
            await renderFullscreenOverlay();
            return;
          }
        });

        fsOv.addEventListener('input', (e) => {
          const t = e.target;
          if (t && t.classList && t.classList.contains('dp-deduce-extend-dir-input')) {
            const m = t.dataset.mode || getDeduceConfig().mode;
            const v = t.value || '';
            if (!ui.deduceExtendDirByMode) ui.deduceExtendDirByMode = { bounty: '', intel: '', character: '', story: '' };
            ui.deduceExtendDirByMode[m] = v;
            saveDeduceConfig({ extendDirByMode: { [m]: v } });
            const hudInp = document.getElementById('dp-guide-extend-dir');
            if (hudInp && (hudInp.dataset.mode || m) === m && hudInp.value !== v) hudInp.value = v;
            document.querySelectorAll(`.dp-deduce-extend-dir-input[data-mode="${m}"]`).forEach(el => {
              if (el !== t && el.value !== v) el.value = v;
            });
            t.style.height = 'auto';
            t.style.height = Math.max(52, Math.min(220, t.scrollHeight + 4)) + 'px';
          }
        });

        fsOv.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            if (ui.wbEditIdx >= 0) { ui.wbEditIdx = -1; renderFullscreenOverlay(); return; }
            if (ui.deduceEditIdx >= 0) { ui.deduceEditIdx = -1; renderFullscreenOverlay(); return; }
            handleAction({ dataset: { act: 'close-fs-chat' } });
            return;
          }
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            if (e.target && e.target.id === 'dp-fs-chat-input') {
              e.preventDefault();
              handleAction({ dataset: { act: 'fs-chat-send' } });
            } else if (e.target && e.target.id === 'dp-wb-edit-ta' && ui.wbEditIdx >= 0) {
              e.preventDefault();
              handleAction({ dataset: { act: 'wb-msg-edit-save', idx: String(ui.wbEditIdx) } });
            } else if (e.target && e.target.id === 'dp-deduce-edit-ta' && ui.deduceEditIdx >= 0) {
              e.preventDefault();
              handleAction({ dataset: { act: 'deduce-msg-edit-save', idx: String(ui.deduceEditIdx) } });
            }
          }
        });
      }

      if (!document.getElementById('dp-comic-reader')) {
        const crOv = document.createElement('div');
        crOv.id = 'dp-comic-reader';
        crOv.className = 'dp-comic-reader';
        document.body.appendChild(crOv);
        let crSwipeX = 0, crSwipeY = 0, crSwipeSkipClick = false;
        crOv.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches[0]) { crSwipeX = e.touches[0].clientX; crSwipeY = e.touches[0].clientY; crSwipeSkipClick = false; }
        }, { passive: true });
        crOv.addEventListener('touchend', (e) => {
          const wrap = e.target && e.target.closest ? e.target.closest('.dp-cr-img-wrap') : null;
          if (!wrap || !e.changedTouches || !e.changedTouches[0]) return;
          const dx = e.changedTouches[0].clientX - crSwipeX;
          const dy = e.changedTouches[0].clientY - crSwipeY;
          if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            crSwipeSkipClick = true;
            setTimeout(() => { crSwipeSkipClick = false; }, 240);
            const epId = wrap.dataset.epId;
            const idx = Number(wrap.dataset.pageIdx || 0);
            const delta = dx < 0 ? 1 : -1;
            if (epId) handleAction({ dataset: { act: 'comic-step-var', id: epId, idx: String(idx), delta: String(delta) } });
          }
        }, { passive: true });
        crOv.addEventListener('change', async (e) => {
          const t = e.target;
          if (t && t.classList && t.classList.contains('dp-c8-preset-sel')) {
            const pName = t.value;
            if (switchChatu8ActivePreset(pName)) {
              saveComicDraft({ styleId: 'chatu8_current' });
              showToast(`已直切智绘姬预设为「${pName}」，点右上角「加画一套」即用该画师加画！`);
              await renderComicReaderOverlay();
              if (ui.open && ui.app === 'comic') await renderScreen({ force: true });
            }
          }
        });
        crOv.addEventListener('click', (e) => {
          if (crSwipeSkipClick) { crSwipeSkipClick = false; return; }
          const el = e.target.closest('[data-act]');
          if (!el) return;
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
          handleAction(el);
        });
        window.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && ui.comicReaderEpId) {
            const lb = document.getElementById('dp-lightbox');
            if (lb && lb.classList.contains('open')) return;
            handleAction({ dataset: { act: 'comic-close-reader' } });
          }
        });
        window.addEventListener('sakurain-darkphone-comic-updated', () => {
          if (ui.comicReaderEpId) renderComicReaderOverlay().catch(() => {});
          if (ui.open && ui.app === 'comic') renderScreen().catch(() => {});
        });
      }
      initComposerResizer();

      shell.addEventListener('focusout', () => {
        setTimeout(() => {
          if (!ui.deferredRender || !ui.open) return;
          const scr = document.getElementById('dp-screen');
          const ae = document.activeElement;
          if (!scr || !ae || !scr.contains(ae) || !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) {
            renderScreen();
          }
        }, 120);
      });

      let _storageWarnAt = 0;
      window.addEventListener('sakurain-darkphone-storage-error', () => {
        if (Date.now() - _storageWarnAt > 5000) {
          _storageWarnAt = Date.now();
          showToast('⚠️ 浏览器本地存储空间已满，请导出备份或清理冗余历史数据！');
        }
      });
      const ctx = getSTContext();
      let _chatEventTimer = null;
      window.addEventListener('pagehide', () => { try { flushPhoneState(); } catch {} });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') try { flushPhoneState(); } catch {} });
      const runChatEventSync = () => {
        invalidateMvuCache();
        try {
          const added = harvestDarkmsgsFromChat();
          if (added > 0 && !ui.open) showToast('暗网微信收到 ' + added + ' 条来自正文的新消息');
          if (ui.open && ui.app !== 'settings') renderScreen();
        } catch {}
        try { scheduleChatTtsInlineRefresh(); refreshMessageQuickButtons(); } catch {}
      };
      const onChatEvent = () => {
        invalidateMvuCache();
        clearTimeout(_chatEventTimer);
        _chatEventTimer = setTimeout(runChatEventSync, 90);
      };
      const clearPromptSyncSlot = (stCtx) => {
        try {
          if (stCtx && typeof stCtx.setExtensionPrompt === 'function') {
            const pos = stCtx.extension_prompt_types?.IN_CHAT ?? 1;
            const role = stCtx.extension_prompt_roles?.SYSTEM ?? 0;
            stCtx.setExtensionPrompt('sakurain_darkphone_sync', '', pos, 1, false, role);
          }
          if (window.TavernHelper && typeof window.TavernHelper.uninjectPrompts === 'function') {
            window.TavernHelper.uninjectPrompts(['sakurain_darkphone_sync']);
          }
        } catch {}
      };
      const onPromptSyncReady = (evData) => {
        try {
          const stCtx = getSTContext();
          syncDeduceGuideInjection();
          const guideFallback = getDeduceGuideFallbackBlock();
          const c = loadConfig();
          // Built-in prompt regexes: strip historical <Talk-Emo>, older <darkmsg>/<wechat>, and internal sync tags
          if (evData && Array.isArray(evData.chat)) {
            applyBuiltinPromptRegexes(evData.chat, c);
          }
          let syncBlock = '';
          if (c.syncEventsToPrompt !== false) {
            const sd = readMvuVars().stat_data;
            const txt = buildMainPromptSyncPreview(sd);
            if (txt && txt.trim()) syncBlock = '<darkphone_sync>\n' + txt + '\n</darkphone_sync>';
          }
          const combined = [syncBlock, guideFallback].filter(Boolean).join('\n\n');
          if (!combined) {
            clearPromptSyncSlot(stCtx);
            return;
          }
          if (evData && Array.isArray(evData.chat)) {
            const alreadyHasSync = syncBlock && evData.chat.some(m => m && typeof m.content === 'string' && m.content.includes('<darkphone_sync>'));
            const alreadyHasGuide = guideFallback && evData.chat.some(m => m && typeof m.content === 'string' && m.content.includes(guideFallback.slice(0, 40)));
            const toPush = [alreadyHasSync ? '' : syncBlock, alreadyHasGuide ? '' : guideFallback].filter(Boolean).join('\n\n');
            if (toPush) evData.chat.push({ role: 'system', content: toPush });
          } else if (stCtx && typeof stCtx.setExtensionPrompt === 'function') {
            const pos = stCtx.extension_prompt_types?.IN_CHAT ?? 1;
            const role = stCtx.extension_prompt_roles?.SYSTEM ?? 0;
            stCtx.setExtensionPrompt('sakurain_darkphone_sync', syncBlock, pos, 1, false, role);
            if (guideFallback && window.TavernHelper && typeof window.TavernHelper.injectPrompts === 'function') {
              window.TavernHelper.injectPrompts([{ id: 'sakurain_darkphone_sync', position: 'in_chat', depth: 1, role: 'system', content: combined }]);
            }
          } else if (typeof window.TavernHelper !== 'undefined' && typeof window.TavernHelper.injectPrompts === 'function') {
            window.TavernHelper.injectPrompts([{ id: 'sakurain_darkphone_sync', position: 'in_chat', depth: 1, role: 'system', content: combined }]);
          }
        } catch {}
      };
      if (ctx && ctx.eventSource && typeof ctx.eventSource.on === 'function') {
        ctx.eventSource.on('mag_variable_update_ended', () => { invalidateMvuCache(); if (ui.open) renderScreen(); });
        ctx.eventSource.on('CHAT_CHANGED', async () => {
          clearTimeout(_chatEventTimer);
          invalidateWeChatHarvestCache();
          try {
            const stCtx = getSTContext();
            const ck = stCtx?.chatId || (typeof stCtx?.getCurrentChatId === 'function' ? stCtx.getCurrentChatId() : '') || '';
            if (ck) {
              const res = await syncChatSlotForCurrentChat(ck);
              if (res.switched) showToast(`已自动切换聊天独立进度槽（衣柜/档案/漫画保持全局共享）`);
            }
          } catch {}
          runChatEventSync();
          renderGuideHud();
        });
        ctx.eventSource.on('MESSAGE_SENT', onChatEvent);
        ctx.eventSource.on('USER_MESSAGE_RENDERED', onChatEvent);
        ctx.eventSource.on('CHARACTER_MESSAGE_RENDERED', onChatEvent);
        ctx.eventSource.on('MESSAGE_RECEIVED', onChatEvent);
        ctx.eventSource.on('MESSAGE_UPDATED', onChatEvent);
        ctx.eventSource.on('MESSAGE_EDITED', onChatEvent);
        ctx.eventSource.on('MESSAGE_SWIPED', onChatEvent);
        ctx.eventSource.on('MORE_MESSAGES_LOADED', () => { scheduleChatTtsInlineRefresh(); refreshMessageQuickButtons(); });
        ctx.eventSource.on('CHAT_LOADED', () => { scheduleChatTtsInlineRefresh(); refreshMessageQuickButtons(); });
        ctx.eventSource.on('GENERATION_ENDED', onChatEvent);
        ctx.eventSource.on('CHAT_COMPLETION_PROMPT_READY', onPromptSyncReady);
        ctx.eventSource.on('GENERATE_BEFORE_COMBINE_PROMPTS', onPromptSyncReady);
        ctx.eventSource.on('APP_READY', () => { injectSillyTavernNativeEntries(); onChatEvent(); renderGuideHud(); installChatTtsInline(showToast); refreshMessageQuickButtons(); });
      }
      installChatTtsInline(showToast);
      installStoryActionPopup({
        onToast: (msg, isErr) => showToast(msg),
        detectSpeakers: (text) => {
          const allChars = collectUnifiedCharacters();
          return matchComicCharsInText(allChars, String(text || '')).map(c => c.name).filter(Boolean);
        },
        onGenerateStoryImage: async (snap) => {
          const allChars = collectUnifiedCharacters();
          const cleanText = snap.paragraphText || snap.pureFloorText || '';
          const hits = matchComicCharsInText(allChars, cleanText).slice(0, 2);
          const primaryName = snap.overrideSpeaker || hits[0]?.name || snap.primarySpeaker || '正文场景';
          const charLocks = hits.map(ch => {
            const cNai = sanitizeNai45Tags(ch.naiPrompt || '');
            return `${ch.name}: ${cNai || ch.body || ''}`;
          }).filter(Boolean).join('\n');
          queueImageTask({
            label: `正文生图·${primaryName}`,
            toastMsg: `正文生图【${primaryName}】`,
            run: async () => {
              const sys = `你是 NovelAI v4.5 剧情插画提示词编排器。把给定的小说段落转化为精准、高质量的 NAI v4.5 英文视觉提示词（只输出一行纯英文逗号分隔 tag，不要解释、不要中文、不要 markdown）。若有锁定角色外观词条，必须完整融入并保留发色/瞳色/服装细节。`;
              const userP = `${charLocks ? `锁定角色外貌词条：\n${charLocks}\n\n` : ''}剧情段落：\n${String(cleanText).slice(0, 900)}`;
              let promptEn = '';
              try {
                promptEn = await callDarknetLLM(sys, userP, { maxTokens: 320, skipWorldbookContext: true, taskKind: 'fast' });
              } catch {}
              const finalPrompt = sanitizeNai45Tags(promptEn || `${hits.map(h => h.naiPrompt).filter(Boolean).join(', ')}, cinematic anime scene`);
              const gen = await generateViaChatu8(finalPrompt, { target: primaryName, tag: '正文快捷生图' });
              if (gen?.dataUrl) {
                const saved = await saveGalleryImage({ target: primaryName, tag: '正文快捷生图', prompt: finalPrompt, dataUrl: gen.dataUrl });
                openLightbox(saved.id);
              }
              return gen;
            }
          });
        },
        onOpenComicFromMes: async (mesId) => {
          ui.open = true;
          ui.app = 'comic';
          ui.comicTab = 'studio';
          if (Number.isFinite(mesId) && mesId >= 0) {
            try {
              loadSelectedAiTurnsIntoComicDraft([mesId + 1]);
              showToast(`已将第 #${mesId + 1} 楼纯正文导入暗网漫画制作台！`);
            } catch (err) {
              showToast(err?.message || String(err), true);
            }
          }
          await renderScreen({ force: true });
        },
        onOpenWechat: async (speaker) => {
          try { harvestDarkmsgsFromChat(true); } catch {}
          ui.open = true;
          ui.app = 'chat';
          ui.chatTab = 'chats';
          ui.activeChatGroupId = '';
          if (speaker) {
            const st2 = loadPhoneState();
            const match = Object.keys(st2.chats || {}).find(k => k === speaker || k.includes(speaker) || speaker.includes(k));
            if (match) ui.activeChatTarget = match;
          }
          await renderScreen({ force: true });
        },
        onOpenArchiveChar: async (speaker) => {
          ui.open = true;
          ui.app = 'archive';
          ui.archiveEditProfile = false;
          ui.archiveEditYaml = false;
          const ch = speaker ? collectUnifiedCharacters().find(c => c.name === speaker || c.name.includes(speaker)) : null;
          ui.archiveChar = ch ? ch.name : '';
          await renderScreen({ force: true });
        },
        onOpenTtsSettings: async () => {
          ui.open = true;
          ui.app = 'settings';
          ui.setTab = 'tts';
          await refreshTtsUiMeta();
          await renderScreen({ force: true });
        }
      });
      subscribeTtsPlayState((stSnap) => {
        if (!ui.open) return;
        if (ui.app === 'settings' && ui.setTab === 'tts') {
          syncTtsSettingsPlayControls(stSnap);
          return;
        }
        if (ui.app === 'chat') {
          renderScreen().catch(() => {});
        }
      });
      subscribeImageQueue(() => updateImageQueueBar());
      console.log('[Sakurain DarkPhone OS v3.8.0] Mounted successfully!');
      const syncResize = () => { if (ui.open) syncMobileShellGeometry(); };
      window.addEventListener('resize', syncResize);
      if (window.visualViewport) window.visualViewport.addEventListener('resize', syncResize);
    }

    injectSillyTavernNativeEntries();
    hydrateHeavyStateFromIdb().then((changed) => { if (changed && ui.open) renderScreen(); }).catch(() => {});
    try { harvestDarkmsgsFromChat(); } catch {}
    renderGuideHud();
    renderScreen();
  } catch (err) {
    console.error('[Sakurain DarkPhone OS] Mount error:', err);
  }
}

window.SakurainDarkPhone = {
  open(app = 'home', target = '') {
    mountDarkPhone();
    ui.open = true;
    if (app === 'bag') {
      ui.app = 'market';
      ui.marketTab = 'bag';
    } else if (app) {
      ui.app = app;
    }
    if (app === 'chat' && target) {
      addWeChatFriend(target);
      ui.activeChatTarget = target;
    }
    try { harvestDarkmsgsFromChat(); } catch {}
    renderScreen();
  },
  close() { ui.open = false; renderScreen(); },
  refresh() { invalidateMvuCache(); mountDarkPhone(); try { harvestDarkmsgsFromChat(); } catch {} renderScreen(); }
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
if (typeof window.jQuery === 'function') {
  window.jQuery(() => { mountDarkPhone(); });
}
setTimeout(mountDarkPhone, 1500);
setTimeout(injectSillyTavernNativeEntries, 3500);
