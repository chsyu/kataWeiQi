# 局部題圖掃描：暫緩說明（後續重啟開發用）

> 狀態：**UI 已自掃描頁移除**（自 v0.8.4 掃描簡化版起）  
> 全盤掃描目前路徑：**僅 Moku**（對齊 Kaya；**不**串棋子團／Canvas 自動鎖定；**不**走 OpenCV；OpenCV UI 亦已移除）  
> 本文供日後要「重新開啟局部題圖掃描」時對照，避免重踩取景／填空誤判坑。

---

## 1. 為何暫緩

1. **準度未達可用**：同圖在 Kaya 可判、本地局部幾何常失敗；與全盤 Moku 成功路徑差異大。
2. **取景易衝突**：全盤需要「棋盤幾乎佔滿鏡頭」；局部幾何依賴「角落／中央約 72% 裁切框」與盤邊粗線偵測。兩者引導互斥，曾在共用近滿幅正方形引導後讓局部完全不可用。
3. **古典填空有害**：譜字／螢幕題圖上用扭曲 k-means 或亮度「填空」會灌入大量誤子（曾出現 261 子擠團）。全盤已改為信任 Moku、禁止填空；局部若草率接同一套會再炸。

產品決策：先把**全盤掃描 UI／文案**對齊現行做法，局部功能自 UI 拿掉，程式庫暫留供重啟。

---

## 2. 現行全盤做法（對照）

| 步驟 | 實作位置 | 說明 |
|------|----------|------|
| 取景 | `CameraGuideOverlay` `kind: 'full'` | 近滿幅正方形（約短邊 96%）；拍攝採 `object-cover` **所見即所得**裁切（`objectCoverCrop.ts`） |
| 推論 | `recognizePhotoBoardWithMoku` | moku-v4 ONNX，角點＋棋子；角點取分數最高前四點 |
| 自動鎖定 | `PhotoBoardModal` autoTrace | **僅 Moku**；角點可用即採用並停在對齊角點；`stoneClusterBoard`／`canvasGridVision` 不參與自動路徑 |
| 鎖定後 | 直接採用 Moku 棋子 | 禁止古典／扭曲填空覆寫 |
| OpenCV | `fullBoardVision`／worker | 程式仍在，**掃描頁不再提供開關、自動流程也不呼叫** |

---

## 3. 局部功能原本長什麼樣（重啟檢查清單）

### 3.1 UI（已移除，需重建）

- 模式切換：`完整棋盤`／`局部題圖`（`data-photo-board-scan-mode`、`data-photo-board-partial-mode`）
- 題圖格數：`PARTIAL_SCAN_SIZES`（非僅 9/13/19）
- 自動判斷角落、貼到 19 路角落、取景引導角（TL/TR/BL/BR/center）
- 匯入文案：`匯入 19 路並解題`；`localSolve: { region, autoFrame: true }`
- 相機提示：對齊**角落／中央白框**，不是近滿幅

### 3.2 取景（必須與全盤分開）

檔案：`src/features/scanner/cameraGuideOverlay.tsx`

- 局部應使用 **單位座標約 72% 裁切框**，依角落偏移（`partialFrameRect`）；**不可**與全盤共用近滿幅正方形。
- 拍攝裁切可維持所見即所得，但框內應是「題圖＋可見盤邊」，以利 `detectBorderCorner`。

### 3.3 辨識管線（仍在 repo，UI 未接）

| 模組 | 路徑 | 角色 |
|------|------|------|
| 入口 | `recognizeTsumegoFromImageUrl` | `tsumegoVision.ts` |
| 棋子→格 | `buildPartialBoardFromStonePoints` | `partialGeometry.ts`（軸對齊，忌硬套全盤透視） |
| ROI | `boardRoi.ts`、`roiGridSample.ts` | 木紋區塊＋交叉點採樣 |
| 貼 19 路 | `partialBoardPlacement.ts` | `mapPartialStonesToFullBoard`、`PARTIAL_TARGET_FULL_SIZE = 19` |
| 匯入後 | `Layout.handlePhotoBoardImport` | 仍支援 `options.localSolve`（`frameAsTsumego`／ROI） |

建議重啟時的自動流程（概念）：

```text
選圖／拍攝（角落裁切引導）
  → recognizeTsumegoFromImageUrl({ expectedBoardSize, expectedCorner })
  → 信心／子數過門 → 設定 cornerFractions＋stones
  → 匯入 SGF（komi 0）＋ localSolve.autoFrame
```

**不要**對局部結果跑全盤 Moku 透視 remap，也不要用 warped／亮度 merge 填空。

### 3.4 測試資產（仍保留）

- `test/partialBoardPlacement.test.ts`
- `test/partialGeometry.test.ts`
- 掃描頁 UI 測試已改為「不出現局部模式」；重啟時需把 UI 斷言加回 `test/photoBoardModal.test.tsx`

---

## 4. 重啟開發建議順序

1. **只加回局部模式開關與角落引導**（全盤引導邏輯不動）。
2. 接回 `recognizeTsumegoFromImageUrl`，用固定題圖／實拍回歸子數與角落。
3. 匯入路徑接回 `localSolve`（Layout 已具備）。
4. 再考慮：手動角點後的「僅 Moku remap」或「僅幾何重採」，禁止 fill-merge。
5. OpenCV 若要給全盤斜拍加強，另開開關與 iOS 警告，**勿預設開啟**，且與局部無關。

---

## 5. 相關 commit 錨點（git）

- 雙通道掃描初版：`0.7.0` 起 `features/scanner`
- 局部幾何強化：`0.7.3`–`0.7.4`（先找子再推格、ROI）
- 局部固定貼 19 路：`0.7.7`
- 全盤對齊 Kaya／禁填空：`0.8.0`–`0.8.1`
- 全盤近滿幅引導＋所見即所得：`0.8.2`
- 局部引導曾短暫恢復角落框：`0.8.3`
- **本文件對應：掃描頁移除局部 UI／OpenCV 開關**（見當次升版 commit）

---

## 6. 授權與外部參考

- 全盤主路徑對齊 [kaya-go/kaya](https://github.com/kaya-go/kaya) 的 Moku 行為時採 clean-room；Kaya 為 AGPL，勿整包複製 `board-recognition` 進 MIT 專案。
- 局部幾何原設計參考專案規範中的 img2sgf／純 Canvas 策略（見 `.cursorrules` 功能二／掃描說明），與 Moku 全盤路徑分離維護。
