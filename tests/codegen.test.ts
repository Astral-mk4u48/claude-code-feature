import { describe, expect, it } from "vitest";
import { generateFeatureBundle } from "@/lib/codegen";
import { analyzeManifest } from "@/lib/manifest-analyzer";
import { STARTER_PRESETS } from "@/lib/presets";
import { FeatureInputSchema } from "@/lib/schemas";

describe("FeatureInputSchema edge cases", () => {
  it("rejects empty feature names and short descriptions", () => {
    const parsed = FeatureInputSchema.safeParse({
      featureName: "   ",
      description: "short",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      expect(errors.featureName?.length).toBeGreaterThan(0);
      expect(errors.description?.length).toBeGreaterThan(0);
    }
  });

  it("rejects path traversal and reserved slug names", () => {
    const traversal = FeatureInputSchema.safeParse({
      featureName: "../etc/passwd",
      description: "Attempt to write outside target directory in an open-source repo.",
    });
    expect(traversal.success).toBe(false);

    const reserved = FeatureInputSchema.safeParse({
      featureName: "index",
      description: "Attempt to create a reserved filename that collides with barrels.",
    });
    expect(reserved.success).toBe(false);
  });

  it("rejects unsafe target directories", () => {
    const parsed = FeatureInputSchema.safeParse({
      featureName: "Markdown Table Sorter",
      description: "Add interactive column sorting to rendered markdown tables.",
      targetDirectory: "/etc/systemd",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("analyzeManifest", () => {
  it("detects Next.js, Vitest, and scripts from package.json", () => {
    const result = analyzeManifest(STARTER_PRESETS[0]!.spec.manifestText);
    expect(result.detectedFormat).toBe("package.json");
    expect(result.parseError).toBeNull();
    expect(result.suggestedStack).toBe("nextjs-react-ts");
    expect(result.testRunner).toBe("vitest");
    expect(result.testCommand).toBe("npm test");
    expect(result.lintCommand).toBe("npm run lint");
  });

  it("returns a structured parse error for malformed JSON", () => {
    const result = analyzeManifest('{ "name": "broken-json", ');
    expect(result.detectedFormat).toBe("package.json");
    expect(result.parseError).toContain("Could not parse package.json");
  });

  it("detects Python FastAPI from pyproject.toml", () => {
    const result = analyzeManifest(
      `[project]\nname = "paperless-helper"\ndependencies = ["fastapi", "pydantic", "pytest", "ruff"]`
    );
    expect(result.detectedFormat).toBe("pyproject.toml");
    expect(result.projectName).toBe("paperless-helper");
    expect(result.suggestedStack).toBe("python-fastapi");
    expect(result.testCommand).toBe("pytest");
  });

  it("detects Go Chi from go.mod", () => {
    const result = analyzeManifest(
      `module github.com/example/feedtool\n\ngo 1.23\n\nrequire github.com/go-chi/chi/v5 v5.1.0`
    );
    expect(result.detectedFormat).toBe("go.mod");
    expect(result.suggestedStack).toBe("go-chi");
    expect(result.testCommand).toBe("go test ./...");
  });
});

describe("generateFeatureBundle", () => {
  it("generates valid bundles and unified patches for all starter presets", () => {
    for (const preset of STARTER_PRESETS) {
      const bundle = generateFeatureBundle(preset.spec);
      expect(bundle.files.length).toBeGreaterThanOrEqual(4);
      expect(bundle.diff.filesChanged).toBe(bundle.files.length);
      expect(bundle.diff.patch).toContain("diff --git a/");
      expect(bundle.claudePlan.claudeCommand).toContain("claude -p ");
      expect(bundle.claudePlan.applyScript).toContain("git checkout -b ");
      expect(bundle.claudePlan.prTemplateMarkdown).toContain("## Summary");
      expect(bundle.claudePlan.prTemplateMarkdown).toContain(preset.spec.featureName);
    }
  });

  it("generates Python FastAPI and Go Chi implementations cleanly", () => {
    const pyBundle = generateFeatureBundle(
      FeatureInputSchema.parse({
        featureName: "Webhook Signature Verifier",
        description: "Verify HMAC-SHA256 webhook signatures before enqueueing background sync jobs.",
        targetStack: "python-fastapi",
        targetDirectory: "app/features",
      })
    );
    expect(pyBundle.files.some((f) => f.path.endsWith("router.py"))).toBe(true);
    expect(pyBundle.files.some((f) => f.path.endsWith("test_webhook_signature_verifier.py"))).toBe(
      true
    );

    const goBundle = generateFeatureBundle(
      FeatureInputSchema.parse({
        featureName: "Audit Log Exporter",
        description: "Export structured audit log entries in newline-delimited JSON format.",
        targetStack: "go-chi",
        targetDirectory: "internal/features",
      })
    );
    expect(goBundle.files.some((f) => f.path.endsWith("handler.go"))).toBe(true);
    expect(goBundle.files.some((f) => f.path.endsWith("handler_test.go"))).toBe(true);
  });
});
