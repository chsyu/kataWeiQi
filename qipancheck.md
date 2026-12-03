我們現在要在現有的 web-katrain 專案中，從零建立純前端（無後端伺服器）的『雙通道棋盤拍照掃描與識譜功能』。
本模組需要結合相機取景引導與兩種不同的視覺演算法，請參考以下開源專案的設計邏輯來實作，並將所有新程式碼建立在 src/features/scanner/ 目錄下：
1. 相機取景與模式引導介面（新建 src/features/scanner/ScannerCamera.tsx）
• 使用瀏覽器 navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }) 開啟手機後置鏡頭，同時提供 <input type="file" accept="image/*" /> 讓使用者從相簿匯入截圖或照片。
• 在畫面最上層疊加半透明 SVG 網格引導框，讓使用者拍照時直接對齊，提供兩種模式切換：
• 全盤分析模式：顯示完整 $19 \times 19$ 網格引導框。
• 局部死活題模式：顯示角落裁切引導框（支援切換「左上角 / 右上角 / 左下角 / 右下角 / 中央」）。
2. 通道 A：局部死活題純 Canvas 辨識（新建 src/features/scanner/tsumegoVision.ts）
• 演算法參考來源：參考開源專案 hanysz/img2sgf（GitHub: [https://github.com/hanysz/img2sgf](https://github.com/hanysz/img2sgf)）中『先找棋子圓形、再以棋子間距反推網格』的純幾何策略。
• 實作要求：不依賴外部重型庫，直接透過 HTML5 Canvas 2D API 讀取 ImageData：
1. 進行自適應二值化與連通元件分析（Connected-Component Labeling），找出畫面中近似圓形的黑子（低亮度）與白子（高亮度帶陰影邊緣），記錄其中心點 $(x, y)$ 與平均半徑 $r$。
2. 計算所有相鄰棋子中心點的 $X$ 軸與 $Y$ 軸距離差，找出最大公約數作為單位網格間距 $d_x, d_y$。
3. 偵測畫面邊緣是否存在連續高對比的棋盤外框粗黑線，自動判斷題目位於棋盤哪個角落（例如上方與右側有粗線則自動對齊第 19 路與第 1 路），將相對座標轉換為標準 $19 \times 19$ 座標並輸出 SGF 字串（包含 AB 與 AW 標籤）。
3. 通道 B：全盤 OpenCV.js 網格擬合辨識（新建 src/features/scanner/fullBoardVision.ts）
• 套件與演算法參考來源：
• 核心運算庫：使用官方 @techstark/opencv-js（npm 套件，基於 OpenCV 官方倉庫 [https://github.com/opencv/opencv](https://github.com/opencv/opencv) 編譯的純前端 WebAssembly 版本）。
• 演算法邏輯：參考開源專案 skolchin/gbr（GitHub: [https://github.com/skolchin/gbr](https://github.com/skolchin/gbr)）與 Smallfireworks/Traditional-CV-Go-Parser（GitHub: [https://github.com/Smallfireworks/Traditional-CV-Go-Parser](https://github.com/Smallfireworks/Traditional-CV-Go-Parser)）的直線偵測與網格投票法。
• 實作要求：
1. 採用動態載入（Dynamic Import）引入 @techstark/opencv-js，確保未開啟掃描功能時不佔用手機記憶體；且所有建立的 cv.Mat 物件都必須在 try...finally 區塊中呼叫 .delete() 釋放 WASM 記憶體。
2. 影像處理流程：灰階化 $\rightarrow$ 高斯模糊 $\rightarrow$ cv.Canny 邊緣偵測 $\rightarrow$ cv.HoughLinesP 偵測線段 $\rightarrow$ 依角度分群為水平線與垂直線，過濾雜訊並等距內插擬合出完整的 $19 \times 19$ 交叉點座標矩陣。
3. 棋子顏色判定（抗反光）：將影像轉為 HSV 色彩空間（cv.cvtColor(..., cv.COLOR_RGBA2RGB) 再轉 COLOR_RGB2HSV），在每個交叉點半徑 $0.35 \times \text{格距}$ 的圓形區域內計算明度中位數（Median V）與飽和度（S）：明度極低為黑子、明度極高且低飽和度為白子、其餘為空點。
4. 盤面微調確認與對接 web-katrain（新建 src/features/scanner/ScanConfirmModal.tsx）
• 辨識完成後顯示互動預覽棋盤，讓使用者點擊交叉點可快速切換「黑子 $\rightarrow$ 白子 $\rightarrow$ 空點」修正誤判，並提供「下一手輪誰（黑先 / 白先）」與「貼目（Komi）」選項。
• 點擊「開始分析」後，將盤面轉為標準 SGF 字串，呼叫現有 web-katrain 的遊戲載入方法匯入主棋盤，並自動啟動本機 KataGo 進行形勢判斷（或局部死活求解）。
請先安裝 @techstark/opencv-js 依賴套件，並列出你規劃的模組介面定義（TypeScript Interfaces），確認後再分步建立上述四個檔案。」