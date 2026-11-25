# 產業星圖：完整原始碼與移轉指南

這個專案包含實際運行的瀏覽器程式、Worker API、資料快照、資料庫 schema／migration、回歸檢查與更新腳本。`dist/` 是手工維護的**原始碼**，不是可以刪除重建的暫存目錄。

## 交給其他 AI 的指令

> 請先讀 README-RECOVERY.md、package.json、dist/client/index.html、dist/server/index.js。保留現有功能和 classic script 載入順序；不要重新生成一個外觀相似但沒有資料功能的網站。前端在 dist/client，後端在 dist/server/index.js。執行 npm ci、npm run build。按照使用者的新需求做最小修改，驗證桌面／手機／平板、排行到板塊到個股的導覽、圖表縮放與設定持久化。不能虛構行情、主力、新聞、目標價或回測結果。部署前確認行情來源、DB、登入及金流狀態。

## 保留什麼

- 前端：`dist/client` 的 HTML、JS、CSS、圖片、字型、vendor 與 JSON 資料；包含排行榜、分類、圖表、財務及籌碼功能。
- 後端：`dist/server/index.js`，Cloudflare Worker 相容 Request/Response API，使用 `ASSETS` 提供靜態檔案，`DB` 使用 D1。
- 資料庫：`db/schema.ts` 與 `drizzle/*.sql` 是結構，**不是線上資料庫內容的備份**。
- `scripts` 是資料刷新、驗證和回測工具；`package-lock.json` 固定套件版本。
- 瀏覽器亮度、自選股、雙排與圖表偏好存在原網域 localStorage。換網域不會自動搬移。

## GPT 網站無法使用時

1. 保留此完整 ZIP，解壓到自己的電腦或交給其他 AI／工程師。不要只複製 HTML。
2. 安裝 Node.js 22 以上；在專案目錄執行 `npm ci` 和 `npm run build`。build 會檢查原始碼，不會重建 dist。
3. 前端離線檢視可用 `npx vite dist/client --host 127.0.0.1`。這只是畫面與快取資料預覽；Vite 不會自動提供 `/api` 即時行情。
4. 完整移轉使用 Cloudflare Workers + Static Assets + D1。複製 `wrangler.example.jsonc` 為 `wrangler.jsonc`，填入自己建立的 D1 ID；依序套用 drizzle 的 SQL。使用自己的 Cloudflare 帳號登入 Wrangler，再執行 `npx wrangler deploy`。
5. 自有網域綁到新 Worker。先確認首頁、`/api/quotes?symbols=2330.TW`、`/api/ranking-continuity` 和財務 API，再切 DNS。保留舊部署以便回復。
6. Sites 的 `/signin-with-chatgpt` 和信任登入標頭是平台服務；外部部署須另做登入及伺服器驗證，不能信任訪客自行送出的身分標頭。外部移轉初期應停用會員／付費入口，直到驗證完成。

## 不能僅靠原始碼復原的內容

- 線上 D1 會員、訂閱、歷史收盤榜資料；需另外透過原平台匯出，包內沒有聲稱已備份。
- 任何服務密鑰、金流商店憑證與第三方行情授權；應在新主機安全設定，不寫入原始碼。
- 登入服務及已綁定的訂閱。現有付款 webhook 仍是未設定狀態，不能把畫面當成已能收款。
- Yahoo 等上游可延遲、限流或更改格式。30 秒輪詢不等於逐筆即時；若要商業提供即時行情，需另接有再散布權的授權行情。

## 資料與驗證

保留每筆資料的來源及時間。`scripts/backtest-continuity.mjs` 用歷史截斷 K 線重算延續性，報告覆蓋率與限制。它不是未來報酬預測。資料缺漏不能補零或假裝完整。套件版本、原始碼版本與 SHA256 清單隨備份提供。

備份可重現當下程式與隨附快照；不能保證未來第三方介面或原平台帳戶仍可用。要長期獨立運行，請維護自己的主機、資料庫備份、行情授權與更新排程。
