# 藍新金流（信用卡定期定額）上線步驟

版本：v335（2026-11-24）。這一版已經寫好串接程式，但**預設不收款**。要照下面的順序設定，才會開放付款。

## 付款流程

1. 會員在「我的訂閱」頁填寫電子郵件，並勾選同意自動續訂，接著會轉到藍新付款頁，在那裡輸入信用卡。
2. 第一次訂閱：當天扣 NT$59，可以使用前三天。委託的扣款日設在第 3 天的日期，之後每月同一天扣款。
3. 第一筆付款成功後，網站馬上呼叫藍新的「修改委託內容」（AlterAmt），把之後每期的金額改成 NT$499（藍新客服 2026-11-24 確認當天即可修改）。如果呼叫失敗，網站會在之後有人瀏覽網站時重試，每 10 分鐘最多試一次。
4. 已經用過首期優惠的人：當天扣 NT$499，之後每月同一天扣 NT$499。
5. 每次扣款的結果由藍新背景通知（NotifyURL）送到網站。扣款成功就延長使用期限；失敗只會記錄下來，不會延長。
6. 按「取消自動續訂」時，網站會呼叫藍新的 AlterStatus=terminate 終止委託。藍新確認後，頁面才會顯示「已停止」，已經付費的期間照常可以使用到期滿。

所有付款結果都必須用你的 HashKey 和 HashIV 解得開，而且商店代號、訂單編號、金額都要跟網站自己存的訂單一致，才會開通。同一筆通知重複送來不會重複計算。

## 網址（程式會自動帶給藍新，後台的 API 應用 URL 可以留空）

- 背景通知：`https://你的網域/api/subscription/newebpay/notify`
- 付款後返回：`https://你的網域/api/subscription/newebpay/return`

## 要設定的環境變數（密鑰）

請在 Cloudflare Workers 的「設定 → 變數與機密」裡以「機密」類型輸入，**不要寫進程式碼，也不要貼到聊天裡**。

| 名稱 | 測試階段 | 正式上線 |
|---|---|---|
| `NEWEBPAY_MERCHANT_ID` | 測試商店代號 | 正式商店代號：新網址用 **MS1851854214**（2026-12-11 申請，販售類別「服務」）；舊的 MS1845738566 綁舊 ChatGPT Sites 網址 |
| `NEWEBPAY_HASH_KEY` | 測試 HashKey（32 字元） | 正式 HashKey |
| `NEWEBPAY_HASH_IV` | 測試 HashIV（16 字元） | 正式 HashIV |
| `NEWEBPAY_MODE` | `test` | `production` |
| `NEWEBPAY_TEST_USERS` | 你的「測試用帳號代碼」（顯示在我的訂閱頁），多個用逗號分隔 | 可以刪掉 |
| `NEWEBPAY_CHECKOUT` | 不用設 | `open`（設了才對所有人開放付款） |

在測試模式下，只有 `NEWEBPAY_TEST_USERS` 裡的帳號看得到付款按鈕。這樣陌生人就不能用藍新的測試卡號開通真正的權限。

**用正式商店、自己的卡私下測試：** `NEWEBPAY_MODE=production`，填正式金鑰，`NEWEBPAY_TEST_USERS` 填你的帳號代碼，**不要**設 `NEWEBPAY_CHECKOUT`。這樣只有你看得到付款按鈕，會真的扣款。測完確認沒問題，再加上 `NEWEBPAY_CHECKOUT=open` 對所有人開放。

## 上線前的檢查清單

1. ✅ 藍新正式商店的「信用卡定期定額」已審核啟用（藍新客服 2026-11-24 回信確認）。
2. ✅ AlterStatus／AlterAmt 不需另外申請，串接完成即可使用（同一封回信）。藍新也確認：首期結果會同時送到 ReturnURL 和 NotifyURL；建立委託當天剛好是扣款日時不會重複扣款；下一期依 PeriodPoint 日期扣款。
3. 在 https://cwww.newebpay.com 另外註冊**測試**商店，啟用定期定額，拿到測試用的 HashKey 和 HashIV。
4. 用測試商店把以下情況各跑一次，並記錄結果：
   - 首期 NT$59 付款完成，「我的訂閱」顯示訂閱有效，下次扣款日是第 3 天。
   - 第二天確認藍新後台的委託金額已經變成 NT$499。
   - 付款頁輸入卡號後直接關閉分頁：背景通知仍然會開通。
   - 刷卡失敗：不會開通。
   - 取消自動續訂：藍新後台的委託顯示「終止」。
   - 已經用過首期優惠的帳號：第一筆是 NT$499，而且同一天不會被扣兩次。
5. 退款政策和「付款與續訂說明」裡寫的「目前尚未開放收款」，要改成正式文字。
6. 確認行情資料的商業再散布授權。這一點在 COMMERCIAL-LAUNCH.md 已經列過。
7. 信用卡收款額度：藍新回信說是 NT$200,000，採 30 天滾動計算（不是每月 1 號歸零）；要再提高須註冊企業會員。後台頁面顯示的 NT$40,000 與回信不同，以藍新確認為準。
8. 販售類別：藍新客服建議賣數位訂閱服務時，「直接開立商店審核」（另開一間類別正確的商店送審），而不是只改現有商店的欄位。

## 本機驗證

`node scripts/check-newebpay.mjs` 會用 SQLite 加上模擬的藍新回應，把整個流程跑一遍：測試模式白名單、同意條款、加密內容、偽造／竄改／重複通知、59→499 改價與重試、續扣、扣款失敗、取消、先收到背景通知才回到網站、正式模式的開關。這個測試**不代表**已經和藍新真實環境對接成功，第 4 步一定要做。

## Cloudflare 主機（2026-12-16 更新）

網站已從 ChatGPT Sites 搬到 Cloudflare Workers（Worker 名稱 `sector-atlas`）。登入改用 Google 帳號（`GOOGLE_CLIENT_ID` 已在 `wrangler.jsonc`）。這一版拿掉了入口程式 `portable-worker.js` 裡「付費功能尚未在新主機開放」的整段封鎖，訂閱相關網址改由上面寫好的藍新程式處理；沒有設定藍新機密之前，一樣不能下單、不會扣款。

- 背景通知：`https://sector-atlas.jimmylu0110.workers.dev/api/subscription/newebpay/notify`
- 付款後返回：`https://sector-atlas.jimmylu0110.workers.dev/api/subscription/newebpay/return`
- 正式商店要用綁這個網址的 **MS1851854214**，不是綁舊 ChatGPT Sites 網址的 MS1845738566。

機密輸入位置：Cloudflare 後台 → Workers & Pages → `sector-atlas` → 設定（Settings）→ 變數與機密（Variables and Secrets）→ 新增，類型選「機密（Secret）」。`wrangler.jsonc` 有 `keep_vars: true`，之後重新部署不會把後台設的值清掉。

測試順序：

1. 先設 `NEWEBPAY_MERCHANT_ID`、`NEWEBPAY_HASH_KEY`、`NEWEBPAY_HASH_IV`（測試商店的）和 `NEWEBPAY_MODE=test`。
2. 用 Google 登入網站，打開「我的訂閱」，頁面會顯示「測試用帳號代碼」，格式是 `google:` 加一串數字。
3. 把這串代碼設成 `NEWEBPAY_TEST_USERS`，重新整理後只有你看得到付款按鈕。
4. 照上面「上線前的檢查清單」第 4 步跑一次。

`node scripts/check-portable-payments.mjs` 檢查 Cloudflare 入口：沒機密時全部關閉、測試模式只開給名單內的 Google 帳號、瀏覽器自己送的身分標頭無效。

## 價格調整（2026-12-16）
- 首次訂閱：當天扣 NT$29，可以使用兩週。委託類型仍是「每月」（PeriodType=M、PeriodStartType=2 立即扣首期），扣款日設成第 15 天的日期，所以第二筆在第 15 天扣，之後每月同一天扣。
- 第一筆成功後，網站用「修改委託內容」（AlterAmt）把之後每期改成 NT$299，跟原本 59→499 的做法相同。
- 已經用過首次優惠的人：當天扣 NT$299，之後每月同一天。
- 藍新一張委託只能有一種週期（固定天期 D／每週 W／每月 M／每年 Y），不能「先 14 天再改每月」；上面的做法是用「每月」加上把扣款日放在第 15 天來做到兩週試用。
- 上線前一樣要在測試區（ccore.newebpay.com）跑一次：確認首期 NT$29、下次扣款日是第 15 天、隔天委託金額變成 NT$299。
