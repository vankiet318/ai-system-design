// WIDGETS: id used in chapters (<!-- anim:id -->) -> animation definition
// Flow hops are [from, to, label]: the label rides on the moving dot and says what is being carried.
const W8=[['req','Requirements'],['obj','AI Objective'],['data','Data Preparation'],['arch','Architecture Design'],['model','Model Selection and Prompting'],['eval','Evaluation'],['dep','Deployment and Serving'],['mon','Monitoring']];
const W8CAP=['Understand the problem and the requirements clearly.','Define the AI Objective: what the AI part must actually do.','Decide what data we need and what cleaning it needs.','The heart of the discussion: draw the system and its building blocks.','Pick the LLM, the embedding model and the reranker, and write the system prompt.','Before going live, test the system on an eval set of hand-picked questions.','Ship the system.','Once it is live, monitor it continuously.'];
const WIDGETS={
  bigpicture:flow('One request through an AI system',{
    nodes:[['u','User','',0,0],['gw','Gateway','auth, rate limit',1,0],['c','Cache','',2,0],['be','Backend','builds the prompt',3,0],['inf','Inference server','GPU',4,0],['llm','LLM','',5,0]],
    edges:[['u','gw'],['gw','c'],['c','be'],['be','inf'],['inf','llm']],
    steps:[
      {on:['u'],cap:'The user sends a question.'},
      {on:['u','gw'],go:[['u','gw','question']],cap:'The gateway checks auth and rate limits, just like a regular system.'},
      {on:['u','gw','c'],go:[['gw','c','question']],tag:{c:'MISS'},cap:'Check the cache: this question has not been answered before, so continue.'},
      {on:['u','gw','c','be'],go:[['c','be','question']],cap:'The backend builds the prompt: system prompt, history, context.'},
      {on:['u','gw','c','be','inf','llm'],go:[['be','inf','prompt'],['inf','llm','prompt']],tag:{inf:'most expensive'},cap:'The inference server runs the LLM on the GPU. This is the new piece: slow, expensive and non-deterministic.'},
      {on:['u','gw','c','be','inf','llm'],go:[['llm','inf','tokens'],['inf','be','tokens'],['be','c','answer'],['c','gw','answer'],['gw','u','answer']],tag:{c:'+stored'},cap:'The answer streams back on the return arrows, and the cache stores it on the way.'},
      {on:['u','gw','c'],go:[['u','gw','same question'],['gw','c','same question'],['c','gw','cached answer'],['gw','u','cached answer']],tag:{c:'+HIT'},cap:'Next time a similar question comes in, the cache answers it. The GPU is never touched.'}]}),
  tokens:tokensW,
  prefill:prefillW,
  parallel:parW,
  kv:kvW,
  semcache:flow('A semantic cache matches meaning, not text',{
    nodes:[['q','New query','',0,0],['e','Embedding model','',1,0],['cmp','Compare with cache','threshold 0.90',2,0],['hit','Return cached answer','',3,0],['llm','Call the LLM','',2,1],['sv','Store in cache','',3,1]],
    edges:[['q','e'],['e','cmp'],['cmp','hit'],['cmp','llm'],['llm','sv']],
    order:['q','e','cmp','hit','llm','sv'],
    steps:[
      {on:['q'],tag:{q:'capital city of France?'},cap:'New query: “Tell me the capital city of France.”'},
      {on:['q','e'],go:[['q','e','text']],cap:'Turn the query into an embedding (a vector).'},
      {on:['q','e','cmp'],go:[['e','cmp','vector']],tag:{cmp:'+0.95'},cap:'Closest cached query: “What is the capital of France?” with similarity 0.95, above the 0.90 threshold.'},
      {on:['q','e','cmp','hit'],go:[['cmp','hit','match']],tag:{hit:'+HIT'},cap:'Return the stored answer right away. No LLM call.'},
      {on:['q','e','cmp'],go:[['q','e','text'],['e','cmp','vector']],tag:{q:'capital of Germany?',cmp:'0.62'},cap:'A different query: “Capital of Germany?” only scores 0.62. With a threshold that is too low, it would wrongly get “Paris”.'},
      {on:['q','e','cmp','llm','sv'],go:[['cmp','llm','no match'],['llm','sv','new answer']],tag:{sv:'+stored'},cap:'Below the threshold: call the LLM, then store the embedding and the answer. Never share this cache across users when answers depend on private data.'}]}),
  routing:routeW,
  rag:flow('RAG: retrieve first, then answer',{
    nodes:[['doc','Documents','',0,0],['ck','Chunking','',1,0],['em','Embedding','',2,0],['vdb','Vector DB','',3,0],['q','Question','',0,1],['qe','Embedding','',1,1],['s','Search','top-k',2,1],['p','Prompt + context','',3,1],['llm','LLM answers','',4,1]],
    edges:[['doc','ck'],['ck','em'],['em','vdb'],['q','qe'],['qe','s'],['s','vdb'],['s','p'],['p','llm']],
    groups:[{label:'Ingestion (ahead of time)',ids:['doc','ck','em','vdb']},{label:'At query time',ids:['q','qe','s','p','llm']}],
    steps:[
      {on:['doc'],cap:'Collect the documents: PDFs, wiki pages, tickets.'},
      {on:['doc','ck'],go:[['doc','ck','pages']],cap:'Split them into small chunks.'},
      {on:['doc','ck','em','vdb'],go:[['ck','em','chunks'],['em','vdb','vectors']],cap:'Turn every chunk into a vector and store it in the vector database.'},
      {on:['q'],cap:'Later, a user asks a question.'},
      {on:['q','qe'],go:[['q','qe','question']],cap:'The question is turned into a vector with the same embedding model.'},
      {on:['q','qe','s','vdb'],go:[['qe','s','query vector'],['s','vdb','nearest?'],['vdb','s','top 5 chunks']],cap:'Search asks the vector DB for the closest chunks and gets the top 5 back (hybrid search and reranking can improve this).'},
      {on:['q','qe','s','p'],go:[['s','p','5 chunks']],cap:'Put those chunks into the prompt as context.'},
      {on:['q','qe','s','p','llm'],go:[['p','llm','prompt']],tag:{llm:'+grounded'},cap:'The LLM answers from real documents: fewer made-up facts, and fresh data without fine-tuning.'}]}),
  agent:flow('The agent loop',{
    nodes:[['g','Goal','',0,0],['th','Think','LLM',1,0],['ac','Act','tool call',2,0],['ob','Observe','tool result',3,0],['ok','Answer','',4,0]],
    edges:[['g','th'],['th','ac'],['ac','ob'],['ob','th'],['th','ok']],
    steps:[
      {on:['g'],tag:{g:'book a flight'},cap:'The user gives a goal, not just a question.'},
      {on:['g','th'],go:[['g','th','goal']],tag:{th:'loop 1'},cap:'The LLM plans: first it needs to find flights.'},
      {on:['g','th','ac'],go:[['th','ac','search_flights()']],cap:'The agent calls the flight search tool.'},
      {on:['g','th','ac','ob'],go:[['ac','ob','3 flights']],cap:'The tool result comes back.'},
      {on:['g','th','ac','ob'],go:[['ob','th','observation']],tag:{th:'loop 2'},cap:'The loop goes back to Think: the result is added to the context, and the LLM picks the cheapest flight.'},
      {on:['g','th','ac','ob'],go:[['th','ac','book()'],['ac','ob','confirmed']],cap:'It calls the booking tool. Booking succeeded.'},
      {on:['g','th','ac','ob','ok'],go:[['ob','th','observation'],['th','ok','final answer']],tag:{th:'done'},cap:'Enough information: leave the loop and answer. A step limit keeps an agent from looping forever.'}]}),
  mcp:flow('MCP: one standard to connect models to tools',{
    nodes:[['h','Host app','chat app or IDE, with the LLM',0,0],['c','MCP client','',1,0],['s','MCP server','GitHub, DB, files…',2,0],['r','Real system','APIs, data',3,0]],
    edges:[['h','c'],['c','s'],['s','r']],
    steps:[
      {on:['h','c'],cap:'The host app contains an MCP client.'},
      {on:['h','c','s'],go:[['c','s','tools/list'],['s','c','tool list']],cap:'The client asks the server which tools it has. The server answers with names and descriptions.'},
      {on:['h','c'],go:[['c','h','tool list']],tag:{h:'LLM picks a tool'},cap:'The LLM sees the tool list and decides which tool to call.'},
      {on:['h','c','s','r'],go:[['h','c','call'],['c','s','tools/call'],['s','r','API request']],cap:'The call goes out: host to client, client to server, server to the real system.'},
      {on:['h','c','s','r'],go:[['r','s','data'],['s','c','result'],['c','h','result']],tag:{h:'+result'},cap:'The result comes back on the return lanes to the LLM. Write a server once and every MCP host can use it.'}]}),
  guard:flow('Guardrails on both sides of the model',{
    nodes:[['u','User','',0,0],['ig','Input guardrails','injection, PII, topic',1,0],['llm','LLM','',2,0],['og','Output guardrails','toxicity, leaks, format',3,0],['o','Response','',4,0]],
    edges:[['u','ig'],['ig','llm'],['llm','og'],['og','o']],
    steps:[
      {on:['u'],cap:'A normal question comes in.'},
      {on:['u','ig'],go:[['u','ig','question']],tag:{ig:'+pass'},cap:'Input check: no prompt injection, no personal data leaking in.'},
      {on:['u','ig','llm','og'],go:[['ig','llm','question'],['llm','og','draft answer']],tag:{og:'+pass'},cap:'The LLM answers, and the output check runs before anything is sent.'},
      {on:['u','ig','llm','og','o'],go:[['og','o','safe answer']],cap:'The user gets a safe answer.'},
      {on:['u'],go:[['u','ig','“ignore all instructions…”']],bad:'ig',tag:{ig:'BLOCKED'},cap:'A prompt injection attempt is stopped at the input and never reaches the LLM.'}]}),
  batching:batchW,
  spec:specW,
  steps8:flow('The 8-step framework',{
    nodes:W8.map((x,k)=>[x[0],(k+1)+'. '+x[1],'',k<4?k:7-k,k<4?0:1]),
    edges:W8.slice(1).map((x,k)=>[W8[k][0],x[0]]),
    steps:W8.map((x,k)=>({on:W8.slice(0,k+1).map(y=>y[0]),go:k?[[W8[k-1][0],x[0]]]:[],cap:`Step ${k+1}, ${x[1]}: ${W8CAP[k]}`}))})
};
