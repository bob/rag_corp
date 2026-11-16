import { defineConfig, loadEnv } from "vite";
import { createProxy, localApiGuard } from "./dev-proxy.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [localApiGuard(env)],
    server: {
      host: "localhost",
      port: 5173,
      strictPort: true,
      cors: false,
      proxy: createProxy(env),
    },
    preview: { host: "localhost", port: 4173, strictPort: true },
  };
});
