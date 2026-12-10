import {projectMap,createMapSurface} from './value-chain-canvas.js?v=20261208net2';
import {makeReferenceChains,disclosedSupply} from './value-chain-topics.js?v=20261210fix1';
import {createIndustryNetworks} from './industry-network.js?v=20261208net2';
const sourceHome = 'https://ic.tpex.org.tw/index.php';
const sourceChain = id => 'https://ic.tpex.org.tw/introduce.php?ic=' + encodeURIComponent(id);
const referenceHome = 'https://aistockmap.com/';
const hasCode = id => /^\d{4}$/.test(id);
const number = n => n.toLocaleString('zh-TW');
const collator = new Intl.Collator('zh-TW', {numeric: true});
const cleanQuery = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/臺/g, '台');
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const urlFor = values => {
  const query = new URLSearchParams(values).toString();
  return '#value-chain' + (query ? '?' + query : '');
};
const link = (text, values, cls = '') => `<a class="${cls}" href="${escape(urlFor(values))}">${escape(text)}</a>`;
const sourceLink = (text, url) => `<a target="_blank" rel="noopener" href="${escape(url)}">${escape(text)} ↗</a>`;
const membersOf = r => r.children ? r.children.flatMap(l => l.members) : r.members || [];
const groupBy = (items, key) => {
  const result = new Map();
  for (const item of items) {
    const k = key(item);
    if (!result.has(k)) result.set(k, []);
    result.get(k).push(item);
  }
  return result;
};

async function readIndex(directory,referenceRows) {
  const response = await fetch('/value-chain-data.json?v=6418edc8e052');
  if (!response.ok) throw new Error('industry data ' + response.status);
  const {chains:official, companies, asOf} = await response.json();
  const chains = [...official,...makeReferenceChains(referenceRows,official,companies,directory)];
  const byChain = new Map(chains.map(c => [c.id, c]));
  const positions = new Map();
  const searchItems = [];
  const addSearch = (label, detail, route, terms) => searchItems.push({label, detail, route, key:cleanQuery(terms)});
  for (const c of chains) {
    c.roles = new Map();
    c.members = new Set();
    addSearch(c.name, c.topic?'參考站題材 · '+c.family:'產業鏈', {chain:c.id}, c.name+(c.family||''));
    for (const stage of c.stages) {
      for (const role of stage.roles) {
        role.stage = stage.name;
        c.roles.set(role.id, role);
        addSearch(role.name, c.name + ' · ' + stage.name, {chain:c.id, role:role.id}, role.name + (role.group || ''));
        for (const leaf of role.children || [role]) {
          if (leaf !== role) addSearch(leaf.name, c.name + ' · ' + role.name, {chain:c.id,role:role.id,sub:leaf.id}, leaf.name);
          for (const id of leaf.members || []) {
            c.members.add(id);
            if (!positions.has(id)) positions.set(id, []);
            positions.get(id).push({chain:c.id, role:role.id, sub:leaf === role ? '' : leaf.id});
          }
        }
      }
    }
  }
  const disclosures=[disclosedSupply].filter(d=>companies[d.from] && companies[d.to]);
  return {chains,companies,asOf,byChain,positions,topics:searchItems,disclosures};
}
let indexRequest;
function getIndex(directory=new Map(),referenceRows=[]) {
  if (!indexRequest) indexRequest=readIndex(directory,referenceRows).catch(error=>{indexRequest=undefined;throw error;});
  return indexRequest;
}
export async function companyMapSummary(symbol,directory,referenceRows) {
  const {byChain,positions}=await getIndex(directory,referenceRows);
  const entries=positions.get(symbol)||[];
  const ids=[...new Set(entries.map(p=>p.chain))];
  return {names:ids.map(id=>byChain.get(id).name),count:entries.length};
}
export async function createValueChainView(root, siteDirectory, native,referenceRows) {
  const directory = siteDirectory || new Map();
  const {chains,companies,asOf,byChain,positions,topics,disclosures}=await getIndex(directory,referenceRows);
  const referenceChains=chains.filter(c=>c.topic);
  const networks=createIndustryNetworks(native.networks,byChain,companies,directory);
  const companyEntries = [];
  for (const [id,[name,market]] of Object.entries(companies)) {
    const label = hasCode(id) ? id + ' ' + name : name;
    const record = {label, detail:market, route:{company:id}, key:cleanQuery(label + (directory.get(id)?.name || ''))};
    companyEntries.push(record);
  }
  const siteOnly = [...directory.keys()].filter(id => !positions.has(id)).sort();
  const mapOnly = Object.keys(companies).filter(id => hasCode(id) && !directory.has(id)).sort();
  for (const id of siteOnly) {
    const label = id + ' ' + directory.get(id).name;
    companyEntries.push({label, detail:'站內股票 · 來源名單未列', route:{company:id}, key:cleanQuery(label)});
  }
  const searchItems=[...companyEntries,...topics];
  const primaryCount = Object.keys(companies).filter(hasCode).length;
  const foreignCount = Object.keys(companies).length - primaryCount;
  let query = '';
  let limit = 36;
  root.innerHTML = `<nav class="vc-network-nav" aria-label="切換產業關係圖">${networks.navigation.map(f=>`<a data-network-tab="${escape(f.id)}" href="${escape(urlFor({network:f.id}))}">${escape(f.name)}</a>`).join('')}</nav><div class="vc-toolbar"><a href="#value-chain" class="vc-home">全部產業鏈</a>${link('參考站題材',{topics:'ai'},'vc-home')}<span class="vc-location"></span><label class="vc-search"><span>搜尋地圖</span><input type="search" autocomplete="off" placeholder="股票代號、公司或產品" aria-label="搜尋股票代號、公司或產品"></label></div><div class="vc-results" hidden></div>`;
  const input = root.querySelector('input');
  const strengthLink=document.createElement('a');
  strengthLink.href='#strength-map';strengthLink.className='vc-home vc-network-strength';
  strengthLink.textContent='強度地圖';root.querySelector('.vc-toolbar').prepend(strengthLink);
  const searchResults = root.querySelector('.vc-results');
  const {map,side,dialog,viewport,bubble}=native;
  const data={chains,byChain,companies,directory,positions,disclosures};
  const surface=createMapSurface(map,companies,selectNode);
  let graph,params,selected='';

  function drawSearch() {
    const q = cleanQuery(query);
    searchResults.hidden = !q;
    if (!q) { searchResults.replaceChildren(); return; }
    const local=graph?.network?[...graph.nodes.values()].filter(n=>cleanQuery(n.name+(n.original||'')+n.products).includes(q))
      .map(n=>({label:n.name,detail:graph.title+' · 圖上環節',route:n.route})):[];
    const matches = [...local,...searchItems.filter(row => row.key.includes(q))];
    const results = matches.slice(0, limit).map(row => `<li>${link(row.label,row.route)}<small>${escape(row.detail)}</small></li>`).join('');
    searchResults.innerHTML = `<p class="vc-muted" role="status">${matches.length ? '找到 ' + number(matches.length) + ' 筆' : '找不到相符的公司或產品'}</p><ul class="vc-list">${results}</ul>${matches.length > limit ? '<button type="button" data-vc-more>顯示更多結果</button>' : ''}`;
  }

  function companyList(ids) {
    const groups = groupBy([...new Set(ids)], id => companies[id][1]);
    return [...groups].map(([market, entries]) => `<section class="vc-company-group"><h4>${escape(market)} <small>${entries.length} 家</small></h4><div class="vc-pills">${entries.map(id => link((hasCode(id) ? id + ' ' : '') + companies[id][0], {company:id})).join('')}</div></section>`).join('');
  }
  function quoteButton(id) {
    return directory.has(id) ? `<button type="button" data-vc-quote="${escape(id)}">查看站內個股</button>` : '';
  }
  function overview(onlyTopics=false) {
    if (onlyTopics) return `<h2>參考站題材</h2><p>${referenceChains.length} 個題材 · ${number(new Set(referenceChains.flatMap(c=>[...c.members])).size)} 家企業</p><p>點選題材可查看產品、公司與環節流向。各題材附有來源與查閱日期。</p><p class="vc-foot">${sourceLink('AI 智慧產業地圖',referenceHome)} · ${link('全部產業鏈',{})}</p>`;
    return `<h2>全部產業鏈</h2><p>${chains.length-referenceChains.length} 條櫃買中心產業鏈 · ${link(referenceChains.length+' 個參考站題材',{topics:'ai'})} · ${number(primaryCount)} 個台灣市場代號 · ${number(foreignCount)} 個海外企業名稱</p><p>點選板塊看分類與連線，雙擊可看完整名單。搜尋公司可以看到它在各條產業鏈的位置。</p><p class="vc-foot">${link('比對站內台股名單',{coverage:'site'})} · ${sourceLink('櫃買中心',sourceHome)}（${escape(asOf)}） · ${sourceLink('AI 智慧產業地圖',referenceHome)}</p>`;
  }
  function toolbarChain(c) {
    return `<div class="vc-breadcrumb">${link('全部產業鏈',{})}<span>›</span>${c.topic?link('參考站題材',{topics:'ai'})+' › ':''}${link(c.name,{chain:c.id})}</div>`;
  }
  function chainSources(c,role) {
    if (!c.topic) return sourceLink('櫃買中心分類與名單',sourceChain(c.id));
    const refs=[(c.source?sourceLink('AI 智慧產業地圖 · 題材參考',c.source):((globalThis.referenceTopicSourceNote||{})[String(c.id).replace(/^ai-/,'')]||'使用者提供的分類表'))+'（查閱 '+escape(c.checked)+'）'];
    for (const [title,href] of role?.evidence || []) refs.push(sourceLink(title,href));
    return refs.join(' · ');
  }
  function supplyDetails(entries) {
    if (!entries.length) return '';
    return '<section><h3>公司公告的供應關係</h3><ul class="vc-list">'+entries.map(d=>
      '<li>'+link(companies[d.from][0],{company:d.from})+' → '+link(companies[d.to][0],{company:d.to})+
      '<div>'+escape(d.product)+'</div><small>'+escape(d.date)+' · '+sourceLink('合作公告',d.source)+'</small></li>'
    ).join('')+'</ul></section>';
  }
  function relatedTopics(c) {
    if (c.topic) {
      const parent=byChain.get(c.parent);
      return parent?'<p>'+link('所屬產業鏈 · '+parent.name,{chain:parent.id})+'</p>':'';
    }
    const list=referenceChains.filter(t=>t.parent===c.id);
    return list.length?'<h3>相關題材</h3><nav class="vc-pills">'+list.map(t=>link(t.name,{chain:t.id})).join('')+'</nav>':'';
  }
  function roleLink(c,id) {
    return link(c.roles.get(id).name,{chain:c.id,role:id});
  }
  function renderConnections(c, id) {
    const rows = [];
    for (const [key, label] of [['connections',c.topic?'產品或製程流向':'圖上連線'],['inputs','產品投入']]) {
      for (const [from,to] of c[key] || []) {
        if (id && !from.includes(id) && !to.includes(id)) continue;
        rows.push(`<li><div>${from.map(k=>roleLink(c,k)).join('、')}</div><span class="vc-arrow" aria-label="流向">→</span><div>${to.map(k=>roleLink(c,k)).join('、')}</div><small>${label}</small></li>`);
      }
    }
    return rows.length ? `<section><h3>環節流向</h3><ul class="vc-flows">${rows.join('')}</ul></section>` : '';
  }
  function shared(c, other) {
    return [...c.members].filter(id => other.members.has(id));
  }
  function networkDetail(n,full=false) {
    const legend='<div class="vc-network-legend" aria-label="地圖關係圖例"><span class="net-in">上游投入</span><span class="net-out">下游用途</span><span class="net-peer">同類產品</span><span class="net-member">分類</span></div>';
    if (!n) return '<h2>'+escape(graph.title)+'</h2><p>'+escape(graph.summary)+'</p>'+legend+
      '<p>點選環節查看投入、用途和相關企業。可左右拖曳瀏覽整張圖。</p>'+
      (graph.related?link('查看產品與企業名單',{chain:graph.related}):'');
    const picks=(ids)=>ids.map(k=>'<button type="button" data-vc-pick="'+escape(k)+'">'+escape(graph.nodes.get(k).name)+'</button>').join('');
    const related={up:[],down:[],peer:[],member:[]};
    for (const edge of graph.flows) {
      const out=edge.from.includes(n.key), incoming=edge.to.includes(n.key);
      if (!out && !incoming) continue;
      const bucket=edge.kind==='flow'?(out?'down':'up'):edge.kind;
      related[bucket].push('<li><div class="vc-pills">'+picks(out?edge.to:edge.from)+'</div><small>'+escape(edge.label)+
        (edge.source?' · '+sourceLink('流向依據',edge.source):'')+'</small></li>');
    }
    const sections=[['up','上游投入'],['down','下游用途'],['peer','跨市場同類產品'],['member','分類關係']].map(([k,title])=>
      related[k].length?'<section><h3>'+title+'</h3><ul class="vc-list">'+related[k].join('')+'</ul></section>':'').join('');
    const rows=(full?n.roster:n.roster.slice(0,8)).map(co=>{
      const tag=co.name+(!co.symbol.startsWith('f-')?' '+co.symbol:'');
      return '<li>'+(companies[co.symbol]||directory.has(co.symbol)?link(tag,{company:co.symbol}):
        co.source?sourceLink(tag,co.source):escape(tag))+(co.region?'<small>'+escape(co.region)+'</small>':'')+
        (co.role?'<span>'+escape(co.role)+'</span>':'')+'</li>';
    }).join('');
    const path=n.chain?link('開啟產品與企業地圖',n.role?{chain:n.chain,role:n.role}:{chain:n.chain}):'';
    const detailButton=full?'':'<button type="button" data-vc-detail>查看完整細節</button>';
    return '<p class="vc-muted">'+escape(graph.title)+(n.markets.length?' · '+escape(n.markets.join('、')):'')+'</p><h2>'+escape(n.name)+'</h2>'+
      (n.detail?'<p>'+escape(n.detail)+'</p>':'')+'<nav class="vc-pills">'+link('顯示全部連線',{network:graph.network})+path+detailButton+'</nav>'+
      legend+sections+(rows?'<h3>相關企業 · '+number(n.roster.length)+' 家</h3><ul class="vc-list">'+rows+'</ul>':'')+
      (n.sources.length?'<p class="vc-foot">'+n.sources.map(href=>sourceLink(new URL(href).hostname,href)).join(' · ')+'</p>':'');
  }
  const directional = c => c.stages.length > 1 && c.stages.every(s => /^[上中下]游/.test(s.name));
  function chainView(c) {
    const stages = c.stages.map((s,i) => {
      const byGroup = groupBy(s.roles,r => r.group || '');
      const groups = [...byGroup].map(([g,roles]) => (g ? '<h4>' + escape(g) + '</h4>' : '') + roles.map(r => {
        const count = new Set(membersOf(r)).size;
        const caption = r.target ? '連至' + byChain.get(r.target).name : r.members || r.children ? count + ' 家' : '終端／應用';
        return `<a class="vc-node" href="${urlFor({chain:c.id,role:r.id})}"><span>${escape(r.name)}</span><small>${escape(caption)}</small></a>`;
      }).join('')).join('');
      return `<section class="vc-stage"><h3>${escape(s.name)}</h3>${groups}</section>`;
    }).join('');
    const stageLine = c.stages.length > 1 ? `<p class="vc-path" aria-label="產業階段">${c.stages.map(s=>escape(s.name)).join(directional(c) ? '　→　' : '　／　')}</p>` : '';
    const overlaps = chains.filter(x=>x!==c).map(x=>[x,shared(c,x).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]||collator.compare(a[0].name,b[0].name));
    const peers = overlaps.length ? `<details class="vc-peer"><summary>跨產業共同企業（${overlaps.length} 條鏈）</summary><div class="vc-pills">${overlaps.map(([x,n])=>link(x.name+' · '+n+' 家',{chain:c.id,peer:x.id})).join('')}</div></details>` : '';
    return `${toolbarChain(c)}<h2>${escape(c.name)}</h2><p class="vc-muted">${c.roles.size} 個環節 · ${number(c.members.size)} 家具名企業 · ${chainSources(c)}</p>${stageLine}<div class="vc-stages">${stages}</div>${renderConnections(c)}${supplyDetails(disclosures.filter(d=>d.chain===c.id))}${relatedTopics(c)}${peers}`;
  }
  function roleView(c,r,sub) {
    const selected = r.children?.find(l=>l.id===sub);
    const ids = selected ? selected.members : membersOf(r);
    const target = r.target || r.relatedChain;
    const targetLink = target ? `<p>${link((r.target ? '來源轉介至' : '延伸產業鏈')+' · '+byChain.get(target).name,{chain:target})}</p>` : '';
    const children = r.children ? `<nav class="vc-pills" aria-label="產品細項">${link('全部產品',{chain:c.id,role:r.id})}${r.children.map(l=>link(l.name+' · '+l.members.length,{chain:c.id,role:r.id,sub:l.id},l===selected?'vc-selected':'')).join('')}</nav>` : '';
    const stageIndex = c.stages.findIndex(s => s.name === r.stage);
    const adjacent = directional(c) ? [stageIndex-1,stageIndex+1].filter(i=>c.stages[i]).map(i=>`<details class="vc-peer"><summary>${i<stageIndex?'前一階段':'下一階段'} · ${escape(c.stages[i].name)}</summary><div class="vc-pills">${c.stages[i].roles.map(x=>roleLink(c,x.id)).join('')}</div></details>`).join('') : '';
    const hasRoster = !!(r.members || r.children);
    const roster = ids.length ? companyList(ids) : hasRoster ? '<p class="vc-muted">來源尚未列出公司。</p>' : '';
    return `${toolbarChain(c)}<p class="vc-muted">${escape(r.stage)}${r.group?' · '+escape(r.group):''}</p><h2>${escape(r.name)}</h2>${targetLink}${children}${hasRoster?'<h3>'+escape(selected?.name || '所屬企業')+' · '+new Set(ids).size+' 家</h3>':''}${roster}${renderConnections(c,r.id)}${adjacent}<p class="vc-foot">${chainSources(c,r)}</p>`;
  }
  function companyView(id) {
    const row = companies[id];
    if (!row && !directory.has(id)) return overview();
    const name = row?.[0] || directory.get(id).name;
    const grouped = groupBy(positions.get(id) || [], p=>p.chain);
    const sections = [...grouped].map(([cid,entries]) => {
      const c = byChain.get(cid);
      return `<section class="vc-company-chain"><h3>${link(c.name,{chain:cid})}</h3><ul class="vc-list">${entries.map(p => {
        const r = c.roles.get(p.role);
        const child = r.children?.find(l=>l.id===p.sub);
        const params = {chain:cid,role:r.id}; if (child) params.sub=child.id;
        return `<li><small>${escape(r.stage+(r.group?' · '+r.group:''))}</small>${link(r.name+(child?' › '+child.name:''),params)}</li>`;
      }).join('')}</ul></section>`;
    }).join('');
    const total = positions.get(id)?.length || 0;
    return `<div class="vc-breadcrumb">${link('全部產業鏈',{})}</div><h2>${escape(name)} ${hasCode(id)?'<small>'+escape(id)+'</small>':''}</h2><p class="vc-muted">${escape(row?.[1] || '站內股票')} · ${grouped.size} 條產業鏈與題材 · ${total} 個位置</p>${quoteButton(id)}${supplyDetails(disclosures.filter(d=>d.from===id || d.to===id))}${sections || '<p>這個代號在站內行情名單中，本次來源名單尚未列出所屬環節。</p>'}<p class="vc-foot">${companySources(id)}</p>`;
  }
  function companySources(id) {
    const entries=positions.get(id)||[];
    const sources=[];
    if (hasCode(id) && entries.some(p=>!byChain.get(p.chain).topic))
      sources.push(sourceLink('櫃買中心 · 公司產業鏈','https://ic.tpex.org.tw/company_chain.php?stk_code='+encodeURIComponent(id)));
    if (hasCode(id)) {
      sources.push(sourceLink('到 AI 智慧產業地圖查 '+id,referenceHome+'c/'+encodeURIComponent(id)+'/'));
      sources.push(sourceLink('參考站台股目錄',referenceHome+'directory/tw/'));
    }
    return sources.join(' · ');
  }
  function coverage(mode) {
    const useSite = mode !== 'map';
    const rows = useSite ? siteOnly.map(id=>link(id+' '+directory.get(id).name,{company:id})).join('') : companyList(mapOnly);
    return `<div class="vc-breadcrumb">${link('全部產業鏈',{})}</div><h2>站內台股名單比對</h2><p>站內 ${number(directory.size)} 個代號，與來源相符 ${number(directory.size-siteOnly.length)} 個。</p><nav class="vc-pills">${link('僅站內有收錄 · '+siteOnly.length,{coverage:'site'},useSite?'vc-selected':'')}${link('僅來源有收錄 · '+mapOnly.length,{coverage:'map'},useSite?'':'vc-selected')}</nav><h3>${useSite?'站內有行情、來源未列的代號':'來源有分類、站內行情名單未列的代號'}</h3><div class="${useSite?'vc-pills':''}">${rows}</div>`;
  }
  function actions(route) {
    const c=byChain.get(route.chain), r=c?.roles.get(route.role);
    const links=[];
    if (route.company && params.get('company')!==route.company)
      links.push(link('開啟'+(companies[route.company]?.[0]||'公司')+'的地圖',{company:route.company}));
    if (c && (!r || graph.identity.startsWith('company:') || graph.identity.startsWith('peer:'))) {
      if (graph.identity!=='chain:'+c.id) links.push(link('開啟'+c.name+'地圖',{chain:c.id}));
      if (r) links.push(link('在產業鏈中定位',route));
    }
    if (r?.children && !graph.identity.startsWith('products:'))
      links.push(link('展開 '+r.children.length+' 個產品細項',{chain:c.id,role:r.id,products:'1'}));
    if (r && graph.identity.startsWith('products:')) links.push(link('返回'+c.name+'地圖',{chain:c.id,role:r.id}));
    const dest=byChain.get(r?.target || r?.relatedChain);
    if (dest) links.push(link('前往'+dest.name+'地圖',{chain:dest.id}));
    return links.join('');
  }
  function fullDetail(route) {
    if (graph.network) return networkDetail(graph.nodes.get(route.focus),true);
    const c=byChain.get(route.chain), r=c?.roles.get(route.role), other=byChain.get(route.peer);
    if (route.company) return companyView(route.company);
    if (route.coverage) return coverage(route.coverage);
    if (c && other && c!==other) {
      const ids=shared(c,other);
      return `${toolbarChain(c)}<h2>${escape(c.name)} × ${escape(other.name)}</h2><p>兩條鏈共同列入 ${ids.length} 家企業。</p>${companyList(ids)}`;
    }
    if (r) return roleView(c,r,route.sub);
    return c?chainView(c):overview(route.topics==='ai');
  }
  function showDetail(k=selected) {
    if (!graph) return;
    if (k && k!==selected) selectNode(k);
    const route=graph.nodes.get(k)?.route || Object.fromEntries(params);
    const name=graph.nodes.get(k)?.name || graph.title;
    dialog.classList.add('vc-dialog');
    dialog.innerHTML=`<div class="sector-detail-header"><strong>${escape(name)}</strong><button type="button" data-sector-close aria-label="關閉細部關係">×</button></div><nav class="vc-pills">${actions(route)}</nav><div class="vc-detail">${fullDetail(route)}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
  }
  function closeDetail() {if (dialog.open && dialog.classList.contains('vc-dialog')) dialog.close();}
  dialog.addEventListener('close',()=>dialog.classList.remove('vc-dialog'));
  function chipList(ids) {
    return ids.slice(0,8).map(id=>link((hasCode(id)?id+' ':'')+(companies[id]?.[0]||directory.get(id)?.name),{company:id})).join('');
  }
  function updateSide() {
    const n=graph.nodes.get(selected), route=n?.route||Object.fromEntries(params);
    const c=byChain.get(route.chain);
    const location=root.querySelector('.vc-location');
    location.textContent=graph.identity==='overview'||graph.identity==='topics'?'':graph.title;
    bubble.hidden=!n;
    if (n) bubble.querySelector('strong').textContent=n.name;
    if (graph.network) {side.innerHTML=networkDetail(n);return;}
    if (params.has('coverage') && !n) {
      side.innerHTML=coverage(params.get('coverage'));return;
    }
    if (!n && !c) {side.innerHTML=overview(graph.identity==='topics');return;}
    const name=n?.name||graph.title;
    const companyRoles=route.company?positions.get(route.company)||[]:null;
    const summary=companyRoles?new Set(companyRoles.map(p=>p.chain)).size+' 條產業鏈與題材 · '+companyRoles.length+' 個位置':
      n?n.caption+' · '+number(n.amount)+' '+n.unit:graph.summary;
    const extra=n?.detail;
    const title=n?.kind==='company'&&hasCode(route.company)?route.company+' '+name:name;
    const members=n?.members || [...(c?.members||[])];
    const relations=n?graph.flows.filter(e=>e.from.includes(n.key)||e.to.includes(n.key)):[];
    const connected=relations.map(e=>{
      const outward=e.from.includes(n.key), peers=(outward?e.to:e.from).map(k=>graph.nodes.get(k));
      const names=peers.map(p=>`<button type="button" data-vc-pick="${escape(p.key)}">${escape(p.name)}</button>`).join('');
      return `<li><small>${escape(e.label)} ${outward?'→':'←'}</small><div class="vc-pills">${names}</div></li>`;
    }).join('');
    const origin=c?chainSources(c,c.roles.get(route.role)):route.company?companySources(route.company):'';
    const peers=c&&!n?chains.filter(x=>x!==c).map(x=>[x,shared(c,x).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]):[];
    side.innerHTML=`<div class="paneltop"><small>${escape(n?.kind==='company'?'公司產業位置':'產業價值鏈')}</small><h2>${escape(title)}</h2><p>${escape(summary)}</p>${extra?'<p class="vc-muted">'+escape(extra)+'</p>':''}</div>
      <nav class="vc-pills">${actions(route)}<button type="button" data-vc-detail>查看完整細節</button>${route.company?quoteButton(route.company):''}</nav>
      ${members.length&&n?.kind!=='company'?`<h3>收錄企業</h3><div class="vc-pills">${chipList(members)}</div>`:''}
      ${connected?`<h3>地圖連線</h3><ul class="vc-list">${connected}</ul>`:''}
      ${c && (!n || n.kind==='chain')?relatedTopics(c):''}
      ${route.company?supplyDetails(disclosures.filter(d=>d.from===route.company||d.to===route.company)):c && (!n || n.kind==='chain')?supplyDetails(disclosures.filter(d=>d.chain===c.id)):''}
      ${peers.length?`<details class="vc-peer"><summary>跨產業共同企業（${peers.length} 條鏈）</summary><div class="vc-pills">${peers.map(([x,n])=>link(x.name+' · '+n+' 家',{chain:c.id,peer:x.id})).join('')}</div></details>`:''}
      ${n?.kind==='company'&&!positions.has(route.company)?'<p>站內有這檔股票的行情，本次來源尚未列出所屬環節。</p>':''}
      ${origin?'<p class="vc-foot">'+origin+'</p>':''}`;
  }
  function selectNode(k,reveal=false) {
    if (!graph?.nodes.has(k)) return;
    native.showSide();
    const n=graph.nodes.get(k);
    if (selected!==k) {
      selected=k;
      if (graph.identity.startsWith('chain:')) params=new URLSearchParams(n.route);
      else if (graph.identity.startsWith('products:')) {
        params=new URLSearchParams(n.route);params.set('products','1');
      } else params.set('focus',k);
      history.replaceState(history.state,'',urlFor(params));
      surface.highlight(k);updateSide();
    }
    if (reveal) native.frame(surface.element(k),false);
  }
  function render(next) {
    closeDetail();native.showSide();
    query='';input.value='';limit=36;drawSearch();params=new URLSearchParams(next);
    graph=params.has('network')?networks.project(params.get('network')):projectMap(params,data);
    const nav=root.querySelector('.vc-network-nav');
    for (const tab of nav.children) {
      if (tab.dataset.networkTab===graph.network) {
        tab.setAttribute('aria-current','page');
        if (tab.offsetLeft<nav.scrollLeft || tab.offsetLeft+tab.offsetWidth>nav.scrollLeft+nav.clientWidth)
          nav.scrollLeft=tab.offsetLeft-(nav.clientWidth-tab.offsetWidth)/2;
      } else tab.removeAttribute('aria-current');
    }
    selected=graph.nodes.has(params.get('focus'))?params.get('focus'):graph.initial;
    const changed=surface.show(graph,selected);
    updateSide();native.frame(surface.element(selected),changed);
  }
  input.addEventListener('input',()=>{query=input.value;limit=36;drawSearch()});
  function handleAction(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const more=event.target.closest('[data-vc-more]');
    if (more) {limit+=60;drawSearch();return;}
    if (event.target.closest('[data-vc-detail]')) {showDetail();return;}
    const pick=event.target.closest('[data-vc-pick]');
    if (pick) {closeDetail();selectNode(pick.dataset.vcPick,true);return;}
    const quote=event.target.closest('[data-vc-quote]');
    if (quote) {closeDetail();native.showQuote(quote.dataset.vcQuote);return;}
    const a=event.target.closest('a[href^="#value-chain"]');
    if (a) {
      closeDetail();
      if (a.hash===location.hash) {event.preventDefault();render(new URLSearchParams(a.hash.split('?')[1]));}
    }
  }
  for (const host of [root,side,dialog,bubble]) host.addEventListener('click',handleAction);
  viewport.addEventListener('value-chain-detail',e=>showDetail(e.detail));
  viewport.addEventListener('value-chain-select',e=>selectNode(e.detail));
  return {render,layout:surface.layout,clear(){closeDetail();graph=null;selected='';surface.clear();bubble.hidden=true;side.replaceChildren();}};
}
