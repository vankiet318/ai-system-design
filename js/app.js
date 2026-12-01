// Reader: render a chapter, sidebar/rail, scroll tracking, resume, keyboard, boot
const slug=t=>t.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-');
marked.use({gfm:true,renderer:{html(h){h=typeof h==='object'?h.text:h;const m=h.match(/<!--\s*anim:([a-z0-9]+)\s*-->/);return m?`<div data-anim="${m[1]}"></div>`:esc(h)}}});
const relTop=el=>el.getBoundingClientRect().top-M.getBoundingClientRect().top+M.scrollTop;

function go(i,opt){opt=opt||{};i=Math.max(0,Math.min(CH.length-1,i));closeSide();$('#toast').hidden=true;
  idx=i;const c=CH[i],art=$('#art');const words=c.md.split(/\s+/).length;
  art.innerHTML=`<p class="meta">Chapter ${i+1} of ${CH.length} · ${Math.max(1,Math.round(words/220))} min read</p><h1>${esc(c.t)}</h1>`+marked.parse(c.md);
  const used={};art.querySelectorAll('h2,h3').forEach(h=>{let s=slug(h.textContent);if(used[s]!==undefined)s+='-'+(++used[s]);else used[s]=0;h.id=s});
  art.querySelectorAll('table').forEach(t=>{const w=document.createElement('div');w.className='scroll';t.before(w);w.append(t)});
  art.querySelectorAll('[data-anim]').forEach(d=>{const def=WIDGETS[d.dataset.anim];if(def)mount(d,def);d.remove()});
  const mm=art.querySelectorAll('code.language-mermaid');if(mm.length)loadMermaid(()=>{mm.forEach(cd=>{const d=document.createElement('div');d.className='mermaid';d.textContent=cd.textContent;cd.parentElement.replaceWith(d)});Promise.resolve().then(()=>mermaid.run({nodes:art.querySelectorAll('.mermaid')})).catch(()=>{})});
  const p=CH[i-1],n=CH[i+1],f=document.createElement('div');f.className='chfoot';
  f.innerHTML=`<div>${p?`<button class="btn" data-go="${i-1}">← ${esc(p.t)}</button>`:''}</div><div class="mid"><button class="btn" id="mk"></button></div><div class="nx">${n?`<button class="btn pri" data-go="${i+1}">${esc(n.t)} →</button>`:''}</div>`;
  art.append(f);$('#mk').onclick=()=>markRead(c.f,!S.read.includes(c.f));
  $('#prev').disabled=!p;$('#next').disabled=!n;
  $('#otl').innerHTML=[...art.querySelectorAll('h2,h3')].map(h=>`<li class="${h.tagName.toLowerCase()}" data-h="${h.id}"><button data-jump="${h.id}">${esc(h.textContent)}</button></li>`).join('')||'<li class="last">No sections.</li>';
  S.cur=c.f;S.t=Date.now();save();
  try{history.replaceState(null,'','#'+c.f)}catch(e){}
  paint();
  const el=opt.anchor&&document.getElementById(opt.anchor);
  M.scrollTop=el?relTop(el)+(opt.off||0):0;onScroll();
}
function markRead(f,v){const has=S.read.includes(f);if(v&&!has)S.read.push(f);if(!v&&has)S.read=S.read.filter(x=>x!==f);save();paint()}
function ago(t){const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago'}
function paint(){const rd=new Set(S.read);
  $('#side').innerHTML=MODS.map(([name,a,b])=>`<div class="mod"><h4>${name}</h4><ol>${CH.slice(a,b).map(c=>`<li class="${rd.has(c.f)?'read':''} ${c.i===idx?'cur':''}"><button data-go="${c.i}"><i>${c.i===idx?'●':rd.has(c.f)?'✓':'○'}</i><span>${String(c.i+1).padStart(2,'0')} ${esc(c.t)}</span></button></li>`).join('')}</ol></div>`).join('');
  const n=CH.filter(c=>rd.has(c.f)).length;$('#rbig').innerHTML=`${n}<small>/ ${CH.length} chapters read</small>`;
  $('#cells').innerHTML=CH.map(c=>`<button data-go="${c.i}" title="${esc(c.t)}" aria-label="${esc(c.t)}" class="${c.i===idx?'cur':rd.has(c.f)?'read':''}"></button>`).join('');
  const mk=$('#mk');if(mk&&CH[idx])mk.textContent=rd.has(CH[idx].f)?'✓ Read':'Mark as read';
  const lc=CH.find(c=>c.f===S.cur);if(lc&&S.t)$('#last').innerHTML=`Last read: <b>${esc(lc.t)}</b>${S.head?' › '+esc(S.head):''} · ${ago(S.t)}`;
  const cur=$('#side .cur');if(cur){const r=cur.getBoundingClientRect(),sr=$('#side').getBoundingClientRect();if(r.top<sr.top||r.bottom>sr.bottom)$('#side').scrollTop+=r.top-sr.top-120}}
let mmState=0,mmQ=[];
function loadMermaid(cb){if(mmState===2)return cb();mmQ.push(cb);if(mmState)return;mmState=1;const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js';s.onload=()=>{mmState=2;try{mermaid.initialize({startOnLoad:false,theme:'neutral'})}catch(e){}mmQ.forEach(f=>f())};document.head.append(s)}

let saveT=0;
function onScroll(){const max=M.scrollHeight-M.clientHeight,p=max>0?M.scrollTop/max:1;$('#pbar').style.width=(p*100)+'%';
  const mt=M.getBoundingClientRect().top;let a=null,top=0,hd='';
  $('#art').querySelectorAll('h2[id],h3[id]').forEach(h=>{const t=h.getBoundingClientRect().top-mt;if(t<=90){a=h.id;top=t;hd=h.textContent}});
  document.querySelectorAll('#otl li').forEach(li=>li.classList.toggle('on',li.dataset.h===a));
  clearTimeout(saveT);saveT=setTimeout(()=>{if(idx<0)return;S.anchor=a;S.off=a?Math.round(-top):0;S.head=hd;S.t=Date.now();if(p>0.95)markRead(CH[idx].f,true);save()},300)}
M.addEventListener('scroll',onScroll,{passive:true});

function closeSide(){$('#side').classList.remove('open');$('#backdrop').classList.remove('open')}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-go]');if(b){go(+b.dataset.go);return}
  const j=e.target.closest('[data-jump]');if(j){const el=document.getElementById(j.dataset.jump);if(el)M.scrollTop=relTop(el)-14;return}
  const a=e.target.closest('#art a[href^="#"]');if(a){e.preventDefault();const h=decodeURIComponent(a.getAttribute('href').slice(1));const i=CH.findIndex(c=>c.f===ANCH[h]);if(i===idx){const el=document.getElementById(h);if(el)M.scrollTop=relTop(el)-14}else if(i>=0)go(i,{anchor:h,off:-14})}});
$('#prev').onclick=()=>go(idx-1);$('#next').onclick=()=>go(idx+1);
$('#menu').onclick=()=>{$('#side').classList.add('open');$('#backdrop').classList.add('open')};
$('#backdrop').onclick=closeSide;
$('#theme').onclick=()=>{const r=document.documentElement;const dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;r.dataset.theme=dark?'light':'dark';try{localStorage.setItem('aisd-theme',r.dataset.theme)}catch(e){}};
$('#toastx').onclick=()=>$('#toast').hidden=true;
$('#toastb').onclick=()=>{$('#toast').hidden=true;M.scrollTop=0};
addEventListener('keydown',e=>{if(e.target.closest('input'))return;if(e.key==='ArrowRight'&&idx<CH.length-1)go(idx+1);if(e.key==='ArrowLeft'&&idx>0)go(idx-1)});
addEventListener('hashchange',()=>{const i=CH.findIndex(c=>'#'+c.f===location.hash);if(i>=0&&i!==idx)go(i)});

// Chapters: dist/index.html has them inlined in <script id="book">; the dev page fetches chapters/*.md
function loadBook(){const el=document.getElementById('book');if(el)return Promise.resolve(JSON.parse(el.textContent));
  return fetch('chapters/index.json').then(r=>r.json()).then(ix=>Promise.all(ix.chapters.map(c=>fetch('chapters/'+c.file+'.md').then(r=>r.text()).then(md=>({file:c.file,title:c.title,md})))).then(chapters=>({chapters,anchors:ix.anchors})))}
loadBook().then(j=>{CH=j.chapters.map((c,i)=>({f:c.file,t:c.title,md:c.md,i}));ANCH=j.anchors||{};
  const hi=CH.findIndex(c=>'#'+c.f===location.hash),si=CH.findIndex(c=>c.f===S.cur);
  if(hi>=0&&hi!==si)go(hi);
  else if(si>=0){const t=S.t,hd=S.head;go(si,{anchor:S.anchor,off:S.off});
    if(t){$('#toastt').textContent=`Back where you left off (${ago(t)}): ${CH[si].t}${hd?' › '+hd:''}`;$('#toast').hidden=false;setTimeout(()=>$('#toast').hidden=true,9000)}}
  else go(0);
}).catch(err=>{$('#art').innerHTML=`<div class="err">Could not load the chapters (${esc(err.message)}). Open it through the dev server: npm run dev.</div>`});
