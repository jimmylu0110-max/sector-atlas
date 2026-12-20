/* 焦點「實測條件」判斷規則（純函式，不碰畫面；scripts/check-focus-trial.mjs 會直接測它）。
   做多、7% 停損、移動停利用：
   1 成交額  20 日平均 ≥ 3,000 萬
   2 趨勢    延續分 ≥ 55 且沒跌破 60 日線
   3 時機    技術層級 前段／預備（剛晉級或第 5 天內），領先只收前 3 天；剛降級不收
   4 資金    籌碼收盤前 200 名，或主力近 5 日合計為正
   5 板塊    所屬板塊「升溫」或「強勢延續」
   6 波動    每日平均波動（ATR）≤ 3.5%；3.5–5% 可做但要少買；> 5% 剔除
   7 追高    收盤離前 20 日高點（突破點）≤ +7%
   全過＝符合；只差一項而且不是致命項＝差一點；其餘＝剔除。 */
var focusTrialJudge=function(x){
 const miss=[],warn=[],add=(key,short,text,fatal)=>miss.push({key,short,text,fatal:!!fatal}),pct=v=>(v>0?'+':'')+v.toFixed(1)+'%';
 if(!(x.turn20>=3e7))add('liq','成交額不足',`20 日平均成交額約 ${Math.round((x.turn20||0)/1e6)} 百萬，未達 3,000 萬，停損時可能賣不在 7%`,true);
 if(x.broken)add('trend','跌破60日線','已跌破 60 日線，趨勢轉弱',true);
 else if(!(x.cont>=55))add('trend','延續分偏低',`延續分 ${x.cont??'—'}（要 55 以上），上漲不夠穩`,!(x.cont>=40));
 if(x.tmove==='down')add('tech','剛降級','技術層級剛降級，動能轉弱',true);
 else if(x.tier===0&&!(x.tdays<=3))add('tech','已領先太久',`已連續領先 ${x.tdays} 天，進場位置偏晚`,false);
 else if((x.tier===1||x.tier===2)&&!(['up','jump','new'].includes(x.tmove)||x.tdays<=5))add('tech','起漲已久',`同一層級已 ${x.tdays} 天，不算剛起漲`,false);
 else if(!(x.tier>=0&&x.tier<=2))add('tech','技術未進前段','技術層級不在領先／前段／預備',true);
 if(!(x.crank<=200)&&!(x.mf5>0))add('chip','籌碼沒跟上',`籌碼第 ${x.crank??'—'} 名、主力近 5 日 ${x.mf5==null?'無資料':(x.mf5>0?'+':'')+x.mf5+' 張'}，只有價格在漲，容易假突破`,false);
 if(x.sector==='other')add('sector','板塊沒升溫','所屬板塊沒有升溫，比較像單打獨鬥，續航較弱',false);
 if(x.atr>5)add('vol','波動太大',`每日平均波動 ${x.atr.toFixed(1)}%，7% 停損大約一天半的正常波動，很容易被洗出場`,true);
 else if(x.atr>3.5)warn.push({key:'vol',short:'要少買',text:`每日平均波動 ${x.atr.toFixed(1)}%，偏大，部位要縮小`});
 if(x.ext>7)add('ext','追高',`已比突破點高 ${pct(x.ext)}，停損價還在突破點上方，沒有支撐保護`,true);
 const status=!miss.length?'pass':miss.length===1&&!miss[0].fatal?'near':'out';
 return {status,miss,warn};
};
/* 由日線算：20 日平均成交額、14 日 ATR%、收盤離前 20 日高點的距離。bars 需已截到收盤日。 */
var focusTrialPriceStats=function(bars){
 if(!bars||bars.length<22)return null;const ok=b=>[b.h,b.l,b.c,b.v].every(Number.isFinite);const b=bars.filter(ok);if(b.length<22)return null;
 const last=b.at(-1),t20=b.slice(-20).reduce((s,x)=>s+x.c*x.v,0)/20;
 let tr=0;const k=b.slice(-15);for(let i=1;i<k.length;i++)tr+=Math.max(k[i].h-k[i].l,Math.abs(k[i].h-k[i-1].c),Math.abs(k[i].l-k[i-1].c));
 const hi=Math.max(...b.slice(-21,-1).map(x=>x.h));
 return {turn20:t20,atr:tr/14/last.c*100,ext:(last.c/hi-1)*100,close:last.c,date:last.date};
};
