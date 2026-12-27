import type { TargetStack } from "./schemas";

export interface ManifestAnalysis {
  detectedFormat: "package.json" | "pyproject.toml" | "go.mod" | "file-tree" | "empty";
  projectName: string | null;
  suggestedStack: TargetStack | null;
  suggestedDirectory: string | null;
  packageManager: "npm" | "pnpm" | "yarn" | "bun" | "uv" | "pip" | "go" | null;
  testCommand: string | null;
  lintCommand: string | null;
  buildCommand: string | null;
  typecheckCommand: string | null;
  testRunner: "vitest" | "jest" | "pytest" | "go-test" | "node-test" | null;
  dependencies: string[];
  parseError: string | null;
  warnings: string[];
}

function emptyAnalysis(): ManifestAnalysis {
  return {
    detectedFormat: "empty",
    projectName: null,
    suggestedStack: null,
    suggestedDirectory: null,
    packageManager: null,
    testCommand: null,
    lintCommand: null,
    buildCommand: null,
    typecheckCommand: null,
    testRunner: null,
    dependencies: [],
    parseError: null,
    warnings: [],
  };
}

function detectPackageManager(pkg: Record<string, unknown>): "npm" | "pnpm" | "yarn" | "bun" {
  const pmField = typeof pkg.packageManager === "string" ? pkg.packageManager.toLowerCase() : "";
  if (pmField.startsWith("pnpm")) return "pnpm";
  if (pmField.startsWith("yarn")) return "yarn";
  if (pmField.startsWith("bun")) return "bun";
  return "npm";
}

function formatRunCommand(pm: "npm" | "pnpm" | "yarn" | "bun", scriptName: string): string {
  if (pm === "npm") return scriptName === "test" ? "npm test" : `npm run ${scriptName}`;
  return `${pm} ${scriptName}`;
}

export function analyzeManifest(rawText: string): ManifestAnalysis {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return emptyAnalysis();
  }

  // Detect JSON manifest (package.json)
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return {
          ...emptyAnalysis(),
          detectedFormat: "package.json",
          parseError: "Expected a JSON object matching package.json.",
        };
      }

      const depsObj =
        typeof parsed.dependencies === "object" && parsed.dependencies !== null
          ? (parsed.dependencies as Record<string, unknown>)
          : {};
      const devDepsObj =
        typeof parsed.devDependencies === "object" && parsed.devDependencies !== null
          ? (parsed.devDependencies as Record<string, unknown>)
          : {};
      const scriptsObj =
        typeof parsed.scripts === "object" && parsed.scripts !== null
          ? (parsed.scripts as Record<string, unknown>)
          : {};

      const allDeps = Array.from(new Set([...Object.keys(depsObj), ...Object.keys(devDepsObj)])).sort();
      const depSet = new Set(allDeps);
      const pm = detectPackageManager(parsed);

      let suggestedStack: TargetStack = "node-express-ts";
      let suggestedDirectory = "src/features";

      if (depSet.has("next")) {
        suggestedStack = "nextjs-react-ts";
        suggestedDirectory = "src/features";
      } else if (depSet.has("vite") && depSet.has("react")) {
        suggestedStack = "vite-react-ts";
        suggestedDirectory = "src/features";
      } else if (depSet.has("react")) {
        suggestedStack = "vite-react-ts";
        suggestedDirectory = "src/features";
      } else if (depSet.has("express") || depSet.has("fastify") || depSet.has("hono")) {
        suggestedStack = "node-express-ts";
        suggestedDirectory = "src/modules";
      }

      let testRunner: ManifestAnalysis["testRunner"] = null;
      if (depSet.has("vitest")) testRunner = "vitest";
      else if (depSet.has("jest")) testRunner = "jest";
      else if (typeof scriptsObj.test === "string" && scriptsObj.test.includes("node --test")) {
        testRunner = "node-test";
      }

      const testCommand = typeof scriptsObj.test === "string" ? formatRunCommand(pm, "test") : null;
      const lintCommand = typeof scriptsObj.lint === "string" ? formatRunCommand(pm, "lint") : null;
      const buildCommand = typeof scriptsObj.build === "string" ? formatRunCommand(pm, "build") : null;
      const typecheckScript =
        typeof scriptsObj.typecheck === "string"
          ? "typecheck"
          : typeof scriptsObj["type-check"] === "string"
            ? "type-check"
            : null;
      const typecheckCommand = typecheckScript
        ? formatRunCommand(pm, typecheckScript)
        : depSet.has("typescript")
          ? "npx tsc --noEmit"
          : null;

      const warnings: string[] = [];
      if (!testCommand) {
        warnings.push("No test script detected in package.json; Claude Code will fall back to default verification.");
      }
      if (!depSet.has("typescript")) {
        warnings.push("TypeScript not listed in dependencies; verify whether target files should use .js instead of .ts.");
      }

      return {
        detectedFormat: "package.json",
        projectName: typeof parsed.name === "string" ? parsed.name : null,
        suggestedStack,
        suggestedDirectory,
        packageManager: pm,
        testCommand,
        lintCommand,
        buildCommand,
        typecheckCommand,
        testRunner,
        dependencies: allDeps.slice(0, 24),
        parseError: null,
        warnings,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid JSON syntax.";
      return {
        ...emptyAnalysis(),
        detectedFormat: "package.json",
        parseError: `Could not parse package.json: ${message}`,
      };
    }
  }

  // Detect pyproject.toml
  if (trimmed.includes("[project]") || trimmed.includes("[tool.poetry]") || trimmed.includes("fastapi")) {
    const nameMatch = trimmed.match(/name\s*=\s*["']([^"']+)["']/);
    const usesUv = trimmed.includes("uv") || trimmed.includes("[tool.uv]");
    const deps: string[] = [];
    for (const candidate of ["fastapi", "pydantic", "uvicorn", "pytest", "ruff", "sqlalchemy", "httpx"]) {
      if (trimmed.toLowerCase().includes(candidate)) {
        deps.push(candidate);
      }
    }

    return {
      detectedFormat: "pyproject.toml",
      projectName: nameMatch?.[1] ?? null,
      suggestedStack: "python-fastapi",
      suggestedDirectory: "app/features",
      packageManager: usesUv ? "uv" : "pip",
      testCommand: usesUv ? "uv run pytest" : "pytest",
      lintCommand: deps.includes("ruff") ? "ruff check ." : null,
      buildCommand: null,
      typecheckCommand: null,
      testRunner: "pytest",
      dependencies: deps,
      parseError: null,
      warnings: [],
    };
  }

  // Detect go.mod
  if (/^module\s+\S+/m.test(trimmed)) {
    const moduleMatch = trimmed.match(/^module\s+(\S+)/m);
    const deps: string[] = [];
    for (const candidate of ["go-chi/chi", "gin-gonic/gin", "labstack/echo", "stretchr/testify"]) {
      if (trimmed.includes(candidate)) {
        deps.push(candidate);
      }
    }

    return {
      detectedFormat: "go.mod",
      projectName: moduleMatch?.[1] ?? null,
      suggestedStack: "go-chi",
      suggestedDirectory: "internal/features",
      packageManager: "go",
      testCommand: "go test ./...",
      lintCommand: "go vet ./...",
      buildCommand: "go build ./...",
      typecheckCommand: null,
      testRunner: "go-test",
      dependencies: deps,
      parseError: null,
      warnings: [],
    };
  }

  // Fallback: file tree or plain path listing
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/^[│├└─\s]+/, "").trim())
    .filter(Boolean);

  const hasPy = lines.some((line) => line.endsWith(".py"));
  const hasGo = lines.some((line) => line.endsWith(".go"));
  const hasTsx = lines.some((line) => line.endsWith(".tsx"));
  const hasNextConfig = lines.some((line) => line.startsWith("next.config"));

  let suggestedStack: TargetStack = "nextjs-react-ts";
  let suggestedDirectory = "src/features";

  if (hasGo) {
    suggestedStack = "go-chi";
    suggestedDirectory = lines.some((l) => l.startsWith("internal/")) ? "internal/features" : "pkg/features";
  } else if (hasPy) {
    suggestedStack = "python-fastapi";
    suggestedDirectory = lines.some((l) => l.startsWith("app/")) ? "app/features" : "src/features";
  } else if (hasNextConfig) {
    suggestedStack = "nextjs-react-ts";
    suggestedDirectory = lines.some((l) => l.startsWith("src/")) ? "src/features" : "features";
  } else if (hasTsx) {
    suggestedStack = "vite-react-ts";
    suggestedDirectory = lines.some((l) => l.startsWith("src/")) ? "src/features" : "features";
  }

  return {
    detectedFormat: "file-tree",
    projectName: null,
    suggestedStack,
    suggestedDirectory,
    packageManager: null,
    testCommand: null,
    lintCommand: null,
    buildCommand: null,
    typecheckCommand: null,
    testRunner: null,
    dependencies: [],
    parseError: null,
    warnings: ["Parsed repository layout from file listing. Paste package.json, pyproject.toml, or go.mod to detect exact test scripts."],
  };
}
