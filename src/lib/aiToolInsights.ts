// Windows collection notes supplement the file patterns in each target.
export const aiToolInsights = {
  aider: {
    parserModules: [],
    proves:
      "Aider’s profile files can identify configuration and fallback history. Check the original Git root for .aider.chat.history.md and .aider.input.history.",
    tip: "The profile target misses files kept only in a repository or a custom history directory. Compare any proposed edit with the commit, reflog and working tree.",
    references: [
      {
        label: "Aider history file defaults in the argument parser",
        url: "https://github.com/Aider-AI/aider/blob/main/aider/args.py",
      },
      {
        label: "Aider history and Git options",
        url: "https://aider.chat/docs/config/options.html",
      },
    ],
  },
  amazonq: {
    parserModules: [],
    proves:
      "Amazon Q Developer can use both default.json and an older mcp.json under the user’s .aws\\amazonq folder. Check useLegacyMcpJson before interpreting either file.",
    tip: "Look in the checkout for .amazonq\\default.json as well. If the CLI ran in WSL, check qlog on that Linux instance. A server definition cannot establish a connection.",
    references: [
      {
        label: "AWS global, local and legacy MCP files",
        url: "https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/mcp-ide.html",
      },
      {
        label: "Amazon Q log destinations and content",
        url: "https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/troubleshooting-q-logs.html",
      },
    ],
  },
  amp: {
    parserModules: [],
    proves:
      "Amp reads user settings under %USERPROFILE%\\.config\\amp and can read a workspace settings file nearer the launch directory.",
    tip: "Check .amp\\settings.json and .jsonc files in the original repository. Confirm where the thread ran. The broader profile target can include credentials, so restrict collection to the case.",
    references: [
      {
        label: "Amp CLI settings, scope and restricted keys",
        url: "https://ampcode.com/docs/cli/settings",
      },
      {
        label: "Amp threads and execution locations",
        url: "https://ampcode.com/docs/threads",
      },
    ],
  },
  chatgpt: {
    parserModules: [],
    proves:
      "Check which ChatGPT desktop package the user ran. KapeFiles lists both OpenAI.ChatGPT-Desktop and OpenAI.Codex under the user’s local Packages folder.",
    tip: "Compare the older IndexedDB and LevelDB stores with the newer app’s logs and profile. An upgrade can leave both trees. Cached state cannot establish a complete chat history or prove the user sent a prompt.",
    related: ["openaicodex", "chrome", "edgechromium", "prefetch"],
    references: [
      {
        label: "OpenAI desktop migration and retained projects",
        url: "https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app",
      },
      {
        label: "KapeFiles Windows collection paths and scope",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Apps/ChatGPT.tkape",
      },
      {
        label: "OpenAI account export scope and delivery",
        url: "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
      },
    ],
  },
  claudecode: {
    parserModules: [],
    proves:
      "Use the transcript ID in .claude\\projects to match a Claude Code conversation with child agents, tool results and pre-edit snapshots in .claude\\file-history.",
    tip: "Check CLAUDE_CONFIG_DIR, transcript cleanup and the project’s own .claude folder. Match tool calls to results and Windows process events. A command in a prompt alone cannot establish execution.",
    related: [
      "claudedesktop",
      "powershellconsole",
      "prefetch",
      "visualstudiocode",
    ],
    references: [
      {
        label: "Claude Code transcript storage and retention",
        url: "https://code.claude.com/docs/en/sessions",
      },
      {
        label: "Anthropic transcript variants, tool results and file snapshots",
        url: "https://code.claude.com/docs/en/claude-directory",
      },
    ],
  },
  claudedesktop: {
    parserModules: [],
    proves:
      "Claude Desktop logs can place an MCP connection or server error on a timeline. Check mcp.log and mcp-server-NAME.log under %LOCALAPPDATA%\\Claude\\logs.",
    tip: "KapeFiles reports both Roaming and Claude-Data profiles on Windows. Look for Cowork and embedded Code records in the active profile. A connection alone cannot establish which tool ran.",
    related: ["claudecode", "prefetch", "amcache"],
    references: [
      {
        label: "Anthropic desktop MCP logs on Windows",
        url: "https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop",
      },
      {
        label: "KapeFiles Windows collection paths and scope",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Apps/ClaudeDesktop.tkape",
      },
    ],
  },
  cline: {
    parserModules: [],
    proves:
      "Pair ui_messages.json with api_conversation_history.json in the same saoudrizwan.claude-dev task folder. The UI can record status and approval messages absent from the model history.",
    tip: "Check .cline\\data\\sessions for separate CLI records and verify the host editor. Differences between the two histories alone do not indicate missing messages.",
    references: [
      {
        label: "Cline task filenames and extension storage",
        url: "https://github.com/cline/cline/blob/main/apps/vscode/src/core/storage/disk.ts",
      },
      {
        label: "Cline shared session and log directories",
        url: "https://docs.cline.bot/getting-started/config",
      },
    ],
  },
  continue: {
    parserModules: [],
    proves:
      "Compare .continue\\sessions\\sessions.json with the individual sessionId.json files. The index writer counts assistant messages and records the workspace.",
    tip: "Check CONTINUE_GLOBAL_DIR. A session file and its index can disagree after an interrupted write. Avoid exposing message text or provider configuration.",
    references: [
      {
        label: "Continue path resolution",
        url: "https://github.com/continuedev/continue/blob/main/core/util/paths.ts",
      },
      {
        label: "Continue history writer and message counts",
        url: "https://github.com/continuedev/continue/blob/main/core/util/history.ts",
      },
    ],
  },
  cursor: {
    parserModules: [],
    proves:
      "Use workspace.json to identify the project behind Cursor’s workspace storage. Compare its state.vscdb with the global database and JSONL files under .cursor\\projects.",
    tip: "Preserve SQLite sidecars from the same snapshot. Cursor transcripts can retain tool arguments while omitting results. Check process records and file history before reporting a change.",
    references: [
      {
        label: "Cursor support on local workspace transcripts",
        url: "https://forum.cursor.com/t/session-lost-some-speeches/168081",
      },
      {
        label: "Cursor staff on omitted tool output",
        url: "https://forum.cursor.com/t/accessing-the-full-agent-transcript-in-cursor/157311",
      },
      {
        label: "KapeFiles Windows collection paths and scope",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Apps/Cursor.tkape",
      },
    ],
  },
  devin: {
    parserModules: [],
    proves:
      "Check %APPDATA%\\devin for user hooks in config.json and server definitions in mcp_config.json. The Windsurf editor can also use its own discovery file.",
    tip: "Compare the checkout’s .devin\\mcp_config.json and mcp_config.local.json for overrides. User settings can contain secrets and do not establish that a server ran.",
    related: ["windsurf", "powershellconsole", "prefetch"],
    references: [
      {
        label: "Cascade configuration and editor discovery paths",
        url: "https://docs.devin.ai/windsurf/plugins/cascade/mcp",
      },
      {
        label: "Devin Local project, local and user settings",
        url: "https://docs.devin.ai/desktop/devin-local/customizations",
      },
    ],
  },
  geminicli: {
    parserModules: [],
    proves:
      "Use .gemini\\projects.json to map the checkout to its short directory name, then inspect chats and checkpoints under .gemini\\tmp. Older layouts can use a path hash.",
    tip: "Separate recorded calls from their results. A checkpoint can precede the proposed edit, and a later JSONL patch can update an earlier message.",
    references: [
      {
        label: "Project registry and directory migration",
        url: "https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/config/storage.ts",
      },
      {
        label: "Gemini CLI session records and patches",
        url: "https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/services/chatRecordingTypes.ts",
      },
      {
        label: "Gemini CLI checkpoint contents and timing",
        url: "https://geminicli.com/docs/cli/checkpointing/",
      },
    ],
  },
  githubcopilot: {
    parserModules: [],
    proves:
      "GitHub Copilot CLI keeps session events under .copilot\\session-state. VS Code stores chats separately in workspaceStorage and emptyWindowChatSessions.",
    tip: "Check COPILOT_HOME and compare the CLI workspace.yaml with VS Code’s workspace.json. Editor storage can include other agents. Verify which client produced the record.",
    related: ["visualstudiocode", "powershellconsole", "prefetch"],
    references: [
      {
        label: "GitHub Copilot CLI configuration directory",
        url: "https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference",
      },
      {
        label: "GitHub CLI session files and checkpoints",
        url: "https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices",
      },
      {
        label: "VS Code chat storage and file formats",
        url: "https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/chat/common/model/chatSessionStore.ts",
      },
    ],
  },
  googleantigravity: {
    parserModules: [],
    proves:
      "Google Antigravity can load user hooks, MCP servers and rules from .gemini\\config. Check the workspace’s .agents directory for additional instructions.",
    tip: "GEMINI.md and AGENTS.md can serve multiple clients. Record the active client, project trust and file versions before attributing an action. Do not execute collected hooks.",
    related: ["geminicli", "powershellconsole", "prefetch"],
    references: [
      {
        label: "Google Antigravity customization paths and trust",
        url: "https://antigravity.google/docs/customization-discovery/",
      },
      {
        label: "Antigravity rule discovery",
        url: "https://antigravity.google/docs/rules/",
      },
    ],
  },
  goose: {
    parserModules: [],
    proves:
      "Goose stores sessions.db under %APPDATA%\\Block\\goose\\data\\sessions. Compare working_dir and session IDs with application logs.",
    tip: "Look for legacy JSONL files before counting sessions. An upgrade can import them into SQLite. Preserve any WAL and SHM files together and restrict access to the profile.",
    references: [
      {
        label: "Goose logging and legacy session migration",
        url: "https://goose-docs.ai/docs/guides/logs/",
      },
      {
        label: "Goose session store and working directory queries",
        url: "https://goose-docs.ai/docs/guides/managing-goose-sessions/",
      },
    ],
  },
  grokbuild: {
    parserModules: [],
    proves:
      "Grok Build’s config.toml identifies user defaults for the terminal client. Check GROK_HOME and the project’s .grok\\config.toml for applicable settings.",
    tip: "Project scope covers MCP servers, plugins and permissions. A terminal transcript can omit turns after a rewind even if the corresponding file changes remain on disk.",
    related: ["powershellconsole", "prefetch"],
    references: [
      {
        label: "Grok Build home, project scope and environment",
        url: "https://docs.grok.com/build/settings/reference",
      },
      {
        label: "Grok Build session export, rewind and compaction",
        url: "https://docs.grok.com/build/features/sessions",
      },
    ],
  },
  kiro: {
    parserModules: [],
    proves:
      "Kiro’s .kiro\\settings\\mcp.json can identify disabled servers, excluded tools and autoApprove rules. Check the chosen agent and workspace settings as well.",
    tip: "The project can override user definitions. Match any proposed operation to a process, file event or service record. Automatic approval alone cannot prove use.",
    references: [
      {
        label: "Kiro MCP settings and precedence",
        url: "https://kiro.dev/docs/mcp/configuration/",
      },
      {
        label: "Kiro CLI configuration scopes",
        url: "https://kiro.dev/docs/cli/chat/configuration/",
      },
    ],
  },
  lmstudio: {
    parserModules: [],
    proves:
      "LM Studio keeps saved chats in JSON under .lmstudio\\conversations. Preserve nested folders and check separately for files associated with the chat.",
    tip: "A duplicated chat can repeat both messages and files. Model imports can occur independently of chat activity. The JSON structure can change across releases.",
    related: ["ollama", "prefetch"],
    references: [
      {
        label: "LM Studio chat locations, duplication and JSON format",
        url: "https://lmstudio.ai/docs/app/basics/chat",
      },
      {
        label: "LM Studio model directories and imports",
        url: "https://lmstudio.ai/docs/app/advanced/import-model",
      },
    ],
  },
  microsoftcopilot: {
    parserModules: [],
    proves:
      "AppxManifest.xml identifies a build of the Microsoft.Copilot consumer app on disk. Check the package identity, version and declared executables. Microsoft 365 Copilot and GitHub Copilot have separate histories.",
    tip: "On a live host, compare Get-AppxPackage -Name Microsoft.Copilot for the relevant user with the manifest path. Check other package volumes. A staged package alone cannot establish a launch, a sign-in or a conversation.",
    related: [
      "edgechromium",
      "prefetch",
      "githubcopilot",
      "windowscopilotrecall",
    ],
    references: [
      {
        label: "Microsoft Copilot package name and client differences",
        url: "https://learn.microsoft.com/en-us/windows/client-management/manage-windows-copilot",
      },
      {
        label: "Microsoft package installation directories and volumes",
        url: "https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-behind-the-scenes",
      },
      {
        label: "App package registration and manifest paths",
        url: "https://learn.microsoft.com/en-us/troubleshoot/windows-client/shell-experience/modern-inbox-store-apps-troubleshooting-guidance",
      },
      {
        label: "Microsoft Copilot conversation history and account scope",
        url: "https://support.microsoft.com/en-us/microsoft-copilot/conversation-history-in-microsoft-copilot",
      },
    ],
  },
  mistralvibe: {
    parserModules: [],
    proves:
      "Use Vibe session folders to match meta.json with older messages.jsonl or newer tool-calls.jsonl records. Compare session and call IDs before ordering actions.",
    tip: "Check VIBE_HOME and session_logging.save_dir for relocated data. A fork or import can preserve earlier calls without executing them again.",
    related: ["qwencode", "powershellconsole", "prefetch"],
    references: [
      {
        label: "Mistral Vibe session logging and VIBE_HOME",
        url: "https://docs.mistral.ai/vibe/code/cli/configuration-reference",
      },
      {
        label: "Vibe local session storage, forks and imports",
        url: "https://github.com/mistralai/mistral-vibe/blob/main/docs/adr/0006-local-sessions.md",
      },
    ],
  },
  mstydatabase: {
    parserModules: [],
    proves:
      "The Msty App target looks for database files in %APPDATA%\\Msty. They can contain messages, settings and API keys. Handle the databases as sensitive evidence.",
    tip: "Check for separate workspace folders and any database sidecars the *.db pattern misses. A workspace can be shared across devices. For Msty Studio, look for exported .mstyconv or JSON files and establish which branches they include.",
    related: ["lmstudio", "ollama"],
    references: [
      {
        label: "KapeFiles Msty database scope",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Apps/MstyDatabase.tkape",
      },
      {
        label: "Msty App workspace locations and sharing",
        url: "https://docs.msty.app/how-to-guides/sync-msty-between-devices",
      },
      {
        label: "Msty Studio conversation exports and branches",
        url: "https://docs.msty.ai/studio/v3/conversations/export-import",
      },
    ],
  },
  ollama: {
    parserModules: [],
    proves:
      "Ollama writes server.log and its numbered rotations under %LOCALAPPDATA%\\Ollama. Compare the request window with model manifests in the user profile.",
    tip: "Check OLLAMA_MODELS for another store. A saved manifest does not prove a model was queried. The target skips potentially large model weights and does not recover chat text from request summaries.",
    related: ["lmstudio", "prefetch"],
    references: [
      {
        label: "Ollama Windows server logs and rotations",
        url: "https://docs.ollama.com/troubleshooting",
      },
      {
        label: "Ollama model directories and environment override",
        url: "https://docs.ollama.com/faq",
      },
      {
        label: "Ollama manifest trees and blob names",
        url: "https://github.com/ollama/ollama/blob/main/manifest/paths.go",
      },
    ],
  },
  openaicodex: {
    parserModules: [],
    proves:
      "Match the ID and working directory in a Codex session_meta record with the user’s history.jsonl, session index and rollout files. Include archived_sessions.",
    tip: "Check CODEX_HOME and the client that started the thread. A reverted thread can have several rollouts. Verify each tool result against Windows process or file activity.",
    related: ["chatgpt", "visualstudiocode", "powershellconsole"],
    references: [
      {
        label: "OpenAI Codex rollout layout and file naming",
        url: "https://github.com/openai/codex/blob/main/codex-rs/rollout/src/recorder.rs",
      },
      {
        label: "Codex message history writer and timestamp units",
        url: "https://github.com/openai/codex/blob/main/codex-rs/message-history/src/lib.rs",
      },
      {
        label: "OpenAI history and size controls",
        url: "https://developers.openai.com/codex/config-reference/",
      },
    ],
  },
  openclaw: {
    parserModules: [],
    proves:
      "On the gateway host, check .openclaw\\agents for each agent’s openclaw-agent.sqlite and older sessions folders. Compare routing keys and session IDs.",
    tip: "Preserve any WAL and SHM files. Migration can leave older transcripts alongside the database. The whole-profile target can include credentials, so limit access and avoid starting the gateway.",
    references: [
      {
        label: "OpenClaw session databases and archived transcripts",
        url: "https://docs.openclaw.ai/reference/session-management-compaction/store",
      },
      {
        label: "OpenClaw routing keys and session lifecycle",
        url: "https://docs.openclaw.ai/concepts/session",
      },
    ],
  },
  opencode: {
    parserModules: [],
    proves:
      "OpenCode keeps opencode.db under the server account’s .local\\share\\opencode directory by default. Check session_v2, session_message and session_part or the older session, message and part tables.",
    tip: "Check OPENCODE_DB, XDG_DATA_HOME and the release channel. Capture sidecars from the same snapshot. The database can also contain credentials. Verify tool results against host activity.",
    references: [
      {
        label: "OpenCode database location and sensitive contents",
        url: "https://opencode.ai/docs/cli/providers/",
      },
      {
        label: "OpenCode v2 session tables",
        url: "https://github.com/anomalyco/opencode/blob/dev/packages/core/src/database/schema.gen.ts",
      },
      {
        label: "OpenCode 1.3 session and message schema",
        url: "https://github.com/anomalyco/opencode/blob/v1.3.0/packages/opencode/src/session/session.sql.ts",
      },
    ],
  },
  qwencode: {
    parserModules: [],
    proves:
      "Qwen Code chat records link each message to a session and parent UUID. Match the filename under .qwen\\projects to its runtime status file when present.",
    tip: "Check QWEN_RUNTIME_DIR and QWEN_HOME before assuming the default directory was active. A status file alone cannot prove that the process is still running.",
    related: ["geminicli", "mistralvibe", "powershellconsole"],
    references: [
      {
        label: "Qwen Code runtime directories and sidecars",
        url: "https://github.com/QwenLM/qwen-code/blob/main/packages/core/src/config/storage.ts",
      },
      {
        label: "Qwen conversation records and parent links",
        url: "https://github.com/QwenLM/qwen-code/blob/main/packages/core/src/services/chatRecordingService.ts",
      },
    ],
  },
  roocode: {
    parserModules: [],
    proves:
      "Roo Code task folders can retain separate UI messages, API history and task metadata under rooveterinaryinc.roo-cline.",
    tip: "Check roo-cline.customStoragePath and the default profile for fallback copies. Cline uses similar filenames. Preserve the extension ID to distinguish them.",
    references: [
      {
        label: "Roo Code storage override and fallback",
        url: "https://github.com/RooCodeInc/Roo-Code/blob/main/src/utils/storage.ts",
      },
      {
        label: "Roo Code task filenames",
        url: "https://github.com/RooCodeInc/Roo-Code/blob/main/src/shared/globalFileNames.ts",
      },
    ],
  },
  trae: {
    parserModules: [],
    proves:
      "Check Trae’s roaming profile for workspace-specific state and launch logs. Compare those records with user settings under .trae.",
    tip: "The KapeFiles target covers user folders. Inspect the original project for additional settings. A configured MCP server alone cannot prove a tool ran.",
    references: [
      {
        label: "TRAE MCP overview",
        url: "https://docs.trae.ai/ide/model-context-protocol",
      },
      {
        label: "KapeFiles Windows collection paths and scope",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Apps/Trae.tkape",
      },
    ],
  },
  windowscopilotrecall: {
    parserModules: [],
    proves:
      "Recall can save snapshots of the active screen for an opted-in Windows user on a Copilot+ PC. A snapshot can place visible content on a timeline, including text that someone else wrote.",
    tip: "The KapeFiles path is a collection lead. Verify the Windows build, user, retention settings, pauses and exclusions. Windows Hello protects access. Copying a directory does not guarantee readable snapshots or establish that a user submitted a prompt.",
    related: ["microsoftcopilot", "prefetch"],
    references: [
      {
        label: "Microsoft Recall requirements and snapshot behavior",
        url: "https://support.microsoft.com/en-us/windows/ai/ai-features/retrace-your-steps-with-recall",
      },
      {
        label: "Recall storage, filters and access controls",
        url: "https://support.microsoft.com/en-us/windows/privacy/privacy-and-control-over-your-recall-experience",
      },
      {
        label: "KapeFiles Recall collection directory",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Windows/WindowsCopilotRecall.tkape",
      },
    ],
  },
  windsurf: {
    parserModules: [],
    proves:
      "Check .codeium\\windsurf\\cascade for retained Cascade history and the editor’s workspaceStorage for the project mapping. Preserve memories and local file history separately.",
    tip: "Treat serialized session files as opaque until the format is verified. Also check %APPDATA%\\devin\\mcp_config.json. The editor’s discovery settings alone cannot establish a connection.",
    related: ["devin", "cursor", "visualstudiocode", "prefetch"],
    references: [
      {
        label:
          "Devin Desktop troubleshooting and the Cascade history directory",
        url: "https://docs.devin.ai/desktop/troubleshooting/windsurf-common-issues",
      },
      {
        label: "Cascade configuration and editor discovery paths",
        url: "https://docs.devin.ai/windsurf/plugins/cascade/mcp",
      },
      {
        label: "KapeFiles Windows collection paths and scope",
        url: "https://github.com/EricZimmerman/KapeFiles/blob/d5f29d4cdf7aca334d088d41e819bd965e427871/Targets/Apps/Windsurf.tkape",
      },
    ],
  },
  zed: {
    parserModules: [],
    proves:
      "Zed’s native agent threads live in %LOCALAPPDATA%\\Zed\\threads\\threads.db. Check parent IDs and folder paths to distinguish child threads from separate projects.",
    tip: "Preserve SQLite sidecars. A migration can initialize created_at from updated_at. External agents can keep their own history outside Zed.",
    references: [
      {
        label: "Zed agent database schema and migrations",
        url: "https://github.com/zed-industries/zed/blob/main/crates/agent/src/db.rs",
      },
      {
        label: "Zed platform data and log directories",
        url: "https://github.com/zed-industries/zed/blob/main/crates/paths/src/paths.rs",
      },
    ],
  },
};
