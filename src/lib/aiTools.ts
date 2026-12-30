// Keep the Windows target IDs stable even when a product has several Linux
// references. An empty list means there is no equivalent Linux guide.
export const AI_TOOLS = "AI tools";
interface AiTool {
  name: string;
  linux: string[];
  // Exact filenames and field names that Windows collection masks can omit.
  keywords?: string;
}

export const aiTools = new Map<string, AiTool>([
  ["aider", { name: "Aider", linux: ["aider-history"] }],
  ["amazonq", { name: "Amazon Q Developer", linux: ["amazonq-mcp"] }],
  ["amp", { name: "Amp", linux: ["amp-settings"] }],
  [
    "chatgpt",
    {
      name: "ChatGPT",
      linux: ["chatgpt-exports", "ai-web-visits"],
      keywords: "OpenAI.ChatGPT-Desktop OpenAI.Codex IndexedDB LevelDB",
    },
  ],
  [
    "claudecode",
    {
      name: "Claude Code",
      keywords: "CLAUDE_CONFIG_DIR sessionId tool_use_id file-history",
      linux: ["claude-sessions", "claude-memory", "claude-hooks"],
    },
  ],
  [
    "claudedesktop",
    {
      name: "Claude Desktop",
      linux: [],
      keywords: "Cowork mcp.log claude_desktop_config.json",
    },
  ],
  [
    "cline",
    {
      name: "Cline",
      linux: ["cline-tasks"],
      keywords: "ui_messages.json api_conversation_history.json",
    },
  ],
  ["continue", { name: "Continue", linux: ["continue-sessions"] }],
  [
    "cursor",
    {
      name: "Cursor",
      linux: ["cursor-transcripts"],
      keywords: "state.vscdb workspace.json agent-transcripts",
    },
  ],
  ["devin", { name: "Devin", linux: ["devin-mcp"] }],
  [
    "geminicli",
    {
      name: "Gemini CLI",
      linux: ["gemini-sessions", "gemini-checkpoints"],
      keywords: "projects.json projectHash sessionId",
    },
  ],
  [
    "githubcopilot",
    {
      name: "GitHub Copilot",
      linux: ["copilot-cli", "vscode-chat"],
      keywords: "VS Code chatSessions events.jsonl workspace.yaml",
    },
  ],
  [
    "googleantigravity",
    { name: "Google Antigravity", linux: ["antigravity-config"] },
  ],
  ["goose", { name: "Goose", linux: ["goose-sessions"] }],
  ["grokbuild", { name: "Grok Build", linux: ["grok-config"] }],
  ["kiro", { name: "Kiro", linux: ["kiro-mcp"] }],
  ["lmstudio", { name: "LM Studio", linux: ["lm-studio"] }],
  [
    "microsoftcopilot",
    {
      name: "Microsoft Copilot",
      linux: [],
      keywords: "Microsoft.Copilot AppxManifest.xml Get-AppxPackage",
    },
  ],
  ["mistralvibe", { name: "Mistral Vibe", linux: ["mistral-vibe"] }],
  ["mstydatabase", { name: "Msty", linux: ["msty-exports"] }],
  [
    "ollama",
    {
      name: "Ollama",
      linux: ["ollama-models", "ollama-logs", "ollama-debug-requests"],
    },
  ],
  [
    "openaicodex",
    {
      name: "OpenAI Codex",
      linux: ["codex-sessions", "codex-history"],
      keywords: "CODEX_HOME session_meta session_index.jsonl history.jsonl",
    },
  ],
  ["openclaw", { name: "OpenClaw", linux: ["openclaw-sessions"] }],
  [
    "opencode",
    {
      name: "OpenCode",
      linux: ["opencode-sessions", "opencode-logs"],
      keywords:
        "opencode.db opencode.log OPENCODE_DB session_v2 session_message session_part",
    },
  ],
  ["qwencode", { name: "Qwen Code", linux: ["qwen-sessions"] }],
  ["roocode", { name: "Roo Code", linux: ["roo-tasks"] }],
  ["trae", { name: "Trae", linux: [] }],
  [
    "windowscopilotrecall",
    {
      name: "Microsoft Recall",
      linux: [],
      keywords: "Copilot+ PC snapshots Windows Hello",
    },
  ],
  [
    "windsurf",
    {
      name: "Windsurf",
      linux: ["windsurf-cascade"],
      keywords: "Codeium Cascade mcp_config.json workspaceStorage",
    },
  ],
  ["zed", { name: "Zed", linux: ["zed-threads"] }],
]);

export const windowsToolByLinux = new Map(
  [...aiTools].flatMap(([slug, tool]) =>
    tool.linux.map((id) => [id, slug] as const)
  )
);
