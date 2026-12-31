/* Long-press inspection updates existing chart nodes, without rebuilding candles. */
let touchInspection=null;
function inspectionPoint(svg,x,y){const p=svg.createSVGPoint();p.x=x;p.y=y;return p.matrixTransform(svg.getScreenCTM().inverse())}
function inspectionTargets(geo,p,count,close){
 const index=chartClamp(Math.floor((p.x-16)/808*count),0,count-1),closeY=16+(geo.max-close)/(geo.max-geo.min)*240;
 return {index,closeY,pointerX:chartClamp(p.x,16,824),pointerY:chartClamp(p.y,16,256),pointerPrice:geo.max-(chartClamp(p.y,16,256)-16)/240*(geo.max-geo.min)};
}
function inspectionScreenPoint(svg,x,y){const p=svg.createSVGPoint();p.x=x;p.y=y;return p.matrixTransform(svg.getScreenCTM())}
function updatePointerCross(svg,g,p,target){
 let cross=svg.querySelector('.pointer-crosshair');
 if(!cross){cross=document.createElementNS('http://www.w3.org/2000/svg','g');cross.setAttribute('class','pointer-crosshair');cross.innerHTML='<line/><line/><circle r="2.5"/>';svg.append(cross)}
 const visible=!g.chip&&p.x>=16&&p.x<=824&&p.y>=16&&p.y<=256;cross.style.display=visible?'':'none';if(!visible)return false;
 const lines=cross.querySelectorAll('line'),x=target.pointerX,y=target.pointerY;
 for(const [key,value]of Object.entries({x1:x,x2:x,y1:16,y2:256}))lines[0].setAttribute(key,value);
 for(const [key,value]of Object.entries({x1:16,x2:824,y1:y,y2:y}))lines[1].setAttribute(key,value);
 cross.querySelector('circle').setAttribute('cx',x);cross.querySelector('circle').setAttribute('cy',y);return true;
}
function updateInspection(g){
 const el=tradeChartElement(g.id),s=tradeChartStore.get(g.id),svg=el?.querySelector('.market-chart');if(!svg||!s?.plotGeometry)return;
 const p=inspectionPoint(g.chip||svg,g.x,g.y),i=chartClamp(Math.floor((p.x-16)/808*s.count),0,s.count-1),bar=s.all[s.start+i],geo=s.plotGeometry;
 s.cursor=i;const target=inspectionTargets(geo,p,s.count,bar.c),x=geo.x(i),y=target.closeY,price=bar.c,cross=svg.querySelector('.trade-crosshair'),lines=cross?.querySelectorAll('line');
 if(lines?.length){lines[0].setAttribute('x1',x);lines[0].setAttribute('x2',x);lines[1].setAttribute('y1',y);lines[1].setAttribute('y2',y);cross.querySelector('circle')?.setAttribute('cx',x);cross.querySelector('circle')?.setAttribute('cy',y);cross.querySelector('.cursor-price-badge')?.setAttribute('y',y-11);const t=cross.querySelector('.cursor-price-text');if(t){t.setAttribute('y',y+4);t.textContent=cursorPriceLabel(price)}}
 let labels=el.querySelector('.inspection-labels');if(!labels){labels=document.createElement('div');labels.className='inspection-labels';labels.innerHTML='<span class="inspection-date"></span><span class="inspection-price"></span><span class="inspection-pointer-price"></span>';el.querySelector('.trade-chart-stage').append(labels)}
 const box=svg.getBoundingClientRect(),stage=labels.parentElement.getBoundingClientRect(),closePoint=inspectionScreenPoint(svg,x,y),datePoint=inspectionScreenPoint(svg,x,278);
 const date=labels.querySelector('.inspection-date');date.textContent=bar.date;date.style.left=chartClamp(datePoint.x-stage.left,48,Math.max(48,box.width-48))+'px';date.style.top=datePoint.y-stage.top-12+'px';
 const badge=labels.querySelector('.inspection-price');badge.textContent=cursorPriceLabel(price);badge.title='K棒收盤價';badge.style.top=closePoint.y-stage.top+'px';
 let pointerBadge=labels.querySelector('.inspection-pointer-price');if(!pointerBadge){pointerBadge=document.createElement('span');pointerBadge.className='inspection-pointer-price';labels.append(pointerBadge)}
 pointerBadge.hidden=!updatePointerCross(svg,g,p,target);
 if(!pointerBadge.hidden){const point=inspectionScreenPoint(svg,target.pointerX,target.pointerY),closeTop=closePoint.y-stage.top;let top=point.y-stage.top;const lower=inspectionScreenPoint(svg,824,256).y-stage.top,upper=inspectionScreenPoint(svg,824,16).y-stage.top;if(Math.abs(top-closeTop)<22)top=closeTop+22<=lower?closeTop+22:closeTop-22;top=chartClamp(top,upper,lower);pointerBadge.textContent=cursorPriceLabel(target.pointerPrice);pointerBadge.style.top=top+'px';pointerBadge.title='滑鼠／手指所在價位，非K棒收盤價'}
 const market=el.closest('.market-dialog');
 if(market){
  date.textContent=bar.date.slice(5);date.title=bar.date;
  const edge=inspectionScreenPoint(svg,826,y).x-stage.left,rightEdge=box.right-stage.left,available=Math.max(24,rightEdge-edge-2);
  for(const label of [badge,pointerBadge]){label.style.left=edge+'px';label.style.right='auto';label.style.width=available+'px';label.style.boxSizing='border-box';label.style.fontSize=Math.min(10,Math.max(7,(available-4)/(label.textContent.length*.62)))+'px'}
  badge.textContent=cursorPriceLabel(price);badge.title='收盤價 '+cursorPriceLabel(price);
 }

 if(g.chip&&!market)updateChipInspection(g.chip,p.y,x);
 if(g.lastIndex===i){if(g.chip)sizeMobilePlotText();return}g.lastIndex=i;
 const prev=s.all[s.start+i-1]?.c,change=finite(prev)?bar.c-prev:null;
 const summary=el.querySelector('.chart-summary');summary.innerHTML=`<b>${esc(s.label)}</b><span>${bar.date}</span><span class="${change>=0?'positive':'negative'}">${finite(prev)&&prev?decimal(change/prev*100,2):'—'}% (${decimal(change,2)})</span><span>開 ${decimal(bar.o,2)} 高 ${decimal(bar.h,2)} 低 ${decimal(bar.l,2)} 收 ${decimal(bar.c,2)}</span>`;
 const volume=el.querySelector('.volume-chart'),vy=78-bar.v/geo.maxVolume*66,activity=chartVolumeActivity(s,s.start+i),head=el.querySelector('.volume-head');
 if(head)head.innerHTML=`<b>${chartVolumeTitle(s,bar.v,bar)}</b><span class="volume-activity">${bar.date} · 量比 ${activity.ratio==null?'—':decimal(activity.ratio,2)+'×'} · ${activity.label}</span>`;
 const vl=volume?.querySelector('.sync-crosshair');if(vl){vl.setAttribute('x1',x);vl.setAttribute('x2',x)}
 const vc=volume?.querySelector('.volume-cursor');if(vc)vc.style.display=bar.v>0?'':'none';if(vc&&bar.v>0){const l=vc.querySelector('line');l.setAttribute('y1',vy);l.setAttribute('y2',vy);vc.querySelector('rect').setAttribute('y',vy-8);const t=vc.querySelector('text');t.setAttribute('y',vy+3);t.textContent=compactVolumeCursor(bar.v,s)}
 const ikco=el.closest('.industry-kline')?window.__ikSynthFor?.(el):null,co=market?null:(ikco||analysisCompany()),bars=s.all.slice(s.start,s.start+s.count);
 for(const module of el.closest('.stock-terminal,.industry-kline')?.querySelectorAll('[data-analysis-module]')||[]){const id=module.dataset.analysisModule,def=analysisDefinitions()[id];if(!id.startsWith('chips:')||!def)continue;g.series??={};const points=g.series[id]??=analysisModuleSeries(co,id,bars),point=points[i],values=module.querySelector('.terminal-module-values');if(values){values.querySelector('strong').textContent=point?decimal(point.value,2)+def.unit:'—';(values.querySelector('.terminal-module-date')||values.querySelector('small')).textContent=(point?.sourceDate||bar.date)+(['chips:trust','chips:foreign','chips:institutions'].includes(id)?' · 窗內累計 '+decimal(points.slice(0,i+1).filter(Boolean).reduce((n,p)=>n+p.value,0),1)+'張':'')}const line=module.querySelector('.sync-crosshair');if(line){line.setAttribute('x1',x);line.setAttribute('x2',x)}}
 if(market&&s.marketChipHost&&typeof marketInspectChips==='function')marketInspectChips(s);
 if(co&&!ikco&&analysisOverlays.size)applyFinancialOverlay(co);
 sizeMobilePlotText();
 tradeViewportStore.set(s.viewportKey,{count:s.count,rightOffset:Math.max(0,s.all.length-s.start-s.count),cursorDate:bar.date});
}
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch')return;
 if(touchInspection){clearTimeout(touchInspection.timer);touchInspection=null;return}
 const svg=e.target.closest('.stock-terminal .market-chart,.stock-terminal .terminal-chip-svg,.industry-kline .market-chart,.industry-kline .terminal-chip-svg,.market-dialog .market-chart,.market-dialog .volume-chart,.market-dialog [data-market-chip]'),chip=svg?.matches('.terminal-chip-svg,[data-market-chip],.market-dialog .volume-chart')?svg:null,el=chip?chip.closest('.global-market-detail,.market-compare-pane,.stock-terminal,.industry-kline,.market-dialog').querySelector('.trade-chart'):svg?.closest('.trade-chart');if(!el)return;
 const g=touchInspection={pointer:e.pointerId,id:el.dataset.tradeChart,x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY,chip,active:false};
g.timer=setTimeout(()=>{if(touchInspection!==g)return;const s=tradeChartStore.get(g.id);if(!s||(!g.chip&&s.pointers.size!==1))return;g.active=true;s.drag=null;el.classList.add('inspecting');el.closest('.stock-terminal,.industry-kline,.market-dialog')?.classList.add('inspection-active');g.chip?.setPointerCapture?.(g.pointer);updateInspection(g)},280);
},true);
document.addEventListener('pointermove',e=>{const g=touchInspection;if(!g||g.pointer!==e.pointerId)return;g.x=e.clientX;g.y=e.clientY;if(!g.active){if(Math.hypot(g.x-g.originX,g.y-g.originY)>7){clearTimeout(g.timer);touchInspection=null}return}e.preventDefault();e.stopImmediatePropagation();if(!g.frame)g.frame=requestAnimationFrame(()=>{g.frame=0;if(touchInspection===g)updateInspection(g)})},{capture:true,passive:false});
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{const g=touchInspection;if(!g||g.pointer!==e.pointerId)return;clearTimeout(g.timer);if(g.frame)cancelAnimationFrame(g.frame);if(g.active&&type==='pointerup')updateInspection(g);else if(!g.active&&type==='pointerup'&&!g.chip)cancelTouchInspection(g.id);touchInspection=null},true);

function cancelTouchInspection(id){
 const el=tradeChartElement(id),s=tradeChartStore.get(id),terminal=el?.closest('.stock-terminal,.industry-kline,.market-dialog');if(!el?.classList.contains('inspecting')||!s)return;
 el.classList.remove('inspecting');terminal?.classList.remove('inspection-active');el.querySelector('.inspection-labels')?.remove();el.querySelector('.pointer-crosshair')?.remove();terminal?.querySelectorAll('.chip-inspection').forEach(n=>n.remove());
 s.cursor=s.count-1;renderTradeChart(id);if(!terminal?.matches('.market-dialog'))refreshAnalysisWorkspace();
}
function updateChipInspection(svg,pointerY,x){
 const ticks=Array.from(svg.querySelectorAll('text')).filter(t=>Number(t.getAttribute('x'))>=824&&Number.isFinite(Number(t.textContent.replace(/,/g,'')))).sort((a,b)=>Number(a.getAttribute('y'))-Number(b.getAttribute('y')));
 if(ticks.length<2)return;const top=ticks[0],bottom=ticks.at(-1),ty=Number(top.getAttribute('y'))-4,by=Number(bottom.getAttribute('y'))-4,y=chartClamp(pointerY,ty,by),hi=Number(top.textContent.replace(/,/g,'')),lo=Number(bottom.textContent.replace(/,/g,'')),value=hi+(lo-hi)*(y-ty)/(by-ty);
 let group=svg.querySelector('.chip-inspection');if(!group){group=document.createElementNS('http://www.w3.org/2000/svg','g');group.setAttribute('class','chip-inspection');svg.append(group)}
 group.innerHTML=`<line x1="16" x2="824" y1="${y}" y2="${y}"/><rect x="826" y="${y-8}" width="72" height="16" rx="3"/><text x="862" y="${y+4}" text-anchor="middle">${decimal(value,2)}</text>`;
}
/* Leaving the price plot dismisses only the free pointer; the inspected close stays. */
document.addEventListener('pointerout',e=>{
 if(e.pointerType!=='mouse')return;const svg=e.target.closest?.('.stock-terminal .market-chart,.industry-kline .market-chart,.market-dialog .market-chart');if(!svg||e.relatedTarget?.closest?.('.market-chart')===svg)return;
 svg.querySelector('.pointer-crosshair')?.style.setProperty('display','none');const label=svg.closest('.trade-chart')?.querySelector('.inspection-pointer-price');if(label)label.hidden=true;
},{passive:true});
