# AetherCore RAG

AetherCore is a fictional company with a searchable policy library. Ask *“What is the home office allowance?”* and open a numbered citation to read the relevant policy, check its version and see the page number when available.

This repository contains the **React and TypeScript frontend**, a Vite development proxy and tests. The demo uses a separate n8n backend, OpenAI models and PostgreSQL with pgvector for retrieval-augmented generation (RAG).

## Explore the interface

| View | What you can do |
| --- | --- |
| [Chat](src/ChatPage.tsx) | Ask a standalone question in the embedded `@n8n/chat` widget and follow citations. |
| [Sources](src/SourcePage.tsx) | Read the cited excerpt, check its version and open the original document when a link is available. |
| [Documents](src/DocumentsPage.tsx) | Upload PDF, TXT or Markdown files up to 10 MiB, search and filter the library, track indexing jobs and request downloads, reindexing or deletion. |

## How answers get their citations

A separate n8n worker indexes overlapping passages using OpenAI embeddings and pgvector. For each question, the chat workflow retrieves up to five passages by cosine similarity, removes duplicates and keeps only active, searchable document versions.

After the model drafts an answer, n8n checks the citation labels and rechecks the document versions. Readers can open each passage to judge whether it supports the answer.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm test
npm run build
```

The [tests](tests) use mocked HTTP responses. To run the interface against your own backend, follow the [n8n setup and API guide](docs/integration.md), then run `npm run dev` and open [localhost:5173](http://localhost:5173).

The n8n workflows, database migrations and five sample policy documents are maintained separately. Document actions require the corresponding backend endpoints.
