import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => null;
const assumeNonMacPlatform = () => false;

export const detectMacPlatform = () => navigator.userAgent.includes("Mac");

/**
 * True on macOS, so shortcut hints can show ⌘ there and Ctrl elsewhere.
 * The server render and hydration assume another platform.
 */
export function useIsMac(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    detectMacPlatform,
    assumeNonMacPlatform
  );
}
