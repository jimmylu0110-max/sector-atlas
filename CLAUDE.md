# 產業星圖 維護注意事項

## 手機／平板操作的修改：上線前一定要跑觸控測試台
- 指令：`node scripts/touch-lab.mjs [情境…] [--device=iphone|ipad|android]`
- 會在本機開網站，以 iPhone 14／iPad Pro 11／Pixel 7 的規格，用 Chrome 真觸控輸入（CDP Input.dispatchTouchEvent）做點、快滑、長按拖曳；瀏覽器會照真機規則判斷捲動或取消拖曳，不要再用網頁內送假 PointerEvent 的方式驗證。
- 錄影與截圖在 output/touch-lab/（不進版控）。全部 ✅ 才上線；新功能要在 SCENARIOS 加一個情境。
- 驗證測試本身有效：可用 `TOUCH_LAB_ROOT=<舊版 dist/client>` 對舊版跑，應該要失敗。
