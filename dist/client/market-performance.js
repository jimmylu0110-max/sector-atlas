/* Cache against source references and viewport, not cursor coordinates. */
const marketPointsMemo=new WeakMap(),marketCumulativeMemo=new WeakMap(),marketPanelMemo=new WeakMap();
const uncachedMarketPoints=marketChipPoints;
marketChipPoints=function(state,key,market=overviewMarket){
 const data=marketOverview[market];let memo=marketPointsMemo.get(state);
 if(!memo||memo.all!==state.all||memo.days!==data.days||memo.bars!==data.bars||memo.interval!==state.interval||memo.start!==state.start||memo.count!==state.count||memo.market!==market){memo={all:state.all,days:data.days,bars:data.bars,interval:state.interval,start:state.start,count:state.count,market,points:new Map()};marketPointsMemo.set(state,memo)}
 if(!memo.points.has(key))memo.points.set(key,uncachedMarketPoints(state,key,market));return memo.points.get(key);
};
const uncachedMarketCumulative=marketCumulativePoints;
marketCumulativePoints=function(points){if(!marketCumulativeMemo.has(points))marketCumulativeMemo.set(points,uncachedMarketCumulative(points));return marketCumulativeMemo.get(points)};
const fullMarketPanels=marketPaintChips;
marketPaintChips=function(market=overviewMarket,host=marketDialog.querySelector('.market-chip-host'),id=overviewChartId){
 const state=tradeChartStore.get(id);if(!state||!host)return fullMarketPanels(market,host,id);
 if(touchInspection?.id===id&&touchInspection.active)return;
 const data=marketOverview[market],signature=[state.all,data.days,data.bars,state.interval,state.start,state.count,id],old=marketPanelMemo.get(host);
 if(old&&signature.every((v,i)=>v===old[i])&&host.querySelector('[data-market-chip-panel]')){marketInspectChips(state,market,host);inspectMarketIndicators(state,host);return}
 fullMarketPanels(market,host,id);marketPanelMemo.set(host,signature);
};
// Mouse hardware can emit several moves per display frame. Keep only the latest.
const immediateMarketInspection=updateInspection,marketInspectionQueue=new Map(),marketInspectionLast=new Map();let marketInspectionFrame=0;
updateInspection=function(g){
 const el=tradeChartElement(g.id);if(!el?.closest('.market-dialog')||g.pointer!=null)return immediateMarketInspection(g);
 marketInspectionQueue.set(g.id,g);
 if(marketInspectionFrame)return;
 marketInspectionFrame=requestAnimationFrame(()=>{
  marketInspectionFrame=0;
  for(const [id,latest]of marketInspectionQueue){
   const node=tradeChartElement(id),state=tradeChartStore.get(id);if(!node||!marketDialog.open)continue;
   const previous=marketInspectionLast.get(id);
   if(previous?.all===state?.all&&previous.start===state?.start&&previous.count===state?.count&&previous.node===node.querySelector('.market-chart'))latest.lastIndex=previous.index;
   immediateMarketInspection(latest);
   marketInspectionLast.set(id,{all:state?.all,start:state?.start,count:state?.count,index:latest.lastIndex,node:node.querySelector('.market-chart')});
  }
  marketInspectionQueue.clear();
 });
};
marketDialog.addEventListener('close',()=>{marketInspectionQueue.clear();marketInspectionLast.clear()});
