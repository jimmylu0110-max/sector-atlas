const sourceHome = 'https://ic.tpex.org.tw/index.php';
const sourceChain = id => 'https://ic.tpex.org.tw/introduce.php?ic=' + encodeURIComponent(id);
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

export async function createValueChainView(root, siteDirectory, openQuote) {
  const response = await fetch('/value-chain-data.json?v=6418edc8e052');
  if (!response.ok) throw new Error('industry data ' + response.status);
  const {chains, companies, asOf} = await response.json();
  const byChain = new Map(chains.map(c => [c.id, c]));
  const positions = new Map();
  const searchItems = [];
  const addSearch = (label, detail, route, terms) => searchItems.push({label, detail, route, key:cleanQuery(terms)});
  for (const c of chains) {
    c.roles = new Map();
    c.members = new Set();
    addSearch(c.name, '產業鏈', {chain:c.id}, c.name);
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
  const directory = siteDirectory || new Map();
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
  searchItems.unshift(...companyEntries);
  const primaryCount = Object.keys(companies).filter(hasCode).length;
  const foreignCount = Object.keys(companies).length - primaryCount;
  let query = '';
  let limit = 36;
  let routeKey = '';
  let routeInitialized = false;
  root.innerHTML = `<div class="vc-toolbar"><a href="#value-chain" class="vc-home">全部產業鏈</a><label class="vc-search"><span>搜尋地圖</span><input type="search" autocomplete="off" placeholder="股票代號、公司或產品" aria-label="搜尋股票代號、公司或產品"></label></div><div class="vc-results" hidden></div><div class="vc-page"></div>`;
  const input = root.querySelector('input');
  const searchResults = root.querySelector('.vc-results');
  const page = root.querySelector('.vc-page');

  function drawSearch() {
    const q = cleanQuery(query);
    searchResults.hidden = !q;
    page.hidden = !!q;
    if (!q) { searchResults.replaceChildren(); return; }
    const matches = searchItems.filter(row => row.key.includes(q));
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
  function overview() {
    const cards = chains.map(c => `<a class="vc-card" href="${urlFor({chain:c.id})}"><strong>${escape(c.name)}</strong><small>${c.roles.size} 個環節 · ${number(c.members.size)} 家企業</small></a>`).join('');
    return `<h2>產業價值鏈地圖</h2><p class="vc-muted">${chains.length} 條產業鏈 · ${number(primaryCount)} 個台灣市場代號 · ${number(foreignCount)} 個海外企業名稱</p><div class="vc-catalog">${cards}</div><p class="vc-foot">${link('比對站內台股名單', {coverage:'site'})} · ${sourceLink('櫃買中心產業價值鏈資訊平台',sourceHome)} · 擷取於 ${escape(asOf)}</p>`;
  }
  function toolbarChain(c) {
    return `<div class="vc-breadcrumb">${link('全部產業鏈',{})}<span>›</span>${link(c.name,{chain:c.id})}</div>`;
  }
  function roleLink(c,id) {
    return link(c.roles.get(id).name,{chain:c.id,role:id});
  }
  function renderConnections(c, id) {
    const rows = [];
    for (const [key, label] of [['connections','圖上連線'],['inputs','產品投入']]) {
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
    return `${toolbarChain(c)}<h2>${escape(c.name)}</h2><p class="vc-muted">${c.roles.size} 個環節 · ${number(c.members.size)} 家具名企業 · ${sourceLink('查看來源',sourceChain(c.id))}</p>${stageLine}<div class="vc-stages">${stages}</div>${renderConnections(c)}${peers}`;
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
    return `${toolbarChain(c)}<p class="vc-muted">${escape(r.stage)}${r.group?' · '+escape(r.group):''}</p><h2>${escape(r.name)}</h2>${targetLink}${children}${hasRoster?'<h3>'+escape(selected?.name || '所屬企業')+' · '+new Set(ids).size+' 家</h3>':''}${roster}${renderConnections(c,r.id)}${adjacent}<p class="vc-foot">${sourceLink('櫃買中心分類與名單',sourceChain(c.id))}</p>`;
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
    return `<div class="vc-breadcrumb">${link('全部產業鏈',{})}</div><h2>${escape(name)} ${hasCode(id)?'<small>'+escape(id)+'</small>':''}</h2><p class="vc-muted">${escape(row?.[1] || '站內股票')} · ${grouped.size} 條產業鏈 · ${total} 個位置</p>${quoteButton(id)}${sections || '<p>這個代號在站內行情名單中，本次來源名單尚未列出所屬環節。</p>'}<p class="vc-foot">${hasCode(id)?sourceLink('官方個體公司所屬產業鏈','https://ic.tpex.org.tw/company_chain.php?stk_code='+encodeURIComponent(id)):sourceLink('分類來源',sourceHome)}</p>`;
  }
  function coverage(mode) {
    const useSite = mode !== 'map';
    const rows = useSite ? siteOnly.map(id=>link(id+' '+directory.get(id).name,{company:id})).join('') : companyList(mapOnly);
    return `<div class="vc-breadcrumb">${link('全部產業鏈',{})}</div><h2>站內台股名單比對</h2><p>站內 ${number(directory.size)} 個代號，與來源相符 ${number(directory.size-siteOnly.length)} 個。</p><nav class="vc-pills">${link('僅站內有收錄 · '+siteOnly.length,{coverage:'site'},useSite?'vc-selected':'')}${link('僅來源有收錄 · '+mapOnly.length,{coverage:'map'},useSite?'':'vc-selected')}</nav><h3>${useSite?'站內有行情、來源未列的代號':'來源有分類、站內行情名單未列的代號'}</h3><div class="${useSite?'vc-pills':''}">${rows}</div>`;
  }
  function render(params) {
    const nextKey = params.toString();
    if (routeInitialized && nextKey===routeKey && !query) return;
    routeInitialized=true;routeKey=nextKey;query='';input.value='';limit=36;drawSearch();
    const id = params.get('company'), c = byChain.get(params.get('chain'));
    const r = c?.roles.get(params.get('role')), other = byChain.get(params.get('peer'));
    if (id) page.innerHTML=companyView(id);
    else if (params.has('coverage')) page.innerHTML=coverage(params.get('coverage'));
    else if (c && other && other!==c) {
      const ids=shared(c,other);
      page.innerHTML=`${toolbarChain(c)}<h2>${escape(c.name)} × ${escape(other.name)}</h2><p>兩條鏈共同列入 ${ids.length} 家企業。</p>${companyList(ids)}`;
    } else if (r) page.innerHTML=roleView(c,r,params.get('sub'));
    else page.innerHTML=c?chainView(c):overview();
  }
  input.addEventListener('input',()=>{query=input.value;limit=36;drawSearch()});
  root.addEventListener('click',event=>{
    const more=event.target.closest('[data-vc-more]');
    if (more) {limit+=60;drawSearch();return;}
    const quote=event.target.closest('[data-vc-quote]');
    if (quote) {openQuote(quote.dataset.vcQuote);return;}
    const a=event.target.closest('a[href^="#value-chain"]');
    if (a && a.hash===location.hash && !event.ctrlKey && !event.metaKey) render(new URLSearchParams(a.hash.split('?')[1]));
  });
  return render;
}
