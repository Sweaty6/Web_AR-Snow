'use strict';
const $=id=>document.getElementById(id),canvas=$('world'),video=$('camera'),TAU=Math.PI*2;
const gl=lightMode ? null : canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,powerPreference:'high-performance'});
const ctx=gl?null:canvas.getContext('2d',{alpha:true});
const fail=msg=>{$('loading').innerHTML='<strong>'+msg+'</strong><small>Откройте ссылку в актуальном Safari или Chrome.</small>';};
if(!gl&&!ctx){fail('3D недоступно в этом браузере.');throw new Error('Canvas required');}
const V=(x=0,y=0,z=0)=>[x,y,z],sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function mm(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function view(eye,to,up=[0,1,0]){let z=unit(sub(eye,to)),x=unit(cross(up,z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
function perspective(fov,a,n,f){let s=1/Math.tan(fov/2);return new Float32Array([s/a,0,0,0,0,s,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);}
function transform(p,s){let m=identity();m[0]=m[5]=m[10]=s;m[12]=p[0];m[13]=p[1];m[14]=p[2];return m;}
const LIGHT=unit([-5,11,7]),lightVP=mm(ortho(-12,12,-12,12,1,55),view(mul(LIGHT,30),[0,0,0]));
function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function program(v,f){if(!gl)return null;let p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const loc={};return {p,loc,u(name){return loc[name]??(loc[name]=gl.getUniformLocation(p,name));}};}
const use=p=>gl.useProgram(p.p),m4=(p,n,m)=>gl.uniformMatrix4fv(p.u(n),false,m),f1=(p,n,v)=>gl.uniform1f(p.u(n),v),i1=(p,n,v)=>gl.uniform1i(p.u(n),v),v3=(p,n,v)=>gl.uniform3fv(p.u(n),v);
const depthP=program(`layout(location=0) in vec3 position;uniform mat4 vp;void main(){gl_Position=vp*vec4(position,1.);}`,`precision highp float;void main(){}`);
const meshP=program(`layout(location=0) in vec3 position;layout(location=1) in vec3 normal;uniform mat4 vp,lightVP;out vec3 pos,nrm;out vec4 lightPos;void main(){pos=position;nrm=normal;lightPos=lightVP*vec4(position,1.);gl_Position=vp*vec4(position,1.);}`,`precision highp float;
in vec3 pos,nrm;in vec4 lightPos;uniform vec3 color,emission,eye,light;uniform float metallic,ar;uniform sampler2D shadowMap;out vec4 frag;
float shadow(vec3 n){vec3 s=lightPos.xyz/lightPos.w*.5+.5;if(s.z>1.||any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.))))return 1.;float bias=max(.00065,.0025*(1.-dot(n,light)));float a=0.;vec2 pix=1./vec2(textureSize(shadowMap,0));for(int x=-1;x<=1;x++){for(int y=-1;y<=1;y++){float d=texture(shadowMap,s.xy+vec2(float(x),float(y))*pix*1.35).r;a+=s.z-bias<=d?1.:0.;}}return mix(.52,1.,a/9.);}
vec3 localLight(vec3 p,float power){vec3 d=p-pos;float dist=length(d);return vec3(1.,.51,.18)*power*max(.18,dot(normalize(nrm),normalize(d)))/(1.+dist*dist*1.8);}
void main(){vec3 n=normalize(nrm);if(!gl_FrontFacing)n=-n;vec3 v=normalize(eye-pos);float nd=max(0.,dot(n,light));float hemi=.5+.5*n.y;float sh=shadow(n);vec3 ambient=mix(vec3(.18,.28,.40),vec3(.61,.72,.84),hemi);
vec3 lightCol=vec3(.91,.99,1.16);vec3 illum=ambient+lightCol*nd*.78*sh;illum+=localLight(vec3(-1.67,1.86,4.35),1.85)+localLight(vec3(1.25,1.86,.78),1.75)+localLight(vec3(-2.39,1.86,-3.75),1.65)+localLight(vec3(4.5,1.86,2.8),1.7)+localLight(vec3(-1.05,1.45,-1.2),2.1);
float spec=pow(max(0.,dot(n,normalize(light+v))),mix(24.,85.,metallic))*(.045+metallic*.32)*sh;
float rim=pow(1.-max(0.,dot(v,n)),3.)*.03;
vec3 c=color*illum+spec*vec3(.82,.94,1.)+rim*vec3(.45,.69,1.)+emission*.72;
c=1.-exp(-c*1.31);c=pow(c,vec3(1./2.2));float d=length(eye-pos);float fog=(1.-exp(-max(0.,d-7.)*.041))*mix(1.,0.,ar);
c=mix(c,vec3(.38,.51,.64),fog*.47);frag=vec4(c,1.);}
`);
const skyP=program(`out vec2 uv;void main(){vec2 a=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=a*2.-1.;gl_Position=vec4(uv,0.99999,1.);}`,`precision highp float;in vec2 uv;uniform vec3 forward,right,up;uniform float ratio,tanFov,time;out vec4 frag;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 d=normalize(forward+uv.x*right*ratio*tanFov+uv.y*up*tanFov);float h=max(0.,d.y);vec3 sky=mix(vec3(.48,.62,.75),vec3(.065,.15,.27),pow(h,.47));sky=mix(sky,vec3(.075,.16,.23),(1.-smoothstep(-.7,0.,d.y)));
float az=atan(d.z,d.x);vec2 st=vec2(az*98.,asin(d.y)*106.);vec2 cell=floor(st);vec2 frac=fract(st)-vec2(hash(cell),hash(cell+7.));float s=pow(max(0.,1.-length(frac)*5.),3.)*step(.977,hash(cell+23.))*smoothstep(.05,.4,d.y);sky+=vec3(.78,.89,1.)*s*.75;
float band=.32+.10*sin(az*2.7+.3)+.055*sin(az*5.7);float ab=exp(-pow((d.y-band)/.07,2.));float curtain=(.6+.4*sin(az*19.+sin(az*7.)*1.5+time*.13));sky+=vec3(.07,.32,.28)*ab*curtain*smoothstep(-.4,.7,sin(az+1.3));
float moon=pow(max(0.,dot(d,normalize(vec3(-.39,.6,-.49)))),2400.);float halo=pow(max(0.,dot(d,normalize(vec3(-.39,.6,-.49)))),55.);sky+=vec3(.8,.87,.82)*moon+vec3(.12,.17,.22)*halo;
frag=vec4(sky,1.);}`);
const glassP=program(`layout(location=0)in vec3 position;layout(location=1)in vec3 normal;uniform mat4 vp;out vec3 pos,nrm;void main(){pos=position;nrm=normal;gl_Position=vp*vec4(position,1.);}`,`precision highp float;in vec3 pos,nrm;uniform vec3 eye;out vec4 frag;void main(){vec3 n=normalize(nrm),v=normalize(eye-pos);float nd=abs(dot(n,v)),f=pow(1.-nd,3.8);vec3 r=reflect(-v,n);float highlight=pow(max(0.,dot(r,normalize(vec3(-.46,.72,.44)))),90.)*.43;float strip=exp(-pow((r.x+.66)/.033,2.))*smoothstep(-.38,.68,r.y)*.13;float a=f*.49+highlight+strip+.022;frag=vec4(mix(vec3(.55,.79,.90),vec3(.92,.98,1.),clamp(highlight+strip,0.,1.)),clamp(a,0.,.77));}`);
const snowP=program(`layout(location=0)in vec4 seed;uniform mat4 vp;uniform float time,pixels,scale;out float brightness;void main(){float a=seed.x*6.283185;float y=mod(seed.z*11.4-time*(.36+seed.w*.75)+30.,11.4);float radius=sqrt(seed.y)*min(8.0,sqrt(max(0.,87.-pow(y+.12-4.1,2.)))-.25);vec3 p=vec3(cos(a)*radius+sin(time*.60+seed.x*22.+y*.7)*.30,y+.12,sin(a)*radius+cos(time*.45+seed.y*30.)*.24);gl_Position=vp*vec4(p,1.);gl_PointSize=clamp(pixels*scale*(.009+seed.w*.015)/max(.08,gl_Position.w),1.1,9.0);brightness=.52+seed.w*.43;}`,`precision mediump float;in float brightness;out vec4 frag;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;frag=vec4(.91,.98,1.,brightness*(1.-smoothstep(.23,1.,d)));}`);
const glowP=program(`layout(location=0)in vec3 p;uniform mat4 vp;uniform float pixels,scale;void main(){gl_Position=vp*vec4(p,1.);gl_PointSize=clamp(pixels*scale*.43/max(.1,gl_Position.w),3.,120.);}`,`precision mediump float;out vec4 frag;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;frag=vec4(1.,.55,.19,exp(-r*r*5.5)*.24);}`);
let meshes=[],glass,flakes,glows,shadowTex,shadowFbo,ready=false;
function vaoMesh(pos,norm,idx){const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function attr(i,data){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0);}
 attr(0,pos);attr(1,norm);let b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,count:idx.length,type:idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};}
function draw(m){gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,m.type,0);}
function points(arr,size){let vao=gl.createVertexArray();gl.bindVertexArray(vao);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,size,gl.FLOAT,false,0,0);gl.bindVertexArray(null);return{vao,count:arr.length/size};}
async function loadModel(){
 if(!gl){await loadSoftware();return;}
 let resp=await fetch('assets/snowglobe.glb', {signal: modelRequest.signal});if(!resp.ok)throw Error('Model not available');let buffer=await resp.arrayBuffer(),dv=new DataView(buffer);
 if(dv.getUint32(0,true)!==0x46546c67)throw Error('Bad GLB');let jsonLen=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLen))),binOff=20+jsonLen+8;
 function accessor(i){let a=doc.accessors[i],b=doc.bufferViews[a.bufferView],off=binOff+(b.byteOffset||0)+(a.byteOffset||0),n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];
 let stride=b.byteStride||n*T.BYTES_PER_ELEMENT;if(stride===n*T.BYTES_PER_ELEMENT)return new T(buffer,off,a.count*n);
 let out=new T(a.count*n);for(let j=0;j<a.count;j++)out.set(new T(buffer,off+j*stride,n),j*n);return out;}
 // Blender baked geometry: no transforms, no textures, native glTF PBR colors.
 for(let mesh of doc.meshes)for(let p of mesh.primitives){let a=p.attributes,mat=doc.materials[p.material],m=vaoMesh(accessor(a.POSITION),accessor(a.NORMAL),accessor(p.indices));let pbr=mat.pbrMetallicRoughness||{};m.color=(pbr.baseColorFactor||[1,1,1,1]).slice(0,3);m.metallic=pbr.metallicFactor||0;let es=mat.extensions?.KHR_materials_emissive_strength?.emissiveStrength||1;m.emission=mul(mat.emissiveFactor||[0,0,0],es);meshes.push(m);}
 let pos=[],nrm=[],idx=[],r=9.47,cy=4.1,N=96,M=48,thetaMax=Math.acos(-cy/r);
 for(let j=0;j<=M;j++){let th=thetaMax*j/M;for(let i=0;i<=N;i++){let a=TAU*i/N,n=[Math.sin(th)*Math.cos(a),Math.cos(th),Math.sin(th)*Math.sin(a)];nrm.push(...n);pos.push(n[0]*r,cy+n[1]*r,n[2]*r);}}
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+N+1;idx.push(a,b,a+1,b,b+1,a+1);}glass=vaoMesh(new Float32Array(pos),new Float32Array(nrm),new Uint16Array(idx));
 let arr=[];for(let i=0;i<1150;i++)arr.push(Math.random(),Math.random(),Math.random(),Math.random());flakes=points(arr,4);
 glows=points([-1.67,1.86,4.35,1.25,1.86,.78,-2.39,1.86,-3.75,4.5,1.86,2.8,-2.15,1.43,-1.24,.05,1.43,-1.24],3);
 // One static shadow map; scene geometry never moves relative to its lamps or moon.
 shadowTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shadowTex);let res=1536;gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,res,res,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 shadowFbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowTex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer incomplete');
 gl.viewport(0,0,res,res);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.colorMask(false,false,false,false);gl.clear(gl.DEPTH_BUFFER_BIT);use(depthP);m4(depthP,'vp',lightVP);for(let m of meshes)draw(m);gl.colorMask(true,true,true,true);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 ready=true;$('loading').hidden=true;setTimeout(()=>{$('hint').style.opacity='0'},6000);document.body.dataset.ready='true';console.info('SnowGlobe: '+meshes.length+' real GLB meshes loaded.');
}
let mode='inside',snow=true,eye=[-.12,1.68,6.20],yaw=-.10,pitch=.015,orbitYaw=.30,orbitPitch=.30,orbitDist=33,gyroEnabled=false,orientationBase=null,orientationLatest=null,stream=null,xrSession=null,xrRef=null,xrHit=null,xrAnchor=null,noticeTimer=0,keys=new Set(),buttonDirs=new Set(),last=0;
function notify(msg,ms=4300){clearTimeout(noticeTimer);$('notice').textContent=msg;$('notice').hidden=false;noticeTimer=setTimeout(()=>$('notice').hidden=true,ms);}
function hint(msg){$('hint').textContent=msg;$('hint').style.opacity='1';setTimeout(()=>$('hint').style.opacity='0',5000);}
function reset(){eye=[-.12,1.68,6.20];yaw=-.10;pitch=.015;orbitYaw=.30;orbitPitch=.30;orbitDist=33;orientationBase=null;orientationLatest=null;}
function select(m){if(m!=='ar')cancelStart();mode=m;document.body.dataset.mode=m;for(let id of ['inside','outside','ar'])$(id).classList.toggle('selected',m===id);$('walkControls').style.visibility=m==='inside'?'visible':'hidden';$('gyro').style.display=m==='inside'?'grid':'none';if(m!=='ar')stopCam();if(m==='inside'){reset();hint('Поворот — пальцем · прогулка — стрелками');}else if(m==='outside'){orbitDist=33;hint('Вращайте шар · сводите пальцы для масштаба');}}
function stopCam(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;document.body.classList.remove('camera');}
function forward(){return [Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];}
function movement(dt){if(mode!=='inside')return;let a=0,b=0;if(keys.has('w')||keys.has('arrowup')||buttonDirs.has('up'))a++;if(keys.has('s')||keys.has('arrowdown')||buttonDirs.has('down'))a--;if(keys.has('d')||keys.has('arrowright')||buttonDirs.has('right'))b++;if(keys.has('a')||keys.has('arrowleft')||buttonDirs.has('left'))b--;
 if(!a&&!b)return;let step=dt*2.35/Math.max(1,Math.hypot(a,b)),xx=eye[0]+step*(Math.sin(yaw)*a+Math.cos(yaw)*b),zz=eye[2]+step*(-Math.cos(yaw)*a+Math.sin(yaw)*b);
 // Stay on the snow island and outside cottage walls.
 if(Math.hypot(xx,zz)>7.55)return;if(xx>-2.98&&xx<.86&&zz>-4.18&&zz<-1.05)return;
 eye[0]=xx;eye[2]=zz;eye[1]=1.67+Math.sin(performance.now()/90)*.013;
}
function camera(){if(mode==='inside'){let f=forward();return{eye:[...eye],f,view:view(eye,add(eye,f)),fov:73*Math.PI/180};}
 let d=orbitDist;let center=[0,5.6,0],p=[d*Math.cos(orbitPitch)*Math.sin(orbitYaw),center[1]+d*Math.sin(orbitPitch),d*Math.cos(orbitPitch)*Math.cos(orbitYaw)],f=unit(sub(center,p));return{eye:p,f,view:view(p,center),fov:48*Math.PI/180};}
function render(vp,camEye,f,aspect,fov,clock,ar=false,drawGlass=false,scale=1){gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(!ar){gl.disable(gl.DEPTH_TEST);gl.depthMask(false);use(skyP);let r=unit(cross(f,[0,1,0])),u=cross(r,f);v3(skyP,'forward',f);v3(skyP,'right',r);v3(skyP,'up',u);f1(skyP,'ratio',aspect);f1(skyP,'tanFov',Math.tan(fov/2));f1(skyP,'time',clock);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);}
 use(meshP);m4(meshP,'vp',vp);m4(meshP,'lightVP',lightVP);v3(meshP,'eye',camEye);v3(meshP,'light',LIGHT);f1(meshP,'ar',ar?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shadowTex);i1(meshP,'shadowMap',0);
 for(let m of meshes){v3(meshP,'color',m.color);v3(meshP,'emission',m.emission);f1(meshP,'metallic',m.metallic);draw(m);}
 gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 if(snow){use(snowP);m4(snowP,'vp',vp);f1(snowP,'time',clock);f1(snowP,'pixels',canvas.height);f1(snowP,'scale',scale);gl.bindVertexArray(flakes.vao);gl.drawArrays(gl.POINTS,0,flakes.count);}
 use(glowP);m4(glowP,'vp',vp);f1(glowP,'pixels',canvas.height);f1(glowP,'scale',scale);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.bindVertexArray(glows.vao);gl.drawArrays(gl.POINTS,0,glows.count);
 if(drawGlass){gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);use(glassP);m4(glassP,'vp',vp);v3(glassP,'eye',camEye);draw(glass);}
 gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);}
function loop(t){requestAnimationFrame(loop);if(!ready||xrSession)return;let dt=Math.min(.22,(t-last)/1000||.016);last=t;movement(dt);
 let px=gl?Math.min(devicePixelRatio||1,1.65):Math.min(1,softwareQuality/Math.max(canvas.clientWidth,canvas.clientHeight));let w=Math.round(canvas.clientWidth*px),h=Math.round(canvas.clientHeight*px);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 let c=camera(),a=w/h;if(gl){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);}
 // Fit globe to portrait screens by widening vertical FOV, without distorting geometry.
 if(mode!=='inside'&&a<.84)c.fov=2*Math.atan(Math.tan(c.fov/2)/Math.max(.49,a)*.88);
 if(gl)render(mm(perspective(c.fov,a,.06,110),c.view),c.eye,c.f,a,c.fov,t/1000,mode==='ar',mode!=='inside');else renderSoftware(c,w,h,t/1000);
}
function rotate(dx,dy){if(mode==='inside'){yaw+=dx*-.0048;pitch=clamp(pitch+dy*.0042,-1.25,1.25);}else{orbitYaw-=dx*.006;orbitPitch=clamp(orbitPitch+dy*.0048,-.10,1.13);}}
let pointers=new Map(),pinch=0;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);$('hint').style.opacity='0';if(pointers.size===2){let p=[...pointers.values()];pinch=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);}});
canvas.addEventListener('pointermove',e=>{let old=pointers.get(e.pointerId);if(!old)return;let next=[e.clientX,e.clientY];pointers.set(e.pointerId,next);if(pointers.size===2&&mode!=='inside'){let p=[...pointers.values()],d=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);if(pinch>0)orbitDist=clamp(orbitDist*pinch/d,15.5,65);pinch=d;}else if(pointers.size===1)rotate(next[0]-old[0],next[1]-old[1]);});
for(let evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{pointers.delete(e.pointerId);pinch=0;});
canvas.addEventListener('wheel',e=>{if(mode!=='inside'){e.preventDefault();orbitDist=clamp(orbitDist*Math.exp(e.deltaY*.001),15.5,65);}}, {passive:false});
window.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k);}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();buttonDirs.clear();});
for(let b of document.querySelectorAll('[data-dir]')){let d=b.dataset.dir;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);buttonDirs.add(d);$('hint').style.opacity='0';});for(let evt of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(evt,()=>buttonDirs.delete(d));}
$('inside').onclick=()=>select('inside');$('outside').onclick=()=>select('outside');$('recenter').onclick=()=>{reset();hint('Исходное положение');};$('snow').onclick=()=>{snow=!snow;$('snow').classList.toggle('active',snow);};$('info').onclick=()=>$('help').hidden=false;$('closeHelp').onclick=$('understood').onclick=()=>$('help').hidden=true;
function orientation(e){if(!gyroEnabled||mode!=='inside'||e.alpha==null||e.beta==null)return;if(!orientationBase){orientationBase={alpha:e.alpha,beta:e.beta,yaw,pitch};return;}let d=((e.alpha-orientationBase.alpha+540)%360-180)*Math.PI/180;yaw=orientationBase.yaw-d;pitch=clamp(orientationBase.pitch+(e.beta-orientationBase.beta)*Math.PI/180,-1.24,1.24);}
window.addEventListener('deviceorientation',orientation);
$('gyro').onclick=async()=>{if(gyroEnabled){gyroEnabled=false;orientationBase=null;$('gyro').classList.remove('active');return;}
 try{if(typeof DeviceOrientationEvent==='undefined')throw Error('Датчик недоступен');if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error('Нет разрешения на датчик');gyroEnabled=true;orientationBase=null;$('gyro').classList.add('active');notify('Поворачивайте телефон, чтобы осмотреться.');}catch(e){notify('Датчик ориентации недоступен. Используйте управление пальцем.');}};
let pendingStart = null;

function cancelStart() {
  pendingStart?.abort();
  pendingStart = null;
  $('ar').disabled = false;
}

async function cameraAR(signal) {
  const camera = await navigator.mediaDevices.getUserMedia({
    video: {facingMode: {ideal: 'environment'}, width: {ideal: 1280}, height: {ideal: 720}},
    audio: false
  });
  // A permission prompt can resolve after the user has left AR.
  if (signal.aborted) {
    camera.getTracks().forEach(track => track.stop());
    return;
  }
  stream = camera;
  video.srcObject = stream;
  document.body.classList.add('camera');
  await video.play();
  if (signal.aborted) return;
  select('ar');
  orbitDist = 33;
  notify('Камера включена. Вращайте и масштабируйте шар пальцами.');
}

let xrSupported=false;const appleAR=$('appleAR');try{if(appleAR.relList.supports('ar')){appleAR.hidden=false;$('arState').textContent='Для пространственного размещения на iPhone также доступна кнопка AR на iPhone.';}}catch(_){}
if(gl&&navigator.xr)navigator.xr.isSessionSupported('immersive-ar').then(s=>{xrSupported=s;$('arState').textContent=s?'WebXR доступен на этом устройстве.':'WebXR недоступен: можно использовать режим камеры.';}).catch(()=>{});
$('ar').onclick = async () => {
  if (!ready || pendingStart || xrSession || stream) return;
  pendingStart = new AbortController();
  const {signal} = pendingStart;
  $('ar').disabled = true;
  notify('Запуск AR… Разрешите доступ к камере.', 15000);
  const timeout = setTimeout(() => {
    select('outside');
    notify('Запуск AR занял слишком много времени. Проверьте доступ к камере и нажмите WebAR ещё раз.', 7000);
  }, 15000);
  signal.addEventListener('abort', () => {
    clearTimeout(timeout);
    $('notice').hidden = true;
  }, {once: true});
  try {
    if (xrSupported) {
      try {
        await startXR(signal);
        return;
      } catch (error) {
        if (signal.aborted) return;
        console.warn('WebXR unavailable', error);
      }
    }
    await cameraAR(signal);
  } catch (error) {
    if (signal.aborted) return;
    select('outside');
    notify('Не удалось включить камеру. Проверьте разрешения браузера и повторите попытку.', 6000);
  } finally {
    clearTimeout(timeout);
    if (!signal.aborted) {
      pendingStart = null;
      $('ar').disabled = false;
    }
  }
};
window.addEventListener('pagehide', () => {
  if (pendingStart || stream) select('outside');
  xrSession?.end().catch(console.warn);
});

async function startXR(signal) {
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['local'],
    optionalFeatures: ['hit-test', 'dom-overlay'],
    domOverlay: {root: $('xrOverlay')}
  });
  const close = () => session.end().catch(console.warn);
  if (signal.aborted) return close();
  signal.addEventListener('abort', close, {once: true});
  let layer, reference;
  try {
    await gl.makeXRCompatible();
    layer = new XRWebGLLayer(session, gl, {alpha:true, antialias:true});
    session.updateRenderState({baseLayer:layer, depthNear:.03, depthFar:60});
    reference = await session.requestReferenceSpace('local');
    // Wait for a tracked frame before switching off the regular 3D view.
    await new Promise(resolve => {
      function checkPose(time, frame) {
        if (signal.aborted || frame.getViewerPose(reference)) resolve();
        else session.requestAnimationFrame(checkPose);
      }
      session.requestAnimationFrame(checkPose);
    });
  } catch (error) {
    await close();
    throw error;
  } finally {
    signal.removeEventListener('abort', close);
  }
  if (signal.aborted) return;
  xrRef = reference;
  xrSession = session;
  xrAnchor = xrHit = null;
  $('notice').hidden = true;
  $('xrOverlay').hidden = false;
  $('xrTip').textContent = 'Коснитесь экрана, чтобы поставить шар.';
  let candidate = null;
  const scale = .07;
  // Plane detection is optional and may never produce a hit.
  if (session.requestHitTestSource) {
    session.requestReferenceSpace('viewer')
      .then(space => session.requestHitTestSource({space}))
      .then(source => {
        if (session === xrSession) xrHit = source;
        else source.cancel();
      }).catch(console.warn);
  }
 session.addEventListener('select',()=>{if(candidate){xrAnchor=[...candidate];$('xrTip').textContent='Шар установлен. Обойдите его с разных сторон.';}});
 session.addEventListener('end',()=>{xrSession=null;xrRef=null;xrAnchor=null;xrHit=null;$('xrOverlay').hidden=true;select('outside');});$('xrExit').onclick=()=>session.end();
 function frame(t,fr){session.requestAnimationFrame(frame);let pose=fr.getViewerPose(xrRef);if(!pose)return;let vv=pose.views[0];let p=vv.transform.position,mat=vv.transform.matrix;
 if(xrHit){let results=fr.getHitTestResults(xrHit);let hp=results[0]?.getPose(xrRef)?.transform.position;if(hp)candidate=[hp.x,hp.y+.09,hp.z];}if(!candidate){candidate=[p.x-mat[8]*1.55,p.y-.65,p.z-mat[10]*1.55];}
 gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
 // Preview at the detected location until the user taps. A true WebXR world-space anchor stores the measured translation.
 let anchor=xrAnchor||candidate;if(!anchor){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);return;}
 let model=transform(anchor,scale);
 for(let v of pose.views){let port=layer.getViewport(v);gl.viewport(port.x,port.y,port.width,port.height);let cam=[(v.transform.position.x-anchor[0])/scale,(v.transform.position.y-anchor[1])/scale,(v.transform.position.z-anchor[2])/scale];render(mm(v.projectionMatrix,mm(v.transform.inverse.matrix,model)),cam,[0,0,-1],port.width/port.height,.8,t/1000,true,true,scale);}
 }
 session.requestAnimationFrame(frame);

}
let softwareQuality=850,soft=null,softFrame=0,softRaster=null,softSnow=[],softStars=[],lastPaint=0;
async function loadSoftware(){let r=await fetch('assets/snowglobe-lod.bin', {signal: modelRequest.signal});if(!r.ok)throw Error('LOD unavailable');let b=await r.arrayBuffer(),head=new Uint32Array(b,0,2),nv=head[0],nt=head[1],v=new Float32Array(b,8,nv*3),idx=new Uint32Array(b,8+nv*12,nt*3),col=new Uint32Array(b,8+nv*12+nt*12,nt);
 soft={nv,nt,v,idx,col,cx:new Float32Array(nv),cy:new Float32Array(nv),cz:new Float32Array(nv),sx:new Float32Array(nv),sy:new Float32Array(nv),iz:new Float32Array(nv),out:new Uint8Array(nv)};
 for(let i=0;i<620;i++)softSnow.push([Math.random()*TAU,Math.sqrt(Math.random())*8,Math.random()*10,.35+Math.random()*.7,Math.random()]);
 for(let i=0;i<420;i++){let a=Math.random()*TAU, yy=.1+Math.random()*.9,rr=Math.sqrt(1-yy*yy);softStars.push([Math.cos(a)*rr*65,yy*65,Math.sin(a)*rr*65,Math.random()]);}
 ready=true;$('loading').hidden=true;document.body.dataset.ready='true';document.body.dataset.renderer='software';console.info('Software 3D renderer: '+nt+' lit triangles');setTimeout(()=>$('hint').style.opacity='0',6000);}
function renderSoftware(c,w,h,t){
 if(t-lastPaint<.035)return;lastPaint=t;const ts=performance.now(),S=soft,near=.075,F=h*.5/Math.tan(c.fov*.5),H=w*.5,K=h*.5,m=c.view,ar=mode==='ar',outer=mode!=='inside';
 if(!softRaster||softRaster.w!==w||softRaster.h!==h){let im=ctx.createImageData(w,h);softRaster={w,h,im,pix:new Uint32Array(im.data.buffer),depth:new Float32Array(w*h)};}
 const {im,pix,depth}=softRaster;depth.fill(0);
 if(ar)pix.fill(0);else{for(let y=0;y<h;y++){let a=clamp((1-y/h)*.82+c.f[1]*.45,0,1),r=Math.round(96-67*a),g=Math.round(139-96*a),b=Math.round(168-95*a);pix.fill((255<<24)|(b<<16)|(g<<8)|r,y*w,(y+1)*w);}}
 for(let i=0,j=0;i<S.nv;i++,j+=3){let x=S.v[j],y=S.v[j+1],z=S.v[j+2],cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cz=-(m[2]*x+m[6]*y+m[10]*z+m[14]);S.cx[i]=cx;S.cy[i]=cy;S.cz[i]=cz;let iz=1/Math.max(near,cz),sx=H+cx*F*iz,sy=K-cy*F*iz;S.sx[i]=sx;S.sy[i]=sy;S.iz[i]=iz;S.out[i]=(cz<near?16:0)|(sx<0?1:0)|(sx>=w?2:0)|(sy<0?4:0)|(sy>=h?8:0);}
 function tri(ax,ay,az,bx,by,bz,cx,cy,cz,color){
  let x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
  if(x1<x0||y1<y0)return;let area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(area)<.20)return;
  // Barycentric rasterization, reciprocal-depth z-buffer, near-plane clipping below. No billboard geometry.
  let inv=1/area,du=(cy-ay)*inv,dv=-(by-ay)*inv,dyu=-(cx-ax)*inv,dyv=(bx-ax)*inv;
  let u0=((x0+.5-ax)*(cy-ay)-(y0+.5-ay)*(cx-ax))*inv,v0=((bx-ax)*(y0+.5-ay)-(by-ay)*(x0+.5-ax))*inv;
  for(let y=y0;y<=y1;y++){let u=u0+(y-y0)*dyu,v=v0+(y-y0)*dyv,k=y*w+x0;for(let x=x0;x<=x1;x++,k++,u+=du,v+=dv){if(u>=-.001&&v>=-.001&&u+v<=1.001){let iz=az+u*(bz-az)+v*(cz-az);if(iz>depth[k]){depth[k]=iz;pix[k]=color;}}}}
 }
 for(let i=0,j=0;i<S.nt;i++,j+=3){let a=S.idx[j],b=S.idx[j+1],d=S.idx[j+2],color=S.col[i],flag=S.out[a]|S.out[b]|S.out[d];if((S.out[a]&S.out[b]&S.out[d])!==0)continue;
  if(!(flag&16)){tri(S.sx[a],S.sy[a],S.iz[a],S.sx[b],S.sy[b],S.iz[b],S.sx[d],S.sy[d],S.iz[d],color);continue;}
  let poly=[[S.cx[a],S.cy[a],S.cz[a]],[S.cx[b],S.cy[b],S.cz[b]],[S.cx[d],S.cy[d],S.cz[d]]],clip=[];
  for(let k=0;k<3;k++){let p=poly[k],q=poly[(k+1)%3];if(p[2]>=near)clip.push(p);if((p[2]>=near)!==(q[2]>=near)){let f=(near-p[2])/(q[2]-p[2]);clip.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,near]);}}
  if(clip.length<3)continue;let p=clip.map(a=>[H+a[0]*F/a[2],K-a[1]*F/a[2],1/a[2]]);for(let k=1;k+1<p.length;k++)tri(...p[0],...p[k],...p[k+1],color);
 }
 function project(x,y,z){let a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13],d=-(m[2]*x+m[6]*y+m[10]*z+m[14]);return d>=near?[H+a*F/d,K-b*F/d,1/d]:null;}
 if(!ar){
 for(let s of softStars){let p=project(s[0],s[1],s[2]);if(!p)continue;let x=Math.round(p[0]),y=Math.round(p[1]);if(x>=0&&x<w&&y>=0&&y<h&&depth[y*w+x]===0){let l=Math.round(150+s[3]*100);pix[y*w+x]=(255<<24)|(Math.min(255,l+15)<<16)|(l<<8)|Math.max(0,l-15);}}
 let moon=project(-29,46,-39);if(moon){let mx=moon[0],my=moon[1],r=F*moon[2]*1.65;for(let y=Math.max(0,Math.floor(my-r*2));y<=Math.min(h-1,Math.ceil(my+r*2));y++)for(let x=Math.max(0,Math.floor(mx-r*2));x<=Math.min(w-1,Math.ceil(mx+r*2));x++){let k=y*w+x,d=Math.hypot(x-mx,y-my)/r;if(depth[k]||d>2)continue;let a=d<1?.88:.2*Math.exp(-(d-1)*3),col=pix[k],rr=Math.round((col&255)*(1-a)+231*a),g=Math.round(((col>>8)&255)*(1-a)+245*a),b=Math.round(((col>>16)&255)*(1-a)+250*a);pix[k]=(255<<24)|(b<<16)|(g<<8)|rr;}}}
 // True 3D snowflakes: projected from animated world-space points, depth-tested.
 if(snow)for(let s of softSnow){let p=project(Math.cos(s[0])*s[1]+Math.sin(t*.6+s[2])*.24,((s[2]-t*s[3])%10+10)%10+.12,Math.sin(s[0])*s[1]+Math.cos(t*.5+s[2])*.22);if(!p)continue;let size=clamp(F*p[2]*(.009+s[4]*.009),.65,4.2),cx=Math.round(p[0]),cy=Math.round(p[1]);for(let y=Math.max(0,Math.floor(cy-size));y<=Math.min(h-1,Math.ceil(cy+size));y++)for(let x=Math.max(0,Math.floor(cx-size));x<=Math.min(w-1,Math.ceil(cx+size));x++){let k=y*w+x,d=Math.hypot(x-cx,y-cy)/size;if(d>1||p[2]<depth[k])continue;let a=.85*(1-d*.75),col=pix[k],r=Math.round((col&255)*(1-a)+239*a),g=Math.round(((col>>8)&255)*(1-a)+248*a),b=Math.round(((col>>16)&255)*(1-a)+255*a);pix[k]=(255<<24)|(b<<16)|(g<<8)|r;}}
 ctx.putImageData(im,0,0);
 // Analytic projection of the true spherical glass silhouette, clipped at the ground.
 if(outer){let C=[0,4.1,0],R=9.47,delta=sub(c.eye,C),D=Math.hypot(...delta),v=unit(delta),U=unit(cross([0,1,0],v)),W=cross(v,U),T=add(C,mul(v,R*R/D)),rr=R*Math.sqrt(Math.max(0,1-R*R/(D*D)));
 let center=project(...C);if(center){let rad=F*R/Math.sqrt(Math.max(1,D*D-R*R));ctx.save();const contour=(factor,from,to)=>{ctx.beginPath();let drawing=false;for(let i=0;i<=120;i++){let a=from+(to-from)*i/120,p=add(T,add(mul(U,rr*factor*Math.cos(a)),mul(W,rr*factor*Math.sin(a))));let q=p[1]>=0?project(...p):null;if(!q){drawing=false;continue;}if(drawing)ctx.lineTo(q[0],q[1]);else{ctx.moveTo(q[0],q[1]);drawing=true;}}ctx.stroke();};
 ctx.lineWidth=Math.max(2,rad*.031);ctx.strokeStyle='rgba(195,237,251,.12)';contour(1,0,TAU);ctx.lineWidth=Math.max(1,rad*.006);ctx.strokeStyle='rgba(218,248,255,.55)';contour(1,0,TAU);ctx.lineWidth=rad*.022;ctx.strokeStyle='rgba(235,252,255,.17)';ctx.lineCap='round';contour(.93,.65,1.9);ctx.restore();}}
 let cost=performance.now()-ts;if(++softFrame%15===0&&cost>110&&softwareQuality>520)softwareQuality-=70;
}

loadModel().catch(modelFailed);
requestAnimationFrame(loop);
