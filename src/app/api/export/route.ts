import { NextResponse } from "next/server";
import { generateFeatureBundle } from "@/lib/codegen";
import { ensureSignalHandlers } from "@/lib/lifecycle";
import { createRequestLogger } from "@/lib/logger";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { ExportRequestSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  ensureSignalHandlers();
  const { requestId, log } = createRequestLogger(
    "/api/export",
    request.headers.get("x-request-id") ?? undefined
  );

  const clientKey = getClientIdentifier(request);
  const rateLimit = await checkRateLimit(`export:${clientKey}`);
  const baseHeaders: Record<string, string> = {
    "X-Request-Id": requestId,
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
    "Cache-Control": "no-store",
  };

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again shortly." },
      { status: 429, headers: { ...baseHeaders, "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400, headers: baseHeaders });
  }

  const parsed = ExportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid export request.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400, headers: baseHeaders }
    );
  }

  const bundle = generateFeatureBundle(parsed.data.spec);
  const { format } = parsed.data;

  let filename: string;
  let contentType: string;
  let payload: string;

  if (format === "patch") {
    filename = `${bundle.slug}.patch`;
    contentType = "text/x-diff; charset=utf-8";
    payload = bundle.diff.patch;
  } else if (format === "shell") {
    filename = bundle.claudePlan.applyScriptFilename;
    contentType = "text/x-shellscript; charset=utf-8";
    payload = bundle.claudePlan.applyScript;
  } else if (format === "claude-md") {
    filename = bundle.claudePlan.specFilename;
    contentType = "text/markdown; charset=utf-8";
    payload = bundle.claudePlan.specMarkdown;
  } else {
    filename = `${bundle.slug}-bundle.json`;
    contentType = "application/json; charset=utf-8";
    payload = `${JSON.stringify(bundle, null, 2)}\n`;
  }

  log.info({ slug: bundle.slug, format, filename }, "exported feature artifact");

  return new NextResponse(payload, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
