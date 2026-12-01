// Hand-built animations: TTFT/TPS, prefill/decode, KV cache, routing, batching, speculative decoding, parallelism
const tokensW={title:'TTFT and tokens per second',
  init(st,W){W.out='Once upon a time , a small robot learned to read every book in the city library .'.split(' ');W.ttft=0.8;W.tps=12;
    st.innerHTML=`<div class="range"><label for="r-ttft">Time to first token (seconds)</label><input id="r-ttft" type="range" min="0.2" max="3" step="0.1" value="0.8"><span id="v-ttft">0.8 s</span></div><div class="range"><label for="r-tps">Decode speed (tokens per second)</label><input id="r-tps" type="range" min="3" max="40" step="1" value="12"><span id="v-tps">12</span></div><div class="lab">Streaming answer to “Tell me a story”</div><div class="chips" id="tk-out"></div><div class="stats"><div>TTFT<b id="s1">0.8 s</b></div><div>Tokens so far<b id="s2">0</b></div><div>Elapsed<b id="s3">0 s</b></div></div>`;
    st.querySelector('#r-ttft').oninput=e=>{W.ttft=+e.target.value;st.querySelector('#v-ttft').textContent=W.ttft.toFixed(1)+' s';W.i=0;W.redraw()};
    st.querySelector('#r-tps').oninput=e=>{W.tps=+e.target.value;st.querySelector('#v-tps').textContent=W.tps;W.i=0;W.redraw()}},
  n:W=>W.out.length+1,
  ms:(i,W)=>i===0?W.ttft*1000:1000/W.tps,
  draw(i,st,W){const k=i;st.querySelector('#tk-out').innerHTML=k?W.out.slice(0,k).map((t,j)=>`<span class="chip ${j===k-1?'new':''}">${esc(t)}</span>`).join(''):'<span class="chip ghost">reading the prompt…</span>';
    const tot=k?W.ttft+(k-1)/W.tps:0;st.querySelector('#s1').textContent=W.ttft.toFixed(1)+' s';st.querySelector('#s2').textContent=k;st.querySelector('#s3').textContent=tot.toFixed(1)+' s';
    return k?`The first token arrived after <b>${W.ttft.toFixed(1)} s</b> (TTFT). After that, a new token every ${(1000/W.tps).toFixed(0)} ms (${W.tps} tokens per second).`:'The user is waiting while the model reads the prompt. This wait is the TTFT.'}};
const prefillW={title:'Prefill reads the whole prompt, decode writes one token at a time',
  init(st,W){W.p='What is the capital of Japan ?'.split(' ');W.o='The capital of Japan is Tokyo .'.split(' ');
    st.innerHTML=`<div class="lab">Prompt</div><div class="chips" id="pp"></div><div class="lab">KV cache</div><div class="grid" id="kv" style="grid-template-columns:repeat(14,minmax(0,1fr))"></div><div class="lab">Answer</div><div class="chips" id="po"></div><div class="meter"><span>Math units busy</span><div><i id="m1"></i></div><span id="m1v"></span></div><div class="meter"><span>Memory traffic</span><div><i class="p" id="m2"></i></div><span id="m2v"></span></div>`},
  n:W=>W.o.length+1,ms:1300,
  draw(i,st,W){const P=W.p.length;st.querySelector('#pp').innerHTML=W.p.map(t=>`<span class="chip ${i>=1?'hot':''}">${esc(t)}</span>`).join('');
    const nk=i===0?0:P+i-1;st.querySelector('#kv').innerHTML=Array.from({length:14},(_,j)=>`<i class="${j<nk?(j>=nk-(i===1?P:1)?'calc':'reuse'):''}"></i>`).join('');
    st.querySelector('#po').innerHTML=W.o.slice(0,i).map((t,j)=>`<span class="chip ${j===i-1?'new':''}">${esc(t)}</span>`).join('');
    const c=i===0?0:i===1?90:28,m=i===0?0:i===1?35:95;st.querySelector('#m1').style.width=c+'%';st.querySelector('#m2').style.width=m+'%';st.querySelector('#m1v').textContent=c+'%';st.querySelector('#m2v').textContent=m+'%';
    if(i===0)return'A request arrives. Nothing has been computed yet.';
    if(i===1)return`<b>Prefill:</b> all ${P} prompt tokens are processed at the same time in one pass. Their Keys and Values go into the KV cache and the first output token comes out. The GPU is compute-bound.`;
    return`<b>Decode step ${i-1}:</b> only one new token, but the GPU still reads all the weights and the whole KV cache from memory. The math units mostly wait. Decode is memory-bandwidth-bound.`}};
const kvW={title:'Without and with a KV cache',seg:['Without KV cache','With KV cache'],
  init(st){st.innerHTML=`<div class="grid" id="g" style="grid-template-columns:4.5em repeat(10,minmax(0,1fr))"></div><div class="stats"><div>K,V computed this step<b id="a1">0</b></div><div>Total computed<b id="a2">0</b></div></div>`},
  n:6,ms:1400,
  draw(i,st,W){const P=4;let h='',tot=0;for(let t=0;t<6;t++){const len=P+t+1,vis=t<=i;h+=`<span class="rowl">${vis?'Step '+(t+1):''}</span>`;for(let j=0;j<10;j++){let c='';if(vis&&j<len)c=W.mode===0||j===len-1||t===0?'calc':'reuse';h+=`<i class="${c}"></i>`}
      if(t<=i)tot+=W.mode===0?len:(t===0?len:1)}
    st.querySelector('#g').innerHTML=h;const now=W.mode===0?P+i+1:(i===0?P+1:1);st.querySelector('#a1').textContent=now;st.querySelector('#a2').textContent=tot;
    return W.mode===0?`No cache: to produce the next token, the model recomputes Key and Value for <b>all ${P+i+1} tokens</b>. The work keeps growing.`:`With a KV cache: Keys and Values of old tokens (pale) are reused, and only the <b>one new token</b> (pink) is computed. The price is GPU memory to hold the cache.`}};
const routeW={title:'Send each query to the right model',
  init(st,W){W.q=[['Hi, how are you?',0],['Summarize this short email',0],['Write me a long detailed business plan',1],['Translate this sentence to French',0],['Design the architecture for a ticketing system',1],['Is this ticket a refund request?',0]];
    st.innerHTML=`<div class="router" id="rt"></div><div class="bins"><div class="bin"><h5>Small model<small>cheap, fast · 1 unit per query</small></h5><div id="b0"></div></div><div class="bin"><h5>Big model<small>most accurate, expensive · 20 units per query</small></h5><div id="b1"></div></div></div><div class="stats"><div>Cost with routing<b id="c1">0</b></div><div>Everything to the big model<b id="c2">0</b></div></div>`},
  n:W=>W.q.length*2,ms:1100,
  draw(i,st,W){const k=Math.floor(i/2),placed=i%2?k+1:k;const cur=W.q[k];
    st.querySelector('#rt').innerHTML=`<small>Router</small>“${esc(cur[0])}”`;
    [0,1].forEach(b=>st.querySelector('#b'+b).innerHTML=W.q.slice(0,placed).filter(x=>x[1]===b).map(x=>`<span class="chip ${x===cur&&i%2?'new':''}">${esc(x[0])}</span>`).join(''));
    const c=W.q.slice(0,placed).reduce((s,x)=>s+(x[1]?20:1),0);st.querySelector('#c1').textContent=c;st.querySelector('#c2').textContent=placed*20;
    return i%2?`Sent to the <b>${cur[1]?'big':'small'} model</b>: ${cur[1]?'this needs deep reasoning, worth paying for quality.':'an easy task, the small model does it well for far less.'}`:'The router (rules, a classifier, or a small LLM) looks at the query and judges how hard it is.'}};
const batchW={title:'Naive batching vs continuous batching',seg:['Naive batching','Continuous batching'],
  init(st,W){const L=[3,7,2,5,4,2,6,3],S=4;let g=[[],[],[],[]],end=0;
    if(W.mode===0){for(let b=0;b<L.length;b+=S){const grp=L.slice(b,b+S),m=Math.max(...grp);for(let s=0;s<S;s++)for(let t=0;t<m;t++)g[s][end+t]=t<grp[s]?b+s:-1;end+=m}}
    else{const free=[0,0,0,0];L.forEach((l,r)=>{const s=free.indexOf(Math.min(...free));for(let t=0;t<l;t++)g[s][free[s]+t]=r;free[s]+=l});end=Math.max(...free);for(let s=0;s<S;s++)for(let t=0;t<end;t++)if(g[s][t]===undefined)g[s][t]=-1}
    W.g=g;W.end=end;
    st.innerHTML=`<div class="grid" id="bg" style="grid-template-columns:3.6em repeat(14,minmax(0,1fr))"></div><div class="stats"><div>Steps run<b id="d1">0</b></div><div>GPU slots used<b id="d2">0%</b></div><div>All 8 requests done<b id="d3">–</b></div></div>`},
  n:W=>W.end,ms:650,
  draw(i,st,W){const hue=['#8fd3ff','#ffd479','#b9f0c8','#c9b6ff','#ffb4c9','#9ff0ff','#ffc69a','#d9f59a'];let h='',busy=0,all=0;
    for(let s=0;s<4;s++){h+=`<span class="rowl">Slot ${s+1}</span>`;for(let t=0;t<14;t++){const v=W.g[s][t];if(t<=i&&v!==undefined){all++;if(v>=0)busy++}h+=t<=i&&v!==undefined?(v>=0?`<i style="background:${hue[v]}">R${v+1}</i>`:'<i class="idle"></i>'):'<i></i>'}}
    st.querySelector('#bg').innerHTML=h;st.querySelector('#d1').textContent=i+1;st.querySelector('#d2').textContent=Math.round(busy/all*100)+'%';st.querySelector('#d3').textContent=i===W.end-1?W.end+' steps':'–';
    return W.mode===0?'Naive batching: the whole batch waits for the slowest request. Hatched cells are wasted GPU slots.':'Continuous batching: as soon as one request finishes, a new one fills its slot at the next step. The GPU stays full.'}};
const specW={title:'Draft model guesses, target model verifies',
  init(st,W){W.r=[[['Tokyo','is','the','largest'],3,'capital'],[['of','Japan','and','the'],3,'its'],[['largest','city','by','far'],4,'.']];
    st.innerHTML=`<div class="lab">Draft model (small, fast) proposes 4 tokens</div><div class="chips" id="sd"></div><div class="lab">Accepted text</div><div class="chips" id="so"></div><div class="stats"><div>Target model runs<b id="e1">0</b></div><div>Tokens accepted<b id="e2">0</b></div></div>`},
  n:7,ms:1700,
  draw(i,st,W){const k=Math.min(2,Math.floor(i/2)),ver=i%2===1||i===6,r=W.r[k],done=ver?k+1:k;
    st.querySelector('#sd').innerHTML=r[0].map((t,j)=>`<span class="chip ${ver?(j<r[1]?'ok':'bad'):'ghost'}">${esc(t)}</span>`).join('')+(ver?`<span class="chip new">${esc(r[2])}</span>`:'');
    let out=[];for(let x=0;x<done;x++){const rr=W.r[x];out=out.concat(rr[0].slice(0,rr[1]),[rr[2]])}
    st.querySelector('#so').innerHTML=out.map(t=>`<span class="chip hot">${esc(t)}</span>`).join('');st.querySelector('#e1').textContent=done;st.querySelector('#e2').textContent=out.length;
    if(i===6)return`The big model ran only <b>3 times</b> and produced <b>${out.length} tokens</b>, instead of ${out.length} runs. Checking 4 tokens costs about the same as generating 1, because decode is memory-bound.`;
    if(!ver)return`Round ${k+1}: the draft model quickly guesses the next 4 tokens (dashed = not yet verified).`;
    return r[1]===4?'The target model checks all 4 in <b>one run</b>: all correct, plus one extra token of its own.':`The target model checks all 4 in <b>one run</b>: it keeps the first ${r[1]} and replaces the wrong one with its own token. The output is the same as if the big model wrote it alone.`}};
const parW={title:'Splitting a model across GPUs',seg:['Tensor parallelism','Pipeline parallelism'],
  init(st){st.innerHTML=`<div class="grid" id="pg" style="grid-template-columns:4.5em repeat(4,minmax(0,1fr))"></div>`},
  n:5,ms:1300,
  draw(i,st,W){let h='<span class="rowl"></span>'+[1,2,3,4].map(g=>`<span class="rowl" style="justify-content:center">GPU ${g}</span>`).join('');
    for(let l=0;l<4;l++){h+=`<span class="rowl">Layer ${l+1}</span>`;for(let g=0;g<4;g++){const own=W.mode===0||g===l;const act=i<4&&l===i&&own;h+=`<i class="${act?'calc':own?'reuse':''}">${own?(W.mode===0?'¼':'all'):''}</i>`}}
    st.querySelector('#pg').innerHTML=h;
    if(i===4)return W.mode===0?'Each GPU holds a slice of every weight matrix. The GPUs talk at every layer, so they need a very fast link like NVLink.':'Each GPU holds a few whole layers and passes its output to the next GPU, like an assembly line.';
    return W.mode===0?`Layer ${i+1}: all 4 GPUs work at once, each on a quarter of the matrices, then combine results.`:`Layer ${i+1} runs on GPU ${i+1}; the others wait or work on other requests.`}};
