# AI System Design Reader

A reading site for AI System Design: 23 short chapters, animated diagrams for the hard parts, and it remembers where you stopped.

## Chapters

| # | Chapter | # | Chapter |
|---|---------|---|---------|
| 1 | What is AI System Design? | 13 | Memory for AI Agents |
| 2 | The Big Picture, Inference Server and Hardware | 14 | Multi-Agent Systems and A2A |
| 3 | Tokens, Latency, Prefill and Decode | 15 | Multimodal, Voice and Edge AI |
| 4 | Scaling, Estimation and Load Balancing | 16 | Guardrails, Safety and Privacy |
| 5 | Caching in AI | 17 | Observability, Evaluation and Prompt Management |
| 6 | LLM Routing | 18 | Cost, Multi-Tenancy and Fine-Tuning |
| 7 | Vector Database and RAG | 19 | Inference Optimization |
| 8 | Agentic RAG, GraphRAG and Vectorless RAG | 20 | Fault Tolerance |
| 9 | Context Window Management | 21 | How to Solve Any AI System Design Problem |
| 10 | Streaming, Queues, Rate Limiting and AI Gateway | 22 | Real-World Case Studies |
| 11 | AI Agents and Agentic Systems | 23 | Interview Questions, Summary, Glossary and FAQs |
| 12 | Tool Calling, MCP, Agent Skills and Structured Output | | |

## Run

```bash
npm run dev     # http://localhost:5173, uses the separate files below
npm run build   # writes dist/index.html, one self-contained page
```

No dependencies to install. Deploy: Vercel reads `vercel.json` (build `node build.js`, output `dist`).

## Project layout

```
chapters/        one .md file per chapter + index.json (titles, order)
styles/          base, article, widgets, layout (.css)
js/core.js       helpers, saved reading progress
js/app.js        chapter rendering, sidebar, outline, resume
js/widgets/      animation engine, custom animations, registry
build.js         dev server and single-file build
```

To put an animation in a chapter, add `<!-- anim:id -->` under a heading, where `id` is a key in `js/widgets/registry.js`.

## License

Chapter text is adapted from "AI System Design", © 2026 Outcome School, licensed under the Apache License 2.0 (see `LICENSE`).
