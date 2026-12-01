## Cost Optimization

AI is expensive. Cost optimization is a daily activity.

Common ways to reduce cost:

### 1. Use a cheaper model when possible

Route easy queries to a cheaper model (like Haiku) and only use the expensive model (like Opus) for hard queries.

### 2. Use prompt caching

For long system prompts, prompt caching cuts input cost by up to 90%.

### 3. Use semantic cache

For repeated questions, semantic cache returns the saved answer without calling the LLM at all.

### 4. Shorter outputs

Train users (with prompt instructions like "answer in 2 sentences") or hard limits (`max_tokens`) to keep outputs short. Output tokens are usually 4x to 5x more expensive than input tokens.

### 5. Self-host smaller models

For high-volume low-difficulty tasks (like classification or summarization of short text), self-host a small model on our own GPU. The fixed GPU cost can be cheaper than per-token API cost at scale.

### 6. Batch inference

For non-urgent jobs (like overnight batch processing), use batch APIs (OpenAI batch, Anthropic batch). These are usually 50% cheaper than real-time APIs.

### 7. Better retrieval (for RAG)

A good RAG retrieves only the relevant chunks, so the LLM has less to read. Bad RAG dumps too much context, which is slow and expensive.

I personally believe that cost optimization is a habit, not a one-time task. Watch the cost dashboard the same way we watch latency, and apply these levers based on our use case.

Cost optimization is a never-ending job. Every team has someone who watches the cost dashboard daily.

## Multi-Tenancy

Most AI products serve multiple customers. Each customer has its own data, prompts, and budget. This is **multi-tenancy**.

In a multi-tenant AI system, we need:

- **Per-tenant rate limits:** Customer A cannot eat all the tokens.
- **Per-tenant quotas:** Customer A pays for X tokens per month.
- **Per-tenant cost tracking:** We know how much we are spending serving each customer.
- **Per-tenant data isolation:** Customer A's RAG documents are never returned to Customer B.
- **Per-tenant prompt customization:** Customer A can have custom system prompts that customize the behavior.

Multi-tenancy is hard in AI because everything is shared: the GPU, the inference server, the cache. We have to be careful that one customer's data does not leak into another customer's response, especially through caches.

Here, the AI Gateway makes our life easy. Once every LLM call flows through the gateway, per-tenant limits, quotas, and isolation become a single configuration instead of code scattered across the system.

## Fine-Tuning Infrastructure

Sometimes, prompting and RAG are not enough. We need to teach the model new behavior.

For that, we **fine-tune** the model. We take a base model (like Llama 8B) and train it further on our own data.

A simple way to decide: **RAG gives the model new knowledge. Fine-tuning gives the model new behavior** (a format, a tone, a narrow skill). If the problem is "the model does not know our data", use RAG. If the problem is "the model does not behave the way we want even with good prompts", consider fine-tuning.

Fine-tuning needs a separate infrastructure:

### Training Cluster

A bunch of GPU machines connected over a fast network. Tensor and pipeline parallelism are used to train big models across many GPUs.

### Training Data Pipeline

We collect training data, clean it, deduplicate it, and convert it into the right format. This is itself a big job. Bad data gives a bad fine-tuned model.

### Experiment Tracking

We try many fine-tuning runs with different hyperparameters. We track each run with tools like Weights & Biases or MLflow.

### Model Registry

After training, we save the model with a version. The inference server can pull the right version.

### Evaluation

Before deploying the fine-tuned model, we run it through the eval pipeline to make sure it actually got better.

Tools used: Hugging Face TRL, Axolotl, LLaMA Factory, Unsloth.

For most apps, we do not need to fine-tune. Prompting plus RAG is enough. I personally believe that most teams reach for fine-tuning too early, when better prompting, better retrieval, or a stronger base model would have solved the problem with a fraction of the effort. Fine-tuning is only worth it when we have a very narrow task and lots of high-quality training data.

A popular middle ground is **LoRA (Low-Rank Adaptation)**. Instead of fine-tuning all the weights of the model (which is expensive), LoRA freezes the original weights and trains only a small set of extra "adapter" weights on top. The adapters are tiny - sometimes less than 1% of the total model size. This makes fine-tuning much cheaper and faster, and we can keep multiple LoRA adapters for different tasks and swap them at inference time. Most production fine-tuning today uses LoRA or a variant like QLoRA.
