document.documentElement.classList.remove('atlas-starting');
window.atlasOpening.then(data=>{
 if(data&&Object.keys(data.rows||{}).length){mergeTradingRows({...data,silent:true});renderMomentumBoard({userAction:true});refreshLimitQuoteCells()}
 else document.documentElement.classList.add('atlas-backup');
}).catch(()=>document.documentElement.classList.add('atlas-backup')).finally(()=>document.documentElement.classList.remove('atlas-awaiting'));
