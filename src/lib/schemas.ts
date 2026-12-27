import { z } from "zod";

export const TARGET_STACKS = [
  "nextjs-react-ts",
  "vite-react-ts",
  "node-express-ts",
  "python-fastapi",
  "go-chi",
] as const;

export type TargetStack = (typeof TARGET_STACKS)[number];

export const STACK_LABELS: Record<TargetStack, string> = {
  "nextjs-react-ts": "Next.js + React (TypeScript)",
  "vite-react-ts": "Vite + React (TypeScript)",
  "node-express-ts": "Node.js + Express (TypeScript)",
  "python-fastapi": "Python + FastAPI",
  "go-chi": "Go + Chi Router",
};

export const OUTPUT_SCOPES = ["full-bundle", "patch-only", "claude-plan"] as const;
export type OutputScope = (typeof OUTPUT_SCOPES)[number];

export const OUTPUT_SCOPE_LABELS: Record<OutputScope, string> = {
  "full-bundle": "Full Code + Diff + Claude Plan",
  "patch-only": "Implementation Files + Git Patch",
  "claude-plan": "Claude Code Spec + CLI Runner",
};

const RESERVED_SLUGS = new Set([
  "con",
  "prn",
  "aux",
  "nul",
  "com1",
  "lpt1",
  "index",
  "main",
  "test",
  "node_modules",
]);

const SAFE_FEATURE_NAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9\s\-_/+&().,:#]*$/;
const SAFE_DIR_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9/_-]*$/;

export function toFeatureSlug(rawName: string): string {
  return rawName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export const FeatureInputSchema = z.object({
  featureName: z
    .string()
    .trim()
    .min(3, "Feature name must be at least 3 characters.")
    .max(80, "Feature name must be 80 characters or fewer.")
    .refine((value) => !value.includes(".."), {
      message: "Feature name cannot contain path traversal sequences.",
    })
    .refine((value) => SAFE_FEATURE_NAME_REGEX.test(value), {
      message: "Use letters, numbers, spaces, or basic punctuation in the feature name.",
    })
    .refine((value) => (value.match(/[a-zA-Z0-9]/g) ?? []).length >= 2, {
      message: "Feature name must contain at least 2 alphanumeric characters.",
    })
    .refine((value) => !RESERVED_SLUGS.has(toFeatureSlug(value)), {
      message: "Feature name resolves to a reserved filename. Choose a more specific name.",
    }),
  description: z
    .string()
    .trim()
    .min(15, "Provide at least 15 characters describing the behavior to add.")
    .max(2000, "Description must be 2000 characters or fewer."),
  repositoryName: z
    .string()
    .trim()
    .max(120, "Repository identifier must be 120 characters or fewer.")
    .refine(
      (value) => value.length === 0 || /^[a-zA-Z0-9._-]+(\/[a-zA-Z0-9._-]+)?$/.test(value),
      "Use owner/repo or a plain repository slug (example: miniflux/v2)."
    )
    .optional()
    .default(""),
  targetStack: z.enum(TARGET_STACKS).default("nextjs-react-ts"),
  targetDirectory: z
    .string()
    .trim()
    .max(80, "Target directory must be 80 characters or fewer.")
    .refine(
      (value) =>
        value.length === 0 ||
        (!value.startsWith("/") && !value.includes("..") && SAFE_DIR_REGEX.test(value)),
      "Target directory must be a safe relative path (example: src/features)."
    )
    .optional()
    .default("src/features"),
  acceptanceCriteria: z
    .array(z.string().trim().min(3, "Each acceptance criterion needs at least 3 characters.").max(240))
    .max(12, "Limit acceptance criteria to 12 items.")
    .optional()
    .default([]),
  manifestText: z
    .string()
    .max(32768, "Manifest or repository tree context cannot exceed 32 KB.")
    .optional()
    .default(""),
  outputScope: z.enum(OUTPUT_SCOPES).default("full-bundle"),
  includeTests: z.boolean().default(true),
  includeMigrationNotes: z.boolean().default(true),
});

export type FeatureInput = z.infer<typeof FeatureInputSchema>;

export const AnalyzeManifestSchema = z.object({
  manifestText: z
    .string()
    .trim()
    .min(2, "Paste a package.json, pyproject.toml, go.mod, or directory tree to analyze.")
    .max(32768, "Manifest input cannot exceed 32 KB."),
});

export const ExportFormatSchema = z.enum(["patch", "shell", "claude-md", "json"]);
export type ExportFormat = z.infer<typeof ExportFormatSchema>;

export const ExportRequestSchema = z.object({
  format: ExportFormatSchema,
  spec: FeatureInputSchema,
});
