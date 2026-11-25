import * as T from './vendor/three.module.js';
import { SVGRenderer } from './vendor/SVGRenderer.js';
export function mountModel(host,id,options={}){
 let renderer,software=false;try{if(options.thumbnail)throw Error("thumbnail");renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2))}catch{renderer=new SVGRenderer();renderer.setQuality('low');software=true}host.append(renderer.domElement);renderer.domElement.classList.add('model-surface');
 const applyTheme=()=>{renderer.setClearColor(new T.Color(getComputedStyle(host).getPropertyValue('--card').trim()||'#d1dbe5'),software?1:0)};applyTheme();
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,100),root=new T.Group();scene.add(root);camera.position.set(0,3.4,7.5);camera.lookAt(0,.3,0);
 scene.add(new T.HemisphereLight(0xeaffff,0x394152,3));const light=new T.DirectionalLight(0xffffff,4);light.position.set(3,6,4);scene.add(light);const rim=new T.DirectionalLight(0x75baff,3);rim.position.set(-4,2,-3);scene.add(rim);
 const parts=[];let selected=null,explode=false,rotation=.35,pitch=0,scale=1,disposed=false,highlightedLink=options.highlightLink||null;
 const mat=(c,metal=.45)=>software?new T.MeshLambertMaterial({color:c}):new T.MeshStandardMaterial({color:c,metalness:metal,roughness:.34});
 function add(geo,color,pos,label,desc,link=null){const m=new T.Mesh(geo,mat(color));m.position.set(...pos);m.userData={label,desc,link,base:m.position.clone(),offset:parts.length*.065};root.add(m);parts.push(m);return m}
 const box=(w,h,d,c,p,l,t,link)=>add(new T.BoxGeometry(w,h,d),c,p,l,t,link);
 const cyl=(r,h,c,p,l,t,link)=>add(new T.CylinderGeometry(r,r,h,r<.1?8:40),c,p,l,t,link);
 const chip=(x,y,z,w=1)=>box(w,.2,w,0x393c49,[x,y,z],'晶粒','電路製作在矽晶粒上；此模型僅呈現結構，不代表特定公司尺寸。');
 if(id==='atlas-rack'){
  camera.position.set(0,1.2,11.8);camera.lookAt(0,0,0);
  box(4.4,4.9,2.3,0x263443,[0,0,0],'AI伺服器機櫃','整合運算、記憶體、互聯、供電與散熱；點選前方面板可進入對應板塊。','server');
  box(3.9,.7,.18,0x526e93,[0,1.65,1.2],'GPU／ASIC運算托盤','加速器與處理器決定主要算力，點擊前往晶片設計板塊。','design');
  for(const x of [-1.25,-.42,.42,1.25])box(.62,.34,.12,0x8799c1,[x,1.65,1.31],'GPU模組','高功耗運算模組帶動HBM、載板、電源與液冷需求。','design');
  box(3.9,.62,.18,0x755a91,[0,.82,1.2],'HBM記憶體托盤','高頻寬記憶體靠近運算晶片，點擊前往記憶體／儲存。','memory');
  for(let x=-1.45;x<=1.45;x+=.58)box(.38,.3,.12,0xa897ca,[x,.82,1.31],'HBM堆疊','記憶體頻寬與容量影響AI運算效率。','memory');
  box(3.9,.58,.18,0x236357,[0,.05,1.2],'主機板／IC載板','承接晶片與系統訊號，點擊前往PCB／IC載板。','pcb');
  box(3.9,.58,.18,0x376d82,[0,-.69,1.2],'高速網路交換托盤','交換器、光模組與AEC組織機櫃內外資料流。','network');
  for(let x=-1.5;x<=1.5;x+=.5)box(.32,.14,.08,0x65b9bd,[x,-.69,1.31],'高速連接埠','800G／1.6T連接埠與光電互聯。','network');
  box(3.9,.58,.18,0xb97945,[0,-1.42,1.2],'液冷CDU／冷板迴路','把GPU與CPU熱量帶到機櫃或機房換熱系統。','thermal');
  cyl(.13,.45,0x57a4ed,[-1.25,-1.42,1.34],'冷卻液入口','冷卻液進入機櫃分歧管。','thermal');
  cyl(.13,.45,0xe87c62,[1.25,-1.42,1.34],'冷卻液出口','吸熱後冷卻液回到CDU換熱。','thermal');
  box(3.9,.58,.18,0x6b7680,[0,-2.14,1.2],'電源架／BBU','將資料中心電力轉換並提供備援，點擊前往電力／機房基建。','power');
 }else if(['materials','optmat','foundry'].includes(id)){
  cyl(1.9,.07,0x455890,[0,0,0],'晶圓基板','圓盤提供製程基底；材料依產品可為矽或化合物半導體。');
  for(let x=-1.5;x<=1.5;x+=.35)for(let z=-1.5;z<=1.5;z+=.35)if(x*x+z*z<2.95)box(.31,.015,.31,0x86a5c4,[x,.045,z],'晶粒區','切割道分隔晶粒。排列與尺寸為示意。');
 }else if(['memory','packaging','design'].includes(id)){
  box(3.5,.15,2.5,0x215d53,[0,0,0],'封裝載板','連接晶片封裝與電路板。');box(3,.08,2,0xb89b55,[0,.15,0],'互連層','表示晶粒之間的互連結構，不代表特定封裝路線。');chip(0,.34,0,1.05);
  for(const x of [-1.03,1.03])for(const z of [-.58,.58])for(let i=0;i<7;i++)box(.58,.055,.53,i%2?0x526e93:0x97acc6,[x,.29+i*.075,z],'堆疊記憶體','多層記憶體晶粒以垂直互連整合；層數為示意。');
  for(let x=-1.3;x<1.5;x+=.3)for(let z=-.8;z<1;z+=.3)cyl(.035,.07,0xd0b774,[x,-.12,z],'焊接接點','封裝底部接點連接電路板。');
 }else if(['optics','network'].includes(id)){
  box(1.7,.48,3.6,0x9faab7,[0,0,0],'收發模組外殼','金屬外殼提供屏蔽與散熱。');box(1.45,.04,3.2,0x1d6455,[0,.29,0],'模組電路板','連接驅動、接收、控制與光電元件。');chip(0,.4,.1,.7);
  for(const x of [-.38,.38]){box(.5,.45,.7,0x26374b,[x,.25,1.9],'光纖端口','光訊號由端口進出；不同模組介面與配置不同。');const t=new T.Mesh(new T.TorusGeometry(.2,.06,10,24),mat(0x4edbd0));t.position.set(x,.25,2.28);root.add(t)}
  for(let x=-.65;x<.7;x+=.13)box(.06,.03,.45,0xd8b75a,[x,.3,-1.8],'電氣金手指','模組與主機間的電氣連接。');
 }else if(id==='thermal'){
  box(2.8,.28,2.4,0xb97945,[0,0,0],'冷板底座','貼合發熱元件，將熱量傳至冷卻液。');for(let x=-1.15;x<1.3;x+=.15)box(.055,.35,2,0xd79660,[x,.3,0],'微鰭片／流道','增加接觸面積，流阻與換熱能力必須平衡。');
  for(const x of [-1,1])cyl(.18,.55,x<0?0x57a4ed:0xe87c62,[x,.55,.85],x<0?'進水口':'出水口','冷卻液循環將熱量帶走；流向配置為示意。');
 }else if(['pcb','boardmat'].includes(id)){
  for(let i=0;i<5;i++)box(3.7,.055,2.5,i%2?0xc18a44:0x236357,[0,i*.18,0],i%2?'銅層':'介電層',i%2?'銅形成導電路徑。':'基材提供絕緣；介電特性影響訊號損耗。');chip(0,1,0);
 }else if(id==='equipment'){
  cyl(1.25,.7,0xaebac9,[0,0,0],'製程腔體','示意封閉腔體；沉積與蝕刻設備的實際結構依機型而異。');cyl(.9,.04,0x485b9c,[0,.4,0],'晶圓位置','晶圓置於載台進行製程。');cyl(1.2,.12,0x8393a4,[0,1.05,0],'上蓋','打開分層模式可觀察腔體與載台相對位置。');
 }else{
  for(let x=-1;x<=1;x+=2){box(1.65,3.6,1.5,0x3f4d60,[x,0,0],'機櫃','機櫃容納運算、儲存或電力設備，配置為示意。');for(let i=0;i<8;i++){box(1.45,.32,.12,0x81919e,[x,-1.5+i*.43,.81],'設備托盤','托盤可承載伺服器或其他設備；點公司查看相應產業角色。');for(let j=0;j<5;j++)box(.18,.12,.02,0x142630,[x-.52+j*.26,-1.5+i*.43,.89],'通風開孔','通風與熱管理影響設備運作。')}}
 }
 const applyHighlight=link=>{highlightedLink=link||null;for(const m of parts){const active=!!highlightedLink&&m.userData.link===highlightedLink;if(m.material.emissive)m.material.emissive.setHex(active?0xffbd54:0x000000);m.material.transparent=!active&&!!highlightedLink;m.material.opacity=(!active&&highlightedLink)?0.18:1}draw()};if(id==='atlas-rack')applyHighlight(highlightedLink);
 const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(new T.Vector3());root.position.sub(center);
 const ground=new T.GridHelper(8,24,0x658493,0x51616c);ground.position.y=-2.1;scene.add(ground);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),points=new Map();let baseline=null,start=null,moved=false;
 const canvas=renderer.domElement;canvas.setAttribute('tabindex',options.thumbnail?'-1':'0');canvas.setAttribute('aria-label','可旋轉立體結構模型；方向鍵旋轉，加減鍵縮放');canvas.style.touchAction='none';
 function measure(){const p=[...points.values()];return p.length<2?null:{d:Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y),a:Math.atan2(p[1].y-p[0].y,p[1].x-p[0].x),x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,s:scale,r:rotation,p:pitch}}
 const hit=(e)=>{const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const m=ray.intersectObjects(parts)[0]?.object;if(selected)selected.material.emissive.setHex(0);selected=m;if(m){m.material.emissive.setHex(0x244c47);host.parentElement.querySelector('.part-info').textContent=m.userData.label+'｜'+m.userData.desc;if(m.userData.link&&typeof options.onSelect==='function')options.onSelect(m.userData.link)}draw()};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});start={x:e.clientX,y:e.clientY};moved=false;if(points.size===2)baseline=measure()};
 canvas.onpointermove=e=>{const p=points.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)>5)moved=true;if(points.size===1){rotation+=dx*.01;pitch=Math.max(-1.3,Math.min(1.3,pitch+dy*.009))}else{const n=measure();scale=Math.max(.55,Math.min(2.5,baseline.s*n.d/Math.max(20,baseline.d)));rotation=baseline.r+(n.a-baseline.a)+(n.x-baseline.x)*.007;pitch=Math.max(-1.3,Math.min(1.3,baseline.p+(n.y-baseline.y)*.006))}draw()};
 canvas.onpointerup=e=>{if(!moved&&points.size===1)hit(e);points.delete(e.pointerId);if(points.size<2)baseline=null};canvas.onpointercancel=e=>{points.delete(e.pointerId);baseline=null};
 canvas.addEventListener('wheel',e=>{e.preventDefault();scale=Math.max(.55,Math.min(2.5,scale-e.deltaY*.001));draw()},{passive:false});canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key)){e.preventDefault();rotation+=(e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0);pitch+=(e.key==='ArrowUp'?-.1:e.key==='ArrowDown'?.1:0);scale=Math.max(.55,Math.min(2.5,scale+(e.key==='+'?.1:e.key==='-'?-.1:0)));draw()}};
 function draw(){if(disposed)return;root.rotation.set(pitch,rotation,0);root.scale.setScalar(scale);renderer.render(scene,camera)}
 let lastTheme=document.documentElement.dataset.theme;const themeObserver=new MutationObserver(()=>{const next=document.documentElement.dataset.theme;if(next===lastTheme)return;lastTheme=next;applyTheme();draw()});themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 let lastWidth=0,lastHeight=0;const resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h||(w===lastWidth&&h===lastHeight))return;lastWidth=w;lastHeight=h;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw()});resize.observe(host);
 if(host.closest('section').querySelector('[data-model-reset]'))host.closest('section').querySelector('[data-model-reset]').onclick=()=>{rotation=.35;pitch=0;scale=1;draw()};
 if(host.parentElement.querySelector('[data-model-explode]'))host.parentElement.querySelector('[data-model-explode]').onclick=e=>{explode=!explode;e.target.setAttribute('aria-pressed',explode);parts.forEach(m=>{m.position.copy(m.userData.base);if(explode)m.position.y+=m.userData.base.y*.6+.2});draw()};draw();
 let visible=true;const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting});io.observe(host);
 // Static SVG thumbnails avoid replacing every path during quote refresh.
 const timer=null;
 const cleanup=()=>{disposed=true;clearInterval(timer);io.disconnect();resize.disconnect();themeObserver.disconnect();scene.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose()});renderer.dispose?.();canvas.remove()};cleanup.setHighlight=applyHighlight;return cleanup;
}
