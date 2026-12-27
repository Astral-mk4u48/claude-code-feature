import { NextResponse } from "next/server";
import { generateFeatureBundle } from "@/lib/codegen";
import { ensureSignalHandlers } from "@/lib/lifecycle";
import { createRequestLogger } from "@/lib/logger";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { FeatureInputSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  ensureSignalHandlers();
  const { requestId, log } = createRequestLogger(
    "/api/generate",
    request.headers.get("x-request-id") ?? undefined
  );

  const clientKey = getClientIdentifier(request);
  const rateLimit = await checkRateLimit(`generate:${clientKey}`);

  const baseHeaders: Record<string, string> = {
    "X-Request-Id": requestId,
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
    "Cache-Control": "no-store",
  };

  if (!rateLimit.allowed) {
    log.warn({ clientKey, backend: rateLimit.backend }, "rate limit exceeded on generate");
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Wait a few seconds before generating again.",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...baseHeaders,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    log.warn("malformed JSON payload on generate");
    return NextResponse.json(
      {
        error: "Request body must be valid JSON.",
        fieldErrors: {},
      },
      { status: 400, headers: baseHeaders }
    );
  }

  const parsed = FeatureInputSchema.safeParse(body);
  if (!parsed.success) {
    const flattened = parsed.error.flatten();
    log.info({ fieldErrors: flattened.fieldErrors }, "feature specification validation failed");
    return NextResponse.json(
      {
        error: "Fix the highlighted specification fields before generating code.",
        fieldErrors: flattened.fieldErrors,
        formErrors: flattened.formErrors,
      },
      { status: 400, headers: baseHeaders }
    );
  }

  const startedAt = performance.now();
  const bundle = generateFeatureBundle(parsed.data);
  const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;

  log.info(
    {
      slug: bundle.slug,
      targetStack: bundle.targetStack,
      fileCount: bundle.stats.fileCount,
      durationMs,
    },
    "generated feature code bundle"
  );

  return NextResponse.json(bundle, { status: 200, headers: baseHeaders });
}
