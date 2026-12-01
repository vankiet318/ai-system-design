// WIDGETS: id used in chapters (<!-- anim:id -->) -> animation definition
const W8=[['req','Requirements'],['obj','AI Objective'],['data','Data Preparation'],['arch','Architecture Design'],['model','Model Selection and Prompting'],['eval','Evaluation'],['dep','Deployment and Serving'],['mon','Monitoring']];
const WIDGETS={
  bigpicture:flow('One request through an AI system',{
    nodes:[['u','User','',0,0],['gw','Gateway','auth, rate limit',1,0],['c','Cache','',2,0],['be','Backend','builds the prompt',3,0],['inf','Inference server','GPU',4,0],['llm','LLM','',5,0]],
    edges:[['u','gw'],['gw','c'],['c','be'],['be','inf'],['inf','llm']],
    steps:[
      {on:['u'],cap:'The user sends a question.'},
      {on:['u','gw'],go:[['u','gw']],cap:'The gateway checks auth and rate limits, just like a regular system.'},
      {on:['u','gw','c'],go:[['gw','c']],tag:{c:'MISS'},cap:'Check the cache: not seen before, so continue.'},
      {on:['u','gw','c','be'],go:[['c','be']],cap:'The backend builds the prompt: system prompt, history, context.'},
      {on:['u','gw','c','be','inf','llm'],go:[['be','inf'],['inf','llm']],tag:{inf:'most expensive'},cap:'The inference server runs the LLM on the GPU. This is the new piece: slow, expensive and non-deterministic.'},
      {on:['u','gw','c','be','inf','llm'],go:[['llm','inf'],['inf','be'],['be','c'],['c','gw'],['gw','u']],tag:{c:'+stored'},cap:'The answer streams back to the user and is stored in the cache on the way.'},
      {on:['u','gw','c'],go:[['u','gw'],['gw','c'],['c','gw'],['gw','u']],tag:{c:'+HIT'},cap:'Next time a similar question comes in, it is served from the cache. No GPU needed.'}]}),
  tokens:tokensW,
  prefill:prefillW,
  parallel:parW,
  kv:kvW,
  semcache:flow('A semantic cache matches meaning, not text',{
    nodes:[['q','New query','',0,0],['e','Embedding','',1,0],['cmp','Compare with cache','threshold 0.90',2,0],['hit','Return cached answer','',3,0],['llm','Call the LLM','',2,1],['sv','Store in cache','',3,1]],
    edges:[['q','e'],['e','cmp'],['cmp','hit'],['cmp','llm'],['llm','sv']],
    order:['q','e','cmp','hit','llm','sv'],
    steps:[
      {on:['q'],tag:{q:'capital city of France?'},cap:'New query: “Tell me the capital city of France.”'},
      {on:['q','e'],go:[['q','e']],cap:'Turn the query into an embedding (a vector).'},
      {on:['q','e','cmp'],go:[['e','cmp']],tag:{cmp:'+0.95'},cap:'Closest cached query: “What is the capital of France?” with similarity 0.95, above the threshold.'},
      {on:['q','e','cmp','hit'],go:[['cmp','hit']],tag:{hit:'+HIT'},cap:'Return the stored answer right away. No LLM call.'},
      {on:['q','e','cmp'],go:[['q','e'],['e','cmp']],tag:{q:'capital of Germany?',cmp:'0.62'},cap:'A different query: “Capital of Germany?” only scores 0.62. With a threshold that is too low, it would wrongly get “Paris”.'},
      {on:['q','e','cmp','llm','sv'],go:[['cmp','llm'],['llm','sv']],tag:{sv:'+stored'},cap:'Below the threshold: call the LLM, then store the embedding and the answer. Never share this cache across users when answers depend on private data.'}]}),
  routing:routeW,
  rag:flow('RAG: retrieve first, then answer',{
    nodes:[['doc','Documents','',0,0],['ck','Chunking','',1,0],['em','Embedding','',2,0],['vdb','Vector DB','',3,0],['q','Question','',0,1],['qe','Embedding','',1,1],['s','Top-k search','',2,1],['p','Prompt + context','',3,1],['llm','LLM answers','',4,1]],
    edges:[['doc','ck'],['ck','em'],['em','vdb'],['q','qe'],['qe','s'],['s','vdb'],['s','p'],['p','llm']],
    groups:[{label:'Ingestion (ahead of time)',ids:['doc','ck','em','vdb']},{label:'At query time',ids:['q','qe','s','p','llm']}],
    steps:[
      {on:['doc'],cap:'Collect the documents: PDFs, wiki pages, tickets.'},
      {on:['doc','ck'],go:[['doc','ck']],cap:'Split them into small chunks.'},
      {on:['doc','ck','em','vdb'],go:[['ck','em'],['em','vdb']],cap:'Turn every chunk into a vector and store it in the vector database.'},
      {on:['q'],cap:'A user asks a question.'},
      {on:['q','qe'],go:[['q','qe']],cap:'The question is turned into a vector with the same embedding model.'},
      {on:['q','qe','s','vdb'],go:[['qe','s'],['s','vdb'],['vdb','s']],tag:{s:'top 5'},cap:'Find the closest chunks (hybrid search and reranking can improve this step).'},
      {on:['q','qe','s','p'],go:[['s','p']],cap:'Put those chunks into the prompt as context.'},
      {on:['q','qe','s','p','llm'],go:[['p','llm']],tag:{llm:'+grounded'},cap:'The LLM answers from real documents: fewer made-up facts, and fresh data without fine-tuning.'}]}),
  agent:flow('The agent loop',{
    nodes:[['g','Goal','',0,0],['th','Think','LLM',1,0],['ac','Act','tool call',2,0],['ob','Observe','tool result',3,0],['ok','Answer','',4,0]],
    edges:[['g','th'],['th','ac'],['ac','ob'],['ob','th'],['th','ok']],
    steps:[
      {on:['g'],tag:{g:'book a flight'},cap:'The user gives a goal, not just a question.'},
      {on:['g','th'],go:[['g','th']],tag:{th:'loop 1'},cap:'The LLM plans: first it needs to find flights.'},
      {on:['g','th','ac'],go:[['th','ac']],tag:{ac:'search_flights()'},cap:'The agent calls the flight search tool.'},
      {on:['g','th','ac','ob'],go:[['ac','ob']],tag:{ob:'3 flights'},cap:'The tool result comes back.'},
      {on:['g','th','ac','ob'],go:[['ob','th']],tag:{th:'loop 2'},cap:'The result goes back into the context. The LLM picks the cheapest flight and decides to book it.'},
      {on:['g','th','ac','ob'],go:[['th','ac'],['ac','ob']],tag:{ac:'book()',ob:'+confirmed'},cap:'It calls the booking tool. Booking succeeded.'},
      {on:['g','th','ac','ob','ok'],go:[['ob','th'],['th','ok']],tag:{th:'done'},cap:'Enough information: leave the loop and answer. A step limit keeps the agent from looping forever.'}]}),
  mcp:flow('MCP: one standard to connect models to tools',{
    nodes:[['h','Host app','chat app, IDE, with the LLM',0,0],['c','MCP client','',1,0],['s','MCP server','GitHub, DB, files…',2,0],['r','Real system','APIs, data',3,0]],
    edges:[['h','c'],['c','s'],['s','r']],
    steps:[
      {on:['h','c'],cap:'The host app contains an MCP client.'},
      {on:['h','c','s'],go:[['c','s'],['s','c']],tag:{s:'tools/list'},cap:'The client asks the server which tools it has. The server returns names and descriptions.'},
      {on:['h','c'],go:[['c','h']],tag:{h:'LLM picks a tool'},cap:'The LLM sees the tool list and decides which tool to call.'},
      {on:['h','c','s','r'],go:[['h','c'],['c','s'],['s','r']],tag:{s:'tools/call'},cap:'The client calls the tool through the server, and the server calls the real system.'},
      {on:['h','c','s','r'],go:[['r','s'],['s','c'],['c','h']],tag:{h:'+result'},cap:'The result goes back to the LLM. Write a server once and every MCP host can use it.'}]}),
  guard:flow('Guardrails on both sides of the model',{
    nodes:[['u','User','',0,0],['ig','Input guardrails','injection, PII, topic',1,0],['llm','LLM','',2,0],['og','Output guardrails','toxicity, leaks, format',3,0],['o','Response','',4,0]],
    edges:[['u','ig'],['ig','llm'],['llm','og'],['og','o']],
    steps:[
      {on:['u'],cap:'A normal question comes in.'},
      {on:['u','ig'],go:[['u','ig']],tag:{ig:'+pass'},cap:'Input check: no prompt injection, no personal data leaking in.'},
      {on:['u','ig','llm','og'],go:[['ig','llm'],['llm','og']],tag:{og:'+pass'},cap:'The LLM answers, and the output check runs before anything is sent.'},
      {on:['u','ig','llm','og','o'],go:[['og','o']],cap:'The user gets a safe answer.'},
      {on:['u'],go:[['u','ig']],bad:'ig',tag:{u:'“ignore all instructions…”',ig:'BLOCKED'},cap:'A prompt injection attempt is stopped at the input and never reaches the LLM.'}]}),
  batching:batchW,
  spec:specW,
  steps8:flow('The 8-step framework',{
    nodes:W8.map((x,k)=>[x[0],(k+1)+'. '+x[1],'',k<4?k:7-k,k<4?0:1]),
    edges:W8.slice(1).map((x,k)=>[W8[k][0],x[0]]),
    steps:W8.map((x,k)=>({on:W8.slice(0,k+1).map(y=>y[0]),go:k?[[W8[k-1][0],x[0]]]:[],cap:`Step ${k+1}: ${x[1]}.`}))})
};
