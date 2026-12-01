# MDC — AI 編碼代理指南

> `@sandlada/mdc` — Lit + Web Components 的 MD3 / MD3E 元件庫，跨框架可用。Monorepo（`packages/mdc/` 為主），`rolldown` 打包 + `vitest` 測試，基準 Chrome 150+ / CSS Baseline 2026 / ECMA Next。
> 本文件為架構唯一聲明；產品語義以各元件 `README.md`／`demo/` 為準。樣式只用原生 CSS + `src/utils/style/` 本地 token 層（無 schema、無 at-rule 編譯器），拿不準先問。

---

## 1. 編碼風格與範式

- 格式以 `.editorconfig` 為準；TS 一律無行尾分號。
- Copyright：新檔用 MIT（Kai-Orion & Sandlada）；衍生 Google / Material Web 用 Apache-2.0。
- Web Components：一律 `class`（繼承 `LitElement` 或 `Base*`），成員顯式標 `public` / `protected` / `private`，對外只用 HTML 屬性、DOM 事件、Slots，禁框架專屬型別。
- 非 Web Components（工具、算法、tokens）：純函數 + 高階函數 + 數據後置（Data-Last / Currying），以嵌套調用組合，不另設 `pipe`。
- Mixins：接收基類並返回擴充類別的高階函數，以 `composeMixin(...)` 組合。
- 常量命名：模組頂層 `const` 常量（字面量／物件／陣列／`as const`）一律帕斯卡命名（`ButtonVariants`、`CornerKeys`）；禁 `SCREAMING_SNAKE_CASE`（`BUTTON_VARIANTS`）與 `camelCase`（`buttonVariants`）。可呼叫值不算常量——箭頭函式／函式表達式，以及初始化為可呼叫結果者（如 `factory()`），不適用本條常量命名規則（維持既有命名）。類別表達式用帕斯卡類名。函式內局部 `const` 不受此限。模組頂層 `let` 單例同樣用帕斯卡命名。
- 常量配套型別：型別由常量推導，禁手寫重複的字面量聯合型別；型別名與常量名一致（值／型別兩空間合併宣告）。
  - 物件常量：`export type X = (typeof X)[keyof typeof X]`
  - 陣列常量：`export type X = (typeof X)[number]`
  - 鍵名聯集（僅在確實需要鍵名時）：`export type XKeys = keyof typeof X`
  - 禁 `as const satisfies Record<string, X>` 與同名型別併用（自引用循環 → TS2456 / TS7022），改用無 `satisfies` 的 `as const`。
- 常量物件鍵：`as const` 物件常量的元素一律帕斯卡命名（`Standard`、`Text`、`TonalPrimary`）——鍵是 JS 面向的標籤，值是對外 slug。唯一例外為 component definition（`Shared`／`SharedStructural`／`SharedShapes`／`DefaultScheme`／`*Tokens`）：其鍵即 CSS 自訂屬性名，維持 §3 的 token 命名（kebab-case）。

---

## 2. 標準、樣式與錯誤

- 零托底：禁 polyfill、vendor prefix、feature detection fallback、舊版 alias 與 deprecation 過渡期，變遷直接 breaking。
- SSOT 僅約束架構與數據（tokens / 定義）。元件 CSS 直接用 `:host` 注入的 `--_*` 私有變數。
- 禁 CSS 第二參數 fallback（如 `var(--_x, #fff)`）；預設值與回退鏈由 `src/components/{name}/{name}.definition.ts` 經 `createStyleDefinition()` 注入。僅未於 definition 定義的動態計算變數允許 inline fallback。
- 錯誤一律 `throw new Error(...)`；禁返回碼、哨兵值、吞異常。
- `z-index` 約束：全專案僅允許使用 `-1`、`0`、`1` 三個整數取值（`999`、`1000`、`2`、`-2` 等皆為非法值）。多層堆疊透過 `isolation: isolate`、DOM 順序與三層相對語義（`-1` 背景/陰影、`0` 基礎層、`1` 前景/浮層）解決。
- a11y（WCAG 2.2+）：`forced-colors` 用系統色 + 對比外框並覆蓋各互動狀態；`prefers-contrast: more` 加框、`less` 柔化；`reduced-motion` 停動畫；`reduced-transparency` 去半透明與 `backdrop-filter`。

---

## 3. 元件約定

### 檔案與目錄

閱讀優先級：`{name}.interface.ts` → `{name}.ts`（`@customElement('mdc-{name}')`）→ `internal/base-{name}.ts` → `{name}.style.ts`（樣式集中管理，禁 `base-*.style.ts`）。

```
packages/mdc/src/components/{name}/
├── {name}.ts
├── {name}.style.ts
├── {name}.interface.ts
├── {name}.definition.ts
├── {name}-options.mixin.ts        # 可選
├── demo/{comp-name}.{prop}.demo.html
└── internal/base-{name}.ts
```

### 渲染與狀態

- 非 host 根元素用 `getRenderClasses()` + `classMap`；host 自身用 `getHostClasses()`；子類 spread `super` 結果再擴展。
- 狀態三軸（不適用可省略）：`variant`（如 `filled` / `outlined` / `text`）、`size`（`extra-small` ~ `extra-large`）、`shape`（`round` / `square`）。
- 介面三檔（複數 + `IMDC` 前綴）：`IMDC{Pascal}Attributes`（純輸入屬性）、`IMDC{Pascal}Events`（`'event-name': EventType` 映射）、`IMDC{Pascal}`（繼承 `LitElement` + Attributes + mixins / 方法）。
- 新元件步驟：定 interface → 寫 `internal/base-{name}.ts`（複雜者）→ 寫 `{name}.ts` → 加 `components/{name}/{name}.definition.ts` → 於 `components/{name}/index.ts` 導出 → 於 `packages/mdc/package.json` `"exports"` 補上 `"./components/{name}/index"` → 更新 `dev-app`（`packages/dev-app/shared/base-imports.ts` 與 `packages/dev-app/components/{name}/index.html`）。
- Barrel：深層資料夾以 `index.ts` 導出、外部禁直引內檔；禁 `utils/index.ts` 與 `components/index.ts` 頂層大桶。
- Token 命名：`[狀態-]?[尺寸-]?[元素-][屬性][-selected|-checked]?`。預設狀態加 `enabled-`；容器屬性帶 `container-*`；圓角展四角；Margin / Padding 拆四邊；文字備齊 `font`、`size`、`leading`、`weight`、`tracking`、`opacity`。comp def 一律用 `leading` 表示 line-height，禁 `line-height` 後綴（與 `expandTypescale` 的 `${prefix}-leading` 一致；樣式側 CSS 屬性仍寫 `line-height`）。
- Demo：`demo/{comp-name}.{prop}.demo.html`，純 HTML 片段，每個 `@property` 一個檔案。

---

## 4. 測試與 Spec

- 黑盒先行：期望值依規格獨立推導，禁以實際輸出回填；失敗時只修源碼不改斷言（除非規格變更）；流程 Red → Green → 重構。
- 快速失敗：非法輸入顯性失敗（`throw new Error(...)`），禁靜默透傳、修復、吞異常。token 值只允許靜態量與普通 record，數組直接拋錯（無 schema 可命名位置項）；樣式是原生 CSS，禁止自創 at-rule。
- 驗證：`pnpm test` 目標全綠；僅容忍已知基線清單，清单外新增失敗必須清零。
- token 層唯一源：`packages/mdc/src/utils/style/`（`createStyleDefinition` 單參數、`expandShape`／`expandPadding`／`expandMargin`／`expandTypescale`、`stringifyTokens`／`overrideTokens`）；深層 `internal/` 禁外部直引。
- `@version`：僅對外契約在檔頭 docblock 首行標 CalVer；agent 禁 bump 或改寫。

---

## 5. 構建、提交與避坑

- 指令（根目錄執行）：`pnpm run build` / `pnpm run build:dts` / `pnpm test`；細節見 `package.json`。
- 入口：`utils`、`mdc/*` 子路徑；token 層經 `src/utils/style` 本地引用，禁外部包。
- 提交 / 分支：`{type}: {message}`（`feat | chore | docs | refactor | fix | ai | test | extension`，可加範圍如 `feat(button)`）；分支 `type/name`。
- 避坑：
  1. 動畫用即時 Chrome CDP + 真實延時驗證；headless `--virtual-time-budget` 會凍結 `@layer` 陰影樹動畫。
  2. 共用狀態 class（如 `.indeterminate`）須以 variant 限縮（如 `:host([variant='circular']) .indeterminate`）。
  3. `css` 模板註解內禁反引號。
  4. Slider 垂直標準模式（下至上遞增）視 `isVisualReversed` 為倒序，原生 input 設 `dir="rtl"`。
  5. Demo 內聯互動及元件內部 ID / 選擇器查詢（如 `for`、`scroll-target`）須優先使用 `this.getRootNode()`（ShadowRoot 相容），不可僅依賴 `document.getElementById` / `document.querySelector`。
  6. 使用 WAAPI 對帶 `min-height` 約束的容器做高度動畫或滾動擦洗時，關鍵影格須同時包含 `height` 與 `minHeight`，避免被 CSS `min-height` 鉗制導致跳變。
  7. 勿在父容器對 `::slotted(mdc-icon-button)` 強設 `height: 48px`（其內部 `40px` 容器會貼頂上偏），應由外層 `48px` 容器以 flex 置中。
  8. 謹慎使用 WAAPI（`element.animate()`）的 `fill: 'forwards'`／`'both'`：僅在確需維持終態（如交錯退場等待全體完成）時使用，並在隱藏／收起完成後或下次進場動畫啟動前，透過 `anim.cancel()`（或先 `commitStyles()` 再 `cancel()`）清理殘留動畫，避免後續進場結束時回落至舊終態導致閃爍或消失。
  9. 帶 `gap` 的 flex／grid 容器若包裹可選 `<slot name="...">`（如前導圖示），未傳入屬性且無 slotted 子節點時須以 `@slotchange` + `?hidden` 搭配 `[hidden] { display: none; }` 隱藏包裹元素，避免空容器佔用 `gap` 造成左右內距不對稱。
  10. `expandPadding` / `expandMargin` 僅接受 CSS 邏輯鍵（`all`、`block`、`inline`、`blockStart`、`blockEnd`、`inlineStart`、`inlineEnd`），並生成 `--_*-inline-start` 等變數；誤用 `top`/`bottom`/`start`/`end` 會拋出 `object cannot be empty` 錯誤。
  11. `*.dom.spec.ts` 檔頭須加 `// @vitest-environment happy-dom`；透過 `innerHTML` 解析的容器元件除了在 `connectedCallback`／`slotchange` 收集子元件外，亦應在 `willUpdate` 檢查補收，確保首幀即完整渲染。
  12. 測量元件自然尺寸做 WAAPI 寬高動畫時，須以 `getBoundingClientRect()[dimension]`（保留亞像素精度）取代整數取整的 `scrollWidth`/`scrollHeight`（否則低於實際寬度 `0.1–0.5px` 會觸發 `text-overflow: ellipsis`）；緩存初始尺寸時應於 `document.fonts.ready`（無運行中動畫時）靜默刷新，避免字體晚載入導致首次狀態切換誤動畫；橫向寬度動畫期間應暫時將目標元素 `style.textOverflow` 設為 `'clip'` 並於結束／取消時還原，防止動畫中閃現省略號。
  13. 實作含 `popup`／`popover` 的浮層與子選單（`submenu`）元件時，須嚴守三項時序約束：(a) **生命週期順序**：開啟為 `mounted` → `showPopover()` →（有錨點／浮層才 await）定位解析實際方向 → 設 `placed` 與錯峰延遲 → 進場動畫；關閉為級聯收起子選單 → 設 `closing`／`inert` → 等待退場動畫結束 → 再 `hidePopover()` 與停止定位追蹤。(b) **懸停與焦點保護**：`focusin` 須立即清除關閉計時器，`scheduleClose()` 及其回呼與父選單兄弟行移入計時器均須檢查 `hasFocusWithin()`（`:focus-within` 或 `shadowRoot.activeElement`），焦點仍在子選單或觸發器內時不得自動關閉。(c) **觸發器點擊不誤關**：展開中或已展開的子選單再次點擊觸發器時不應執行 `toggle` 關閉（僅在 `!open || isHiding` 時開啟），並避免在 `updated()` 內回寫 `@state()` 造成二次排程。
