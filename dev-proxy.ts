import type { Plugin, ProxyOptions } from "vite";
import type { IncomingMessage } from "node:http";

function allowedRequest(request: IncomingMessage) {
  const host = request.headers.host || "";
  const allowedHosts = ["localhost:5173", "127.0.0.1:5173", "[::1]:5173"];
  if (!allowedHosts.includes(host)) return false;
  if (request.headers.origin && request.headers.origin !== `http://${host}`)
    return false;
  const write = ["POST", "DELETE"].includes(request.method || "");
  return !write || request.headers["x-requested-with"] === "RAG-Frontend";
}

export function createProxy(
  env: Record<string, string>,
): Record<string, ProxyOptions> {
  const target = env.N8N_ORIGIN || "http://localhost:5680";
  const common: ProxyOptions = {
    target,
    changeOrigin: true,
    timeout: 65_000,
    proxyTimeout: 65_000,
  };
  const proxy: Record<string, ProxyOptions> = {
    "^/api/admin/": {
      ...common,
      headers: { "X-RAG-Local-Key": env.RAG_WEBHOOK_KEY || "" },
      rewrite: (path) => path.replace(/^\/api\/admin\//, "/webhook/rag/admin/"),
    },
    "^/api/sources/": {
      ...common,
      rewrite: (path) =>
        path.replace(
          /^\/api\/sources/,
          env.N8N_SOURCE_PATH || "/webhook/rag/sources",
        ),
    },
  };
  if (env.N8N_CHAT_PATH) {
    proxy["^/api/chat$"] = { ...common, rewrite: () => env.N8N_CHAT_PATH };
  }
  return proxy;
}

export function localApiGuard(env: Record<string, string>): Plugin {
  return {
    name: "local-api-guard",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith("/api/")) return next();
        if (!allowedRequest(request)) {
          response.writeHead(403, { "Content-Type": "application/json" });
          response.end(
            JSON.stringify({
              error: { message: "Request origin is not allowed." },
            }),
          );
          return;
        }
        if (request.url === "/api/chat" && !env.N8N_CHAT_PATH) {
          response.writeHead(503, { "Content-Type": "application/json" });
          response.end(
            JSON.stringify({
              error: { message: "Chat is not configured yet." },
            }),
          );
          return;
        }
        next();
      });
    },
  };
}
