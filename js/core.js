// Shared helpers, saved reading state, chapter groups
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY='aisd-reader-v2';
let S={cur:null,read:[],anchor:null,off:0,t:0,head:''};
try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object')S=Object.assign(S,v)}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
try{const th=localStorage.getItem('aisd-theme');if(th)document.documentElement.dataset.theme=th}catch(e){}
let CH=[],ANCH={},idx=-1,token=0;
const MODS=[['Foundations',0,3],['Scaling and caching',3,6],['Retrieval and context',6,9],['Serving',9,10],['Agents',10,14],['Voice and safety',14,16],['Quality and operations',16,20],['Interview',20,23]];
const M=$('#main');
