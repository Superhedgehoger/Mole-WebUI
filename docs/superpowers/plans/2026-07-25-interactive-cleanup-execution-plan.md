# 交互式可视化清理与命令执行页面 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `TerminalView.tsx` from raw terminal output into a modern CleanMyMac-like interactive GUI scanner and selective cleanup wizard, while preserving the raw PTY console as a secondary tab mode.

**Architecture:** Add a structured scanner parser in `server/index.js` that parses `mo clean --dry-run` into category item trees (App Caches, System Caches, Logs, Dev Artifacts, AI Caches, Browser Caches, Messaging Caches, Uninstalled Leftovers, etc.). Build `InteractiveCleanupWizard.tsx` with expandable item checkboxes, category progress bars, quick filter controls ("全选", "清空", "推荐"), and a prominent "一键永久清理 · X.X GB" action button. Integrate with WebSocket for live execution streaming.

**Tech Stack:** React 18, TypeScript, Tailwind CSS v4, Lucide Icons, Express, WebSocket.

## Global Constraints

- Must follow existing Tailwind v4 color variables (`bg-surface-container-lowest`, `border-outline-variant`, `text-primary`, `bg-primary`, `text-on-surface`, etc.)
- Keep 100% backward compatibility with `server/index.js` PTY terminal execution for classic CLI users.
- Provide responsive layout matching the provided GUI mockup design.

---

### Task 1: Backend Scanner Parser & REST API (`server/index.js`)

**Files:**
- Modify: `server/index.js`
- Test: `scratch/test_scanner_api.js`

**Interfaces:**
- Consumes: `MOLE_BIN clean --dry-run` output
- Produces: `GET /api/scan/clean` returning structured JSON category array:
  ```json
  {
    "categories": [
      {
        "id": "app_cache",
        "name": "App 缓存",
        "icon": "Zap",
        "desc": "应用临时文件，下次启动会重新生成",
        "recommended": true,
        "selected": true,
        "totalCount": 192,
        "selectedCount": 192,
        "totalSize": 4005175296,
        "selectedSize": 3994692812,
        "items": [
          { "id": "ac-1", "name": "User app cache", "size": 3900000000, "count": 57, "selected": true },
          { "id": "ac-2", "name": "macOS Help system cache", "size": 27158528, "count": 8, "selected": true },
          { "id": "ac-3", "name": "Maps geo tile cache", "size": 72982528, "count": 8, "selected": true }
        ]
      }
    ],
    "totalSize": 10200000000,
    "recommendedSize": 9500000000
  }
  ```

- [ ] **Step 1: Write backend test script `scratch/test_scanner_api.js`**

```js
import http from 'node:http';

http.get('http://localhost:3001/api/scan/clean', (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    const data = JSON.parse(body);
    console.log('Categories count:', data.categories?.length);
    console.log('Total recoverable size:', data.totalSize);
  });
});
```

- [ ] **Step 2: Add `/api/scan/clean` endpoint to `server/index.js`**

Implement helper function `parseCleanDryRunOutput(stdoutText)` in `server/index.js` and register Express route:
```javascript
app.get('/api/scan/clean', (_req, res) => {
  const proc = spawn(MOLE_BIN, ['clean', '--dry-run']);
  let buf = '';
  proc.stdout.on('data', d => buf += d.toString());
  proc.stderr.on('data', d => buf += d.toString());
  proc.on('close', () => {
    const scanResult = parseCleanDryRunOutput(buf);
    res.json(scanResult);
  });
});
```

- [ ] **Step 3: Run test script to verify endpoint responds with valid JSON**

Run: `node scratch/test_scanner_api.js`
Expected: Status 200, valid categories array.

---

### Task 2: Create `InteractiveCleanupWizard` GUI Component

**Files:**
- Create: `client/src/components/InteractiveCleanupWizard.tsx`
- Modify: `client/src/views/TerminalView.tsx`

**Interfaces:**
- Consumes: `/api/scan/clean` scanner API and WebSocket `channel=exec`
- Produces: Visual category list with checkboxes, itemized expansion, recommend/select-all filters, and execution trigger

- [ ] **Step 1: Build `InteractiveCleanupWizard.tsx` component**

Include:
- Top scan summary header ("准备开始清理 / 关闭未使用应用 / 预计释放空间")
- Search filter input for scanning results
- Expandable category rows with checkboxes (`☑`, `☐`, `➖`), category icons, progress bar, item counters (`已选 192/192`), formatted sizes (`3.72 GB / 3.73 GB`), and expandable detail items
- Bottom summary action bar ("已选 X 项 | 全选 · 清空 · 推荐 | 永久清理 · X.X GB")
- Real-time execution modal / log drawer during cleaning

- [ ] **Step 2: Verify component rendering and state updates**

Test item toggle, select all, deselect all, recommend preset selection, and size recalculation.

---

### Task 3: Integrate Dual-Mode Tabs in `TerminalView.tsx`

**Files:**
- Modify: `client/src/views/TerminalView.tsx`

- [ ] **Step 1: Add mode switch tab bar at the top of `TerminalView.tsx`**

Tab 1: `✨ 可视化交互清理 (GUI Interactive Wizard)`
Tab 2: `🖥️ 经典终端控制台 (Classic PTY Terminal)`

- [ ] **Step 2: Render `InteractiveCleanupWizard` when GUI tab is active, and classic terminal when Terminal tab is active**

- [ ] **Step 3: Run `vite build` to verify clean build without TypeScript errors**

Run: `cd client && ./node_modules/.bin/vite build`
Expected: `✓ built in X.Xs` with zero errors.

---

### Task 4: Full System E2E Test & Verification

**Files:**
- Test: `scratch/test_webui_complete.js`

- [ ] **Step 1: Run comprehensive backend & WebSocket verification**

Run: `node scratch/test_webui_complete.js`
Expected: ALL TESTS PASSED.

- [ ] **Step 2: Verify UI output in browser and confirm goal fulfillment**

Ensure the visual scanner matches the user's requested functionality and interactive ease of use.
