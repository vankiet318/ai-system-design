## Tool Calling

Tool calling is how the LLM tells us "please call this function for me".

The LLM gets a list of available tools as part of its prompt. Each tool has a **name**, a **description**, and an **input schema**.

Here is what a tool definition looks like in practice:

```json
{
  "name": "web_search",
  "description": "Search the web for pages matching the query. Use this tool when the user asks for current information, news, or anything not available in the model's training data.",
  "input_schema": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "The search query to run."
      },
      "max_results": {
        "type": "integer",
        "description": "Maximum number of results to return. Default is 5."
      }
    },
    "required": ["query"]
  }
}
```

Here, the LLM reads the `name` to identify the tool, the `description` to decide **when** to recommend it, and the `input_schema` to know **what arguments** to pass and in what format. The `description` is the most important field - every word matters, because this is what the LLM uses to pick between tools. A vague description leads to the wrong tool being picked. A precise description leads to the right one.

When the LLM decides to recommend a tool, it returns a structured output that names the tool and gives the arguments. Our code parses this, runs the actual search, and feeds the result back as the next message. It works perfectly.

This is called **function calling** or **tool calling**. Both names mean the same thing. It is the foundation of all agentic AI.

**Note:** The LLM never runs the tool itself. It only returns the name of the tool and the arguments. Our code runs the tool. This is an important security boundary, because it means our code can validate every argument and refuse any action before it happens.

In an agentic system, designing good tools is more important than the model choice. Bad tools (vague names, unclear parameters, noisy outputs) make even the smartest model behave badly.

## Model Context Protocol (MCP)

<!-- anim:mcp -->

In the section above, we wrote our own JSON tool definitions and our own loop to call them. That works for a small project. But what if we want our agent to talk to GitHub, Slack, Google Drive, our own database, and 20 other systems? We do not want to write 20 different tool integrations in 20 different ways.

So, here comes **MCP (Model Context Protocol)** to the rescue.

In plain words, **MCP** **is a universal standard for connecting AI applications to tools and data sources.**

The popular analogy is: MCP is the **USB-C port for AI**. Just as USB-C is one standard plug that any device can use, MCP is one standard interface that any AI application can use to plug into any tool or data source.

MCP was introduced by Anthropic in late 2024 and has since been adopted by OpenAI, Microsoft, and parts of the Google and AWS stacks. As of 2026, the ecosystem has thousands of MCP servers covering developer tools, business apps, databases, and search.

### How MCP works

MCP has two sides:

- **MCP Server:** A small program that exposes a tool or a data source (a database, a file system, a Slack workspace, a GitHub repo) over the MCP protocol. Anyone can write one.
- **MCP Client:** Inside our AI application (or AI Gateway). It connects to one or more MCP servers and exposes their tools to the LLM in a uniform way.

```
+----------------+        +-------------+        +----------------+
|   AI Agent     |        |             |        | GitHub Server  |
| (MCP Client)   | <----> | MCP         | <----> | (MCP Server)   |
+----------------+        | Standard    |        +----------------+
                          |             |        +----------------+
                          |             | <----> | Slack Server   |
                          |             |        | (MCP Server)   |
                          |             |        +----------------+
                          |             |        +----------------+
                          |             | <----> | Database       |
                          +-------------+        | (MCP Server)   |
                                                 +----------------+
```

When our agent wants to use a tool, it does not care whether the tool talks to GitHub, Slack, or a database. It just speaks MCP. The MCP server on the other side takes care of the actual integration. The problem is solved.

### Why MCP matters for AI System Design

Without MCP, every team writes its own tool layer. With MCP:

- **Reuse:** We can plug into any of the thousands of existing MCP servers without writing integration code.
- **Standard schema:** The tool descriptions, input schemas, and result formats are uniform.
- **Multi-application support:** The same MCP server can be used by Claude, ChatGPT, Cursor, our own agent, and any other MCP client.
- **Security boundary:** MCP servers run as separate processes, often with their own permissions, so we have a clear security boundary between the agent and the actual integration.

### When to use MCP

- We are building an AI agent that needs to talk to many external systems.
- We want our agent to be portable across different LLM providers.
- We want to expose our internal systems to AI agents in a clean way.

### When MCP is overkill

- We are building a small, single-purpose agent with one or two custom tools.
- Our tools are tightly coupled to our business logic and not reusable.

MCP is now the default way to do tool calling in production AI systems. If we are designing a serious AI System Design problem in 2026, mentioning MCP is expected.

**Note:** An MCP server is code that runs with real permissions. We must only connect to MCP servers we trust, give each server the smallest set of permissions it needs, and treat every tool result as untrusted text (we will see why in Prompt Injection).

## Agent Skills

MCP gives the agent reach. But reach is not enough. The agent also needs to know **our way** of doing things - our steps, our format, our checklists. Stuffing all of these into the system prompt fills the context window fast.

So, here comes **Agent Skills** to the rescue.

**An Agent Skill is a folder of instructions, and optionally scripts and reference files, that an AI agent loads by itself only when the task actually needs it.**

Agent Skills were introduced by Anthropic in October 2025, and the format is open. Consider a new employee joining our team. We do not retrain them from zero. We hand them our team handbook with separate chapters - one for filing an expense, one for releasing software, one for writing a report. They open one chapter only when they face that job. A Skill is exactly one such chapter.

Inside the folder, there is one required file called `SKILL.md` with a `name`, a `description`, and the instructions. The magic is **progressive disclosure**, which means revealing information in stages, only as much as is needed right now:

```
   Level 1  ->  name + description only          (always loaded, tiny)
   Level 2  ->  the full SKILL.md instructions   (loaded when it matches)
   Level 3  ->  extra files in the folder        (loaded only if needed)
```

Level 1 costs only about a hundred tokens for each Skill. Level 2 is normally kept under five thousand tokens, and we pay that only for the one Skill we are actually using. So, fifty Skills at Level 1 cost about the same as the body of one single Skill. The agent behaves as if it knows fifty procedures in depth, while its context stays almost empty.

Let me tabulate the differences between Agent Skills and MCP for your better understanding.

| Point                  | Agent Skills                                    | MCP                                          |
| ---------------------- | ----------------------------------------------- | -------------------------------------------- |
| What it gives          | Know-how, our steps and our format              | Reach, a connection to outside systems       |
| What it is made of     | A folder of instructions, and sometimes scripts | A running program that offers tools and data |
| Question it answers    | How should this be done?                        | What can the agent reach?                    |
| Needs a server running | No                                              | Yes                                          |
| Best for               | Procedures, formats, style, checklists          | Databases, apps, live data, actions          |

In real work, we use both together. MCP connects the agent to our issue tracker, and a Skill tells it how our team writes an issue. There is also a third piece built almost exactly like a Skill: OKF (Open Knowledge Format), which writes down the knowledge about our data as a folder of plain markdown files, so any agent knows what our tables actually mean.

## Structured Output

Many times, we do not want free-form text from the LLM. We want a clean JSON object that we can use directly in our code.

Example: We are building a resume parser. We want the LLM to read a resume and return:

```json
{
  "name": "Amit Shekhar",
  "email": "amit@example.com",
  "skills": ["Python", "Go", "Kotlin"],
  "experience_years": 10
}
```

If we just ask the LLM "give me JSON", sometimes it returns proper JSON, sometimes it adds extra text like "Sure, here is the JSON:", and sometimes it returns broken JSON.

To fix this, modern APIs support **structured output** (also called JSON mode or constrained decoding):

- We send the schema we want.
- The inference server forces the model to output only valid JSON that matches the schema.
- We get back a guaranteed-parseable response.

Examples: OpenAI's `response_format` with JSON Schema, Anthropic's tool-use mode, vLLM's guided decoding, Outlines library.

The problem is solved. Now, the next step in our pipeline can trust the JSON without writing fragile parsers.

Structured output is critical when the LLM output goes into the next step of a pipeline. Without it, we have to handle a lot of edge cases.
