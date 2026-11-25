# 本次實作與接手狀態

## 已實作

- 原網站保留，新增 14 個產業領域入口；官方產業分類可在未登入狀態觀看。六個產品細分是補充題材，不是對參考網站全部細分分類的完整複製。
- ASIC/IP、SoC、DRAM、記憶體模組、液冷及散熱零組件細分。分類連線代表環節，未宣稱供貨合約。
- 原創手繪機櫃示意圖，點標籤切換產業；圖片不是產品實物照片。
- 排行榜技術欄補充均線結構與偏離率（詳細值在說明中）。分批計分完成後，等待操作結束再更新排行；右上角顯示實際計算範圍及完整總分數量。
- 歷史延續性採當日及之前資料，按原60/40規則重算收盤前20名；每日至少80%目錄股票可評分才形成回測榜。完整觀測20日才給延續分。附每日期間、參與檔數和存活者偏誤說明。
- 目標價顯示開關可保存；使用者可登錄機構、目標價、報告日期及來源，右側價軸標示。這是手動來源登錄，尚未接全市場自動券商目標價供應商。
- 離開 Sites 的 Cloudflare 設定範例與安全的外部入口；會員及付款在外部環境預設關閉，需重新接入驗證。

## 尚未完成／資料限制

- 不保證零延遲行情。每30秒檢查是前端輪詢頻率，Yahoo上游可能延遲；目前也不是全市場逐筆訂閱。
- 分點／主力買賣超目前是盤後來源，不是即時大單或實際主力帳戶資料。未把量價代理冒充主力。
- `score-audit.json` 與 `docs/score-audit.csv` 是當下快照逐檔檢查。基本與新聞來源未覆蓋全市場；完整總分不補零、不重配權重。新財務與新聞在網頁載入後可能增加完整檔數，但不等於已建好全市場伺服器即時計分管線。
- 當前批次計分在瀏覽器進行；伺服器端長期定時採集、共享發布版本與授權行情供應商仍需建置。
- 目標價資料未自動抓齊，不能聲稱已展示各大法人最新目標價。
- 原始碼備份包含隨附JSON快照，不含線上D1資料、帳戶密鑰或原網域localStorage。

## 驗證

`npm run build` 包含三種視窗寬度（390、820、1440）的啟動與互動檢查。`node scripts/check-ranking-continuity.mjs` 驗證歷史時間截斷、前後端計分一致、缺日規則及重複請求不重複計次。尚未宣稱完成所有實機觸控與供應商可用率驗證。

## 可靠來源

- 分類参考：https://aistockmap.com/
- 股票目錄：TWSE / TPEx 官方公開資料（每筆公司保留來源）
- 歷史日行情：https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX 及 https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes
- 券商日報產製時間：https://bsr.twse.com.tw/bshtm/bsWelcome.aspx （盤後，不是盤中即時）
- Cloudflare Worker靜態資產：https://developers.cloudflare.com/workers/static-assets/

## 2026-10-07 follow-up
Industry selected stocks outside the current page are surfaced in an open folding section with sector/global ranks. Off-table peers retain sector rank. Institution target snapshot now includes 12 sourced observations across 7 Taiwan stocks; dated media reports are clearly distinguished from original analyst reports. Global institution filtering persists locally. This is a verified snapshot, not a licensed live institutional report feed.
