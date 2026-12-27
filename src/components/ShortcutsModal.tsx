"use client";

import { useEffect, useRef } from "react";
import { IconX } from "@tabler/icons-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string[]; description: string }> = [
  { keys: ["Cmd/Ctrl", "Enter"], description: "Generate code and refresh unified diff" },
  { keys: ["Alt", "N"], description: "Add a new feature draft to the queue" },
  { keys: ["1"], description: "Switch output to Generated Files" },
  { keys: ["2"], description: "Switch output to Unified Diff" },
  { keys: ["3"], description: "Switch output to Claude Code Plan" },
  { keys: ["4"], description: "Switch output to Manifest Diagnostics" },
  { keys: ["?"], description: "Toggle this keyboard shortcuts reference" },
  { keys: ["Esc"], description: "Close open dialogs and menus" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 transition-opacity duration-150 ease-out"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-rule bg-surface p-6 shadow-overlay"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-rule pb-3">
          <h2 id="shortcuts-dialog-title" className="text-base font-semibold text-ink">
            Keyboard Shortcuts
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-transparent text-ink-muted transition-colors duration-150 ease-out hover:border-rule hover:bg-well hover:text-ink"
          >
            <IconX size={18} stroke={1.5} />
          </button>
        </div>

        <ul className="mt-4 divide-y divide-rule">
          {SHORTCUTS.map((item) => (
            <li
              key={item.description}
              className="flex items-center justify-between gap-4 py-2.5 text-sm"
            >
              <span className="text-ink-secondary">{item.description}</span>
              <span className="flex shrink-0 items-center gap-1">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-xs border border-rule-strong bg-well px-2 py-0.5 font-mono text-xs font-medium text-ink"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex justify-end border-t border-rule pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center rounded-sm border border-rule bg-surface px-4 text-sm font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-well"
          >
            Close Reference
          </button>
        </div>
      </div>
    </div>
  );
}
