// Studio & System Apps: Multi-Worldbook Workshop (Multi-Book Coexistence + Prominent AI Chat Editor with Diff Preview + Undo) & Terminal Settings

import { ico, esc } from './icons.js';
import { loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS, DEFAULT_JB_HEAD, DEFAULT_JB_TAIL, NAI45_DEFAULT_PREFIX, NAI45_DEFAULT_NEGATIVE } from './storage.js';
import { readMvuVars, buildMainPromptSyncPreview } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';
import { callDarknetLLM, fetchModelList } from './llm.js';
import { detectChatu8Status } from './chatu8.js';
import {
  listWorldbooks, getBookEntriesList, getSelectedContextForAPI,
  applyWorldbookOps, undoLastWorldbookOp, exportBookAsJson, importJsonAsNewBook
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

/* ==================== 9. 世界书工坊 (Multi-Worldbook Coexistence + AI Chat Editor) ==================== */
export async function renderLorebookApp(ui) {
  const cfg = loadConfig();
  const st = loadPhoneState();
  const books = await listWorldbooks();
  const activeBooks = cfg.selectedBooks || [];
  let editBook = cfg.editBook || cfg.selectedBook || activeBooks[0] || books[0] || '';
  if (editBook && cfg.editBook !== editBook) {
    cfg.editBook = editBook;
    cfg.selectedBook = editBook;
    if (!activeBooks.includes(editBook)) cfg.selectedBooks = [editBook, ...activeBooks];
    saveConfig(cfg);
  }

  const tab = ui.loreTab || 'ai'; // Default directly to AI Chat Editor!
  const ctxSummary = await getSelectedContextForAPI();
  const entries = editBook ? await getBookEntriesList(editBook) : [];
  const search = String(ui.loreSearch || '').trim().toLowerCase();
  const filteredEntries = entries.filter(e => !search || e.comment.toLowerCase().includes(search) || e.key.join(' ').toLowerCase().includes(search));

  const mapArr = cfg.selectedEntryMap && Array.isArray(cfg.selectedEntryMap[editBook]) ? cfg.selectedEntryMap[editBook] : null;
  const uidSet = mapArr
    ? new Set(mapArr.map(Number))
    : new Set(entries.filter(e => !e.disable && /暗网|抽签库|阶级|身材|世界观\/社会|职业/.test(e.comment)).map(e => e.uid));

  const chatHist = st.loreChatHistory || [];
  const undoCount = (st.loreUndoStack || []).length;

  return `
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
      <button class="dp-tab ${tab === 'ai' ? 'active' : ''}" data-act="wb-tab" data-val="ai">${ico('spark')}AI 对话增改条目</button>
      <button class="dp-tab ${tab === 'books' ? 'active' : ''}" data-act="wb-tab" data-val="books">多本并存 (${activeBooks.length})</button>
      <button class="dp-tab ${tab === 'entries' ? 'active' : ''}" data-act="wb-tab" data-val="entries">条目勾选 (${entries.length})</button>
    </div>

    ${tab === 'ai' ? `
      <div class="dp-card">
        <div class="dp-field" style="margin-bottom:8px">
          <span class="dp-label">AI 写入目标世界书（可同时参考所有已挂载的多本世界书）</span>
          <select class="dp-select" id="dp-wb-edit-select">
            ${books.length === 0 ? `<option value="">未检测到酒馆世界书</option>` : books.map(b => `<option value="${esc(b)}" ${b === editBook ? 'selected' : ''}>${esc(b)}</option>`).join('')}
          </select>
        </div>
        <div style="max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:8px;border-radius:11px;background:#0a0b10;border:1px solid var(--dp-line);margin-bottom:9px">
          ${chatHist.length === 0 ? `<div class="dp-empty" style="padding:18px 10px">在这里直接和 AI 对话来新增、修改、润色或删除世界书条目！<br><span style="color:#f9a8d4">例如：“帮我新增一位三阶冷艳女检事官角色条目” 或 “把抽签库里的某条设定改一下”</span></div>` : chatHist.map((m, idx) => `
            <div style="padding:9px 10px;border-radius:11px;background:${m.role === 'user' ? '#1c2336' : '#151724'};border:1px solid ${m.role === 'user' ? 'rgba(86,204,242,0.3)' : 'var(--dp-line)'}">
              <div class="dp-sub" style="font-weight:700;color:${m.role === 'user' ? '#bae6fd' : '#f9a8d4'};margin-bottom:4px">${m.role === 'user' ? '我' : '世界书 AI 架构师'}</div>
              <div class="dp-body-txt" style="white-space:pre-wrap;font-size:12px">${esc(m.text)}</div>
              ${Array.isArray(m.ops) && m.ops.length ? `
                <div class="dp-kv" style="margin-top:7px;border-color:rgba(234,182,118,0.4)">
                  <div style="color:#fde68a;font-weight:700;margin-bottom:5px">待确认世界书变更方案（共 ${m.ops.length} 项 · 写入《${esc(editBook)}》）</div>
                  ${m.ops.map(op => `<div style="margin-bottom:3px">• <b>${esc(String(op.action || '').toUpperCase())}</b> ${esc(op.comment || (op.uid != null ? 'UID:' + op.uid : ''))}</div>`).join('')}
                  <div class="dp-row" style="margin-top:7px">
                    ${m.applied
                      ? `<span class="dp-badge emerald">已写入世界书（可顶部一键撤销）</span>`
                      : `<button class="dp-btn emerald sm" data-act="wb-apply-ops" data-idx="${idx}">${ico('check')}确认写入世界书</button>`}
                  </div>
                </div>` : ''}
            </div>`).join('')}
        </div>
        <div class="dp-wc-input-row">
          <input class="dp-input" id="dp-wb-chat-input" placeholder="告诉 AI 要新增、修改或删除什么条目...">
          <button class="dp-btn primary sm" data-act="wb-chat-send">${ico('send')}发送</button>
        </div>
        ${chatHist.length ? `<div style="margin-top:7px;text-align:right"><button class="dp-btn sm" data-act="wb-chat-clear">清空对话</button></div>` : ''}
      </div>
    ` : ''}

    ${tab === 'books' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:4px">多本世界书并存管理</div>
        <div class="dp-sub" style="margin-bottom:9px">勾选的所有世界书将同时作为 API 背景与 EJS 抽签库来源并存生效；点「设为编辑目标」决定 AI 对话写入哪一本。</div>
        ${books.length === 0 ? `<div class="dp-empty">未检测到酒馆世界书，可点击上方「导入新世界书 JSON」直接创建</div>` : `
          <div class="dp-entry-list" style="max-height:360px">
            ${books.map(b => {
              const checked = activeBooks.includes(b);
              const isEdit = b === editBook;
              return `
                <div class="dp-entry-row" style="justify-content:space-between">
                  <label style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer">
                    <input type="checkbox" data-act="wb-toggle-book" data-book="${esc(b)}" ${checked ? 'checked' : ''}>
                    <span style="font-weight:600;color:${checked ? '#fff' : 'var(--dp-text-2)'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b)}</span>
                  </label>
                  ${isEdit
                    ? `<span class="dp-badge rose">当前编辑目标</span>`
                    : `<button class="dp-btn sm" data-act="wb-set-edit-book" data-book="${esc(b)}">设为编辑目标</button>`}
                </div>`;
            }).join('')}
          </div>`}
      </div>
    ` : ''}

    ${tab === 'entries' ? `
      <div class="dp-card">
        <div class="dp-row" style="justify-content:space-between;margin-bottom:8px">
          <div class="dp-card-title">《${esc(editBook || '未选择')}》条目勾选</div>
          <div class="dp-row" style="gap:5px">
            <button class="dp-btn sm" data-act="wb-select-preset">推荐核心</button>
            <button class="dp-btn sm" data-act="wb-select-all">全选</button>
            <button class="dp-btn sm" data-act="wb-select-none">清空</button>
          </div>
        </div>
        <input class="dp-input" id="dp-wb-search" placeholder="搜索条目标题或关键词..." value="${esc(ui.loreSearch || '')}" style="margin-bottom:8px">
        <div class="dp-entry-list" style="max-height:330px">
          ${filteredEntries.slice(0, 120).map(e => `
            <label class="dp-entry-row" style="cursor:pointer">
              <input type="checkbox" data-act="wb-toggle-uid" data-uid="${e.uid}" ${uidSet.has(e.uid) ? 'checked' : ''}>
              <div style="flex:1;min-width:0">
                <div style="font-weight:600;color:var(--dp-text-0);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">[#${e.uid}] ${esc(e.comment)}</div>
                <div class="dp-sub" style="font-size:10.5px">${e.tokens} tok ${e.constant ? '· 常驻' : ''} ${e.disable ? '· 已禁用' : ''}</div>
              </div>
            </label>`).join('')}
        </div>
      </div>
    ` : ''}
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
  const directory = entries.map(e => `UID:${e.uid} | ${e.comment} | keys:${e.key.join(',')}`).join('\n').slice(0, 5000);
  const wbCtx = await getSelectedContextForAPI();
  const recent = st.loreChatHistory.slice(-6).map(m => `${m.role === 'user' ? '玩家' : 'AI'}: ${m.text}`).join('\n');

  const prompt = `当前写入目标世界书：《${editBook}》（共 ${entries.length} 条）\n条目目录：\n${directory}\n\n当前勾选的多世界书参考内容：\n${wbCtx.text.slice(0, 6500)}\n\n对话记录：\n${recent}`;
  const reply = await callDarknetLLM(cfg.prompts.loreChat, prompt, { jsonMode: false, maxTokens: 3200 });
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
    intel: '情报档案定制（6赛道+NAI4.5词）',
    live: '夜场直播互动（NAI4.5画面词）',
    chat: '加密微信私聊回复',
    forum: '暗网匿名论坛热帖',
    customItem: '黑市 AI 定制道具',
    loreChat: 'AI 对话增改世界书',
    loreWriteChar: '人物写入世界书模板'
  };

  return `
    <div class="dp-tabs">
      <button class="dp-tab ${tab === 'api' ? 'active' : ''}" data-act="set-tab" data-tab="api">API 配置</button>
      <button class="dp-tab ${tab === 'img' ? 'active' : ''}" data-act="set-tab" data-tab="img">NAI v4.5 / 智绘姬</button>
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
          <div class="dp-card-title">智绘姬 (st-chatu8) · NovelAI V4.5 (N5) 生图配置</div>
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
    ` : ''}

    ${tab === 'prompt' ? `
      <div class="dp-card">
        <div class="dp-field">
          <span class="dp-label">选择自定义功能提示词</span>
          <select class="dp-select" id="dp-prompt-key">
            ${Object.entries(promptLabels).map(([k, lb]) => `<option value="${k}" ${promptKey === k ? 'selected' : ''}>${esc(lb)}</option>`).join('')}
          </select>
        </div>
        <textarea class="dp-textarea" id="dp-prompt-editor" style="min-height:190px">${esc((cfg.prompts && cfg.prompts[promptKey]) || DEFAULT_PROMPTS[promptKey] || '')}</textarea>
        <div class="dp-row" style="margin-top:8px">
          <button class="dp-btn primary sm" data-act="set-save-prompt" data-key="${promptKey}">保存提示词</button>
          <button class="dp-btn sm" data-act="set-reset-prompt" data-key="${promptKey}">恢复默认</button>
        </div>
      </div>
    ` : ''}

    ${tab === 'sync' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:6px">扩展联动状态</div>
        <div class="dp-kv">
          <div><b>小白X (LittleWhiteBox) 只读记忆：</b>${lwb.available ? `已联动（读取到 ${lwb.characters.length} 角色 / ${lwb.memories.length} 记忆）` : '当前聊天未检测到小白X记忆'}</div>
          <div><b>正文同步预览长度：</b>${buildMainPromptSyncPreview(sd).length} 字符</div>
        </div>
        <div class="dp-row" style="margin-top:10px">
          <button class="dp-btn gold sm" data-act="dp-export-all">${ico('download')}导出手机全量备份</button>
          <label class="dp-btn sm" style="cursor:pointer">${ico('upload')}导入恢复备份<input type="file" id="dp-import-all-file" accept=".json" style="display:none"></label>
        </div>
      </div>
    ` : ''}
  `;
}

export async function fetchModelsSafe(url, key) {
  return fetchModelList(url, key);
}

export async function runApiQuickTest() {
  return callDarknetLLM('你是连通测试助手，只回答：暗网终端连接正常。', '测试连通性', { jsonMode: false, maxTokens: 40 });
}

export { exportBookAsJson, importJsonAsNewBook };
