import { useEffect, useState } from "react";

import { batchCommandColor } from "../../lib/highlightShared";
import { highlightOnClient } from "../../lib/shikiClient";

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

export function CodeBlock({ code, language, flush = false }: CodeBlockProps) {
  const [highlightedHtml, setHighlightedHtml] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function highlight() {
      try {
        const html = await highlightOnClient(
          code,
          languageMap[language] || "text",
          language === "batch" ? [batchCommandColor] : []
        );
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
    </div>
  );
}
