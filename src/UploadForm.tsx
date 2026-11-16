import { useState } from "react";
import type { FormEvent } from "react";
import { api, safeSourceUrl, validateFile } from "./api";
import type { Operation } from "./api";
import { asError, ErrorNotice } from "./shared";

function readUpload(element: HTMLFormElement) {
  const form = new FormData(element);
  const file = form.get("file");
  if (!(file instanceof File)) throw new Error("Choose a file.");
  const title = String(form.get("title"));
  const sourceUrl = String(form.get("source_url")).trim();
  const validation = validateFile(file);
  if (validation) throw new Error(validation);
  if (sourceUrl && !safeSourceUrl(sourceUrl))
    throw new Error("Use an http or https source URL without credentials.");
  return { file, title, sourceUrl };
}

export function UploadForm({
  onUploaded,
  onCancel,
}: {
  onUploaded: (operation: Operation) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { file, title, sourceUrl } = readUpload(event.currentTarget);
      onUploaded(await api.upload(file, title, sourceUrl));
    } catch (cause) {
      setError(asError(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel upload-panel" aria-labelledby="upload-title">
      <h2 id="upload-title">Upload document</h2>
      <p className="muted">
        PDF with selectable text, TXT or Markdown. Up to 10 MiB.
      </p>
      {error && <ErrorNotice error={error} />}
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>
            File
            <input name="file" type="file" accept=".pdf,.txt,.md" required />
          </label>
          <div className="form-grid">
            <label>
              Title <span className="muted">(optional)</span>
              <input
                name="title"
                maxLength={300}
                placeholder="Defaults to the filename"
              />
            </label>
            <label>
              Source URL <span className="muted">(optional)</span>
              <input
                name="source_url"
                type="url"
                maxLength={2048}
                placeholder="https://…"
              />
            </label>
          </div>
          <div className="actions">
            <button className="primary" type="submit">
              {busy ? "Uploading…" : "Upload"}
            </button>
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
