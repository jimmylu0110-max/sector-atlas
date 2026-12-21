/* 焦點「實測條件」判斷規則 A（純函式，不碰畫面；scripts/check-focus-trial.mjs 會直接測它）。
   由 2025/12–2026/12 全市場回測挑出（訓練 12–6 月、測試 7–12 月）。做多：
   進場  0 大盤：加權指數收盤在 20 日線上（整體條件，focus-trial.js 判斷；不在時整批暫停進場）
         1 成交額：20 日平均 ≥ 3,000 萬
         2 趨勢：沒跌破 60 日線
         3 時機：技術層級 領先／前段／預備，進這一級 10 天內；剛降級不收
         4 資金：籌碼收盤前 200 名，或主力近 5 日合計為正
         5 追高：收盤離前 20 日高點（突破點）≤ +15%
   出場  收盤跌破買進價 7% 停損；賺 10% 後收盤跌破近 10 日低點；跌破 60 日線。
   回測沒幫助而拿掉的：延續分、板塊升溫、波動上限（波動大只標示，不限制也不縮部位）。
   全過＝符合；只差一項而且不是致命項＝差一點；其餘＝剔除。 */
var focusTrialJudge=function(x){
 const miss=[],warn=[],add=(key,short,text,fatal)=>miss.push({key,short,text,fatal:!!fatal}),pct=v=>(v>0?'+':'')+v.toFixed(1)+'%';
 if(!(x.turn20>=3e7))add('liq','成交額不足',`20 日平均成交額約 ${Math.round((x.turn20||0)/1e6)} 百萬，未達 3,000 萬，停損時可能賣不在預期價位`,true);
 if(x.broken)add('trend','跌破60日線','收盤在 60 日線下，趨勢轉弱',true);
 if(x.tmove==='down')add('down','剛降級','技術層級剛降級，動能轉弱',true);
 else if(!(x.tier>=0&&x.tier<=2))add('tech','技術未進前三級','技術層級不在領先／前段／預備',true);
 else if(!(x.tdays<=10))add('tech','起漲已久',`在這一級已 ${x.tdays} 天，超過 10 天，進場位置偏晚`,false);
 if(!(x.crank<=200)&&!(x.mf5>0))add('chip','籌碼沒跟上',`籌碼第 ${x.crank??'—'} 名、主力近 5 日 ${x.mf5==null?'無資料':(x.mf5>0?'+':'')+x.mf5+' 張'}，只有價格在漲，容易假突破`,false);
 if(x.ext>15)add('ext','追高',`已比突破點高 ${pct(x.ext)}，超過 +15%，停損價離支撐太遠`,true);
 if(x.atr>5)warn.push({key:'vol',short:'波動大',text:`每日平均波動 ${x.atr.toFixed(1)}%（每天最高到最低的平均幅度），7% 停損可能一兩天就碰到；回測裡照樣買、不縮部位，報酬最好`});
 const status=!miss.length?'pass':miss.length===1&&!miss[0].fatal?'near':'out';
 return {status,miss,warn};
};
/* 由日線算：20 日平均成交額、14 日 ATR%、收盤離前 20 日高點的距離、是否在 60 日線下。bars 需已截到收盤日。 */
var focusTrialPriceStats=function(bars){
 if(!bars||bars.length<22)return null;const ok=b=>[b.h,b.l,b.c,b.v].every(Number.isFinite);const b=bars.filter(ok);if(b.length<22)return null;
 const last=b.at(-1),t20=b.slice(-20).reduce((s,x)=>s+x.c*x.v,0)/20;
 let tr=0;const k=b.slice(-15);for(let i=1;i<k.length;i++)tr+=Math.max(k[i].h-k[i].l,Math.abs(k[i].h-k[i-1].c),Math.abs(k[i].l-k[i-1].c));
 const hi=Math.max(...b.slice(-21,-1).map(x=>x.h)),m60=b.length>=60?b.slice(-60).reduce((s,x)=>s+x.c,0)/60:null;
 return {turn20:t20,atr:tr/14/last.c*100,ext:(last.c/hi-1)*100,below60:m60!=null&&last.c<m60,close:last.c,date:last.date};
};
/* 大盤：加權指數收盤是否在 20 日線上（rows：日線，含 date、c） */
var focusTrialMarket=function(rows,asOf){
 const a=(rows||[]).filter(r=>Number.isFinite(r.c)&&(!asOf||r.date<=asOf));if(a.length<20)return null;
 const last=a.at(-1),m20=a.slice(-20).reduce((s,x)=>s+x.c,0)/20;return {date:last.date,close:last.c,ma20:m20,above:last.c>m20,gap:(last.c/m20-1)*100};
};
