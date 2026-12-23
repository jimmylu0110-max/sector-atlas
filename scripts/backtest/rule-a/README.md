# 規則 A 多年回測

1. GitHub Actions：backtest-data（from/to，多抓前 5 個月暖身）→ backtest-publish（branch=bt-data-<年>）
2. `git clone -b bt-data-<年> --depth 1 <repo> /tmp/bt<年> && gunzip -k /tmp/bt<年>/*.gz`
3. `OUT_DIR=/tmp/sh<年> node scripts/backfill-score-history.mjs /tmp/bt<年> <年>-12-31`
4. `cd scripts/backtest/rule-a && Y=<年> node run.mjs`

已有分支：bt-data-2020 ~ 2025。大盤用 0050（以官方參考價還原），籌碼名次只有三大法人（無主力、大戶）。
