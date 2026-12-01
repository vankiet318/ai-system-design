## Observability in AI Systems

In regular systems, we monitor CPU, RAM, and request latency.

In AI systems, we monitor a lot more:

- **Latency** (TTFT, total time, tokens per second)
- **Token usage** (input tokens, output tokens, per user, per endpoint)
- **Cost** (dollars per user, per feature, per day)
- **Quality metrics** (how often does the model produce wrong answers, refused answers, hallucinations)
- **Tool call success rate** (in agentic systems, how often does each tool succeed)
- **Cache hit rate** (KV cache, prompt cache, semantic cache)
- **GPU utilization** (are our expensive GPUs idle or fully used)

Observability tools for AI: Langfuse, Helicone, Arize Phoenix, LangSmith, Weights & Biases.

These tools log every LLM call along with the prompt, response, latency, cost, and any tool calls. We can then drill down into a single user session and see exactly what happened.

This is much more detailed than regular **APM (Application Performance Monitoring)** tools. In AI, we have to log the actual prompts and responses (with proper privacy) because that is the only way to debug a hallucination.

For AI Agents, this becomes even more important, because one user request can turn into dozens of LLM calls and tool calls. **AI Agent Observability** **is the practice of recording and understanding everything an AI Agent does internally, step by step, so that we can see why it behaved the way it did.** It is built on two words:

- **A span is a record of one single step or operation inside the agent.**
- **A trace is the complete record of one full run of the agent, made up of many spans.**

Let's say a user asks a flight booking agent to book a flight. That full run is one **trace**. Inside it, each step is a **span**: receive the request, the LLM decides to search, call the flight search tool, read the results, the LLM picks the cheapest flight, call the booking tool, return the confirmation. Each span records the input, the output, the time taken, the tokens, and any error. Spans can be nested, so the trace becomes a tree that shows the full structure of the agent's work.

When something goes wrong, we open the trace and see exactly which step failed and why. The industry standard for this is **OpenTelemetry**, and most AI observability tools support it.

**Note:** Observability tells us what the agent did. Evaluation tells us how good it was. Observability comes first and gives us the raw data. Evaluation then uses that data to score the system.

## Evaluation Pipeline

In regular software, we run unit tests. They are deterministic. Same input, same output.

In AI, we cannot do that. The same prompt can give different outputs. So we run **evals** (evaluations).

**LLM Evaluation** **is the process of measuring how well a Large Language Model performs on the tasks we expect it to do.**

An eval is a test that:

- Runs a prompt against the model
- Scores the output against an expected answer or some quality metric

Types of evals:

- **Exact match:** For fact-based questions where the answer is known.
- **LLM-as-a-judge:** We use a stronger LLM to grade the output of our LLM.
- **Human eval:** A human reads the output and rates it. Slow but most reliable.
- **Code-based eval:** For code generation, run the generated code and check if tests pass.

We run evals:

- Every time we change the prompt
- Every time we change the model
- Every time we change the system architecture

Without evals, we are flying blind. A change that "feels" better can actually make things worse for some user segment.

Tools: OpenAI Evals, Promptfoo, Braintrust, Ragas (specifically for RAG).

### LLM as a Judge

Human eval is the most reliable, but it is slow and expensive. Exact match does not work for open-ended answers like a summary or a support reply. So, here comes **LLM as a Judge** to the rescue. **LLM as a Judge is a technique where we use a large language model to evaluate the output of another large language model.**

There are four common types:

- **Single answer scoring:** The judge rates one answer on a scale, like 1 to 5. Useful to track quality over time.
- **Pairwise comparison:** The judge picks the better of two answers. Useful to compare two models or two prompts.
- **Reference-based evaluation:** The judge compares the answer with a known correct answer.
- **Rubric-based evaluation:** The judge gives a separate score for each criterion, like accuracy, helpfulness, clarity, and tone. This is the most common type in production today.

But, here is the catch. The judge has biases, and we must handle them:

- **Position bias:** In pairwise comparison, the judge often prefers the answer that comes first. We swap the order, run twice, and average.
- **Verbosity bias:** The judge often prefers longer answers. We tell it not to.
- **Style bias:** The judge rewards a writing style (like bullet points) over actual content. We tell it exactly what style is expected.
- **Self-preference bias:** The judge prefers answers from its own model family. We use a judge from a different family, or a panel of judges.

Before trusting a judge in production, we check its scores against a small set of human-labeled examples. If the judge and the humans agree most of the time, we can trust it at scale.

### Evaluating AI Agents

Evaluating an agent is harder than evaluating an LLM. In AI Agent Evaluation, we must check not just the final answer, but also everything that happened in between - the plan, the tools picked, the order of calls, and the retries.

Let me tabulate the differences between LLM Evaluation and AI Agent Evaluation for your better understanding.

| Aspect          | LLM Evaluation    | AI Agent Evaluation                              |
| --------------- | ----------------- | ------------------------------------------------ |
| What we check   | Final text output | Final output + all steps in between              |
| Number of steps | One step          | Many steps                                       |
| Tool use        | No tools          | Many tool calls                                  |
| Cost tracking   | One LLM call      | Many LLM calls + tool calls                      |
| Failure modes   | Wrong text        | Wrong tool, wrong order, infinite loop, and etc. |

There are four main types of AI Agent Evaluation:

- **Outcome Evaluation:** We check only the final result of the task.
- **Trajectory Evaluation:** We check every step the agent took to reach the result.
- **Tool Use Evaluation:** We check whether the agent picked the right tools with the right arguments.
- **Planning Evaluation:** We check the quality of the agent's plan.

The key metrics we track are **Task Success Rate** (the most important one), **Tool Call Accuracy**, **Number of Steps per Task**, **Cost per Task**, **Latency per Task**, **Recovery Rate** (can the agent recover when a tool fails), **Safety Score**, and **Loop Detection**. A high success rate is useless if every task costs a lot of money or takes a very long time, so we must track all of these together.

## Prompt Management

In AI, the prompt decides the behavior. A single word change in the prompt can shift the answer the model produces. So we must treat prompts the same way we treat code:

- Version them in git
- Test them with evals
- Roll out new prompts gradually
- Roll back if quality drops

A prompt management system stores:

- The prompt template
- The version
- The evals that pass on this version
- Which models work with this version

Tools: PromptLayer, Humanloop, LangSmith Prompts, Latitude.

We never hardcode prompts in our application code in production. We pull them from the prompt management system, just like we pull config from a config service.

A few prompt techniques come up again and again in production. **Chain-of-Thought (CoT) Prompting** asks the model to write out its reasoning steps before giving the final answer, which improves accuracy on multi-step problems but costs more output tokens. **Self-Consistency Prompting** asks the same question many times with sampling and picks the final answer that comes up the most, which makes the answer more reliable but costs one full LLM call per reasoning path. **Tree of Thoughts** goes one step further: the model explores many reasoning paths, judges each step, and backtracks from the bad ones, which helps on search-like problems but costs many more LLM calls. **Prompt Chaining** breaks one big task into smaller prompts, where the output of one prompt becomes the input of the next, so each step is small, testable, and reliable.

### Programmatic Prompting with DSPy

Now, let's see a different way to write prompts. A new approach is starting to replace hand-written prompts: **DSPy**, a framework from Stanford for programming language models instead of prompting them.

The idea behind DSPy is simple: instead of writing prompts as strings, we describe what we want using a typed **signature** (input fields and output fields), and DSPy compiles that into an actual prompt automatically. We can also let DSPy run an optimizer that tries many prompt variants on our eval set and picks the one with the highest score.

**DSPy lets us compile prompts the way we compile code.**

A small DSPy example, just to get the idea:

```python
import dspy

class AnswerQuestion(dspy.Signature):
    """Answer the user's question based on the context."""
    context: str = dspy.InputField()
    question: str = dspy.InputField()
    answer: str = dspy.OutputField()

qa = dspy.ChainOfThought(AnswerQuestion)
result = qa(context="...", question="What is the refund policy?")
print(result.answer)
```

There is no manually written prompt anywhere. DSPy generates one from the signature, and we can swap the underlying model or run a compiler to improve quality without changing the code.

DSPy is not a replacement for prompt management - it is an alternative way to write the prompt itself. It is especially useful for complex pipelines (multi-step RAG, agents) where hand-tuning every prompt becomes painful.
