## AI System Design Interview Questions

These are the most common AI System Design interview questions. For each one, the 8-step framework above works, and the hints tell us which building blocks matter the most.

- **Design a customer support chatbot on company documents.** RAG, hybrid search, reranking, prompt caching, guardrails, escalation to a human, and evals with LLM as a Judge.
- **Design ChatGPT (a general chat assistant at scale).** Inference servers, prefill and decode, continuous batching, streaming with SSE, model routing, context window management, memory, and back-of-the-envelope GPU estimation.
- **Design a Perplexity-like AI search engine.** Web retrieval, hybrid search, reranking, citations in the answer, semantic cache, and streaming.
- **Design an AI coding agent like Claude Code or Cursor.** The agent loop, tool calling, codebase RAG, sandboxing, permissions, SubAgents, context compaction, and verification with tests.
- **Design a real-time voice AI agent.** Streaming STT, LLM, and TTS, the latency budget, turn detection, barge-in, telephony, and tool calling.
- **Design a multi-agent research assistant.** Orchestrator and workers, SubAgents, parallel coordination, shared memory, cost limits, and tracing.
- **Design an LLM inference platform for many teams.** vLLM or SGLang, GPU autoscaling with warm pools, load balancing by outstanding tokens, prefix-aware routing, prefill-decode disaggregation, and multi-tenancy.
- **Design an AI Gateway for a company.** Multi-provider failover, rate limiting on tokens and cost, caching, guardrails, audit logs, and observability.
- **Design a document question-answering system for long legal contracts.** Document parsing, structure-aware chunking, Vectorless RAG or GraphRAG, and faithfulness evals.
- **Design a semantic cache for LLM responses.** Embeddings, vector search, the similarity threshold, per-tenant isolation, and invalidation.
- **Design an on-device AI assistant.** Small Language Models, quantization, distillation, and hybrid on-device and cloud routing.
- **Design an evaluation and monitoring pipeline for an LLM product.** Eval sets, LLM as a Judge, agent trajectory evaluation, traces and spans, and alerts on cost and quality.


## Quick Summary

Let's recap what we have learned:

- **AI System Design** builds on top of regular system design but adds a new layer: GPUs, tokens, streaming, non-determinism, and a real cost on every request.
- **Inference Server** is the heart of an AI system. It runs the LLM on a GPU and serves predictions. **vLLM** is the default. **SGLang** is best for multi-turn and RAG workloads. **TensorRT-LLM** is fastest on NVIDIA. **llama.cpp** runs models on everyday hardware.
- **AI Hardware:** GPUs are the default, TPUs are Google's ML chips, and LPUs keep the model in on-chip memory for very fast single-user speed. While writing the answer, the bottleneck is memory, not math.
- **Latency** in AI has new dimensions: TTFT, TPS (or TPOT), and throughput. Cost is billed in three categories: input, output, and reasoning tokens.
- **Prefill and Decode** are the two phases of inference. Prefill is compute-bound and decides TTFT. Decode is memory-bound and decides TPOT. Chunked prefill and Prefill-Decode Disaggregation stop them from fighting.
- **Scaling** in AI uses tensor parallelism and pipeline parallelism on top of horizontal scaling, with warm pools for auto scaling and token-aware load balancing.
- **Caching** has four flavors in AI: KV cache (managed by Paged Attention and shrunk by KV Cache Compression), prompt cache, semantic cache, and embedding cache. Each saves cost in a different way.
- **LLM Routing** sends each query to the right model. Rule-based, classifier-based, embedding-based, LLM-as-router, and cascade are the five strategies.
- **Vector DB** stores and searches embeddings using ANN search. HNSW for most apps, IVF+PQ when memory is tight, DiskANN when the index does not fit in RAM, ScaNN at billion scale.
- **Embedding model selection** is a high-leverage decision. Matryoshka embeddings let us truncate dimensions without retraining.
- **RAG** is the most common architecture for Q&A on private data. Document parsing, chunking, hybrid search, HyDE, reranking, and ColBERT make RAG much better. Agentic RAG lets an agent drive retrieval. GraphRAG adds a knowledge graph for multi-hop questions. Vectorless RAG lets the LLM navigate the document structure like a human reads a book.
- **Context Window Management** uses truncation, summarization, sliding window, compaction, or hierarchical memory. Context Engineering fights context rot, lost in the middle, and RoPE decay.
- **Streaming** is mandatory for any user-facing chat. We use SSE or WebSockets.
- **Async processing and message queues** handle long AI tasks like report generation, document indexing, transcription, or long agent runs.
- **Rate limiting** in AI works on tokens per minute, requests per minute, concurrency, and cost together.
- **AI Gateway** is the single layer all LLM calls flow through. It gives us multi-provider failover, centralized cost tracking, rate limiting, caching, guardrails, and observability in one place.
- **AI Agents** are an LLM plus instructions plus tools plus memory plus a loop. The LLM recommends tools, and our code (the harness) calls them. Common patterns are ReAct, Plan-and-Execute, Reflection, Agentic RAG, and computer-use agents.
- **AI Orchestration** is a developer-defined flow, while an agent is an LLM-defined flow. Loop Engineering designs the agent's loop, and Graph Engineering designs the system as nodes and edges.
- **Tool Calling** lets the LLM ask our code to run a function. **MCP** is the universal standard for connecting AI applications to tools and data. **Agent Skills** give the agent our know-how through progressive disclosure.
- **Structured Output** forces the LLM to return clean JSON that matches a schema, so the output is safe to use in the next step.
- **Memory** has four layers: context window, short-term, long-term, and external knowledge. It uses four core operations: Write, Read, Update, Forget.
- **Multi-Agent Systems** are several agents with focused roles working together, resting on Specialization, Communication, and Coordination. SubAgents keep the main context clean. **A2A** is the open standard for cross-vendor agent communication.
- **Multimodal Systems** add image, audio, and video. **Voice AI** streams STT -> LLM -> TTS with a tight latency budget and must handle barge-in. **Edge AI** runs small models on devices, often in a hybrid with the cloud.
- **Guardrails** protect us from hallucinations and unsafe outputs. **Prompt Injection** is defended with least privilege, code gates, human approval, and the dual LLM pattern. **AI Red Teaming** attacks our own system before someone else does. **LLM Watermarking** hides a detectable signal in generated text.
- **Data Privacy and Compliance** uses PII redaction, data residency, no-train clauses, BAAs, and audit logs to meet GDPR, HIPAA, and EU AI Act requirements.
- **Observability** in AI tracks tokens, cost, quality, and tool calls. For agents, traces and spans show every step.
- **Evaluation pipelines** replace unit tests in AI. LLM Evaluation, LLM as a Judge, and AI Agent Evaluation tell us if our changes are improvements.
- **Prompt Management** treats prompts like code: versioned, tested, and rolled out gradually.
- **Cost optimization** is a daily activity. Use cheaper models, prompt cache, semantic cache, shorter outputs, batch APIs, and better retrieval.
- **Multi-tenancy** needs per-tenant limits, quotas, cost tracking, and data isolation, especially in caches.
- **Fine-tuning** is rarely needed. RAG gives knowledge, fine-tuning gives behavior. When we do fine-tune, LoRA is the most popular cheap option.
- **Inference optimization** uses quantization, continuous batching, speculative decoding, **test-time compute** for reasoning models, Flash Attention, Mixture of Experts, distillation, and Grouped Query Attention.
- **Fault tolerance** in AI uses timeouts, retries, fallback models, graceful degradation, and output validation.
- **To solve any AI System Design problem**, use the 8-step approach: Requirements, AI Objective, Data Preparation, Architecture Design, Model Selection and Prompting, Evaluation, Deployment and Serving, Monitoring.

This is everything we need to design real AI systems from scratch.

## AI System Design Key Concepts Glossary

- **[AI System Design](#what-is-ai-system-design):** AI System Design is the discipline of designing the complete system around an AI model, especially an LLM, so that it can serve real users in a way that is fast, cheap, reliable, safe, and measurable.
- **Token:** A token is a small piece of text that an LLM reads and writes. One token is roughly 4 characters in English.
- **Inference:** Inference is the process of using a trained model to produce an output for a new input.
- **Inference Server:** An inference server is a special kind of server that loads the LLM into GPU memory and serves prediction requests.
- **vLLM:** vLLM is a high-throughput engine for serving LLMs, built to serve as many requests as possible on a GPU by managing the KV cache memory very efficiently.
- **SGLang:** SGLang is a fast LLM serving engine that is especially good for multi-turn chat, structured output, and RAG, because it reuses the KV cache of shared prefixes across requests.
- **TensorRT-LLM:** TensorRT-LLM is NVIDIA's own engine that squeezes the highest possible speed out of an NVIDIA GPU when it runs a large language model.
- **LPU:** An LPU is a chip that is built for one single job, running a large language model that is already trained, and producing text as fast as possible.
- **TTFT (Time to First Token):** TTFT is the time from sending the prompt to receiving the very first token back.
- **TPOT (Time Per Output Token):** TPOT is the time taken to produce each output token after the first one.
- **Prefill:** Prefill is the phase where the model reads and processes the entire input prompt in one single pass and produces the very first output token.
- **Decode:** Decode is the phase where the model generates the output tokens one at a time, reusing the KV Cache that prefill prepared.
- **Prefill-Decode Disaggregation:** Prefill-Decode Disaggregation is the technique of running the prefill phase and the decode phase on separate GPUs, so that they never fight for the same hardware.
- **Tensor Parallelism:** Tensor Parallelism is splitting the weight matrices of one model across multiple GPUs, so a model that does not fit on one GPU can still run.
- **KV Cache:** KV Cache is the stored Keys and Values of all previous tokens, computed once and reused at every future step, so the model does not redo the same work.
- **Paged Attention:** Paged Attention is a technique that manages KV Cache memory more efficiently by breaking it into small, fixed-size blocks called pages.
- **KV Cache Compression:** KV Cache Compression is the set of techniques that make the KV Cache smaller while keeping the quality of the model output almost the same.
- **Prompt Caching:** Prompt Caching is a technique where the model saves the work it already did for a repeated part of a prompt, so that next time it can reuse that saved work.
- **Semantic Caching:** Semantic Caching is a cache that matches questions by their meaning instead of their exact words.
- **Embedding Cache:** An Embedding Cache stores the embedding of a piece of text under a key built from the text plus the model name and version, so we never compute the same embedding twice.
- **LLM Routing:** LLM Routing is the practice of choosing the right LLM for each user query, instead of sending every query to the same LLM.
- **Embedding:** An embedding is a list of numbers that captures the meaning of a piece of text, so that similar things sit close together.
- **Vector Database:** A Vector Database is a database built to store embeddings and find the most similar ones to a given query very fast.
- **ANN Search:** Approximate Nearest Neighbor search finds vectors that are almost certainly the closest to a query without comparing it with every stored vector.
- **RAG (Retrieval-Augmented Generation):** RAG is a way to make an AI model answer using our own documents instead of only using what it already knows.
- **Chunk:** A chunk is a small piece of text that we cut out from a bigger document.
- **Hybrid Search:** Hybrid Search is a technique that combines keyword search and semantic search, and merges their results into one final ranked list.
- **HyDE:** HyDE is a technique where we first ask the model to write a fake answer to the question, and then we search using that fake answer instead of the question.
- **Reranker:** A Reranker is a model that takes a list of documents and reorders them, putting the most relevant ones at the top for a given question.
- **ColBERT:** ColBERT is a retrieval method that keeps one vector per token and matches the query and the document with a cheap late interaction step.
- **Agentic RAG:** Agentic RAG is a system where an AI Agent drives the retrieval process.
- **GraphRAG:** GraphRAG is RAG on top of a knowledge graph, so that we retrieve relationships, not just chunks.
- **Vectorless RAG:** Vectorless RAG is retrieval without embeddings or a vector database, where the LLM navigates the structure of the document to find the answer.
- **Context Engineering:** Context Engineering is the practice of designing, organizing, and managing everything that goes into an LLM's context window so that the model can do its task reliably.
- **Context Compaction:** Context compaction is the technique of shrinking the old conversation into a short summary, so the important facts stay while the context window gets space again.
- **Lost in the Middle:** Lost in the Middle is the behavior where a model uses the beginning and the end of a long context well, and ignores what is in the middle.
- **Token Streaming:** Token Streaming is sending each token to the user as soon as the model generates it, instead of waiting for the full response.
- **AI Gateway:** An AI Gateway is a reverse proxy specialized for LLM traffic, the single point where every LLM call in a company flows through.
- **AI Agent:** AI Agent = An LLM + Instructions + Tools + Memory + A loop that runs until the goal is achieved.
- **AI Agent Loop:** The AI Agent Loop is the think, act, observe cycle that an agent repeats until the task is done.
- **Harness:** The harness is the code around the LLM that runs the agent loop, calls the tools, and manages the context.
- **AI Orchestration:** AI Orchestration is the process of coordinating multiple AI components, such as LLMs, tools, data sources, and agents, to work together to finish a complex task.
- **Loop Engineering:** Loop Engineering is the practice of designing the repeating cycle that an AI agent runs, so that the agent keeps making real progress on a task and stops at the right moment with the right result.
- **Graph Engineering:** Graph Engineering is the practice of designing an AI system as a graph, where every step of the work is a node and every path from one step to another step is an edge.
- **Function Calling:** Function Calling is a way to let an LLM use external tools, APIs, and functions to get things done. It is also called tool calling.
- **MCP (Model Context Protocol):** MCP is an open standard that defines one common way for AI applications to connect to outside tools and data.
- **Agent Skill:** An Agent Skill is a folder of instructions, and optionally scripts and reference files, that an AI agent loads by itself only when the task actually needs it.
- **AI Agent Memory:** AI Agent Memory is the system that lets a stateless LLM act like it remembers across turns, sessions, and users.
- **Multi-Agent System:** A Multi-Agent System is a group of LLM-driven agents, each with its own role, that work together on a shared task.
- **AI SubAgent:** An AI SubAgent is a smaller, specialized agent that works under a main agent to handle a specific part of a larger task.
- **A2A (Agent2Agent Protocol):** A2A is an open standard for one agent to talk to another agent, even if they are built by different teams or vendors.
- **Voice AI Agent:** A Voice AI Agent is a software program that we can talk to using our voice, and it talks back to us, just like a phone call with a human.
- **LLM Guardrails:** LLM guardrails are safety checks that sit around an LLM to control what goes in and what comes out.
- **Prompt Injection:** Prompt Injection is an attack where someone slips their own instructions into the text that an AI application sends to the model, so that the model follows the attacker's instructions instead of the developer's instructions.
- **LLM Watermarking:** LLM Watermarking is a hidden signal that a model quietly leaves inside the text it writes, which a detector with the secret key can find later.
- **AI Agent Observability:** AI Agent Observability is the practice of recording and understanding everything an AI Agent does internally, step by step, so that we can see why it behaved the way it did.
- **LLM Evaluation:** LLM Evaluation is the process of measuring how well a Large Language Model performs on the tasks we expect it to do.
- **LLM as a Judge:** LLM as a Judge is a technique where we use a large language model to evaluate the output of another large language model.
- **Continuous Batching:** Continuous Batching is a way of running batches where the moment any request finishes, the server immediately replaces it with a new request that is waiting in the queue.
- **Speculative Decoding:** Speculative Decoding is a technique where we first guess the next few tokens quickly, and then ask the big model to verify all those guesses in one single run.
- **Model Quantization:** Model Quantization is the process of storing and computing a model's numbers at lower precision, so the model takes less memory and runs faster.
- **Knowledge Distillation:** Knowledge Distillation trains a small student model to imitate a big teacher model.
- **Flash Attention:** Flash Attention is the same attention, computed in a much smarter way on the GPU, without ever writing the full attention matrix to slow memory.
- **Mixture of Experts:** Mixture of Experts = Many small expert networks + A router that picks which ones to use for each token.
- **Grouped Query Attention:** Grouped Query Attention gives near Multi-Head Attention quality with a much smaller KV Cache by having groups of heads share Keys and Values.
- **LoRA:** LoRA freezes the original model weights and trains only a small set of extra adapter weights, which makes fine-tuning much cheaper.

## AI System Design FAQs

### What is AI System Design?

AI System Design is the discipline of designing the complete system around an AI model, especially a Large Language Model (LLM), so that it can serve real users in a way that is fast, cheap, reliable, safe, and measurable. It covers inference servers, GPUs, caching, RAG, vector databases, AI Agents, guardrails, evaluation, observability, and cost.

### How is AI System Design different from regular System Design?

All the regular System Design concepts like load balancers, caches, queues, and databases still apply. On top of them, AI System Design deals with GPUs, tokens, long streamed responses, non-deterministic output, and a real cost on every request. So, we use the same building blocks differently, and we add new ones like the inference server, the vector database, the AI Gateway, guardrails, and evals.

### What are the most important topics for an AI System Design interview?

The most important topics are the inference server and GPUs, prefill and decode, TTFT and throughput, KV Cache and prompt caching, semantic caching, LLM routing, RAG with hybrid search and reranking, AI Agents with tool calling and MCP, multi-agent systems, streaming, rate limiting, the AI Gateway, guardrails and prompt injection, evaluation with LLM as a Judge, observability, and cost estimation.

### How do I answer an AI System Design interview question?

Follow the 8-step framework: Requirements, AI Objective, Data Preparation, Architecture Design, Model Selection and Prompting, Evaluation, Deployment and Serving, and Monitoring. Start with the simplest design that works, and add complexity only when the requirements need it.

### When should I use RAG and when should I use fine-tuning?

RAG gives the model new knowledge, like our company documents. Fine-tuning gives the model new behavior, like a format, a tone, or a narrow skill. For most applications, better prompting plus RAG is enough. Fine-tuning is worth it only when we have a very narrow task and lots of high-quality training data.

### When should I use an AI Agent and when should I use a fixed workflow?

Use a fixed workflow (AI Orchestration) when the steps are known in advance. It is more predictable, cheaper, and easier to debug. Use an AI Agent only when the steps cannot be known in advance and the LLM must decide what to do next. In real systems, we often use a fixed workflow for the overall flow, and an agent inside one open-ended step.

### How do we reduce the cost of an LLM application?

Route easy queries to cheaper models, use prompt caching for long repeated prompts, use a semantic cache for repeated questions, keep outputs short, use batch APIs for non-urgent jobs, retrieve fewer but better chunks in RAG, and self-host small models for high-volume simple tasks.

### How do we reduce the latency of an LLM application?

Stream the response, use prompt caching to reduce TTFT, pick a smaller or faster model where possible, keep the prompt short, use speculative decoding and quantization on self-hosted models, and deploy close to the users. For voice agents, stream every stage and overlap them.

### What is the difference between MCP, A2A, and Agent Skills?

MCP connects an agent to tools and data sources. A2A connects an agent to other agents as peers. Agent Skills give an agent our know-how, our steps, and our format, loaded only when needed. They are complementary, not competing.

### How do we protect an AI Agent from prompt injection?

Assume the model will be hijacked, and design the system so that a hijacked model still cannot cause serious harm. Give the agent the least privilege, put every hard rule in code instead of the prompt, ask a human before irreversible actions, allowlist outgoing links and network calls, separate the untrusted data from the model that has tools, log everything, and red team before every release.
