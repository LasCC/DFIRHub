import { useHighlightedCode } from "../../hooks/useHighlightedCode";
import type { CodeBlockProps } from "../../lib/highlightShared";

export const CodeBlock = ({ code, language }: CodeBlockProps) => {
  const highlightedHtml = useHighlightedCode(code, language);

  if (!highlightedHtml) {
    return (
      <pre className="overflow-x-auto bg-console p-4 text-xs">
        <code className="whitespace-pre-wrap font-mono text-console-foreground">
          {code}
        </code>
      </pre>
    );
  }

  return (
    <div
      className="shiki-wrapper"
      dangerouslySetInnerHTML={{ __html: highlightedHtml }}
    />
  );
};
