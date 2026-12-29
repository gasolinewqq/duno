// Apps 9-10: Worldbook Studio (Per-Entry Picker + Live Chat Editor w/ Diff & Undo + Import/Export) & Settings / Prompt Workshop / Main Sync Console

import { ico, esc } from './icons.js';
import { loadConfig, saveConfig, loadPhoneState, savePhoneState, DEFAULT_PROMPTS } from './storage.js';
import { readMvuVars, buildMainPromptSyncPreview } from './mvu.js';
import { readLittleWhiteBoxMemory } from './lwb.js';
import { callDarknetLLM, fetchModelList, extractJsonBlock } from './llm.js';
import { detectChatu8Status } from './chatu8.js';
import {
  listWorldbooks, getBookEntriesList, getSelectedContextForAPI, estimateTokens,
  applyWorldbookOps, undoLastWorldbookOp, refreshParsedWorldbook
} from './worldbook.js';

const PROMPT_LABELS = {
  bounty: '1. 暗网悬赏委托生成提示词',
  intel: '2. 定向人物情报补全提示词',
  customItem: '3. 黑市自定义物品/道具提示词',
  loreWriteChar: '4. 人物情报转正写入世界书提示词',
  loreChat: '5. 世界书实时对话修改提示词',
  live: '6. 暗网夜场直播间生成提示词',
  chat: '7. 加密私聊 / CAD遥控 / 秘密群聊提示词',
  forum: '8. 暗网匿名论坛热帖生成提示词'
};

/* ==================== APP 9: 世界书工坊 ==================== */
export async function renderLorebookApp(ctxUi) {
  const cfg = loadConfig();
  const st = loadPhoneState();
  const books = await listWorldbooks();
  if (!cfg.selectedBook && books.length) {
    cfg.selectedBook = books.find(b => b.includes('现代魔导学院')) || books[0];
    saveConfig(cfg);
  }
  const tab = ctxUi.loreTab || 'picker'; // 'picker' | 'chat' | 'io'
  const entries = cfg.selectedBook ? await getBookEntriesList(cfg.selectedBook) : [];
  const uidSet = Array.isArray(cfg.selectedEntryUids) ? new Set(cfg.selectedEntryUids.map(Number)) : null;
  const search = String(ctxUi.loreSearch || '').trim().toLowerCase();
  const filtered = entries.filter(e => !search || e.comment.toLowerCase().includes(search) || e.key.join(',').toLowerCase().includes(search));
  const selInfo = await getSelectedContextForAPI();

  return `
    <div class="dp-card">
      <div class="dp-card-head">
        <span class="dp-card-title">${ico('lorebook')}目标世界书</span>
        <span class="dp-badge cyan">已喂给API：${selInfo.count}条 · 约${selInfo.tokens} tok</span>
      </div>
      <div class="dp-row">
        <select class="dp-select" id="dp-wb-select" style="flex:1">
          ${books.length ? books.map(b => `<option value="${esc(b)}" ${b === cfg.selectedBook ? 'selected' : ''}>${esc(b)}</option>`).join('') : '<option value="">未检测到世界书（请确认在酒馆内运行）</option>'}
        </select>
        <button class="dp-btn sm" data-act="wb-rescan" title="重新扫描抽签库与全部内置角色">${ico('refresh')}扫描</button>
      </div>
    </div>

    <div class="dp-tabs">
      <button class="dp-tab ${tab === 'picker' ? 'active' : ''}" data-act="wb-tab" data-tab="picker">条目逐条勾选 (${entries.length})</button>
      <button class="dp-tab ${tab === 'chat' ? 'active' : ''}" data-act="wb-tab" data-tab="chat">实时对话修改栏</button>
      <button class="dp-tab ${tab === 'io' ? 'active' : ''}" data-act="wb-tab" data-tab="io">导入 / 导出</button>
    </div>

    ${tab === 'picker' ? `
      <div class="dp-card">
        <div class="dp-row" style="margin-bottom:8px">
          <input class="dp-input" id="dp-wb-search" style="flex:1" value="${esc(ctxUi.loreSearch || '')}" placeholder="搜索条目名称或关键词..." />
          <button class="dp-btn sm" data-act="wb-preset" data-mode="smart">仅勾暗网+抽签库</button>
          <button class="dp-btn sm" data-act="wb-preset" data-mode="enabled">全选启用</button>
          <button class="dp-btn sm danger" data-act="wb-preset" data-mode="none">清空</button>
        </div>
        <div style="max-height:360px;overflow-y:auto;padding-right:3px">
          ${filtered.length ? filtered.slice(0, 160).map(e => {
            const checked = uidSet ? uidSet.has(e.uid) : (!e.disable && /暗网|抽签库|阶级|身材|世界观\/社会|职业/.test(e.comment));
            return `
            <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 4px;border-bottom:1px dashed rgba(255,255,255,0.06);cursor:pointer;font-size:11.5px">
              <span style="display:flex;align-items:center;gap:7px;min-width:0;flex:1">
                <input type="checkbox" data-act="wb-toggle-uid" data-uid="${e.uid}" ${checked ? 'checked' : ''} />
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${e.disable ? 'opacity:.5;text-decoration:line-through' : ''}">[${e.uid}] ${esc(e.comment)}</span>
              </span>
              <span class="dp-badge" style="font-size:9.5px">${e.constant ? '常驻' : '绿灯'} · ${e.tokens}t</span>
            </label>`;
          }).join('') : '<div class="dp-empty">未找到匹配条目。</div>'}
          ${filtered.length > 160 ? `<div style="font-size:10.5px;color:var(--dp-text-2);padding:6px;text-align:center">仅展示前 160 条，请使用上方搜索精确筛选。</div>` : ''}
        </div>
      </div>
    ` : tab === 'chat' ? `
      <div class="dp-card">
        <div class="dp-card-head">
          <span class="dp-card-title">${ico('spark')}世界书实时协同对话（仅读取上面勾选的条目）</span>
          <div class="dp-row">
            ${st.loreUndoStack.length ? `<button class="dp-btn sm gold" data-act="wb-undo">${ico('undo')}撤销上次修改 (${st.loreUndoStack.length})</button>` : ''}
            <button class="dp-btn sm danger" data-act="wb-chat-clear">清空对话</button>
          </div>
        </div>
        <div class="dp-chat-box" style="max-height:310px">
          ${st.loreChatHistory.length ? st.loreChatHistory.map((m, idx) => `
            <div class="dp-msg ${m.role === 'user' ? 'user' : 'ai'}">
              <div class="dp-msg-sender">${m.role === 'user' ? '你' : '世界书架构师'}</div>
              <div>${esc(m.text)}</div>
              ${Array.isArray(m.ops) && m.ops.length ? `
                <div style="margin-top:8px;padding:8px;border-radius:9px;background:rgba(9,10,18,0.72);border:1px solid rgba(244,114,182,0.42)">
                  <div style="font-size:11px;font-weight:700;color:var(--dp-gold);margin-bottom:5px">检测到 ${m.ops.length} 项待应用的世界书改动：</div>
                  ${m.ops.map(op => `<div style="font-size:10.5px;padding:2px 0;color:var(--dp-text-1)">· [${esc(op.action)}] ${esc(op.comment || ('UID:' + op.uid))}</div>`).join('')}
                  <div class="dp-row" style="margin-top:7px">
                    <button class="dp-btn primary sm" data-act="wb-apply-ops" data-idx="${idx}" ${m.applied ? 'disabled' : ''}>${ico('check')}${m.applied ? '已写入世界书' : '确认应用到世界书'}</button>
                  </div>
                </div>` : ''}
            </div>`).join('') : '<div class="dp-empty">在下方直接告诉我你想改哪条设定、扩充哪个抽签库或新增什么规则。<br>AI 会先给出改动方案卡片，你点确认才会写入世界书，且随时可一键撤销！</div>'}
        </div>
        <div class="dp-row" style="margin-top:8px">
          <textarea class="dp-textarea" id="dp-wb-chat-in" style="min-height:54px;flex:1" placeholder="例如：把勾选的暗网商店条目里新增一个新礼盒，或者润色 UID:317993 的任务描述..."></textarea>
          <button class="dp-btn primary" data-act="wb-chat-send" ${ctxUi.busy ? 'disabled' : ''}>${ico('send')}发送</button>
        </div>
      </div>
    ` : `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">${ico('download')}世界书 JSON 导入 / 导出</div>
        <div class="dp-row" style="margin-bottom:9px">
          <button class="dp-btn primary sm" data-act="wb-export">${ico('download')}导出当前世界书 (.json)</button>
          <label class="dp-btn sm" style="cursor:pointer">${ico('upload')}导入 JSON 覆盖当前世界书<input type="file" id="dp-wb-import-file" accept=".json" style="display:none" /></label>
        </div>
        <div style="font-size:11px;color:var(--dp-text-2)">导入覆盖前会自动存一份撤销快照，写错了随时可点「撤销上次修改」秒回退。</div>
      </div>
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">${ico('vault')}暗网手机全量数据包备份 / 恢复</div>
        <div class="dp-row">
          <button class="dp-btn gold sm" data-act="dp-export-all">${ico('download')}导出手机数据+提示词备份</button>
          <label class="dp-btn sm" style="cursor:pointer">${ico('upload')}导入恢复手机备份<input type="file" id="dp-import-all-file" accept=".json" style="display:none" /></label>
        </div>
      </div>
    `}
  `;
}

export async function sendLorebookChat(userText) {
  const cfg = loadConfig();
  if (!cfg.selectedBook) throw new Error('请先在顶部选择一本目标世界书');
  const st = loadPhoneState();
  st.loreChatHistory.push({ role: 'user', text: userText });
  savePhoneState(st);

  const wbCtx = await getSelectedContextForAPI();
  const sysMsg = `${cfg.prompts.loreChat}\n\n【当前选定世界书：${cfg.selectedBook} · 已勾选参考条目(${wbCtx.count}条)】\n${wbCtx.text.slice(0, 26000)}`;
  const hist = st.loreChatHistory.slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }));
  const reply = await callDarknetLLM([{ role: 'system', content: sysMsg }, ...hist], { maxTokens: 3600 });

  const opsMatch = reply.match(/```json_ops\s*([\s\S]*?)```/i);
  let ops = [];
  if (opsMatch) {
    const parsed = extractJsonBlock(opsMatch[1]);
    if (Array.isArray(parsed)) ops = parsed;
  }
  const cleanText = reply.replace(/```json_ops[\s\S]*?```/i, '').trim() || '已为你整理好世界书变更方案，请核对下方改动卡片并点击确认应用。';
  st.loreChatHistory.push({ role: 'ai', text: cleanText, ops, applied: false });
  savePhoneState(st);
}

/* ==================== APP 10: 终端设置 & 提示词工坊 & 正文同步总控台 ==================== */
export function renderSettingsApp(ctxUi) {
  const cfg = loadConfig();
  const sd = readMvuVars().stat_data;
  const c8 = detectChatu8Status();
  const tab = ctxUi.setTab || 'api'; // 'api' | 'prompts' | 'sync'
  const syncText = buildMainPromptSyncPreview(sd);
  const pKey = ctxUi.promptKey || 'bounty';

  return `
    <div class="dp-tabs">
      <button class="dp-tab ${tab === 'api' ? 'active' : ''}" data-act="set-tab" data-tab="api">API 与智绘姬生图</button>
      <button class="dp-tab ${tab === 'prompts' ? 'active' : ''}" data-act="set-tab" data-tab="prompts">分功能提示词工坊</button>
      <button class="dp-tab ${tab === 'sync' ? 'active' : ''}" data-act="set-tab" data-tab="sync">正文同步总控台</button>
    </div>

    ${tab === 'api' ? `
      <div class="dp-card">
        <div class="dp-card-head">
          <span class="dp-card-title">${ico('settings')}独立 API 引擎配置（0 污染主聊天）</span>
          <span class="dp-badge ${cfg.apiMode === 'custom' ? 'sakura' : 'cyan'}">${cfg.apiMode === 'custom' ? '独立 API 模式' : '酒馆原生兜底'}</span>
        </div>
        <div class="dp-row" style="margin-bottom:8px">
          <button class="dp-btn sm ${cfg.apiMode === 'custom' ? 'active' : ''}" data-act="set-api-mode" data-mode="custom">独立 OpenAI 兼容 API（推荐）</button>
          <button class="dp-btn sm ${cfg.apiMode === 'st' ? 'active' : ''}" data-act="set-api-mode" data-mode="st">酒馆助手 generateRaw 兜底</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:7px">
          <input class="dp-input" id="dp-api-url" value="${esc(cfg.apiUrl)}" placeholder="API 地址（例如 https://api.openai.com/v1 或中转站地址）" />
          <input class="dp-input" id="dp-api-key" type="password" value="${esc(cfg.apiKey)}" placeholder="API Key（仅保存在当前浏览器本地）" />
          <div class="dp-row">
            <input class="dp-input" id="dp-api-model" style="flex:1" list="dp-model-datalist" value="${esc(cfg.apiModel)}" placeholder="模型名（可直接填或点右侧拉取）" />
            <datalist id="dp-model-datalist">${(ctxUi.fetchedModels || []).map(m => `<option value="${esc(m)}"></option>`).join('')}</datalist>
            <button class="dp-btn sm" data-act="set-fetch-models">${ico('refresh')}拉取模型</button>
          </div>
          <div class="dp-grid-2">
            <input class="dp-input" id="dp-api-temp" type="number" step="0.05" min="0" max="2" value="${cfg.temperature}" placeholder="Temperature (0.85)" />
            <input class="dp-input" id="dp-api-max" type="number" step="100" min="500" max="16000" value="${cfg.maxTokens}" placeholder="Max Tokens (2400)" />
          </div>
          <div class="dp-row" style="margin-top:3px">
            <button class="dp-btn primary sm" data-act="set-save-api">${ico('check')}保存配置</button>
            <button class="dp-btn sm" data-act="set-test-api">测试连通性</button>
          </div>
        </div>
      </div>

      <div class="dp-card">
        <div class="dp-card-head">
          <span class="dp-card-title">${ico('image')}st-chatu8（智绘姬）跨插件联动生图</span>
          <span class="dp-badge ${c8.ready ? 'emerald' : 'rose'}">${c8.ready ? '已就绪' : '未连接'}</span>
        </div>
        <div style="font-size:11px;color:var(--dp-text-2);margin-bottom:8px">${esc(c8.reason)}</div>
        <label style="font-size:11.5px;display:flex;align-items:center;gap:6px;margin-bottom:7px">
          <input type="checkbox" id="dp-c8-on" ${cfg.chatu8Enabled ? 'checked' : ''} /> 启用智绘姬生图（自动复用你已在智绘姬配好的 NAI / SD / ComfyUI / Banana 后端）
        </label>
        <input class="dp-input" id="dp-img-pre" value="${esc(cfg.imgPrefix)}" placeholder="正面画风前缀 tags..." style="margin-bottom:6px" />
        <input class="dp-input" id="dp-img-neg" value="${esc(cfg.imgNegative)}" placeholder="负面词 negative tags..." style="margin-bottom:7px" />
        <button class="dp-btn primary sm" data-act="set-save-img">${ico('check')}保存生图配置</button>
      </div>
    ` : tab === 'prompts' ? `
      <div class="dp-card">
        <div class="dp-card-title" style="margin-bottom:8px">${ico('spark')}选择要编辑的功能提示词</div>
        <select class="dp-select" id="dp-prompt-key" style="margin-bottom:8px">
          ${Object.entries(PROMPT_LABELS).map(([k, lbl]) => `<option value="${k}" ${k === pKey ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
        </select>
        <textarea class="dp-textarea" id="dp-prompt-editor" style="min-height:240px;font-size:11.5px">${esc(cfg.prompts[pKey] || DEFAULT_PROMPTS[pKey])}</textarea>
        <div class="dp-row" style="margin-top:8px;justify-content:space-between">
          <button class="dp-btn danger sm" data-act="set-reset-prompt" data-key="${pKey}">恢复本项默认</button>
          <button class="dp-btn primary sm" data-act="set-save-prompt" data-key="${pKey}">${ico('check')}保存此提示词</button>
        </div>
      </div>
    ` : `
      <div class="dp-card">
        <div class="dp-card-head">
          <span class="dp-card-title">${ico('pulse')}小白X (LittleWhiteBox) 只读记忆联动状态</span>
          ${(() => {
            const l = readLittleWhiteBoxMemory();
            return `<span class="dp-badge ${l.connected ? 'emerald' : 'gold'}">${l.connected ? '已实时接通' : '待检测摘要数据'}</span>`;
          })()}
        </div>
        ${(() => {
          const l = readLittleWhiteBoxMemory();
          return `<div style="font-size:11px;color:var(--dp-text-2);line-height:1.55">
            零入侵只读解析 <code>chat_metadata</code> 中的小白X剧情总结：自动发现主线登场人物 <strong>${l.characters.length}</strong> 位、关键事件 <strong>${l.events.length}</strong> 条、人物状态事实 <strong>${l.facts.length}</strong> 条、经历弧光 <strong>${l.arcs.length}</strong> 条，自动注入加密私聊/群聊（未触发总结时优雅降级为 MVU + 最近4楼正文）。
          </div>`;
        })()}
      </div>
      <div class="dp-card">
        <div class="dp-card-head">
          <span class="dp-card-title">${ico('pulse')}正文 AI 同源同步预览（配合世界书 v3.0）</span>
          <span class="dp-badge cyan">约 ${estimateTokens(syncText)} tokens</span>
        </div>
        <div style="font-size:11px;color:var(--dp-text-2);margin-bottom:8px">以下内容将在下一轮主聊天时由世界书 uid=1 原样精准喂给正文 AI（包括进行中委托目标的全套抽签属性+人种/52款发型+验货细则、开启同步的情报人物全套属性与勾选的密聊摘要）：</div>
        <pre style="white-space:pre-wrap;word-break:break-word;font-size:11px;line-height:1.55;padding:10px;border-radius:10px;background:rgba(9,10,18,0.8);border:1px solid rgba(255,255,255,0.09);max-height:330px;overflow-y:auto;margin:0">${esc(syncText || '当前暂无进行中委托或开启同步的情报（本轮正文注入 0 tokens）。')}</pre>
      </div>
    `}
  `;
}

export async function runApiQuickTest() {
  const txt = await callDarknetLLM([{ role: 'user', content: '请只回复「连接成功」四个字。' }], { maxTokens: 64, temperature: 0.1 });
  return txt;
}

export async function fetchModelsSafe(url, key) {
  return await fetchModelList(url, key);
}

export async function applyOpsSafe(bookName, ops) {
  return await applyWorldbookOps(bookName, ops);
}

export async function undoOpsSafe() {
  return await undoLastWorldbookOp();
}

export async function rescanBookSafe() {
  return await refreshParsedWorldbook(true);
}
