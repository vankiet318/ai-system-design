## Streaming Responses

In regular APIs, the server sends one response after the work is done.

In AI, we cannot wait for the full response. A long answer can take 30 seconds. The user cannot stare at a blank screen for 30 seconds.

So we **stream** the response. As soon as the LLM generates a token, we send it to the user. The user sees the text appear word by word. This is called **Token Streaming**.

The difference between a regular response and a streamed response looks like below:

```
Regular HTTP (no streaming)

   Client                       Server
     |                            |
     | --- request -------------> |
     |                            |  (model generates 500 tokens)
     |                            |  ...
     |                            |  ~10 seconds later
     | <-- full response -------- |
     |     (all 500 tokens)       |


Streaming (SSE)

   Client                       Server
     |                            |
     | --- request -------------> |
     | <-- "Once" --------------- |  ~800 ms (TTFT)
     | <-- " upon" -------------- |
     | <-- " a" ----------------- |
     | <-- " time" -------------- |
     |        ...                 |
     | <-- " end" --------------- |  ~10 seconds total
     | <-- [DONE] --------------- |
     |                            |
```

In streaming, the user sees the first token at TTFT (under a second) and watches the response build up. In a regular HTTP response, the user stares at a blank screen for 10 seconds and then everything appears at once. Streaming is what makes a slow LLM feel fast. It works perfectly.

There are two main ways to stream.

### Server-Sent Events (SSE)

The most popular way. The client opens an HTTP connection. The server keeps it open and writes chunks as they come. Each chunk is a small message that starts with `data:`, and the stream ends with a special `[DONE]` marker. This is what ChatGPT uses on the web.

### WebSockets

A two-way streaming connection. Used when we also need to receive messages from the client mid-stream (like cancel a request or send more context).

Streaming changes a lot of things in our backend:

- The connection has to stay alive for a long time (sometimes minutes).
- We cannot use a normal load balancer that times out at 30 seconds. We need to configure long timeouts.
- We need to handle disconnections gracefully (the user closes the tab).

## Async Processing for Long AI Tasks

Some AI tasks are too long to stream. For example:

- Generating a 100-page report
- Transcribing a 2-hour video
- Running an agent that takes 10 minutes to finish

For these, we do not stream. We do async processing.

The flow happens in two stages:

```
Stage 1: Client kicks off the job and gets a job_id back

   Client  ---request--->   Backend   ---enqueue--->  Queue
   Client  <--job_id, "processing"--   Backend


Stage 2: Worker runs the task in the background

   Queue   ---pull--->   Worker   ---run task--->   Database
                                  (saves result)


Stage 3: Client polls for the result (or gets a webhook)

   Client  ---poll job_id--->   Backend   ---read--->   Database
   Client  <---result/status---  Backend
```

Step by step:

**Step 1:** The client sends the request.

**Step 2:** The backend immediately responds with `{ "job_id": "12345", "status": "processing" }`.

**Step 3:** The backend puts the job in a message queue.

**Step 4:** A background worker picks up the job and runs it.

**Step 5:** When done, the worker stores the result in a database.

**Step 6:** The client polls the status using the Job ID, or gets a webhook callback.

This is the same pattern as regular async processing, but the tasks are AI tasks (LLM calls, embeddings, transcription, etc.).

## Message Queues in AI Systems

Message queues are heavily used in AI for the same reasons as regular systems: decoupling, reliability, and retry.

But in AI, the messages are heavier (long prompts, large documents, audio files). And the workers are slower (LLM calls, transcription).

Common usage:

- **Document indexing pipeline:** When a user uploads a PDF, we put it in a queue. A worker pulls it, chunks it, embeds it, and stores it in the Vector DB. This can take minutes.
- **Long agent runs:** An agent can take 5 minutes. We put the run in a queue and the worker handles it.
- **Bulk inference:** We have 10000 customer reviews to summarize. We put them all in a queue and have many workers process them in parallel.

Tools used: AWS SQS, RabbitMQ, Apache Kafka, Redis Streams.

Kafka shines when many independent consumers need to read the same stream of messages (for example, an indexing worker and an analytics worker both reading every uploaded document). SQS and RabbitMQ shine when each message should be processed by exactly one worker (a classic job queue). We pick based on the consumption pattern, not the AI part.

## Rate Limiting in AI

In regular APIs, we rate-limit by requests per second. Like 100 requests per minute per user.

In AI, this is not enough. Two requests can be very different in cost. One request can be 100 tokens, another can be 100,000 tokens.

So in AI, we rate-limit on multiple dimensions.

### Tokens Per Minute (TPM)

We track how many tokens a user has used in the last minute and block them after a limit.

### Requests Per Minute (RPM)

Same as before, but in addition to TPM.

### Concurrent Requests

How many requests is a user running at the same time? This matters because LLM requests are long-running.

### Cost-Based Rate Limiting

In some apps, we directly track the dollar cost a user is consuming and apply a cost cap.

Tools like Kong, Tyk, and Portkey provide multi-dimensional rate limiting for AI workloads.

Here, we have rate-limited on tokens, requests, concurrency, and cost together. This is critical because a buggy client can otherwise burn through our entire budget in minutes. Now, our AI system can stay safe under sudden load and abusive traffic.

## AI Gateway

In real production, our app does not call OpenAI, Anthropic, or our self-hosted vLLM directly. We put a single layer in between, called the **AI Gateway** (also called LLM Gateway). I will highly recommend treating the AI Gateway as one of the first pieces of infrastructure to build, because every other concern (cost, rate limiting, caching, guardrails, observability) becomes much easier once we have it.

Put simply, **an AI Gateway is a reverse proxy specialized for LLM traffic.**

A regular API gateway routes HTTP requests. An AI Gateway also understands tokens, prompts, streaming, and cost. It is the single point where every LLM call in our company flows through.

A typical AI Gateway sits like this:

```
+--------+         +-------------+         +-------------------+
|  App   | ------> | AI Gateway  | ------> | OpenAI / Claude   |
+--------+         |             | ------> | Gemini / Llama    |
                   |             | ------> | Self-hosted vLLM  |
                   +-------------+         +-------------------+
```

What does the AI Gateway give us?

- **Single endpoint, many models:** Our app calls one URL with a standard schema. The gateway figures out which provider and model to send it to. Switching from GPT-5.5 to Claude Opus 4.8 is a config change, not a code change.
- **Multi-provider failover:** If OpenAI is down, the gateway falls back to Anthropic without our app even knowing.
- **Centralized cost tracking:** Every call is tagged with user, team, feature, and request ID. Cost dashboards become trivial.
- **Centralized rate limiting and quotas:** All the multi-dimensional rate limits (TPM, RPM, concurrent, cost-based) live here, not in every microservice.
- **Centralized caching:** Prompt cache and semantic cache run inside the gateway.
- **Centralized guardrails:** Input and output guardrails run as gateway policies. One place to enforce safety across the whole company.
- **Audit logs:** Every prompt and response is logged for debugging and compliance.
- **Observability:** Latency, token usage, errors, cache hit rates - all in one dashboard.

Tools used: Portkey, LiteLLM, Kong AI Gateway, Envoy AI Gateway, TrueFoundry, AWS Bedrock (acts as a gateway too).

A few things we must get right when designing an AI Gateway:

- **Pass-through streaming:** Streaming has to flow through without buffering. A naive gateway that buffers the full response before sending kills the SSE experience. Token counts are logged from the final SSE event.
- **Low gateway latency:** The gateway adds overhead on every call. We want this overhead under 10 ms.
- **Circuit breakers:** If the gateway itself is unhealthy, the app should fall back to a direct call to the model provider.
- **Multi-region deployment:** For low latency and reliability, we deploy the gateway in multiple regions and route users to the nearest one.

Once we have an AI Gateway, every other concern in this blog (rate limiting, cost, caching, guardrails, observability) gets a single home. This is why an AI Gateway is one of the first pieces of infrastructure any serious AI team builds.

## Embeddings Pipeline

For RAG and semantic search, we need to embed lots of documents.

If we have a million documents and each one has 10 chunks, we have 10 million embeddings to compute. This is a big batch job.

The embedding pipeline looks like below:

```
Source Data (S3, DB, web)
    |
    v
Chunker (split documents into smaller pieces)
    |
    v
Embedding Model (compute embedding for each chunk)
    |
    v
Vector DB (store embeddings with metadata)
```

This pipeline runs as a batch job in the background. We use:

- Apache Spark or Dask (frameworks for processing huge datasets across many machines in parallel) for very large data
- A worker queue like Celery (for Python) or BullMQ (for Node.js) for medium data
- A simple script for small data

We also handle re-embedding:

- When the source document changes, we re-embed the changed chunks.
- When we change the embedding model, we re-embed everything.

A good embedding pipeline is incremental. It only processes what is new or changed, not the whole dataset every time.

### Choosing an Embedding Model

Now, let's pick the right embedding model. The embedding model decides the quality of our retrieval. A bad embedding model means even the best vector DB returns junk. Common production options in 2026:

- **Voyage AI (Voyage 4 Large):** Currently near the top of the leaderboard for English RAG quality. Uses a Mixture-of-Experts (MoE) architecture, which keeps serving cost meaningfully lower than comparable dense models. Most serious RAG teams move to Voyage when retrieval quality matters more than cost.
- **OpenAI (text-embedding-3-small / 3-large):** Cheap, simple, and good enough for most apps. text-embedding-3-small is the cheapest viable option from a major provider at $0.02 per million tokens.
- **Cohere (embed-v4):** Strong multilingual support across 100+ languages. Now multimodal (text + images), so we can embed text and images into the same space. Has task-typed embeddings (search query, search document, classification, clustering) that let us optimize for our specific task. Also supports Matryoshka dimensions out of the box.
- **Gemini Embedding 2:** Natively multimodal (text, images, video, audio, and PDFs all map into one shared embedding space). Strong quality, well-priced, default 3072-dim with truncation support down to 768 / 1536.
- **BGE / Jina (open-source):** When we want to self-host or care about data privacy. BGE-M3 and Jina v5 are the popular picks.

### Matryoshka Embeddings

A useful trick worth knowing. **Matryoshka embeddings** are trained so that we can truncate them to a smaller dimension without retraining. So we can store the full 3072-dimensional embedding once, but at query time use only the first 256 or 512 dimensions for a fast first-pass search, and then re-rank with the full vector.

This gives us a memory-vs-quality knob without having to maintain two embedding models. OpenAI text-embedding-3 and Cohere both support this.

A good rule: pick the embedding model based on the task type, the language, the budget, and the privacy needs. Switching the embedding model means re-embedding everything, so this decision has gravity.
