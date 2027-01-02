# 產業星圖 維護注意事項

## 手機／平板操作的修改：上線前一定要跑觸控測試台
- 指令：`node scripts/touch-lab.mjs [情境…] [--device=iphone|ipad|android]`
- 會在本機開網站，以 iPhone 14／iPad Pro 11／Pixel 7 的規格，用 Chrome 真觸控輸入（CDP Input.dispatchTouchEvent）做點、快滑、長按拖曳；瀏覽器會照真機規則判斷捲動或取消拖曳，不要再用網頁內送假 PointerEvent 的方式驗證。
- 錄影與截圖在 output/touch-lab/（不進版控）。全部 ✅ 才上線；新功能要在 SCENARIOS 加一個情境。
- 驗證測試本身有效：可用 `TOUCH_LAB_ROOT=<舊版 dist/client>` 對舊版跑，應該要失敗。

## 首頁載入量：不要把整包歷史放回開站
- 首頁只讀 `data/boot/*.json`（精簡、全市場）；單一個股的長歷史讀 `data/hist/<代號後兩碼>.json`。兩者由 `node scripts/build-boot-data.mjs` 產生（market-days、mops-financials 排程會自動跑），`node scripts/check-boot-data.mjs` 檢查和原始檔一致。
- 改到開站流程時，用 `node scripts/perf-lab.mjs [dist/client] [--profile]` 量中階手機的忙碌時間。2026-12-30 基準：忙碌約 12 秒、最長卡頓約 1.6 秒（改版前 32.6 秒／5.2 秒）。

## 每週題材雷達：付費內容，不可放進 repo
- 內容只存 D1 的 `radar_issues`（issue_date、status、payload），由 `radar-worker.js` 的 `/api/radar` 驗證會員後才給；草稿只有站長看得到，站長在 `/radar.html` 按「發布給會員」才公開。
- 內容 JSON 與社群圖放 repo 以外的資料夾。`node scripts/radar-issue.mjs fill|check|social <issue.json> [輸出資料夾]`：重算漲幅、檢查內容、產生 Threads／X 圖文。
- 改權限或 API 後跑 `node scripts/check-radar.mjs`；改頁面後跑 `node scripts/touch-lab.mjs radar`。
