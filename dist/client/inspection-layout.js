/* Long-press must not resize the price header or displace the chip scroller. */
const inspectionLayoutLocks=new WeakMap();
function lockInspectionLayout(root){
 if(inspectionLayoutLocks.has(root))return;
 const saved=[];
 for(const node of root.querySelectorAll('.trade-chart-head,.volume-head,.paired-chip-readouts,.paired-chip-date,.terminal-module-values,.terminal-module-note')){
  const height=node.getBoundingClientRect().height;if(!height)continue;
  saved.push([node,node.style.height,node.style.minHeight,node.style.maxHeight,node.style.overflow,node.style.boxSizing]);
  node.style.boxSizing='border-box';node.style.height=node.style.minHeight=node.style.maxHeight=height+'px';node.style.overflow='auto';
 }
 inspectionLayoutLocks.set(root,saved);
}
function releaseInspectionLayout(root){
 for(const [node,height,min,max,overflow,box]of inspectionLayoutLocks.get(root)||[]){node.style.height=height;node.style.minHeight=min;node.style.maxHeight=max;node.style.overflow=overflow;node.style.boxSizing=box}
 inspectionLayoutLocks.delete(root);
}
const stableInspectionBase=updateInspection;
updateInspection=function(g){
 const root=tradeChartElement(g.id)?.closest('.stock-terminal');
 if(!root||!matchMedia('(pointer:coarse), (max-width:600px)').matches)return stableInspectionBase(g);
 lockInspectionLayout(root);
 const scroll=[document.scrollingElement,document.querySelector('#panel'),root,...root.querySelectorAll('.terminal-price-dock,.broker-chip-pane,.terminal-below-data,.broker-charts-scroll')].filter(Boolean).map(n=>[n,n.scrollTop,n.scrollLeft]);
 try{return stableInspectionBase(g)}finally{for(const [node,top,left]of scroll){if(node.isConnected){node.scrollTop=top;node.scrollLeft=left}}}
};
const stableCancelInspection=cancelTouchInspection;
cancelTouchInspection=function(id){const root=tradeChartElement(id)?.closest('.stock-terminal');if(root)releaseInspectionLayout(root);return stableCancelInspection(id)};
