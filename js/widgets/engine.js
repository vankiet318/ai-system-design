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
// ---------- flow(): SVG diagrams ----------
// spec = { nodes:[[id,label,sub,col,row]], edges:[[a,b]], groups?, order?, steps:[{on,go:[[from,to,label?]],tag,bad,cap}] }
// Every direction a message travels gets its own lane with its own arrowhead. When a connection is used
// both ways, the two lanes are drawn side by side, so a reply never runs "against" an arrow.
let dgUid=0;
function wrapText(t,maxw,cw){if(!t)return[];const words=String(t).split(' '),out=[];let cur='';const max=Math.max(4,Math.floor(maxw/cw));
  for(const w of words){const nx=cur?cur+' '+w:w;if(nx.length>max&&cur){out.push(cur);cur=w}else cur=nx}if(cur)out.push(cur);return out}
function flow(title,spec){
  // all directions used anywhere: declared edges + every hop in every step
  const lanes=[];const seen=new Set();const add=(a,b)=>{const k=a+'>'+b;if(!seen.has(k)){seen.add(k);lanes.push([a,b])}};
  spec.edges.forEach(([a,b])=>add(a,b));
  spec.steps.forEach(s=>(s.go||[]).forEach(([a,b])=>add(a,b)));
  spec.lanes=lanes;
  return{title,n:spec.steps.length,
    ms:i=>Math.max(2600,(spec.steps[i].go||[]).length*820+2000),
    init(st,W){W.uid=++dgUid;st.innerHTML='<div class="dg"><svg aria-hidden="true"></svg></div>';W.box=st.firstChild;W.svg=W.box.firstChild;
      let lastW=0;W.ro=new ResizeObserver(()=>{const w=W.box.clientWidth;if(!w||w===lastW)return;lastW=w;dgLayout(spec,W);dgPaint(spec,W,false)});W.ro.observe(W.box)},
    draw(i,st,W){W.step=i;if(W.L)dgPaint(spec,W,true);return spec.steps[i].cap}};
}
function dgLayout(spec,W){
  // stack vertically only when the columns would get too thin to read (about 112px each)
  const Wd=W.box.clientWidth,ncols=Math.max(...spec.nodes.map(n=>n[3]))+1,narrow=Wd<ncols*112+(ncols-1)*34,N={};const hasG=!!(spec.groups&&spec.groups.length);
  const mk=(n,w)=>{const lab=wrapText(n[1],w-18,7.9),sub=wrapText(n[2],w-18,7);return{id:n[0],lab,sub,w,h:Math.max(50,18+lab.length*18+sub.length*16),col:n[3],row:n[4]}};
  const byId=id=>spec.nodes.find(n=>n[0]===id);
  let H;
  if(!narrow){
    const cols=Math.max(...spec.nodes.map(n=>n[3]))+1,rows=Math.max(...spec.nodes.map(n=>n[4]))+1,gx=cols>5?34:cols>4?46:64,colW=(Wd-gx*(cols-1))/cols;
    spec.nodes.forEach(n=>N[n[0]]=mk(n,colW));
    const rowH=Array(rows).fill(0);Object.values(N).forEach(n=>rowH[n.row]=Math.max(rowH[n.row],n.h));
    const same=spec.lanes.filter(([a,b])=>N[a].row===N[b].row);
    const above=same.some(([a,b])=>N[b].col-N[a].col>1),below=same.some(([a,b])=>N[a].col-N[b].col>1);
    const gap=hasG?92:74;let y=(hasG?46:26)+(above?44:0);const rowY=[];
    for(let r=0;r<rows;r++){rowY[r]=y;y+=rowH[r]+gap}
    Object.values(N).forEach(n=>{n.x=n.col*(colW+gx);n.y=rowY[n.row]+(rowH[n.row]-n.h)/2});
    H=y-gap+(below?60:22);
  }else{
    // vertical: forward jumps curve on the left, loops back curve on the right, so they never overlap
    const order=spec.order||spec.nodes.map(n=>n[0]),x0=44,w=Math.min(Wd-x0-52,420);let y=hasG?42:24;
    order.forEach((id,k)=>{const n=mk(byId(id),w);n.idx=k;n.x=x0;if(hasG&&k>0&&spec.groups.some(g=>g.ids[0]===id))y+=36;n.y=y;y+=n.h+46;N[id]=n});
    H=y-26;
  }
  const side=(n,s)=>s==='r'?[n.x+n.w,n.y+n.h/2]:s==='l'?[n.x,n.y+n.h/2]:s==='t'?[n.x+n.w/2,n.y]:[n.x+n.w/2,n.y+n.h];
  const line=(p,q)=>({pts:[p,[p[0]+(q[0]-p[0])/3,p[1]+(q[1]-p[1])/3],[p[0]+2*(q[0]-p[0])/3,p[1]+2*(q[1]-p[1])/3],q],straight:true});
  // geometry for one direction a->b: 4 cubic points; "straight" ones can be offset into parallel lanes
  const geo=(A,B)=>{
    if(narrow){const di=B.idx-A.idx;
      if(di===1)return line(side(A,'b'),side(B,'t'));
      if(di===-1)return line(side(A,'t'),side(B,'b'));
      const k=Math.min(40,24+6*Math.abs(di));
      if(di>1){const p=side(A,'l'),q=side(B,'l');return{pts:[p,[p[0]-k,p[1]],[q[0]-k,q[1]],q]}}
      const p=side(A,'r'),q=side(B,'r');return{pts:[p,[p[0]+k,p[1]],[q[0]+k,q[1]],q]}}
    if(A.row===B.row){const dc=B.col-A.col;
      if(dc===1)return line(side(A,'r'),side(B,'l'));
      if(dc===-1)return line(side(A,'l'),side(B,'r'));
      if(dc>1){const p=side(A,'t'),q=side(B,'t'),k=54;return{pts:[p,[p[0],p[1]-k],[q[0],q[1]-k],q]}}
      const p=side(A,'b'),q=side(B,'b'),k=50;return{pts:[p,[p[0],p[1]+k],[q[0],q[1]+k],q]}}
    if(A.col===B.col){const dn=B.row>A.row;return line(side(A,dn?'b':'t'),side(B,dn?'t':'b'))}
    const dn=B.row>A.row,p=side(A,dn?'b':'t'),q=side(B,dn?'t':'b'),m=(p[1]+q[1])/2;return{pts:[p,[p[0],m],[q[0],m],q],straight:true};
  };
  const P={};const has=new Set(spec.lanes.map(([a,b])=>a+'>'+b));
  spec.lanes.forEach(([a,b])=>{const g=geo(N[a],N[b]);let pts=g.pts;
    if(g.straight&&has.has(b+'>'+a)){// two-way: outgoing lane sits above/left, the return lane below/right
      const [p,,,q]=pts,dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy)||1,o=-6,nx=-dy/L*o,ny=dx/L*o;pts=pts.map(([x,y])=>[x+nx,y+ny])}
    const f=v=>Math.round(v*10)/10;P[a+'>'+b]=`M${f(pts[0][0])},${f(pts[0][1])} C${pts.slice(1).map(([x,y])=>f(x)+','+f(y)).join(' ')}`});
  W.L={N,P,H,Wd,narrow};
}
function dgPaint(spec,W,animate){
  const {N,P,H,Wd}=W.L,s=spec.steps[W.step||0],uid=W.uid;W.anim=(W.anim||0)+1;const tok=W.anim;
  const go=(s.go||[]).map(([a,b,label])=>({k:a+'>'+b,a,b,label})).filter(g=>P[g.k]);
  const run=animate&&!reduced&&go.length;
  const dest=new Set(go.map(g=>g.b));
  const onNow=new Set((s.on||[]).filter(id=>!(run&&dest.has(id)&&!(go[0]&&go[0].a===id))));
  const mark=(id,cls)=>`<marker id="${id}${uid}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path class="${cls}" d="M0,0L10,5L0,10z"/></marker>`;
  let h=`<defs>${mark('ah','ah')}${mark('ahon','ah on')}</defs>`;
  (spec.groups||[]).forEach(g=>{const ns=g.ids.map(id=>N[id]);const x0=Math.min(...ns.map(n=>n.x))-10,y0=Math.min(...ns.map(n=>n.y))-32,x1=Math.max(...ns.map(n=>n.x+n.w))+10,y1=Math.max(...ns.map(n=>n.y+n.h))+12;
    h+=`<rect class="grp" x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" rx="14"/><text class="glab" x="${x0+12}" y="${y0+19}">${esc(g.label)}</text>`});
  const onE=new Set(go.map(g=>g.k));
  // lanes: the ones this step uses are drawn strong; the rest stay faint but keep their arrowheads
  spec.lanes.forEach(([a,b])=>{const k=a+'>'+b,on=onE.has(k)&&!run;h+=`<path class="ed${on?' on':''}${onE.has(k)?' use':''}" data-k="${k}" d="${P[k]}" marker-end="url(#${on?'ahon':'ah'}${uid})"/>`});
  const pill=(x,y,txt,cls)=>{const w=txt.length*6.7+14;const X=Math.max(2,Math.min(Wd-w-2,x-w/2));return `<g class="${cls}"><rect x="${X}" y="${y-10}" width="${w}" height="20" rx="10"/><text x="${X+w/2}" y="${y+4}" text-anchor="middle">${esc(txt)}</text></g>`};
  // "you are here": where the last hop of this step arrives, or else the last node switched on
  const last=go.length?go[go.length-1].b:(s.on||[])[(s.on||[]).length-1];
  Object.values(N).forEach(n=>{const cls=(s.bad===n.id&&!run?' bad':onNow.has(n.id)?' on':'')+(n.id===last&&!run?' cur':'');
    let t='';const cx=n.x+n.w/2,y0=n.y+(n.h-(n.lab.length*18+n.sub.length*16))/2+13;
    n.lab.forEach((l,j)=>t+=`<text x="${cx}" y="${y0+j*18}" text-anchor="middle">${esc(l)}</text>`);
    n.sub.forEach((l,j)=>t+=`<text class="sub" x="${cx}" y="${y0+n.lab.length*18+j*16}" text-anchor="middle">${esc(l)}</text>`);
    h+=`<g class="nd${cls}" data-id="${n.id}"><rect class="sh" x="${n.x+2}" y="${n.y+3}" width="${n.w}" height="${n.h}" rx="12"/><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="12"/>${t}</g>`});
  const tags=()=>{let t='';Object.entries(s.tag||{}).forEach(([id,v])=>{const n=N[id];if(!n)return;const ok=v[0]==='+',txt=v.replace(/^\+/,''),tw=Math.min(n.w+20,txt.length*6.9+16),x=Math.max(-6,Math.min(Wd-tw+6,n.x+n.w-tw+8)),y=n.y-11;
    t+=`<g class="tg${ok?' ok':''}"><rect x="${x}" y="${y}" width="${tw}" height="20" rx="10"/><text x="${x+tw/2}" y="${y+14}" text-anchor="middle">${esc(txt)}</text></g>`});return t};
  W.svg.setAttribute('viewBox',`0 0 ${Wd} ${H}`);W.svg.setAttribute('height',H);
  W.svg.innerHTML=h;
  if(!run){W.svg.insertAdjacentHTML('beforeend',tags());return}
  // play the hops one after another: a dot carrying its label travels along each lane
  const svg=W.svg,ns='http://www.w3.org/2000/svg';
  const pk=document.createElementNS(ns,'g');pk.setAttribute('class','pk');svg.append(pk);
  let gi=0,t0=0;const dur=760;
  const node=id=>svg.querySelector(`.nd[data-id="${id}"]`);
  const startHop=()=>{const g=go[gi];const p=svg.querySelector(`.ed[data-k="${g.k}"]`);p.classList.add('on');p.setAttribute('marker-end',`url(#ahon${uid})`);
    const a=node(g.a);if(a&&(s.on||[]).includes(g.a))a.classList.add('on');t0=0;
    pk.innerHTML='<circle class="halo" r="11"/><circle class="core" r="5.5"/>'+(g.label?pill(0,-22,g.label,'pl'):'');
    // the label pill rides centred over the dot (pill() clamps to the canvas, so re-centre it on 0)
    if(g.label){const w=g.label.length*6.7+14;const r=pk.querySelector('.pl rect'),tx=pk.querySelector('.pl text');r.setAttribute('x',-w/2);tx.setAttribute('x',0)}
    const len=p.getTotalLength();const stepF=ts=>{if(tok!==W.anim){pk.remove();return}if(!t0)t0=ts;const f=Math.min(1,(ts-t0)/dur),e=f<.5?2*f*f:1-((-2*f+2)**2)/2,pt=p.getPointAtLength(e*len);
      pk.setAttribute('transform',`translate(${pt.x},${pt.y})`);
      if(f<1)requestAnimationFrame(stepF);else{const b=node(g.b);if(b&&(s.on||[]).includes(g.b))b.classList.add('on');gi++;if(gi<go.length)startHop();else{pk.remove();if(s.bad){const bb=node(s.bad);bb&&bb.classList.add('bad')}const c=node(last);c&&c.classList.add('cur');svg.insertAdjacentHTML('beforeend',tags())}}};
    requestAnimationFrame(stepF)};
  startHop();
}
