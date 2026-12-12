'use strict';
const $=q=>document.querySelector(q), cv=$('canvas'), pen=cv.getContext('2d'),
targets=$('#targets'), list=$('#list'), card=$('article'), caption=$('#caption'),
viewer=$('dialog'),
tau=2*Math.PI, motion=matchMedia('(prefers-reduced-motion: reduce)'),
small=matchMedia('(max-width:850px),(max-aspect-ratio:1/1)');
let seen=new Set();
try{seen=new Set(JSON.parse(localStorage.getItem('siyu.sky.v1')||'[]'))}catch{}
let galaxy=-1, selected=-1, W,H,D,portrait,compact,phase=0,turn=0,tilt=0,drag,travel=1,last=0,from=[],layout=[],nodes=[],sound,timer;
let seed=44321;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function spot(c,x,y,size,color,alpha=1){
 let g=c.createRadialGradient(x,y,0,x,y,size);
 g.addColorStop(0,color);g.addColorStop(.23,color+'71');g.addColorStop(1,color+'00');
 c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2);c.globalAlpha=1;
}
function dot(c,x,y,size,color){c.beginPath();c.arc(x,y,size,0,tau);c.fillStyle=color;c.fill()}
function sheet(n){let el=document.createElement('canvas');el.width=el.height=n;return el.getContext('2d')}
// Three tapered streams. Store points in the orbital plane, including height;
// projection happens after rotation, so the grains themselves stay round.
function dust(k){
 const bands=Array.from({length:4},()=>[]);
 for(let i=0;i<20400;i++){
  const t=Math.sqrt(rand()),arm=i%3,
   radius=.085+.97*t,spread=(rand()+rand()+rand()-1.5),
   a=arm*tau/3+4.06*t+(k?.34:-.22)+spread*(.078+.085*(1-t)),
   height=(rand()+rand()+rand()-1.5)*(.023+.018*t),
   light=rand()*(1-.76*t**12);
  bands[Math.min(3,Math.floor(light*4))].push(radius*Math.cos(a),radius*Math.sin(a),height,.45+rand()**3)
 }
 return bands.map(b=>new Float32Array(b))
}
const clouds=[dust(0),dust(1)],bg=sheet(1);
const hues=[['#7386ff55','#91aaff93','#b5ceffbd','#ebf9ffef'],['#cc5bad57','#ee93d993','#ffc6eebd','#fff4fdef']];
function particles(k,R,b,rotation){
 const c=pen,co=Math.cos(rotation),si=Math.sin(rotation),elev=Math.sqrt(1-b*b);
 const stride=R<210?12:R<345?8:4;
 const size=Math.max(.62,Math.min(1.58,R/445));
 c.globalCompositeOperation='lighter';
 for(let j=0;j<4;j++){
  const pts=clouds[k][j];c.fillStyle=hues[k][j];
  for(let n=0;n<pts.length;n+=stride){
   const u=pts[n]*co-pts[n+1]*si,v=pts[n]*si+pts[n+1]*co,
    z=v*elev+pts[n+2]*b,m=1/(1-.28*z),x=u*R*m,y=(v*b-pts[n+2]*elev)*R*m,
    d=size*m*(.65+.27*j)*pts[n+3];
   c.fillRect(x,y,d,d);
   if(j===3&&n%100===0)c.fillRect(x-d,y-d,2*d,2*d)
  }
 }
 c.globalCompositeOperation='source-over'
}
function orbit(c,d,R,b,col){
 // Perspective projection of a circle on the tilted galactic plane.
 const q=.28*d*Math.sqrt(1-b*b),f=1-q*q;
 c.beginPath();c.ellipse(0,R*b*d*q/f,R*d/Math.sqrt(f),R*b*d/f,0,0,tau);
 c.strokeStyle=col+'49';c.lineWidth=.86;c.stroke()
}
function sky(){
 bg.canvas.width=W*D;bg.canvas.height=H*D;bg.scale(D,D);
 bg.fillStyle='#010108';bg.fillRect(0,0,W,H);
 spot(bg,.22*W,.51*H,W*.54,'#172b7b',.25);spot(bg,.79*W,.48*H,W*.52,'#701c63',.2);
 for(let i=0;i<W*H/1580;i++){
  const x=rand()*W,y=rand()*H,s=rand()**6;
  bg.globalAlpha=.19+rand()*.54;dot(bg,x,y,.35+s*.78,i%3?'#e0deff':'#b8dfff');
  if(s>.94){spot(bg,x,y,7,'#b5cdff',.4);bg.fillStyle='#ffffff77';bg.fillRect(x-4,y,8,.55);bg.fillRect(x,y-4,.55,8)}
 }
}
function resize(){
 W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,2);compact=small.matches;portrait=H>W*1.08&&H>560;
 cv.width=W*D;cv.height=H*D;pen.setTransform(D,0,0,D,0,0);sky();travel=1;layout=[];
}
function coords(k){
 let side=k?1:-1,s=compact&&H>560;
 if(galaxy<0)return portrait?[W*(.5+.045*side),H*(.493+.168*side),Math.min(W*.435,H*.17),side*.245,.40]:
 [W*(.5+.232*side),H*(.50-.046*side),Math.min(W*.207,H*.349),side*.275,.36];
 if(galaxy!==k)return [W*(.5+side*1.55),H*.18,W*.1,side*.4,.47];
 if(selected>=0)return [W*(s?.5:.443),H*(s?.26:.48),Math.min(W,H)*1.13,side*.125,.225];
 return [W*(compact?.5:.56),H*(s?.435:.46),Math.min(W*(compact?.43:.369),H*(s?.347:.59)),side*.085,portrait?.69:.49];
}
// The front and rear halves share their tilt but receive different light.
// The opaque planet hides the far bands, with fine gaps at the outer edge.
function ring(c,r,i,front){
 const col=worlds[i][2],lean=[-.15,.21,-.24,.12,-.19,.16,-.2,.21,.27,-.14][i];
 c.save();c.rotate(lean+Math.sin(phase*.62+i)*.045);
 c.scale(1,.245+.042*Math.sin(i*4+phase*.52));
 const span=i%3===0?2.03:1.87;
 function band(inner,outer,ink){
  c.beginPath();c.arc(0,0,r*(inner+outer)/2,front?0:Math.PI,front?Math.PI:tau);
  c.lineWidth=r*(outer-inner);c.strokeStyle=ink;c.stroke()
 }
 let ice=c.createLinearGradient(-r*span,0,r*span,0);
 ice.addColorStop(0,'#fffaffef');ice.addColorStop(.15,col+'ef');
 ice.addColorStop(.39,'#fffaffac');ice.addColorStop(.7,col+'d6');ice.addColorStop(1,'#fff9ffee');
 c.globalAlpha=front?1:.72;
 band(1.23,span,ice);
 band(1.245,1.28,'#ffffffa0');
 band(1.38,1.46,col+'70');
 band(span-.14,span-.09,'#29214674');
 band(span-.04,span,'#fffafaad');
 if(r>52){
  band(span+.043,span+.056,'#fffaff94');
  band(1.135,1.187,col+'85');
  for(let n=0;n<230;n++){
   const f=(front?0:Math.PI)+Math.PI*((n*.618033+phase*.045)%1),d=r*(span+.02+.16*Math.sin(47*n));
   c.fillStyle=n%2?col:'#ffffff';c.fillRect(d*Math.cos(f),d*Math.sin(f),1.3,4)
  }
 }
 c.restore()
}
function planet(x,y,r,i){
 const c=pen,col=worlds[i][2],hasRing=[0,2,4,5,7,9].includes(i)||i===selected;
 c.save();c.translate(x,y);
 spot(c,0,0,r*2.15,col,.49);
 if(hasRing)ring(c,r,i,false);
 let g=c.createRadialGradient(-r*.33,-r*.42,.01*r,-.16*r,-.21*r,1.33*r);
 for(const [s,t] of [[0,'#ffffff'],[.19,col],[.48,col],[.88,'#2c2847'],[1,col]])g.addColorStop(s,t);
 dot(c,0,0,r,g);
 spot(c,-.3*r,-.42*r,.72*r,'#ffffff',.72);
 if(hasRing)ring(c,r,i,true);
 // Atmospheric scattering softens the ring where it crosses the limb.
 let rim=c.createRadialGradient(0,0,r*.69,0,0,r);
 rim.addColorStop(0,'#ffffff00');rim.addColorStop(.76,col+'72');rim.addColorStop(1,'#fff9ffef');
 dot(c,0,0,r,rim);
 if(i===selected&&r>50){
  let a=phase*.83;dot(c,r*1.26*Math.cos(a),-r*(1.14+.2*Math.sin(a)),r*.084,'#ddd7fa')
 }
 c.restore()
}
// A tiny survey probe follows the selected world. Its orbit is projected
// separately so the solar panels keep their proportions on narrow screens.
function probe(x,y,r){
 const c=pen,t=phase*1.7;
 c.save();c.translate(x-r*1.58,y+r*(-.63+.32*Math.sin(t)));
 c.rotate(-.32+.16*Math.cos(t));c.scale(r/108,r/108);
 for(let i=1;i<26;i++)dot(c,-13-i*2,Math.sin(i+t)*3,1.8-i/16,'#d4e7ffad');
 c.fillStyle='#e9e5fb';c.fillRect(-16,-1,32,2);
 for(const x0 of [-29,10]){
  c.fillStyle='#b2cfff';c.fillRect(x0,-7,19,14);
  c.fillStyle='#4a5392';
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)c.fillRect(x0+1+i*6,-6+j*6.5,5,5.5)
 }
 c.fillStyle='#eaeaff';c.fillRect(-7,-10,14,20);c.fillRect(-.8,-18,1.6,9);
 dot(c,0,0,5,'#303154');dot(c,-1,-1,2,'#8af9ff');spot(c,0,-18,9,'#ffbb98');dot(c,0,-18,2,'white');c.restore()
}
let flightOrigin=null;
function place(el,x,y){el.style.left=x+'px';el.style.top=y+'px'}
const angles=[3.72,5.07,.11,1.47,2.91],orbits=[.285,.435,.58,.733,.89];
const glints=worlds.map(w=>{
 const s=sheet(48);spot(s,24,24,24,w[2]);dot(s,24,24,2.8,'#fff');return s.canvas
});
function flyby(k,cx,cy,r,p){
 // Close grains move faster than the spiral behind the planet.
 const c=pen;c.save();c.globalCompositeOperation='lighter';
 const sprite=glints[k*5+2];
 for(let n=1;n<=650;n++){
  const t=((n*.618034+phase*.16)%1)*2-1,
   offset=Math.sin(83*n)*.19+Math.sin(7*n)*.17,
   x=t*3.9,y=.52+.13*x-.049*x*x+offset,
   size=r*(.026+.134*(.5+.5*Math.sin(n*21))**4);
  c.globalAlpha=p*(.36+.26*Math.cos(phase*4+n))*(Math.abs(x)<1?.35:1);
  c.drawImage(sprite,cx+x*r-size,cy+y*r-size,size*2,size*2)
 }
 c.restore()
}
function drawGalaxy(k){
 const c=pen,side=k?1:-1,col=k?'#ffb1df':'#8dbdff',active=galaxy===k,detail=active&&selected>=0;
 let goal=coords(k),p=1-(1-travel)**3,
 [x,y,R,a,b]=layout[k]=goal.map((v,i)=>v*p+(from[k]?.[i]??v)*(1-p));
 if(x+R*1.4<0||x-R*1.4>W)return;
 let rot=phase*.32*side+turn,angle=a+tilt*.13,focus=detail?p:0;
 b=Math.max(.17,Math.min(.88,b+tilt*.22));
 let coreX=x+focus*R*.22,coreY=y-focus*R*.197;
 c.save();c.translate(coreX,coreY);c.rotate(angle);
 c.globalCompositeOperation='lighter';
 c.save();c.scale(1,b+.18);spot(c,0,0,R*1.55,k?'#a52386':'#2139e8',.22);c.restore();
 for(const d of orbits)orbit(c,d,R,b,col);
 particles(k,R,b,rot);
 c.globalCompositeOperation='lighter';
 spot(c,0,0,R*.33,col,.76);spot(c,0,0,R*.142,'#ffffff',.96);
 spot(c,0,0,R*.082,'#ffffff',.94);dot(c,0,0,R*.021,'white');c.restore();
 if(galaxy<0){
  let el=nodes[k],height=R*1.46+38;
  place(el,x,y+R*.66-height*.5);el.style.width=2*R+'px';el.style.height=height+'px'
 }
 if(detail){
  let mobile=compact&&H>560;
  let rad=Math.min(W*(mobile?.151:.119),H*(mobile?.097:.214));
  let dest=coords(k),src=flightOrigin||[x,y,rad*.28];
  let cx=src[0]*(1-p)+dest[0]*p,cy=src[1]*(1-p)+dest[1]*p,cr=src[2]*(1-p)+rad*p;
  planet(cx,cy,cr,selected);flyby(k,cx,cy,cr,p);probe(cx,cy,cr);
  place(caption,cx,cy+cr+(mobile?20:49));caption.style.opacity=p;return
 }
 for(let j=0;j<5;j++){
  let i=k*5+j,f=angles[j]+turn+phase*(.24-.026*j)*side,d=orbits[j],
   z=d*Math.sin(f),m=1/(1-.28*z*Math.sqrt(1-b*b)),
   u=d*R*m*Math.cos(f),v=z*R*m*b,
   px=x+u*Math.cos(angle)-v*Math.sin(angle),py=y+u*Math.sin(angle)+v*Math.cos(angle),
   rad=R*(active?.06:.049)*m;
  planet(px,py,rad,i);
  if(active){
   let el=nodes[j];place(el,px,py);el.style.width=el.style.height=2.16*rad+'px';
   el.firstChild.style.transform='translateX(-50%) translateX('+Math.max(52-px,Math.min(0,W-px-52))+'px)'
  }
 }
}
function frame(now){
 if(document.hidden||now-last<31){requestAnimationFrame(frame);return}
 let dt=Math.min(.08,(now-last)/1000);last=now;
 if(!motion.matches&&!drag)phase+=dt*.17;
 travel=motion.matches?1:Math.min(1,travel+dt*1.45);
 pen.drawImage(bg.canvas,0,0,W,H);drawGalaxy(0);drawGalaxy(1);
 if(!motion.matches||travel<1)requestAnimationFrame(frame)
}
let gallery=[],slide=0;
function showSlide(n){
 slide=(n+gallery.length)%gallery.length;
 const [file,label]=gallery[slide],img=viewer.querySelector('img');
 viewer.classList.remove('zoom');
 img.src=file+'.jpg';img.alt=label;
 viewer.querySelector('output').textContent=(slide+1)+' / '+gallery.length+'　'+label;
 viewer.querySelectorAll('[data-step]').forEach(el=>el.hidden=gallery.length<2);
 if(!viewer.open)viewer.showModal();
 viewer.querySelector('.stage').scrollTo(0,0)
}
function story(i){
 const [en,cn,color,title,body,imgs=[]]=worlds[i];
 gallery=imgs;card.style.setProperty('--accent',color);
 card.setAttribute('aria-label',cn);
 const pic=([file,label],n)=>'<button class="pic" data-slide="'+n+'"><img loading="lazy" src="'+file+'.jpg" alt="'+label+'"><small>'+label+'　↗</small></button>';
 card.innerHTML='<h2>'+en+'</h2><h3>'+title+'</h3>'+
 (i>=5?imgs.slice(0,1).map(pic).join(''):'')+body+
 imgs.map(pic).slice(i>=5?1:0).join('')+
 '<div class="controls"><button id="prev" aria-label="上一颗星">←</button><button class="back">返回星系</button><button id="next" aria-label="下一颗星">→</button></div>';
 card.scrollTop=0;
 $('#prev').onclick=()=>go(galaxy,galaxy*5+(i+4)%5);
 $('#next').onclick=()=>go(galaxy,galaxy*5+(i+1)%5);
 card.querySelector('.back').onclick=()=>go(galaxy);
 card.querySelectorAll('.pic').forEach(btn=>btn.onclick=()=>showSlide(+btn.dataset.slide))
}
viewer.querySelector('img').onclick=()=>viewer.classList.toggle('zoom');
viewer.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>showSlide(slide+Number(b.dataset.step)));
viewer.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showSlide(slide+(e.key==='ArrowLeft'?-1:1))}};
viewer.onclick=e=>{if(e.target===viewer||e.target.classList.contains('stage'))viewer.close()};
function button(parent,cls,label,color,action){
 let b=document.createElement('button');b.className=cls;b.innerHTML=label;
 b.style.setProperty('--accent',color);b.onclick=action;parent.append(b);return b
}
function go(k,i=-1){
 let node=selected<0&&i>=0&&galaxy===k?nodes[i%5]:null;
 flightOrigin=node?.style.left?[parseFloat(node.style.left),parseFloat(node.style.top),node.offsetWidth/2]:null;
 from=layout.slice();travel=0;galaxy=k;selected=i;turn=tilt=0;
 targets.replaceChildren();nodes=[];list.replaceChildren();
 document.body.classList.toggle('detail',i>=0);
 caption.hidden=card.hidden=i<0;
 if(i>=0){
  seen.add(i);try{localStorage.setItem('siyu.sky.v1',JSON.stringify([...seen]))}catch{}
  caption.textContent=worlds[i][0];caption.style.setProperty('--accent',worlds[i][2]);story(i);
 }
 if(k<0)names.forEach((name,j)=>{
  nodes.push(button(targets,'gate','<b>'+words[j]+'</b><small>'+name+'　↗</small>',j?'#ffd5ed':'#cce8ff',()=>go(j)))
 });
 else{
  list.innerHTML='<h2>'+words[k]+'</h2>';
  for(let n=k*5;n<k*5+5;n++){
   let [,name,color]=worlds[n],enter=()=>go(k,n);
   let item=button(list,'',name+(seen.has(n)?' ✓':''),color,enter);
   item.setAttribute('aria-current',n===i);
   if(i<0)nodes.push(button(targets,'orb','<span>'+name+'</span>',color,enter))
  }
 }
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',+b.dataset.g===k));
 $('#count').textContent='✦　'+seen.size+' / 10　已探索';
 $('#hint').textContent=i>=0?'← → 切换星球　·　Esc 返回':k<0?'点击星系进入　·　拖动旋转或倾斜':'点击星球阅读故事　·　拖动旋转或倾斜';
 if(sound&&timer)note(i<0?392:scale[i%scale.length],.07,1.6);
 if(i>=0)card.focus({preventScroll:true});
 if(motion.matches)requestAnimationFrame(frame);
}
let moved=false;
targets.onpointerdown=e=>{
 if(selected>=0)return;
 moved=false;drag={x:e.clientX,y:e.clientY,a:turn,b:tilt,id:e.pointerId};
};
targets.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)<6&&!moved)return;
 moved=true;targets.setPointerCapture(e.pointerId);
 turn=drag.a+dx/W*5;tilt=Math.max(-1.2,Math.min(1.2,drag.b+dy/H*3));
 if(motion.matches)requestAnimationFrame(frame)
};
window.onpointerup=window.onpointercancel=()=>drag=null;
targets.addEventListener('click',e=>{if(moved&&e.detail){e.stopPropagation();moved=false}},true);
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>go(+b.dataset.g));
$('#home').onclick=()=>go(-1);
window.onkeydown=e=>{
 if(viewer.open)return;
 if(e.key==='Escape')go(selected>=0?galaxy:-1);
 if(selected>=0&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();go(galaxy,galaxy*5+(selected+(e.key==='ArrowLeft'?4:1))%5)
 }
};
const scale=[261.63,329.63,392,493.88,587.33,523.25,392,329.63,293.66,440];
let beat=0;
function note(hz,volume,duration){
 let osc=sound.createOscillator(),env=sound.createGain(),t=sound.currentTime;
 osc.frequency.value=hz;env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(volume,t+duration*.16);
 env.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(env).connect(sound.destination);
 osc.start();osc.stop(t+duration)
}
function chord(){
 note(scale[beat%10],.036,5.6);
 if(beat%3===0){note([130.81,110,98,87.31][beat/3%4],.047,8);note(scale[(beat+2)%10]/2,.03,7)}
 beat++
}
$('#music').onclick=async()=>{
 let label=$('#music span');
 try{
  sound??=new (window.AudioContext||window.webkitAudioContext)();
  if(timer){clearInterval(timer);timer=null;await sound.suspend()}
  else{await sound.resume();chord();timer=setInterval(chord,2050)}
  $('#music').setAttribute('aria-pressed',!!timer);label.textContent=timer?'关闭声音':'开启声音';
 }catch{label.textContent='声音不可用'}
};
window.addEventListener('resize',()=>{resize();if(motion.matches)requestAnimationFrame(frame)});
motion.addEventListener('change',()=>requestAnimationFrame(frame));
resize();go(-1);if(!motion.matches)requestAnimationFrame(frame);
