import { useEffect } from "react";
import { createChat } from "@n8n/chat";
import "@n8n/chat/style.css";

export function ChatPage() {
  useEffect(() => {
    const chat = createChat({
      target: "#knowledge-chat",
      webhookUrl: "/api/chat",
      mode: "fullscreen",
      webhookConfig: { headers: { "X-Requested-With": "RAG-Frontend" } },
      loadPreviousSession: false,
      initialMessages: [
        "Hello! Ask me about AetherCore policies. I’ll use the available documents and link to the supporting sources.",
      ],
      i18n: {
        en: {
          title: "Ask your knowledge base",
          subtitle: "Answers grounded in company documents.",
          footer: "",
          getStarted: "New conversation",
          inputPlaceholder: "Ask a complete question…",
          closeButtonTooltip: "Close",
        },
      },
    });
    return () => chat.unmount();
  }, []);
  return (
    <main className="chat-page">
      <aside className="chat-intro">
        <p className="eyebrow">AetherCore knowledge</p>
        <h1>
          Company answers.
          <br />
          With sources.
        </h1>
        <p className="muted">
          Explore policies, benefits and procedures. Open a citation to read the
          original passage.
        </p>
        <h2>Try asking</h2>
        <ul className="examples">
          <li>What is the home office allowance?</li>
          <li>
            What approval is needed for AI training that costs more than $800?
          </li>
          <li>Can I work remotely from ValVerde with my manager’s approval?</li>
        </ul>
        <p className="footnote">
          Ask each question in full. Earlier messages are not used as context.
          If a request fails, send your question again.
        </p>
      </aside>
      <section id="knowledge-chat" aria-label="Knowledge assistant" />
    </main>
  );
}
