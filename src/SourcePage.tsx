import { useEffect, useState } from 'react';
import { api, ApiError, safeSourceUrl } from './api';
import type { Source } from './api';
import { asError, ErrorNotice } from './shared';

export function SourcePage({ id }: { id: string }) {
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setSource(null); setError(null);
    api.source(id, controller.signal).then(value => { if (!controller.signal.aborted) setSource(value); }).catch(cause => {
      if (!controller.signal.aborted) setError(asError(cause));
    });
    return () => controller.abort();
  }, [id, attempt]);
  const originalUrl = safeSourceUrl(source?.source_url);
  return <main className="source-page">
    <a className="back-link" href="/chat">← Back to chat</a>
    <p className="eyebrow">Source excerpt</p>
    {error instanceof ApiError && error.status === 404 ? <><h1>Source unavailable</h1><p>This excerpt may have been replaced or removed. Ask the question again to get current sources.</p></> : error && <ErrorNotice error={error} retry={() => setAttempt(value => value + 1)} />}
    {!source && !error && <p role="status">Loading source…</p>}
    {source && <article>
      <h1>{source.title}</h1>
      <dl className="source-meta"><div><dt>Version</dt><dd>{source.corpus_metadata?.version || source.version_id}</dd></div>{source.page != null && <div><dt>Page</dt><dd>{source.page}</dd></div>}</dl>
      <div className="panel excerpt" lang="en">{source.content}</div>
      {originalUrl && <a className="back-link" href={originalUrl} target="_blank" rel="noreferrer">Open original source ↗</a>}
    </article>}
  </main>;
}
