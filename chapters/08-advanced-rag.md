### Agentic RAG

Standard RAG works for simple questions. But the moment the question gets harder, it breaks down. The librarian only knows how to match words. The librarian cannot think, cannot ask follow-up questions, and cannot decide where to look.

Standard RAG fails when:

- **Multi-hop questions:** "What was the Q4 revenue of the company that acquired Acme in 2023?" - one retrieval cannot answer this.
- **Ambiguous queries:** "What about the new policy?" - the system has no idea which policy.
- **Multiple data sources:** Some questions need a SQL database, some need a vector store, some need a live web search.
- **Bad retrieval quality:** The top retrieved chunks are not relevant. Standard RAG does not know this and just passes them to the LLM.

So, here comes **Agentic RAG** to the rescue. We replace the librarian with a researcher.

In simple words:

**Agentic RAG = RAG + an AI Agent that controls the retrieval steps.**

In Agentic RAG, the agent decides every step:

- Does this question even need retrieval?
- Which tool or data source should we use?
- What should the search query look like?
- Are the retrieved chunks good enough to answer?
- Should we retrieve again with a better query?
- Should we combine results from multiple sources?
- When can we stop and write the final answer?

The Agentic RAG loop:

```
User Question
     |
     v
+------------------+
|    AI Agent      |
|   (the LLM)      |
+------------------+
     |
     | thinks: "Do I need to retrieve?
     |          Which tool? What query?"
     v
+------------------+
|  Retrieval Tool  |
|  (vector / SQL / |
|   web / graph)   |
+------------------+
     |
     | returns chunks
     v
+------------------+
|    AI Agent      |
|   evaluates:     |
|  "Good enough?"  |
+------------------+
     |
     +--- No  --> retrieve again with a new query
     |
     +--- Yes --> generate the final answer
```

Common patterns of Agentic RAG: **ReAct-style RAG** (think, act, observe loop), **Self-RAG** (the agent grades its own retrievals), and **Corrective RAG (CRAG)** (the agent recommends a fallback source when the main retrieval is bad).

The trade-off is real: Agentic RAG has higher latency, higher cost, and is harder to debug. We use Agentic RAG only when standard RAG cannot do the job.

Let me tabulate the differences between Standard RAG and Agentic RAG for your better understanding so that you can decide which one to use based on your use case.

| Aspect                            | Standard RAG                | Agentic RAG                       |
| --------------------------------- | --------------------------- | --------------------------------- |
| Flow                              | Fixed pipeline              | Dynamic loop                      |
| Number of retrievals              | One                         | Many, as needed                   |
| Tools used                        | One (usually vector search) | Many (vector, SQL, web, and etc.) |
| Query rewriting                   | No                          | Yes                               |
| Quality check on retrieved chunks | No                          | Yes                               |
| Multi-hop questions               | Cannot handle               | Can handle                        |
| Latency                           | Low                         | Higher                            |
| Cost                              | Low                         | Higher                            |
| Complexity to build               | Simple                      | More complex                      |

### GraphRAG

Now, let's move to a more advanced form of RAG. Vector RAG is great when the answer lives in one chunk. It struggles when the answer requires connecting facts across many chunks. For questions like "How are these two people connected?" or "What policies apply to all products in this category?", vector search just pulls a few related chunks and the LLM has to guess the connections.

So, here comes **GraphRAG** to the rescue. It solves this problem by building a **knowledge graph** from the corpus first.

In simple words:

**GraphRAG = Knowledge Graph + RAG. Retrieve relationships, not just chunks.**

The flow has two stages.

**Stage 1: Indexing (offline)**

- Read every document.
- Use an LLM to extract **entities** (people, products, places, concepts) and **relationships** (who works for whom, what is part of what).
- Store these in a graph database (Neo4j, Memgraph) along with the original text chunks.
- Optionally, group entities into **communities** and generate community summaries.

**Stage 2: Query time**

- The user asks a question.
- We extract the entities mentioned in the question.
- We traverse the graph to find related entities, paths, and community summaries.
- We pass those (plus relevant text chunks) to the LLM as context.

A small example of a knowledge graph extracted from a corpus looks like below:

```
                +-----------+
                | Jane Doe  |
                +-----------+
                      |
                      | is_CEO_of
                      v
                +-----------+      acquires       +-----------+
                |  Globex   | -----------------> |   Acme    |
                |           |     (in 2023)      +-----------+
                +-----------+
                      |
                      | has_report
                      v
                +-----------+
                | Q4 2023   |
                | revenue   |
                +-----------+

Question: "Q4 revenue of the company that acquired Acme in 2023?"
Traversal: Acme <- (acquires) <- Globex -> (has_report) -> Q4 2023 revenue
```

The arrows read in active voice: Globex `acquires` Acme, Globex `has_report` Q4 2023 revenue, Jane Doe `is_CEO_of` Globex. To answer the question, we walk **backward** along the `acquires` edge from Acme (which gives us Globex), then **forward** along the `has_report` edge (which gives us Q4 2023 revenue).

Vector RAG would never make this connection in a single retrieval. GraphRAG walks the edges and finds the answer by following the relationships.

GraphRAG is much better at:

- Multi-hop questions ("What was the Q4 revenue of the company that acquired Acme?")
- Holistic summaries ("What are the main themes in this dataset?")
- Entity-centric queries ("Show me everything related to Customer X")

The trade-off: GraphRAG is much more expensive to index (every document goes through LLM extraction) and harder to update incrementally. We use it when relationships matter and the data is fairly stable.

Microsoft Research's GraphRAG project is the most well-known implementation. Other tools: LlamaIndex Knowledge Graph Index, Neo4j LLM Graph Builder.

In short:

- **Vector RAG** is best for "find the chunk that talks about X".
- **GraphRAG** is best for "explain how X, Y, and Z are connected".

In production, the two are often used together.

### Vectorless RAG

Now, let's see the opposite direction. Vector RAG has some real problems:

- **Chunking breaks the meaning.** "Dental treatment is covered" can land in one chunk, and "All treatments in Chapter 3 apply only after a waiting period of one year" in another. The system picks the first one and gives a confidently wrong answer.
- **Similar is not the same as correct.** In "Which policy does **not** cover dental treatment?", the tiny word "not" barely moves the numbers.
- **Special words and numbers suffer.** `Clause 14.2.b` and `Clause 14.3.b` look almost identical to an embedding model.
- **We cannot explain the result.** When a wrong chunk is picked, the vector database cannot tell us why.

So, here comes **Vectorless RAG** to the rescue.

**Vectorless RAG = RAG without the vectors.** Instead of searching by number similarity, we let the LLM itself look at the structure of the document and decide which part to open, exactly the way a human finds an answer in a book.

Suppose we buy a washing machine and want to know about the warranty. We get a 200-page manual. We do not measure the similarity of anything. We open the table of contents, see "Chapter 9: Warranty and Service", jump to page 154, and read it. That is the whole idea.

It works in two phases:

- **Preparing the document:** We build a tree out of the document, which is the same thing as a table of contents. For every node, we store the title, a one or two line summary, and the location of the real text. We do not cut anything.
- **Answering the question:** We show the LLM only the top level of the tree and ask which chapters can hold the answer. We open only those chapters and ask again. We keep going down, level by level (this is called **tree search**), until we reach the right sections. Then we send the full text of those sections to the LLM to write the final answer, along with the section number it used.

Let me tabulate the differences between Vector RAG and Vectorless RAG for your better understanding so that you can decide which one to use based on your use case.

| Vector RAG                                         | Vectorless RAG                                         |
| -------------------------------------------------- | ------------------------------------------------------ |
| Needs an embedding model and a vector database.    | Needs neither.                                         |
| Documents are cut into fixed size chunks.          | Documents are kept whole and read section by section.  |
| Search by measuring distance between numbers.      | Search by the LLM reading titles and summaries.        |
| No reasoning during the search.                    | Reasoning at every step of the search.                 |
| Very fast and very cheap for each question.        | Slower and costlier, because it needs a few LLM calls. |
| Hard to explain why a chunk was picked.            | Easy to explain, because the LLM gives its reason.     |
| Scales very well to millions of documents.         | Works best on long and well structured documents.      |
| Struggles with exact codes, numbers, and negation. | Handles exact codes, numbers, and negation well.       |

We must use **Vector RAG** for a very large number of short documents where speed and low cost matter, like a help center with a million articles. We must use **Vectorless RAG** for long, well structured documents where a wrong answer is expensive, like insurance policies, legal contracts, annual reports, and technical manuals. Many strong systems use both: a cheap vector or keyword search narrows millions of documents down to twenty, and then tree search finds the exact section inside those twenty.
