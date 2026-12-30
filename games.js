// Five games, virtual points only.
class GameHost {
constructor(onChange){ this.onChange=onChange; }
setState(u){ Object.assign(this.state, typeof u==='function'?u(this.state):u); this.persist(); this.onChange(this.state); }
state = { open:false, note:'', view:'', pts:1000, stake:50, diff:1, sound:false, hud:'', msg:'', hist:{ascent:[],snake:[],merge:[],breaker:[],memory:[]}, best:{ascent:0,snake:0,merge:0,breaker:0,memory:0}, phase:'ready' };
G = {};
setCv = (el)=>{ if(el){ this.cv=el; this.cx=el.getContext('2d'); } };
setPad = (el)=>{ this.pad=el; };
mount(){ try{ const s=JSON.parse(localStorage.getItem('airdrop-games')||'null'); if(s) this.setState({pts:s.pts,best:Object.assign({},this.state.best,s.best),hist:Object.assign({},this.state.hist,s.hist)}); }catch(e){}
 const loop=(t)=>{ this.raf=requestAnimationFrame(loop); const v=this.state.view; if(v&&this.cx){ this['tick_'+v](t); this['draw_'+v](t); } }; this.raf=requestAnimationFrame(loop); }
unmount(){ cancelAnimationFrame(this.raf); }
persist(){ try{ localStorage.setItem('airdrop-games',JSON.stringify({pts:this.state.pts,best:this.state.best,hist:this.state.hist})); }catch(e){} }
ui(o){ for(const k in o){ if(this.state[k]!==o[k]){ this.setState(o); return; } } }
beep(f){ if(!this.state.sound) return; try{ this.ac=this.ac||new (window.AudioContext||window.webkitAudioContext)(); const o=this.ac.createOscillator(), g=this.ac.createGain(); o.frequency.value=f; g.gain.value=.05; o.connect(g); g.connect(this.ac.destination); o.start(); o.stop(this.ac.currentTime+.08);}catch(e){} }
record(game,text,score){ this.setState(s=>({ hist:Object.assign({},s.hist,{[game]:[text].concat(s.hist[game]).slice(0,8)}), best:Object.assign({},s.best,{[game]:Math.max(s.best[game],score)}) })); }
openGame(v){ this['new_'+v](); this.setState({view:v,msg:this.INTRO[v],phase:'ready'}); setTimeout(()=>{ if(this.pad) this.pad.focus({preventScroll:true}); },60); }
INTRO={ ascent:'Choose your points, then launch. Secure them before the climb ends.', snake:'Press Start. Steer with the arrow keys, swipe, or the direction pad.', merge:'Slide the tiles with the arrow keys or by swiping. Matching values combine.', breaker:'Press Start. Move the paddle with your pointer, finger or arrow keys.', memory:'Turn over two cards at a time and find all eight pairs.' };
bg(){ const c=this.cx; c.fillStyle='#030a33'; c.fillRect(0,0,640,400); c.strokeStyle='rgba(90,130,255,.12)'; c.lineWidth=1; for(let x=0;x<=640;x+=40){c.beginPath();c.moveTo(x,0);c.lineTo(x,400);c.stroke();} for(let y=0;y<=400;y+=40){c.beginPath();c.moveTo(0,y);c.lineTo(640,y);c.stroke();} }
text(s,x,y,size,col,w){ const c=this.cx; c.fillStyle=col||'#fff'; c.font=(w||700)+' '+size+'px Sora, sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(s,x,y); }
rr(x,y,w,h,r,fill){ const c=this.cx; c.fillStyle=fill; c.beginPath(); if(c.roundRect) c.roundRect(x,y,w,h,r); else c.rect(x,y,w,h); c.fill(); }
dot(x,y,r,fill,glow){ const c=this.cx; c.save(); c.shadowColor=fill; c.shadowBlur=glow||0; c.fillStyle=fill; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); c.restore(); }
overlay(a,b){ this.rr(150,150,340,100,14,'rgba(8,18,80,.94)'); this.text(a,320,184,26); this.text(b,320,220,13,'#b9c2e8',500); }
/* ascent */
new_ascent(){ this.G.a={mode:'idle',m:1,t0:0,crash:0,won:0}; }
act_ascent(){ const a=this.G.a; if(a.mode==='fly'){ if(!a.won){ a.won=Math.round(a.stake*a.m); this.setState(s=>({pts:s.pts+a.won,msg:'Secured at '+a.m.toFixed(2)+'×. '+a.won+' points returned.',phase:'secured'})); this.beep(880);} return; }
 if(this.state.pts<this.state.stake){ this.setState({msg:'Not enough points for this stake. Choose a smaller stake or reset your practice points.'}); return; }
 const r=Math.random(); a.crash=r<.03?1:Math.min(50,.97/(1-r)); a.stake=this.state.stake; a.mode='fly'; a.m=1; a.won=0; a.t0=performance.now(); this.beep(520); this.setState(s=>({pts:s.pts-a.stake,phase:'run',msg:'Climbing. Secure your points before it ends.'})); }
tick_ascent(){ const a=this.G.a; if(a.mode!=='fly') return; a.m=Math.exp((performance.now()-a.t0)*0.00018); if(a.m>=a.crash){ a.m=a.crash; a.mode='end'; const line=a.crash.toFixed(2)+'× · '+(a.won?'+'+(a.won-a.stake):'−'+a.stake); this.record('ascent',line,a.won); this.setState({phase:'ready',msg:a.won?'Round complete at '+a.crash.toFixed(2)+'×. You secured '+a.won+' points.':'The climb ended at '+a.crash.toFixed(2)+'×. '+a.stake+' points were not secured.'}); this.beep(a.won?660:160); } }
draw_ascent(){ const a=this.G.a,c=this.cx; this.bg(); const p=Math.min(1,Math.log(a.m)/Math.log(8)), x=40+520*Math.max(p,a.mode==='idle'?0:.02), y=360-290*p*p-20*p;
 const gr=c.createLinearGradient(0,60,0,370); gr.addColorStop(0,'rgba(82,113,255,.55)'); gr.addColorStop(1,'rgba(82,113,255,0)'); c.fillStyle=gr; c.beginPath(); c.moveTo(40,360); c.quadraticCurveTo(40+(x-40)*.6,360,x,y); c.lineTo(x,360); c.fill();
 c.strokeStyle=a.mode==='end'&&!a.won?'#ff6b8a':'#8fe3ff'; c.lineWidth=5; c.beginPath(); c.moveTo(40,360); c.quadraticCurveTo(40+(x-40)*.6,360,x,y); c.stroke();
 c.save(); c.translate(x,y); c.rotate(-p*.9); c.fillStyle='#fff'; c.beginPath(); c.moveTo(-20,-9); c.lineTo(8,-9); c.quadraticCurveTo(26,0,8,9); c.lineTo(-20,9); c.lineTo(-12,0); c.fill(); this.dot(6,0,4,'#5271ff'); if(a.mode==='fly') this.dot(-24-Math.random()*6,0,6,'#e3b455',14); c.restore();
 this.text(a.m.toFixed(2)+'×',320,120,68,a.mode==='end'&&!a.won?'#ff9db1':'#fff'); this.text(a.mode==='idle'?'READY FOR LAUNCH':a.mode==='fly'?(a.won?'POINTS SECURED':'CLIMBING'):'ROUND COMPLETE',320,172,13,'#b9c2e8',600); }
/* snake */
new_snake(){ this.G.s={b:[[4,5],[3,5],[2,5]],d:[1,0],q:[],c:[10,5],score:0,mode:'ready',last:0}; }
act_snake(){ const s=this.G.s; if(s.mode==='over') this.new_snake(); const n=this.G.s; n.mode='run'; this.setState({phase:'run',msg:'Collect the point coins and avoid the walls.'}); }
pause_snake(){ const s=this.G.s; if(s.mode==='run'){s.mode='pause';this.setState({phase:'ready',msg:'Paused. Press Start to continue.'});} }
dir_snake(x,y){ const s=this.G.s, last=s.q.length?s.q[s.q.length-1]:s.d; if(last[0]+x===0&&last[1]+y===0) return; if(s.q.length<3) s.q.push([x,y]); }
tick_snake(t){ const s=this.G.s; if(s.mode!=='run'||t-s.last<[180,125,85][this.state.diff]) return; s.last=t; if(s.q.length) s.d=s.q.shift(); const h=[s.b[0][0]+s.d[0],s.b[0][1]+s.d[1]]; const eat=h[0]===s.c[0]&&h[1]===s.c[1];
 const body=eat?s.b:s.b.slice(0,-1); if(h[0]<0||h[1]<0||h[0]>15||h[1]>9||body.some(p=>p[0]===h[0]&&p[1]===h[1])){ s.mode='over'; this.record('snake',s.score+' points',s.score); this.setState(st=>({phase:'ready',msg:'Game over. You scored '+s.score+' points.'})); this.beep(150); return; }
 s.b.unshift(h); if(eat){ s.score+=10*(this.state.diff+1); this.beep(760); let f; do{ f=[Math.random()*16|0,Math.random()*10|0]; }while(s.b.some(p=>p[0]===f[0]&&p[1]===f[1])); s.c=f; this.ui({hud:'Score '+s.score}); } else s.b.pop(); }
draw_snake(t){ const s=this.G.s; this.bg(); const r=13+Math.sin(t/200)*2; this.dot(s.c[0]*40+20,s.c[1]*40+20,r,'#e3b455',18); this.dot(s.c[0]*40+20,s.c[1]*40+20,r*.55,'#ffe7ae');
 s.b.forEach((p,i)=>this.rr(p[0]*40+3,p[1]*40+3,34,34,10,i?'hsl('+(168+i*4)+',70%,'+Math.max(34,60-i*2)+'%)':'#bff4ff')); const h=s.b[0]; this.dot(h[0]*40+20+s.d[0]*7,h[1]*40+20+s.d[1]*7,4,'#030a33');
 if(s.mode==='ready') this.overlay('COIN SNAKE','Press Start to play'); if(s.mode==='pause') this.overlay('PAUSED','Press Start to continue'); if(s.mode==='over') this.overlay('GAME OVER','Score '+s.score+' · Start to play again'); }
/* merge */
new_merge(){ const m={g:Array(16).fill(0),score:0,prev:null,mode:'run'}; this.G.m=m; this.add_tile(); this.add_tile(); }
add_tile(){ const g=this.G.m.g, e=[]; g.forEach((v,i)=>v||e.push(i)); if(e.length) g[e[Math.random()*e.length|0]]=Math.random()<.9?2:4; }
act_merge(){ const m=this.G.m; if(m.score) this.record('merge',m.score+' points',m.score); this.new_merge(); this.setState({msg:'New game started.',hud:'Score 0'}); }
pause_merge(){ const m=this.G.m; if(m.prev){ m.g=m.prev.g; m.score=m.prev.score; m.prev=null; m.mode='run'; this.setState({hud:'Score '+m.score,msg:'Last move undone.'}); } }
dir_merge(dx,dy){ const m=this.G.m; if(m.mode!=='run') return; const before=m.g.slice(), sc=m.score;
 for(let i=0;i<4;i++){ const idx=[0,1,2,3].map(j=>dx? i*4+(dx<0?j:3-j) : (dy<0?j:3-j)*4+i); const v=idx.map(k=>m.g[k]).filter(Boolean); const o=[]; for(let k=0;k<v.length;k++){ if(v[k]===v[k+1]){ o.push(v[k]*2); m.score+=v[k]*2; k++; } else o.push(v[k]); } idx.forEach((k,j)=>m.g[k]=o[j]||0); }
 if(m.g.every((v,i)=>v===before[i])) return; m.prev={g:before,score:sc}; this.add_tile(); this.beep(m.score>sc?640:420); this.setState({hud:'Score '+m.score});
 const stuck=m.g.every((v,i)=>v&&!(i%4<3&&m.g[i+1]===v)&&!(i<12&&m.g[i+4]===v)); if(stuck){ m.mode='over'; this.record('merge',m.score+' points',m.score); this.setState({msg:'No moves left. Final score '+m.score+'.'}); } }
tick_merge(){}
draw_merge(){ const m=this.G.m; this.bg(); const col={2:'#26348a',4:'#2f43ad',8:'#4058d6',16:'#5271ff',32:'#6a55e8',64:'#8a4ee0',128:'#b64fc8',256:'#d0568f',512:'#e07a5f',1024:'#e3b455'};
 this.rr(128,8,384,384,16,'#0a1456'); m.g.forEach((v,i)=>{ const x=138+(i%4)*93, y=18+(i/4|0)*93; this.rr(x,y,85,85,12,v?(col[v]||'#f0c96a'):'#101d68'); if(v) this.text(v,x+42,y+44,v>999?24:30); });
 if(m.mode==='over') this.overlay('NO MOVES LEFT','Score '+m.score+' · New game to retry'); }
/* breaker */
new_breaker(){ this.G.b={px:320,x:320,y:356,vx:0,vy:0,score:0,lives:3,level:1,mode:'ready',keys:0}; this.bricks(); }
bricks(){ const a=[]; for(let r=0;r<5;r++) for(let c=0;c<8;c++) a.push({x:24+c*74.5,y:36+r*26,r:r,on:true}); this.G.b.br=a; }
act_breaker(){ let b=this.G.b; if(b.mode==='over'){ this.new_breaker(); b=this.G.b; } if(b.mode==='ready'){ const sp=5+b.level*.7; b.vx=sp*(Math.random()<.5?-.55:.55); b.vy=-sp*.83; } b.mode='run'; this.setState({phase:'run',msg:'Keep the ball in play.',hud:'Score '+b.score+' · Lives '+b.lives}); }
pause_breaker(){ const b=this.G.b; if(b.mode==='run'){ b.mode='pause'; this.setState({msg:'Paused. Press Start to continue.'}); } }
dir_breaker(dx){ const b=this.G.b; b.px=Math.max(60,Math.min(580,b.px+dx*46)); }
tick_breaker(t){ const b=this.G.b; const dt=Math.min(2,(t-(b.t||t))/16.7)||1; b.t=t; if(b.mode==='ready'){ b.x=b.px; return; } if(b.mode!=='run') return;
 b.x+=b.vx*dt; b.y+=b.vy*dt; if(b.x<10){b.x=10;b.vx=Math.abs(b.vx);} if(b.x>630){b.x=630;b.vx=-Math.abs(b.vx);} if(b.y<10){b.y=10;b.vy=Math.abs(b.vy);}
 if(b.vy>0&&b.y>=356&&b.y<380&&Math.abs(b.x-b.px)<70){ const sp=Math.hypot(b.vx,b.vy), k=(b.x-b.px)/70; b.vx=sp*k*.85; b.vy=-Math.sqrt(sp*sp-b.vx*b.vx); b.y=356; this.beep(440); }
 for(const k of b.br){ if(k.on&&b.x>k.x-8&&b.x<k.x+68+8&&b.y>k.y-8&&b.y<k.y+20+8){ k.on=false; b.vy=-b.vy; b.score+=(5-k.r)*10; this.beep(700); this.ui({hud:'Score '+b.score+' · Lives '+b.lives}); break; } }
 if(b.br.every(k=>!k.on)){ b.level++; this.bricks(); b.mode='ready'; b.y=356; this.setState({phase:'ready',msg:'Level cleared. Press Start for level '+b.level+'.'}); }
 if(b.y>410){ b.lives--; b.y=356; if(!b.lives){ b.mode='over'; this.record('breaker',b.score+' points',b.score); this.setState({phase:'ready',msg:'Game over. You scored '+b.score+' points.',hud:'Score '+b.score}); } else { b.mode='ready'; this.setState({phase:'ready',msg:'Ball lost. Press Start to serve again.',hud:'Score '+b.score+' · Lives '+b.lives}); } } }
draw_breaker(){ const b=this.G.b; this.bg(); const col=['#8fe3ff','#5271ff','#8a4ee0','#d0568f','#e3b455']; b.br.forEach(k=>k.on&&this.rr(k.x,k.y,68,20,5,col[k.r])); this.rr(b.px-62,366,124,14,7,'#8fe3ff'); this.dot(b.x,b.y,9,'#fff',16); if(b.mode==='over') this.overlay('GAME OVER','Score '+b.score+' · Start to play again'); }
/* memory */
new_memory(){ const d=[0,1,2,3,4,5,6,7,0,1,2,3,4,5,6,7]; for(let i=15;i>0;i--){ const j=Math.random()*(i+1)|0; [d[i],d[j]]=[d[j],d[i]]; } this.G.q={d:d,up:[],done:Array(16).fill(false),moves:0,t0:0,wait:0,score:0}; }
act_memory(){ this.new_memory(); this.setState({msg:'Cards shuffled. Find all eight pairs.',hud:'Moves 0'}); }
pick_memory(x,y){ const q=this.G.q; const c=Math.floor((x-84)/120), r=Math.floor((y-12)/96); if(c<0||c>3||r<0||r>3||q.wait) return; const i=r*4+c; if(q.done[i]||q.up.includes(i)) return; if(!q.t0) q.t0=performance.now(); q.up.push(i); this.beep(520);
 if(q.up.length===2){ q.moves++; this.setState({hud:'Moves '+q.moves}); const [a,b]=q.up; if(q.d[a]===q.d[b]){ q.done[a]=q.done[b]=true; q.up=[]; this.beep(820); if(q.done.every(Boolean)){ const secs=Math.round((performance.now()-q.t0)/1000); q.score=Math.max(100,2000-q.moves*40-secs*5); this.record('memory',q.moves+' moves · '+secs+'s',q.score); this.setState({msg:'All pairs found in '+q.moves+' moves and '+secs+' seconds. Score '+q.score+'.'}); } } else q.wait=performance.now()+750; } }
tick_memory(){ const q=this.G.q; if(q.wait&&performance.now()>q.wait){ q.wait=0; q.up=[]; } }
shape(i,x,y){ const c=this.cx; const col=['#8fe3ff','#e3b455','#ff8ad0','#7dffd0','#a6b4ff','#ffb38a','#d6a8ff','#ffffff'][i]; c.fillStyle=col; c.strokeStyle=col; c.lineWidth=6; c.beginPath();
 const poly=(n,r,rot)=>{ for(let k=0;k<n;k++){ const a=rot+k*2*Math.PI/n; c[k?'lineTo':'moveTo'](x+r*Math.cos(a),y+r*Math.sin(a)); } c.closePath(); };
 if(i===0){poly(6,24,-1.57);c.fill();} else if(i===1){for(let k=0;k<10;k++){const a=-1.57+k*Math.PI/5,r=k%2?11:27;c[k?'lineTo':'moveTo'](x+r*Math.cos(a),y+r*Math.sin(a));}c.fill();} else if(i===2){poly(3,27,-1.57);c.fill();} else if(i===3){poly(4,27,0);c.fill();} else if(i===4){c.arc(x,y,21,0,7);c.stroke();} else if(i===5){poly(4,27,.785);c.stroke();} else if(i===6){c.moveTo(x-22,y);c.lineTo(x+22,y);c.moveTo(x,y-22);c.lineTo(x,y+22);c.lineWidth=11;c.stroke();} else {poly(5,25,-1.57);c.stroke();} }
draw_memory(){ const q=this.G.q; this.bg(); for(let i=0;i<16;i++){ const x=90+(i%4)*120, y=16+(i/4|0)*96, up=q.done[i]||q.up.includes(i); this.rr(x,y,104,84,12,q.done[i]?'#16307a':up?'#1f2f96':'#0d1650'); this.cx.strokeStyle='#5271ff'; this.cx.lineWidth=2; this.cx.strokeRect(x+5,y+5,94,74); if(up) this.shape(q.d[i],x+52,y+42); else this.text('◆',x+52,y+43,22,'#6f84d8'); } }
/* input */
pos(e){ const r=this.cv.getBoundingClientRect(); return [(e.clientX-r.left)*640/r.width,(e.clientY-r.top)*400/r.height]; }
onKey=(e)=>{ const v=this.state.view, k=e.key; const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]}[k]; if(d){ e.preventDefault(); if(this['dir_'+v]) this['dir_'+v](d[0],d[1]); } else if(k===' '||k==='Enter'){ e.preventDefault(); this['act_'+v](); } };
onDown=(e)=>{ this.sw=this.pos(e); const v=this.state.view; if(this.pad) this.pad.focus({preventScroll:true}); if(v==='memory') this.pick_memory(this.sw[0],this.sw[1]); if(v==='breaker') this.G.b.px=Math.max(60,Math.min(580,this.sw[0])); };
onMove=(e)=>{ if(this.state.view==='breaker') this.G.b.px=Math.max(60,Math.min(580,this.pos(e)[0])); };
onUp=(e)=>{ const v=this.state.view; if(!this.sw||(v!=='snake'&&v!=='merge')) return; const p=this.pos(e), dx=p[0]-this.sw[0], dy=p[1]-this.sw[1]; if(Math.max(Math.abs(dx),Math.abs(dy))<24) return; if(Math.abs(dx)>Math.abs(dy)) this['dir_'+v](Math.sign(dx),0); else this['dir_'+v](0,Math.sign(dy)); };
}
window.GameHost = GameHost;
