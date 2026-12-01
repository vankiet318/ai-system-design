// mount(): the animation frame with play/step controls; flow(): SVG diagrams with packets moving along edges
function mount(host,def){
  const f=document.createElement('figure');f.className='wg';
  f.innerHTML=`<div class="wg-h"><b>Animation</b><span>${def.title}</span><div class="ctl"><button data-a="p" aria-label="Previous step">◀</button><button data-a="t" aria-label="Play or pause">❚❚</button><button data-a="n" aria-label="Next step">▶</button></div></div>${def.seg?`<div class="seg">${def.seg.map((s,i)=>`<button data-s="${i}" class="${i?'':'on'}">${s}</button>`).join('')}</div>`:''}<div class="stage"></div><p class="cap" aria-live="polite"></p><div class="dots"></div>`;
  host.after(f);
  const st=f.querySelector('.stage'),cap=f.querySelector('.cap'),dots=f.querySelector('.dots'),tb=f.querySelector('[data-a=t]');
  const W={i:0,mode:0,play:!reduced,vis:false,timer:0};
  def.init&&def.init(st,W);
  const n=()=>typeof def.n==='function'?def.n(W):def.n;
  const draw=()=>{const k=n();cap.innerHTML=def.draw(W.i,st,W)||'';dots.innerHTML=Array.from({length:k},(_,j)=>`<i class="${j<=W.i?'on':''}"></i>`).join('');tb.textContent=W.play?'❚❚':'▶︎';tb.setAttribute('aria-pressed',W.play)};
  const tick=()=>{clearTimeout(W.timer);if(!W.play||!W.vis)return;const ms=typeof def.ms==='function'?def.ms(W.i,W):def.ms;W.timer=setTimeout(()=>{W.i=(W.i+1)%n();draw();tick()},W.i===n()-1?Math.max(ms,2600):ms)};
  W.redraw=()=>{draw();tick()};
  f.querySelector('.ctl').onclick=e=>{const a=e.target.dataset.a;if(!a)return;if(a==='t'){W.play=!W.play}else{W.play=false;W.i=(W.i+(a==='n'?1:n()-1))%n()}draw();tick()};
  f.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{f.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x===b));W.mode=+b.dataset.s;W.i=0;def.init&&def.init(st,W);draw();tick()});
  const io=new IntersectionObserver(es=>{W.vis=es[0].isIntersecting;tick()});io.observe(f);
  if(reduced)W.i=Math.max(0,n()-1);
  draw();
}
let dgUid=0;
function wrapText(t,maxw,cw){if(!t)return[];const words=String(t).split(' '),out=[];let cur='';const max=Math.max(4,Math.floor(maxw/cw));
  for(const w of words){const nx=cur?cur+' '+w:w;if(nx.length>max&&cur){out.push(cur);cur=w}else cur=nx}if(cur)out.push(cur);return out}
function flow(title,spec){
  const byId={};spec.nodes.forEach(n=>byId[n[0]]=n);
  return{title,n:spec.steps.length,
    ms:i=>Math.max(2400,(spec.steps[i].go||[]).length*700+1800),
    init(st,W){W.uid=++dgUid;st.innerHTML='<div class="dg"><svg aria-hidden="true"></svg></div>';W.box=st.firstChild;W.svg=W.box.firstChild;
      let lastW=0;W.ro=new ResizeObserver(()=>{const w=W.box.clientWidth;if(!w||w===lastW)return;lastW=w;dgLayout(spec,W);dgPaint(spec,W,false)});W.ro.observe(W.box)},
    draw(i,st,W){W.step=i;if(W.L)dgPaint(spec,W,true);return spec.steps[i].cap}};
}
function dgLayout(spec,W){
  const Wd=W.box.clientWidth,narrow=Wd<620,N={};const hasG=!!(spec.groups&&spec.groups.length);
  const mk=(n,w)=>{const lab=wrapText(n[1],w-18,7.9),sub=wrapText(n[2],w-18,7);return{id:n[0],lab,sub,w,h:Math.max(50,18+lab.length*18+sub.length*16),col:n[3],row:n[4]}};
  let H;
  if(!narrow){
    const cols=Math.max(...spec.nodes.map(n=>n[3]))+1,rows=Math.max(...spec.nodes.map(n=>n[4]))+1,gx=cols>5?22:30,colW=(Wd-gx*(cols-1))/cols;
    spec.nodes.forEach(n=>N[n[0]]=mk(n,colW));
    const rowH=Array(rows).fill(0);Object.values(N).forEach(n=>rowH[n.row]=Math.max(rowH[n.row],n.h));
    const above=spec.edges.some(([a,b])=>N[a].row===N[b].row&&N[b].col-N[a].col>1),below=spec.edges.some(([a,b])=>N[a].row===N[b].row&&N[b].col<N[a].col-1||N[a].row===N[b].row&&N[a].col-N[b].col>1);
    let y=(hasG?44:22)+(above?26:0);const rowY=[];
    for(let r=0;r<rows;r++){rowY[r]=y;y+=rowH[r]+(hasG?78:62)}
    Object.values(N).forEach(n=>{n.x=n.col*(colW+gx);n.y=rowY[n.row]+(rowH[n.row]-n.h)/2});
    H=y-(hasG?78:62)+(below?54:20);
  }else{
    const order=spec.order||spec.nodes.map(n=>n[0]),w=Math.min(Wd-64,360);let y=hasG?40:20;
    order.forEach((id,k)=>{const n=mk(byIdOf(spec,id),w);n.idx=k;n.x=4;if(hasG&&k>0){const g0=spec.groups.find(g=>g.ids[0]===id);if(g0)y+=34}n.y=y;y+=n.h+34;N[id]=n});
    H=y-14;
  }
  const P={};const side=(n,s)=>s==='r'?[n.x+n.w,n.y+n.h/2]:s==='l'?[n.x,n.y+n.h/2]:s==='t'?[n.x+n.w/2,n.y]:[n.x+n.w/2,n.y+n.h];
  spec.edges.forEach(([a,b])=>{const A=N[a],B=N[b];let d;
    if(narrow){const di=B.idx-A.idx;
      if(di===1){const p=side(A,'b'),q=side(B,'t');d=`M${p[0]},${p[1]} L${q[0]},${q[1]}`}
      else if(di===-1){const p=side(A,'t'),q=side(B,'b');d=`M${p[0]},${p[1]} L${q[0]},${q[1]}`}
      else{const p=side(A,'r'),q=side(B,'r'),k=26+8*Math.abs(di);d=`M${p[0]},${p[1]} C${p[0]+k},${p[1]} ${q[0]+k},${q[1]} ${q[0]},${q[1]}`}}
    else if(A.row===B.row){const dc=B.col-A.col;
      if(dc===1){const p=side(A,'r'),q=side(B,'l');d=`M${p[0]},${p[1]} L${q[0]},${q[1]}`}
      else if(dc===-1){const p=side(A,'l'),q=side(B,'r');d=`M${p[0]},${p[1]} L${q[0]},${q[1]}`}
      else if(dc>1){const p=side(A,'t'),q=side(B,'t'),k=34;d=`M${p[0]},${p[1]} C${p[0]},${p[1]-k} ${q[0]},${q[1]-k} ${q[0]},${q[1]}`}
      else{const p=side(A,'b'),q=side(B,'b'),k=44;d=`M${p[0]},${p[1]} C${p[0]},${p[1]+k} ${q[0]},${q[1]+k} ${q[0]},${q[1]}`}}
    else if(A.col===B.col){const dn=B.row>A.row,p=side(A,dn?'b':'t'),q=side(B,dn?'t':'b');d=`M${p[0]},${p[1]} L${q[0]},${q[1]}`}
    else{const dn=B.row>A.row,p=side(A,dn?'b':'t'),q=side(B,dn?'t':'b'),m=(p[1]+q[1])/2;d=`M${p[0]},${p[1]} C${p[0]},${m} ${q[0]},${m} ${q[0]},${q[1]}`}
    P[a+'>'+b]=d});
  W.L={N,P,H,Wd,narrow};
}
function byIdOf(spec,id){return spec.nodes.find(n=>n[0]===id)}
function dgPaint(spec,W,animate){
  const {N,P,H,Wd}=W.L,s=spec.steps[W.step||0],uid=W.uid;W.anim=(W.anim||0)+1;const tok=W.anim;
  const go=(s.go||[]).map(([a,b])=>P[a+'>'+b]?{k:a+'>'+b,rev:false,a,b}:{k:b+'>'+a,rev:true,a,b}).filter(g=>P[g.k]);
  const run=animate&&!reduced&&go.length;
  const dest=new Set(go.map(g=>g.b));
  const onNow=new Set((s.on||[]).filter(id=>!(run&&dest.has(id)&&!(go[0]&&go[0].a===id))));
  let h=`<defs><marker id="ah${uid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ah" d="M0,0L10,5L0,10z"/></marker><marker id="ahon${uid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ah on" d="M0,0L10,5L0,10z"/></marker></defs>`;
  (spec.groups||[]).forEach(g=>{const ns=g.ids.map(id=>N[id]);const x0=Math.min(...ns.map(n=>n.x))-8,y0=Math.min(...ns.map(n=>n.y))-30,x1=Math.max(...ns.map(n=>n.x+n.w))+8,y1=Math.max(...ns.map(n=>n.y+n.h))+10;
    h+=`<rect class="grp" x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" rx="14"/><text class="glab" x="${x0+12}" y="${y0+19}">${esc(g.label)}</text>`});
  const onE=new Set(go.map(g=>g.k));
  spec.edges.forEach(([a,b])=>{const k=a+'>'+b,on=onE.has(k)&&!run;h+=`<path class="ed${on?' on':''}" data-k="${k}" d="${P[k]}" marker-end="url(#${on?'ahon':'ah'}${uid})"/>`});
  const last=(s.on||[])[(s.on||[]).length-1];
  Object.values(N).forEach(n=>{const cls=(s.bad===n.id&&!run?' bad':onNow.has(n.id)?' on':'')+(n.id===last&&!run?' cur':'');
    let t='';const cx=n.x+n.w/2,y0=n.y+(n.h-(n.lab.length*18+n.sub.length*16))/2+13;
    n.lab.forEach((l,j)=>t+=`<text x="${cx}" y="${y0+j*18}" text-anchor="middle">${esc(l)}</text>`);
    n.sub.forEach((l,j)=>t+=`<text class="sub" x="${cx}" y="${y0+n.lab.length*18+j*16}" text-anchor="middle">${esc(l)}</text>`);
    h+=`<g class="nd${cls}" data-id="${n.id}"><rect class="sh" x="${n.x+2}" y="${n.y+3}" width="${n.w}" height="${n.h}" rx="12"/><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="12"/>${t}</g>`});
  const tags=()=>{let t='';Object.entries(s.tag||{}).forEach(([id,v])=>{const n=N[id];if(!n)return;const ok=v[0]==='+',txt=v.replace(/^\+/,''),tw=Math.min(n.w+20,txt.length*6.9+16),x=Math.max(-6,Math.min(Wd-tw+6,n.x+n.w-tw+8)),y=n.y-11;
    t+=`<g class="tg${ok?' ok':''}"><rect x="${x}" y="${y}" width="${tw}" height="20" rx="10"/><text x="${x+tw/2}" y="${y+14}" text-anchor="middle">${esc(txt)}</text></g>`});return t};
  W.svg.setAttribute('viewBox',`0 0 ${Wd} ${H}`);W.svg.setAttribute('height',H);
  W.svg.innerHTML=h+(run?'':tags());
  if(!run)return;
  const svg=W.svg,ns='http://www.w3.org/2000/svg';
  const pk=document.createElementNS(ns,'g');pk.setAttribute('class','pk');pk.innerHTML='<circle class="halo" r="11"/><circle class="core" r="5.5"/>';svg.append(pk);
  let gi=0,t0=0;const dur=650;
  const node=id=>svg.querySelector(`.nd[data-id="${id}"]`);
  const startEdge=()=>{const g=go[gi];const p=svg.querySelector(`.ed[data-k="${g.k}"]`);p.classList.add('on');p.setAttribute('marker-end',`url(#ahon${uid})`);
    const a=node(g.a);if(a&&(s.on||[]).includes(g.a))a.classList.add('on');t0=0;
    const len=p.getTotalLength();const stepF=ts=>{if(tok!==W.anim){pk.remove();return}if(!t0)t0=ts;const f=Math.min(1,(ts-t0)/dur),e=f<.5?2*f*f:1-((-2*f+2)**2)/2,pt=p.getPointAtLength((g.rev?1-e:e)*len);
      pk.setAttribute('transform',`translate(${pt.x},${pt.y})`);
      if(f<1)requestAnimationFrame(stepF);else{const b=node(g.b);if(b&&(s.on||[]).includes(g.b))b.classList.add('on');gi++;if(gi<go.length)startEdge();else{pk.remove();if(s.bad){const bb=node(s.bad);bb&&bb.classList.add('bad')}const c=node(last);c&&c.classList.add('cur');svg.insertAdjacentHTML('beforeend',tags())}}};
    requestAnimationFrame(stepF)};
  startEdge();
}
