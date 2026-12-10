import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { transform } from "esbuild";

export type CodeLanguage = "javascript" | "typescript" | "tsx";

export type ExecutionRequest = {
  code: string;
  language?: CodeLanguage;
};

export type ExecutionResult = {
  ok: boolean;
  output: string;
  error?: string;
  durationMs: number;
};

const MAX_CODE_LENGTH = 20_000;
const MAX_OUTPUT_LENGTH = 20_000;
const TIMEOUT_MS = 3_000;

const blockedPatterns: Array<[RegExp, string]> = [
  [/\b(?:process|require|module|exports)\b/i, "Node runtime access is disabled"],
  [/\b(?:import|export)\s[\s\S]*/i, "Imports and exports are disabled"],
  [/\b(?:fetch|XMLHttpRequest|WebSocket)\b/i, "Network access is disabled"],
  [/\b(?:constructor|prototype|__proto__|globalThis|Function|eval)\b/i, "Sandbox escape primitives are disabled"],
  [/\b(?:child_process|worker_threads|fs|net|http|https|dgram|os)\b/i, "System modules are disabled"],
];

function validateCode(code: string, language: CodeLanguage) {
  if (!code.trim()) return "Enter code before running it";
  if (code.length > MAX_CODE_LENGTH) return `Code is limited to ${MAX_CODE_LENGTH} characters`;
  if (language !== "javascript" && language !== "typescript" && language !== "tsx") return "Only JavaScript and TypeScript are supported";

  for (const [pattern, message] of blockedPatterns) {
    if (pattern.test(code)) return message;
  }
  return null;
}

function makeRunnerScript() {
  return `
const vm = require("node:vm");
const source = process.argv[2];
const output = [];
const limit = 20000;
const write = (...values) => {
  const line = values.map((value) => {
    if (typeof value === "string") return value;
    try { return JSON.stringify(value); } catch { return String(value); }
  }).join(" ");
  output.push(line.slice(0, limit));
};
const sandbox = {
  console: { log: write, info: write, warn: write, error: write },
  Math, JSON, Date, Number, String, Boolean, Array, Object, Map, Set, Promise,
  setTimeout, clearTimeout, setInterval, clearInterval,
};
(async () => {
  try {
    vm.runInNewContext(source, sandbox, { timeout: 2500, displayErrors: true });
    process.stdout.write(JSON.stringify({ ok: true, output: output.join("\\n").slice(0, limit) }));
  } catch (error) {
    process.stdout.write(JSON.stringify({ ok: false, output: output.join("\\n").slice(0, limit), error: error instanceof Error ? error.message : String(error) }));
    process.exitCode = 1;
  }
})();
`;
}

export async function executeCode({ code, language = "javascript" }: ExecutionRequest): Promise<ExecutionResult> {
  const validationError = validateCode(code, language);
  if (validationError) return { ok: false, output: "", error: validationError, durationMs: 0 };

  const startedAt = Date.now();
  const workDir = join(tmpdir(), `codepad-${randomUUID()}`);
  await mkdir(workDir, { recursive: true });

  try {
    const compiled = await transform(code, {
      loader: language === "javascript" ? "js" : language === "typescript" ? "ts" : "tsx",
      format: "cjs",
      target: "es2020",
      sourcemap: false,
    });
    const runnerPath = join(workDir, "runner.cjs");
    await writeFile(runnerPath, makeRunnerScript(), "utf8");

    return await new Promise<ExecutionResult>((resolve) => {
      const child = spawn(process.execPath, [runnerPath, compiled.code], {
        cwd: workDir,
        env: { ...process.env, NODE_ENV: "production", PATH: process.env.PATH ?? "" },
        stdio: ["ignore", "pipe", "pipe"],
      }) as ChildProcess;
      let stdout = "";
      let stderr = "";
      let settled = false;
      const finish = (result: ExecutionResult) => {
        if (settled) return;
        settled = true;
        resolve({ ...result, durationMs: Date.now() - startedAt });
      };
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        finish({ ok: false, output: stdout.slice(0, MAX_OUTPUT_LENGTH), error: "Execution timed out after 3 seconds", durationMs: 0 });
      }, TIMEOUT_MS);

      child.stdout?.on("data", (chunk: Buffer) => {
        stdout = (stdout + chunk.toString()).slice(0, MAX_OUTPUT_LENGTH);
      });
      child.stderr?.on("data", (chunk: Buffer) => {
        stderr = (stderr + chunk.toString()).slice(0, MAX_OUTPUT_LENGTH);
      });
      child.on("error", (error: Error) => {
        clearTimeout(timer);
        finish({ ok: false, output: stdout, error: error.message, durationMs: 0 });
      });
      child.on("close", () => {
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout) as { ok: boolean; output?: string; error?: string };
          finish({ ok: parsed.ok, output: parsed.output ?? "", error: parsed.error ?? (stderr || undefined), durationMs: 0 });
        } catch {
          finish({ ok: false, output: stdout, error: stderr || "The execution worker returned an invalid response", durationMs: 0 });
        }
      });
    });
  } catch (error) {
    return { ok: false, output: "", error: error instanceof Error ? error.message : String(error), durationMs: Date.now() - startedAt };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
