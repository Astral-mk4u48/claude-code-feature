# Claude Code Feature Enhancer

A developer workbench for scoping missing features in open-source repositories, parsing project manifests, generating typed implementation files with unified git diffs, and exporting runnable `claude -p` execution plans.

## Architecture & Features

I built this tool after running into the common friction of wanting one missing capability in a forked open-source app without spending an hour hand-writing boilerplate or letting an unbounded prompt touch unrelated files. The workbench takes a feature specification plus an optional `package.json`, `pyproject.toml`, `go.mod`, or file tree, validates every field at the API boundary with Zod, and synthesizes:

- Stack-specific implementation modules and unit tests for Next.js + React, Vite + React, Node.js + Express, Python + FastAPI, and Go + Chi.
- A `git apply`-compatible unified diff (`.patch`) calculated directly from the synthesized file set.
- A scoped `CLAUDE_FEATURE_*.md` engineering brief, a shell-escaped `claude -p` headless CLI command, and an executable `apply-*.sh` branch runner script.
- Manifest diagnostics that detect the package manager, test runner, lint scripts, and potential stack mismatches.

```mermaid
flowchart LR
  UI["Feature Workbench (Next.js App Router)"] -->|"POST /api/analyze"| Analyze["Manifest Parser"]
  UI -->|"POST /api/generate"| Limit["Rate Limiter (Upstash REST / Memory)"]
  UI -->|"POST /api/export"| Limit
  Limit --> Validate["Zod Schema Boundary + Pino Logger"]
  Validate --> Engine["Codegen & Archetype Synthesizer"]
  Engine --> Diff["Unified Git Patch Compiler"]
  Engine --> Plan["Claude Code Spec & CLI Builder"]
  Diff --> Output["Files / Patch / Shell / JSON Downloads"]
  Plan --> Output
```

## Trade-offs & Known Limitations

I chose deterministic template and archetype synthesis on the server instead of requiring users to paste an Anthropic API key into a public web form. That keeps generation sub-50ms, predictable, testable in CI, and immediately usable out of the box, while handing the final repo-aware edits to the developer's local `claude` CLI via the generated `CLAUDE_FEATURE_*.md` brief and `apply-*.sh` script. For rate limiting, the API uses Upstash Redis REST when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured and falls back to an in-memory sliding window for single-instance local runs. Past multi-region high-throughput usage, I would enforce Upstash Redis strictly across all edge regions and add GitHub App OAuth to fetch live repository trees directly instead of relying on pasted manifests.

## Local Setup

```bash
git clone https://github.com/Astral-mk4u48/claude-code-feature.git
cd claude-code-feature
cp .env.example .env.local
npm install
npm run dev
```

Run the full local verification suite:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Deployment

- Live application: https://claude-code-feature.vercel.app
- Health check endpoint: `GET /api/healthz`
- Code generation endpoint: `POST /api/generate`
- Manifest analyzer endpoint: `POST /api/analyze`
- Artifact export endpoint: `POST /api/export`

## License

MIT
