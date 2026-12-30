import { memo, useMemo } from "react";
import type { ReactNode } from "react";

import { useHighlightedCode } from "../../hooks/useHighlightedCode";
import { useScriptHighlight } from "../../hooks/useScriptHighlight";
import type { CodeBlockProps } from "../../lib/highlightShared";
import { scriptBlocks, tokenNames } from "../../lib/scriptBlocks";

const ShortCode = ({ code, language }: CodeBlockProps) => {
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

const ScriptBlock = memo(
  ({
    text,
    start,
    ranges,
  }: {
    text: string;
    start: number;
    ranges?: Uint32Array;
  }) => {
    const tokens: ReactNode[] = [];
    let previous = 0;
    if (ranges) {
      for (let i = 0; i < ranges.length; i += 3) {
        const from = ranges[i] - start;
        const to = ranges[i + 1] - start;
        if (from > previous) {
          tokens.push(text.slice(previous, from));
        }
        tokens.push(
          <span key={from} className={`tok-${tokenNames[ranges[i + 2]]}`}>
            {text.slice(from, to)}
          </span>
        );
        previous = to;
      }
      tokens.push(text.slice(previous));
    }
    // A block would insert extra newlines into innerText. An inline block
    // isolates layout while preserving the original text at each boundary.
    return (
      <span className="inline-block w-full align-top">
        {ranges ? tokens : text}
      </span>
    );
  }
);

ScriptBlock.displayName = "ScriptBlock";

const LongCode = ({ code, language }: CodeBlockProps) => {
  const blocks = useMemo(() => scriptBlocks(code), [code]);
  const { pre, highlight } = useScriptHighlight({ code, language });

  return (
    <div className="shiki-wrapper">
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard scroll target throughout tokenization. */}
      <pre className="shiki" ref={pre} tabIndex={0}>
        <code className="tok-text block">
          {blocks.map(({ firstLine, start, text }, index) => (
            <ScriptBlock
              key={firstLine}
              start={start}
              text={text}
              ranges={highlight?.get(index)}
            />
          ))}
        </code>
      </pre>
    </div>
  );
};

export const CodeBlock = (props: CodeBlockProps) =>
  props.code.length > 24_000 ? (
    <LongCode {...props} />
  ) : (
    <ShortCode {...props} />
  );
