import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DocumentsPage } from '../src/DocumentsPage';

export const readyDocument = {
  id: 'doc-1', title: 'HR Policy', original_filename: 'policy.pdf', mime_type: 'application/pdf',
  size_bytes: 1024, uploaded_at: '2026-11-01T12:00:00Z', indexed_at: '2026-11-01T12:01:00Z',
  updated_at: '2026-11-01T12:01:00Z', status: 'ready', active_version_id: 'version-1', chunk_count: 12, last_error: null,
};
function listResponse(items = [readyDocument], total = items.length) {
  return Response.json({ items, total, page: 1, limit: 20 });
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('loads registry rows and submits search and status filters', async () => {
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(listResponse()));
  vi.stubGlobal('fetch', fetcher);
  render(<DocumentsPage />);
  expect(await screen.findByText('HR Policy')).toBeVisible();
  expect(within(screen.getByRole('table')).getByText('Ready')).toBeVisible();
  expect(screen.getByText('12')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Search documents'), { target: { value: 'benefits' } });
  fireEvent.submit(screen.getByRole('search'));
  await waitFor(() => expect(fetcher.mock.lastCall?.[0]).toContain('q=benefits'));
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'error' } });
  await waitFor(() => expect(fetcher.mock.lastCall?.[0]).toContain('status=error'));
});

it('requires confirmation with the document title before deleting', async () => {
  const fetcher = vi.fn().mockImplementation((_url, options) => Promise.resolve(
    options.method === 'DELETE' ? Response.json({ document_id: 'doc-1', status: 'deleting', job_id: 'job' }) : listResponse(),
  ));
  vi.stubGlobal('fetch', fetcher);
  render(<DocumentsPage />);
  await screen.findByText('HR Policy');
  fireEvent.click(screen.getByRole('button', { name: 'Delete HR Policy' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText(/HR Policy/)).toBeVisible();
  expect(fetcher.mock.calls.some(([, options]) => options.method === 'DELETE')).toBe(false);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete document' }));
  await waitFor(() => expect(fetcher.mock.calls.some(([url, options]) => url === '/api/admin/documents/doc-1' && options.method === 'DELETE')).toBe(true));
});

it('shows sign-in when the session expires and does not show an empty library', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));
  render(<DocumentsPage />);
  expect(await screen.findByRole('link', { name: 'Sign in again' })).toHaveAttribute('href', '/oauth2/start?rd=%2Fadmin%2Fdocuments');
  expect(screen.queryByText('No documents found.')).not.toBeInTheDocument();
});

it('offers retry after a network failure', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(listResponse());
  vi.stubGlobal('fetch', fetcher);
  render(<DocumentsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('HR Policy')).toBeVisible();
});
