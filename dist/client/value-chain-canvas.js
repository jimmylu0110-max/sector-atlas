// The stage order and membership in each graph come from the source snapshot.
const key = p => new URLSearchParams(p).toString();
const fmt = n => n.toLocaleString('zh-TW');
const unique = ids => [...new Set(ids)];
const idsOf = role => unique(role.children ? role.children.flatMap(x=>x.members) : role.members || []);
const group = (name, nodes) => ({name,nodes});
const flow = (from,to,label,kind='flow') => ({from,to,label,kind});

export function projectMap(params, data) {
  const {chains,byChain,positions,companies,directory,disclosures=[]} = data;
  const c = byChain.get(params.get('chain')), role = c?.roles.get(params.get('role'));
  const other = byChain.get(params.get('peer')), id = params.get('company');
  const modelImage = name => /晶圓|半導體$|光罩/.test(name) ? 'wafer.svg' : /IC設計|處理器|系統單晶片|IC模組/.test(name) ? 'soc.svg' : '';
  const node = (route,name,kind,members,caption,detail,amount=members.length,unit='家企業') => ({
    key:key(route),route,name,kind,members,caption,detail,amount,unit,image:modelImage(name)
  });
  const chainNode = x => node({chain:x.id},x.name,'chain',[...x.members],x.roles.size+' 個環節',x.stages.map(s=>s.name).join(' ／ '));
  const roleNode = (x,r) => {
    const members=idsOf(r), target=byChain.get(r.target || r.relatedChain);
    const detail=r.group || (r.children ? r.children.length+' 個產品細項' : target ? '連至'+target.name : x.name);
    const roster=!!(r.members||r.children);
    return node({chain:x.id,role:r.id},r.name,'role',members,r.stage,detail,
      roster?members.length:target?1:'—',roster?'家企業':target?'條延伸鏈':'企業未列');
  };
  const productNode = (x,r,l) => node({chain:x.id,role:r.id,sub:l.id},l.name,'product',l.members,r.name,x.name);
  function makeGraph(identity,title,lanes,flows,initial,summary) {
    return {identity,title,lanes,flows,initial,summary,nodes:new Map(lanes.flatMap(l=>l.nodes.map(n=>[n.key,n])))};
  }
  if (id && (companies[id] || directory.has(id))) {
    const entries=positions.get(id)||[], parts=new Map(), label=companies[id]?.[0] || directory.get(id).name;
    const company=node({company:id},label,'company',[id],/^\d{4}$/.test(id)?id:'海外企業',companies[id]?.[1]||'站內股票',entries.length,'個位置');
    for (const p of entries) {
      if (!parts.has(p.chain)) parts.set(p.chain,[]);
      parts.get(p.chain).push(p);
    }
    const lanes=[group('公司',[company])], flows=[];
    for (const [cid,items] of parts) {
      const chain=byChain.get(cid), parent=chainNode(chain), children=[];
      for (const p of items) {
        const r=chain.roles.get(p.role), l=r.children?.find(x=>x.id===p.sub);
        const n=l?productNode(chain,r,l):roleNode(chain,r);
        children.push(n);
        flows.push(flow([parent.key],[n.key],'所屬環節','member'));
      }
      lanes.push(group(chain.name,[parent,...children]));
      flows.push(flow([company.key],[parent.key],'公司歸屬','member'));
    }
    const partners=new Map();
    for (const d of disclosures.filter(d=>d.from===id || d.to===id)) {
      const peer=d.from===id?d.to:d.from;
      if (!companies[peer]) continue;
      const partner=node({company:peer},companies[peer][0],'company',[peer],companies[peer][1],d.product,1,'家公司');
      partners.set(peer,partner);
      flows.push(flow([d.from===id?company.key:partner.key],[d.to===id?company.key:partner.key],d.product+' · 公告供應'));
    }
    if (partners.size) lanes.splice(1,0,group('公司公告的供應關係',[...partners.values()]));
    return makeGraph('company:'+id,label,lanes,flows,company.key,parts.size+' 條產業鏈 · '+entries.length+' 個位置');
  }
  if (c && other && other!==c) {
    const a=chainNode(c), b=chainNode(other), ids=[...c.members].filter(id=>other.members.has(id));
    const overlap=node({chain:c.id,peer:other.id},'共同企業','peer',ids,'共同收錄',c.name+' × '+other.name);
    return makeGraph('peer:'+overlap.key,c.name+' × '+other.name,[group('產業鏈',[a,b]),group('共同收錄',[overlap])],
      [a,b].map(n=>flow([n.key],[overlap.key],'共同收錄','member')),overlap.key,fmt(ids.length)+' 家共同企業');
  }
  if (c && role?.children && (params.get('products')==='1' || role.children.some(l=>l.id===params.get('sub')))) {
    const root=roleNode(c,role), children=role.children.map(l=>productNode(c,role,l));
    const selected=children.find(n=>n.route.sub===params.get('sub')) || root;
    return makeGraph('products:'+root.key,role.name,[group(role.stage,[root]),group('產品細項',children)],
      children.map(n=>flow([root.key],[n.key],'產品細分','member')),selected.key,c.name+' · '+children.length+' 個產品細項');
  }
  if (c) {
    const lanes=c.stages.map(s=>group(s.name,s.roles.map(r=>roleNode(c,r))));
    const roleKey=id=>key({chain:c.id,role:id});
    const flows=[['connections',c.topic?'產品或製程流向':'圖上連線'],['inputs','產品投入']].flatMap(([type,label])=>
      (c[type]||[]).map(([from,to])=>flow(from.map(roleKey),to.map(roleKey),label)));
    const graph=makeGraph('chain:'+c.id,c.name,lanes,flows,role?roleKey(role.id):'',c.roles.size+' 個環節 · '+fmt(c.members.size)+' 家具名企業');
    graph.stagePath=c.stages.length>1 && c.stages.every(s=>/^[上中下]游/.test(s.name));
    return graph;
  }
  const onlyTopics=params.get('topics')==='ai';
  const visible=onlyTopics?chains.filter(x=>x.topic):chains;
  const shown=new Set(visible.map(x=>x.id)), refs=new Map();
  for (const x of visible) for (const r of x.roles.values()) {
    const to=r.target||r.relatedChain;
    if (!shown.has(to) || x.id===to) continue;
    const a=key({chain:x.id}), b=key({chain:to}), pair=a+'|'+b;
    if (!refs.has(pair)) refs.set(pair,flow([a],[b],r.name+' · 延伸產業鏈','reference'));
  }
  const lanes=new Map();
  for (const x of visible) {
    const lane=x.topic?(onlyTopics?x.family:'AI 智慧產業地圖參考題材'):'櫃買中心產業價值鏈';
    if (!lanes.has(lane)) lanes.set(lane,[]);
    lanes.get(lane).push(chainNode(x));
    if (x.topic && shown.has(x.parent)) {
      const parent=key({chain:x.parent}), child=key({chain:x.id});
      refs.set(parent+'|'+child,flow([parent],[child],'延伸題材','reference'));
    }
  }
  return makeGraph(onlyTopics?'topics':'overview',onlyTopics?'參考站題材':'全部產業鏈',
    [...lanes].map(([name,nodes])=>group(name,nodes)),[...refs.values()],'',visible.length+(onlyTopics?' 個題材':' 條產業鏈與題材'));
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#41bfa2','#63a7da','#ac8ad2','#dba45e'];
function cardMarkup(n,x,i,companies,top) {
  const reps=n.members.slice(0,3).map(id=>companies[id]?.[0]).filter(Boolean).join(' · ');
  const middle=n.image ? '<img class="mini-model vc-model" src="/product-assets/'+n.image+'" alt="" draggable="false">' :
    '<span class="vc-card-caption">'+esc(n.detail)+'</span>';
  return '<button type="button" class="chaincard" data-vc-node="'+esc(n.key)+'" aria-pressed="false" style="top:'+top+'px;--col:'+x+';--accent:'+colors[i%4]+';--lift:0px">'+
    '<span class="cardtop"><b>'+esc(n.name)+'</b></span><span class="node-body">'+middle+
    '<span class="node-score"><strong>'+fmt(n.amount)+'</strong><small>'+esc(n.unit)+'</small></span></span>'+
    '<span class="node-reps">'+(reps?'<small>收錄</small>'+esc(reps):esc(n.detail))+'</span><span class="node-meta">'+esc(n.caption)+'</span></button>';
}

function networkCard(n,x,top) {
  const market=n.markets.length?n.markets.join('／'):'產業環節';
  return '<button type="button" class="vc-network-node" data-vc-node="'+esc(n.key)+'" aria-pressed="false" style="top:'+top+'px;left:'+x+'px">'+
    '<small>'+esc(market)+'</small><b>'+esc(n.name)+'</b></button>';
}

export function createMapSurface(map, companies, onClick) {
  const surface=document.createElement('div');
  surface.className='vc-map-surface';
  surface.innerHTML='<svg class="vc-map-links" aria-hidden="true"></svg><div class="vc-map-lanes"></div><div class="vc-map-cards" role="group" aria-label="產業地圖板塊"></div>';
  map.append(surface);
  const [svg,lanes,cards]=surface.children;
  let graph,selection='',width=0,cols=0,elements=new Map(),edgeElements=[],lastSelection;
  const matching=(rect,other)=>Math.abs(rect.y-other.y)<4;
  function anchor(r,t,out) {
    if (matching(r,t)) return {x:r.x+(t.x>=r.x?1:-1)*r.w/2,y:r.y};
    return {x:r.x,y:r.y+(t.y>r.y?1:t.y<r.y?-1:out?1:-1)*r.h/2};
  }
  function path(a,b) {
    if (Math.abs(a.y-b.y)<1) return 'M'+a.x+' '+a.y+' L'+b.x+' '+b.y;
    const mid=(a.y+b.y)/2;
    return 'M'+a.x+' '+a.y+' C'+a.x+' '+mid+' '+b.x+' '+mid+' '+b.x+' '+b.y;
  }
  function paintEdges() {
    const box=new Map([...elements].map(([k,e])=>[k,{x:e.offsetLeft+e.offsetWidth/2,y:e.offsetTop+e.offsetHeight/2,w:e.offsetWidth,h:e.offsetHeight}]));
    const center=items=>({x:items.reduce((s,p)=>s+p.x,0)/items.length,y:items.reduce((s,p)=>s+p.y,0)/items.length});
    const groups=graph.flows.map((edge,i)=>{
      const src=edge.from.map(k=>box.get(k)), dst=edge.to.map(k=>box.get(k));
      const start=center(src), end=center(dst), mid={x:(start.x+end.x)/2,y:(start.y+end.y)/2};
      const makePath=(a,b,arrow)=>'<path d="'+path(a,b)+'"'+(arrow&&(!graph.network||edge.kind==='flow')?' marker-end="url(#vc-arrow)"':'')+'/>';
      let paths;
      if (src.length>1 && dst.length>1) {
        // The source connects two sets. A junction keeps the group intact.
        paths=src.map(r=>makePath(anchor(r,mid,true),mid,false)).join('')+dst.map(r=>makePath(mid,anchor(r,mid,false),true)).join('')+
          '<circle cx="'+mid.x+'" cy="'+mid.y+'" r="3"/>';
      } else paths=src.flatMap(a=>dst.map(b=>{
        if (graph.network && matching(a,b) && Math.abs(a.x-b.x)>a.w*1.55) {
          // Long links use the gap below a band rather than crossing other cards.
          const direction=Math.sign(b.x-a.x), x=a.x+22*direction, end=b.x-22*direction;
          const y=a.y+a.h/2, bend=y+20+i%3*5;
          return '<path d="M'+x+' '+y+' C'+x+' '+bend+' '+end+' '+bend+' '+end+' '+y+'"'+
            (edge.kind==='flow'?' marker-end="url(#vc-arrow)"':'')+'/>';
        }
        return makePath(anchor(a,b,true),anchor(b,a,false),true);
      })).join('');
      return '<g data-vc-edge="'+i+'" class="vc-edge '+edge.kind+'"><title>'+esc(edge.label)+'</title>'+paths+
        '<text x="'+mid.x+'" y="'+(mid.y-6)+'" text-anchor="middle">'+esc(edge.label)+'</text></g>';
    });
    const marker=(id,color)=>'<marker id="'+id+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:'+color+';stroke:none"/></marker>';
    svg.innerHTML='<defs>'+marker('vc-arrow','context-stroke')+(graph.network?marker('vc-net-in','var(--accent,#31af8b)')+marker('vc-net-out','#c78628'):'')+'</defs>'+groups.join('');
    edgeElements=[...svg.querySelectorAll('[data-vc-edge]')];
  }
  function highlight(key,force=false) {
    selection=key||'';
    if (!force && lastSelection===selection) return;
    lastSelection=selection;
    const near=new Set([selection]);
    graph.flows.forEach((edge,i)=>{
      const hot=edge.from.includes(selection)||edge.to.includes(selection);
      if (hot) [...edge.from,...edge.to].forEach(k=>near.add(k));
      edgeElements[i]?.classList.toggle('hot',hot);
      if (graph.network) {
        edgeElements[i]?.classList.toggle('incoming',hot&&edge.to.includes(selection));
        edgeElements[i]?.classList.toggle('outgoing',hot&&edge.from.includes(selection));
      }
    });
    svg.classList.toggle('has-selection',!!selection);
    for (const [k,el] of elements) {
      el.classList.toggle('selected',k===selection);
      el.classList.toggle('dim',!!selection && (graph.network||near.size>1) && !near.has(k));
      el.setAttribute('aria-pressed',String(k===selection));
    }
  }
  function layout(force=false) {
    if (!graph || !map.parentElement.clientWidth) return;
    const network=!!graph.network;
    const maxLane=network?Math.max(1,...graph.lanes.map(l=>l.nodes.length)):0;
    const netCols=network?(graph.network==='ai'?maxLane:Math.min(8,maxLane)):0;
    if (network) map.style.setProperty('--vc-network-width',(netCols*176+28)+'px');
    const w=map.clientWidth, columns=network?netCols:w<720?2:w<900?3:4;
    if (!force && width===w && cols===columns) return;
    width=w;cols=columns;
    surface.style.setProperty('--vc-cols',columns);
    let y=network?10:12, markup='',bands='',index=0;
    for (const [laneIndex,lane] of graph.lanes.entries()) {
      if (network) {
        const cells=Math.min(columns,lane.nodes.length), spacing=Math.min(225,(w-28)/cells);
        bands+='<div class="vc-network-band" style="top:'+y+'px"><span>'+esc(lane.name)+'</span></div>';
        lane.nodes.forEach((n,i)=>{markup+=networkCard(n,Math.round(14+(i%columns)*spacing),y+25+Math.floor(i/columns)*77);});
        y+=Math.ceil(lane.nodes.length/columns)*77+32;continue;
      }
      const span=Math.ceil(lane.nodes.length/columns)*172+22;
      if(graph.stagePath && laneIndex<graph.lanes.length-1) bands+='<div class="vc-stage-rail" style="top:'+y+'px;height:'+span+'px" title="產業階段"></div>';
      bands+='<div class="lane" style="top:'+y+'px"><span>'+esc(lane.name)+'</span></div>';
      lane.nodes.forEach((n,i)=>{
        const top=y+28+Math.floor(i/columns)*172;
        markup+=cardMarkup(n,i%columns,index++,companies,top);
      });
      y+=span;
    }
    const h=Math.max(220,y);
    map.style.setProperty('--vc-height',h+'px');
    lanes.innerHTML=bands;cards.innerHTML=markup;
    elements=new Map([...cards.children].map(e=>[e.dataset.vcNode,e]));
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    paintEdges();highlight(selection,true);
  }
  cards.addEventListener('click',event=>{
    const hit=event.target.closest('[data-vc-node]');
    if (hit) onClick(hit.dataset.vcNode);
  });
  return {
    show(g,sel) {
      const changed=g.identity!==graph?.identity;graph=g;selection=sel||'';
      map.classList.toggle('vc-industry-network',!!g.network);
      document.body.classList.toggle('vc-network-active',!!g.network);
      if (!g.network) map.style.removeProperty('--vc-network-width');
      layout(changed);highlight(selection);return changed;
    },
    layout,highlight,element:k=>elements.get(k),
    clear(){graph=null;width=cols=0;selection='';lastSelection=undefined;elements.clear();edgeElements=[];cards.replaceChildren();lanes.replaceChildren();svg.replaceChildren();map.style.removeProperty('--vc-height');map.style.removeProperty('--vc-network-width');map.classList.remove('vc-industry-network');document.body.classList.remove('vc-network-active');}
  };
}
