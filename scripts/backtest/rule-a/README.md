# 規則 A 多年回測

1. GitHub Actions：backtest-data（from/to，多抓前 5 個月暖身）→ backtest-publish（branch=bt-data-<年>）
2. `git clone -b bt-data-<年> --depth 1 <repo> /tmp/bt<年> && gunzip -k /tmp/bt<年>/*.gz`
3. `OUT_DIR=/tmp/sh<年> node scripts/backfill-score-history.mjs /tmp/bt<年> <年>-12-31`
4. `cd scripts/backtest/rule-a && Y=<年> node run.mjs`

已有分支：bt-data-2020 ~ 2025。大盤用 0050（以官方參考價還原），籌碼名次只有三大法人（無主力、大戶）。

## 2026-12-27 修正
- 規則改成和網站 focus-trial-rule.js 一致：前三級（前 50 名）、追高看「離前 20 日高點」、籌碼前 200 名或主力近 5 日買超。先前只收前 20 名、離 20 日線，數字作廢。
- `Y=all` 連續 2020～今天；需要 /tmp/tiers26.json（tier_days 匯出）與 MF5=/tmp/mf5pos.json（main_force_history 近 5 日合計為正）。
- 逐筆看圖資料：`S=A|B OUT=/tmp/viz node scripts/backtest/export-trades.mjs`
