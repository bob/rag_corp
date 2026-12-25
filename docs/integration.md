# Connecting AetherCore to n8n

The browser calls same-origin `/api/*` routes. During development, the [Vite proxy](../dev-proxy.ts) forwards these requests to n8n. The frontend repository includes no server-side workflows, database or preloaded documents.

## Local setup

1. Install Node.js 22.12 or later and run `npm ci` in the repository root.
2. Copy [`.env.example`](../.env.example) to `.env` if you do not already have one. Fill in the values below using your n8n instance.
3. Start the frontend with `npm run dev`. Open [Chat](http://localhost:5173/chat) or [Documents](http://localhost:5173/admin/documents). Restart Vite after editing `.env`.

| Variable | Value |
| --- | --- |
| `N8N_ORIGIN` | n8n origin. Defaults to `http://localhost:5680`. |
| `RAG_WEBHOOK_KEY` | Local header credential for the document administration webhooks. |
| `N8N_CHAT_PATH` | Path from the Chat Trigger's production URL, such as `/webhook/<id>/chat`. Chat returns HTTP 503 when this variable is empty. |
| `N8N_SOURCE_PATH` | Production Source Webhook path without the trailing `/:chunkId` or slash. Defaults to `/webhook/rag/sources`. Dynamic routes can include a webhook ID, so copy the path from the production URL. |

Keep secrets in the ignored `.env` file and out of `VITE_*` variables. The development server listens on localhost at port 5173. It checks the request host and origin and requires `X-Requested-With: RAG-Frontend` for writes. Only admin requests receive the `X-RAG-Local-Key` header from the proxy.

## Chat and retrieval

Configure an embedded n8n Chat Trigger for the local frontend origin, disable previous-session loading and return the last node's response. Each question is independent. The widget keeps messages on screen while it is open.

The reference demo uses these steps in separate n8n workflows.

1. An indexing worker reads text PDFs, TXT and Markdown, splits text into chunks of up to 1,200 characters with 200 characters of overlap and stores embeddings and document metadata in PostgreSQL. Run the worker to process queued uploads.
2. The chat workflow embeds the question with OpenAI and requests the five nearest vectors by cosine similarity from pgvector. The demo uses 1,536 dimensions.
3. The workflow removes duplicate candidates, checks active document versions and builds up to 8,000 characters of context. It has a separate response for insufficient evidence.
4. An OpenAI model generates an answer with source labels. The workflow checks the labels against the selected passages and rechecks the cited versions before returning Markdown links such as `[1](/sources/<chunkId>)`.

The [source viewer](../src/SourcePage.tsx) loads the excerpt as plain text. A 404 prompts the reader to ask again because the passage may have been replaced or removed.

## API contract

The document and source clients validate JSON with [Zod schemas](../src/api.ts). The chat widget uses its own protocol. Each action needs a matching backend endpoint.

| Browser request | Expected response or behavior |
| --- | --- |
| `POST /api/chat` | Accept `action`, `sessionId` and `chatInput`. Return an object with an `output` string. |
| `GET /api/sources/:chunkId` | Return `chunk_id`, `document_id`, `title`, `content`, `version_id` and optional `page`, `source_url` and `corpus_metadata`. |
| `GET /api/admin/documents` | Return `items`, `total`, `page` and `limit`. Apply filters and sorting before pagination. |
| `POST /api/admin/documents` | Accept multipart `file`, `title` and `source_url`. Return `document_id`, `status` and a `job_id` for new uploads. The UI treats a missing job ID as a duplicate. |
| `GET /api/admin/documents/:id` | Return a `document` object for job tracking, including documents outside the current page or filters. |
| `GET /api/admin/documents/:id/download` | Return the original file as an attachment. |
| `POST /api/admin/documents/:id/reindex` | Return `document_id`, `status` and optionally `job_id`. |
| `DELETE /api/admin/documents/:id` | Return the same operation fields after the user confirms deletion. |

The proxy maps `/api/admin/*` to `/webhook/rag/admin/*`, `/api/chat` to `N8N_CHAT_PATH` and `/api/sources/:chunkId` to `N8N_SOURCE_PATH/:chunkId`.

The list sends `page`, `limit=20` and optional `q`, `status`, `sort` and `order`. The client requests sorting by `uploaded_at` or `title` in ascending or descending order. The reference list workflow uses a fixed upload order. Support the requested sort options on the server for global ordering.

[Job polling](../src/useDocuments.ts) runs every 2.5 seconds while tracked documents are queued, processing or being deleted. It stops on completion, error or navigation away. Dates use the browser's time zone.

Return HTTP 4xx or 5xx with `error.message` and optional `request_id`. The client offers a sign-in link on 401 or 403 and a retry for other recoverable errors.

## Verification and deployment

Run `npm test`, `npm run test:coverage` and `npm run build` for local checks. The [widget test](../tests/chat.test.tsx) uses the real widget with a mocked HTTP response. Testing retrieval quality requires a configured backend and indexed documents. The [implementation log](../WORK_LOG.md) records earlier checks.

The production build writes to `dist/`. Serve browser routes with an `index.html` fallback and route `/api/*` to the backend separately. `npm run preview` serves the static build. Supply authentication and authorization for admin routes and private sources at the server. The sign-in link expects `/oauth2/start`.

Before deploying, review `npm audit --omit=dev`. The current lockfile includes dependency advisories in the chat widget's dependency tree. Vite also reports a large, separately loaded chat bundle.
