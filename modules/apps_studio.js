// Studio & System Apps: Multi-Worldbook Workshop (True Full-Screen AI Chat + <LorebookEdit>/JSON Ops + Multi-Book Coexistence + Undo) & Terminal Settings

import { ico, esc } from './icons.js';
import { loadConfig, saveConfig, loadPhoneState, savePhoneState, getLoreUndoCount, DEFAULT_PROMPTS, DEFAULT_JB_HEAD, DEFAULT_JB_TAIL, NAI45_DEFAULT_PREFIX, NAI45_DEFAULT_NEGATIVE, DEFAULT_FISH_TTS, DEFAULT_STORY_POPUP } from './storage.js';
import { readMvuVars, buildMainPromptSyncPreview, getSTContext } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';
import { callDarknetLLM, streamDarknetLLM, fetchModelList } from './llm.js';
import { detectChatu8Status } from './chatu8.js';
import {
  listWorldbooks, resolveActiveBookNames, getBookEntriesList, getSelectedContextForAPI,
  applyWorldbookOps, undoLastWorldbookOp, exportBookAsJson, importJsonAsNewBook,
  isRecommendedCoreComment, parseLorebookOpsFromReply
} from './worldbook.js';
import { collectUnifiedCharacters } from './apps_archive.js';
import { FISH_ENGINES, getTtsPlayState } from './tts.js';

function getRecentStoryExcerpt(limit = 8) {
  try {
    const ctx = getSTContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    const slice = chat.slice(-Math.max(1, Number(limit) || 8));
    if (!slice.length) return '';
    return slice.map(m => {
      const who = m.is_user ? (ctx.name1 || '主角') : (m.name || ctx.name2 || 'AI');
      const txt = String(m.mes || '').replace(/<details[\s\S]*?<\/details>/gi, '').trim();
      return `[${who}]: ${txt.slice(0, 700)}`;
    }).join('\n\n');
  } catch {
    return '';
  }
}

export function getApiBadgeInfo(cfg = null) {
  const c = cfg || loadConfig();
  if (c.apiMode === 'st') return { cls: 'gold', label: '酒馆主连 (ST转发)' };
  if (c.apiUrl && c.apiModel) return { cls: 'emerald', label: `浏览器直连 · ${String(c.apiModel).slice(0, 22)}` };
  return { cls: 'danger', label: '未配置直连 API' };
}

export function renderLoreChatMessagesHtml(chatHist, editBook, uiState = {}) {
  if (!chatHist || chatHist.length === 0) {
    return `
      <div class="dp-empty" style="margin-top:20px">
        这里是<b>世界书 AI 架构师</b>工作台（支持 &lt;LorebookEdit&gt; 精准补丁与 json_ops）！<br><br>
        你可以直接问设定、查漏洞，或让 AI 动笔改书：<br>
        • 「梳理一下当前世界书里的规则条目，看看哪些和最新设定冲突」<br>
        • 「帮我按母猪化完整 YAML 格式新建一位三阶女教官条目」<br>
        • 「把 UID:12 里的性格或服装改得更反差色情（只改对应段落）」
      </div>`;
  }
  const editIdx = Number.isInteger(uiState.wbEditIdx) ? uiState.wbEditIdx : -1;
  return chatHist.map((m, idx) => {
    const isUser = m.role === 'user';
    const isEditing = isUser && editIdx === idx;
    const isPending = !!m.pending;
    const hasErr = !!m.error;
    return `
      <div class="dp-chat-msg ${isUser ? 'is-user' : 'is-ai'} ${hasErr ? 'is-err' : ''}" data-msg-idx="${idx}">
        <div class="dp-chat-msg-head">
          <span class="dp-chat-msg-role">${isUser ? '我' : '世界书 AI 架构师'}${isPending ? ' · 正在生成…' : ''}</span>
          <div class="dp-chat-msg-actions">
            ${isUser && !isEditing ? `
              <button class="dp-msg-act-btn" data-act="wb-msg-edit" data-idx="${idx}" title="修改内容并截断重发">${ico('edit')}修改重发</button>
              <button class="dp-msg-act-btn" data-act="wb-msg-resend" data-idx="${idx}" title="直接重发本条">↻ 重发</button>
            ` : ''}
            ${!isUser && !isPending ? `
              <button class="dp-msg-act-btn" data-act="wb-msg-copy" data-idx="${idx}" title="复制回复内容">${ico('copy')}复制</button>
              <button class="dp-msg-act-btn" data-act="wb-msg-regen" data-idx="${idx}" title="重新生成本条回复">${ico('refresh')}重生成</button>
            ` : ''}
            ${!isPending ? `<button class="dp-msg-act-btn danger" data-act="wb-msg-del" data-idx="${idx}" title="删除本条">${ico('trash')}</button>` : ''}
          </div>
        </div>
        ${isEditing ? `
          <div class="dp-inline-edit-box">
            <textarea class="dp-textarea" id="dp-wb-edit-ta" rows="4" style="min-height:84px">${esc(m.text || '')}</textarea>
            <div class="dp-row" style="margin-top:6px;justify-content:flex-end">
              <button class="dp-btn sm" data-act="wb-msg-edit-cancel">取消</button>
              <button class="dp-btn primary sm" data-act="wb-msg-edit-save" data-idx="${idx}">保存并重发</button>
            </div>
          </div>
        ` : `
          ${hasErr ? `
            <div class="dp-chat-err-box">
              <div><b>${ico('alert')} 请求未成功：</b>${esc(m.error)}</div>
              <div class="dp-row" style="margin-top:7px">
                <button class="dp-btn primary sm" data-act="wb-msg-regen" data-idx="${idx}">${ico('refresh')}重试</button>
                <button class="dp-btn sm" data-act="open-app" data-app="settings">${ico('settings')}检查API设置</button>
              </div>
            </div>
          ` : `
            <div class="dp-body-txt" style="white-space:pre-wrap;font-size:12.5px;line-height:1.68">${esc(m.text || (isPending ? '正在直连 API 等待首字返回…' : ''))}</div>
          `}
        `}
        ${Array.isArray(m.ops) && m.ops.length ? `
          <div class="dp-kv" style="margin-top:8px;border-color:rgba(234,182,118,0.45)">
            <div style="color:#fde68a;font-weight:700;margin-bottom:5px">待确认世界书变更方案（共 ${m.ops.length} 项 · 写入《${esc(editBook)}》）</div>
            ${m.ops.map(op => `<div style="margin-bottom:3px">• <b>${esc(String(op.action || '').toUpperCase())}</b> ${esc(op.comment || (op.uid != null ? 'UID:' + op.uid : ''))}</div>`).join('')}
            <div class="dp-row" style="margin-top:8px">
              ${m.applied
                ? `<span class="dp-badge emerald">已写入世界书（顶部可一键撤销）</span>`
                : `<button class="dp-btn emerald sm" data-act="wb-apply-ops" data-idx="${idx}">${ico('check')}确认写入世界书</button>`}
            </div>
          </div>` : ''}
      </div>
    `;
  }).join('');
}

/* ==================== 9. 世界书工坊 (Full-Screen AI Chat + Multi-Worldbook Coexistence) ==================== */
export async function renderLorebookApp(ui) {
  const cfg = loadConfig();
  const st = loadPhoneState();
  const books = await listWorldbooks();
  const activeBooks = await resolveActiveBookNames();
  let editBook = (cfg.editBook && books.includes(cfg.editBook))
    ? cfg.editBook
    : (activeBooks[0] || books[0] || '');
  if (editBook && cfg.editBook !== editBook) {
    cfg.editBook = editBook;
    saveConfig(cfg);
  }

  const tab = ui.loreTab || 'ai';
  const ctxSummary = await getSelectedContextForAPI();
  const entries = editBook ? await getBookEntriesList(editBook) : [];
  const chatHist = st.loreChatHistory || [];
  const undoCount = await getLoreUndoCount();
  const ctxCount = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;
  const apiBadge = getApiBadgeInfo(cfg);
  const compH = Math.max(48, Math.min(420, Number(ui.composerHeight || cfg.composerHeight) || 88));

  // Full-Screen Flush AI Worldbook Chat View
  if (tab === 'ai') {
    return `
      <div class="dp-wc-wrap">
        <div class="dp-lore-topbar">
          <div class="dp-row" style="justify-content:space-between;gap:5px;margin-bottom:6px;flex-wrap:nowrap">
            <select class="dp-select" id="dp-wb-edit-select" style="flex:1;min-width:0;padding:6px 9px;font-size:12px">
              ${books.length === 0 ? `<option value="">未检测到酒馆世界书</option>` : books.map(b => `<option value="${esc(b)}" ${b === editBook ? 'selected' : ''}>目标：${esc(b)}</option>`).join('')}
            </select>
            <button class="dp-btn primary sm" data-act="open-fs-chat" data-mode="lorebook" title="打开占满整个屏幕的真·全屏对话窗口">${ico('monitor')}全屏对话</button>
            ${undoCount > 0 ? `<button class="dp-btn gold sm" data-act="wb-undo" title="撤销上次修改">${ico('undo')}(${undoCount})</button>` : ''}
          </div>
          <div class="dp-tabs" style="margin-bottom:0">
            <button class="dp-tab active" data-act="wb-tab" data-val="ai">${ico('spark')}AI 对话</button>
            <button class="dp-tab" data-act="wb-tab" data-val="books">多本并存 (${ctxSummary.booksCount || 0})</button>
            <button class="dp-tab" data-act="wb-tab" data-val="entries">条目 (${entries.length})</button>
          </div>
        </div>

        <div class="dp-lore-stream" id="dp-lore-stream">
          <div class="dp-row" style="justify-content:space-between;padding:4px 6px;border-bottom:1px solid var(--dp-line);margin-bottom:4px;font-size:11px">
            <span class="dp-badge ${apiBadge.cls}">${esc(apiBadge.label)}</span>
            <label style="display:flex;align-items:center;gap:4px;color:var(--dp-sub);cursor:pointer">
              <input type="checkbox" id="dp-wb-inc-story" data-act="wb-toggle-story" ${cfg.loreIncludeStory ? 'checked' : ''}> 附带最近剧情(${ctxCount}条)
            </label>
          </div>
          ${renderLoreChatMessagesHtml(chatHist, editBook, ui)}
        </div>

        <div class="dp-wc-composer">
          <div class="dp-composer-resizer" data-resize-target="dp-wb-chat-input" title="按住向上/向下拖动调节输入框高度">
            <span class="dp-resizer-grip"></span>
            <div class="dp-resizer-btns">
              <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-wb-chat-input" data-delta="-36" title="调矮输入区">－</button>
              <button type="button" class="dp-resizer-step" data-act="resize-composer" data-target="dp-wb-chat-input" data-delta="48" title="拉高输入区">＋</button>
            </div>
          </div>
          <div class="dp-wc-input-row">
            <textarea class="dp-textarea dp-resizable-ta" id="dp-wb-chat-input" placeholder="向世界书 AI 架构师提问或下达修改指令（Ctrl+Enter 或点发送，拖动上方横条可上下拉高）..." style="height:${compH}px;min-height:48px;max-height:420px;padding:8px 10px;flex:1"></textarea>
            <div style="display:flex;flex-direction:column;gap:5px;flex:0 0 auto">
              ${ui.streaming ? `<button class="dp-btn danger sm" data-act="abort-stream">${ico('stop')}停止</button>` : `<button class="dp-btn primary sm" data-act="wb-chat-send">${ico('send')}发送</button>`}
              ${chatHist.length && !ui.streaming ? `<button class="dp-btn sm" data-act="wb-chat-clear" style="font-size:10.5px;padding:3px 8px">清空</button>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const search = String(ui.loreSearch || '').trim().toLowerCase();
  const mapArr = cfg.selectedEntryMap && Array.isArray(cfg.selectedEntryMap[editBook]) ? cfg.selectedEntryMap[editBook] : null;
  const uidSet = mapArr
    ? new Set(mapArr.map(Number))
    : new Set(entries.filter(e => isRecommendedCoreComment(e.comment, e.disable)).map(e => e.uid));
  const entryFilter = ui.loreEntryFilter || 'all';
  const filteredEntries = entries.filter(e => {
    if (entryFilter === 'checked' && !uidSet.has(e.uid)) return false;
    if (entryFilter === 'core' && !isRecommendedCoreComment(e.comment, e.disable)) return false;
    if (search && !e.comment.toLowerCase().includes(search) && !e.key.join(' ').toLowerCase().includes(search)) return false;
    return true;
  });
  const entryLimit = Number(ui.loreEntryLimit) || 200;
  const visibleEntries = filteredEntries.slice(0, entryLimit);
  const isEditMounted = !!editBook && activeBooks.includes(editBook);

  return `
    <div style="padding:12px 13px 16px;overflow-y:auto;flex:1;min-height:0">
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">多世界书协同工坊</div>
            <div class="dp-sub">已并行挂载 <b style="color:#f9a8d4">${ctxSummary.booksCount || 0} 本</b>世界书 · 勾选 ${ctxSummary.count} 条（约 ${ctxSummary.tokens} Tokens）</div>
          </div>
          ${undoCount > 0 ? `<button class="dp-btn gold sm" data-act="wb-undo">${ico('undo')}撤销 (${undoCount})</button>` : ''}
        </div>
        <div class="dp-row" style="gap:6px;margin-top:6px">
          <label class="dp-btn primary sm" style="cursor:pointer">${ico('upload')}导入新世界书 JSON（并存不覆盖）<input type="file" id="dp-wb-import-new" accept=".json,application/json" style="display:none"></label>
          ${editBook ? `<button class="dp-btn sm" data-act="wb-export">${ico('download')}导出当前编辑书</button>` : ''}
        </div>
      </div>

      <div class="dp-tabs">
        <button class="dp-tab" data-act="wb-tab" data-val="ai">${ico('spark')}AI 全屏对话</button>
        <button class="dp-tab ${tab === 'books' ? 'active' : ''}" data-act="wb-tab" data-val="books">多本并存 & 上下文</button>
        <button class="dp-tab ${tab === 'entries' ? 'active' : ''}" data-act="wb-tab" data-val="entries">条目勾选 (${entries.length})</button>
      </div>

      ${tab === 'books' ? `
        <div class="dp-card gold">
          <div class="dp-card-head">
            <div style="min-width:0;flex:1">
              <div class="dp-card-title" style="color:#fde68a">读取酒馆正文上下文条数设定</div>
              <div class="dp-sub">控制「系统推演 / 导演室 / 暗网互动」每次回溯读取最近多少条酒馆正文对话（0~30 条，默认 8 条）。</div>
            </div>
            <span class="dp-badge cyan" style="flex:0 0 auto">${ctxCount} 条</span>
          </div>
          <div class="dp-row" style="margin-top:8px;gap:8px;flex-wrap:nowrap">
            <input class="dp-input" id="dp-wb-ctx-count" type="number" min="0" max="30" step="1" value="${ctxCount}" style="width:90px;flex:0 0 auto">
            <div class="dp-chip-group" style="flex:1">
              ${[3, 8, 12, 20, 30].map(n => `<button class="dp-chip ${ctxCount === n ? 'active' : ''}" data-act="wb-set-ctx-count" data-val="${n}">${n}条</button>`).join('')}
            </div>
            <button class="dp-btn primary sm" style="flex:0 0 auto" data-act="wb-save-ctx-count">保存</button>
          </div>
        </div>

        <div class="dp-card">
          <div class="dp-card-title" style="margin-bottom:4px">多本世界书并存管理（取消勾选即彻底卸载）</div>
          <div class="dp-sub" style="margin-bottom:9px">只有勾选的世界书才会作为 API 背景、EJS 抽签库与档案库来源生效；点「设为编辑目标」或「只用此书」可随时切换。</div>
          ${books.length === 0 ? `<div class="dp-empty">未检测到酒馆世界书，可点击上方「导入新世界书 JSON」直接创建</div>` : `
            <div class="dp-entry-list" data-scroll-id="wb-books-list" style="max-height:380px">
              ${books.map(b => {
                const checked = activeBooks.includes(b);
                const isEdit = b === editBook;
                return `
                  <div class="dp-entry-row" style="justify-content:space-between;gap:6px">
                    <label style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer">
                      <input type="checkbox" data-act="wb-toggle-book" data-book="${esc(b)}" ${checked ? 'checked' : ''}>
                      <span style="font-weight:600;color:${checked ? '#fff' : 'var(--dp-text-2)'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b)}</span>
                    </label>
                    <div class="dp-row" style="gap:4px;flex:0 0 auto">
                      <button class="dp-btn sm ${checked && activeBooks.length === 1 ? 'emerald' : ''}" data-act="wb-only-book" data-book="${esc(b)}">只用此书</button>
                      ${isEdit
                        ? `<span class="dp-badge rose">编辑目标</span>`
                        : `<button class="dp-btn sm" data-act="wb-set-edit-book" data-book="${esc(b)}">选条目/编辑</button>`}
                    </div>
                  </div>`;
              }).join('')}
            </div>`}
        </div>
      ` : ''}

      ${tab === 'entries' ? `
        <div class="dp-card">
          <div class="dp-card-head" style="margin-bottom:8px">
            <div style="min-width:0;flex:1">
              <div class="dp-card-title">条目勾选与查看（当前已选 ${uidSet.size} / ${entries.length} 条）</div>
              <div class="dp-sub">${isEditMounted ? `<b style="color:#6ee7b7">✓ 该书已挂载生效</b>` : `<b style="color:#fda4af">! 该书目前未勾选挂载，请点右侧挂载此书</b>`}</div>
            </div>
            ${editBook ? `
              <button class="dp-btn sm ${isEditMounted ? 'danger' : 'emerald'}" style="flex:0 0 auto" data-act="wb-toggle-edit-mount" data-book="${esc(editBook)}">
                ${isEditMounted ? '取消挂载此书' : '+ 挂载此书生效'}
              </button>` : ''}
          </div>
          <div class="dp-field" style="margin-bottom:8px">
            <span class="dp-label">切换要勾选条目的世界书：</span>
            <select class="dp-select" id="dp-wb-entries-book-sel">
              ${books.length === 0 ? `<option value="">未检测到世界书</option>` : books.map(b => `<option value="${esc(b)}" ${b === editBook ? 'selected' : ''}>${esc(b)}${activeBooks.includes(b) ? ' [已挂载]' : ' [未挂载]'}</option>`).join('')}
            </select>
          </div>
          <div class="dp-row" style="gap:5px;margin-bottom:8px">
            <button class="dp-btn primary sm" data-act="wb-select-preset">推荐核心(防爆Token)</button>
            <button class="dp-btn sm" data-act="wb-select-all">全选</button>
            <button class="dp-btn sm" data-act="wb-select-none">清空</button>
          </div>
          <div class="dp-chips" style="margin-bottom:8px">
            <button class="dp-chip ${entryFilter === 'all' ? 'on' : ''}" data-act="wb-entry-filter" data-val="all">全部 (${entries.length})</button>
            <button class="dp-chip ${entryFilter === 'checked' ? 'on' : ''}" data-act="wb-entry-filter" data-val="checked">已勾选 (${uidSet.size})</button>
            <button class="dp-chip ${entryFilter === 'core' ? 'on' : ''}" data-act="wb-entry-filter" data-val="core">推荐核心</button>
          </div>
          ${(() => {
            const selBytes = entries.filter(e => uidSet.has(e.uid)).reduce((s, e) => s + (Number(e.bytes) || 0), 0);
            const allSelBytes = Number(ctxSummary?.bytes) || selBytes;
            const kb = (allSelBytes / 1024).toFixed(1);
            const mb = (allSelBytes / (1024 * 1024)).toFixed(2);
            const level = allSelBytes > 1024 * 1024 ? 'danger' : (allSelBytes > 300 * 1024 ? 'gold' : 'emerald');
            const label = allSelBytes > 1024 * 1024 ? `体积过大 (${mb} MB · 极易触发反代 invalid_json，建议精简!)` : (allSelBytes > 300 * 1024 ? `中等体积 (${kb} KB · 注意反代限制)` : `安全流畅 (${kb} KB)`);
            return `<div class="dp-kv" style="margin-bottom:8px;padding:6px 9px;border-color:${level === 'danger' ? 'rgba(251,113,133,0.65)' : (level === 'gold' ? 'rgba(251,191,36,0.5)' : 'rgba(52,211,153,0.45)')}"><div class="dp-row" style="justify-content:space-between;gap:6px"><span class="dp-sub">多书合计请求体体积预估：</span><span class="dp-badge ${level}">${label}</span></div></div>`;
          })()}
          <div class="dp-sub" style="margin-bottom:8px;color:#fde68a">提示：「推荐核心」默认勾选核心世界观（约 2~2.5 万 Token / ~86 KB）；而 <b>EJS_世界动态控制器</b> 与 <b>在籍角色名录</b> 已由本地引擎直读，默认不勾以防爆 Token（需要时可自行搜索勾选）。</div>
          <input class="dp-input" id="dp-wb-search" placeholder="搜索条目标题或关键词..." value="${esc(ui.loreSearch || '')}" style="margin-bottom:8px">
          <div class="dp-entry-list" data-scroll-id="wb-entries-list" style="max-height:420px">
            ${visibleEntries.map(e => {
              const kb = ((Number(e.bytes) || 0) / 1024).toFixed(1);
              const isHuge = (Number(e.bytes) || 0) >= 40 * 1024;
              return `
              <label class="dp-entry-row" style="cursor:pointer">
                <input type="checkbox" data-act="wb-toggle-uid" data-uid="${e.uid}" ${uidSet.has(e.uid) ? 'checked' : ''}>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:600;color:var(--dp-text-0);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">[#${e.uid}] ${esc(e.comment)}</div>
                  <div class="dp-sub" style="font-size:10.5px">${e.tokens} tok · <span style="color:${isHuge ? '#fda4af;font-weight:700' : 'inherit'}">${kb} KB${isHuge ? ' (超大)' : ''}</span> ${e.constant ? '· 常驻' : ''} ${e.disable ? '· 已禁用' : ''}</div>
                </div>
              </label>`;
            }).join('')}
          </div>
          ${filteredEntries.length > visibleEntries.length ? `
            <div class="dp-row" style="margin-top:8px;justify-content:space-between">
              <span class="dp-sub">当前显示 ${visibleEntries.length} / ${filteredEntries.length} 条</span>
              <div class="dp-row" style="gap:5px">
                <button class="dp-btn sm" data-act="wb-entry-more" data-limit="${entryLimit + 200}">加载 +200 条</button>
                <button class="dp-btn primary sm" data-act="wb-entry-more" data-limit="9999">显示全部 (${filteredEntries.length})</button>
              </div>
            </div>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

async function buildWorldbookChatMessages(editBook, historySlice) {
  const cfg = loadConfig();
  const entries = editBook ? await getBookEntriesList(editBook) : [];
  const lastUsers = historySlice.filter(m => m.role === 'user').slice(-2).map(m => String(m.text || '')).join('\n').toLowerCase();

  // Extract explicit UID references like #123 or UID:123 or uid 123
  const uidHits = new Set();
  for (const mm of lastUsers.matchAll(/(?:uid\s*[:：]?\s*|#)(\d+)/gi)) {
    uidHits.add(Number(mm[1]));
  }

  const sortedEntries = [...entries].sort((a, b) => {
    const aDirect = (uidHits.has(a.uid) || (a.comment && lastUsers.includes(a.comment.toLowerCase())) || a.key.some(k => k && lastUsers.includes(k.toLowerCase()))) ? 1 : 0;
    const bDirect = (uidHits.has(b.uid) || (b.comment && lastUsers.includes(b.comment.toLowerCase())) || b.key.some(k => k && lastUsers.includes(k.toLowerCase()))) ? 1 : 0;
    if (aDirect !== bDirect) return bDirect - aDirect;
    const aCore = isRecommendedCoreComment(a.comment, a.disable) ? 1 : 0;
    const bCore = isRecommendedCoreComment(b.comment, b.disable) ? 1 : 0;
    if (aCore !== bCore) return bCore - aCore;
    return a.uid - b.uid;
  });

  const directory = sortedEntries
    .map(e => `UID:${e.uid} | ${e.constant ? '常驻' : (e.disable ? '禁用' : '触发')} | ${e.comment} | key:[${e.key.slice(0, 4).join(',')}]`)
    .join('\n')
    .slice(0, 14000);

  const matchedFull = sortedEntries
    .filter(e =>
      uidHits.has(e.uid)
      || (e.comment && lastUsers.includes(e.comment.toLowerCase()))
      || (e.comment && e.comment.split('/').some(seg => seg.trim().length >= 2 && lastUsers.includes(seg.trim().toLowerCase())))
      || e.key.some(k => k && k.length >= 2 && lastUsers.includes(k.toLowerCase()))
    )
    .slice(0, 5)
    .map(e => `### [命中原文 · ${editBook} | UID:${e.uid}] ${e.comment}\n关键词: ${e.key.join(', ')}\n${String(e.content || '').slice(0, 4200)}`)
    .join('\n\n');

  const wbCtx = await getSelectedContextForAPI();
  const sysParts = [cfg.prompts.loreChat];
  if (cfg.loreIncludeStory) {
    const story = getRecentStoryExcerpt(Number(cfg.contextMsgCount) || 8);
    if (story) sysParts.push(`=== 最近主聊天正文记录（供参考，最新的在最后）===\n${story}`);
  }

  const messages = [{ role: 'system', content: sysParts.filter(Boolean).join('\n\n') }];
  const recentTurns = historySlice.slice(-14);
  for (const m of recentTurns) {
    if (!m || m.error || m.pending || !String(m.text || '').trim()) continue;
    messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text) });
  }

  const snapshotLines = [
    `════ 世界书快照（每次发送自动重读，唯一权威）════`,
    `当前写入目标世界书：《${editBook || '未选择'}》（共 ${entries.length} 条；已挂载参考书 ${wbCtx.booksCount || 0} 本 / ${wbCtx.count || 0} 条）`,
    `--- 目标世界书条目索引目录 ---`,
    directory || '（暂无条目）'
  ];
  if (matchedFull) {
    snapshotLines.push('', '--- 命中当前对话的条目原文 ---', matchedFull);
  }
  if (wbCtx.text) {
    snapshotLines.push('', '--- 已勾选挂载的参考世界书条目 ---', wbCtx.text.slice(0, 12000));
  }
  snapshotLines.push('════ 快照结束 · 锚点与 UID 只能从本快照逐字复制 ════');

  messages.push({ role: 'system', content: snapshotLines.join('\n') });
  return messages;
}

async function runWorldbookChatFromHistory(opts = {}) {
  const cfg = loadConfig();
  const books = await listWorldbooks();
  const activeBooks = await resolveActiveBookNames();
  const editBook = (cfg.editBook && books.includes(cfg.editBook))
    ? cfg.editBook
    : (cfg.selectedBook && books.includes(cfg.selectedBook))
      ? cfg.selectedBook
      : (activeBooks[0] || books[0] || '');

  const st = loadPhoneState();
  const histSnapshot = (st.loreChatHistory || []).filter(m => !m.pending && !m.error);
  const assistantIdx = st.loreChatHistory.length;
  st.loreChatHistory.push({ role: 'assistant', text: '', pending: true, ops: null, applied: false });
  savePhoneState(st);
  if (opts.onUpdate) opts.onUpdate({ assistantIdx, text: '', done: false });

  try {
    if (!editBook) throw new Error('未检测到任何 SillyTavern 世界书，请先在「多本并存」页导入或挂载世界书');
    if (cfg.editBook !== editBook) { cfg.editBook = editBook; saveConfig(cfg); }
    const messages = await buildWorldbookChatMessages(editBook, histSnapshot);
    let lastEmit = 0;
    const reply = await streamDarknetLLM(messages, { maxTokens: Math.max(2400, Number(cfg.maxTokens) || 3800) }, (_delta, full) => {
      const stLive = loadPhoneState();
      if (stLive.loreChatHistory[assistantIdx]) {
        stLive.loreChatHistory[assistantIdx].text = full;
        savePhoneState(stLive);
      }
      const now = Date.now();
      if (opts.onUpdate && now - lastEmit >= 90) {
        lastEmit = now;
        opts.onUpdate({ assistantIdx, text: full, done: false });
      }
    });
    const ops = parseLorebookOpsFromReply(reply);
    const stDone = loadPhoneState();
    if (stDone.loreChatHistory[assistantIdx]) {
      stDone.loreChatHistory[assistantIdx] = { role: 'assistant', text: reply, ops, applied: false };
      savePhoneState(stDone);
    }
    if (opts.onUpdate) opts.onUpdate({ assistantIdx, text: reply, ops, done: true });
    return { reply, ops };
  } catch (err) {
    const errMsg = err?.message || String(err);
    const stErr = loadPhoneState();
    if (stErr.loreChatHistory[assistantIdx]) {
      const partial = stErr.loreChatHistory[assistantIdx].text || '';
      stErr.loreChatHistory[assistantIdx] = {
        role: 'assistant',
        text: partial,
        error: errMsg,
        ops: null,
        applied: false
      };
      savePhoneState(stErr);
    }
    if (opts.onUpdate) opts.onUpdate({ assistantIdx, error: errMsg, done: true });
    throw err;
  }
}

export async function apiWorldbookChat(userText, opts = {}) {
  const txt = String(userText || '').trim();
  if (!txt) return null;
  const st = loadPhoneState();
  // Clean up any trailing unfinished pending/error bubble before adding a new turn
  while (st.loreChatHistory.length && st.loreChatHistory[st.loreChatHistory.length - 1].pending) {
    st.loreChatHistory.pop();
  }
  st.loreChatHistory.push({ role: 'user', text: txt });
  savePhoneState(st);
  return runWorldbookChatFromHistory(opts);
}

export async function editAndResendLoreChat(idx, newText, opts = {}) {
  const txt = String(newText || '').trim();
  if (!txt) throw new Error('修改内容不能为空');
  const st = loadPhoneState();
  if (!st.loreChatHistory[idx] || st.loreChatHistory[idx].role !== 'user') throw new Error('目标消息不存在');
  st.loreChatHistory[idx] = { role: 'user', text: txt };
  st.loreChatHistory.splice(idx + 1);
  savePhoneState(st);
  return runWorldbookChatFromHistory(opts);
}

export async function resendLoreChat(idx, opts = {}) {
  const st = loadPhoneState();
  if (!st.loreChatHistory[idx] || st.loreChatHistory[idx].role !== 'user') throw new Error('目标消息不存在');
  st.loreChatHistory.splice(idx + 1);
  savePhoneState(st);
  return runWorldbookChatFromHistory(opts);
}

export async function regenLoreChat(idx, opts = {}) {
  const st = loadPhoneState();
  if (!st.loreChatHistory[idx]) throw new Error('目标消息不存在');
  // Truncate from this assistant message onward and regenerate from preceding user message
  let userIdx = -1;
  for (let i = idx - 1; i >= 0; i--) {
    if (st.loreChatHistory[i]?.role === 'user') { userIdx = i; break; }
  }
  if (userIdx === -1) throw new Error('找不到对应的玩家提问消息');
  st.loreChatHistory.splice(userIdx + 1);
  savePhoneState(st);
  return runWorldbookChatFromHistory(opts);
}

export function deleteLoreChatMsg(idx) {
  const st = loadPhoneState();
  if (idx >= 0 && idx < st.loreChatHistory.length) {
    st.loreChatHistory.splice(idx, 1);
    savePhoneState(st);
  }
}

export async function applyLoreChatOps(msgIdx) {
  const cfg = loadConfig();
  const books = await listWorldbooks();
  const activeBooks = await resolveActiveBookNames();
  const editBook = (cfg.editBook && books.includes(cfg.editBook))
    ? cfg.editBook
    : (activeBooks[0] || books[0] || '');
  if (!editBook) throw new Error('未选择目标写入世界书');
  const st = loadPhoneState();
  const msg = st.loreChatHistory[msgIdx];
  if (!msg || !Array.isArray(msg.ops) || !msg.ops.length) throw new Error('没有可执行的世界书变更指令');
  const logs = await applyWorldbookOps(editBook, msg.ops);
  const st2 = loadPhoneState();
  if (st2.loreChatHistory[msgIdx]) st2.loreChatHistory[msgIdx].applied = true;
  savePhoneState(st2);
  return logs;
}

export async function undoWorldbookChange() {
  return undoLastWorldbookOp();
}

/* ==================== 10. 终端设置 & 提示词工坊 (Settings) ==================== */
export function renderSettingsApp(ui) {
  const cfg = loadConfig();
  const tab = ui.setTab || 'api';
  const c8 = detectChatu8Status();
  const lwb = readLittleWhiteBoxMemory();
  const promptKey = ui.promptKey || 'bounty';
  const sd = readMvuVars().stat_data;
  const promptLabels = {
    bounty: '悬赏 4 单批量刷新（含相关人员档案）',
    intel: '情报档案定制（6赛道 + 母猪化YAML + NAI4.5）',
    loreWriteChar: '人物母猪化 YAML 完整重构模板',
    loreChat: 'AI 全屏对话增改世界书（<LorebookEdit> + 母猪化YAML）',
    live: '夜场直播互动（8~10多样弹幕 + NAI4.5权重）',
    liveGenBatch: 'API 原创生成 6 位夜场主播',
    cadRemote: 'CAD 暗频远程调校系统',
    betBatch: '里·樱华地下暗盘赌局生成',
    deduce: '系统推演 第1步：多阶段深度战略选路大纲',
    deduceExpand: '系统推演 第2/3步：120帧4K微链细纲与分段多轮提示词',
    chat: '加密微信私聊（反差嘴硬 + CAD破防）',
    forum: '暗网匿名论坛热帖（含真实盖楼）',
    forumBump: '暗网论坛AI网友/当事人跟帖',
    clubLore: '社团理念/待遇/日常周末设定与活动生成',
    customItem: '黑市高定 / 情趣道具锻造',
    wardrobeGen: '私人衣柜 · 高定/情趣服装设计',
    comic: '暗网漫画台 · NovelAI V5 分镜导演',
    moments: '加密微信 · 私密朋友圈动态与评论'
  };
  const apiBadge = getApiBadgeInfo(cfg);

  return `
    <div class="dp-tabs dp-tabs-wrap">
      <button class="dp-tab ${tab === 'api' ? 'active' : ''}" data-act="set-tab" data-tab="api">API & 破限</button>
      <button class="dp-tab ${tab === 'tts' ? 'active' : ''}" data-act="set-tab" data-tab="tts">语音 TTS (Fish)</button>
      <button class="dp-tab ${tab === 'img' ? 'active' : ''}" data-act="set-tab" data-tab="img">NAI v4.5</button>
      <button class="dp-tab ${tab === 'prompt' ? 'active' : ''}" data-act="set-tab" data-tab="prompt">提示词工坊</button>
      <button class="dp-tab ${tab === 'sync' ? 'active' : ''}" data-act="set-tab" data-tab="sync">联动 & 备份</button>
    </div>

    ${tab === 'api' ? `
      <div class="dp-card accent">
        <div class="dp-card-head" style="margin-bottom:6px">
          <div class="dp-card-title">${ico('layers')} 多套 API 配置档位 & 智能分流</div>
          <span class="dp-badge violet">${(cfg.apiProfiles || []).length} 档</span>
        </div>
        <div class="dp-sub" style="margin-bottom:7px">保存多套反代节点或「主力旗舰档 / 日常快响档」，一键秒切无需反复改 Key；开启分流后，微信/论坛/直播/朋友圈/情趣遥控自动走快响档，系统推演/漫画/世界书用旗舰档！</div>
        ${(cfg.apiProfiles || []).length ? `
          <div class="dp-row" style="gap:5px;margin-bottom:7px">
            ${(cfg.apiProfiles || []).map(p => {
              const isAct = p.id === cfg.activeApiProfileId;
              return `<span class="dp-api-prof-pill ${isAct ? 'active' : ''}"><button type="button" data-act="set-apply-api-profile" data-id="${esc(p.id)}">${esc(p.name)}${p.apiModel ? ` · ${esc(p.apiModel.slice(0, 14))}` : ''}</button><button type="button" class="dp-api-prof-del" data-act="set-del-api-profile" data-id="${esc(p.id)}" title="删除此档位">×</button></span>`;
            }).join('')}
          </div>
        ` : ''}
        <div class="dp-row" style="gap:5px;margin-bottom:7px">
          <input class="dp-input" id="dp-api-profile-name" style="flex:1 1 130px;padding:5px 8px;font-size:12px" placeholder="档位名（如：旗舰推演档 / 快响日常档）">
          <button class="dp-btn gold sm" data-act="set-save-api-profile">${ico('plus')}存为新档</button>
        </div>
        ${(cfg.apiProfiles || []).length >= 2 ? `
          <div class="dp-kv" style="padding:6px 8px">
            <label style="display:flex;align-items:center;gap:7px;font-size:11.5px;margin-bottom:5px;cursor:pointer"><input type="checkbox" id="dp-api-routing-on" ${cfg.apiRouting?.enabled ? 'checked' : ''}> 开启按功能智能分流（微信/朋友圈/论坛/直播/情趣遥控走下方快响档）</label>
            <select class="dp-select" id="dp-api-fast-prof" style="padding:4px 8px;font-size:11.5px">
              <option value="">-- 选择快响档位 --</option>
              ${(cfg.apiProfiles || []).map(p => `<option value="${esc(p.id)}" ${cfg.apiRouting?.fastProfileId === p.id ? 'selected' : ''}>${esc(p.name)}（${esc(p.apiModel || p.apiMode)}）</option>`).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div class="dp-card">
        <div class="dp-card-head" style="margin-bottom:8px">
          <div class="dp-card-title">推理引擎模式</div>
          <span class="dp-badge ${apiBadge.cls}">${esc(apiBadge.label)}</span>
        </div>
        <div class="dp-grid-2" style="margin-bottom:10px">
          <button class="dp-btn ${cfg.apiMode !== 'st' ? 'primary' : ''} sm" data-act="set-api-mode" data-mode="custom">浏览器直连 API（不经酒馆转发）</button>
          <button class="dp-btn ${cfg.apiMode === 'st' ? 'primary' : ''} sm" data-act="set-api-mode" data-mode="st">酒馆主连接（经ST后端）</button>
        </div>
        ${cfg.apiMode !== 'st' ? `
          <div class="dp-sub" style="margin-bottom:8px;color:#9ee8c7">✔ 直连模式：插件直接从浏览器发送 fetch 请求到下方端点，完全不经过 SillyTavern 服务端转发。</div>
          <div class="dp-field"><span class="dp-label">API Base URL（OpenAI 兼容地址）</span><input class="dp-input" id="dp-api-url" value="${esc(cfg.apiUrl)}" placeholder="https://api.example.com/v1"></div>
          <div class="dp-field"><span class="dp-label">API Key</span><input class="dp-input" type="password" id="dp-api-key" value="${esc(cfg.apiKey)}" placeholder="sk-..."></div>
          <div class="dp-field">
            <span class="dp-label">模型名称</span>
            <input class="dp-input" id="dp-api-model" list="dp-model-datalist" value="${esc(cfg.apiModel)}" placeholder="点击下方拉取模型列表或手动输入">
            <datalist id="dp-model-datalist">${(ui.fetchedModels || []).map(m => `<option value="${esc(m)}">`).join('')}</datalist>
          </div>
          <div class="dp-grid-2">
            <div class="dp-field"><span class="dp-label">Temperature</span><input class="dp-input" id="dp-api-temp" type="number" step="0.05" value="${cfg.temperature}"></div>
            <div class="dp-field"><span class="dp-label">Max Tokens</span><input class="dp-input" id="dp-api-max" type="number" step="200" value="${cfg.maxTokens}"></div>
          </div>
          <div class="dp-field">
            <span class="dp-label">消息格式加固（防 Gemini/Claude 中转 HTTP 400）</span>
            <select class="dp-select" id="dp-api-postproc">
              <option value="auto" ${(cfg.msgPostProc || 'auto') === 'auto' ? 'selected' : ''}>自动合并同角色（默认推荐）</option>
              <option value="strict" ${cfg.msgPostProc === 'strict' ? 'selected' : ''}>严格交替（合并同角色 + 折叠尾部system，防Gemini拒收）</option>
              <option value="merge" ${cfg.msgPostProc === 'merge' ? 'selected' : ''}>仅合并相邻同角色</option>
              <option value="off" ${cfg.msgPostProc === 'off' ? 'selected' : ''}>关闭（原样发送）</option>
            </select>
          </div>
          <div class="dp-col" style="gap:5px;margin-bottom:10px;font-size:12px">
            <label style="display:flex;align-items:center;gap:7px"><input type="checkbox" id="dp-api-stream" ${cfg.useStream !== false ? 'checked' : ''}> 启用流式实时输出（SSE，支持非流式JSON自动回退）</label>
            <label style="display:flex;align-items:center;gap:7px"><input type="checkbox" id="dp-api-rawurl" ${cfg.rawUrlMode ? 'checked' : ''}> 地址原样使用（不自动拼接 /v1，特殊中转报404时勾选）</label>
          </div>
          <div class="dp-row">
            <button class="dp-btn sm" data-act="set-fetch-models">拉取模型列表</button>
            <button class="dp-btn gold sm" data-act="set-test-api">测试连通</button>
            <button class="dp-btn primary sm" data-act="set-save-api">保存配置</button>
          </div>` : `<div class="dp-sub">当前使用 SillyTavern 主连接静默生成（将经由酒馆后端发出请求）。若希望完全绕过酒馆服务器，请切换为「浏览器直连 API」。</div>`}
      </div>

      <div class="dp-card accent">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">内置分层破限引擎（不替换任务提示词）</div>
            <div class="dp-sub">采用头尾沙盒包裹架构：在请求首尾注入虚拟沙盒声明与反拒答指令，不注入 &lt;think&gt; 预填、不损坏 JSON 格式、自动兼容「数据库」防拦截标记。</div>
          </div>
          <span class="dp-badge ${cfg.jbMode === 'off' ? 'danger' : 'emerald'}">${cfg.jbMode === 'off' ? '已关闭' : (cfg.jbMode === 'custom' ? '自定义包裹' : '内置开启')}</span>
        </div>
        <div class="dp-chip-group" style="margin:8px 0">
          <button class="dp-chip ${(cfg.jbMode || 'builtin') === 'builtin' ? 'active' : ''}" data-act="set-jb-mode" data-val="builtin">内置默认破限（推荐）</button>
          <button class="dp-chip ${cfg.jbMode === 'custom' ? 'active' : ''}" data-act="set-jb-mode" data-val="custom">自定义头尾包裹</button>
          <button class="dp-chip ${cfg.jbMode === 'off' ? 'active' : ''}" data-act="set-jb-mode" data-val="off">关闭破限</button>
        </div>
        ${cfg.jbMode === 'custom' ? `
          <div class="dp-field"><span class="dp-label">头部包裹块 (Head System)</span><textarea class="dp-textarea" id="dp-jb-head" style="min-height:110px;font-family:monospace;font-size:11px">${esc(cfg.jbHead || DEFAULT_JB_HEAD)}</textarea></div>
          <div class="dp-field"><span class="dp-label">尾部包裹块 (Post-History Tail)</span><textarea class="dp-textarea" id="dp-jb-tail" style="min-height:66px;font-family:monospace;font-size:11px">${esc(cfg.jbTail || DEFAULT_JB_TAIL)}</textarea></div>
          <div class="dp-row">
            <button class="dp-btn primary sm" data-act="set-save-jb">保存自定义破限</button>
            <button class="dp-btn sm" data-act="set-reset-jb">恢复默认破限词</button>
          </div>` : ''}
      </div>
    ` : ''}

    ${tab === 'tts' ? (() => {
      const f = { ...DEFAULT_FISH_TTS, ...(cfg.fishTts || {}) };
      const wbSt = ui.ttsWbStatus || { bookName: f.voiceBookName, exists: false, mounted: false, language: f.language };
      const cStats = ui.ttsCacheStats || { count: 0, mb: '0.00' };
      const playSt = getTtsPlayState();
      const chars = collectUnifiedCharacters();
      const stCtxNow = getSTContext();
      const playerName = String(stCtxNow?.name1 || '').trim();
      const bindChoices = [];
      const seenBind = new Set();
      if (playerName) {
        bindChoices.push({ name: playerName, label: `${playerName}（主角）` });
        seenBind.add(playerName);
      }
      if (!seenBind.has('主角')) {
        bindChoices.push({ name: '主角', label: '主角（{{user}} 通用别名）' });
        seenBind.add('主角');
      }
      for (const ch of chars) {
        if (!ch?.name || seenBind.has(ch.name)) continue;
        seenBind.add(ch.name);
        bindChoices.push({ name: ch.name, label: ch.name });
      }
      for (const k of Object.keys(f.voices || {})) {
        if (!k || seenBind.has(k)) continue;
        seenBind.add(k);
        bindChoices.push({ name: k, label: k });
      }
      const bindTarget = ui.ttsBindCharName || (bindChoices[0]?.name || '');
      const bindInputValue = (ui.ttsBindVoiceDraft !== undefined && ui.ttsBindVoiceDraft !== null && ui.ttsBindVoiceDraft !== '')
        ? ui.ttsBindVoiceDraft
        : (f.voices?.[bindTarget] || '');
      const boundVoices = Object.entries(f.voices || {});
      const favVoices = Array.isArray(f.favoriteVoices) ? f.favoriteVoices : [];
      const favIdSet = new Set(favVoices.map(v => v.id));
      const favFilter = ui.ttsFavFilter || 'all';
      const filteredFavs = favVoices.filter(v => {
        if (favFilter === 'female' && v.gender !== 'female') return false;
        if (favFilter === 'male' && v.gender !== 'male') return false;
        return true;
      });
      const fetchedModels = Array.isArray(ui.ttsFetchedModels) ? ui.ttsFetchedModels : [];
      const searchLang = ui.ttsModelSearchLang ?? 'zh';
      const searchTag = ui.ttsModelSearchTag ?? '';
      const searchGender = ui.ttsModelSearchGender ?? 'all';
      const searchSort = ui.ttsModelSearchSort ?? 'task_count';
      const searchNativeOnly = ui.ttsModelNativeOnly !== false;
      const selfOnly = !!ui.ttsModelSelfOnly;

      const filteredModels = fetchedModels.filter(m => {
        if (searchGender === 'female' && m.gender !== 'female') return false;
        if (searchGender === 'male' && m.gender !== 'male') return false;
        return true;
      });
      const perPage = 10;
      const totalPages = Math.max(1, Math.ceil(filteredModels.length / perPage));
      const curPage = Math.max(1, Math.min(totalPages, Number(ui.ttsModelPage) || 1));
      const pageModels = filteredModels.slice((curPage - 1) * perPage, curPage * perPage);
      const genderBadgeHtml = (g) => g === 'female'
        ? '<span class="dp-badge" style="background:rgba(244,114,182,.2);color:#fbcfe8;border-color:rgba(244,114,182,.48)">♀ 女性</span>'
        : (g === 'male'
          ? '<span class="dp-badge" style="background:rgba(56,189,248,.18);color:#bae6fd;border-color:rgba(56,189,248,.45)">♂ 男性</span>'
          : '<span class="dp-badge" style="opacity:.7">⚥ 未标性别</span>');

      return `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">正文 & 微信 Fish Audio 语音系统（单句点播制）</div>
            <div class="dp-sub" style="margin-top:3px">点击单句按钮即播当前台词，<b>不自动连播下一句</b>（适配慢读剧情描写）；正文与微信语音条共用独立 Fish API 与本地音频缓存。</div>
          </div>
          <span class="dp-badge ${f.enabled ? 'emerald' : 'danger'}">${f.enabled ? '已开启' : '未开启'}</span>
        </div>
        <label style="display:flex;align-items:center;gap:8px;margin:8px 0 4px;font-size:12px;cursor:pointer">
          <input type="checkbox" id="dp-tts-enabled" ${f.enabled ? 'checked' : ''}> 启用正文对白点播按钮 + 微信语音条 Fish 真人发声
        </label>
        <div class="dp-row" style="gap:6px;margin-top:6px">
          <button class="dp-btn primary sm" data-act="tts-save-cfg">${ico('check')}保存全部语音设置</button>
          <button class="dp-btn danger sm" id="dp-tts-live-stop" data-act="tts-stop" style="${playSt.phase !== 'idle' ? '' : 'display:none'}">⏹ 停止当前播放</button>
          <span id="dp-tts-live-status" style="font-size:11px;color:#34d399;${playSt.phase !== 'idle' ? '' : 'display:none'}">${playSt.phase === 'generating' ? '⏳ 合成中…' : (playSt.phase === 'playing' ? '🔊 播放中' : (playSt.phase === 'paused' ? '❚❚ 已暂停' : ''))}</span>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-head">
          <div>
            <div class="dp-card-title">1. 正文独立语音世界书（与主世界书隔离）</div>
            <div class="dp-sub" style="margin-top:2px">独立生成《${esc(f.voiceBookName)}》并挂载到酒馆全局世界书，不改动原有世界书，也不会混入手机后台 JSON 提示词。</div>
          </div>
          <span class="dp-badge ${wbSt.mounted ? 'emerald' : (wbSt.exists ? 'gold' : 'danger')}">${wbSt.mounted ? '已挂载' : (wbSt.exists ? '未挂载' : '未创建')}</span>
        </div>
        <div class="dp-row" style="gap:6px;margin-top:8px">
          <div class="dp-field" style="flex:1 1 150px;margin:0"><span class="dp-label">独立语音世界书名</span><input class="dp-input" id="dp-tts-book-name" value="${esc(f.voiceBookName)}" placeholder="DarkPhone-Fish-Voice"></div>
          <div class="dp-field" style="flex:1 1 150px;margin:0"><span class="dp-label">配音语言（支持译成日/英语音）</span>
            <select class="dp-select" id="dp-tts-language">
              <option value="zh" ${f.language === 'zh' ? 'selected' : ''}>中文原声 (zh)</option>
              <option value="ja" ${f.language === 'ja' ? 'selected' : ''}>日语配音 · 自动翻译对白 (ja)</option>
              <option value="en" ${f.language === 'en' ? 'selected' : ''}>英语配音 · 自动翻译对白 (en)</option>
            </select>
          </div>
        </div>
        <div class="dp-sub" style="margin-top:5px;font-size:10.5px;color:#bae6fd">切换为 <b>日语 (ja)</b> 或 <b>英语 (en)</b> 后：① 更新语音世界书会让主模型写中文正文时自动生成对应日/英语配音；② 正文点播、快捷弹窗朗读与「AI拆解嵌入正文语音」也会自动将中文对白翻译成日语或英语语音！</div>
        <div class="dp-row" style="gap:6px;margin-top:8px">
          <button class="dp-btn emerald sm" data-act="tts-mount-wb">${ico('plus')}安装 / 更新并挂载语音世界书</button>
          <button class="dp-btn sm" data-act="tts-unmount-wb">从全局卸下</button>
          <button class="dp-btn gold sm" data-act="tts-install-regex">同步全套正则到酒馆(可选)</button>
        </div>
        <div class="dp-kv" style="margin-top:9px;border-color:rgba(167,139,250,0.35)">
          <div style="font-weight:700;color:#ddd6fe;margin-bottom:5px">插件全内置正则引擎（免导入 JSON，已原生自动运行）</div>
          <label style="display:flex;align-items:center;gap:8px;margin-bottom:5px;font-size:11.5px;cursor:pointer">
            <input type="checkbox" id="dp-tts-builtin-regex" ${f.builtinRegexEnabled !== false ? 'checked' : ''}> 启用插件内置正文正则（隐藏 &lt;Talk-Emo&gt;、微信 &lt;darkmsg&gt;/&lt;wechat&gt;/&lt;wx&gt;/&lt;微信&gt; 与内部同步标记）
          </label>
          <div class="dp-row" style="gap:6px;align-items:center;margin-bottom:6px">
            <span style="font-size:11px;opacity:.85">正文微信标签展示方式：</span>
            <select class="dp-select" id="dp-tts-wx-mode" style="flex:1 1 160px;padding:4px 8px;font-size:11px">
              <option value="chip" ${(f.darkmsgDisplayMode || 'chip') === 'chip' ? 'selected' : ''}>渲染成「💬 微信提示胶囊」（可直点进微信 / 听语音）</option>
              <option value="hide" ${f.darkmsgDisplayMode === 'hide' ? 'selected' : ''}>正文完全隐藏（仅暗网微信 App 内收取查看）</option>
              <option value="raw" ${f.darkmsgDisplayMode === 'raw' ? 'selected' : ''}>保留原始标签不处理</option>
            </select>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin-bottom:4px;font-size:11.5px;cursor:pointer">
            <input type="checkbox" id="dp-tts-strip-prompt" ${f.stripPromptTalkEmo !== false ? 'checked' : ''}> 发送历史给正文模型前自动剥离旧 &lt;Talk-Emo&gt; 标签（防污染/省 Token）
          </label>
          <label style="display:flex;align-items:center;gap:8px;margin-bottom:4px;font-size:11.5px;cursor:pointer">
            <input type="checkbox" id="dp-tts-strip-darkmsg" ${f.stripPromptDarkmsg !== false ? 'checked' : ''}> 发送历史给正文模型前自动剥离 2 层前的旧 &lt;darkmsg&gt;/&lt;wechat&gt; 标签
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:11.5px;cursor:pointer">
            <input type="checkbox" id="dp-tts-fallback-quotes" ${f.fallbackQuotes ? 'checked' : ''}> 无 &lt;Talk-Emo&gt; 标签的旧楼层兼容提取普通双引号（点击消息底部按钮播放）
          </label>
        </div>
      </div>

      ${(() => {
        const sp = { ...DEFAULT_STORY_POPUP, ...(cfg.storyPopup || {}) };
        return `
        <div class="dp-card">
          <div class="dp-card-head">
            <div>
              <div class="dp-card-title">正文防冲突快捷弹窗（正文生语音 · 正文生图 · 微信）</div>
              <div class="dp-sub" style="margin-top:2px">专为避开其他插件「双击/三击段落」设计：采用<b>长按段落 / Alt+单击 / 楼层「📱 暗网」按钮</b>触发，物理隔离绝不冲突！</div>
            </div>
            <span class="dp-badge ${sp.enabled !== false ? 'emerald' : 'danger'}">${sp.enabled !== false ? '已启用' : '已关闭'}</span>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin:7px 0 5px;font-size:11.5px;cursor:pointer">
            <input type="checkbox" id="dp-sp-enabled" ${sp.enabled !== false ? 'checked' : ''}> 启用正文段落快捷弹窗（支持直接朗读选中段 / AI拆解配音 / 正文生图）
          </label>
          <div class="dp-row" style="gap:8px;align-items:center;margin-bottom:5px">
            <span style="font-size:11.5px">长按触发时长（毫秒）：</span>
            <input class="dp-input" id="dp-sp-longpress" type="number" min="500" max="2000" step="50" value="${Number(sp.longPressMs) || 900}" style="width:78px;padding:4px 7px;font-size:11.5px">
            <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;cursor:pointer">
              <input type="checkbox" id="dp-sp-altclick" ${sp.altClick !== false ? 'checked' : ''}> 桌面 Alt/Ctrl+单击触发
            </label>
          </div>
          <div class="dp-sub" style="font-size:10.5px;margin-bottom:5px;opacity:.8">已内置「划词/复制粘贴自动避让」：按住期间一旦开始选中文字，会自动取消弹窗，不干扰复制粘贴。</div>
          <label style="display:flex;align-items:center;gap:8px;font-size:11.5px;cursor:pointer">
            <input type="checkbox" id="dp-sp-msgbtn" ${sp.showMsgButton !== false ? 'checked' : ''}> 在每条 AI 回复操作栏显示「📱 暗网」快捷按钮
          </label>
        </div>`;
      })()}

      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-card-title">2. 独立 Fish Audio API 配置</div>
          <span class="dp-badge ${f.apiKey ? 'emerald' : 'danger'}">${f.apiKey ? 'Key 已配置' : '待填 Key'}</span>
        </div>
        <div class="dp-sub" style="margin-bottom:7px">完全独立于酒馆主模型和手机 LLM 接口；调用官方 <code>api.fish.audio</code> 时需在酒馆 <code>config.yaml</code> 开启 <code>enableCorsProxy: true</code>（或填写支持跨域的中转 Base URL）。</div>
        <div class="dp-field"><span class="dp-label">Fish Base URL</span><input class="dp-input" id="dp-tts-base-url" value="${esc(f.baseUrl)}" placeholder="https://api.fish.audio"></div>
        <div class="dp-field"><span class="dp-label">Fish API Key</span><input class="dp-input" type="password" id="dp-tts-api-key" value="${esc(f.apiKey)}" placeholder="Fish Audio API Key"></div>
        <div class="dp-row" style="gap:6px">
          <div class="dp-field" style="flex:1 1 130px"><span class="dp-label">Fish 语音模型</span>
            <input class="dp-input" id="dp-tts-model" list="dp-tts-model-list" value="${esc(f.model)}" placeholder="s2.1-pro-free">
            <datalist id="dp-tts-model-list">${FISH_ENGINES.map(m => `<option value="${esc(m)}"></option>`).join('')}</datalist>
          </div>
          <div class="dp-field" style="flex:1 1 130px"><span class="dp-label">输出配音语言</span>
            <select class="dp-select" id="dp-tts-api-language">
              <option value="zh" ${f.language === 'zh' ? 'selected' : ''}>中文原声 (zh)</option>
              <option value="ja" ${f.language === 'ja' ? 'selected' : ''}>日语配音 · 自动翻译 (ja)</option>
              <option value="en" ${f.language === 'en' ? 'selected' : ''}>英语配音 · 自动翻译 (en)</option>
            </select>
          </div>
          <div class="dp-field" style="flex:1 1 140px"><span class="dp-label">代理通道</span>
            <select class="dp-select" id="dp-tts-proxy-mode">
              <option value="auto" ${f.proxyMode === 'auto' ? 'selected' : ''}>智能（直连CORS优先，失败自动走/proxy/）</option>
              <option value="proxy" ${f.proxyMode === 'proxy' ? 'selected' : ''}>强制酒馆 /proxy/</option>
              <option value="direct" ${f.proxyMode === 'direct' ? 'selected' : ''}>强制浏览器直连</option>
            </select>
          </div>
        </div>
        <div class="dp-row" style="gap:6px;align-items:flex-end">
          <div class="dp-field" style="flex:1 1 150px;margin:0"><span class="dp-label">默认音色 ID（未单独绑定角色时兜底）</span><input class="dp-input" id="dp-tts-default-voice" value="${esc(f.defaultVoice)}" placeholder="从 fish.audio 复制或下方拉取音色 ID"></div>
          <div class="dp-field" style="flex:0 0 78px;margin:0"><span class="dp-label">语速</span>
            <select class="dp-select" id="dp-tts-speed">
              ${[0.75, 0.85, 0.95, 1.0, 1.05, 1.15, 1.25, 1.4].map(sp => `<option value="${sp}" ${Math.abs((Number(f.speed) || 1) - sp) < 0.02 ? 'selected' : ''}>${sp}×</option>`).join('')}
            </select>
          </div>
          <div class="dp-field" style="flex:0 0 112px;margin:0"><span class="dp-label">情感张力/齁感</span>
            <select class="dp-select" id="dp-tts-temp">
              ${[
                [0.70, '0.70 稳重自然'],
                [0.80, '0.80 细腻动情'],
                [0.88, '0.88 饱满浓烈★'],
                [0.95, '0.95 极致张力']
              ].map(([val, lbl]) => `<option value="${val}" ${Math.abs((Number(f.temperature) || 0.88) - val) < 0.03 ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="dp-row" style="gap:6px;margin-top:8px">
          <button class="dp-btn primary sm" data-act="tts-save-cfg">${ico('check')}保存 API 配置</button>
          <button class="dp-btn gold sm" data-act="tts-preview-default">${ico('play')}试听默认音色</button>
          <button class="dp-btn sm" data-act="tts-stop">停止试听</button>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-card-title">3. 在线拉取 Fish 音色库 & 角色音色绑定</div>
          <span class="dp-badge violet">已绑定 ${boundVoices.length} 人</span>
        </div>
        <div class="dp-row" style="gap:6px;margin-top:6px">
          <select class="dp-select" id="dp-tts-bind-char" style="flex:1 1 140px">
            ${bindChoices.length ? bindChoices.map(c => `<option value="${esc(c.name)}" ${bindTarget === c.name ? 'selected' : ''}>${esc(c.label)}${f.voices?.[c.name] ? ' ✓' : ''}</option>`).join('') : '<option value="">（档案库暂无角色）</option>'}
          </select>
          <input class="dp-input" id="dp-tts-bind-voice" value="${esc(bindInputValue)}" placeholder="输入或从下方选取该角色 Fish 音色 ID" style="flex:1.4 1 170px">
        </div>
        <div class="dp-row" style="gap:6px;margin-top:6px">
          <button class="dp-btn emerald sm" data-act="tts-bind-char-voice">绑定给当前角色</button>
          <button class="dp-btn gold sm" data-act="tts-preview-char">${ico('play')}试听当前角色</button>
          <button class="dp-btn sm" data-act="tts-add-manual-fav" title="把上方输入框里填的音色 ID 加入下方收藏库">⭐ 收藏此音色</button>
          <button class="dp-btn sm" data-act="tts-unbind-char-voice">清除此角色绑定</button>
        </div>
        ${boundVoices.length ? `
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px">
            ${boundVoices.map(([nm, vid]) => `
              <div class="dp-kv" style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px">
                <div style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(nm)}</b> · <code style="font-size:10.5px;opacity:.85">${esc(vid)}</code></div>
                <div style="display:flex;gap:4px;flex-shrink:0">
                  <button class="dp-btn sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-preview-char" data-name="${esc(nm)}" data-vid="${esc(vid)}">试听</button>
                  <button class="dp-btn danger sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-unbind-char-voice" data-name="${esc(nm)}">删</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--dp-line)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <div style="font-size:11.5px;font-weight:700;color:#fde68a">⭐ 我的音色收藏库（已收藏 ${favVoices.length} 个 · 随时一键绑给角色）</div>
            <div class="dp-row" style="gap:4px">
              <button class="dp-btn sm ${favFilter === 'all' ? 'primary' : ''}" style="padding:1px 7px;font-size:10px" data-act="tts-fav-filter" data-val="all">全部(${favVoices.length})</button>
              <button class="dp-btn sm ${favFilter === 'female' ? 'primary' : ''}" style="padding:1px 7px;font-size:10px" data-act="tts-fav-filter" data-val="female">♀ 女</button>
              <button class="dp-btn sm ${favFilter === 'male' ? 'primary' : ''}" style="padding:1px 7px;font-size:10px" data-act="tts-fav-filter" data-val="male">♂ 男</button>
            </div>
          </div>
          <div class="dp-row" style="gap:5px;margin-bottom:6px">
            <input class="dp-input" id="dp-tts-fav-note" value="${esc(ui.ttsFavNoteDraft || '')}" placeholder="可选备注名（如：冷艳御姐 / 男主低音），配合上方音色 ID 点收藏" style="flex:1 1 160px;font-size:11px;padding:5px 8px">
            <select class="dp-select" id="dp-tts-fav-gender" style="flex:0 0 76px;font-size:11px;padding:5px 6px">
              <option value="female" ${(ui.ttsFavGenderDraft || 'female') === 'female' ? 'selected' : ''}>♀ 女声</option>
              <option value="male" ${ui.ttsFavGenderDraft === 'male' ? 'selected' : ''}>♂ 男声</option>
              <option value="unknown" ${ui.ttsFavGenderDraft === 'unknown' ? 'selected' : ''}>⚥ 未标</option>
            </select>
            <button class="dp-btn gold sm" data-act="tts-add-manual-fav">⭐ 收藏</button>
          </div>
          ${filteredFavs.length ? `
            <div style="display:flex;flex-direction:column;gap:5px;max-height:240px;overflow-y:auto" data-scroll-id="tts-fav-list">
              ${filteredFavs.map(fv => `
                <div class="dp-kv" style="padding:6px 8px;border-color:rgba(251,191,36,0.28)">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <div style="display:flex;align-items:center;gap:5px;min-width:0;flex:1">
                      ${genderBadgeHtml(fv.gender)}
                      <b style="font-size:11.5px;color:#fef3c7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(fv.title || fv.id)}</b>
                    </div>
                    <code style="font-size:9.5px;color:#7dd3fc;flex-shrink:0">${esc(fv.id.slice(0, 12))}${fv.id.length > 12 ? '…' : ''}</code>
                  </div>
                  ${fv.tags?.length || fv.author ? `<div style="font-size:10px;opacity:.75;margin-top:2px">${fv.author ? `👤 ${esc(fv.author)} ` : ''}${fv.tags?.length ? `🏷 ${esc(fv.tags.slice(0, 4).join(' / '))}` : ''}</div>` : ''}
                  <div class="dp-row" style="gap:4px;margin-top:5px">
                    ${fv.sampleAudio ? `<button class="dp-btn sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-play-sample" data-url="${esc(fv.sampleAudio)}" data-vid="${esc(fv.id)}">▶ 原声</button>` : ''}
                    <button class="dp-btn sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-preview-model" data-vid="${esc(fv.id)}">🎙️ 试听</button>
                    <button class="dp-btn emerald sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-pick-voice-char" data-vid="${esc(fv.id)}">绑给选中角色</button>
                    <button class="dp-btn gold sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-pick-voice-default" data-vid="${esc(fv.id)}">设为默认</button>
                    <button class="dp-btn danger sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-remove-fav" data-vid="${esc(fv.id)}">删</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="dp-sub" style="padding:4px 2px;opacity:.8">${favVoices.length ? '当前性别筛选下暂无收藏音色。' : '还没有收藏音色：可在下方搜索结果点击「⭐ 收藏」，或填入音色 ID 点上方「⭐ 收藏」存进备用库！'}</div>`}
        </div>

        <div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--dp-line)">
          <div style="font-size:11.5px;font-weight:700;color:#bae6fd;margin-bottom:6px">在线检索 Fish Audio 音色库（每页 10 条 · 可翻页加载更多）</div>
          <div class="dp-row" style="gap:5px;margin-bottom:5px">
            <select class="dp-select" id="dp-tts-search-lang" style="flex:0 0 74px">
              <option value="zh" ${searchLang === 'zh' ? 'selected' : ''}>中文</option>
              <option value="ja" ${searchLang === 'ja' ? 'selected' : ''}>日语</option>
              <option value="en" ${searchLang === 'en' ? 'selected' : ''}>英语</option>
              <option value="all" ${searchLang === 'all' ? 'selected' : ''}>全部</option>
            </select>
            <select class="dp-select" id="dp-tts-search-gender" style="flex:0 0 88px">
              <option value="all" ${searchGender === 'all' ? 'selected' : ''}>全部性别</option>
              <option value="female" ${searchGender === 'female' ? 'selected' : ''}>♀ 仅女性</option>
              <option value="male" ${searchGender === 'male' ? 'selected' : ''}>♂ 仅男性</option>
            </select>
            <select class="dp-select" id="dp-tts-search-sort" style="flex:1 1 110px">
              <option value="task_count" ${searchSort === 'task_count' ? 'selected' : ''}>🔥 热门使用最多</option>
              <option value="score" ${searchSort === 'score' ? 'selected' : ''}>⭐ 官方综合评分</option>
              <option value="created_at" ${searchSort === 'created_at' ? 'selected' : ''}>🕒 最新发布</option>
            </select>
          </div>
          <div class="dp-row" style="gap:5px">
            <input class="dp-input" id="dp-tts-search-tag" value="${esc(searchTag)}" placeholder="关键词（如：御姐 / 少女 / 温柔 / 旁白）" style="flex:1 1 130px">
            <button class="dp-btn primary sm" data-act="tts-fetch-models">${ico('refresh')}拉取音色</button>
          </div>
          <div class="dp-row" style="gap:12px;margin-top:5px;font-size:11px">
            <label style="display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="dp-tts-search-native" ${searchNativeOnly ? 'checked' : ''}> 优先/过滤原生语言标题（防外语多语模型刷屏）
            </label>
            <label style="display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="dp-tts-search-self" ${selfOnly ? 'checked' : ''}> 仅显示我创建的音色
            </label>
          </div>
          ${fetchedModels.length ? `
            <div class="dp-row" style="gap:6px;align-items:center;justify-content:space-between;margin-top:8px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,0.04)">
              <span style="font-size:11px;color:#cbd5e1">第 <b>${curPage}/${totalPages}</b> 页 · 筛后 <b>${filteredModels.length}</b> 条（已拉取 ${fetchedModels.length}${ui.ttsFetchedTotal ? ` / 库约 ${ui.ttsFetchedTotal}` : ''}）</span>
              <div class="dp-row" style="gap:4px">
                <button class="dp-btn sm" style="padding:2px 8px;font-size:10.5px" data-act="tts-models-prev" ${curPage <= 1 ? 'disabled' : ''}>⬅ 上一页</button>
                <button class="dp-btn sm" style="padding:2px 8px;font-size:10.5px" data-act="tts-models-next" ${curPage >= totalPages ? 'disabled' : ''}>下一页 ➡</button>
                ${ui.ttsFetchedHasMore ? `<button class="dp-btn gold sm" style="padding:2px 8px;font-size:10.5px" data-act="tts-models-more">➕ 再拉100条</button>` : ''}
              </div>
            </div>
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:5px">
              ${pageModels.length ? pageModels.map(m => `
                <div class="dp-kv" style="padding:6px 8px">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                    <div style="display:flex;align-items:center;gap:5px;min-width:0;flex:1">
                      ${genderBadgeHtml(m.gender)}
                      <b style="font-size:11.5px;color:#fce7f3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.title)}</b>
                    </div>
                    <span class="dp-badge ${m.isNativeLang ? 'emerald' : ''}" style="font-size:9.5px">${m.isNativeLang ? '原生语言' : `多语(${esc(m.languages || '?')})`}</span>
                  </div>
                  <div style="display:flex;gap:8px;align-items:center;font-size:10px;opacity:.78;margin-top:3px;flex-wrap:wrap">
                    <span>🔥 使用 ${(Number(m.taskCount) || 0).toLocaleString()}</span>
                    <span>❤ ${Number(m.likeCount) || 0}</span>
                    ${m.author ? `<span>👤 ${esc(m.author)}</span>` : ''}
                    ${m.tags?.length ? `<span>🏷 ${esc(m.tags.slice(0, 4).join(' / '))}</span>` : ''}
                  </div>
                  ${m.description ? `<div class="dp-sub" style="font-size:10.5px;margin-top:2px">${esc(m.description)}</div>` : ''}
                  <div style="font-size:10px;font-family:monospace;color:#7dd3fc;margin-top:2px">${esc(m.id)}</div>
                  <div class="dp-row" style="gap:4px;margin-top:5px">
                    ${m.sampleAudio ? `<button class="dp-btn sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-play-sample" data-url="${esc(m.sampleAudio)}" data-vid="${esc(m.id)}">▶ 原声样本</button>` : ''}
                    <button class="dp-btn sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-preview-model" data-vid="${esc(m.id)}">🎙️ 合成试听</button>
                    <button class="dp-btn ${favIdSet.has(m.id) ? 'primary' : 'sm'}" style="padding:2px 7px;font-size:10.5px" data-act="tts-toggle-fav" data-vid="${esc(m.id)}">${favIdSet.has(m.id) ? '★ 已收藏' : '⭐ 收藏'}</button>
                    <button class="dp-btn gold sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-pick-voice-default" data-vid="${esc(m.id)}">设为默认</button>
                    <button class="dp-btn emerald sm" style="padding:2px 7px;font-size:10.5px" data-act="tts-pick-voice-char" data-vid="${esc(m.id)}">绑给选中角色</button>
                  </div>
                </div>
              `).join('') : `<div class="dp-sub" style="padding:8px 4px">当前性别筛选（${searchGender === 'female' ? '仅女性' : '仅男性'}）在已拉取的 ${fetchedModels.length} 条中暂无结果，可点「➕ 再拉100条」或切换筛选。</div>`}
            </div>
            ${totalPages > 1 ? `
              <div class="dp-row" style="gap:6px;align-items:center;justify-content:center;margin-top:7px">
                <button class="dp-btn sm" style="padding:2px 9px;font-size:10.5px" data-act="tts-models-prev" ${curPage <= 1 ? 'disabled' : ''}>⬅ 上一页</button>
                <span style="font-size:11px;opacity:.85">第 ${curPage} / ${totalPages} 页</span>
                <button class="dp-btn sm" style="padding:2px 9px;font-size:10.5px" data-act="tts-models-next" ${curPage >= totalPages ? 'disabled' : ''}>下一页 ➡</button>
                ${ui.ttsFetchedHasMore ? `<button class="dp-btn gold sm" style="padding:2px 9px;font-size:10.5px" data-act="tts-models-more">➕ 再拉100条</button>` : ''}
              </div>
            ` : ''}
          ` : ''}
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">4. 角色屏蔽、缓存与微信语音质感</div>
        <label style="display:flex;align-items:center;gap:8px;font-size:11.5px;margin-bottom:5px;cursor:pointer">
          <input type="checkbox" id="dp-tts-block-on" ${f.blockEnabled ? 'checked' : ''}> 启用角色语音屏蔽（屏蔽角色不发给 Fish API，对白照常显示）
        </label>
        <textarea class="dp-textarea" id="dp-tts-blocked-names" rows="2" style="min-height:48px;font-size:11.5px;margin-bottom:7px" placeholder="每行或用逗号隔开角色名（如：旁白、路人甲）">${esc(f.blockedNames)}</textarea>
        <label style="display:flex;align-items:center;gap:8px;font-size:11.5px;margin-bottom:7px;cursor:pointer">
          <input type="checkbox" id="dp-tts-wechat-muffle" ${f.wechatMuffle ? 'checked' : ''}> 微信语音条开启轻度话筒低通质感（关闭则保持清晰原声）
        </label>
        <div class="dp-row" style="gap:6px;align-items:center">
          <span style="font-size:11.5px">本地 IndexedDB 音频缓存：<b>${cStats.count}</b> 句（${cStats.mb} MB / 上限</span>
          <input class="dp-input" id="dp-tts-cache-mb" type="number" min="10" max="500" value="${Number(f.cacheMaxMB) || 80}" style="width:66px;padding:3px 6px;font-size:11.5px">
          <span style="font-size:11.5px">MB）</span>
          <button class="dp-btn danger sm" data-act="tts-clear-cache" style="margin-left:auto">清空音频缓存</button>
        </div>
      </div>`;
    })() : ''}

    ${tab === 'img' ? `
      <div class="dp-card">
        <div class="dp-card-head">
          <div class="dp-card-title">智绘姬 (st-chatu8) · NovelAI V4.5 (N5)</div>
          <span class="dp-badge ${c8.ready ? 'emerald' : 'danger'}">${c8.ready ? '已就绪' : '未就绪'}</span>
        </div>
        <div class="dp-sub" style="margin-bottom:9px">${esc(c8.reason || '已接入 eventSource 生图总线')}</div>
        <label style="display:flex;align-items:center;gap:8px;margin-bottom:10px;font-size:12px">
          <input type="checkbox" id="dp-c8-on" ${cfg.chatu8Enabled ? 'checked' : ''}> 启用暗网手机一键生图（NAI v4.5 规范：全小写、空格分词无下划线）
        </label>
        <div class="dp-field"><span class="dp-label">默认画质前缀 (NAI v4.5)</span><textarea class="dp-textarea" id="dp-img-pre" style="min-height:58px">${esc(cfg.imgPrefix || NAI45_DEFAULT_PREFIX)}</textarea></div>
        <div class="dp-field"><span class="dp-label">默认负面词 (NAI v4.5)</span><textarea class="dp-textarea" id="dp-img-neg" style="min-height:66px">${esc(cfg.imgNegative || NAI45_DEFAULT_NEGATIVE)}</textarea></div>
        <button class="dp-btn primary sm" data-act="set-save-img">保存生图配置</button>
      </div>

      <div class="dp-card accent">
        <div class="dp-card-title" style="margin-bottom:5px">各人种作画权重词预设 (NovelAI V4.5)</div>
        <div class="dp-sub" style="margin-bottom:9px">采用 NAI4.5 <code>权重::标签::</code> 语法；刷新悬赏/情报/主播或在档案库点「人种加权」时自动按对应人种注入！</div>
        ${[
          ['local', '本土和风系'],
          ['nordic', '北欧/日耳曼高挑系'],
          ['slavic', '东欧/斯拉夫冷艳系'],
          ['med', '地中海/南欧热辣系'],
          ['latina', '拉美/巴西蜜臀系'],
          ['ebony', '异域黑皮/棕皮御姐系'],
          ['hafu', '日欧/跨国混血系']
        ].map(([k, lb]) => `
          <div class="dp-field">
            <span class="dp-label">${lb} (${k})</span>
            <input class="dp-input dp-race-weight-inp" data-race-key="${k}" value="${esc((cfg.raceWeights && cfg.raceWeights[k]) || DEFAULT_RACE_NAI_WEIGHTS[k])}" style="font-family:monospace;font-size:11px">
          </div>`).join('')}
        <div class="dp-row">
          <button class="dp-btn primary sm" data-act="set-save-race-weights">保存人种权重</button>
          <button class="dp-btn sm" data-act="set-reset-race-weights">恢复默认权重</button>
        </div>
      </div>
    ` : ''}

    ${tab === 'prompt' ? `
      <div class="dp-card">
        <div class="dp-field">
          <span class="dp-label">选择自定义功能提示词（v3 高定母猪化 YAML 完整重构版）</span>
          <select class="dp-select" id="dp-prompt-key">
            ${Object.entries(promptLabels).map(([k, lb]) => `<option value="${k}" ${promptKey === k ? 'selected' : ''}>${esc(lb)}</option>`).join('')}
          </select>
        </div>
        <textarea class="dp-textarea" id="dp-prompt-editor" style="min-height:300px;font-size:11.5px;line-height:1.55">${esc((cfg.prompts && cfg.prompts[promptKey]) || DEFAULT_PROMPTS[promptKey] || '')}</textarea>
        <div class="dp-row" style="margin-top:8px">
          <button class="dp-btn primary sm" data-act="set-save-prompt" data-key="${promptKey}">保存提示词</button>
          <button class="dp-btn sm" data-act="set-reset-prompt" data-key="${promptKey}">恢复默认</button>
        </div>
      </div>
    ` : ''}

    ${tab === 'sync' ? (() => {
      const st = loadPhoneState();
      const pending = st.pendingMainEvents || [];
      const syncPreview = buildMainPromptSyncPreview(sd);
      return `
      <div class="dp-card accent">
        <div class="dp-card-head">
          <div class="dp-card-title">正文双向联动桥（Prompt Sync Bridge）</div>
          <span class="dp-badge ${cfg.syncEventsToPrompt !== false ? 'emerald' : 'danger'}">${cfg.syncEventsToPrompt !== false ? '自动注入开启' : '已关闭'}</span>
        </div>
        <label style="display:flex;align-items:center;gap:8px;margin:8px 0;font-size:12px">
          <input type="checkbox" id="dp-sync-bridge-on" ${cfg.syncEventsToPrompt !== false ? 'checked' : ''}> 自动将手机约会/情趣遥控/委托/追踪目标注入酒馆正文上下文
        </label>
        <label style="display:flex;align-items:center;gap:8px;margin:6px 0 8px;font-size:12px">
          <input type="checkbox" id="dp-chat-slot-iso-on" ${cfg.chatSlotIsolation ? 'checked' : ''}> 多存档轻量进度隔离（切换聊天时自动隔离微信/朋友圈/推演/情趣遥控；衣柜、档案库、漫画书架与相册始终全局共享）
        </label>
        <div class="dp-kv">
          <div><b>小白X (LittleWhiteBox) 只读记忆：</b>${lwb.connected ? `已联动（读取到 ${lwb.characters.length} 角色 / ${lwb.events.length} 事件 / ${lwb.facts.length} 事实）` : '当前聊天未检测到小白X记忆'}</div>
          <div><b>正文上下文回溯条数：</b>最近 ${Number.isFinite(Number(cfg.contextMsgCount)) ? cfg.contextMsgCount : 8} 条（可在「世界书工坊 → 多本并存 & 上下文」随时调整）</div>
          <div><b>待承接手机事件队列：</b>${pending.length} 条 · <b>当前注入预览：</b>${syncPreview.length} 字符</div>
        </div>
        ${pending.length ? `
          <div style="margin-top:8px">
            ${pending.slice(-4).map(ev => `<div class="dp-kv" style="margin-top:4px"><b>${esc(ev.title)}：</b>${esc(ev.summary)}</div>`).join('')}
            <button class="dp-btn sm" style="margin-top:6px" data-act="set-clear-pending-events">清空待同步队列</button>
          </div>` : ''}
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">MVU Zod 存档变量急救（解除状态栏不更新）</div>
        <div class="dp-sub" style="margin-bottom:8px">自动扫描并修复旧版写入的 Zod 类型异常字段（如裸数字物品栏、数字末次换装日、文本丝袜破损阶段、对象型兴趣社团），修复后下一轮正文变量即恢复实时更新。</div>
        <button class="dp-btn emerald sm" data-act="dp-repair-mvu-zod">${ico('wrench')}一键修复当前存档 MVU 变量结构</button>
      </div>

      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">全量备份与防丢恢复</div>
        <div class="dp-sub" style="margin-bottom:8px">导出全部配置、人种权重、人物档案、衣柜、混搭槽位、直播间、微信聊天记录（已自动脱敏 API Key），支持合并导入避免覆盖现有存档。</div>
        <div class="dp-row" style="gap:6px">
          <button class="dp-btn gold sm" data-act="dp-export-all">${ico('download')}导出轻量备份(不含图)</button>
          <button class="dp-btn primary sm" data-act="dp-export-all-imgs">${ico('download')}导出含相册完整备份</button>
        </div>
        <div class="dp-row" style="gap:6px;margin-top:6px">
          <label class="dp-btn emerald sm" style="cursor:pointer">${ico('upload')}合并恢复备份(推荐)<input type="file" id="dp-import-all-merge" accept=".json" style="display:none"></label>
          <label class="dp-btn sm" style="cursor:pointer">${ico('upload')}整机覆盖还原<input type="file" id="dp-import-all-file" accept=".json" style="display:none"></label>
        </div>
      </div>`;
    })() : ''}
  `;
}

export async function fetchModelsSafe(url, key, rawUrlMode = null) {
  return fetchModelList(url, key, rawUrlMode);
}

export async function runApiQuickTest() {
  return callDarknetLLM('你是连通测试助手，只回答：暗网终端连接正常。', '测试连通性', { jsonMode: false, maxTokens: 40, skipWorldbookContext: true });
}

export { exportBookAsJson, importJsonAsNewBook };
