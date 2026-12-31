// The first pass stores enamel shading and the tooth ID in one texture.
// The depth attachment is shared by ambient occlusion and the pick pass.
import {teeth} from './model.mjs';
export function makeRenderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false});
 if(!gl)return null;
 function program(vertex,fragment){
  const p=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 }
 const solid=program(`
  layout(location=0) in vec3 pos; layout(location=1) in vec3 norm;
  uniform vec4 rot;
  uniform vec4 lens;
  uniform vec2 pivot;
  uniform vec4 tint;
  layout(location=2) in float region;
  uniform int faceMask;
  uniform vec3 accent;
  uniform vec3 areaColors[8];
  out vec4 color;
  vec3 turn(vec3 p){
    vec3 t=vec3(p.x*rot.x+p.z*rot.y,p.y,p.z*rot.x-p.x*rot.y);
    return vec3(t.x,t.y*rot.z-t.z*rot.w,t.z*rot.z+t.y*rot.w);
  }
  void main(){
    vec3 p=turn(pos-vec3(0.,pivot.x,14.));
    p.y+=pivot.y;
    gl_Position=vec4(p.xy*lens.xy+lens.zw,-p.z/100.,1.);
    vec3 n=turn(norm); if(n.z<0.)n=-n;
    float light=dot(n,vec3(-.47,-.54,.698));
    float v=.697+.214*light+.099*n.z+.059*max(0.,.84*n.x+.52*n.z)+.044*max(0.,n.y);
    float spec=pow(max(0.,dot(n,vec3(-.28,-.36,.89))),28.)*31.+pow(max(0.,dot(n,vec3(.68,-.18,.71))),36.)*29.;
    bool gum=tint.w<2.;
    if(gum)v-=.017;
    vec3 rgb=areaColors[int(region)];
    if(rgb==vec3(0.))rgb=tint.rgb;
    if((faceMask & (1 << int(region)))!=0)rgb=accent;
    color=vec4((rgb*v+spec*(gum?.57:1.)+vec3(0.,1.,2.)*(1.-v)*(gum?8.:25.))/255.,tint.w/255.);
  }`,`in vec4 color;out vec4 outColor;void main(){outColor=color;}`);
 const screen=program(`
  out vec2 uv;
  void main(){uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(uv*2.-1.,0.,1.);}`,`
  in vec2 uv;uniform sampler2D image;
  uniform highp sampler2D depthMap;
  uniform vec3 offsets[32];uniform vec4 detail;uniform float quality;
  out vec4 outColor;
  void main(){
    vec4 c=texture(image,uv);if(c.a<.001){outColor=vec4(0.);return;}
    float z=texture(depthMap,uv).r;
    float oc=0.;
    for(int i=0;i<32;i++){
      if(float(i)>=quality)break;
      vec3 o=offsets[i];
      float diff=(z-texture(depthMap,uv+o.xy).r)*200.;
      if(diff>0.&&diff<10.)oc+=clamp(diff/o.z-.35,0.,1.)*(1.-diff*.068);
    }
    float shade=min(.375,oc*.864/quality);
    vec3 shift=c.a<.009?vec3(.74,.95,1.16):vec3(1.,.93,.86);
    vec3 rgb=c.rgb*(1.-shade*shift);
    float opacity=1.;
    if(detail.y>0.) {
      if(abs(c.a*255.-detail.x)>.4)opacity=(1.-.64*detail.y)*(1.-detail.z);
      else{
       vec2 px=detail.w/vec2(textureSize(image,0));
       float diff=0.;
       for(int i=0;i<4;i++){
        vec2 dir=i==0?vec2(0.,1.):i==1?vec2(0.,-1.):i==2?vec2(1.,0.):vec2(-1.,0.);
        diff=max(diff,abs(texture(image,uv+px*dir).a-c.a));
       }
       rgb=mix(rgb,vec3(.353,.616,.976),smoothstep(.001,.003,diff)*.78*detail.y*(1.-detail.z));
      }
    }
    outColor=vec4(rgb,opacity);
  }`);
 const loc=(p,n)=>gl.getUniformLocation(p,n);
 const shapes=teeth.map(({p,idx,id,arch,region})=>{
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,p,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)}
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,region,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,1,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
  gl.bindVertexArray(null);return {vao,count:idx.length,id,arch}
 });
 const fb=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createTexture();
 const faceMask=loc(solid,"faceMask"), tint=loc(solid,'tint'),pivot=loc(solid,'pivot');
 const areaColors=loc(solid,'areaColors[0]'),areas=new Float32Array(24);
 function resize(w,h){
  canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  for(let t of [color,depth]){
   gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   let d=t===depth;
   gl.texImage2D(gl.TEXTURE_2D,0,d?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h,0,d?gl.DEPTH_COMPONENT:gl.RGBA,d?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,d?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
  }
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incompleto');
 }
 const sample=new Uint8Array(4);
 return {
  pick(x,y){
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.readPixels(x,canvas.height-1-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);return sample[3]
  },
  draw(w,h,pose,fast){
   if(w!==canvas.width||h!==canvas.height)resize(w,h);
   const {scale,base,offset,panX,panY,yaw,pitch,marks,view,active,detail,isolate,mask,paint}=pose;
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.useProgram(solid);
   gl.uniform4f(loc(solid,'rot'),Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
   gl.uniform4f(loc(solid,'lens'),2*scale/w,-2*scale/h,2*panX,-2*panY);
   gl.uniform3fv(loc(solid,'accent'),paint);
   for(const {id,arch,vao,count} of shapes){
    if(view&&arch!==view||isolate===1&&id!==active)continue;
    gl.uniform1i(faceMask,id===active?mask:0);
    areas.fill(0);
    for(const face in pose.regions?.[id])areas.set(pose.regions[id][face],3*face);
    gl.uniform3fv(areaColors,areas);
    gl.uniform2f(pivot,base,offset[arch]);
    let rgb=marks[id]||(id===1?[244,171,178]:[248,249,249]);gl.uniform4f(tint,...rgb,id);
    gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
   }
   gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(screen);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);gl.uniform1i(loc(screen,'image'),0);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(loc(screen,'depthMap'),1);
   const n=fast?12:32,off=new Float32Array(96);
   for(let i=0;i<n;i++){
    const a=i*2.4,r=.16+(i/(n-1))**1.8*4.5;
    off.set([Math.cos(a)*scale*r/w,Math.sin(a)*scale*r/h,r],i*3)
   }
   gl.uniform4f(loc(screen,'detail'),active,detail,isolate,Math.max(1,scale*.065));
   gl.uniform3fv(loc(screen,'offsets[0]'),off);gl.uniform1f(loc(screen,'quality'),n);
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
}
