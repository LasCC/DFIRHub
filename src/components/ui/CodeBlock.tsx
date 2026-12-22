import { useHighlightedCode } from "../../hooks/useHighlightedCode";
import type { CodeBlockProps } from "../../lib/highlightShared";

export const CodeBlock = ({ code, language }: CodeBlockProps) => {
  const highlightedHtml = useHighlightedCode(code, language);

  if (!highlightedHtml) {
    return (
      <div className="shiki-wrapper">
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Match Shiki's keyboard-scrollable script. */}
        <pre tabIndex={0}>
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <div
      className="shiki-wrapper"
      dangerouslySetInnerHTML={{ __html: highlightedHtml }}
    />
  );
};
