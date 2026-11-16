import { ApiError } from "./api";

export function ErrorNotice({
  error,
  retry,
}: {
  error: Error;
  retry?: () => void;
}) {
  if (error instanceof ApiError && [401, 403].includes(error.status)) {
    return (
      <div className="notice error" role="alert">
        <p>Your session has expired or this account does not have access.</p>
        <a href="/oauth2/start?rd=%2Fadmin%2Fdocuments">Sign in again</a>
      </div>
    );
  }
  return (
    <div className="notice error" role="alert">
      <p>{error.message}</p>
      {error instanceof ApiError && error.requestId && (
        <small>Request ID: {error.requestId}</small>
      )}
      {retry && (
        <button type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function asError(error: unknown): Error {
  return error instanceof Error
    ? error
    : new Error("The request could not be completed.");
}

export function formatDate(value: string | null) {
  return value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
}

export function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KiB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}
