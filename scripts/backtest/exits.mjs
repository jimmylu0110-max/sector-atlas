// 「賣在相對高點」的額外出場條件（只加在原本出場之外）。a＝日線、i＝今天、entry＝買進價、peak＝持有期間最高收盤、st＝這筆的暫存
const ma=(a,i,n)=>{if(i<n-1)return null;let s=0;for(let k=i-n+1;k<=i;k++)s+=a[k].c;return s/n};
export function extraExit(p,a,i,entry,peak,st){const c=a[i].c,g=c/entry-1,pg=peak/entry-1;
 if(p.target&&g>=p.target)return '達標賣出';
 if(p.trailPct&&pg>=(p.trailFrom||0)&&c<=peak*(1-p.trailPct))return '高點回落';
 if(p.maN&&pg>=p.maFrom){const m=ma(a,i,p.maN);if(m!=null&&c<m)return '跌破短均線'}
 if(p.oh){const m=ma(a,i,20);if(m!=null&&c/m-1>=p.oh)st.hot=1;if(st.hot){const m5=ma(a,i,p.ohMa||5);if(c<m5)return '過熱轉弱'}}
 if(p.tiers){let t=null;for(const [f,x] of p.tiers)if(pg>=f)t=x;if(t&&c<=peak*(1-t))return '高點回落'}
 return null}
export const stat=log=>{const w=log.filter(t=>t.pk/t.entry-1>=.2),m=a=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[s.length>>1]:0};return {n:w.length,off:m(w.map(t=>t.px/t.pk-1)),keep:m(w.map(t=>(t.px/t.entry-1)/(t.pk/t.entry-1)))}};
