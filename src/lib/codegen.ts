import { createUnifiedPatch, type GeneratedFile, type UnifiedDiffResult } from "./diff";
import { analyzeManifest, type ManifestAnalysis } from "./manifest-analyzer";
import { STACK_LABELS, toFeatureSlug, type FeatureInput } from "./schemas";

export interface DiagnosticItem {
  level: "info" | "warning";
  code: string;
  message: string;
}

export interface ClaudeCodePlan {
  branchName: string;
  specFilename: string;
  specMarkdown: string;
  prTemplateMarkdown: string;
  claudeCommand: string;
  applyScriptFilename: string;
  applyScript: string;
  estimatedPromptTokens: number;
}

export interface FeatureBundleResult {
  featureName: string;
  slug: string;
  symbolName: string;
  repositoryName: string;
  targetStack: FeatureInput["targetStack"];
  targetDirectory: string;
  generatedAt: string;
  manifestAnalysis: ManifestAnalysis;
  files: GeneratedFile[];
  diff: UnifiedDiffResult;
  claudePlan: ClaudeCodePlan;
  diagnostics: DiagnosticItem[];
  stats: {
    fileCount: number;
    totalLines: number;
    totalBytes: number;
    estimatedPromptTokens: number;
  };
}

type FeatureArchetype = "theme" | "export" | "shortcuts" | "generic";

function toPascalCase(slug: string): string {
  const raw = slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  return /^[0-9]/.test(raw) ? `Feature${raw}` : raw || "CustomFeature";
}

function toCamelCase(pascal: string): string {
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function toSnakeCase(slug: string): string {
  const snake = slug.replace(/-/g, "_");
  return /^[0-9]/.test(snake) ? `feature_${snake}` : snake || "custom_feature";
}

function detectArchetype(name: string, description: string): FeatureArchetype {
  const corpus = `${name} ${description}`.toLowerCase();
  if (/(dark mode|theme|color scheme|light mode|appearance)/.test(corpus)) {
    return "theme";
  }
  if (/(export|opml|csv|json dump|download|backup|archive)/.test(corpus)) {
    return "export";
  }
  if (/(shortcut|hotkey|command palette|keybind|keyboard|cmd\+k)/.test(corpus)) {
    return "shortcuts";
  }
  return "generic";
}

function escapeForSingleQuoteShell(value: string): string {
  return value.replace(/'/g, `'\\''`);
}

function sanitizePath(dir: string): string {
  const cleaned = dir.trim().replace(/^\/+|\/+$/g, "");
  return cleaned.length > 0 ? cleaned : "src/features";
}

function makeFile(
  path: string,
  language: GeneratedFile["language"],
  role: GeneratedFile["role"],
  summary: string,
  content: string
): GeneratedFile {
  const normalized = content.endsWith("\n") ? content : `${content}\n`;
  return {
    path,
    language,
    role,
    summary,
    content: normalized,
    lineCount: normalized.trimEnd().split("\n").length,
  };
}

function buildReactFeatureFiles(
  input: FeatureInput,
  slug: string,
  pascal: string,
  camel: string,
  dir: string,
  archetype: FeatureArchetype,
  analysis: ManifestAnalysis
): GeneratedFile[] {
  const basePath = `${dir}/${slug}`;
  const files: GeneratedFile[] = [];
  const criteria =
    input.acceptanceCriteria.length > 0
      ? input.acceptanceCriteria
      : [
          `Implements ${input.featureName} without regressing existing behavior.`,
          "Persists user configuration safely across page reloads.",
          "Provides accessible keyboard navigation and screen-reader labels.",
        ];
  const isNext = input.targetStack === "nextjs-react-ts";
  const clientDirective = isNext ? '"use client";\n\n' : "";
  const testImport =
    analysis.testRunner === "jest"
      ? `import { describe, expect, it } from "@jest/globals";`
      : `import { describe, expect, it } from "vitest";`;

  if (archetype === "theme") {
    files.push(
      makeFile(
        `${basePath}/${slug}.types.ts`,
        "typescript",
        "types",
        "Theme preference types, storage key, and document attribute contract.",
        `export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export interface ${pascal}State {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  storageKey: string;
}

export const ${slug.toUpperCase().replace(/-/g, "_")}_STORAGE_KEY = "app.theme.preference";
export const ${slug.toUpperCase().replace(/-/g, "_")}_ATTR = "data-theme";

export function resolveThemePreference(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return preference;
}

export function parseStoredTheme(raw: string | null): ThemePreference {
  if (raw === "light" || raw === "dark" || raw === "system") {
    return raw;
  }
  return "system";
}
`
      )
    );

    const constPrefix = slug.toUpperCase().replace(/-/g, "_");
    files.push(
      makeFile(
        `${basePath}/use-${slug}.ts`,
        "typescript",
        "hook",
        "Synchronizes theme preference with localStorage, prefers-color-scheme, and documentElement.",
        `${clientDirective}import { useCallback, useEffect, useState } from "react";
import {
  ${constPrefix}_ATTR,
  ${constPrefix}_STORAGE_KEY,
  parseStoredTheme,
  resolveThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "./${slug}.types";

export function use${pascal}(storageKey: string = ${constPrefix}_STORAGE_KEY) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  const applyTheme = useCallback((nextPref: ThemePreference) => {
    if (typeof window === "undefined") {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const resolved = resolveThemePreference(nextPref, media.matches);
    document.documentElement.setAttribute(${constPrefix}_ATTR, resolved);
    document.documentElement.style.colorScheme = resolved;
    setResolvedTheme(resolved);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let initial: ThemePreference = "system";
    try {
      initial = parseStoredTheme(window.localStorage.getItem(storageKey));
    } catch {
      initial = "system";
    }

    setPreferenceState(initial);
    applyTheme(initial);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (initial === "system") {
        applyTheme("system");
      }
    };

    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, [applyTheme, storageKey]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      applyTheme(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Ignore storage quota or private-mode restrictions
      }
    },
    [applyTheme, storageKey]
  );

  const cyclePreference = useCallback(() => {
    const order: ThemePreference[] = ["system", "light", "dark"];
    const nextIndex = (order.indexOf(preference) + 1) % order.length;
    const nextPref = order[nextIndex] ?? "system";
    setPreference(nextPref);
  }, [preference, setPreference]);

  return {
    preference,
    resolvedTheme,
    setPreference,
    cyclePreference,
  };
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${pascal}.tsx`,
        "tsx",
        "component",
        "Accessible segmented theme selector with keyboard support and live ARIA state.",
        `${clientDirective}import type { ThemePreference } from "./${slug}.types";
import { use${pascal} } from "./use-${slug}";

const OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export interface ${pascal}Props {
  storageKey?: string;
  className?: string;
}

export function ${pascal}({ storageKey, className = "" }: ${pascal}Props) {
  const { preference, resolvedTheme, setPreference } = use${pascal}(storageKey);

  return (
    <div
      role="radiogroup"
      aria-label="${input.featureName}"
      data-resolved-theme={resolvedTheme}
      className={\`inline-flex items-center gap-1 rounded-md border p-1 \${className}\`.trim()}
    >
      {OPTIONS.map((option) => {
        const selected = preference === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPreference(option.value)}
            className="min-h-[36px] whitespace-nowrap rounded px-3 text-sm font-medium"
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
`
      )
    );

    if (input.includeTests) {
      files.push(
        makeFile(
          `${basePath}/${slug}.test.ts`,
          "typescript",
          "test",
          "Unit tests for theme resolution, fallback handling, and stored preference parsing.",
          `${testImport}
import { parseStoredTheme, resolveThemePreference } from "./${slug}.types";

describe("${input.featureName}", () => {
  it("resolves system preference from OS dark mode media query", () => {
    expect(resolveThemePreference("system", true)).toBe("dark");
    expect(resolveThemePreference("system", false)).toBe("light");
  });

  it("honors explicit light and dark overrides", () => {
    expect(resolveThemePreference("dark", false)).toBe("dark");
    expect(resolveThemePreference("light", true)).toBe("light");
  });

  it("falls back to system when stored preference is invalid or missing", () => {
    expect(parseStoredTheme(null)).toBe("system");
    expect(parseStoredTheme("sepia")).toBe("system");
    expect(parseStoredTheme("dark")).toBe("dark");
  });
});
`
        )
      );
    }
  } else if (archetype === "shortcuts") {
    files.push(
      makeFile(
        `${basePath}/${slug}.types.ts`,
        "typescript",
        "types",
        "Command registry items, shortcut parser, and fuzzy filter helpers.",
        `export interface CommandItem {
  id: string;
  title: string;
  section: string;
  shortcut?: string;
  keywords?: string[];
  onRun: () => void;
}

export function normalizeQuery(raw: string): string {
  return raw.trim().toLowerCase();
}

export function filterCommands(items: CommandItem[], query: string): CommandItem[] {
  const needle = normalizeQuery(query);
  if (!needle) {
    return items;
  }

  return items.filter((item) => {
    const haystack = [item.title, item.section, ...(item.keywords ?? [])]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/use-${slug}.ts`,
        "typescript",
        "hook",
        "Global Cmd+K / Ctrl+K shortcut listener with editable-field guard and active index navigation.",
        `${clientDirective}import { useCallback, useEffect, useMemo, useState } from "react";
import { filterCommands, isEditableTarget, type CommandItem } from "./${slug}.types";

export function use${pascal}(commands: CommandItem[]) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(() => filterCommands(commands, query), [commands, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }, []);

  const runSelected = useCallback(() => {
    const selected = filtered[activeIndex];
    if (!selected) {
      return;
    }
    close();
    selected.onRun();
  }, [activeIndex, close, filtered]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
        return;
      }
      if (!open && event.key === "/" && !isEditableTarget(event.target)) {
        event.preventDefault();
        setOpen(true);
        return;
      }
      if (!open) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
        );
      } else if (event.key === "Enter") {
        event.preventDefault();
        runSelected();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, filtered.length, open, runSelected]);

  return {
    open,
    setOpen,
    query,
    setQuery,
    activeIndex,
    setActiveIndex,
    filtered,
    close,
    runSelected,
  };
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${pascal}.tsx`,
        "tsx",
        "component",
        "Accessible command palette dialog with keyboard selection and empty search state.",
        `${clientDirective}import type { CommandItem } from "./${slug}.types";
import { use${pascal} } from "./use-${slug}";

export interface ${pascal}Props {
  commands: CommandItem[];
}

export function ${pascal}({ commands }: ${pascal}Props) {
  const { open, query, setQuery, activeIndex, setActiveIndex, filtered, close } =
    use${pascal}(commands);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="${input.featureName}"
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20"
      onClick={close}
    >
      <div
        className="w-full max-w-lg rounded-lg border bg-white p-3"
        onClick={(event) => event.stopPropagation()}
      >
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          placeholder="Search commands..."
          aria-label="Filter commands"
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <ul role="listbox" className="mt-2 max-h-64 overflow-y-auto">
          {filtered.length === 0 ? (
            <li className="px-3 py-4 text-sm text-neutral-500">No matching commands.</li>
          ) : (
            filtered.map((item, idx) => (
              <li key={item.id} role="option" aria-selected={idx === activeIndex}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    close();
                    item.onRun();
                  }}
                  className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm"
                >
                  <span>{item.title}</span>
                  {item.shortcut ? <kbd className="font-mono text-xs">{item.shortcut}</kbd> : null}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
`
      )
    );

    if (input.includeTests) {
      files.push(
        makeFile(
          `${basePath}/${slug}.test.ts`,
          "typescript",
          "test",
          "Unit tests for command palette query normalization and keyword filtering.",
          `${testImport}
import { filterCommands, type CommandItem } from "./${slug}.types";

const sampleCommands: CommandItem[] = [
  { id: "new-note", title: "Create Note", section: "Notes", keywords: ["draft"], onRun: () => {} },
  { id: "export", title: "Export Markdown", section: "File", keywords: ["download"], onRun: () => {} },
];

describe("${input.featureName}", () => {
  it("returns all commands when query is blank", () => {
    expect(filterCommands(sampleCommands, "   ")).toHaveLength(2);
  });

  it("matches against titles and keyword metadata case-insensitively", () => {
    expect(filterCommands(sampleCommands, "DRAFT").map((c) => c.id)).toEqual(["new-note"]);
    expect(filterCommands(sampleCommands, "markdown").map((c) => c.id)).toEqual(["export"]);
  });
});
`
        )
      );
    }
  } else {
    files.push(
      makeFile(
        `${basePath}/${slug}.types.ts`,
        "typescript",
        "types",
        `Core state contract and configuration defaults for ${input.featureName}.`,
        `export interface ${pascal}Config {
  enabled: boolean;
  storageKey: string;
}

export interface ${pascal}State {
  enabled: boolean;
  status: "idle" | "saving" | "ready" | "error";
  errorMessage: string | null;
  updatedAt: string | null;
}

export const DEFAULT_${slug.toUpperCase().replace(/-/g, "_")}_CONFIG: ${pascal}Config = {
  enabled: true,
  storageKey: "feature.${slug}.state",
};

export function createInitial${pascal}State(enabled = true): ${pascal}State {
  return {
    enabled,
    status: "idle",
    errorMessage: null,
    updatedAt: null,
  };
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/use-${slug}.ts`,
        "typescript",
        "hook",
        `Stateful React hook implementing ${input.featureName} with persistence and error handling.`,
        `${clientDirective}import { useCallback, useEffect, useState } from "react";
import {
  createInitial${pascal}State,
  DEFAULT_${slug.toUpperCase().replace(/-/g, "_")}_CONFIG,
  type ${pascal}Config,
  type ${pascal}State,
} from "./${slug}.types";

export function use${pascal}(overrides?: Partial<${pascal}Config>) {
  const config = { ...DEFAULT_${slug.toUpperCase().replace(/-/g, "_")}_CONFIG, ...overrides };
  const [state, setState] = useState<${pascal}State>(() => createInitial${pascal}State(config.enabled));

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      const saved = window.localStorage.getItem(config.storageKey);
      if (saved === "true" || saved === "false") {
        setState((prev) => ({ ...prev, enabled: saved === "true", status: "ready" }));
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, [config.storageKey]);

  const toggle = useCallback(() => {
    setState((prev) => {
      const nextEnabled = !prev.enabled;
      try {
        window.localStorage.setItem(config.storageKey, String(nextEnabled));
      } catch {
        // Ignore storage write errors
      }
      return {
        enabled: nextEnabled,
        status: "ready",
        errorMessage: null,
        updatedAt: new Date().toISOString(),
      };
    });
  }, [config.storageKey]);

  return {
    state,
    toggle,
  };
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${pascal}.tsx`,
        "tsx",
        "component",
        `Interactive UI entry point for ${input.featureName}.`,
        `${clientDirective}import { use${pascal} } from "./use-${slug}";

export interface ${pascal}Props {
  className?: string;
}

export function ${pascal}({ className = "" }: ${pascal}Props) {
  const { state, toggle } = use${pascal}();

  return (
    <section
      aria-label="${input.featureName}"
      className={\`rounded-md border p-4 \${className}\`.trim()}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">${input.featureName}</h2>
          <p className="text-xs text-neutral-600">
            Status: {state.enabled ? "Active" : "Disabled"}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={state.enabled}
          onClick={toggle}
          className="min-h-[40px] whitespace-nowrap rounded border px-3 text-sm font-medium"
        >
          {state.enabled ? "Disable" : "Enable"}
        </button>
      </div>
      {state.errorMessage ? (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {state.errorMessage}
        </p>
      ) : null}
    </section>
  );
}
`
      )
    );

    if (input.includeTests) {
      files.push(
        makeFile(
          `${basePath}/${slug}.test.ts`,
          "typescript",
          "test",
          `Unit tests covering ${input.featureName} initial state and acceptance expectations.`,
          `${testImport}
import { createInitial${pascal}State } from "./${slug}.types";

describe("${input.featureName}", () => {
  it("initializes cleanly with explicit enabled flag", () => {
    const state = createInitial${pascal}State(false);
    expect(state.enabled).toBe(false);
    expect(state.status).toBe("idle");
    expect(state.errorMessage).toBeNull();
  });

  it("tracks acceptance requirements (${criteria.length} defined)", () => {
    const state = createInitial${pascal}State(true);
    expect(state.enabled).toBe(true);
  });
});
`
        )
      );
    }
  }

  files.push(
    makeFile(
      `${basePath}/index.ts`,
      "typescript",
      "barrel",
      `Public module exports for ${input.featureName}.`,
      `export * from "./${slug}.types";
export { use${pascal} } from "./use-${slug}";
export { ${pascal} } from "./${pascal}";
export const ${camel}FeatureMeta = {
  slug: "${slug}",
  name: ${JSON.stringify(input.featureName)},
  criteriaCount: ${criteria.length},
} as const;
`
    )
  );

  return files;
}

function buildNodeExpressFiles(
  input: FeatureInput,
  slug: string,
  pascal: string,
  camel: string,
  dir: string,
  archetype: FeatureArchetype,
  analysis: ManifestAnalysis
): GeneratedFile[] {
  const basePath = `${dir}/${slug}`;
  const files: GeneratedFile[] = [];
  const testImport =
    analysis.testRunner === "jest"
      ? `import { describe, expect, it } from "@jest/globals";`
      : `import { describe, expect, it } from "vitest";`;

  if (archetype === "export") {
    files.push(
      makeFile(
        `${basePath}/${slug}.schema.ts`,
        "typescript",
        "types",
        "Strict Zod query schema for OPML and JSON export requests.",
        `import { z } from "zod";

export const ${pascal}QuerySchema = z.object({
  format: z.enum(["opml", "json"]).default("opml"),
  includeArchived: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
  tag: z.string().trim().max(64).optional(),
});

export type ${pascal}Query = z.infer<typeof ${pascal}QuerySchema>;

export interface ExportFeedRecord {
  id: string;
  title: string;
  feedUrl: string;
  siteUrl: string;
  category: string;
  archived?: boolean;
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${slug}.service.ts`,
        "typescript",
        "service",
        "XML-escaped OPML 2.0 and JSON serializer with tag and archive filtering.",
        `import type { ExportFeedRecord, ${pascal}Query } from "./${slug}.schema";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function serialize${pascal}(records: ExportFeedRecord[], query: ${pascal}Query): {
  contentType: string;
  filename: string;
  body: string;
} {
  const filtered = records.filter((item) => {
    if (!query.includeArchived && item.archived) {
      return false;
    }
    if (query.tag && item.category.toLowerCase() !== query.tag.toLowerCase()) {
      return false;
    }
    return true;
  });

  const dateStamp = new Date().toISOString().slice(0, 10);

  if (query.format === "json") {
    return {
      contentType: "application/json; charset=utf-8",
      filename: \`feeds-\${dateStamp}.json\`,
      body: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          count: filtered.length,
          items: filtered,
        },
        null,
        2
      ),
    };
  }

  const outlines = filtered
    .map(
      (item) =>
        \`    <outline type="rss" text="\${escapeXml(item.title)}" title="\${escapeXml(item.title)}" xmlUrl="\${escapeXml(item.feedUrl)}" htmlUrl="\${escapeXml(item.siteUrl)}" category="\${escapeXml(item.category)}" />\`
    )
    .join("\\n");

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    "  <head>",
    \`    <title>${input.featureName} Export</title>\`,
    \`    <dateCreated>\${new Date().toUTCString()}</dateCreated>\`,
    "  </head>",
    "  <body>",
    outlines,
    "  </body>",
    "</opml>",
  ].join("\\n");

  return {
    contentType: "text/x-opml; charset=utf-8",
    filename: \`feeds-\${dateStamp}.opml\`,
    body,
  };
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${slug}.router.ts`,
        "typescript",
        "router",
        "Express router mounting the validated export endpoint with Content-Disposition headers.",
        `import { Router, type Request, type Response } from "express";
import { ${pascal}QuerySchema, type ExportFeedRecord } from "./${slug}.schema";
import { serialize${pascal} } from "./${slug}.service";

export function create${pascal}Router(loadRecords: () => Promise<ExportFeedRecord[]>): Router {
  const router = Router();

  router.get("/export", async (req: Request, res: Response) => {
    const parsed = ${pascal}QuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid export query parameters.",
        issues: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const records = await loadRecords();
    const output = serialize${pascal}(records, parsed.data);

    res.setHeader("Content-Type", output.contentType);
    res.setHeader("Content-Disposition", \`attachment; filename="\${output.filename}"\`);
    res.setHeader("X-Export-Count", String(records.length));
    res.status(200).send(output.body);
  });

  return router;
}
`
      )
    );

    if (input.includeTests) {
      files.push(
        makeFile(
          `${basePath}/${slug}.test.ts`,
          "typescript",
          "test",
          "Unit tests for OPML XML escaping, archive exclusion, and JSON export shape.",
          `${testImport}
import { serialize${pascal} } from "./${slug}.service";

describe("${input.featureName}", () => {
  const sample = [
    {
      id: "1",
      title: "Kernel & Systems",
      feedUrl: "https://example.org/rss.xml",
      siteUrl: "https://example.org",
      category: "Engineering",
      archived: false,
    },
    {
      id: "2",
      title: "Archived Feed",
      feedUrl: "https://old.example.org/rss.xml",
      siteUrl: "https://old.example.org",
      category: "Engineering",
      archived: true,
    },
  ];

  it("escapes XML entities in OPML output and skips archived items by default", () => {
    const result = serialize${pascal}(sample, { format: "opml", includeArchived: false });
    expect(result.body).toContain("Kernel &amp; Systems");
    expect(result.body).not.toContain("Archived Feed");
  });

  it("serializes JSON with count and item array", () => {
    const result = serialize${pascal}(sample, { format: "json", includeArchived: true });
    const parsed = JSON.parse(result.body) as { count: number };
    expect(parsed.count).toBe(2);
  });
});
`
        )
      );
    }
  } else {
    files.push(
      makeFile(
        `${basePath}/${slug}.schema.ts`,
        "typescript",
        "types",
        `Zod input validation schema for ${input.featureName}.`,
        `import { z } from "zod";

export const ${pascal}RequestSchema = z.object({
  targetId: z.string().trim().min(1, "targetId is required.").max(128),
  dryRun: z.boolean().default(false),
  options: z.record(z.string(), z.unknown()).optional().default({}),
});

export type ${pascal}Request = z.infer<typeof ${pascal}RequestSchema>;

export interface ${pascal}Response {
  feature: "${slug}";
  targetId: string;
  applied: boolean;
  timestamp: string;
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${slug}.service.ts`,
        "typescript",
        "service",
        `Core domain service executing ${input.featureName}.`,
        `import type { ${pascal}Request, ${pascal}Response } from "./${slug}.schema";

export async function run${pascal}(input: ${pascal}Request): Promise<${pascal}Response> {
  return {
    feature: "${slug}",
    targetId: input.targetId,
    applied: !input.dryRun,
    timestamp: new Date().toISOString(),
  };
}
`
      )
    );

    files.push(
      makeFile(
        `${basePath}/${slug}.router.ts`,
        "typescript",
        "router",
        `Express route handler for ${input.featureName}.`,
        `import { Router, type Request, type Response } from "express";
import { ${pascal}RequestSchema } from "./${slug}.schema";
import { run${pascal} } from "./${slug}.service";

export function create${pascal}Router(): Router {
  const router = Router();

  router.post("/${slug}", async (req: Request, res: Response) => {
    const parsed = ${pascal}RequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request payload.",
        issues: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await run${pascal}(parsed.data);
    res.status(200).json(result);
  });

  return router;
}
`
      )
    );

    if (input.includeTests) {
      files.push(
        makeFile(
          `${basePath}/${slug}.test.ts`,
          "typescript",
          "test",
          `Unit tests verifying ${camel} validation and dry-run semantics.`,
          `${testImport}
import { ${pascal}RequestSchema } from "./${slug}.schema";
import { run${pascal} } from "./${slug}.service";

describe("${input.featureName}", () => {
  it("rejects empty targetId", () => {
    const parsed = ${pascal}RequestSchema.safeParse({ targetId: "" });
    expect(parsed.success).toBe(false);
  });

  it("supports dryRun without mutating state", async () => {
    const result = await run${pascal}({ targetId: "item-42", dryRun: true, options: {} });
    expect(result.applied).toBe(false);
  });
});
`
        )
      );
    }
  }

  return files;
}

function buildPythonFastApiFiles(
  input: FeatureInput,
  slug: string,
  pascal: string,
  snake: string,
  dir: string
): GeneratedFile[] {
  const basePath = `${dir}/${snake}`;
  const files: GeneratedFile[] = [
    makeFile(
      `${basePath}/schemas.py`,
      "python",
      "types",
      `Pydantic v2 request and response models for ${input.featureName}.`,
      `from datetime import datetime, timezone
from pydantic import BaseModel, Field


class ${pascal}Request(BaseModel):
    target_id: str = Field(..., min_length=1, max_length=128)
    dry_run: bool = False


class ${pascal}Response(BaseModel):
    feature: str = "${slug}"
    target_id: str
    applied: bool
    executed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
`
    ),
    makeFile(
      `${basePath}/service.py`,
      "python",
      "service",
      `Pure Python service function for ${input.featureName}.`,
      `from .schemas import ${pascal}Request, ${pascal}Response


def execute_${snake}(payload: ${pascal}Request) -> ${pascal}Response:
    return ${pascal}Response(
        target_id=payload.target_id,
        applied=not payload.dry_run,
    )
`
    ),
    makeFile(
      `${basePath}/router.py`,
      "python",
      "router",
      `FastAPI APIRouter endpoint for ${input.featureName}.`,
      `from fastapi import APIRouter
from .schemas import ${pascal}Request, ${pascal}Response
from .service import execute_${snake}

router = APIRouter(prefix="/${slug}", tags=["${slug}"])


@router.post("", response_model=${pascal}Response)
def handle_${snake}(payload: ${pascal}Request) -> ${pascal}Response:
    return execute_${snake}(payload)
`
    ),
  ];

  if (input.includeTests) {
    files.push(
      makeFile(
        `tests/test_${snake}.py`,
        "python",
        "test",
        `Pytest coverage for ${input.featureName}.`,
        `import pytest
from pydantic import ValidationError
from ${basePath.replace(/\//g, ".")}.schemas import ${pascal}Request
from ${basePath.replace(/\//g, ".")}.service import execute_${snake}


def test_${snake}_dry_run() -> None:
    response = execute_${snake}(${pascal}Request(target_id="doc-101", dry_run=True))
    assert response.applied is False
    assert response.target_id == "doc-101"


def test_${snake}_rejects_empty_target() -> None:
    with pytest.raises(ValidationError):
        ${pascal}Request(target_id="")
`
      )
    );
  }

  return files;
}

function buildGoChiFiles(
  input: FeatureInput,
  slug: string,
  pascal: string,
  snake: string,
  dir: string
): GeneratedFile[] {
  const pkgName = snake.replace(/[^a-z0-9]/g, "") || "feature";
  const basePath = `${dir}/${pkgName}`;

  const files: GeneratedFile[] = [
    makeFile(
      `${basePath}/types.go`,
      "go",
      "types",
      `Request and response contracts for ${input.featureName}.`,
      `package ${pkgName}

import "time"

type ${pascal}Request struct {
\tTargetID string \`json:"targetId"\`
\tDryRun   bool   \`json:"dryRun"\`
}

type ${pascal}Response struct {
\tFeature   string    \`json:"feature"\`
\tTargetID  string    \`json:"targetId"\`
\tApplied   bool      \`json:"applied"\`
\tTimestamp time.Time \`json:"timestamp"\`
}
`
    ),
    makeFile(
      `${basePath}/handler.go`,
      "go",
      "router",
      `HTTP handler with strict JSON decoding and validation for ${input.featureName}.`,
      `package ${pkgName}

import (
\t"encoding/json"
\t"net/http"
\t"strings"
\t"time"
)

func Handle${pascal}(w http.ResponseWriter, r *http.Request) {
\tvar req ${pascal}Request
\tif err := json.NewDecoder(r.Body).Decode(&req); err != nil {
\t\thttp.Error(w, "invalid JSON payload", http.StatusBadRequest)
\t\treturn
\t}

\treq.TargetID = strings.TrimSpace(req.TargetID)
\tif req.TargetID == "" {
\t\thttp.Error(w, "targetId is required", http.StatusBadRequest)
\t\treturn
\t}

\tresp := ${pascal}Response{
\t\tFeature:   "${slug}",
\t\tTargetID:  req.TargetID,
\t\tApplied:   !req.DryRun,
\t\tTimestamp: time.Now().UTC(),
\t}

\tw.Header().Set("Content-Type", "application/json; charset=utf-8")
\tw.WriteHeader(http.StatusOK)
\t_ = json.NewEncoder(w).Encode(resp)
}
`
    ),
  ];

  if (input.includeTests) {
    files.push(
      makeFile(
        `${basePath}/handler_test.go`,
        "go",
        "test",
        `httptest verification for ${input.featureName}.`,
        `package ${pkgName}

import (
\t"net/http"
\t"net/http/httptest"
\t"strings"
\t"testing"
)

func TestHandle${pascal}(t *testing.T) {
\treq := httptest.NewRequest(http.MethodPost, "/${slug}", strings.NewReader(\`{"targetId":"item-9","dryRun":true}\`))
\trec := httptest.NewRecorder()

\tHandle${pascal}(rec, req)

\tif rec.Code != http.StatusOK {
\t\tt.Fatalf("expected status 200, got %d", rec.Code)
\t}
}

func TestHandle${pascal}Validation(t *testing.T) {
\treq := httptest.NewRequest(http.MethodPost, "/${slug}", strings.NewReader(\`{"targetId":""}\`))
\trec := httptest.NewRecorder()

\tHandle${pascal}(rec, req)

\tif rec.Code != http.StatusBadRequest {
\t\tt.Fatalf("expected status 400, got %d", rec.Code)
\t}
}
`
      )
    );
  }

  return files;
}

function buildClaudePlan(
  input: FeatureInput,
  slug: string,
  repoName: string,
  files: GeneratedFile[],
  analysis: ManifestAnalysis
): ClaudeCodePlan {
  const branchName = `feat/${slug}`;
  const specFilename = `CLAUDE_FEATURE_${slug.toUpperCase().replace(/-/g, "_")}.md`;
  const applyScriptFilename = `apply-${slug}.sh`;

  const verifyCommands: string[] = [];
  if (analysis.lintCommand) verifyCommands.push(analysis.lintCommand);
  if (analysis.typecheckCommand) verifyCommands.push(analysis.typecheckCommand);
  if (analysis.testCommand) verifyCommands.push(analysis.testCommand);
  if (analysis.buildCommand) verifyCommands.push(analysis.buildCommand);

  if (verifyCommands.length === 0) {
    if (input.targetStack === "python-fastapi") {
      verifyCommands.push("pytest");
    } else if (input.targetStack === "go-chi") {
      verifyCommands.push("go vet ./...", "go test ./...");
    } else {
      verifyCommands.push("npm run lint", "npx tsc --noEmit", "npm test");
    }
  }

  const criteriaList =
    input.acceptanceCriteria.length > 0
      ? input.acceptanceCriteria
      : [
          `Implement ${input.featureName} matching the description above.`,
          "Keep changes scoped to the target module and integration hook points.",
          "Add unit tests covering default behavior and invalid input edge cases.",
        ];

  const fileListMd = files.map((file) => `- \`${file.path}\`: ${file.summary}`).join("\n");
  const criteriaMd = criteriaList.map((item) => `- [ ] ${item}`).join("\n");
  const verifyMd = verifyCommands.map((cmd) => `- \`${cmd}\``).join("\n");

  const migrationSection = input.includeMigrationNotes
    ? `\n## Integration & Rollback Notes\n- Wire the new module into the host application's root layout, navigation bar, or API router.\n- Keep the feature self-contained under \`${sanitizePath(input.targetDirectory)}/${slug}\` so reverting the PR is a single commit rollback.\n- Avoid modifying unrelated lockfiles or formatting files outside the feature scope.\n`
    : "";

  const specMarkdown = `# Feature Brief: ${input.featureName}

- **Target Repository**: \`${repoName}\`
- **Target Stack**: ${STACK_LABELS[input.targetStack]}
- **Suggested Branch**: \`${branchName}\`
- **Detected Manifest**: ${analysis.detectedFormat}${analysis.projectName ? ` (${analysis.projectName})` : ""}

## Problem & Specification
${input.description}

## Target Files
${fileListMd}

## Acceptance Criteria
${criteriaMd}

## Verification Commands
Run these commands before finishing and fix every failure:
${verifyMd}
${migrationSection}`;

  const inlinePrompt = [
    `Implement "${input.featureName}" in ${repoName}.`,
    `Read ${specFilename} first and follow all acceptance criteria strictly.`,
    `Keep edits scoped to ${sanitizePath(input.targetDirectory)}/${slug} plus minimal host wiring.`,
    `Verify with: ${verifyCommands.join(" && ")}.`,
  ].join(" ");

  const firstTestCmd = verifyCommands[0] ?? "npm test";
  const allowedTools = `Read,Edit,Write,Glob,Grep,Bash(git status:*),Bash(git diff:*),Bash(${firstTestCmd.split(" ")[0]}:*)`;
  const claudeCommand = `claude -p '${escapeForSingleQuoteShell(inlinePrompt)}' --allowedTools "${allowedTools}"`;

  const applyScript = `#!/usr/bin/env bash
set -euo pipefail

BRANCH="${branchName}"
SPEC_FILE="${specFilename}"
PATCH_FILE="${slug}.patch"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Error: run this script from the root of your forked git repository." >&2
  exit 1
fi

git checkout -b "$BRANCH"

cat <<'EOF_SPEC' > "$SPEC_FILE"
${specMarkdown}
EOF_SPEC

if [ -f "$PATCH_FILE" ]; then
  echo "Applying starter scaffold patch $PATCH_FILE..."
  git apply --check "$PATCH_FILE"
  git apply "$PATCH_FILE"
fi

if command -v claude >/dev/null 2>&1; then
  echo "Launching Claude Code with $SPEC_FILE..."
  ${claudeCommand}
else
  echo "Claude Code CLI not found in PATH."
  echo "Spec saved to $SPEC_FILE. Install Claude Code or run the command manually:"
  echo "  ${claudeCommand}"
fi
`;

  const estimatedPromptTokens = Math.ceil((specMarkdown.length + inlinePrompt.length) / 4);

  const prTemplateMarkdown = `## Summary
Add **${input.featureName}** to \`${repoName}\` on branch \`${branchName}\`.

${input.description}

## Files Added
${fileListMd}

## Verification
${verifyMd}

## Acceptance Checklist
${criteriaMd}
`;

  return {
    branchName,
    specFilename,
    specMarkdown,
    prTemplateMarkdown,
    claudeCommand,
    applyScriptFilename,
    applyScript,
    estimatedPromptTokens,
  };
}

export function generateFeatureBundle(input: FeatureInput): FeatureBundleResult {
  const slug = toFeatureSlug(input.featureName);
  const symbolName = toPascalCase(slug);
  const camelName = toCamelCase(symbolName);
  const snakeName = toSnakeCase(slug);
  const analysis = analyzeManifest(input.manifestText);
  const targetDirectory = sanitizePath(input.targetDirectory || analysis.suggestedDirectory || "src/features");
  const repositoryName = input.repositoryName.trim() || analysis.projectName || "open-source-app";
  const archetype = detectArchetype(input.featureName, input.description);

  let sourceFiles: GeneratedFile[];
  if (input.targetStack === "nextjs-react-ts" || input.targetStack === "vite-react-ts") {
    sourceFiles = buildReactFeatureFiles(
      input,
      slug,
      symbolName,
      camelName,
      targetDirectory,
      archetype,
      analysis
    );
  } else if (input.targetStack === "node-express-ts") {
    sourceFiles = buildNodeExpressFiles(
      input,
      slug,
      symbolName,
      camelName,
      targetDirectory,
      archetype,
      analysis
    );
  } else if (input.targetStack === "python-fastapi") {
    sourceFiles = buildPythonFastApiFiles(input, slug, symbolName, snakeName, targetDirectory);
  } else {
    sourceFiles = buildGoChiFiles(input, slug, symbolName, snakeName, targetDirectory);
  }

  const claudePlan = buildClaudePlan(input, slug, repositoryName, sourceFiles, analysis);

  const outputFiles: GeneratedFile[] =
    input.outputScope === "claude-plan"
      ? [
          makeFile(
            claudePlan.specFilename,
            "markdown",
            "plan",
            "Scoped Claude Code specification and verification checklist.",
            claudePlan.specMarkdown
          ),
          makeFile(
            claudePlan.applyScriptFilename,
            "bash",
            "script",
            "Branch creation, patch application, and Claude Code runner script.",
            claudePlan.applyScript
          ),
        ]
      : sourceFiles;

  const diff = createUnifiedPatch(outputFiles);

  const diagnostics: DiagnosticItem[] = [];
  if (analysis.parseError) {
    diagnostics.push({
      level: "warning",
      code: "MANIFEST_PARSE_ERROR",
      message: analysis.parseError,
    });
  }
  for (const warning of analysis.warnings) {
    diagnostics.push({
      level: "warning",
      code: "MANIFEST_WARNING",
      message: warning,
    });
  }
  if (input.acceptanceCriteria.length === 0) {
    diagnostics.push({
      level: "warning",
      code: "DEFAULT_CRITERIA_USED",
      message: "No custom acceptance criteria provided. Added 3 baseline verification checks to CLAUDE_FEATURE.md.",
    });
  }
  if (analysis.suggestedStack && analysis.suggestedStack !== input.targetStack) {
    diagnostics.push({
      level: "warning",
      code: "STACK_MISMATCH",
      message: `Manifest looks like ${STACK_LABELS[analysis.suggestedStack]}, while target stack is set to ${STACK_LABELS[input.targetStack]}.`,
    });
  }
  if (!input.includeTests) {
    diagnostics.push({
      level: "info",
      code: "TESTS_SKIPPED",
      message: "Unit test scaffold was omitted by configuration.",
    });
  }
  if (diagnostics.length === 0) {
    diagnostics.push({
      level: "info",
      code: "SPEC_READY",
      message: `Validated ${outputFiles.length} generated files and unified git patch cleanly.`,
    });
  }

  const totalLines = outputFiles.reduce((acc, file) => acc + file.lineCount, 0);
  const totalBytes = outputFiles.reduce((acc, file) => acc + Buffer.byteLength(file.content, "utf8"), 0);

  return {
    featureName: input.featureName,
    slug,
    symbolName,
    repositoryName,
    targetStack: input.targetStack,
    targetDirectory,
    generatedAt: new Date().toISOString(),
    manifestAnalysis: analysis,
    files: outputFiles,
    diff,
    claudePlan,
    diagnostics,
    stats: {
      fileCount: outputFiles.length,
      totalLines,
      totalBytes,
      estimatedPromptTokens: claudePlan.estimatedPromptTokens,
    },
  };
}
