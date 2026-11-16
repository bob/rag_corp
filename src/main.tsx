import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { DocumentsPage } from './DocumentsPage';
import { SourcePage } from './SourcePage';
import './styles.css';

const ChatPage = lazy(() => import('./ChatPage').then(module => ({ default: module.ChatPage })));

function Page() {
  const path = window.location.pathname;
  if (path === '/admin/documents') return <DocumentsPage />;
  const source = path.match(/^\/sources\/([^/]+)$/);
  if (source) return <SourcePage id={source[1]} />;
  if (path === '/' || path === '/chat') return <Suspense fallback={<main><p role="status">Loading chat…</p></main>}><ChatPage /></Suspense>;
  return <main><h1>Page not found</h1><a href="/chat">Back to chat</a></main>;
}

createRoot(document.getElementById('root')!).render(<>
  <header className="site-header"><a className="brand" href="/chat"><span className="brand-mark" aria-hidden="true">A</span>AetherCore<span className="brand-subtitle">Knowledge base</span></a><nav aria-label="Main navigation"><a href="/chat" aria-current={['/', '/chat'].includes(location.pathname) ? 'page' : undefined}>Chat</a><a href="/admin/documents" aria-current={location.pathname === '/admin/documents' ? 'page' : undefined}>Documents</a></nav></header>
  <Page />
  <footer className="site-footer">Portfolio demo · AetherCore and all company documents are fictional.</footer>
</>);
