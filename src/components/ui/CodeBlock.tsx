import { useEffect, useState } from "react";
import { codeToHtml } from "shiki";
import type { ShikiTransformer } from "shiki";

interface CodeBlockProps {
  code: string;
  language: "powershell" | "batch" | "bash" | "shell" | "text" | "xml";
  flush?: boolean;
}

const languageMap: Record<string, string> = {
  bash: "bash",
  batch: "bat",
  powershell: "powershell",
  shell: "bash",
  text: "text",
  xml: "xml",
};

// Vesper shows batch keywords in gray, so "reg" at the start of a line read
// dimmer than a PowerShell cmdlet. Give it the theme's function colors.
const BATCH_COMMANDS = new Set(["reg"]);
const COMMAND_STYLE = "--shiki-dark:#FFC799;--shiki-light:#6F42C1";

const batchCommandColor: ShikiTransformer = {
  span(node, _line, col, _lineElement, token) {
    if (col === 0 && BATCH_COMMANDS.has(token.content.toLowerCase())) {
      node.properties.style = COMMAND_STYLE;
    }
  },
};

export function CodeBlock({ code, language, flush = false }: CodeBlockProps) {
  const [highlightedHtml, setHighlightedHtml] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function highlight() {
      try {
        const html = await codeToHtml(code, {
          defaultColor: false,
          lang: languageMap[language] || "text",
          themes: {
            dark: "vesper",
            light: "github-light",
          },
          transformers: language === "batch" ? [batchCommandColor] : [],
        });
        if (mounted) {
          setHighlightedHtml(html);
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Shiki highlighting error:", error);
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    highlight();

    return () => {
      mounted = false;
    };
  }, [code, language]);

  if (isLoading) {
    return (
      <pre
        className={`overflow-x-auto bg-console p-4 text-xs ${flush ? "" : "rounded-lg border border-console-line"}`}
      >
        <code className="whitespace-pre-wrap font-mono text-console-foreground">
          {code}
        </code>
      </pre>
    );
  }

  return (
    <div className={flush ? "shiki-wrapper shiki-flush" : "shiki-wrapper"}>
      <div
        className="shiki-content"
        dangerouslySetInnerHTML={{ __html: highlightedHtml }}
      />
      <style>{`
				.shiki-wrapper .shiki,
				.shiki-wrapper pre {
					margin: 0;
					padding: 1rem;
					border-radius: 0.5rem;
					overflow-x: auto;
					max-height: 24rem;
					font-size: 13px;
					font-weight: 700;
					line-height: 1.6;
					background: var(--console) !important;
					border: 1px solid var(--console-line);
				}
				.shiki-flush .shiki,
				.shiki-flush pre {
					border: 0;
					border-radius: 0;
				}
				.shiki-wrapper .shiki code,
				.shiki-wrapper pre code {
					font-family: var(--font-mono);
					white-space: pre-wrap;
					word-break: break-word;
					background: transparent !important;
				}
			`}</style>
    </div>
  );
}
