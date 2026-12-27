export interface GeneratedFile {
  path: string;
  language: "typescript" | "tsx" | "python" | "go" | "markdown" | "bash" | "json";
  role: "types" | "hook" | "component" | "service" | "router" | "test" | "barrel" | "plan" | "script";
  summary: string;
  content: string;
  lineCount: number;
}

export interface UnifiedDiffResult {
  patch: string;
  filesChanged: number;
  additions: number;
  deletions: number;
}

export function createUnifiedPatch(files: GeneratedFile[]): UnifiedDiffResult {
  const sections: string[] = [];
  let additions = 0;
  const deletions = 0;

  for (const file of files) {
    const normalizedContent = file.content.replace(/\r\n/g, "\n");
    const rawLines = normalizedContent.endsWith("\n")
      ? normalizedContent.slice(0, -1).split("\n")
      : normalizedContent.split("\n");

    const lineCount = rawLines.length;
    additions += lineCount;

    const header = [
      `diff --git a/${file.path} b/${file.path}`,
      "new file mode 100644",
      "index 0000000..1111111",
      "--- /dev/null",
      `+++ b/${file.path}`,
      `@@ -0,0 +1,${lineCount} @@`,
    ];

    const body = rawLines.map((line) => `+${line}`);
    sections.push([...header, ...body].join("\n"));
  }

  return {
    patch: `${sections.join("\n")}\n`,
    filesChanged: files.length,
    additions,
    deletions,
  };
}
