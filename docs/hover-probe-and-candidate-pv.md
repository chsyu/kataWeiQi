# 停留探針與候選著手後續 PV

本文件記錄 2026-12 反覆回歸的共存契約，供後續開發／Agent 修改前必讀。

程式內同源註解：`src/utils/hoverProbe.ts` 檔首。  
Cursor 規則：`.cursor/rules/hover-probe-candidate-pv.mdc`（改相關檔時自動載入）。

## 兩個功能分別是什麼

| 功能 | 使用者操作 | 預期畫面 |
|------|------------|----------|
| 停留探針 | 桌機滑鼠在**非選點**合法空點停約 2 秒 | 該點損益分數＋後續變化圖 |
| 候選後續 PV | hover 棋盤選點色圈或右側候選列表列 | 該候選的多手編號變化（淺搜若只有「1」應離樹補算後變長） |

兩者必須**同時可用**，不是互斥開關。

## 真正根因（曾多次誤判）

探針與候選短 PV 補算都走 `gameStore.requestHoverProbe` → 引擎：

```ts
analysisGroup: 'background'
```

引擎 abort 語意（`src/engine/katago/analyzeAbort.ts`）：

- background 必須對 interactive 讓路
- 新的 interactive 請求會 `interactiveToken++`
- 進行中的 background `shouldAbort()` 變 true → 被取消 → `hoverProbe = null`

因此若在探針 `running` 時仍讓 **continuous／ifIdle `runAnalysis`** 立刻重開 interactive，等於反殺探針。  
症狀：冷門 2 秒探測沒了，候選也只剩「1」或沒有後續。

**這不是圖層問題。** 對調 canvas z-index 無法修好 abort，只會在「色圈可見」與「變化圖可見」之間來回震盪。

## 正確防線

1. **`shouldDeferIdleAnalysisForHoverProbe`**  
   `hoverProbe.status === 'running'` 時：
   - continuous loop 休眠等待
   - `runAnalysis({ ifIdle: true })` 開頭直接 return
   - **以及** ifIdle interactive 在 `analyze()` 啟動前再檢查一次（關閉「defer 通過後探針才 running」的 race；否則仍會 `interactiveToken++` 殺 background）

2. **分析佇列**（`src/utils/analysisQueue.ts`）  
   - 進行中的 `hover-probe`／`tenuki` 不被 interactive preempt 取消  
   - 新的 hover-probe 可請 interactive 讓路（`INTERACTIVE_YIELDS_TO`）  
   - 但 continuous **必須**配合第 1 點，否則讓路後立刻重生 interactive 仍會 token++ 殺探針

3. **顯示合併**（`Layout.tsx`）  
   - 優先權：候選列表 hover > 棋盤選點 hover > 探針  
   - 同座標才用 `preferRicherCandidatePv` 合併探針補到的長 PV

4. **Dwell**（`GoBoard.tsx`）  
   - 僅冷門空點（不在選點／熱力圖 map）停留 2 秒才探測  
   - Timer 不得因分析進度重設 `hoverMoveMap` 物件身分而重跑（用布林 gate + ref）  
   - 探測被取消時以短間隔重試（`HOVER_PROBE_RETRY_MS`），勿再空等完整 dwell  
   - **兩段式**：`quick`（低 visits／短時限）先出勝負值＋粗略後續；若 PV 仍短且探針仍佔著該點，自動 `enrich` 補長——體感應接近「停 2 秒就先看到」，而非等 4 秒+

5. **Canvas z-index**（勿對調來「修」另一邊）  
   - PV overlay = **20**（變化圖必須壓過選點）  
   - 選點 hints = **16**  
   - Ghost 探針分數：僅探針就緒時升到 22  
   - **禁止**把 hints 提到 21「拯救色圈」（會藏後續變化）

## 回歸檢查清單

改動探針、佇列、持續分析、GoBoard overlay、Layout hover 合併後：

- [ ] 分析分頁＋**持續分析開著**
- [ ] 冷門空點停 2 秒 → 損益分數＋後續 PV
- [ ] hover 候選色圈 → 多手編號變化（短 PV 可先短暫「1」再補長）
- [ ] hover 右側候選列表 → 同上
- [ ] 兩者交替 hover 都還在

## 相關檔案

| 檔案 | 職責 |
|------|------|
| `src/utils/hoverProbe.ts` | 契約、dwell 常數、合併／合成、defer 守衛 |
| `src/store/gameStore.ts` | `requestHoverProbe`、continuous／`runAnalysis` ifIdle 守衛 |
| `src/utils/analysisQueue.ts` | preempt 保護與 interactive 讓路 |
| `src/components/GoBoard.tsx` | dwell timer、z-index、選點 hit → onHoverMove |
| `src/components/Layout.tsx` | `activeHoverMove` 優先權與短 PV 補算觸發 |
| `src/engine/katago/analyzeAbort.ts` | background vs interactive abort 語意 |
