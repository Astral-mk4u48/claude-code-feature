import type { FeatureInput } from "./schemas";

export interface StarterPreset {
  id: string;
  label: string;
  summary: string;
  spec: FeatureInput;
}

export const STARTER_PRESETS: StarterPreset[] = [
  {
    id: "dark-mode-toggle",
    label: "Dark Mode",
    summary: "System-synced theme switcher for an open-source React reader",
    spec: {
      featureName: "Dark Mode Theme Toggle",
      repositoryName: "freshrss/web-reader",
      targetStack: "nextjs-react-ts",
      targetDirectory: "src/features",
      description:
        "Add a three-state theme preference (System, Light, Dark) with localStorage persistence, prefers-color-scheme media query syncing, and a data-theme attribute on the document root so articles avoid a flash of light background on reload.",
      acceptanceCriteria: [
        "Syncs automatically with OS prefers-color-scheme when System mode is active",
        "Persists explicit Light or Dark choice to localStorage without throwing in private windows",
        "Exposes an accessible radiogroup toggle with keyboard focus indicators",
      ],
      manifestText: JSON.stringify(
        {
          name: "freshrss-web-reader",
          version: "2.4.1",
          packageManager: "npm@10.8.2",
          scripts: {
            dev: "next dev",
            build: "next build",
            lint: "next lint",
            typecheck: "tsc --noEmit",
            test: "vitest run",
          },
          dependencies: {
            next: "^15.2.0",
            react: "^19.0.0",
            "react-dom": "^19.0.0",
          },
          devDependencies: {
            typescript: "^5.8.0",
            vitest: "^3.1.0",
          },
        },
        null,
        2
      ),
      outputScope: "full-bundle",
      includeTests: true,
      includeMigrationNotes: true,
    },
  },
  {
    id: "opml-feed-export",
    label: "OPML / JSON Export",
    summary: "Validated bulk export endpoint for a self-hosted feed server",
    spec: {
      featureName: "OPML Feed Export Endpoint",
      repositoryName: "linkwarden/feed-server",
      targetStack: "node-express-ts",
      targetDirectory: "src/modules",
      description:
        "Add an authenticated GET /export route that serializes subscribed feeds as valid XML-escaped OPML 2.0 or structured JSON, supports filtering by category tag and archived status, and sets Content-Disposition attachment headers.",
      acceptanceCriteria: [
        "Validates format (opml or json), tag, and includeArchived query parameters with Zod",
        "Escapes ampersands, quotes, and angle brackets in OPML outline attributes",
        "Returns HTTP 400 with field-level errors when query parameters are invalid",
      ],
      manifestText: JSON.stringify(
        {
          name: "feed-server",
          version: "1.9.0",
          scripts: {
            build: "tsc",
            lint: "eslint src",
            test: "vitest run",
          },
          dependencies: {
            express: "^4.21.0",
            zod: "^3.24.0",
          },
          devDependencies: {
            typescript: "^5.8.0",
            vitest: "^3.1.0",
          },
        },
        null,
        2
      ),
      outputScope: "full-bundle",
      includeTests: true,
      includeMigrationNotes: true,
    },
  },
  {
    id: "keyboard-command-palette",
    label: "Command Palette",
    summary: "Cmd+K shortcut launcher for an open-source note app",
    spec: {
      featureName: "Keyboard Command Palette",
      repositoryName: "silverbulletmd/notes-ui",
      targetStack: "vite-react-ts",
      targetDirectory: "src/features",
      description:
        "Add a Cmd+K / Ctrl+K and forward-slash keyboard palette that filters registered application commands by title and keywords, ignores single-key triggers inside text inputs, and supports ArrowUp, ArrowDown, Enter, and Escape navigation.",
      acceptanceCriteria: [
        "Opens on Cmd+K / Ctrl+K from anywhere and on / outside editable inputs",
        "Filters commands case-insensitively across titles, sections, and keyword aliases",
        "Closes cleanly on Escape or backdrop click and restores focus cleanly",
      ],
      manifestText: JSON.stringify(
        {
          name: "notes-ui",
          version: "0.14.2",
          packageManager: "pnpm@9.15.0",
          scripts: {
            dev: "vite",
            build: "vite build",
            lint: "eslint src",
            typecheck: "tsc --noEmit",
            test: "vitest run",
          },
          dependencies: {
            react: "^19.0.0",
            "react-dom": "^19.0.0",
          },
          devDependencies: {
            vite: "^6.2.0",
            typescript: "^5.8.0",
            vitest: "^3.1.0",
          },
        },
        null,
        2
      ),
      outputScope: "full-bundle",
      includeTests: true,
      includeMigrationNotes: true,
    },
  },
];
