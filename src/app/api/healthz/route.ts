import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { ensureSignalHandlers, isShuttingDown } from "@/lib/lifecycle";
import { createRequestLogger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function pingUpstash(url: string, token: string): Promise<"ok" | "unreachable"> {
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/ping`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(2000),
    });
    return res.ok ? "ok" : "unreachable";
  } catch {
    return "unreachable";
  }
}

export async function GET(request: Request) {
  ensureSignalHandlers();
  const { requestId, log } = createRequestLogger(
    "/api/healthz",
    request.headers.get("x-request-id") ?? undefined
  );

  if (isShuttingDown()) {
    log.warn("healthz rejected while process is shutting down");
    return NextResponse.json(
      {
        status: "draining",
        service: "claude-code-feature",
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
      }
    );
  }

  const env = getEnv();
  let redisStatus: "disabled" | "ok" | "unreachable" = "disabled";

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    redisStatus = await pingUpstash(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN);
  }

  if (redisStatus === "unreachable") {
    log.error("configured upstash redis failed health check");
    return NextResponse.json(
      {
        status: "degraded",
        service: "claude-code-feature",
        checks: { codegen: "ok", redis: redisStatus },
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
      }
    );
  }

  log.info({ redisStatus }, "healthz check ok");

  return NextResponse.json(
    {
      status: "ok",
      service: "claude-code-feature",
      version: "1.0.0",
      uptimeSeconds: Math.round(process.uptime()),
      checks: {
        codegen: "ok",
        redis: redisStatus,
      },
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { "X-Request-Id": requestId, "Cache-Control": "no-store" },
    }
  );
}
