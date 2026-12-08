// Build product networks from the site's maintained classifications and company
// evidence. The order of cards within a band does not imply a supply link.
const aiBands = [
  ['晶片設計、材料與封裝', ['dc-eda','foundry','dc-advanced-packaging','dc-gpu','dc-hbm','ref-asic','ref-substrate']],
  ['伺服器、互連與機櫃', ['dc-air-cooling','liquid-cooling','dc-japan-liquid','dc-psu','dc-bbu','server','dc-chassis']],
  ['機房網路、電力與工程', ['ref-optical-transceivers','ref-network-equipment','dc-ups','dc-facility-cooling','dc-construction']],
  ['系統交付與雲端服務', ['dc-server-brands','dc-hyperscalers','dc-gpu-cloud','dc-korea-cloud']]
];
const defaultTopics = {
  semi:'asic', network:'optical-transceivers', energy:'solar', auto:'factory-automation',
  health:'cdmo-api', software:'it-si', electronics:'glass-fabric', industrial:'cnc',
  consumer:'ecommerce', finance:'banking', special:'analog-power', packaging:'substrate',
  'plastics-chemicals-materials':'petrochemical-products', 'pcb-value-chain':'glass-fabric'
};
const detailTopics = {
  'liquid-cooling':'liquid-cooling','dc-psu':'server-power','dc-bbu':'backup-battery',
  'nanya-electronic-materials':'glass-fabric','nanya-chemicals':'petrochemical-products',
  'ccl':'glass-fabric','tpex-pcb-glass':'glass-fabric','server':'server-cpu'
};
const shortNames = {
  'dc-eda':'電子設計自動化（EDA）', 'foundry':'晶圓代工',
  'dc-advanced-packaging':'AI 先進封裝','dc-gpu':'GPU 與運算加速器',
  'dc-hbm':'高頻寬記憶體（HBM）','dc-air-cooling':'伺服器氣冷',
  'liquid-cooling':'液冷冷板與 CDU','dc-japan-liquid':'日系液冷設備',
  'dc-bbu':'機櫃備援電池','dc-psu':'伺服器電源','server':'伺服器整機與機櫃',
  'dc-hyperscalers':'大型雲端平台','dc-gpu-cloud':'GPU 算力服務'
};
const peerPairs = [
  ['liquid-cooling','dc-japan-liquid','液冷迴路與冷卻液分配設備'],
  ['dram','dc-korea-memory','DRAM 記憶體產品']
];
const distinct = items=>[...new Set(items.filter(Boolean))];
const sourceUrls = values=>distinct(values).filter(href=>typeof href==='string' && /^https?:\/\/[^/\s]+/i.test(href));
const roleKey = (c,r)=>c.id+'/'+r.id;

export function createIndustryNetworks(native, byChain, companies, directory) {
  const navigation = native.families.map(([id,name])=>({id,name}));
  const groups = new Map(native.groups.map(g=>[g.id,g]));
  const families = new Map(native.families.map(f=>[f[0],f]));
  const cache = new Map();
  function nativeNode(g) {
    // Representatives carry individually verified domiciles. For other stocks
    // their listed market is known, so use market wording on the cards.
    const records = new Map();
    for (const co of native.members(g)) records.set(co.symbol,{...co,region:native.markets[co.market]||co.market});
    for (const rep of g.reps||[]) if (rep) records.set(rep.symbol,{...records.get(rep.symbol),...rep,
      region:native.markets[rep.country]||rep.country});
    const roster=[...records.values()];
    const ref=g.referenceKey||detailTopics[g.id];
    return {key:g.id,name:shortNames[g.id]||g.name,original:g.name,detail:g.role||g.products||'',
      products:g.products||'',roster,markets:distinct(roster.map(co=>co.region)),
      chain:ref && byChain.has('ai-'+ref)?'ai-'+ref:undefined,
      sources:sourceUrls([g.source,...(g.sources||[]).map(x=>x[1]),...(g.reps||[]).map(x=>x?.source)])};
  }
  function topicRole(c,r) {
    const ids=distinct(r.children?r.children.flatMap(l=>l.members):r.members||[]);
    const roster=ids.map(symbol=>({symbol,name:companies[symbol]?.[0]||directory.get(symbol)?.name||symbol,
      region:directory.has(symbol)||/^\d{4}$/.test(symbol)?'台灣':undefined}));
    return {key:roleKey(c,r),name:r.name,detail:c.name+' · '+r.stage,products:'',chain:c.id,role:r.id,
      roster,markets:distinct(roster.map(co=>co.region).concat(ids.some(x=>!/^\d{4}$/.test(x))?['海外']:[])),
      sources:sourceUrls([...(r.evidence||[]).map(x=>x[1]),c.source])};
  }
  function project(requested) {
    const [id,name,ids]=families.get(requested)||families.get('ai');
    if (cache.has(id)) return cache.get(id);
    const lanes=[], nodes=new Map(), flows=[], seen=new Set();
    function lane(label,items) {
      const row=[];
      for (const n of items) {
        if (!n || nodes.has(n.key)) continue;
        n.route={network:id,focus:n.key};nodes.set(n.key,n);row.push(n);
      }
      if (row.length) lanes.push({name:label,nodes:row});
    }
    function connect(from,to,label,kind='flow',source) {
      if (![...from,...to].every(k=>nodes.has(k)) || !from.length || !to.length) return;
      const signature=JSON.stringify([from,to,kind]);
      if (seen.has(signature)) return;
      seen.add(signature);flows.push({from,to,label,kind,source});
    }
    const membersOf=items=>distinct(items).filter(k=>groups.has(k)).map(k=>nativeNode(groups.get(k)));
    const c=byChain.get('ai-'+defaultTopics[id]);
    if (id==='ai') {
      const assigned=new Set(aiBands.flatMap(([,keys])=>keys));
      const extra=distinct(native.aiIds).filter(k=>!assigned.has(k)&&groups.has(k));
      aiBands.forEach(([label,keys],i)=>lane(label,membersOf([...keys,...extra.filter(k=>groups.get(k).dcStage===i)])));
      lane('延伸產品',membersOf(extra.filter(k=>!nodes.has(k))));
    } else {
      const nativeIds=distinct(ids).filter(k=>groups.has(k));
      lane('產品、技術與服務',membersOf(nativeIds.filter(k=>!k.startsWith('official-'))));
      lane('相關產業',membersOf(nativeIds.filter(k=>k.startsWith('official-'))));
      if (c) for(const s of c.stages) lane(c.name+' · '+s.name,s.roles.map(r=>topicRole(c,r)));
    }
    for (const [a,b,label] of native.edges) {
      if (nodes.has(a)&&nodes.has(b)) connect([a],[b],label,'flow',native.evidence(a,b));
    }
    for (const [a,b,label] of peerPairs) connect([a],[b],label,'peer');
    if (c) {
      for(const [from,to] of c.connections||[]) connect(from.map(k=>roleKey(c,{id:k})),to.map(k=>roleKey(c,{id:k})),
        '產品或製程流向','flow',c.source);
      const parent='ref-'+defaultTopics[id];
      if (nodes.has(parent)) for (const r of c.roles.values())
        connect([parent],[roleKey(c,r)],'題材收錄的產品或服務','member',c.source);
    }
    const graph={identity:'network:'+id,network:id,title:name,nodes,lanes,flows,
      summary:nodes.size+' 個環節 · '+flows.length+' 組關係',initial:'',related:c?.id};
    cache.set(id,graph);return graph;
  }
  return {navigation,project};
}
