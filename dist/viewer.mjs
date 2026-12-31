import {labels,render,teeth} from './model.mjs';
import {makeRenderer} from './gpu.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const defaults=view=>({cx:0,cy:0,cz:0,span:1,detail:0,isolate:0,zoom:1,panX:0,panY:0,yaw:view?0:-.778,pitch:view?0:-.099,upper:view===1?1:0,lower:view===2?1:0,view});
const corrections={15:[-4,0],16:[-6,0],17:[-9,2],18:[-10,4],23:[5,-5],24:[21,-20],25:[29,-25],26:[28,-15],27:[27,-9],28:[6,3],33:[5,3],34:[13,10],35:[16,12],36:[22,12],37:[23,8],38:[11,-1]};
const scene=$('#scene'),viewer=$('#viewer');
let cnv=$('canvas');
let gpu;
try{gpu=makeRenderer(cnv)}catch(e){
 console.warn(e);
 const copy=cnv.cloneNode();cnv.replaceWith(copy);cnv=copy;
}
const ctx=gpu?null:cnv.getContext('2d');
let worker,job=false,next,serial=0,ids,requestedLens;
function present({width,height,serial:seq,pixels,ids:map}){
 if(seq!==serial)return;
 cnv.width=width;cnv.height=height;
 ctx.putImageData(new ImageData(pixels,width,height),0,0);ids=map
}
function submit(data){
 if(job){next=data;return}
 job=true;requestedLens=data.pose;worker.postMessage(data)
}
if(!gpu){
 try{
  worker=new Worker('./render-worker.mjs',{type:'module'});
  worker.onmessage=e=>{job=false;if(e.data.serial===serial)lastLens=requestedLens;present(e.data);if(next){let run=next;next=null;if(run.serial===serial)submit(run)}};
  worker.onerror=()=>{worker=null;draw()}
 }catch{}
}
const nodes=labels.map(l=>{
 const b=document.createElement('button');
 b.className='num';b.dataset.id=l.id;b.setAttribute('aria-label','Pieza '+l.id);b.textContent=l.id;
 $('#labels').append(b);return {...l,b}
});
let pose=defaults(0),anim,drag,raf,marks={},regions={};
let target=null,previous=null,lastLens=null,mask=0,paint=[103,174,255],targetPose=null;
const inspect=$('#inspect'), shortName=['','Incisivo central','Incisivo lateral','Canino','Primer premolar','Segundo premolar','Primer molar','Segundo molar','Tercer molar'];
const detailAngle=id=>({yaw:((id<20||id>40) ? .18 : -.18),pitch:(id<30?1:-1)*(id%10<=3?-.22:.37)});
let viewportTransition,finalBounds;
function setControls(active){
 const before=scene.getBoundingClientRect();
 viewportTransition?.cancel();finalBounds=null;
 document.body.classList.toggle('inspecting',active);
 for(const el of $$('.patient,aside,#legend,#dock,.tools,#labels,#exit'))el.inert=active;
 inspect.inert=!active;
 const after=scene.getBoundingClientRect();
 if(!reduce.matches&&Math.abs(before.height-after.height)>3){
  // Keep the original chart in place during the phone layout change.
  const dx=before.left-after.left+(before.width-after.width)/2;
  const dy=before.top-after.top+(before.height-after.height)/2;
  const ratio=Math.min(before.width/99,before.height/116)/Math.min(after.width/99,after.height/116);
  finalBounds=after;
  viewportTransition=scene.animate([
   {transform:'translate('+dx+'px,'+dy+'px) scale('+ratio+')'},
   {transform:'none'}
  ],{duration:active?590:460,easing:'cubic-bezier(.35,.01,.15,1)'});
  viewportTransition.onfinish=()=>{finalBounds=null;queue()}
 }
}
export function examine(id){
 if(!previous){
  previous={...camera};
  if(!viewer.classList.contains('big')&&window.scrollY>0)window.scrollTo(0,0);
  setControls(true)
 }
 if(target?.id===id&&camera.detail)return;
 target=labels.find(t=>t.id===id);
 const quadrant=Math.floor(id/10);
 $('#number').textContent=id;
 $('#designation').textContent=shortName[id%10];
 $('#location').textContent=['','Superior derecho','Superior izquierdo','Inferior izquierdo','Inferior derecho'][quadrant];
 let isolated=camera.isolate;
 mask=0;
 const angle=detailAngle(id);
 targetPose=angle;
 const [cx,cy,cz]=target.center,span=target.span;
 if(pose.detail<.01)Object.assign(pose,{cx,cy,cz,span});
 glide({...defaults(id<30?1:2),detail:1,isolate:isolated,cx,cy,cz,span,...angle},pose.detail>.98?400:720);
 $('#isolate').setAttribute('aria-pressed',!!isolated);
 $('#isolate span').textContent=isolated?'Ver arcada':'Aislar pieza';
}
export function surfacePreview(bits,rgb){
 const ink=rgb||[103,174,255];
 if(mask===bits&&paint.every((v,i)=>v===ink[i]))return;
 mask=bits;paint=ink;queue()
}
export function returnToChart(){
 if(!previous)return;
 let prior=previous;previous=null;mask=0;
 setControls(false);
 glide({...prior,cx:pose.cx,cy:pose.cy,cz:pose.cz,span:pose.span},580)
}
$('#isolate').onclick=()=>{
 const next=1-camera.isolate;
 $('#isolate').setAttribute('aria-pressed',!!next);
 $('#isolate span').textContent=next?'Ver arcada':'Aislar pieza';
 glide({...camera,isolate:next},440)
};
$('#align').onclick=()=>glide({...camera,...targetPose,zoom:1},510);
function regionAt(e){
 if(!target||!lastLens||anim)return 0;
 const {base,panX,panY,scale,yaw,pitch}=lastLens;
 const r=cnv.getBoundingClientRect(),u0=(e.clientX-r.left)/r.width,v0=(e.clientY-r.top)/r.height;
 const px=(u0-.5-panX)*cnv.width/scale,py=(v0-.5-panY)*cnv.height/scale;
 const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
 const {p,idx,region}=teeth.find(t=>t.id===target.id);
 const projected=new Float32Array(p.length/2);
 for(let i=0;i<p.length;i+=6){
  const x=p[i],y=p[i+1]-base,z=p[i+2]-14;
  projected[i/2]=x*ca+z*sa-px;
  projected[i/2+1]=y*cb+(x*sa-z*ca)*sb-py;
  projected[i/2+2]=(z*ca-x*sa)*cb+y*sb
 }
 let best=-Infinity,face=0;
 for(let i=0;i<idx.length;i+=3){
  let a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2],x=projected[a],y=projected[a+1],
  bx=projected[b],by=projected[b+1],cx=projected[c],cy=projected[c+1];
  let area=(bx-x)*(cy-y)-(by-y)*(cx-x);
  if(Math.abs(area)<1e-9)continue;
  let l=(bx*cy-by*cx)/area,m=(cx*y-cy*x)/area,n=1-l-m;
  if(Math.min(l,m,n)<-1e-5)continue;
  const depth=projected[a+2]*l+projected[b+2]*m+projected[c+2]*n;
  if(depth>best){best=depth;face=region[l>=m&&l>=n?a/3:m>=n?b/3:c/3]}
 }
 return face
}
export let camera=defaults(0);
export function updateChart(palette,tones,areas={}){
 marks=palette;regions=areas;
 for(let {b,id} of nodes){
  b.classList.toggle('mark',id in tones);
  if(id in tones)b.style.setProperty('--tone',tones[id]);else b.style.removeProperty('--tone')
 }
 queue()
}
function draw(fast=false){
 const w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
 let {upper,lower,yaw,pitch,zoom,panX,panY}=pose;
 // Between opposing focused views, pan across both arches without empty frames.
 const crossing=Math.min(upper,lower);
 upper-=crossing;lower-=crossing;
 const focus=upper+lower,base=(lower-upper)*30,offset=[0,-lower*28,upper*28];
 const view=upper===1?1:lower===1?2:0;
 const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
 const full=Math.min(w/(95+5*ca),h/116);
 const single=Math.min((w-(w>450?56:0))/98,h/61);
 let scale=((1-focus)*full+focus*single)*zoom;
 const oblique=clamp(-yaw/.778,-1,1);
 panX-=3.8*oblique*scale/w;panY-=1.2*Math.abs(oblique)*scale/h;
 const amount=pose.detail;
 let palette=marks,areas=regions;
 if(target&&amount>0){
  const r=finalBounds||scene.getBoundingClientRect(),box=$('#workarea').getBoundingClientRect();
  const {cx:x,cy:y,cz:z}=pose,tx=x*ca+(z-14)*sa,ty=(y-base)*cb+(x*sa-(z-14)*ca)*sb;
  const txScreen=(box.left+box.width/2-r.left)/r.width;
  const tyScreen=(box.top+box.height/2-r.top)/r.height;
  const span=Math.min(box.width*.48,box.height*.66,345);
  const closeScale=span/pose.span*zoom;
  scale+=amount*(closeScale-scale);
  panX+=(txScreen-.5-panX-tx*closeScale/w)*amount;
  panY+=(tyScreen-.5-panY-ty*closeScale/h)*amount;
  if(amount>.15){
   const fade=rgb=>rgb.map((v,i)=>v+([248,249,249][i]-v)*amount);
   palette={...marks};areas={...regions};
   for(const id in marks)if(+id!==target.id)palette[id]=fade(marks[id]);
   for(const id in regions)if(+id!==target.id){
    areas[id]={};
    for(const i in regions[id])areas[id][i]=fade(regions[id][i])
   }
  }
 }
 const dpr=gpu?Math.min(fast?1.35:2.2,Math.max(1.6,devicePixelRatio),1670/w,1530/h):
 fast?Math.min(1.12,400/h,620/w):Math.min(2.25,Math.max(1.7,devicePixelRatio),1800/w,1480/h);
 const width=Math.round(w*dpr),height=Math.round(h*dpr);
 const lens={base,offset,panX,panY,pitch,yaw,scale:scale*dpr,marks:palette,regions:areas,view,active:target?.id||0,detail:amount,isolate:pose.isolate,mask,paint};
 lastLens=lens;
 ++serial;
 if(gpu)gpu.draw(width,height,lens,fast);
 else if(!fast&&worker){
  if(amount===1){
   const width=Math.round(w*Math.min(1.05,950/w)),height=Math.round(h*width/w);
   const preview={...lens,scale:scale*width/w};
   present({width,height,serial,...render(width,height,{...preview,fast:true})});
   lastLens=preview
  }
  submit({width,height,pose:lens,serial})
 }
 else present({width,height,serial,...render(width,height,{...lens,fast})});
 for(const {id,arch,b,p:[x,y,z0]} of nodes){
  let z=z0-14;
  const opp=arch===1?lower:upper;
  const mirror=oblique<0?(id<30?30:70)-Math.floor(id/10)*10+id%10:id;
  const [dx,dy]=corrections[mirror]||[0,0];
  const X=(.5+panX)*w+(x*ca+z*sa+dx*oblique/5.105)*scale;
  const Y=(.5+panY)*h+((y-base)*cb+(x*sa-z*ca)*sb+offset[arch]+dy*Math.abs(oblique)/5.105)*scale;
  const hide=amount>.3||opp>.8||X<7||X>w-7||Y<6||Y>h-6;
  b.hidden=hide;
  if(!hide){
   b.style.transform='translate3d('+X+'px,'+Y+'px,0)';
   b.style.opacity=String(clamp(1-opp*2.1-amount*3.33,0,1));
  }
 }
}
function tick(now){
 if(anim){
  let q=clamp((now-anim.start)/anim.time,0,1);
  if(q===1){anim=null;pose={...camera}}
  else{
   const t=1-Math.pow(1-q,3)*(1+3*q);
   for(let k of Object.keys(camera))if(k!=='view')pose[k]=anim.from[k]+(camera[k]-anim.from[k])*t;
  }
 }
 draw(!!anim||!!drag?.moved);
 if(anim)raf=requestAnimationFrame(tick);else if(!pose.detail&&!previous)target=null
}
function queue(){cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
function glide(next,time){
 camera=next;
 if(!reduce.matches&&Object.keys(next).some(k=>pose[k]!==next[k]))anim={from:{...pose},time,start:performance.now()};
 else{anim=null;pose={...next}}
 $('#plus').disabled=camera.zoom>=2.3;$('#minus').disabled=camera.zoom<=.75;
 viewer.classList.toggle('focus',!!camera.view);
 viewer.classList.toggle('moved',camera.zoom!==1||Math.abs(camera.pitch)>.15);
 queue()
}
export function turn(direction,small=false){
 const limit=previous?(camera.isolate?1.48:1.06):.99;
 const vertical=previous?1.33:.64,step=small?.14:.36;
 const yaw=direction==='front'?0:clamp(camera.yaw+step*({derecha:1,izquierda:-1}[direction]||0),-limit,limit);
 const pitch=direction==='front'?0:clamp(camera.pitch+step*({arriba:1,abajo:-1}[direction]||0),-vertical,vertical);
 glide({...camera,yaw,pitch},440)
}
export function reset(view=0){
 $$('.views button').forEach(b=>{const on=+b.dataset.view===view;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 $('.slide').style.transform='translateX('+100*view+'%)';
 glide(defaults(view),view&&camera.view&&view!==camera.view?760:630)
}
export function zoom(delta){glide({...camera,zoom:clamp(camera.zoom+delta,.75,previous?1.4:2.3),panX:0,panY:0},410)}
$('#plus').onclick=()=>zoom(.25);$('#minus').onclick=()=>zoom(-.25);$('#reset').onclick=()=>reset(camera.view);
$$('[data-view]').forEach(b=>b.onclick=()=>reset(+b.dataset.view));
function expand(){
 const big=viewer.classList.toggle('big');
 if(!reduce.matches)viewer.animate([{opacity:.4},{opacity:1}],{duration:280,easing:'ease-out'});
 reset(camera.view)
}
$('#expand').onclick=$('#exit').onclick=expand;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!previous&&!$('dialog').open&&viewer.classList.contains('big')&&$('#voice').inert)expand()});
const observer=new ResizeObserver(queue);observer.observe(scene);observer.observe($('#workarea'));
function pick(e){
 const r=cnv.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*cnv.width/r.width),y=Math.floor((e.clientY-r.top)*cnv.height/r.height);
 return gpu?gpu.pick(x,y):ids?.[y*cnv.width+x]
}
export function interact(tooth){
 $('#labels').onclick=e=>{if(e.target.dataset.id)tooth(+e.target.dataset.id)};
 cnv.onpointerdown=e=>{
  if(drag||anim)return;
  cnv.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...camera},hit:pick(e),pan:!previous&&(camera.zoom>1.05||e.shiftKey)};
 };
 cnv.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  let u=e.clientX-drag.x,v=e.clientY-drag.y;if(!drag.moved&&Math.hypot(u,v)<4)return;
  drag.moved=true;
  if(previous){
   const limit=camera.isolate?1.48:1.06;
   camera.yaw=clamp(drag.start.yaw+u*.007,-limit,limit);camera.pitch=clamp(drag.start.pitch-v*.007,-1.33,1.33)
  }else if(drag.pan){camera.panX=clamp(drag.start.panX+u/scene.clientWidth,-.65,.65);camera.panY=clamp(drag.start.panY+v/scene.clientHeight,-.65,.65)}
  else{camera.yaw=clamp(drag.start.yaw+u*.005,-.99,.99);camera.pitch=clamp(drag.start.pitch-v*.005,-.64,.64)}
  pose={...camera};viewer.classList.toggle('moved',camera.zoom!==1||Math.abs(camera.pitch)>.15);
  queue()
 };
 cnv.onpointerup=e=>{if(drag?.id!==e.pointerId)return;let d=drag;drag=null;if(!d.moved&&previous){
    if(d.hit===target.id){
     const face=regionAt(e),field=$$('.faces input')[face-1];
     if(field&&!field.disabled)field.click()
    }
   }else if(!d.moved&&d.hit>1)tooth(d.hit);else queue()};
 cnv.onpointercancel=()=>{drag=null;queue()};
 cnv.addEventListener('webglcontextrestored',()=>{gpu=makeRenderer(cnv);queue()});
 cnv.addEventListener('webglcontextlost',e=>e.preventDefault());
}
