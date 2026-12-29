/* 新聞整理規則（網頁與 GitHub 抓新聞程式共用同一份）：
 * ① 低價值過濾、② 合併重複、③ 重要度排序、④ 事實／預測標籤、⑤ 公司已澄清比對、⑥ 官方公告重點摘錄。
 * 全部是固定規則、不用 AI；只影響「顯示」，不影響任何評分。 */
(()=>{
 const strip=t=>String(t||'').replace(/\s+[-|｜]\s+[^-|｜]{1,24}$/,'').replace(/\s+/g,' ').trim();
 // ── ① 低價值：個股概覽頁、論壇貼文、權證廣告、罐頭技術文、盤中罐頭快訊、清單、無關內容 ──
 const LOW=/個股概覽|同學會|同學問|討論牆|熱門話題|PTT|Dcard|Mobile01|股價走勢|即時報價|即時行情|K ?棒在說什麼|起漲K線|操作日報|主力壓價|誰在大買|量化視角|零和籌碼|微結構|FIFO|生肖|運勢|命理|塔羅|星座|懶人包|影音|直播|(?:購|售)\d{2}|權證|認購|盤中速報|\d{1,2}:\d{2} ?即時新聞|注意股[：:]|警示股[：:]|買超股|賣超股|買賣超|券商買超|週轉率|[漲跌]幅排行|成交量排行|【廣編】|^\S{2,12}\(\d{4}\)$|^\S{2,8} (?:短線|抗跌|築底|業績|投信|新產能|旺季)\S{0,8}$|月KD|均線呈|黃金交叉|挑價|選逾|押寶|兩檔有(?:戲|看頭)|買點浮現|可以續抱|還能追/;
 const MACRO_LOW=/命理|運勢|塔羅|星座|末日|第三次世界大戰|披索|匯率.{0,12}行情[：:]|晨報$|日報 ?\d{4}|^MoneyDJ新聞 \d{4}|爆料同學會|討論|PTT|Dcard|個股概覽|K 棒在說什麼|直播|影音|懶人包|先別急著|買0050/;
 const LOWPUB=/股市爆料同學會|Dcard|PTT|Mobile01/;
 const isLow=(title,pub='')=>{const t=strip(title);return t.length<8||LOW.test(t)||LOWPUB.test(pub)||LOWPUB.test(title)};
 const isMacroLow=(title,pub='')=>{const t=strip(title);return t.length<8||MACRO_LOW.test(t)||/^vocus/i.test(pub)||LOWPUB.test(title)};
 // ── ② 重複：去掉媒體名、括號標籤、公司名、標點後，比對「兩個字一組」的重疊程度 ──
 const core=(t,name='')=>{let s=strip(t).replace(/【[^】]{0,14}】|《[^》]{0,14}》|〈[^〉]{0,14}〉|\(\d{4}\)|（\d{4}）/g,'');if(name)s=s.split(name).join('');return s.replace(/[^\u4e00-\u9fffA-Za-z0-9.%]/g,'').toLowerCase()};
 const grams=s=>{const g=new Set();for(let i=0;i<s.length-1;i++)g.add(s.slice(i,i+2));return g};
 const overlap=(a,b)=>{let n=0;for(const x of a)if(b.has(x))n++;return n};
 const same=(a,b)=>{const m=Math.min(a.size,b.size);if(m<4)return false;const n=overlap(a,b);return n/m>=.62||n/(a.size+b.size-n)>=.45};
 // ── ④ 事實／預測：只看標題用詞 ──
 const GUESS=/預估|預期|估(?!值)|上看|看好|看旺|看俏|看增|可望|有望|目標價|喊|力拚|拚|挑戰|展望|樂觀|將成|或將|明年.{0,8}(?:成長|放量|雙位數|再|續)|(?:營運|後市|續)旺/;
 const FACT=/營收.{0,14}(?:億|萬|%|％|新高|年增|月增|年減|月減)|EPS.{0,5}\d|每股(?:賺|盈餘|純益).{0,3}\d|自結|買回|庫藏股|董事會|通過|決議|公告|得標|簽約|動土|啟用|掛牌|違約交割|處置|召回|停工|火災|發行價|現增|減資|併購|收購|收盤|辭任|接任|展延|資安事故|年終獎金|獲.{0,10}(?:認證|標章|核准)/;
 const HARD=/召回|違約交割|處置股|停工|火災|辭任|資安事故|澄清/;
 const kindOf=title=>{const t=strip(title);return HARD.test(t)?'事實':GUESS.test(t)?'預測':FACT.test(t)?'事實':''};
 // ── ③ 重要度 ──
 const KEY=/營收|財報|EPS|每股|獲利|虧損|虧轉盈|毛利|法說|接單|訂單|得標|合約|併購|收購|擴產|新廠|量產|認證|目標價|上修|下修|違約交割|處置|召回|停工|資安事|減資|現增|公司債|庫藏股|股利|漲價/;
 const TRUST=/經濟日報|工商時報|中央社|鉅亨|MoneyDJ|TechNews|科技新報|自由財經|聯合新聞網|UDN|中時|旺得富|Yahoo|數位時代|iThome|Digitimes|今周刊|商業周刊|財訊/i;
 const weight=(r,now)=>(KEY.test(r.title)?4:0)+(TRUST.test(r.publisher||'')?1.5:0)+(kindOf(r.title)==='事實'?1.5:0)-Math.max(0,(now-r.time)/864e5)*.45;
 // ── ⑤ 公司澄清 ──
 const field=(d,re)=>{const m=String(d||'').match(re);return m?m[1].trim():''};
 const rocDate=s=>{const m=String(s||'').match(/(1\d{2})[\/年.-](\d{1,2})[\/月.-](\d{1,2})/);return m?`${1911+ +m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:''};
 function clarifications(ann){
  return (ann||[]).filter(a=>/澄清/.test(a.title)).map(a=>{const d=String(a.full||a.detail||'').replace(/\s+/g,' ');
   return {date:a.date,time:a.time,media:field(d,/媒體名稱[:：]\s*(.{2,30}?)\s*\d{1,2}\s*[.、]\s*報導/),said:field(d,/報導內容[:：]\s*(.+?)\s*\d{1,2}\s*[.、]\s*發生緣由/),reply:[field(d,/發生緣由[:：]\s*(.+?)\s*\d{1,2}\s*[.、]\s*因應/),field(d,/因應措施[:：]\s*(.+?)\s*\d{1,2}\s*[.、]\s*其他/),field(d,/其他應敘明事項[:：]\s*(.+)$/)].filter(x=>x.length>14).sort((x,y)=>y.length-x.length)[0]||''}});
 }
 function clarifiedBy(row,list,name){
  const g=grams(core(row.title,name));
  for(const c of list){const gap=(Date.parse(c.date)-Date.parse(row.date))/864e5;if(!(gap>=0&&gap<=4)||!c.said)continue;
   // 報導內容和標題要有足夠多的相同用詞，且標題要帶同樣的預測性內容，才算同一篇
   const kind=kindOf(row.title);if(kind==='事實')continue;const n=overlap(g,grams(core(c.said,name))),pub=row.publisher||'',paper=/經濟日報/.test(c.media)&&/經濟日報|UDN|聯合/i.test(pub)||/工商/.test(c.media)&&/工商|中時|旺得富/.test(pub);
   if(kind==='預測'&&(n>=5||n>=3&&n/g.size>=.25)||paper&&gap<=1&&n>=2)return c}
  return null;
 }
 /* 整理一檔股票的新聞：回傳排好序的清單；被過濾的只留數量 */
 function tidy(rows,{name='',ann=[],now=Date.now(),max=8}={}){
  const src=(rows||[]).filter(r=>r?.title),clar=clarifications(ann),keep=[];let low=0,dup=0;
  for(const r of src.map(r=>({...r,time:r.time||Date.parse(r.date)})).sort((a,b)=>weight(b,now)-weight(a,now)||b.time-a.time)){
   if(isLow(r.title,r.publisher)){low++;continue}
   const g=grams(core(r.title,name)),hit=keep.find(k=>Math.abs(k.time-r.time)<4*864e5&&same(k.g,g));if(hit){hit.also++;dup++;continue}
   keep.push({...r,g,also:0,kind:kindOf(r.title),clar:clarifiedBy(r,clar,name)});
  }
  return {rows:keep.slice(0,max).map(({g,...r})=>r),low,dup,total:src.length,kept:keep.length,clarifications:clar};
 }
 // ── ⑥ 官方公告重點：公告有固定編號欄位，直接照欄位取值 ──
 const num=s=>Number(String(s).replace(/,/g,''));
 const big=v=>v>=1e12?(v/1e12).toFixed(2).replace(/\.?0+$/,'')+' 兆':v>=1e8?(v>=1e10?Math.round(v/1e8).toLocaleString('en-US'):(v/1e8).toFixed(1).replace(/\.0$/,''))+' 億':v>=1e4?Math.round(v/1e4).toLocaleString('en-US')+' 萬':String(v);
 const money=s=>{s=String(s||'').trim();if(!s||/^(?:不適用|無|NA|N\/A|不適\/?用)/i.test(s))return '';
  const m=s.match(/^(新[台臺]幣|NTD?\$?|美金|美元|USD?\$?|人民幣|RMB|CNY|泰銖|THB|日[圓幣]|JPY|歐元|EUR)?[:：$ ]*(\d[\d,]*(?:\.\d+)?)\s*(仟元|千元|萬元|百萬元|億元|美元|歐元|元)?/i);
  if(!m||!Number.isFinite(num(m[2])))return '';const unit={仟元:1e3,千元:1e3,萬元:1e4,百萬元:1e6,億元:1e8}[m[3]]||1,v=num(m[2])*unit;
  const c=((m[1]||'')+(/美元|歐元/.test(m[3]||'')?m[3]:'')).toUpperCase(),cur=/美|USD/.test(c)?'美元':/人民|RMB|CNY/.test(c)?'人民幣':/泰|THB/.test(c)?'泰銖':/日|JPY/.test(c)?'日圓':/歐|EUR/.test(c)?'歐元':'元';return big(v)+(cur==='元'?'元':cur)};
 const md=s=>{const d=rocDate(s);return d?`${+d.slice(5,7)}/${+d.slice(8)}`:''};
 const range=s=>{const p=String(s||'').split(/[~～至]/);return p.length>1&&md(p[0])&&md(p[1])&&md(p[0])!==md(p[1])?md(p[0])+'～'+md(p[1]):md(s)};
 function points(title,detail){
  const t=String(title||'').replace(/\s+/g,''),d0=String(detail||'').replace(/\s+/g,' '),
   // 舊公告只留前 400 字，最後一個數字可能被切斷，整段尾巴丟掉不用
   d=String(detail||'').length===400?d0.replace(/\S{0,24}$/,''):d0,out=[],add=(k,v)=>{v=String(v||'').trim().replace(/[。.;；，,]+$/,'');if(v&&!/^(?:不適用|無)[。.]?$/.test(v)&&!out.some(x=>x[0]===k))out.push([k,v])};
  const f=(label,max=60)=>{const m=d.match(new RegExp('(?:^|[\\s。）)])\\d{1,2}\\s*[.、]\\s*'+label+'[^:：]{0,60}[:：]\\s*(.{1,'+max+'}?)(?=\\s*\\d{1,2}\\s*[.、]\\s*[^\\d\\s]|$)'));return m?m[1].trim():''};
  if(/澄清/.test(t)){const c=clarifications([{title:t,detail:d}])[0];add('報導說',c.said.slice(0,90));add('公司回應',c.reply.slice(0,110));add('媒體',c.media);return out}
  if(/買回|庫藏股/.test(t)&&/買回/.test(d)){add('買回目的',f('買回股份目的',30));/* 公告的「總金額上限」是法規上限，常比實際大幾十倍，不顯示；改用 張數×最高買回價 */const n=f('預定買回之數量',20)||f('本次已買回股份數量',20);if(n)add('股數',(num(n)/1e3).toLocaleString('en-US')+' 張');const hiP=(f('買回區間價格',80).match(/[\d,.]+\s*(?:元)?\s*[~～至-]\s*([\d,]+(?:\.\d+)?)/)||[])[1];if(n&&hiP&&/預定買回之數量/.test(d)&&!/本次已買回/.test(d))add('最多約',big(num(n)*num(hiP))+'元');add('期間',range(f('預定買回之期間',40)||f('本次實際買回期間',40)));const pr=f('買回區間價格',80).replace(/[，,；;。]\s*(?:公司|當|若|如|惟).*$/,'').replace(/\s*元$/,'');if(/^[\d,.]+\s*(?:元)?\s*[~～至-]\s*[\d,.]+$/.test(pr))add('價格區間',pr+' 元');const a=f('本次平均每股買回價格',14);if(a)add('平均買價',a+' 元');add('實際買回',money(f('本次已買回股份總金額',30)));return out}
  if(/法人說明會|法說/.test(t)){add('日期',md(d.match(/召開法人說明會之日期[:：]\s*(\S{8,10})/)?.[1]));add('時間',(d.match(/召開法人說明會之時間[:：]\s*(\d{1,2}) ?時 ?(\d{1,2})/)||[]).slice(1,3).map(x=>x.padStart(2,'0')).join(':'));add('重點',(d.match(/擇要訊息[:：]\s*(.{4,80}?)(?=\s*5[.、]|$)/)||[])[1]);return out}
  if(/減資/.test(t)&&/減資金額/.test(d)){add('減資金額',money(f('減資金額',30)));add('減資比率',f('減資比率',12));add('原因',f('減資緣由',50));add('基準日',md(f('減資基準日',14)));return out}
  if(/背書保證/.test(t)&&/背書保證之金額/.test(d)||/資金貸與/.test(t)&&/資金貸與之金額/.test(d)||/資金貸與及背書保證/.test(t)){
   const pick=re=>{const m=d.match(re);return m&&m[1].trim()},loan=/新增資金貸與之金額/.test(d),cnt=(d.match(/本次新增(?:資金貸與|背書保證)之金額/g)||[]).length;if(cnt>1){add(loan?'貸與對象':'保證對象',cnt+' 家以上，請看完整說明');return out}add('對象',pick(/\(1\)\s*公司名稱[:：]\s*(.{2,40}?)\s*\(2\)/));const v=pick(/本次新增(?:資金貸與|背書保證)之金額\(仟元\)[:：]\s*([\d,]+)/);if(v)add(loan?'本次貸與':'本次保證',big(num(v)*1e3)+'元');const w=pick(/日止(?:資金貸與|背書保證)餘額\(仟元\)[:：]\s*([\d,]+)/);if(w)add('累計餘額',big(num(w)*1e3)+'元');add('原因',pick(/之原因[:：]\s*(.{2,40}?)\s*(?:\(1\)|\d[.、]|\(\d+\)|$)/));return out}
  if(/董事長|總經理|異動|辭任|解任/.test(t)&&/舊任者/.test(d)){const nm=s=>s.split(/[\/／,，]/)[0].slice(0,24);add('職務',f('人員(?:別|變動別)',30).replace(/^.*[:：]/,''));add('原任',nm(f('舊任者姓名',40)));add('新任',nm(f('新任者姓名',40)));add('原因',f('異動原因',40));add('生效日',md(f('(?:新任)?生效日期',14)));return out}
  if(/公司債/.test(t)&&/發行總額|發行總面額/.test(d)){if(!/第.次[:：].*第.次[:：]/.test(f('發行總額',80)))add('發行總額',money((f('發行總額',60).match(/(?:新[台臺]幣|美金|人民幣)?\s*\d[\d,]*(?:\.\d+)?\s*(?:億元|仟元|千元|萬元|百萬元|元)/)||[''])[0]));add('期間',f('發行期間',12));add('利率',f('發行利率',20));add('用途',f('募得價款之用途',50));return out}
  if(/現金增資|現增|發行新股/.test(t)&&/增資|發行/.test(d)){const am=f('(?:全案)?發行總金額及股數',80);add('規模',am.replace(/^發行總面額/,'面額').slice(0,60));const p=f('發行價格',40);if(/\d/.test(p))add('每股價格',p.slice(0,30));add('用途',f('本次增資資金用途',50));add('最後過戶日',md(f('最後過戶日',14)));return out}
  if(/股利|除息|除權/.test(t)){add('內容',f('(?:發放)?股利種類及金額',70)||f('權利分派內容',80));add('除息日',md(f('除權、?息交易日',14)));add('發放日',md(f('現金股利發放日期',14)));return out}
  if(/取得|處分/.test(t)){add('標的',f('標的物之名稱及性質',60)||f('證券名稱',40));/* 金額一定要緊接在「總金額」後面，而且寫明幣別或單位；有兩個以上不同金額（多筆交易）就不摘，避免抓錯 */
   const tots=[...new Set([...d.matchAll(/(?<!租金)(?:交易總金額|總交易金額|交易金額合計|總金額)(?:\s*[（(][^）)]{0,12}[）)])?\s*(?:約|為|合計|共計|計)?\s*[:：]?\s*(?:約|為|合計|共計|計|不高於|不超過)?\s*([^\d\s，,。;；:：]{0,6}[$ ]*\d[\d,]*(?:\.\d+)?\s*(?:仟元|千元|萬元|百萬元|億元|美元|歐元|元)?)(?![\d,.]*\d|\s*[佰百仟千萬億兆]|\s*元|\s*\/|\s*[每／])(?!\s*[，,]?\s*[（(]\s*(?:約|折合)[^）)]{0,4}新[台臺]幣)/g)].map(m=>m[1].trim()))].filter(x=>/元$/.test(x)||/^(?:新[台臺]幣|NT|美|US|人民|RMB|CNY|泰|THB|日|JPY|歐|EUR)/i.test(x));const multi=/標的物?\s*[：:]?\s*[（(]?[二2][）)：:、]/.test(d);if(!multi&&tots.length===1)add('總金額',money(tots[0]));
   const nts=[...new Set([...d.matchAll(/使用權資產金額(?:\s*[（(][^）)]{0,12}[）)]|合計)?\s*[:：]\s*(?:約|為)?\s*([^\d\s，,。;；:：]{0,6}[$ ]*\d[\d,]*(?:\.\d+)?\s*(?:仟元|千元|萬元|百萬元|億元|元)?)(?![\d,.]*\d|\s*[佰百仟千萬億兆]|\s*元|\s*\/|\s*[每／])/g)].map(m=>m[1].trim()))].filter(x=>/元$/.test(x)||/^(?:新[台臺]幣|NT|美|US|人民|RMB|泰|THB)/i.test(x));if(!multi&&nts.length===1)add('使用權金額',money(nts[0]));add('對象',(d.match(/其與公司之關係[^:：]{0,60}[:：]\s*(?:交易相對人[:：]\s*)?(.{2,40}?)(?=\s*\d{1,2}[.、]|$)/)||[])[1]);add('日期',range(f('事實發生日',24)));return out}
  if(/資安|駭/.test(t+d.slice(0,200))&&/可能損失|損失或影響/.test(d)){add('經過',f('發生緣由',100));add('影響',f('預計可能損失或影響',60));return out}
  // 自結數字：名稱後面要直接接數字（保留負號），「面額10元」「變動數」這類不算
  if(/自結|營收/.test(t)&&!/注意交易/.test(t)){for(const m of d.matchAll(/((?:稅前|稅後)?(?:每股盈餘|EPS)|營業收入(?:淨額)?|營收|稅前淨利|稅後淨利|負債比率|流動比率)\s*(?:達|為|約|約為|[:：])?\s*((?:新[台臺]幣)?\s*-?\d[\d,]*(?:\.\d+)?\s*(?:兆元|億元|百萬元|仟元|千元|元|%|％))/g)){const v=m[2].replace(/\s+/g,'').replace(/^新[台臺]幣/,'');if(/比率/.test(m[1])!==/[%％]$/.test(v))continue;const u=v.match(/^(-?)(.*?)([仟千])元$/);add(m[1],u?u[1]+big(num(u[2])*1e3)+'元':v);if(out.length>=3)break}if(out.length)return out}
  const w=f('發生緣由',100);if(w&&core(w)!==core(t)&&!core(t).includes(core(w)))add('說明',w);if(out.length)add('日期',range(f('(?:事實發生日|董事會決議日期)',24)));return out;
 }
 globalThis.newsQuality={strip,weight,isLow,isMacroLow,kindOf,tidy,clarifications,points,core,grams,same,TRUST};
})();
