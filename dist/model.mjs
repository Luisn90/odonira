// Procedural permanent dentition, dimensions in model units. The model is illustrative.
const {abs,sin,cos,max,min,PI,hypot,exp,pow,sign,atan2}=Math,tau=PI*2;
const clamp=(v,l=0,h=1)=>max(l,min(h,v)),sq=x=>x*x,gauss=x=>exp(-x*x),sp=(x,n)=>sign(x)*pow(abs(x),n);
export const labels=[],teeth=[];
function mesh(id,arch,N,M,f){
 const grid=(N,M)=>{

 const p=new Float32Array((M+1)*N*6),region=new Uint8Array((M+1)*N),idx=[];
 for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
  let k=j*N+i,a=(i+1)%N+j*N;
  const theta=i*tau/N,t=j/M;
  p.set(f(theta,t),k*6);
  if(id>1){
   // Local crown coordinates. Sectors follow each tooth around the arch.
   const u=cos(theta),v=sin(theta),side=(id<20||id>40)?-1:1;
   region[k]=t>=(id%10<4?.61:.675)?(id%10<4?4:3):abs(u)>abs(v)?(u*side>0?2:1):v<0?5:id<30?6:7;
  }
  if(j<M)idx.push(k,a,k+N,a,a+N,k+N)
 }
 for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
  let k=(j*N+i)*6,a=(j*N+(i+1)%N)*6,b=(j*N+(i+N-1)%N)*6,c=(min(j+1,M)*N+i)*6,d=(max(j-1,0)*N+i)*6;
  let x=p[a]-p[b],y=p[a+1]-p[b+1],z=p[a+2]-p[b+2],u=p[c]-p[d],v=p[c+1]-p[d+1],w=p[c+2]-p[d+2];
  let A=y*w-z*v,B=z*u-x*w,C=x*v-y*u,L=hypot(A,B,C)||1;
  p.set([A/L,B/L,C/L],k+3)
 }
 // Smooth the normal field across the crown shoulder and cusp transitions.
 for(let pass=0;pass<3;pass++){
  const q=p.slice();
  for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
   let k=(j*N+i)*6+3,a=(j*N+(i+1)%N)*6+3,b=(j*N+(i+N-1)%N)*6+3;
   let c=(min(j+1,M)*N+i)*6+3,d=(max(j-1,0)*N+i)*6+3;
   for(let l=0;l<3;l++)p[k+l]=q[k+l]*3+q[a+l]+q[b+l]+q[c+l]+q[d+l];
   let r=hypot(p[k],p[k+1],p[k+2])||1;
   for(let l=0;l<3;l++)p[k+l]/=r
  }
 }
 return {p,region,idx:new Uint32Array(idx)}
 };
 teeth.push({...grid(N,M),low:grid(18,id===1?78:14),id,arch})
}
for(const lower of [false,true]){
 let arch=lower?2:1,sy=lower?-1:1;
 const w=lower?[5.6,6.1,7.1,7.2,7.3,11.3,10.7,10]:[8.7,6.8,7.8,7.25,7.1,10.7,10.1,9.4],
 depth=lower?[5.9,6.1,7.4,7.7,8.3,10.2,9.9,9.3]:[7.1,6.2,8.2,9,9.15,11.35,11.1,10.4],
 total=w.reduce((a,b)=>a+b),curve=[[0,0,0]];
 let len=0;
 for(let i=1;i<=600;i++){
  let t=i/600,r=1-t,x=3*r*r*t*21+3*r*t*t*29+t*t*t*30.5,y=3*r*t*t*17+t*t*t*49;
  if(lower)x*=.955;
  len+=hypot(x-curve[i-1][0],y-curve[i-1][1]);curve.push([x,y,len])
 }
 const at=s=>{
  let target=abs(s)*len/total,i=1;while(i<600&&curve[i][2]<target)i++;
  let [x,y,l]=curve[i-1],[X,Y,L]=curve[i],t=(target-l)/(L-l);
  return [(s<0?-1:1)*(x+(X-x)*t),y+(Y-y)*t,(s<0?-1:1)*atan2(Y-y,X-x)]
 }
 const point=(x,y,z)=>[x,sy*((y-49)*.68-9.6+z*.56),z*.83-(y-49)*.54];
 let centers=[],offset=0;
 for(let i=0;i<8;i++){
  let mid=offset+w[i]/2;offset+=w[i];centers.push(mid);
  for(let side of [-1,1]){
   const id=10*(lower?(side<0?4:3):(side<0?1:2))+i+1,[x,y,a]=at(side*mid),c=cos(a),s=sin(a),
   D=depth[i]/2,W=w[i]*len/total*.496,H=[9.45,8.6,9.55,7.9,7.45,7.25,6.9,6.45][i]-(lower?.36:0);
   const loc=(u,v,z)=>point(x+c*u-s*v,y+s*u+c*v,z);
   const reach=12.7+(i<3?0.4:0);
   labels.push({id,arch,p:loc(side*(i>3?3:i===3?2:0),-reach,i>3?2:i===3?1:-2.8),center:loc(0,i<3?-D*.25:0,H*(i<3?.59:.69)),span:Math.max(W*2,D*2,H)});
   const front=i<3,canine=i===2,pre=i===3||i===4;
   function surface(u,v){
    if(front) return H-(canine?2.15:.68)*abs(u)**1.65-.32*v*v-.12*sin(8*u)*gauss(v*2)-.25*v;
    const X=u+.07*sin(5*v)+.04*side,Y=v+.055*cos(5*u)+.08*u*side;
    let top=.05-.38*(u*u+v*v);
    if(!pre){
     top+=1.15*gauss((abs(X)-.49)*2.5)*gauss((abs(Y)-.52)*2.45);
     top-=.41*gauss(X*7)*gauss(v*1.28)+.42*gauss(Y*8)*gauss(u*1.4);
     top-=.20*gauss((Y+.22*sin(X*7))*11)*gauss(X*2.2);
    }else{
     top+=1.29*gauss((abs(Y)-.54)*2.55)*gauss(X*1.55)-.49*gauss(Y*10)*gauss(X*1.7);
     top-=.32*gauss((abs(X)-.43-.39*abs(Y))*9)*gauss(Y*3)
    }
    return H+top+.075*sin(9*u+4*v)*sin(5*v+2*u)-.19*v;
   }
   mesh(id,arch,76,52,(angle,t)=>{
    const n=front?.73:pre?.88:.66;
    let u=sp(cos(angle),n),v=sp(sin(angle),n),r,z;
    if(t<.5){
     let b=t*2;r=.66+.34*sin(b*PI*.69);z=-2+(H+0.45)*b;
     if(front)r+=.11*b;
     if(t===0)r=.0001;
    }else{
     let b=(t-.5)*2;r=(front?1.051:.941)*(1-b**1.44)*.999+.001;
     z=(H-1.55)+(1-(1-b)**8)*(surface(u*r,v*r)-H+1.55);
    }
    let high=clamp(z/H),lobes=1+.021*sin(3*angle+id)+.013*cos(5*angle+id)+.007*sin(9*angle+2)+.006*cos(7*angle+z*.26);
    let U=u*r*lobes*(1-.055*v),V=v*r*lobes*(1+.035*sin(u*6+id));
    if(front){
     U*=.8+.20*high;
     V=V*(1-.76*high**2.3)-(canine?.27:.45)*high+r*(.09*u*u-.08*gauss(u*2)*high);
     if(canine) V*=1.14;
    }else V-=.07*high;
    return loc(U*W,V*D,z+.11*sin(id));
   })
  }
 }
 mesh(1,arch,72,288,(angle,t)=>{
   let S=(t-.5)*2*(total+2.7),[x,y,a]=at(S),n=abs(S);
   let i=centers.findIndex((q,i)=>n<=q+w[i]/2);if(i===-1)i=7;
   let lobe=cos(tau*(n-centers[i])/w[i]),R=.19*lobe+5.55+2.39*clamp((n-9)/39);
   let cap=Math.sqrt(max(.0001,1-sq(clamp((n-total+4.8)/7.5))));
   let v=sp(cos(angle),.88)*R*cap,z=-2.2+sp(sin(angle),.83)*(4.4-.37*lobe)*cap;
   return point(x-sin(a)*v,y+cos(a)*v,z);
 })
}
// Orthographic software renderer with screen-space occlusion and per-pixel picking.
export function render(width,height,{zoom=1,panX=0,panY=0,yaw=0,pitch=0,view=0,marks={},regions={},fast=false,scale:customScale,base:pivot,offset=[0,0,0],active=0,detail=0,isolate=0,mask=0,paint=[109,182,255]}={}){
 const W=width,H=height,size=W*H,scale=customScale??min(W/98,H/(view?63:114))*zoom,ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch);
 let pixels=new Uint8ClampedArray(size*4),zbuf=new Float32Array(size).fill(-1000),ids=new Uint8Array(size);
 const x0=W/2+panX*W,y0=H/2+panY*H,base=pivot??(view?(view===1?-30:30):0);
 function project(x,y,z){
  z-=14;y-=base;
  return [x0+(x*ca+z*sa)*scale,y0+(y*cb+(x*sa-z*ca)*sb)*scale,(z*ca-x*sa)*cb+y*sb]
 }
 for(const mesh of teeth){
  const {id,arch}=mesh;
  const lod=fast&&id!==active?mesh.low:mesh;
  const {p,idx,region}=lod;
  if(view&&arch!==view||isolate===1&&id!==active)continue;
  if(id!==1&&scale>8){
   const [x,y]=project(...labels.find(l=>l.id===id).center),edge=scale*13;
   if(x < -edge||x>W+edge||y+scale*offset[arch]<-edge||y+scale*offset[arch]>H+edge)continue
  }
  let v=new Float32Array(p.length),gum=id===1,mark=marks[id],col=mark|| (gum?[244,171,178]:[248,249,249]);
  for(let i=0;i<p.length;i+=6){
   let x=p[i],y=p[i+1]-base,z=p[i+2]-14,dx=p[i+3],dy=p[i+4],dz=p[i+5];
   v[i]=x0+(x*ca+z*sa)*scale;v[i+1]=y0+(y*cb+(x*sa-z*ca)*sb+offset[arch])*scale;v[i+2]=(z*ca-x*sa)*cb+y*sb;
   let A=dx*ca+dz*sa,B=dy*cb+(dx*sa-dz*ca)*sb,C=(dz*ca-dx*sa)*cb+dy*sb;
   if(C<0){A=-A;B=-B;C=-C}
   let light=-.47*A-.54*B+.698*C;
   let val=.697+.214*light+.099*C+.059*max(0,.84*A+.52*C)+.044*max(0,B);
   let spec=pow(max(0,-.28*A-.36*B+.89*C),28)*31+pow(max(0,.68*A-.18*B+.71*C),36)*29;
   if(gum)val-=.017;
   const face=region[i/6],picked=id===active&&(mask&(1<<face));
   const rgb=picked?paint:(regions[id]?.[face]||col);
   for(let k=0;k<3;k++){
    let color=rgb[k];
    v[i+3+k]=color*val+spec*(gum?.57:1)+k*(1-val)*(gum?8:25)
   }
  }
  for(let i=0;i<idx.length;i+=3){
   let a=idx[i]*6,b=idx[i+1]*6,c=idx[i+2]*6,ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
   let X=bx-ax,Y=by-ay,U=cx-ax,V=cy-ay,d=X*V-Y*U;
   if(abs(d)<.00001)continue;
   let left=max(0,Math.ceil(min(ax,bx,cx))),right=min(W-1,max(ax,bx,cx)|0),top=max(0,Math.ceil(min(ay,by,cy))),bottom=min(H-1,max(ay,by,cy)|0);
   for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    let j=((x-ax)*V-(y-ay)*U)/d,k=(X*(y-ay)-Y*(x-ax))/d,r=1-j-k;
    if(j<-.00001||k<-.00001||r<-.00001)continue;
    let z=v[a+2]*r+v[b+2]*j+v[c+2]*k,q=y*W+x;
    if(z<=zbuf[q])continue;
    zbuf[q]=z;ids[q]=id;pixels[q*4+3]=255;
    for(let l=0;l<3;l++)pixels[q*4+l]=v[a+3+l]*r+v[b+3+l]*j+v[c+3+l]*k
   }
  }
 }
 if(!fast){
  const offsets=[];
  for(let i=0;i<36;i++){
   let t=i*2.4,r=.16+((i*13%36)/35)**1.8*4.5;
   offsets.push([Math.round(cos(t)*scale*r)+W*Math.round(sin(t)*scale*r),r]);
  }
  for(let q=0;q<size;q++){
   let id=ids[q];if(!id)continue;
   let oc=0,z=zbuf[q];
   let samples=detail>.94&&id!==active?8:26;
   for(let j=0;j<samples;j++){
    let o=offsets[j],diff=zbuf[q+o[0]]-z;
    if(diff>0&&diff<10)oc+=clamp(diff/o[1]-.35)*(1-diff*.068)
   }
   let shade=min(.375,oc*.864/samples);
   for(let l=0;l<3;l++)pixels[q*4+l]*=1-shade*(id===1?(.74+.21*l):1-.07*l);
  }
 }
 if(detail>0){
  let ring=max(1,Math.round(scale*.065));
  for(let q=0;q<size;q++){
   let id=ids[q];if(!id)continue;
   if(id!==active)pixels[q*4+3]=255*(1-.64*detail)*(1-isolate);
   else if(ids[q-ring]!==id||ids[q+ring]!==id||ids[q-ring*W]!==id||ids[q+ring*W]!==id){
    for(let k=0;k<3;k++)pixels[q*4+k]+=([90,157,249][k]-pixels[q*4+k])*.78*detail*(1-isolate)
   }
  }
 }
 return {pixels,ids,labels:labels.filter(l=>!view||l.arch===view).map(l=>({...l,xy:project(...l.p),hit:project(...l.center)}))}
}
