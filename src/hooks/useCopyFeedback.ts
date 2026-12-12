import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Keyed variant — tracks which specific item was copied (e.g. by ID or path).
 * Returns [copiedKey, triggerCopied] — `copiedKey` matches the last key for `duration` ms.
 */
export function useCopyFeedbackKeyed<T>(
  duration = 2000
): [T | null, (key: T) => void] {
  const [copiedKey, setCopiedKey] = useState<T | null>(null);
  // eslint-disable-next-line unicorn/no-useless-undefined -- React 19 requires explicit initial value
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  const triggerCopied = useCallback(
    (key: T) => {
      setCopiedKey(key);
      clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopiedKey(null), duration);
    },
    [duration]
  );

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  return [copiedKey, triggerCopied];
}

/**
 * Hook for copy-to-clipboard feedback with proper cleanup.
 * Returns [copied, triggerCopied] — `copied` is true for `duration` ms after calling `triggerCopied`.
 */
export function useCopyFeedback(duration?: number): [boolean, () => void] {
  const [copied, trigger] = useCopyFeedbackKeyed<true>(duration);
  const triggerCopied = useCallback(() => trigger(true), [trigger]);
  return [copied === true, triggerCopied];
}
