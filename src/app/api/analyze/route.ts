import { NextResponse } from "next/server";
import { ensureSignalHandlers } from "@/lib/lifecycle";
import { createRequestLogger } from "@/lib/logger";
import { analyzeManifest } from "@/lib/manifest-analyzer";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { AnalyzeManifestSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  ensureSignalHandlers();
  const { requestId, log } = createRequestLogger(
    "/api/analyze",
    request.headers.get("x-request-id") ?? undefined
  );

  const clientKey = getClientIdentifier(request);
  const rateLimit = await checkRateLimit(`analyze:${clientKey}`);
  const headers: Record<string, string> = {
    "X-Request-Id": requestId,
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
    "Cache-Control": "no-store",
  };

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again shortly." },
      { status: 429, headers: { ...headers, "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400, headers });
  }

  const parsed = AnalyzeManifestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid manifest input.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400, headers }
    );
  }

  const analysis = analyzeManifest(parsed.data.manifestText);
  log.info(
    { format: analysis.detectedFormat, suggestedStack: analysis.suggestedStack, hasError: Boolean(analysis.parseError) },
    "analyzed repository manifest"
  );

  return NextResponse.json(analysis, { status: 200, headers });
}
