"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconCircleCheck,
  IconCode,
  IconCopy,
  IconDownload,
  IconFileDiff,
  IconFileText,
  IconGitBranch,
  IconInfoCircle,
  IconTerminal2,
} from "@tabler/icons-react";
import type { FeatureBundleResult } from "@/lib/codegen";
import type { ExportFormat } from "@/lib/schemas";
import { CodeViewer } from "./CodeViewer";

export type OutputTab = "files" | "diff" | "claude" | "diagnostics";

interface OutputWorkbenchProps {
  bundle: FeatureBundleResult | null;
  activeTab: OutputTab;
  onTabChange: (tab: OutputTab) => void;
  isGenerating: boolean;
  isExporting: boolean;
  errorMessage: string | null;
  onExport: (format: ExportFormat) => void;
  onLoadDefaultPreset: () => void;
}

const TABS: Array<{ id: OutputTab; label: string; shortcut: string }> = [
  { id: "files", label: "Generated Files", shortcut: "1" },
  { id: "diff", label: "Unified Diff", shortcut: "2" },
  { id: "claude", label: "Claude Code Plan", shortcut: "3" },
  { id: "diagnostics", label: "Diagnostics", shortcut: "4" },
];

export function OutputWorkbench({
  bundle,
  activeTab,
  onTabChange,
  isGenerating,
  isExporting,
  errorMessage,
  onExport,
  onLoadDefaultPreset,
}: OutputWorkbenchProps) {
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [commandCopied, setCommandCopied] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSelectedFileIndex(0);
  }, [bundle?.slug, bundle?.generatedAt]);

  useEffect(() => {
    if (!exportOpen) {
      return;
    }
    const handleOutside = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [exportOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCommand = async () => {
    if (!bundle) return;
    try {
      await navigator.clipboard.writeText(bundle.claudePlan.claudeCommand);
      setCommandCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCommandCopied(false), 1800);
    } catch {
      setCommandCopied(false);
    }
  };

  const activeFile = bundle?.files[selectedFileIndex] ?? bundle?.files[0] ?? null;

  return (
    <section
      aria-label="Generated feature workbench"
      className="flex min-w-0 flex-col rounded-lg border border-rule bg-surface"
    >
      {/* Top tab & export action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
        <div
          role="tablist"
          aria-label="Output views"
          className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto pb-0.5"
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-sm px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out ${
                  selected
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:bg-well hover:text-ink"
                }`}
              >
                {tab.id === "files" ? <IconCode size={16} stroke={1.5} /> : null}
                {tab.id === "diff" ? <IconFileDiff size={16} stroke={1.5} /> : null}
                {tab.id === "claude" ? <IconTerminal2 size={16} stroke={1.5} /> : null}
                {tab.id === "diagnostics" ? <IconInfoCircle size={16} stroke={1.5} /> : null}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative shrink-0" ref={exportRef}>
          <button
            type="button"
            disabled={!bundle || isGenerating || isExporting}
            aria-expanded={exportOpen}
            aria-haspopup="menu"
            onClick={() => setExportOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-sm border border-rule bg-surface px-3 text-sm font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-rule-strong hover:bg-well disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IconDownload size={16} stroke={1.5} />
            <span>{isExporting ? "Exporting..." : "Export Artifact"}</span>
            <IconChevronDown size={15} stroke={1.5} className="text-ink-muted" />
          </button>

          {exportOpen && bundle ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-2 w-60 origin-top-right rounded-md border border-rule bg-surface p-1.5 shadow-popover"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport("patch");
                }}
                className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xs px-3 text-left text-sm whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
              >
                <span>Download Git Patch</span>
                <span className="font-mono text-xs text-ink-muted">.patch</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport("shell");
                }}
                className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xs px-3 text-left text-sm whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
              >
                <span>Download Claude Runner</span>
                <span className="font-mono text-xs text-ink-muted">.sh</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport("claude-md");
                }}
                className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xs px-3 text-left text-sm whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
              >
                <span>Download Feature Brief</span>
                <span className="font-mono text-xs text-ink-muted">.md</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport("json");
                }}
                className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xs px-3 text-left text-sm whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
              >
                <span>Download JSON Bundle</span>
                <span className="font-mono text-xs text-ink-muted">.json</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Inline error banner when API returns an error */}
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-3 border-b border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger"
        >
          <IconAlertTriangle size={18} stroke={1.5} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Generation blocked by specification errors</p>
            <p className="mt-0.5 text-xs text-danger/90">{errorMessage}</p>
          </div>
        </div>
      ) : null}

      {/* Loading state */}
      {isGenerating ? (
        <div
          aria-live="polite"
          className="flex flex-1 flex-col gap-4 p-6"
        >
          <div className="flex items-center justify-between gap-4 border-b border-rule pb-3">
            <div className="h-4 w-52 animate-pulse rounded-xs bg-well" />
            <div className="h-4 w-28 animate-pulse rounded-xs bg-well" />
          </div>
          <div className="space-y-2.5 rounded-md border border-rule bg-well/60 p-4">
            <div className="h-3.5 w-3/4 animate-pulse rounded-xs bg-rule" />
            <div className="h-3.5 w-5/6 animate-pulse rounded-xs bg-rule" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-xs bg-rule" />
            <div className="h-3.5 w-4/5 animate-pulse rounded-xs bg-rule" />
            <div className="h-3.5 w-1/2 animate-pulse rounded-xs bg-rule" />
          </div>
          <p className="text-sm text-ink-muted">
            Synthesizing implementation files, unified git diff, and Claude Code execution brief...
          </p>
        </div>
      ) : !bundle ? (
        /* Empty state */
        <div className="flex flex-1 flex-col items-start justify-center gap-4 p-6 sm:p-8">
          <div className="max-w-lg space-y-2">
            <h2 className="text-base font-semibold text-ink">Ready for a new feature specification</h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              Enter a feature name and description on the left, then click Generate Code to compile typed
              implementation files, a git apply patch, and a headless Claude Code command.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onLoadDefaultPreset}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-sm border border-rule bg-surface px-4 text-sm font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-rule-strong hover:bg-well"
            >
              <IconFileText size={16} stroke={1.5} />
              <span>Load Dark Mode Example</span>
            </button>
          </div>
        </div>
      ) : (
        /* Populated state */
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact bundle metadata bar */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule bg-canvas px-4 py-2.5 text-xs text-ink-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
              <span className="inline-flex items-center gap-1.5 text-ink">
                <IconGitBranch size={14} stroke={1.5} className="text-accent" />
                {bundle.claudePlan.branchName}
              </span>
              <span>{bundle.stats.fileCount} files</span>
              <span className="text-diff-add">+{bundle.diff.additions} lines</span>
              <span>~{bundle.stats.estimatedPromptTokens} prompt tokens</span>
            </div>
            <button
              type="button"
              onClick={handleCopyCommand}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xs border border-rule bg-surface px-3 font-sans text-xs font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
            >
              {commandCopied ? (
                <>
                  <IconCheck size={14} stroke={1.5} className="text-ok" />
                  <span>Command Copied</span>
                </>
              ) : (
                <>
                  <IconCopy size={14} stroke={1.5} className="text-ink-muted" />
                  <span>Copy claude -p Command</span>
                </>
              )}
            </button>
          </div>

          <div className="min-w-0 p-4">
            {activeTab === "files" && activeFile ? (
              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Generated source files">
                  {bundle.files.map((file, idx) => {
                    const selected = idx === selectedFileIndex;
                    const shortName = file.path.split("/").pop() ?? file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedFileIndex(idx)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-sm border px-3 font-mono text-xs whitespace-nowrap transition-colors duration-150 ease-out ${
                          selected
                            ? "border-accent bg-accent-soft font-medium text-accent"
                            : "border-rule bg-surface text-ink-secondary hover:bg-well"
                        }`}
                      >
                        <span>{shortName}</span>
                        <span className="text-[11px] opacity-70">{file.lineCount}L</span>
                      </button>
                    );
                  })}
                </div>

                <CodeViewer
                  title={activeFile.path}
                  subtitle={activeFile.summary}
                  content={activeFile.content}
                  copyLabel="Copy File"
                />
              </div>
            ) : null}

            {activeTab === "diff" ? (
              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>
                    Standard unified diff ready for <code className="font-mono text-ink">git apply {bundle.slug}.patch</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => onExport("patch")}
                    disabled={isExporting}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xs border border-rule bg-surface px-3 text-xs font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
                  >
                    <IconDownload size={14} stroke={1.5} />
                    <span>Download Patch</span>
                  </button>
                </div>
                <CodeViewer
                  title={`${bundle.slug}.patch`}
                  subtitle={`${bundle.diff.filesChanged} new files, +${bundle.diff.additions} insertions`}
                  content={bundle.diff.patch}
                  mode="diff"
                  copyLabel="Copy Diff"
                />
              </div>
            ) : null}

            {activeTab === "claude" ? (
              <div className="flex min-w-0 flex-col gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">Headless Claude Code CLI Command</h3>
                    <button
                      type="button"
                      onClick={() => onExport("shell")}
                      disabled={isExporting}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xs border border-rule bg-surface px-3 text-xs font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
                    >
                      <IconDownload size={14} stroke={1.5} />
                      <span>Download Runner Script</span>
                    </button>
                  </div>
                  <CodeViewer
                    title="Run inside your forked repository root"
                    content={bundle.claudePlan.claudeCommand}
                    copyLabel="Copy Command"
                    maxHeightClass="max-h-[160px]"
                  />
                </div>

                <CodeViewer
                  title={bundle.claudePlan.specFilename}
                  subtitle="Scoped specification brief read by Claude Code before editing files"
                  content={bundle.claudePlan.specMarkdown}
                  copyLabel="Copy Brief"
                  maxHeightClass="max-h-[320px]"
                />

                <CodeViewer
                  title="Upstream Pull Request Template"
                  subtitle="Ready-to-paste PR summary and verification checklist after Claude Code finishes"
                  content={bundle.claudePlan.prTemplateMarkdown}
                  copyLabel="Copy PR Body"
                  maxHeightClass="max-h-[260px]"
                />
              </div>
            ) : null}

            {activeTab === "diagnostics" ? (
              <div className="flex flex-col gap-4">
                <div className="divide-y divide-rule rounded-md border border-rule bg-surface">
                  {bundle.diagnostics.map((item, idx) => (
                    <div key={`${item.code}-${idx}`} className="flex items-start gap-3 p-3 text-sm">
                      {item.level === "warning" ? (
                        <IconAlertTriangle size={18} stroke={1.5} className="mt-0.5 shrink-0 text-warn" />
                      ) : (
                        <IconCircleCheck size={18} stroke={1.5} className="mt-0.5 shrink-0 text-ok" />
                      )}
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-medium text-ink">{item.code}</div>
                        <p className="mt-0.5 text-sm text-ink-secondary">{item.message}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-md border border-rule bg-canvas p-4">
                  <h3 className="text-sm font-semibold text-ink">Manifest Analysis</h3>
                  <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-ink-muted">Detected Format</dt>
                      <dd className="mt-0.5 font-mono text-xs text-ink">
                        {bundle.manifestAnalysis.detectedFormat}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-muted">Package Manager</dt>
                      <dd className="mt-0.5 font-mono text-xs text-ink">
                        {bundle.manifestAnalysis.packageManager ?? "Not detected"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-muted">Test Command</dt>
                      <dd className="mt-0.5 font-mono text-xs text-ink">
                        {bundle.manifestAnalysis.testCommand ?? "Default stack runner"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-muted">Lint / Typecheck</dt>
                      <dd className="mt-0.5 font-mono text-xs text-ink">
                        {[bundle.manifestAnalysis.lintCommand, bundle.manifestAnalysis.typecheckCommand]
                          .filter(Boolean)
                          .join(" && ") || "Not specified"}
                      </dd>
                    </div>
                  </dl>

                  {bundle.manifestAnalysis.dependencies.length > 0 ? (
                    <div className="mt-4 border-t border-rule pt-3">
                      <div className="text-xs text-ink-muted">Detected Dependencies</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {bundle.manifestAnalysis.dependencies.map((dep) => (
                          <span
                            key={dep}
                            className="rounded-xs border border-rule bg-surface px-2 py-0.5 font-mono text-xs text-ink-secondary"
                          >
                            {dep}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
