/* Compare fresh observed sessions, never fabricate movement from the initial or closed-market snapshot. */
const momentumRankMoves=new Map();let momentumRankBaseline=null;
function computeRankMoves(previous,current){const out=new Map();if(!previous)return out;for(const [symbol,rank]of current){const before=previous.get(symbol);if(!Number.isFinite(before))continue;if(rank<=20&&before>20)out.set(symbol,'新進前20');else if(rank<=20&&before-rank>=5)out.set(symbol,'↑'+(before-rank))}return out}
function recordMomentumMoves(){
 const fresh=Object.values(intradayVolume).filter(r=>r.status==='open'&&r.asOf&&Math.abs(Date.now()/1000-r.asOf)<180),session=fresh[0]?.sessionDate,stamp=Math.max(0,...fresh.map(r=>r.asOf));if(!session||!stamp||momentumRankBaseline?.stamp===stamp)return;
 const ranked=uniqCompanies().map(co=>({co,...rankingScores(co)})).filter(r=>finite(r.tech)&&finite(r.chips)).sort(momentumScoreSort),current=new Map(ranked.map((r,i)=>[r.co.yahoo,i+1]));
 const moves=computeRankMoves(momentumRankBaseline?.session===session?momentumRankBaseline.ranks:null,current);momentumRankMoves.clear();for(const [s,label]of moves)momentumRankMoves.set(s,label);momentumRankBaseline={session,stamp,ranks:current};
}
const rankMoveRender=renderMomentumBoard;renderMomentumBoard=function(...args){rankMoveRender(...args);if(momentumMode!=='rank')return;document.querySelectorAll('#momentumBoard [data-momentum-stock]').forEach(row=>{const label=momentumRankMoves.get(row.dataset.momentumStock);if(!label)return;const badge=document.createElement('small');badge.className='rank-movement';badge.textContent=label;row.querySelector('td')?.append(badge)})};
