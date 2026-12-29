// 新聞整理規則的固定測試：過濾、合併重複、事實／預測、公司已澄清、公告重點（金額錯了比沒有更糟，所以逐項鎖住）
import assert from 'node:assert/strict';import '../dist/client/news-quality.js';
const N=globalThis.newsQuality,P=(t,d)=>Object.fromEntries(N.points(t,d));
for(const t of ['佳世達(2352) 個股概覽 | 個股 - 股市 - CMoney','【12:23 即時新聞】駿吉-KY(1591)亮燈漲停，市場聚焦營運轉型題材 - CMoney投資網誌','《半導體》注意股：新唐 近5日漲16.83% - 富聯網','華城永豐66購02 活跳跳 - 經濟日報'])assert(N.isLow(t),t);
for(const t of ['智易強攻企業級網通 2027營運添柴火 - 經濟日報','【即時新聞】新漢11月EPS達0.44元，由虧轉盈帶動營收大增96% - CMoney投資網誌','川湖百億公司債展延發行三個月 - UDN'])assert(!N.isLow(t),t);
assert.equal(N.kindOf('華城明年EPS估19.35元 法人目標價620元'),'預測');assert.equal(N.kindOf('台通11月營收為2.12億元，年增19.97%'),'事實');assert.equal(N.kindOf('和泰車啟動ALPHARD PHEV召回 線束瑕疵恐致頭燈熄滅'),'事實');
const now=Date.parse('2026-12-29T00:00:00Z'),row=(title,publisher,d)=>({title,publisher,source:'https://x/'+title,date:d,time:Date.parse(d+'T02:00:00Z')});
const ann=[{date:'2026-12-28',time:'10:21',title:'澄清媒體報導',detail:'1.事實發生日:115/12/28 2.公司名稱:智易科技股份有限公司 5.傳播媒體名稱:經濟日報B1版 6.報導內容:法人預估2027年營收成長幅度可望遠高於近年的個位數成長。 7.發生緣由:該項報導係媒體、法人之臆測推估，本公司並未提供財務性預測，特此澄清。 8.因應措施:無 9.其他應敘明事項:無'}];
const t=N.tidy([row('智易強攻企業級網通 2027營運添柴火 - 經濟日報','經濟日報','2026-12-28'),row('智易11月營收47.12億元年增8.66% - 鉅亨網','鉅亨網','2026-12-08'),row('智易11月營收47.12億元 年增8.66%｜新聞快訊 - 永豐金證券','永豐金證券','2026-12-08'),row('智易(3596) 個股概覽 | 個股 - 股市 - CMoney','CMoney','2026-12-27')],{name:'智易',ann,now});
assert.equal(t.low,1);assert.equal(t.dup,1);assert.equal(t.rows.length,2);assert.equal(t.rows.find(r=>/添柴火/.test(r.title)).clar.date,'2026-12-28');assert(!t.rows.find(r=>/營收47/.test(r.title)).clar);
assert.equal(P('公告本公司取得有價證券','4.交易數量、每單位價格及交易總金額: 交易單位數量:28,825,437股 每單位交易價格:31.7816元 交易總金額:916,118,509元 6.交易相對人及其與公司之關係: 不適用').總金額,'9.2 億元');
assert.equal(P('公告取得使用權資產','租金總金額：新台幣96,434元/月(含稅) 使用權資產金額：約新台幣509佰萬元 6.交易').總金額,undefined);
assert.equal(P('公告取得使用權資產','使用權資產金額：約新台幣509佰萬元 6.交易').使用權金額,undefined);
assert.equal(P('公告取得使用權資產','使用權資產金額：人民幣3,031,487.82元 合約租金總額').使用權金額,'303 萬人民幣');
assert.equal(P('公告本公司115年11月自結損益','4.稅前淨利 -291,407仟元 5.其他應敘明事項:無 與其他每股面額10元之公司').稅前淨利,'-2.9 億元');
assert.equal(P('本公司達公布注意交易資訊標準','每股盈餘、每股淨值及每股股利等，與其他每股面額10元之公司').每股盈餘,undefined);
const cut='使用權資產金額：新臺幣'.padStart(390,'說')+'35,000,000';assert.equal(cut.length,400);assert.equal(P('取得使用權資產',cut).使用權金額,undefined);
{const b=P('董事會決議買回庫藏股','4.買回股份總金額上限(元):75,200,496,000 5.預定買回之期間:115/12/24~116/02/23 6.預定買回之數量(股):10,000,000 7.買回區間價格(元):150.00~255.00，公司股價低於 8.買回方式:自集中交易市場買回');assert.equal(b.最多約,'25.5 億元');assert.equal(b.金額上限,undefined)}
console.log('PASS: 新聞過濾、去重複、事實／預測、公司已澄清、公告重點');
