import { useEffect, useState } from "react";
import { api, ApiError, safeSourceUrl } from "./api";
import type { Source } from "./api";
import { asError, ErrorNotice } from "./shared";

function SourceArticle({ source }: { source: Source }) {
  const originalUrl = safeSourceUrl(source.source_url);
  return (
    <article>
      <h1>{source.title}</h1>
      <dl className="source-meta">
        <div>
          <dt>Version</dt>
          <dd>{source.corpus_metadata?.version || source.version_id}</dd>
        </div>
        {source.page != null && (
          <div>
            <dt>Page</dt>
            <dd>{source.page}</dd>
          </div>
        )}
      </dl>
      <div className="panel excerpt" lang="en">
        {source.content}
      </div>
      {originalUrl && (
        <a
          className="back-link"
          href={originalUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open original source ↗
        </a>
      )}
    </article>
  );
}

function SourceError({ error, retry }: { error: Error; retry: () => void }) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <>
        <h1>Source unavailable</h1>
        <p>
          This excerpt may have been replaced or removed. Ask the question again
          to get current sources.
        </p>
      </>
    );
  }
  return <ErrorNotice error={error} retry={retry} />;
}

export function SourcePage({ id }: { id: string }) {
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [retryFlag, setRetryFlag] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setSource(null);
    setError(null);
    api
      .source(id, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setSource(value);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(asError(cause));
      });
    return () => controller.abort();
  }, [id, retryFlag]);
  return (
    <main className="source-page">
      <a className="back-link" href="/chat">
        ← Back to chat
      </a>
      <p className="eyebrow">Source excerpt</p>
      {error && (
        <SourceError
          error={error}
          retry={() => setRetryFlag((value) => !value)}
        />
      )}
      {!source && !error && <p role="status">Loading source…</p>}
      {source && <SourceArticle source={source} />}
    </main>
  );
}
