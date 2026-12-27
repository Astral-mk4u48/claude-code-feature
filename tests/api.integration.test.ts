import { beforeEach, describe, expect, it } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as exportPost } from "@/app/api/export/route";
import { POST as generatePost } from "@/app/api/generate/route";
import { GET as healthzGet } from "@/app/api/healthz/route";
import { STARTER_PRESETS } from "@/lib/presets";
import { resetRateLimitStore } from "@/lib/rate-limit";

describe("API routes integration", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("GET /api/healthz returns 200 with readiness checks", async () => {
    const response = await healthzGet(new Request("http://localhost:3000/api/healthz"));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBeTruthy();
    const data = (await response.json()) as { status: string; checks: { codegen: string } };
    expect(data.status).toBe("ok");
    expect(data.checks.codegen).toBe("ok");
  });

  it("POST /api/generate returns a complete bundle for valid input", async () => {
    const preset = STARTER_PRESETS[0]!;
    const response = await generatePost(
      new Request("http://localhost:3000/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify(preset.spec),
      })
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      slug: string;
      files: Array<{ path: string }>;
      diff: { patch: string };
    };
    expect(data.slug).toBe("dark-mode-theme-toggle");
    expect(data.files.length).toBeGreaterThanOrEqual(4);
    expect(data.diff.patch).toContain("dark-mode-theme-toggle");
  });

  it("POST /api/generate returns 400 with fieldErrors for invalid input", async () => {
    const response = await generatePost(
      new Request("http://localhost:3000/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({ featureName: "", description: "too short" }),
      })
    );
    expect(response.status).toBe(400);
    const data = (await response.json()) as {
      error: string;
      fieldErrors: { featureName?: string[]; description?: string[] };
    };
    expect(data.fieldErrors.featureName?.length).toBeGreaterThan(0);
    expect(data.fieldErrors.description?.length).toBeGreaterThan(0);
  });

  it("POST /api/generate returns 400 on malformed JSON", async () => {
    const response = await generatePost(
      new Request("http://localhost:3000/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.3" },
        body: "{bad json",
      })
    );
    expect(response.status).toBe(400);
  });

  it("POST /api/analyze parses package.json and reports syntax errors gracefully", async () => {
    const okRes = await analyzePost(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.4" },
        body: JSON.stringify({ manifestText: STARTER_PRESETS[1]!.spec.manifestText }),
      })
    );
    expect(okRes.status).toBe(200);
    const okData = (await okRes.json()) as { suggestedStack: string };
    expect(okData.suggestedStack).toBe("node-express-ts");

    const badJsonRes = await analyzePost(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.4" },
        body: JSON.stringify({ manifestText: '{"name":' }),
      })
    );
    expect(badJsonRes.status).toBe(200);
    const badJsonData = (await badJsonRes.json()) as { parseError: string | null };
    expect(badJsonData.parseError).toContain("Could not parse package.json");
  });

  it("POST /api/export streams downloadable patch and shell artifacts", async () => {
    const preset = STARTER_PRESETS[2]!;
    const patchRes = await exportPost(
      new Request("http://localhost:3000/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.5" },
        body: JSON.stringify({ format: "patch", spec: preset.spec }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect(patchRes.headers.get("content-disposition")).toContain(".patch");
    const patchText = await patchRes.text();
    expect(patchText).toContain("diff --git a/");

    const shRes = await exportPost(
      new Request("http://localhost:3000/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.5" },
        body: JSON.stringify({ format: "shell", spec: preset.spec }),
      })
    );
    expect(shRes.status).toBe(200);
    expect(shRes.headers.get("content-disposition")).toContain(".sh");
    const shText = await shRes.text();
    expect(shText).toContain("#!/usr/bin/env bash");
  });

  it("POST /api/generate enforces rate limiting and returns 429 with Retry-After", async () => {
    const preset = STARTER_PRESETS[0]!;
    let lastStatus = 200;
    let retryAfter: string | null = null;

    for (let i = 0; i < 45; i += 1) {
      const res = await generatePost(
        new Request("http://localhost:3000/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.99" },
          body: JSON.stringify(preset.spec),
        })
      );
      lastStatus = res.status;
      if (res.status === 429) {
        retryAfter = res.headers.get("retry-after");
        break;
      }
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });
});
