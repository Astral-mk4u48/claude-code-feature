"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  IconCode,
  IconKeyboard,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import type { FeatureBundleResult } from "@/lib/codegen";
import type { ManifestAnalysis } from "@/lib/manifest-analyzer";
import { STARTER_PRESETS } from "@/lib/presets";
import {
  OUTPUT_SCOPES,
  OUTPUT_SCOPE_LABELS,
  STACK_LABELS,
  TARGET_STACKS,
  type ExportFormat,
  type FeatureInput,
  type OutputScope,
  type TargetStack,
} from "@/lib/schemas";
import { BrandMark } from "./BrandMark";
import { OutputWorkbench, type OutputTab } from "./OutputWorkbench";
import { ShortcutsModal } from "./ShortcutsModal";

interface FeatureDraftItem {
  id: string;
  spec: FeatureInput;
  bundle: FeatureBundleResult | null;
}

interface FeatureWorkbenchProps {
  initialBundle: FeatureBundleResult;
}

function createBlankSpec(): FeatureInput {
  return {
    featureName: "",
    repositoryName: "",
    targetStack: "nextjs-react-ts",
    targetDirectory: "src/features",
    description: "",
    acceptanceCriteria: [],
    manifestText: "",
    outputScope: "full-bundle",
    includeTests: true,
    includeMigrationNotes: true,
  };
}

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}

export function FeatureWorkbench({ initialBundle }: FeatureWorkbenchProps) {
  const firstPreset = STARTER_PRESETS[0]!;
  const [drafts, setDrafts] = useState<FeatureDraftItem[]>([
    {
      id: "draft-1",
      spec: firstPreset.spec,
      bundle: initialBundle,
    },
  ]);
  const [activeDraftId, setActiveDraftId] = useState<string>("draft-1");
  const [criteriaText, setCriteriaText] = useState<string>(
    firstPreset.spec.acceptanceCriteria.join("\n")
  );
  const [activeTab, setActiveTab] = useState<OutputTab>("files");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [manifestNotice, setManifestNotice] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const featureNameInputRef = useRef<HTMLInputElement>(null);
  const draftCounterRef = useRef(2);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerShake = useCallback(() => {
    setIsShaking(false);
    requestAnimationFrame(() => {
      setIsShaking(true);
      if (shakeTimerRef.current) {
        clearTimeout(shakeTimerRef.current);
      }
      shakeTimerRef.current = setTimeout(() => setIsShaking(false), 220);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) {
        clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const activeDraft = drafts.find((item) => item.id === activeDraftId) ?? drafts[0]!;
  const spec = activeDraft.spec;

  const updateActiveSpec = useCallback(
    (updater: (prev: FeatureInput) => FeatureInput) => {
      setDrafts((prev) =>
        prev.map((item) =>
          item.id === activeDraft.id ? { ...item, spec: updater(item.spec) } : item
        )
      );
    },
    [activeDraft.id]
  );

  const handleSelectDraft = useCallback((draft: FeatureDraftItem) => {
    setActiveDraftId(draft.id);
    setCriteriaText(draft.spec.acceptanceCriteria.join("\n"));
    setFieldErrors({});
    setGlobalError(null);
    setManifestNotice(null);
  }, []);

  const handleAddFeature = useCallback(() => {
    const nextId = `draft-${draftCounterRef.current++}`;
    const nextDraft: FeatureDraftItem = {
      id: nextId,
      spec: createBlankSpec(),
      bundle: null,
    };
    setDrafts((prev) => [...prev, nextDraft]);
    setActiveDraftId(nextId);
    setCriteriaText("");
    setFieldErrors({});
    setGlobalError(null);
    setManifestNotice(null);
    setStatusMessage("Added a new feature draft. Enter the feature name and description to generate code.");
    requestAnimationFrame(() => {
      featureNameInputRef.current?.focus();
    });
  }, []);

  const handleRemoveDraft = useCallback(
    (idToRemove: string) => {
      setDrafts((prev) => {
        if (prev.length <= 1) {
          const resetDraft: FeatureDraftItem = {
            id: idToRemove,
            spec: createBlankSpec(),
            bundle: null,
          };
          setCriteriaText("");
          return [resetDraft];
        }
        const remaining = prev.filter((item) => item.id !== idToRemove);
        if (activeDraftId === idToRemove && remaining[0]) {
          setActiveDraftId(remaining[0].id);
          setCriteriaText(remaining[0].spec.acceptanceCriteria.join("\n"));
        }
        return remaining;
      });
      setFieldErrors({});
      setGlobalError(null);
    },
    [activeDraftId]
  );

  const buildPayloadFromDraft = useCallback(
    (sourceSpec: FeatureInput, rawCriteria: string): FeatureInput => {
      const parsedCriteria = rawCriteria
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-*]\s*/, "").trim())
        .filter(Boolean);

      return {
        ...sourceSpec,
        acceptanceCriteria: parsedCriteria,
      };
    },
    []
  );

  const runGenerate = useCallback(
    async (overrideSpec?: FeatureInput, overrideCriteria?: string, targetDraftId?: string) => {
      const targetId = targetDraftId ?? activeDraft.id;
      const payload = buildPayloadFromDraft(
        overrideSpec ?? spec,
        overrideCriteria ?? criteriaText
      );

      setIsGenerating(true);
      setFieldErrors({});
      setGlobalError(null);
      setStatusMessage(null);

      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = (await response.json()) as FeatureBundleResult & {
          error?: string;
          fieldErrors?: Record<string, string[]>;
        };

        if (!response.ok) {
          setFieldErrors(data.fieldErrors ?? {});
          setGlobalError(data.error ?? "Unable to generate feature code. Check the form inputs.");
          triggerShake();
          return;
        }

        setDrafts((prev) =>
          prev.map((item) =>
            item.id === targetId ? { ...item, spec: payload, bundle: data } : item
          )
        );
        setStatusMessage(
          `Generated ${data.stats.fileCount} files and unified patch for ${data.featureName}.`
        );
      } catch {
        setGlobalError("Network request failed while calling /api/generate. Try again.");
        triggerShake();
      } finally {
        setIsGenerating(false);
      }
    },
    [activeDraft.id, buildPayloadFromDraft, criteriaText, spec, triggerShake]
  );

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const found = STARTER_PRESETS.find((preset) => preset.id === presetId);
      if (!found) return;
      const nextCriteria = found.spec.acceptanceCriteria.join("\n");
      setCriteriaText(nextCriteria);
      setManifestNotice(null);
      setDrafts((prev) =>
        prev.map((item) =>
          item.id === activeDraft.id ? { ...item, spec: found.spec } : item
        )
      );
      void runGenerate(found.spec, nextCriteria, activeDraft.id);
    },
    [activeDraft.id, runGenerate]
  );

  const handleAnalyzeManifest = useCallback(async () => {
    if (!spec.manifestText.trim()) {
      setManifestNotice("Paste a package.json, pyproject.toml, go.mod, or directory tree first.");
      return;
    }

    setIsAnalyzing(true);
    setManifestNotice(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manifestText: spec.manifestText }),
      });
      const data = (await response.json()) as ManifestAnalysis & { error?: string };
      if (!response.ok) {
        setManifestNotice(data.error ?? "Could not analyze manifest.");
        return;
      }

      if (data.parseError) {
        setManifestNotice(data.parseError);
        return;
      }

      updateActiveSpec((prev) => ({
        ...prev,
        targetStack: data.suggestedStack ?? prev.targetStack,
        targetDirectory: data.suggestedDirectory ?? prev.targetDirectory,
        repositoryName: prev.repositoryName || data.projectName || "",
      }));

      const detectedParts = [
        `Detected ${data.detectedFormat}`,
        data.suggestedStack ? `stack: ${STACK_LABELS[data.suggestedStack]}` : null,
        data.testCommand ? `tests: ${data.testCommand}` : null,
      ].filter(Boolean);

      setManifestNotice(detectedParts.join(" | "));
    } catch {
      setManifestNotice("Failed to reach /api/analyze.");
    } finally {
      setIsAnalyzing(false);
    }
  }, [spec.manifestText, updateActiveSpec]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      const payload = buildPayloadFromDraft(spec, criteriaText);
      setIsExporting(true);
      setGlobalError(null);
      try {
        const response = await fetch("/api/export", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ format, spec: payload }),
        });

        if (!response.ok) {
          const err = (await response.json()) as { error?: string };
          setGlobalError(err.error ?? "Export failed.");
          return;
        }

        const disposition = response.headers.get("content-disposition") ?? "";
        const match = disposition.match(/filename="([^"]+)"/);
        const filename = match?.[1] ?? `claude-feature.${format}`;
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        setStatusMessage(`Downloaded ${filename}.`);
      } catch {
        setGlobalError("Export download failed. Please retry.");
      } finally {
        setIsExporting(false);
      }
    },
    [buildPayloadFromDraft, criteriaText, spec]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void runGenerate();
        return;
      }

      if (event.altKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        handleAddFeature();
        return;
      }

      if (isTypingElement(event.target)) {
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (event.key === "1") {
        setActiveTab("files");
      } else if (event.key === "2") {
        setActiveTab("diff");
      } else if (event.key === "3") {
        setActiveTab("claude");
      } else if (event.key === "4") {
        setActiveTab("diagnostics");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAddFeature, runGenerate]);

  const nameError = fieldErrors.featureName?.[0];
  const descriptionError = fieldErrors.description?.[0];
  const repoError = fieldErrors.repositoryName?.[0];
  const dirError = fieldErrors.targetDirectory?.[0];
  const criteriaError = fieldErrors.acceptanceCriteria?.[0];

  return (
    <div className="flex min-h-[100svh] flex-col bg-canvas text-ink">
      {/* Compact top utility bar */}
      <header className="sticky top-0 z-20 border-b border-rule bg-surface">
        <div className="mx-auto flex min-h-[56px] w-full max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark className="h-7 w-7 shrink-0 text-accent" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-[-0.01em] text-ink sm:text-base">
                Claude Code Feature Enhancer
              </h1>
              <p className="hidden text-xs text-ink-muted md:block">
                Scope a missing open-source feature into typed code, unified git diffs, and claude -p plans
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Open keyboard shortcuts"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-rule bg-surface px-3 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors duration-150 ease-out hover:border-rule-strong hover:bg-well hover:text-ink"
            >
              <IconKeyboard size={16} stroke={1.5} />
              <span className="hidden sm:inline">Shortcuts</span>
              <kbd className="rounded-xs border border-rule bg-well px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                ?
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleAddFeature}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm bg-accent px-4 text-sm font-medium whitespace-nowrap text-accent-ink transition-colors duration-150 ease-out hover:bg-accent-hover"
            >
              <IconPlus size={16} stroke={1.5} />
              <span>Add Feature</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main split workbench immediately above the fold */}
      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
        {/* Feature queue strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2" role="list" aria-label="Feature queue">
            {drafts.map((item, idx) => {
              const isSelected = item.id === activeDraft.id;
              const label = item.spec.featureName.trim() || `Untitled Feature ${idx + 1}`;
              return (
                <div
                  key={item.id}
                  role="listitem"
                  className={`inline-flex min-h-[40px] items-center rounded-sm border transition-colors duration-150 ease-out ${
                    isSelected
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-rule bg-surface text-ink-secondary hover:bg-well"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectDraft(item)}
                    className="min-h-[40px] max-w-[200px] truncate px-3 text-sm font-medium whitespace-nowrap"
                  >
                    {label}
                  </button>
                  {drafts.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveDraft(item.id)}
                      aria-label={`Remove ${label}`}
                      className="inline-flex h-10 w-10 items-center justify-center border-l border-rule/70 text-ink-muted transition-colors duration-150 ease-out hover:text-danger"
                    >
                      <IconTrash size={14} stroke={1.5} />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {statusMessage ? (
            <p role="status" aria-live="polite" className="text-xs text-ink-muted">
              {statusMessage}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left column: Feature specification composer */}
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void runGenerate();
            }}
            className="flex min-w-0 flex-col gap-4 rounded-lg border border-rule bg-surface p-4 sm:p-6 lg:col-span-5"
          >
            {/* Starter presets */}
            <div className="space-y-2 border-b border-rule pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">Starter Presets</span>
                <span className="text-xs text-ink-muted">Load realistic open-source specs</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {STARTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset.id)}
                    title={preset.summary}
                    className="inline-flex min-h-[40px] items-center rounded-sm border border-rule bg-canvas px-3 text-xs font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-accent hover:bg-accent-soft hover:text-accent"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Feature Name */}
            <div className="space-y-1.5">
              <label htmlFor="feature-name" className="block text-sm font-medium text-ink">
                Feature Name <span className="text-danger">*</span>
              </label>
              <input
                ref={featureNameInputRef}
                id="feature-name"
                name="featureName"
                type="text"
                value={spec.featureName}
                onChange={(event) => {
                  const value = event.target.value;
                  updateActiveSpec((prev) => ({ ...prev, featureName: value }));
                  if (nameError) {
                    setFieldErrors((prev) => ({ ...prev, featureName: [] }));
                  }
                }}
                placeholder="e.g. Dark Mode Theme Toggle"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "feature-name-error" : undefined}
                className={`min-h-[42px] w-full rounded-sm border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted/70 transition-colors duration-150 ease-out ${
                  nameError
                    ? `${isShaking ? "animate-field-shake " : ""}border-danger bg-danger-bg/40`
                    : "border-rule hover:border-rule-strong"
                }`}
              />
              {nameError ? (
                <p id="feature-name-error" role="alert" className="text-xs text-danger">
                  {nameError}
                </p>
              ) : null}
            </div>

            {/* Feature Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="feature-description" className="block text-sm font-medium text-ink">
                  Feature Description <span className="text-danger">*</span>
                </label>
                <span className="font-mono text-xs text-ink-muted">
                  {spec.description.length}/2000
                </span>
              </div>
              <textarea
                id="feature-description"
                name="description"
                rows={4}
                value={spec.description}
                onChange={(event) => {
                  const value = event.target.value;
                  updateActiveSpec((prev) => ({ ...prev, description: value }));
                  if (descriptionError) {
                    setFieldErrors((prev) => ({ ...prev, description: [] }));
                  }
                }}
                placeholder="Describe the missing behavior, persistence rules, UI or API contract, and edge cases to handle."
                aria-invalid={Boolean(descriptionError)}
                aria-describedby={descriptionError ? "feature-description-error" : undefined}
                className={`w-full rounded-sm border bg-surface p-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 transition-colors duration-150 ease-out ${
                  descriptionError
                    ? `${isShaking ? "animate-field-shake " : ""}border-danger bg-danger-bg/40`
                    : "border-rule hover:border-rule-strong"
                }`}
              />
              {descriptionError ? (
                <p id="feature-description-error" role="alert" className="text-xs text-danger">
                  {descriptionError}
                </p>
              ) : null}
            </div>

            {/* Stack & Target Repo */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="target-stack" className="block text-sm font-medium text-ink">
                  Target Stack
                </label>
                <select
                  id="target-stack"
                  value={spec.targetStack}
                  onChange={(event) =>
                    updateActiveSpec((prev) => ({
                      ...prev,
                      targetStack: event.target.value as TargetStack,
                    }))
                  }
                  className="min-h-[42px] w-full rounded-sm border border-rule bg-surface px-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-rule-strong"
                >
                  {TARGET_STACKS.map((stack) => (
                    <option key={stack} value={stack}>
                      {STACK_LABELS[stack]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="output-scope" className="block text-sm font-medium text-ink">
                  Output Scope
                </label>
                <select
                  id="output-scope"
                  value={spec.outputScope}
                  onChange={(event) =>
                    updateActiveSpec((prev) => ({
                      ...prev,
                      outputScope: event.target.value as OutputScope,
                    }))
                  }
                  className="min-h-[42px] w-full rounded-sm border border-rule bg-surface px-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-rule-strong"
                >
                  {OUTPUT_SCOPES.map((scope) => (
                    <option key={scope} value={scope}>
                      {OUTPUT_SCOPE_LABELS[scope]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="repo-name" className="block text-sm font-medium text-ink">
                  Target Repository
                </label>
                <input
                  id="repo-name"
                  type="text"
                  value={spec.repositoryName}
                  onChange={(event) =>
                    updateActiveSpec((prev) => ({ ...prev, repositoryName: event.target.value }))
                  }
                  placeholder="owner/repo"
                  aria-invalid={Boolean(repoError)}
                  className={`min-h-[42px] w-full rounded-sm border bg-surface px-3 font-mono text-xs text-ink placeholder:text-ink-muted/70 transition-colors duration-150 ease-out ${
                    repoError ? "border-danger bg-danger-bg/40" : "border-rule hover:border-rule-strong"
                  }`}
                />
                {repoError ? (
                  <p role="alert" className="text-xs text-danger">
                    {repoError}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="target-directory" className="block text-sm font-medium text-ink">
                  Target Directory
                </label>
                <input
                  id="target-directory"
                  type="text"
                  value={spec.targetDirectory}
                  onChange={(event) =>
                    updateActiveSpec((prev) => ({ ...prev, targetDirectory: event.target.value }))
                  }
                  placeholder="src/features"
                  aria-invalid={Boolean(dirError)}
                  className={`min-h-[42px] w-full rounded-sm border bg-surface px-3 font-mono text-xs text-ink placeholder:text-ink-muted/70 transition-colors duration-150 ease-out ${
                    dirError ? "border-danger bg-danger-bg/40" : "border-rule hover:border-rule-strong"
                  }`}
                />
                {dirError ? (
                  <p role="alert" className="text-xs text-danger">
                    {dirError}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Acceptance Criteria */}
            <div className="space-y-1.5">
              <label htmlFor="acceptance-criteria" className="block text-sm font-medium text-ink">
                Acceptance Criteria <span className="font-normal text-ink-muted">(one per line)</span>
              </label>
              <textarea
                id="acceptance-criteria"
                rows={3}
                value={criteriaText}
                onChange={(event) => setCriteriaText(event.target.value)}
                placeholder="Persists setting across page reloads&#10;Handles invalid input without crashing"
                aria-invalid={Boolean(criteriaError)}
                className={`w-full rounded-sm border bg-surface p-3 text-xs leading-relaxed text-ink placeholder:text-ink-muted/70 transition-colors duration-150 ease-out ${
                  criteriaError ? "border-danger bg-danger-bg/40" : "border-rule hover:border-rule-strong"
                }`}
              />
              {criteriaError ? (
                <p role="alert" className="text-xs text-danger">
                  {criteriaError}
                </p>
              ) : null}
            </div>

            {/* Manifest / Repo Context Parser */}
            <div className="space-y-2 border-t border-rule pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="manifest-text" className="text-sm font-medium text-ink">
                  Repository Manifest <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <button
                  type="button"
                  onClick={handleAnalyzeManifest}
                  disabled={isAnalyzing}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xs border border-rule bg-canvas px-3 text-xs font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-rule-strong hover:bg-well disabled:opacity-50"
                >
                  <IconSearch size={14} stroke={1.5} />
                  <span>{isAnalyzing ? "Analyzing..." : "Analyze Manifest"}</span>
                </button>
              </div>
              <textarea
                id="manifest-text"
                rows={4}
                value={spec.manifestText}
                onChange={(event) =>
                  updateActiveSpec((prev) => ({ ...prev, manifestText: event.target.value }))
                }
                placeholder='Paste package.json, pyproject.toml, go.mod, or a file tree to auto-detect test and lint commands.'
                className="w-full rounded-sm border border-rule bg-canvas p-3 font-mono text-xs leading-relaxed text-ink placeholder:text-ink-muted/70 transition-colors duration-150 ease-out hover:border-rule-strong"
              />
              {manifestNotice ? (
                <p className="text-xs text-ink-secondary">{manifestNotice}</p>
              ) : null}
            </div>

            {/* Options */}
            <div className="flex flex-wrap items-center gap-4 text-sm text-ink-secondary">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={spec.includeTests}
                  onChange={(event) =>
                    updateActiveSpec((prev) => ({ ...prev, includeTests: event.target.checked }))
                  }
                  className="h-4 w-4 accent-accent"
                />
                <span>Include unit tests</span>
              </label>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={spec.includeMigrationNotes}
                  onChange={(event) =>
                    updateActiveSpec((prev) => ({
                      ...prev,
                      includeMigrationNotes: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-accent"
                />
                <span>Include rollback notes</span>
              </label>
            </div>

            {/* Primary CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
              <button
                type="submit"
                disabled={isGenerating}
                aria-busy={isGenerating}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-sm bg-accent px-5 text-sm font-semibold whitespace-nowrap text-accent-ink transition-colors duration-150 ease-out hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <IconRefresh size={17} stroke={1.5} className="animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <IconCode size={17} stroke={1.5} />
                    <span>Generate Code</span>
                  </>
                )}
              </button>
              <span className="hidden font-mono text-xs text-ink-muted sm:inline">
                Cmd/Ctrl+Enter
              </span>
            </div>
          </form>

          {/* Right column: Primary Focal Output Workbench */}
          <div className="min-w-0 lg:col-span-7">
            <OutputWorkbench
              bundle={activeDraft.bundle}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              isGenerating={isGenerating}
              isExporting={isExporting}
              errorMessage={globalError}
              onExport={handleExport}
              onLoadDefaultPreset={() => handleLoadPreset(firstPreset.id)}
            />
          </div>
        </div>
      </main>

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
