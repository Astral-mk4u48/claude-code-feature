"use client";

import { useEffect, useRef, useState } from "react";
import { IconCheck, IconCopy } from "@tabler/icons-react";

interface CodeViewerProps {
  title: string;
  subtitle?: string;
  content: string;
  mode?: "code" | "diff";
  copyLabel?: string;
  maxHeightClass?: string;
}

export function CodeViewer({
  title,
  subtitle,
  content,
  mode = "code",
  copyLabel = "Copy Code",
  maxHeightClass = "max-h-[520px]",
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-md border border-rule bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-well px-3 py-2">
        <div className="min-w-0">
          <div className="truncate font-mono text-xs font-medium text-ink">{title}</div>
          {subtitle ? <div className="truncate text-xs text-ink-muted">{subtitle}</div> : null}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xs border border-rule bg-surface px-3 text-xs font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-rule-strong hover:bg-well"
        >
          {copied ? (
            <>
              <IconCheck size={15} stroke={1.5} className="text-ok" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <IconCopy size={15} stroke={1.5} className="text-ink-muted" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>

      {mode === "diff" ? (
        <div className={`${maxHeightClass} overflow-auto bg-surface font-mono text-xs leading-6`}>
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, index) => {
                let rowClass = "text-ink";
                let gutterClass = "text-ink-muted bg-well/60";
                if (line.startsWith("+") && !line.startsWith("+++")) {
                  rowClass = "bg-diff-add-bg text-diff-add";
                  gutterClass = "bg-diff-add-bg text-diff-add";
                } else if (line.startsWith("-") && !line.startsWith("---")) {
                  rowClass = "bg-diff-del-bg text-diff-del";
                  gutterClass = "bg-diff-del-bg text-diff-del";
                } else if (line.startsWith("@@") || line.startsWith("diff --git")) {
                  rowClass = "bg-diff-hunk-bg text-diff-hunk font-medium";
                  gutterClass = "bg-diff-hunk-bg text-diff-hunk";
                }

                return (
                  <tr key={index} className={rowClass}>
                    <td
                      className={`w-10 select-none border-r border-rule px-2 text-right align-top ${gutterClass}`}
                    >
                      {index + 1}
                    </td>
                    <td className="px-3 align-top whitespace-pre">{line || " "}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={`${maxHeightClass} overflow-auto bg-code-bg font-mono text-xs leading-6 text-code-ink`}>
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, index) => (
                <tr key={index}>
                  <td className="w-10 select-none border-r border-code-rule bg-code-gutter px-2 text-right align-top text-code-muted">
                    {index + 1}
                  </td>
                  <td className="px-3 align-top whitespace-pre">{line || " "}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
