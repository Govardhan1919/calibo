import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RunResult } from "./languages";

const COMPILERS: Record<string, string> = {
  python: "cpython-3.14.10",
  javascript: "nodejs-20.17.0",
  java: "openjdk-jdk-22+36",
  c: "gcc-13.2.0-c",
  cpp: "gcc-13.2.0",
};

const inputSchema = z.object({
  language: z.enum(["python", "javascript", "java", "c", "cpp"]),
  code: z.string().min(1, "Write some code first").max(20000, "Code is too long"),
  stdin: z.string().max(5000, "Input is too long").default(""),
});

const MAX_OUT = 20000;
const clip = (s: unknown) => (typeof s === "string" ? s.slice(0, MAX_OUT) : "");

const failed = (error: string): RunResult => ({
  ok: false,
  stdout: "",
  stderr: "",
  compileError: "",
  exitCode: "",
  error,
});

/** Compiles and runs a program in a remote sandbox (Wandbox); nothing runs on this server. */
export const runCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data }): Promise<RunResult> => {
    const compiler = COMPILERS[data.language];
    if (!compiler) return failed("That language is not supported.");
    // The sandbox saves Java code as prog.java, where a public class must be named after the file.
    const code =
      data.language === "java" ? data.code.replace(/\bpublic\s+(?=(final\s+)?class\b)/g, "") : data.code;
    try {
      const res = await fetch("https://wandbox.org/api/compile.json", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, compiler, stdin: data.stdin }),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) {
        console.error("code runner responded", res.status);
        return failed("The code runner is busy right now. Please try again in a moment.");
      }
      const out = (await res.json()) as Record<string, unknown>;
      const signal = clip(out["signal"]);
      return {
        ok: true,
        stdout: clip(out["program_output"]),
        stderr: clip(out["program_error"]) + (signal ? `\nProgram stopped: ${signal}` : ""),
        compileError: clip(out["compiler_error"]),
        exitCode: clip(out["status"]),
      };
    } catch (e) {
      console.error("code runner failed", e);
      return failed("The code runner could not be reached. Please try again in a moment.");
    }
  });
