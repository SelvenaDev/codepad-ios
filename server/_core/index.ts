import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { clearLegacySessionCookie } from "./cookies";
import { executeCode } from "./codeExecution";

async function startServer() {
  const app = express();
  const server = createServer(app);
  const executionWindows = new Map<string, { startedAt: number; count: number }>();

  app.use(createCorsMiddleware());
  app.use(clearLegacySessionCookie());

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerStorageProxy(app);
  registerOAuthRoutes(app);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.post("/api/execute", async (req, res) => {
    try {
      const code = req.body?.code;
      const language = req.body?.language;
      if (typeof code !== "string" || code.length > 20_000) {
        res.status(400).json({ ok: false, output: "", error: "Code must be a string up to 20,000 characters", durationMs: 0 });
        return;
      }
      if (language !== "javascript" && language !== "typescript" && language !== "tsx") {
        res.status(400).json({ ok: false, output: "", error: "Only JavaScript, TypeScript, and TSX are supported", durationMs: 0 });
        return;
      }
      const clientKey = req.ip || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const window = executionWindows.get(clientKey);
      if (!window || now - window.startedAt >= 60_000) {
        executionWindows.set(clientKey, { startedAt: now, count: 1 });
      } else if (window.count >= 30) {
        res.status(429).json({ ok: false, output: "", error: "Execution rate limit reached. Try again in a minute.", durationMs: 0 });
        return;
      } else {
        window.count += 1;
      }
      const result = await executeCode({ code, language });
      res.status(200).json(result);
    } catch (error) {
      res.status(500).json({ ok: false, output: "", error: error instanceof Error ? error.message : "Execution failed", durationMs: 0 });
    }
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  const port = parseInt(process.env.PORT || "3000");
  server.listen(port, () => {
    console.log("[api] server listening");
  });
}

startServer().catch(() => {
  console.error("[api] server failed to start");
});
