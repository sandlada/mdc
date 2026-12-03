# 貢獻指南

歡迎來到 `@sandlada/mdc`！這是一套遵循 Material Design 3 / Material Design 3 Expressive 規範、以 [Lit](https://lit.dev/) 與 Web Components 實作的跨框架 UI 元件函式庫。歡迎任何形式的貢獻——回報問題、提交修補、新增元件、補齊測試、改善文件皆可。

---

## 專案結構

本倉庫採用 pnpm workspace（`pnpm@12`）管理 monorepo，所有套件位於 `packages/`：

| 資料夾 | 套件名稱 | 用途 |
| --- | --- | --- |
| `packages/mdc` | `@sandlada/mdc` | **正式發佈的函式庫套件**，消費者透過 `npm i @sandlada/mdc` 取得。內含全部元件原始碼、建構設定、測試與對外入口。 |
| `packages/dev-app` | `@sandlada/dev-app` | **本地開發 playground**，基於 Vite 提供元件展示、即時熱重載與 demo 預覽，僅供開發使用、不會發佈至 npm。 |
| `packages/docs` | `@sandlada/mdc-docs` | **官方文件網站**，基於 Astro 與 Tailwind CSS 建置，直連 `packages/mdc/src/` 並以隔離 Shadow DOM 渲染各元件 demo，僅供文件站台使用、不會發佈至 npm。 |
| `packages/tests` | `@sandlada/tests` | **端對端與無障礙測試套件**，基於 Playwright 與 `@axe-core/playwright` 驗證真實瀏覽器互動與無障礙合規，不會發佈至 npm。 |

---

## 安裝

於倉庫根目錄執行：

```bash
pnpm install
```

pnpm 會自動解析所有 workspace 的相依套件，無需逐一套件安裝。

---

## pnpm 指令

所有指令皆於**倉庫根目錄**執行：

### 開發與文件網站

| 用途 | 指令 |
| --- | --- |
| 啟動 dev-app 開發伺服器（Vite 熱重載） | `pnpm run dev` |
| 構建 dev-app | `pnpm run build:dev` |
| 預覽 dev-app 構建結果 | `pnpm run preview:dev` |
| 啟動 docs 文件網站（Astro 熱重載） | `pnpm run dev:docs` |
| 構建 docs 文件網站（輸出至 `packages/docs/dist/`） | `pnpm run build:docs` |
| 預覽 docs 構建結果 | `pnpm run preview:docs` |

### 構建 `@sandlada/mdc`

| 用途 | 指令 |
| --- | --- |
| 構建 `@sandlada/mdc` 套件（輸出至 `packages/mdc/build/`） | `pnpm run build` |
| 產出 `@sandlada/mdc` 的 `.d.ts` 型別宣告 | `pnpm run build:dts` |
| 產出 `custom-elements.json`（Custom Elements Manifest） | `pnpm run build:cem` |
| 同時構建所有 workspace 套件 | `pnpm run build:all` |
| 同時產出所有 workspace 套件的型別宣告 | `pnpm run build:dts:all` |

### 測試

| 用途 | 指令 |
| --- | --- |
| 執行 Vitest 單元測試（Node 邏輯測試與 `happy-dom` 互動測試） | `pnpm test` |
| 執行 Playwright 無障礙測試（axe-core 與表單 QA） | `pnpm run test:a11y` |
| 執行 Playwright 真實瀏覽器測試（動畫、媒體查詢、真實焦點） | `pnpm run test:browser` |
| 執行全部 Playwright 端對端測試（`a11y` + `browser`） | `pnpm run test:e2e` |
| 執行所有 workspace 套件的單元測試 | `pnpm run test:all` |

---

## 本地開發流程

### 1. 元件開發（`dev-app`）

```bash
git clone https://github.com/sandlada/mdc.git
cd mdc
pnpm install
pnpm run dev
```

`dev-app` 啟動後可用於瀏覽所有元件、即時預覽修改效果與測試各元件的 `demo/*.demo.html` 用法。

### 2. 文件網站開發（`docs`）

```bash
pnpm run dev:docs
```

`packages/docs` 透過 Vite alias 直接引用 `packages/mdc/src/`，無需預先執行 `pnpm run build`；修改元件原始碼、README 或 `demo/*.demo.html` 皆會即時熱重載。

編寫 `packages/docs` 時請注意：

- **勿在 Astro frontmatter 中 import 元件**：避免 SSR 階段執行 Lit；元件應統一於 `packages/docs/src/scripts/base-imports.ts` 註冊，並在頁面標記中直接使用 `<mdc-*>` 標籤。
- **Demo 片段**：各元件的 `demo/*.demo.html` 會由 `src/lib/registry.ts` 自動收集，並透過 `<mdc-demo>` 在隔離的 Shadow Root 中渲染。

---

## 構建與提交

發佈前或提交 PR 前，建議於倉庫根目錄確認構建與測試皆通過：

```bash
pnpm test
pnpm run build:dts
pnpm run build
pnpm run build:docs
```

- `pnpm run build`：透過 [rolldown](https://rolldown.rs/) 打包，產出 ESM 模組至 `packages/mdc/build/`
- `pnpm run build:dts`：透過 `tsc` 產出型別宣告檔至 `packages/mdc/build/`
- `pnpm run build:cem`：產出 Custom Elements Manifest 至 `packages/mdc/custom-elements.json`
- 編碼規範、元件約定與提交訊息格式（`{type}: {message}`）請參閱根目錄 `AGENTS.md` 及各套件目錄下的 `AGENTS.md`（`packages/*/AGENTS.md`）。

---

## 授權

本專案以 [MIT License](https://opensource.org/licenses/MIT) 授權，Copyright © 2024 Kai-Orion & Sandlada。詳見根目錄 `LICENSE` 檔。

提交貢獻即表示同意以 MIT License 授權你的程式碼。