## Vector Database

Regular databases store rows and columns. They are good for exact-match queries.

But in AI, we deal with embeddings. An **embedding** is a long list of numbers (typically 768, 1024, 1536, or 3072 numbers depending on the model) that represents a piece of text in a way that captures its meaning. Two pieces of text that mean similar things get numbers that sit close together. This is what lets us do **Semantic Search**, which means searching by meaning instead of by exact words.

When we want to find similar pieces of text, we cannot use SQL `WHERE`. We have to compute the similarity between two embeddings using a math formula like **cosine similarity** (which measures how close the two vectors point in the same direction) or **dot product** (which multiplies and sums the numbers in the two vectors). Both give a single similarity score we can sort by.

A normal database is too slow for this. So we use a **Vector Database**.

A Vector DB is specially built to:

- Store embeddings
- Search for the most similar embeddings to a given query, very fast

Examples of Vector DBs: Pinecone, Weaviate, Qdrant, Chroma. Some regular databases also have vector support: PostgreSQL with pgvector, MongoDB, and Redis.

Internally, Vector DBs use special algorithms called **vector indexes** to make similarity search fast even with millions or billions of vectors.

Comparing the query with every single stored vector one by one is exact, but far too slow at scale. So, vector indexes use **Approximate Nearest Neighbor (ANN) search**. ANN gives up a tiny bit of accuracy to become thousands of times faster. It finds vectors that are almost certainly the closest, without checking all of them.

### Vector Index Types

Now, let's understand the different types of vector indexes. There are four indexes that come up again and again. Each one has a sweet spot based on dataset size and memory budget.

- **HNSW (Hierarchical Navigable Small World):** Builds a graph and walks it greedily to find nearest neighbors. Fast, accurate, easy to use. Default choice for most teams. Works great when the index fits in RAM (typically up to ~100 million vectors).
- **IVF (Inverted File Index):** Clusters vectors and only searches the most relevant clusters. Good when memory is tight. Often combined with **PQ (Product Quantization)** to compress vectors. We trade a small recall hit for big memory savings.
- **DiskANN:** Designed for the case where the index does not fit in RAM. Stores the graph on disk in a way that minimizes random reads. Good for large datasets on a single machine with SSDs.
- **ScaNN (from Google):** Used at billion-vector scale. Combines quantization (compressing vectors to use less memory) with a smart clustering trick that focuses on the directions that matter most for similarity, giving high recall at huge scale.

Rule of thumb:

- Up to ~100 million vectors and the index fits in RAM: use **HNSW**.
- Memory cost dominates and we can absorb a small recall drop: use **IVF + PQ**.
- Index does not fit in RAM but we have SSDs: use **DiskANN**.
- Billion-scale vectors: use **ScaNN**.

For most apps, pgvector inside PostgreSQL with HNSW is enough. We do not always need a dedicated vector database.

## RAG (Retrieval Augmented Generation)

<!-- anim:rag -->

LLMs do not know our company data. They were trained on public data with a cutoff date.

If a user asks our chatbot "What is the refund policy of our store?", the LLM does not know.

To solve this, we use **RAG (Retrieval Augmented Generation)**.

**RAG = Retrieval + Augmented + Generation.** The idea is simple:

1. **Retrieval:** Find the relevant pieces of our private data using a vector search.
2. **Augmented:** Add those pieces into the prompt as context.
3. **Generation:** Let the LLM generate the answer using that context.


Let's see the flow.

**Step 1: Indexing (offline, done once)**

- We take all our documents (PDFs, web pages, knowledge base).
- We chunk them into smaller pieces (say 500 tokens each).
- We compute the embedding of each chunk using an embedding model.
- We store all these embeddings in a Vector DB along with the original text.

**Step 2: Query time (online, done for every user query)**

- User asks "What is the refund policy?"
- We compute the embedding of the question.
- We search the Vector DB for the top 5 most similar chunks.
- We put those chunks into the prompt: "Here is some context. Answer based on this. Context: [chunks]. Question: What is the refund policy?"
- We send this to the LLM.
- The LLM gives the answer based on our private context.

The architecture looks like below:

```
Indexing (offline)
Documents -> Chunker -> Embedding Model -> Vector DB

Query (online)
User -> Backend -> Embedding Model -> Vector DB (top-k chunks)
                                              |
                                              v
                       LLM <- (Prompt + chunks)
                        |
                        v
                     Response
```

The best way to think about RAG is with a real-world analogy. Suppose we want to find an answer in a big library. **Standard RAG is like a librarian who fetches one book.** We hand over the question. The librarian picks the book that matches the words best, gives it to us, and the LLM reads it to write the answer. One shot. Done.

The librarian flow is fast but cannot adapt to the question. For more complex questions that need many steps, we need a researcher instead of a librarian. That is **Agentic RAG**, where an AI Agent drives the retrieval process and decides every step. We will see Agentic RAG in detail below.

RAG is the most popular architecture for AI products today. ChatGPT search, Perplexity, customer support bots, code assistants - all of them use RAG in some form.

### Document Parsing and Ingestion

Now, let's discuss the part that most RAG tutorials skip: getting clean text out of real-world documents. In production, our source data is rarely clean Markdown. It is PDFs, scanned images, slides, web pages, spreadsheets, Word documents, and emails.

If we feed messy text into the pipeline, no amount of clever retrieval can save us. The model can only answer from what it was given.

A real document parsing pipeline does the following:

- **Format detection:** Figure out what kind of file this is (PDF, image, HTML, DOCX, audio, etc.).
- **Layout-aware parsing:** Preserve headings, lists, columns, and reading order. A two-column PDF naively flattened becomes nonsense.
- **OCR (Optical Character Recognition):** For scanned PDFs and images, convert pixels to text. Quality depends on image clarity, font, language, and skew, so preprocessing (deskewing, denoising) matters as much as the OCR engine.
- **Table extraction:** Tables are the single hardest part. We want to keep cell boundaries and headers, often emitting HTML or a row/column model instead of flattening the table into prose. Tables usually carry the most valuable data, so this step is critical.
- **Image and figure handling:** Caption images, run a vision model to describe charts, store the image in blob storage, and link it from the chunk.
- **Metadata enrichment:** Add document title, author, date, source URL, page number, section heading. This metadata becomes filters for retrieval later.

A common pattern is **confidence-based routing**: high-confidence parses flow straight through, medium-confidence get flagged for spot-check, low-confidence go to manual review.

Tools used: Unstructured, LlamaParse, Mistral OCR, Nemotron Doc Pipeline, AWS Textract, Azure Document Intelligence.

In real RAG projects, 60% to 80% of the engineering effort goes into this step. We must build the document pipeline with the same care we give to the LLM call itself.

### Chunking Strategies

The way we cut documents into chunks decides the quality of RAG. A **chunk** is a small piece of text that we cut out from a bigger document.

If chunks are too big, the LLM gets too much noise. If chunks are too small, we lose context and the chunks do not make sense on their own.

Common chunking strategies:

- **Fixed-size chunking:** Cut every 500 tokens. Simple but breaks sentences in the middle.
- **Sentence-based chunking:** Cut at sentence boundaries. Better for natural reading.
- **Recursive chunking:** Try to cut on big breaks first (paragraph), then medium (sentence), then small (word).
- **Semantic chunking:** Use embeddings to detect topic shifts and cut there. Best quality but slowest.
- **Document-structure chunking:** For code, cut at function boundaries. For markdown, cut at headings.

**Chunk overlap** means we repeat the last few lines of one chunk at the start of the next chunk, so that an idea cut at the boundary still appears whole in at least one chunk. A common setting is an overlap of about 10 to 20 percent of the chunk size. So, for a chunk of 500 tokens, an overlap of 50 to 100 tokens works well.

The right chunk size depends on the kind of answer:

- **Short and factual answers** (FAQ pages, product catalogues): small chunks of about 200 to 300 tokens.
- **Explanations and procedures** (policy handbooks, technical docs): medium chunks of about 500 to 800 tokens. This is the safe default for most projects.
- **Long reasoning and narratives** (research papers, legal contracts, meeting transcripts): larger chunks of about 1000 to 1500 tokens.

We start with the default and then tune it with evals on our own data.

Even with good chunking, a chunk can lose its context. A chunk that says "Revenue grew by 3% over the previous quarter" does not tell us which company or which quarter it is about. To fix this, we use **Contextual Retrieval**: before storing each chunk, an LLM writes a short note that explains where the chunk comes from, and we add that note to the chunk before computing its embedding and its BM25 index.

### Hybrid Search

Vector search is great at finding meaning. But it is bad at exact-match queries like "Order ID 12345" or "Section 4.2.1".

For exact-match, the old keyword search (**BM25** - Best Matching 25) is much better. Keyword search finds documents fast using an inverted index, which maps each word to the list of documents that contain it.

BM25 is a sparse method: one position per word, almost all zeros. Vector search uses dense embeddings: a fixed number of positions, all non-zero.

So in production RAG, we use **Hybrid Search**: run both vector search and BM25, combine the scores, and return the best results from both.

The two lists have scores on different scales, so we cannot just add them. A popular way to merge them is **Reciprocal Rank Fusion (RRF)**, which ignores the raw scores and only uses the position of each chunk in each list. A chunk that ranks high in both lists ends up at the top.

Tools like Elasticsearch, OpenSearch, Weaviate, and Qdrant support hybrid search natively.

### Query Transformation with HyDE

There is one more problem in retrieval. The user's question and the real answer often look very different. A question is short and question-like. The answer in our documents is long and answer-like. So, their embeddings do not always sit close together.

So, here comes **HyDE** into the picture.

**HyDE stands for Hypothetical Document Embeddings. It is a technique where we first ask the AI model to write a fake answer to the question, and then we search using that fake answer instead of the question.**

HyDE = Hypothetical + Document + Embeddings. The core idea is simple: an answer looks like an answer. So, if we want to find a real answer, we must search using something that looks like an answer.

We do not show this fake answer to the user. We do not even trust that it is correct. We only use it as a better search key. The final answer is still written from the real documents.

Just for the sake of understanding, let's say closeness is measured from 0 to 1:

- Question embedding compared to the real answer chunk: closeness is 0.55.
- Fake answer embedding compared to the real answer chunk: closeness is 0.88.

Here, we can notice that the fake answer is much closer to the real answer, so the search picks the correct chunk more easily.

**Advantage:** Better chunks for short, vague, or technical questions, with no extra training.

**Disadvantage:** One extra LLM call, which means more latency and more cost. The fake answer can also drift off topic.

A good practice is to test both plain search and HyDE on the same set of questions, and keep the one that finds better chunks for our data.

HyDE is not the only way to transform the query. With **Query Rewriting**, an LLM rewrites the user's question into a clear, standalone search query before retrieval, which helps a lot with follow-up and vague questions. With **Multi-Query Retrieval**, an LLM generates several versions of the question from different angles, we search with each of them, and we merge the results using Reciprocal Rank Fusion (RRF).

### Reranking

The first retrieval is fast but not very accurate. We pull, say, the top 50 chunks. Then we use a smaller, slower, but very accurate model called a **reranker** to score these 50 chunks again. We keep only the top 5.

A reranker is usually a **cross-encoder** model. The difference from regular vector search is simple. Vector search encodes the question and the chunk separately and then compares the two vectors - this is fast but a bit shallow. A cross-encoder feeds the question and the chunk together into the model and produces a single relevance score - this is slower but much more accurate because the model can directly compare the words in the question against the words in the chunk.

The two-stage funnel looks like below:

```
              User Question
                   |
                   v
      +---------------------------+
      |  Stage 1: Retrieval       |
      |  (vector + BM25)          |
      |  Fast, cheap, ~ok recall  |
      +-------------+-------------+
                    |
                    | top 50 chunks
                    v
      +---------------------------+
      |  Stage 2: Reranker        |
      |  (cross-encoder model)    |
      |  Slower, very accurate    |
      +-------------+-------------+
                    |
                    | top 5 chunks
                    v
                   LLM
```

This two-stage retrieval (cheap retrieval + accurate reranking) is the standard for high-quality RAG. Stage 1 casts a wide net cheaply. Stage 2 picks the best ones precisely.

Examples of rerankers: Cohere Rerank, BGE Reranker, Jina Reranker.

A reranker is one of the simplest changes that gives a big jump in RAG quality. It also helps with the Lost in the Middle problem (we will see it soon), because sending 5 good chunks is better than sending 50 average ones.

### ColBERT and Late Interaction

Now, the following question arises. The cross-encoder reranker is accurate but slow. Vector search is fast but blunt, because it squeezes a whole passage into one single vector and loses word-level detail. Can we get both?

So, here comes **ColBERT** to the rescue. ColBERT keeps **one vector per token** instead of one vector per passage, and matches them with a cheap step called **late interaction**.

```
  1. Cross-encoder  (accurate, slow)

     query + document together  ->  BERT  ->  score
     BERT runs once per pair, nothing can be stored ahead of time


  2. Single-vector dual encoder  (fast, blunt)

     query     ->  BERT  ->  [ one vector ]
                                          >--  one dot product  ->  score
     document  ->  BERT  ->  [ one vector ]


  3. Late interaction, ColBERT  (accurate and fast)

     query     ->  BERT  ->  [ v1  v2  v3 ]
                                          >--  MaxSim  ->  score
     document  ->  BERT  ->  [ v1  v2  v3  v4  v5 ]
```

Here, we can see the difference clearly. Because the document is encoded without seeing the query, every document's vectors can be computed once, offline. At query time, each query token finds its best matching document token (this is called **MaxSim**), and the scores are added up.

The price is storage. A 100-token passage needs 100 vectors instead of 1, which is 100 times more storage. So, ColBERT buys its accuracy with disk space. We use it as a strong reranker, or for end-to-end retrieval when quality matters more than storage cost.
