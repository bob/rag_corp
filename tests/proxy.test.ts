import { expect, it } from "vitest";
import { createProxy, localApiGuard } from "../dev-proxy";
import type { Connect, ViteDevServer } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";

function runGuard(
  url: string | undefined,
  method: string,
  headers: Record<string, string>,
  env: Record<string, string> = {},
) {
  let handler: Connect.NextHandleFunction;
  const plugin = localApiGuard(env);
  const configure = plugin.configureServer;
  if (typeof configure !== "function") throw new Error("Missing dev guard");
  configure.call(
    {} as never,
    {
      middlewares: {
        use(callback: Connect.NextHandleFunction) {
          handler = callback;
        },
      },
    } as ViteDevServer,
  );
  let status = 0,
    next = false,
    body = "";
  handler!(
    { url, method, headers } as IncomingMessage,
    {
      writeHead(code: number) {
        status = code;
      },
      end(value: string) {
        body = value;
      },
    } as ServerResponse,
    () => {
      next = true;
    },
  );
  return { status, next, body };
}

it("rewrites application routes and attaches the secret only to admin requests", () => {
  const proxy = createProxy({
    RAG_WEBHOOK_KEY: "test-secret",
    N8N_CHAT_PATH: "/webhook/chat-id/chat",
  });
  expect(proxy["^/api/admin/"].target).toBe("http://localhost:5680");
  expect(proxy["^/api/admin/"].changeOrigin).toBe(true);
  expect(proxy["^/api/admin/"].headers).toEqual({
    "X-RAG-Local-Key": "test-secret",
  });
  expect(proxy["^/api/admin/"].rewrite?.("/api/admin/documents?q=HR")).toBe(
    "/webhook/rag/admin/documents?q=HR",
  );
  expect(proxy["^/api/sources/"].rewrite?.("/api/sources/chunk")).toBe(
    "/webhook/rag/sources/chunk",
  );
  expect(proxy["^/api/sources/"].headers).toBeUndefined();
  expect(proxy["^/api/chat$"].rewrite?.("/api/chat")).toBe(
    "/webhook/chat-id/chat",
  );
  expect(proxy["^/api/chat$"].headers).toBeUndefined();
  expect(
    createProxy({ N8N_ORIGIN: "http://localhost:9999" })["^/api/admin/"].target,
  ).toBe("http://localhost:9999");
  expect(createProxy({})["^/api/chat$"]).toBeUndefined();
});

it("allows same-origin browser requests and rejects cross-origin writes", () => {
  const headers = {
    host: "localhost:5173",
    origin: "http://localhost:5173",
    "x-requested-with": "RAG-Frontend",
  };
  expect(runGuard("/api/admin/documents", "POST", headers).next).toBe(true);
  expect(runGuard("/api/admin/documents/doc", "DELETE", headers).next).toBe(
    true,
  );
  expect(
    runGuard("/api/admin/documents", "POST", {
      ...headers,
      origin: "https://evil.example",
    }).status,
  ).toBe(403);
  expect(
    runGuard("/api/admin/documents", "GET", {
      ...headers,
      host: "evil.example",
    }).status,
  ).toBe(403);
  expect(
    runGuard("/api/admin/documents", "POST", { host: headers.host }).status,
  ).toBe(403);
  expect(
    runGuard("/api/admin/documents", "GET", { host: headers.host }).next,
  ).toBe(true);
  expect(runGuard("/chat", "GET", {}).next).toBe(true);
  expect(runGuard(undefined, "GET", {}).next).toBe(true);
  expect(runGuard("/api/chat", "POST", headers).status).toBe(503);
  expect(
    runGuard("/api/chat", "POST", headers, {
      N8N_CHAT_PATH: "/webhook/id/chat",
    }).next,
  ).toBe(true);
});

it("uses the configured production source path with n8n's webhook ID", () => {
  const proxy = createProxy({
    N8N_SOURCE_PATH: "/webhook/source-webhook-id/rag/sources",
  });
  expect(proxy["^/api/sources/"].rewrite?.("/api/sources/chunk-id?view=full")).toBe(
    "/webhook/source-webhook-id/rag/sources/chunk-id?view=full",
  );
});
