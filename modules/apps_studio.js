// Studio & System Apps: Multi-Worldbook Workshop (Full-Screen AI Chat Editor + Multi-Book Coexistence + Diff Preview + Undo) & Terminal Settings

import { ico, esc } from './icons.js';
import { loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS, DEFAULT_JB_HEAD, DEFAULT_JB_TAIL, NAI45_DEFAULT_PREFIX, NAI45_DEFAULT_NEGATIVE } from './storage.js';
import { readMvuVars, buildMainPromptSyncPreview } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';
import { callDarknetLLM, fetchModelList } from './llm.js';
import { detectChatu8Status } from './chatu8.js';
import {
  listWorldbooks, resolveActiveBookNames, getBookEntriesList, getSelectedContextForAPI,
  applyWorldbookOps, undoLastWorldbookOp, exportBookAsJson, importJsonAsNewBook, isRecommendedCoreComment
} from './worldbook.js';

function parseOpsFromReply(text) {
  const m = String(text || '').match(/```json_ops\s*([\s\S]*?)```/i);
  if (!m) return null;
  try {
    const arr = JSON.parse(m[1].trim());
    return Array.isArray(arr) ? arr : null;
  } catch {
    return null;
  }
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

  const tab = ui.loreTab || 'ai';
  const ctxSummary = await getSelectedContextForAPI();
  const entries = editBook ? await getBookEntriesList(editBook) : [];
  const chatHist = st.loreChatHistory || [];
  const undoCount = (st.loreUndoStack || []).length;

  const ctxCount = Number.isFinite(Number(cfg.contextMsgCount)) ? Number(cfg.contextMsgCount) : 8;

  // Full-Screen Flush AI Worldbook Chat View (same expansive viewport as WeChat!)
  if (tab === 'ai') {
    return `
      <div class="dp-wc-wrap">
        <div class="dp-lore-topbar">
          <div class="dp-row" style="justify-content:space-between;gap:6px;margin-bottom:6px;flex-wrap:nowrap">
            <select class="dp-select" id="dp-wb-edit-select" style="flex:1;min-width:0;padding:6px 9px;font-size:12px">
              ${books.length === 0 ? `<option value="">未检测到酒馆世界书</option>` : books.map(b => `<option value="${esc(b)}" ${b === editBook ? 'selected' : ''}>写入目标：${esc(b)}</option>`).join('')}
            </select>
            <label class="dp-btn primary sm" style="cursor:pointer;flex:0 0 auto" title="导入新世界书并存">${ico('upload')}导入新书<input type="file" id="dp-wb-import-new" accept=".json,application/json" style="display:none"></label>
            ${undoCount > 0 ? `<button class="dp-btn gold sm" data-act="wb-undo" title="撤销上次修改">${ico('undo')}(${undoCount})</button>` : ''}
          </div>
          <div class="dp-tabs" style="margin-bottom:0">
            <button class="dp-tab active" data-act="wb-tab" data-val="ai">${ico('spark')}AI 全屏对话</button>
            <button class="dp-tab" data-act="wb-tab" data-val="books">多本并存 & 上下文 (${ctxCount}条)</button>
            <button class="dp-tab" data-act="wb-tab" data-val="entries">条目 (${entries.length})</button>
          </div>
        </div>

        <div class="dp-lore-stream" id="dp-lore-stream">
          <div class="dp-sub" style="text-align:center;padding:3px 6px;border-bottom:1px solid var(--dp-line);margin-bottom:4px">
            已挂载 <b style="color:#f9a8d4">${ctxSummary.booksCount || 0} 本</b>世界书（参考 ${ctxSummary.count} 条 / ~${ctxSummary.tokens} tok）
          </div>
          ${chatHist.length === 0 ? `
            <div class="dp-empty" style="margin-top:24px">
              这里是全屏世界书 AI 架构师对话台！<br><br>
              你可以直接在这里让 AI：<br>
              • 「帮我按母猪化完整 YAML 格式新建一位三阶女教官条目」<br>
              • 「把某个角色条目里的性格或服装改得更反差色情」<br>
              • 「对比我挂载的多本世界书，帮我补全设定或删除冗余条目」
            </div>` : chatHist.map((m, idx) => `
            <div style="padding:10px 12px;border-radius:13px;background:${m.role === 'user' ? '#1b2438' : '#141724'};border:1px solid ${m.role === 'user' ? 'rgba(86,204,242,0.34)' : 'var(--dp-line)'}">
              <div class="dp-sub" style="font-weight:700;color:${m.role === 'user' ? '#bae6fd' : '#f9a8d4'};margin-bottom:4px">${m.role === 'user' ? '我' : '世界书 AI 架构师'}</div>
              <div class="dp-body-txt" style="white-space:pre-wrap;font-size:12.5px;line-height:1.65">${esc(m.text)}</div>
              ${Array.isArray(m.ops) && m.ops.length ? `
                <div class="dp-kv" style="margin-top:8px;border-color:rgba(234,182,118,0.42)">
                  <div style="color:#fde68a;font-weight:700;margin-bottom:5px">待确认世界书变更方案（共 ${m.ops.length} 项 · 写入《${esc(editBook)}》）</div>
                  ${m.ops.map(op => `<div style="margin-bottom:3px">• <b>${esc(String(op.action || '').toUpperCase())}</b> ${esc(op.comment || (op.uid != null ? 'UID:' + op.uid : ''))}</div>`).join('')}
                  <div class="dp-row" style="margin-top:8px">
                    ${m.applied
                      ? `<span class="dp-badge emerald">已写入世界书（顶部可一键撤销）</span>`
                      : `<button class="dp-btn emerald sm" data-act="wb-apply-ops" data-idx="${idx}">${ico('check')}确认写入世界书</button>`}
                  </div>
                </div>` : ''}
            </div>`).join('')}
        </div>

        <div class="dp-wc-composer">
          <div class="dp-wc-input-row">
            <textarea class="dp-textarea" id="dp-wb-chat-input" rows="2" placeholder="向世界书 AI 架构师下达指令（支持长文需求）..." style="min-height:42px;max-height:110px;padding:8px 10px;flex:1"></textarea>
            <div style="display:flex;flex-direction:column;gap:5px;flex:0 0 auto">
              <button class="dp-btn primary sm" data-act="wb-chat-send">${ico('send')}发送</button>
              ${chatHist.length ? `<button class="dp-btn sm" data-act="wb-chat-clear" style="font-size:10.5px;padding:3px 8px">清空</button>` : ''}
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
          <div class="dp-sub" style="margin-bottom:8px;color:#fde68a">提示：「推荐核心」默认勾选核心世界观（约 2~2.5 万 Token）；而 <b>EJS_世界动态控制器</b> 与 <b>在籍角色名录</b> 已由本地引擎直读，默认不勾以防爆 Token（需要时可自行搜索勾选）。</div>
          <input class="dp-input" id="dp-wb-search" placeholder="搜索条目标题或关键词..." value="${esc(ui.loreSearch || '')}" style="margin-bottom:8px">
          <div class="dp-entry-list" data-scroll-id="wb-entries-list" style="max-height:420px">
            ${visibleEntries.map(e => `
              <label class="dp-entry-row" style="cursor:pointer">
                <input type="checkbox" data-act="wb-toggle-uid" data-uid="${e.uid}" ${uidSet.has(e.uid) ? 'checked' : ''}>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:600;color:var(--dp-text-0);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">[#${e.uid}] ${esc(e.comment)}</div>
                  <div class="dp-sub" style="font-size:10.5px">${e.tokens} tok ${e.constant ? '· 常驻' : ''} ${e.disable ? '· 已禁用' : ''}</div>
                </div>
              </label>`).join('')}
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

export async function apiWorldbookChat(userText) {
  const cfg = loadConfig();
  const editBook = cfg.editBook || cfg.selectedBook;
  if (!editBook) throw new Error('请先选择或导入目标世界书');
  const st = loadPhoneState();
  st.loreChatHistory.push({ role: 'user', text: userText });
  savePhoneState(st);

  const entries = await getBookEntriesList(editBook);
  const queryLower = userText.toLowerCase();
  const sortedEntries = [...entries].sort((a, b) => {
    const aHit = (queryLower.includes(a.comment.toLowerCase()) || a.key.some(k => k && queryLower.includes(k.toLowerCase()))) ? 1 : 0;
    const bHit = (queryLower.includes(b.comment.toLowerCase()) || b.key.some(k => k && queryLower.includes(k.toLowerCase()))) ? 1 : 0;
    if (aHit !== bHit) return bHit - aHit;
    const aCore = isRecommendedCoreComment(a.comment, a.disable) ? 1 : 0;
    const bCore = isRecommendedCoreComment(b.comment, b.disable) ? 1 : 0;
    if (aCore !== bCore) return bCore - aCore;
    return a.uid - b.uid;
  });
  const directory = sortedEntries.map(e => `UID:${e.uid}|${e.comment}|${e.key.slice(0, 3).join(',')}`).join('\n').slice(0, 12000);
  const matchedFull = sortedEntries
    .filter(e => e.key.some(k => k && queryLower.includes(k.toLowerCase())) || (e.comment && queryLower.includes(e.comment.split('/')[1]?.toLowerCase() || '___')))
    .slice(0, 3)
    .map(e => `### [命中原文 UID:${e.uid}] ${e.comment}\n${e.content.slice(0, 3000)}`)
    .join('\n\n');
  const wbCtx = await getSelectedContextForAPI();
  const recent = st.loreChatHistory.slice(-6).map(m => `${m.role === 'user' ? '玩家' : 'AI'}: ${m.text}`).join('\n');

  const prompt = `当前写入目标世界书：《${editBook}》（共 ${entries.length} 条）\n优先索引目录：\n${directory}\n\n${matchedFull ? `直接命中当前提问的条目原文：\n${matchedFull}\n\n` : ''}当前勾选的多世界书参考内容：\n${wbCtx.text.slice(0, 7000)}\n\n对话记录：\n${recent}`;
  const reply = await callDarknetLLM(cfg.prompts.loreChat, prompt, { jsonMode: false, maxTokens: 3800 });
  const ops = parseOpsFromReply(reply);

  const st2 = loadPhoneState();
  st2.loreChatHistory.push({ role: 'assistant', text: reply, ops, applied: false });
  savePhoneState(st2);
  return { reply, ops };
}

export async function applyLoreChatOps(msgIdx) {
  const cfg = loadConfig();
  const editBook = cfg.editBook || cfg.selectedBook;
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
    loreChat: 'AI 全屏对话增改世界书（含母猪化YAML）',
    live: '夜场直播互动（8~10多样弹幕 + NAI4.5权重）',
    liveGenBatch: 'API 原创生成 6 位夜场主播',
    cadRemote: 'CAD 暗频远程调校系统',
    betBatch: '里·樱华地下暗盘赌局生成',
    deduce: '系统推演 第1步：战略选路大纲',
    deduceExpand: '系统推演 第2/3步：120帧导演细纲与讨论修改',
    chat: '加密微信私聊（反差嘴硬 + CAD破防）',
    forum: '暗网匿名论坛热帖（含真实盖楼）',
    forumBump: '暗网论坛AI网友/当事人跟帖',
    clubLore: '社团理念/待遇/日常周末设定与活动生成',
    customItem: '黑市高定 / 情趣道具锻造',
    wardrobeGen: '私人衣柜 · 高定/情趣服装设计'
  };

  return `
    <div class="dp-tabs dp-tabs-wrap">
      <button class="dp-tab ${tab === 'api' ? 'active' : ''}" data-act="set-tab" data-tab="api">API & 破限</button>
      <button class="dp-tab ${tab === 'img' ? 'active' : ''}" data-act="set-tab" data-tab="img">NAI v4.5</button>
      <button class="dp-tab ${tab === 'prompt' ? 'active' : ''}" data-act="set-tab" data-tab="prompt">提示词工坊</button>
      <button class="dp-tab ${tab === 'sync' ? 'active' : ''}" data-act="set-tab" data-tab="sync">联动 & 备份</button>
    </div>

    ${tab === 'api' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">推理引擎模式</div>
        <div class="dp-grid-2" style="margin-bottom:10px">
          <button class="dp-btn ${cfg.apiMode === 'custom' ? 'primary' : ''} sm" data-act="set-api-mode" data-mode="custom">独立反代 API（推荐）</button>
          <button class="dp-btn ${cfg.apiMode === 'st' ? 'primary' : ''} sm" data-act="set-api-mode" data-mode="st">酒馆主连接静默生成</button>
        </div>
        ${cfg.apiMode === 'custom' ? `
          <div class="dp-field"><span class="dp-label">API Base URL（支持 OpenAI 兼容 /v1）</span><input class="dp-input" id="dp-api-url" value="${esc(cfg.apiUrl)}" placeholder="https://api.example.com/v1"></div>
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
          <div class="dp-row">
            <button class="dp-btn sm" data-act="set-fetch-models">拉取模型列表</button>
            <button class="dp-btn gold sm" data-act="set-test-api">测试连通</button>
            <button class="dp-btn primary sm" data-act="set-save-api">保存配置</button>
          </div>` : `<div class="dp-sub">当前使用 SillyTavern 主连接静默生成（无需单独填 Key）。</div>`}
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
          <input type="checkbox" id="dp-sync-bridge-on" ${cfg.syncEventsToPrompt !== false ? 'checked' : ''}> 自动将手机约会/CAD遥控/委托/追踪目标注入酒馆正文上下文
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

export async function fetchModelsSafe(url, key) {
  return fetchModelList(url, key);
}

export async function runApiQuickTest() {
  return callDarknetLLM('你是连通测试助手，只回答：暗网终端连接正常。', '测试连通性', { jsonMode: false, maxTokens: 40 });
}

export { exportBookAsJson, importJsonAsNewBook };
