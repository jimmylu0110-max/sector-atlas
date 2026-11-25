# Classification review ledger — 2026-11-21

## 2026-11-22 batch (pending application)

Existing official category for all three: 電機機械 (official-05). All already appear in additionalMembers.power; none is in existing finerIndustryGroups.heavy-electric (變壓器／配電設備). Preserve official categories and supported secondary application tags; add the existing fine sector rather than equating broad power membership with identical products or confirmed AI revenue.

|Symbol|Proposed existing fine-sector mapping and role|Primary evidence|Limits|
|---|---|---|---|
|1513 中興電|heavy-electric: GIS / high-voltage switching, protection and distribution equipment|https://www.chem.com.tw/tc/products_info.aspx?Class1=1&Class2=1157|Do not label as primarily a transformer manufacturer; other businesses and current revenue weights need separate confirmation|
|1514 亞力|heavy-electric: switchgear, transformers and power distribution; retain UPS as a separate product application|https://www.allis.com.tw/zh-tw/product/search and https://www.allis.com.tw/zh-tw/product-c59235/不斷電電源系統-UPS.html|Product availability does not establish primary revenue mix or a confirmed AI customer contribution|
|1519 華城|heavy-electric: power/distribution transformers, switchgear and distribution equipment|https://www.fortune.com.tw/tw/about_concept.aspx and https://www.fortune.com.tw/tw/product_list.aspx?Id=22&Type=1|Charging/storage applications remain secondary labels pending revenue evidence|

These are documentation-only proposals, not live classification changes. Reviewed total: 15 companies including the 12 below. No classification persistence endpoint exists in the inspected server source.

Status: recommendations only; NOT applied to website classification or published. Official exchange categories must remain unchanged. No classification write API was found in the current published server. All proposed food refinements belong under existing consumer / official-02; the proposed detailed nodes do not yet exist.

## This batch

|Symbol|Current|Proposed refinement / supply-chain role|Evidence|Remaining confirmation|
|---|---|---|---|---|
|1231 聯華食|食品工業 only|Branded snacks and convenience-store ready meals; food manufacturing serving retail channels|https://esg.lianhwa.com.tw/2025-governance-integrity/ and https://www.lianhwa.com.tw/info/rte-foods|Current revenue mix before ranking primary vs secondary; do not confuse with 1229|
|1232 大統益|食品工業 only|Soybean processing, vegetable oil and soybean meal; upstream inputs for food processors and feed producers|https://www.ttet.com.tw/index.php?lang=cht&temp=intro and https://www.ttet.com.tw/index.php?lang=cht&temp=tech|Trading revenue must be distinguished from processing; no speculative new business tags|
|1234 黑松|食品工業 only|Beverage manufacturing/brands plus alcohol agency/distribution|https://www.heysong.com.tw/investor/company-info/ and https://www.heysong.com.tw/about/organization/|Latest revenue split; do not describe all alcohol products as internally manufactured|

## Previously reviewed; skip duplicate initial research

1103 嘉泥, 1104 環泥, 1210 大成, 1215 卜蜂, 1218 泰山, 1219 福壽, 1220 台榮, 1227 佳格, 1229 聯華.
All remain pending application, not confirmed live edits. Refer to prior conversation evidence for these proposals. Future batches should inspect current mappings first, then select other official-only, conflicting or changed-business companies.

## Refresh verification limitations

No complete report from the preceding morning/afternoon refresh was found in this workspace. Do not infer that queued scripts completed after the response ended.
The existing scheduled-refresh.py uses market-intraday offsets in steps of 256, while the deployed route returns 64 records. This is a confirmed coverage gap, not fixed in this review.
Data-freshness combines seed and persisted observations; financialAvailable is not proof that all companies were freshly fetched or that the latest announcement is available. Refresh completion requires script exit, failure enumeration and readback, not merely starting a process.
