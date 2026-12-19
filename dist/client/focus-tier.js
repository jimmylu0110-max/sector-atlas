/* 焦點 tab: today's focus list from the server's closing tiers. Other tabs are untouched. */
if(!personalTabs.includes('focus')){personalTabs.push('focus');personalTabNames.focus='焦點'}
if(!personalTabOrder.includes('focus')){const i=personalTabOrder.indexOf('watch');personalTabOrder.splice(i<0?personalTabOrder.length:i+1,0,'focus')}
const focusKindText={double:'雙強',tech:'動能起漲',chip:'籌碼轉強'},focusVisible=15;
const focusLayoutBase=applyRankingLayout;
// Every ranking render (from any wrapper) ends in applyRankingLayout, so the focus view is painted here.
applyRankingLayout=function(...args){const bar=momentumBoard.querySelector('.momentum-controls');if(bar&&!bar.querySelector('[data-momentum-mode="focus"]')){const b=document.createElement('button');b.dataset.momentumMode='focus';b.textContent='焦點';const watch=bar.querySelector('[data-momentum-mode="watch"]');watch?watch.after(b):bar.append(b)}const out=focusLayoutBase(...args);if(momentumMode==='focus')paintFocusBoard();return out};
// 焦點每檔都標出在「動能強勢股」排行的名次（與自選股同一套名次；非會員第 21 名以後由付費牆改成鎖）
let focusRanks=null;
function focusRankMarkup(sym){const rank=focusRanks?.get(sym);return typeof watchMomentumRankMarkup==='function'?watchMomentumRankMarkup({yahoo:sym},focusRanks||new Map()):`<small class="watch-momentum-rank">${Number.isFinite(rank)?'動能第 '+rank+' 名':'動能：資料不足'}</small>`}
function focusRow(item){
 const r=dailyTiers.rows?.[item.symbol]||{},co=typeof companyForSymbol==='function'?companyForSymbol(item.symbol):null,code=item.symbol.split('.')[0],c=r.cont;
 return `<tr data-momentum-stock="${esc(item.symbol)}"><td><span class="focus-kind focus-${item.kind}">${focusKindText[item.kind]}</span></td><td><button class="momentum-stock-link rank-company" data-company="${esc(item.symbol)}">${esc(co?.name||code)} <small>${esc(code)}</small></button>${focusRankMarkup(item.symbol)}</td><td>${tierBadge(r.t,'t')}</td><td>${tierBadge(r.c,'c')}</td><td><b>${Number.isFinite(item.ls??r.ls)?(item.ls??r.ls):'—'}</b></td><td><b>${Number.isFinite(c?.score)?c.score:'—'}</b>${c?.broken?'<small>跌破60日線</small>':''}</td><td>${esc(r.stage||'—')}</td><td>${Number.isFinite(r.hp)?r.hp:'—'}</td></tr>`;
}
function paintFocusBoard(){
 const title=momentumBoard.querySelector('.momentum-title-line h2');if(title)title.textContent='今日焦點';
 const sub=momentumBoard.querySelector('.momentum-title-line small');if(sub)sub.textContent=dailyTiers.asOf?`${dailyTiers.asOf} 收盤 · 雙強／動能起漲／籌碼轉強`:'每日收盤後產生';
 const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;
 momentumBoard.querySelectorAll('.rank-pager,.ranking-pager,[data-rank-page]').forEach(n=>n.hidden=true);
 const list=dailyTiers.focus||[];let body;try{focusRanks=typeof overallMomentumRanks==='function'?overallMomentumRanks():null}catch{focusRanks=null}
 if(dailyTiers.status==='loading')body='<p class="focus-empty">讀取中…</p>';
 else if(dailyTiers.status!=='ok')body='<p class="focus-empty">正在建立每日收盤排名紀錄，完成後自動顯示。</p>';
 else if(!list.length)body='<p class="focus-empty">今天沒有符合「雙強、動能起漲、籌碼轉強」的股票。</p>';
 else{const head='<thead><tr><th>類別</th><th>個股</th><th>技術層級</th><th>籌碼層級</th><th title="技術36%＋籌碼28%＋未過熱16%＋大戶持股位階20%，全市場百分位，100最高；無大戶資料時為45/35/20">起漲分</th><th>延續分</th><th>階段</th><th title="大戶（400張以上）持股比例在自己過去一年中的位置，100＝一年最高">大戶位階</th></tr></thead>';
  body=`<table class="focus-table">${head}<tbody>${list.slice(0,focusVisible).map(focusRow).join('')}</tbody></table>${list.length>focusVisible?`<details class="focus-more"><summary>其餘 ${list.length-focusVisible} 檔</summary><table class="focus-table">${head}<tbody>${list.slice(focusVisible).map(focusRow).join('')}</tbody></table></details>`:''}<p class="focus-note">同類別依起漲分排序（技術36%＋籌碼28%＋未過熱16%＋大戶持股位階20%；依2025/12–2026/11回測選定）。縮小研究範圍用，不是買進訊號。技術與籌碼名次每天收盤後由伺服器計算一次，每台裝置相同。</p>`}
 const key=(dailyTiers.asOf||'')+'|'+dailyTiers.status+'|'+list.length+'|'+list.map(x=>focusRanks?.get(x.symbol)??'').join(',');if(wrap.dataset.focusKey===key&&wrap.querySelector('.focus-table,.focus-empty'))return;wrap.dataset.focusKey=key;wrap.innerHTML=body;wrap.classList.add('focus-wrap');
}
/* 焦點改用與其他排行榜相同的表格（同欄位、同設定），只是名單換成今日焦點股；預設依焦點順序 */
paintFocusBoard=function(){
 const title=momentumBoard.querySelector('.momentum-title-line h2');if(title)title.textContent='今日焦點';
 const sub=momentumBoard.querySelector('.momentum-title-line small');if(sub)sub.textContent=dailyTiers.asOf?`${dailyTiers.asOf} 收盤 · 雙強／動能起漲／籌碼轉強 · 共 ${(dailyTiers.focus||[]).length} 檔`:'每日收盤後產生';
 const wrap=momentumBoard.querySelector('.momentum-table-wrap');if(!wrap)return;wrap.classList.remove('focus-wrap');delete wrap.dataset.focusKey;
 if(!(dailyTiers.focus||[]).length){const msg=dailyTiers.status==='loading'?'讀取中…':dailyTiers.status!=='ok'?'正在建立每日收盤排名紀錄，完成後自動顯示。':'今天沒有符合「雙強、動能起漲、籌碼轉強」的股票。';if(!wrap.querySelector('.focus-empty'))wrap.insertAdjacentHTML('afterbegin',`<p class="focus-empty">${msg}</p>`)}
};
const focusSortBase=sortRankingRows;
sortRankingRows=function(rows,scope,defaultSort){
 if(scope!=='momentum-focus')return focusSortBase(rows,scope,defaultSort);
 const order=new Map((dailyTiers?.focus||[]).map((f,i)=>[f.symbol,i]));let n=0;for(const r of rows)if(order.has(r.co?.yahoo))rows[n++]=r;rows.length=n;
 return focusSortBase(rows,scope,(a,b)=>order.get(a.co.yahoo)-order.get(b.co.yahoo));
};
