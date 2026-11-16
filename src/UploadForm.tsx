import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, safeSourceUrl, validateFile } from './api';
import type { Operation } from './api';
import { asError, ErrorNotice } from './shared';

export function UploadForm({ onUploaded, onCancel }: { onUploaded: (operation: Operation) => void; onCancel: () => void }) {
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get('file');
    if (!(file instanceof File)) return;
    const title = String(form.get('title'));
    const sourceUrl = String(form.get('source_url')).trim();
    const validation = validateFile(file) || (sourceUrl && !safeSourceUrl(sourceUrl) ? 'Use an http or https source URL without credentials.' : null);
    if (validation) { setError(new Error(validation)); return; }
    setBusy(true);
    setError(null);
    try { onUploaded(await api.upload(file, title, sourceUrl)); }
    catch (cause) { setError(asError(cause)); }
    finally { setBusy(false); }
  }
  return <section className="panel upload-panel" aria-labelledby="upload-title">
    <h2 id="upload-title">Upload document</h2>
    <p className="muted">PDF with selectable text, TXT or Markdown. Up to 10 MiB.</p>
    {error && <ErrorNotice error={error} />}
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>File<input name="file" type="file" accept=".pdf,.txt,.md" required /></label>
        <div className="form-grid">
          <label>Title <span className="muted">(optional)</span><input name="title" maxLength={300} placeholder="Defaults to the filename" /></label>
          <label>Source URL <span className="muted">(optional)</span><input name="source_url" type="url" maxLength={2048} placeholder="https://…" /></label>
        </div>
        <div className="actions"><button className="primary" type="submit">{busy ? 'Uploading…' : 'Upload'}</button><button type="button" onClick={onCancel}>Cancel</button></div>
      </fieldset>
    </form>
  </section>;
}
