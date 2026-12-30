export const W=480,H=270,calm=matchMedia('(prefers-reduced-motion: reduce)').matches
export const cv=document.getElementById('c'),g=cv.getContext('2d')
export const view={S:4,shake:0,muted:false}
let ac,noiseBuf
export const wake=()=>{ac??=new(window.AudioContext||webkitAudioContext)();ac.resume()}
export const beep=(f,l=.06,v=.04,type='square',to=f)=>{globalThis.snd?.push([snd.t,'b',f,l,v,type,to]);if(!ac||view.muted)return;const o=ac.createOscillator(),n=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+l);n.gain.setValueAtTime(v,t);n.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(n).connect(ac.destination);o.start();o.stop(t+l)}
export const hiss=(l=.1,v=.05,freq=1200)=>{globalThis.snd?.push([snd.t,'h',l,v,freq]);if(!ac||view.muted)return;if(!noiseBuf){noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}const s=ac.createBufferSource(),f=ac.createBiquadFilter(),n=ac.createGain(),t=ac.currentTime;s.buffer=noiseBuf;f.type='lowpass';f.frequency.value=freq;n.gain.setValueAtTime(v,t);n.gain.exponentialRampToValueAtTime(.0001,t+l);s.connect(f).connect(n).connect(ac.destination);s.start(t,Math.random()*.5,l)}
export const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t
export const B=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h))}
export const T=(s,a,b,size,c,al='left')=>{g.font=`${size}px VT323, monospace`;g.fillStyle=c;g.textAlign=al;g.textBaseline='top';g.fillText(s,a,b)}
export const wide=(s,size)=>{g.font=`${size}px VT323, monospace`;return g.measureText(s).width}
export const wrap=(s,w,size)=>{const o=[''];for(const k of s.split(' ')){const n=o.at(-1)?o.at(-1)+' '+k:k;if(wide(n,size)<=w)o[o.length-1]=n;else o.push(k)}return o}
export const poly=(pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
export const inside=(x,y,[a,b,w,h],pad=0)=>x>=a-pad&&x<=a+w+pad&&y>=b-pad&&y<=b+h+pad
export function bubble(s,shown,cx,y,maxW=150,size=18,bg='#efe6c8',ink='#2c2a20'){if(!s)return;const ls=wrap(s,maxW,size),lh=size*.84,h=ls.length*lh+8,wd=Math.max(...ls.map(l=>wide(l,size)))+14,X=clamp(cx-wd/2,4,W-wd-4);B(X-1,y-1,wd+2,h+2,'#15140f');B(X,y,wd,h,bg);const tx=clamp(cx-4,X+6,X+wd-14);B(tx,y+h,8,4,bg);B(tx+3,y+h+4,4,3,bg);let n=Math.floor(shown);ls.forEach((l,k)=>{T(l.slice(0,Math.max(0,n)),X+7,y+2+k*lh,size,ink);n-=l.length+1})}
/** The orange one. u is the size of one of their blocks; cx, by is where they stand. */
export function him(cx,by,u,o={}){const{look='',mood='',bob=0,c='#d2764f',clock=0,face=0,dead=false}=o,p=(a,b,w,h,k)=>B(cx+a*u,by+b*u+bob,Math.max(1,w*u),Math.max(1,h*u),k),D=o.dark||'#a9573a',L=o.light||'#e69372'
 if(look==='coat'){him(cx,by-15*u,u,{...o,look:'hat'});p(-9,-11,18,22,'#a5854c');p(-9,-11,3,22,'#7d6338');p(6,-11,3,22,'#7d6338');p(-1,-11,2,22,'#3d3728');p(-6,-12,5,4,'#c09c5c');p(1,-12,5,4,'#c09c5c');for(const y of[-5,0,5])p(2,y,1,1,'#2a261b');const k=Math.floor(clock*1.3)%5;if(k!==1){p(-5,-4,4,3,'#1c1a14');p(-4,-3,1,1,c);p(-2,-3,1,1,c)}if(k!==3){p(3,3,4,3,'#1c1a14');p(4,4,1,1,c);p(6,4,1,1,c)}return}
 p(-7,-10,14,9,c);p(-7,-10,14,1,L);p(-7,-2,14,1,D);p(-9,-7,2,3,c);p(7,-7,2,3,c);const run=o.run?Math.floor(clock*12)%2:0;[-6,-3,2,5].forEach((a,i)=>p(a,-1,1.4,run&&(i%2)?2:3,D))
 const e='#231a15',f=face*1.6,blink=clock%3.1<.12;if(dead){for(const a of[-4,2]){p(a+f,-8,.8,.8,e);p(a+1.2+f,-7,.8,.8,e);p(a+1.2+f,-8,.8,.8,e);p(a+f,-7,.8,.8,e)}}else if(blink){p(-4+f,-6,2,.5,e);p(2+f,-6,2,.5,e)}else{p(-4+f,-8,2,3,e);p(2+f,-8,2,3,e);if(mood==='shifty'){const s=Math.floor(clock*1.6)%2?-.6:.6;p(-3.6+s+f,-8,1,1,'#f4e9d2');p(2.6+s+f,-8,1,1,'#f4e9d2')}}
 if(mood==='tired'){p(-4+f,-8,2,1.4,D);p(2+f,-8,2,1.4,D);p(-4+f,-4.8,2,.6,'#7a4a55');p(2+f,-4.8,2,.6,'#7a4a55')}
 if(mood==='angry'){p(-4.6+f,-9.2,2,.9,e);p(-3+f,-8.6,1.4,.9,e);p(2.6+f,-9.2,2,.9,e);p(1.6+f,-8.6,1.4,.9,e)}
 if(mood==='happy')p(-1.6+f,-4.6,3.2,1.2,e)
 if(look==='stache'){p(-4,-4.6,3.6,1.4,'#241a12');p(.4,-4.6,3.6,1.4,'#241a12');p(-5,-5.4,1.4,1.2,'#241a12');p(3.6,-5.4,1.4,1.2,'#241a12')}
 if(look==='doctor'){p(-7,-2,14,3,'#d9d6c4');for(const a of[-5,1]){p(a,-9,4,.6,'#1c1a14');p(a,-5,4,.6,'#1c1a14');p(a,-9,.6,4,'#1c1a14');p(a+3.4,-9,.6,4,'#1c1a14')}p(-1.4,-7.6,2.8,.6,'#1c1a14');p(-7.5,-13,15,3,'#d9d6c4');p(-1,-12.6,2,.7,'#a63a2e');p(-.4,-13,.8,2,'#a63a2e')}
 if(look==='hat'){p(-9,-11,18,1.6,'#2c281d');p(-5,-15,10,4,'#3d3728');p(-5,-12,10,1,'#7a2c22')}
 if(look==='tie'){p(-1,-3.4,2,1,'#27406b');p(-.7,-2.4,1.4,3.6,'#33548c');p(-7,-10.6,14,1.4,'#3a2a20')}
 if(look==='sad'){p(-4.4,-9.4,2.4,.7,D);p(2,-9.4,2.4,.7,D);p(3,-4.6,1,1.6,'#8fb3b8')}
 if(look==='tape'){p(9,-6,3,3,'#e0b83c');p(12,-5,12,.8,'#f3e08a')}
 if(look==='swim'){p(-5,-9,4,3,'#2c2a30');p(1,-9,4,3,'#2c2a30')}}
export const scan=(a=.1)=>{for(let y=0;y<H;y+=2)B(0,y,W,.5,`rgba(0,0,0,${a})`);const v=g.createRadialGradient(240,130,110,240,135,300);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.6)');g.fillStyle=v;g.fillRect(0,0,W,H)}
/** Words that type themselves out. */
export const talker=()=>({s:'',n:0,say(s){this.s=s;this.n=0},step(dt,lo=300){const w=Math.floor(this.n);if(this.n<this.s.length){this.n=Math.min(this.s.length,this.n+dt*32);if(Math.floor(this.n)>w&&w%2===0)beep(lo+rnd(120),.03,.018)}}})
