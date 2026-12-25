/* Only dated, sourced targets are eligible. A target is an opinion, not a quote. */
let institutionTargetsEnabled=true,institutionTargets={},publishedInstitutionTargets={},institutionTargetSelection=null;
try{institutionTargetsEnabled=localStorage.getItem('atlas-targets-visible-v1')!=='false';institutionTargetSelection=JSON.parse(localStorage.getItem('atlas-target-institutions-v1')||'null');institutionTargets=JSON.parse(localStorage.getItem('atlas-targets-v1')||'{}')}catch{}
function validInstitutionTargets(symbol){
 const rows=[...(publishedInstitutionTargets[symbol]||[]),...(institutionTargets[symbol]||[])].filter(r=>r.price>0&&Number.isFinite(r.price)&&r.institution&&/^https:\/\//.test(r.source)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)).sort((a,b)=>b.date.localeCompare(a.date));
 return rows.filter((r,i)=>rows.findIndex(x=>x.institution===r.institution)===i);
}
fetch('/institution-targets-data.json').then(r=>{if(!r.ok)throw Error('targets unavailable');return r.json()}).then(data=>{publishedInstitutionTargets=data.targets||{};paintInstitutionTargets()}).catch(()=>{});
function selectedInstitutionTargets(symbol){return validInstitutionTargets(symbol).filter(r=>institutionTargetSelection===null||institutionTargetSelection.includes(r.institution))}
function targetInstitutionNames(){return [...new Set(['高盛','摩根士丹利','摩根大通','瑞銀','花旗','美銀','匯豐','野村','大和','麥格理','凱基',...Object.values(publishedInstitutionTargets).flat().map(r=>r.institution),...Object.values(institutionTargets).flat().map(r=>r.institution)])]}
const targetInstitutionAbbreviations={'摩根士丹利':'大摩','摩根大通':'小摩','麥格理':'麥格理'};
// Work in screen pixels, so marker height and collisions stay stable at any zoom.
function layoutInstitutionTargets(rows,geometry){
 const {min,max,y,top,bottom,cursorY}=geometry,height=22,gap=3,lo=top+height/2,hi=Math.max(lo,bottom-height/2),placed=[];
 for(const row of [...rows].sort((a,b)=>b.price-a.price)){
  const actual=y(row.price),anchor=Math.max(top,Math.min(bottom,actual)),ideal=Math.max(lo,Math.min(hi,anchor));
  const candidates=[ideal,lo,hi,...placed.flatMap(p=>[p.center-height-gap,p.center+height+gap])];
  if(Number.isFinite(cursorY))candidates.push(cursorY-height/2-12,cursorY+height/2+12);
  const safe=candidates.filter(p=>p>=lo&&p<=hi&&placed.every(x=>Math.abs(x.center-p)>=height+gap)&&(!Number.isFinite(cursorY)||Math.abs(cursorY-p)>=height/2+10)).sort((a,b)=>Math.abs(a-ideal)-Math.abs(b-ideal));
  // Keep every sourced report; available rail positions are assigned nearest first.
  placed.push({row,actual,anchor,center:safe[0]??ideal,outside:row.price>max?'↑':row.price<min?'↓':''});
 }
 return placed;
}
function paintInstitutionTargets(){
 const chart=document.querySelector('.stock-terminal .trade-chart'),co=analysisCompany();if(!chart||!co)return;const state=tradeChartStore.get(chart.dataset.tradeChart),svg=chart.querySelector('.market-chart');
 let controls=chart.querySelector('.target-controls');if(!controls){controls=document.createElement('div');controls.className='target-controls';controls.innerHTML='<label title="在股價圖右側顯示法人目標價"><input type="checkbox" data-target-visible> 法人目標價</label><small></small><button type="button" data-target-edit aria-label="設定法人目標價投行與來源" title="設定投行與來源">⚙</button>';chart.querySelector('.trade-chart-head')?.append(controls)}
 const allRows=validInstitutionTargets(co.yahoo),rows=selectedInstitutionTargets(co.yahoo),status=!institutionTargetsEnabled?'隱藏':allRows.length?rows.length+'/'+allRows.length:'無';
 controls.querySelector('[data-target-visible]').checked=institutionTargetsEnabled;const statusEl=controls.querySelector('small');if(statusEl.textContent!==status){statusEl.textContent=status;statusEl.title=allRows.length?`顯示 ${rows.length} 筆／共 ${allRows.length} 筆具名來源；來源與日期在設定裡`:'此股尚無具名來源的法人目標價'}
 const clear=()=>{chart.querySelectorAll('.institution-target-mark,.institution-target-guide,.institution-target-labels').forEach(n=>n.remove());if(svg)delete svg.targetPaintKey};
 if(!institutionTargetsEnabled||!rows.length||!state?.plotGeometry||!svg||state.isComposite){clear();return}
 const stage=chart.querySelector('.trade-chart-stage'),stageBox=stage.getBoundingClientRect(),box=svg.getBoundingClientRect(),matrix=svg.getScreenCTM?.(),sx=matrix?.a||box.width/900||1,sy=matrix?.d||box.height/300||1,offsetX=(matrix?.e??box.left)-stageBox.left-stage.clientLeft+stage.scrollLeft,offsetY=(matrix?.f??box.top)-stageBox.top-stage.clientTop+stage.scrollTop;
 const {min,max,y}=state.plotGeometry,cursor=chartClamp(finite(state.cursor)?state.cursor:state.count-1,0,state.count-1),cursorY=offsetY+sy*y(state.all[state.start+cursor]?.c),top=offsetY+sy*y(max),bottom=offsetY+sy*y(min);
 const key=JSON.stringify([co.yahoo,min,max,cursorY,sx,sy,offsetX,offsetY,rows]);if(svg.targetPaintKey===key&&stage.querySelector('.institution-target-labels'))return;clear();svg.targetPaintKey=key;
 const layer=document.createElement('div');layer.className='institution-target-labels';stage.append(layer);
 for(const mark of layoutInstitutionTargets(rows,{min,max,y:v=>offsetY+sy*y(v),top,bottom,cursorY})){
  const r=mark.row,label=document.createElement('button'),short=targetInstitutionAbbreviations[r.institution]||r.institution;
  label.type='button';label.className='institution-target-mark';label.dataset.targetEdit='';label.dataset.targetPrice=String(r.price);label.dataset.targetInstitution=r.institution;
  label.dataset.targetAnchorY=String(mark.anchor);label.dataset.targetOutside=mark.outside;
  const lw=Math.max(34,Math.min(50,64*sx));label.style.left=(offsetX+826*sx)+'px';label.style.top=(mark.center-8)+'px';label.style.width=lw+'px';
  label.title=`${r.institution} · 目標價 ${r.price} TWD · ${r.date}（${r.dateType||'報告日期'}） · ${r.sourceType||'手動登錄'}${mark.outside?' · 超出目前價格範圍':''} · ${r.source}`;
  label.setAttribute('aria-label',label.title);const narrow=lw<44,priceText=narrow?String(Math.round(r.price)):decimal(r.price,r.price%1?1:0);if(mark.outside)label.classList.add('target-out');label.innerHTML=`<span>${esc(narrow?short.slice(0,1):short)}</span><b>${narrow?'':mark.outside}${priceText}</b>`;layer.append(label);
  const guide=document.createElementNS('http://www.w3.org/2000/svg','path');guide.classList.add('institution-target-guide');const anchor=(mark.anchor-offsetY)/sy,center=(mark.center-offsetY)/sy;
  guide.setAttribute('d',`M 824 ${anchor} H 825 L 826 ${center}`);guide.setAttribute('data-target-price',String(r.price));guide.setAttribute('aria-hidden','true');svg.append(guide);
 }
}
let targetResizeFrame=0,targetObservedSvg=null,targetSizeObserver=null;
function scheduleTargetResize(){if(targetResizeFrame)return;targetResizeFrame=requestAnimationFrame(()=>{targetResizeFrame=0;paintInstitutionTargets()})}
window.addEventListener('resize',scheduleTargetResize);
/* 保險：股價圖被其他更新（盤中報價、縮放、拖曳）重畫時，標籤位置每 0.7 秒校正一次（位置沒變就不動） */
setInterval(()=>{if(!document.hidden&&document.querySelector('.stock-terminal .trade-chart'))try{paintInstitutionTargets();observeTargetChart()}catch{}},700);
function observeTargetChart(){const svg=document.querySelector('.stock-terminal .market-chart');if(svg===targetObservedSvg)return;targetSizeObserver?.disconnect();targetObservedSvg=svg;if(svg&&typeof ResizeObserver==='function'){targetSizeObserver=new ResizeObserver(scheduleTargetResize);targetSizeObserver.observe(svg)}}
const targetsPanelRender=renderPanel;renderPanel=function(...args){targetsPanelRender(...args);paintInstitutionTargets();observeTargetChart()};
// 縮放／拖曳時連續重畫：目標價線停手 0.15 秒後再畫（要量版面位置，每格都畫會讓縮放卡）
let targetsPrevAt=0,targetsTimer=0;
const targetsChartRender=renderTradeChart;renderTradeChart=function(...args){targetsChartRender(...args);if(!tradeChartElement(args[0])?.closest('.stock-terminal'))return;const now=performance.now(),busy=now-targetsPrevAt<150;targetsPrevAt=now;clearTimeout(targetsTimer);if(busy){targetsTimer=setTimeout(()=>{paintInstitutionTargets();observeTargetChart()},150);return}paintInstitutionTargets();observeTargetChart()};
const targetsDialog=document.createElement('dialog');targetsDialog.className='target-dialog';document.body.append(targetsDialog);
function setInstitutionTargetVisibility(enabled){institutionTargetsEnabled=!!enabled;try{localStorage.setItem('atlas-targets-visible-v1',String(institutionTargetsEnabled))}catch{}document.querySelectorAll('[data-target-visible]').forEach(input=>{input.checked=institutionTargetsEnabled});paintInstitutionTargets()}
document.addEventListener('change',e=>{if(e.target.matches('[data-target-visible]'))setInstitutionTargetVisibility(e.target.checked)});
window.addEventListener('storage',e=>{if(e.key==='atlas-targets-visible-v1'){institutionTargetsEnabled=e.newValue!=='false';document.querySelectorAll('[data-target-visible]').forEach(input=>{input.checked=institutionTargetsEnabled});paintInstitutionTargets()}else if(e.key==='atlas-target-institutions-v1'){try{institutionTargetSelection=JSON.parse(e.newValue||'null')}catch{institutionTargetSelection=null}paintInstitutionTargets()}});
function openTargetSettings(){const co=analysisCompany();if(!co)return;targetsDialog.dataset.symbol=co.yahoo;targetsDialog.innerHTML=`<form><b>${esc(co.name)} · 法人目標價</b><fieldset><legend>選擇顯示投行（所有個股共用）</legend>${targetInstitutionNames().map(name=>`<label class="target-bank"><input type="checkbox" data-target-bank="${esc(name)}" ${institutionTargetSelection===null||institutionTargetSelection.includes(name)?'checked':''}>${esc(name)}</label>`).join('')}</fieldset><small>每家顯示最新一筆。媒體轉述以報導日期標示，來源可點閱；未查到的投行不填值。</small>${validInstitutionTargets(co.yahoo).map(r=>`<p>${esc(r.institution)} · ${decimal(r.price,1)} 元 · ${esc(r.date)}<small>${esc(r.dateType||'報告日期')} · ${esc(r.sourceType||'手動登錄')}</small><a href="${esc(r.source)}" target="_blank" rel="noopener">查看來源</a></p>`).join('')||'<p>此股尚未查到可核對的具名投行目標價。</p>'}<details><summary>補充報告</summary><label>機構名稱<input name="institution" required maxlength="40"></label><label>目標價（TWD）<input name="price" type="number" min="0.01" step="0.01" required></label><label>報告日期<input name="date" type="date" required></label><label>來源網址<input name="source" type="url" pattern="https://.*" required></label><button type="submit">儲存報告</button></details><button type="button" data-target-close>完成</button></form>`;if(!targetsDialog.open)targetsDialog.showModal()}
document.addEventListener('click',e=>{if(e.target.closest('[data-target-edit]'))openTargetSettings()});
targetsDialog.addEventListener('change',e=>{if(!e.target.matches('[data-target-bank]'))return;institutionTargetSelection=[...targetsDialog.querySelectorAll('[data-target-bank]:checked')].map(x=>x.dataset.targetBank);try{localStorage.setItem('atlas-target-institutions-v1',JSON.stringify(institutionTargetSelection))}catch{}paintInstitutionTargets()});
function saveInstitutionTargets(){try{localStorage.setItem('atlas-targets-v1',JSON.stringify(institutionTargets))}catch{}paintInstitutionTargets()}
targetsDialog.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target),symbol=targetsDialog.dataset.symbol,row={institution:f.get('institution').trim(),price:Number(f.get('price')),date:f.get('date'),source:f.get('source').trim()};if(row.date>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Taipei'}))return;institutionTargets[symbol]=[row,...validInstitutionTargets(symbol).filter(x=>x.institution!==row.institution)].slice(0,5);saveInstitutionTargets();targetsDialog.close()});
targetsDialog.addEventListener('click',e=>{if(e.target.closest('[data-target-close]'))targetsDialog.close();const b=e.target.closest('[data-target-remove]');if(b){const s=targetsDialog.dataset.symbol;institutionTargets[s]=validInstitutionTargets(s).filter((_,i)=>i!==Number(b.dataset.targetRemove));saveInstitutionTargets();targetsDialog.close()}});
