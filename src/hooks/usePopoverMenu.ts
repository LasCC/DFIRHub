import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

const MENU_EDGE_GAP_PX = 6;
const MENU_ITEM_SELECTOR = "button:not(:disabled)";
const MENU_NAVIGATION_KEYS = new Set(["ArrowDown", "ArrowUp", "Home", "End"]);

const supportsInvokerCommands = () =>
  "commandForElement" in HTMLButtonElement.prototype;
const supportsAnchorPositioning = () =>
  CSS.supports("position-area", "block-end");
const supportsFocusgroup = () => "focusGroup" in HTMLElement.prototype;

const loadPopoverPolyfillWhenMissing = async () => {
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    await import("@oddbird/popover-polyfill");
  }
};

const enabledMenuItems = (group: HTMLElement) =>
  [...group.querySelectorAll<HTMLButtonElement>(MENU_ITEM_SELECTOR)].filter(
    (item) => item.closest("[focusgroup]") === group
  );

const placeMenuUnderTrigger = (menu: HTMLElement, trigger: HTMLElement) => {
  const triggerBounds = trigger.getBoundingClientRect();
  const menuBounds = menu.getBoundingClientRect();
  const fitsBelow =
    triggerBounds.bottom + MENU_EDGE_GAP_PX + menuBounds.height <=
    window.innerHeight;
  const top = fitsBelow
    ? triggerBounds.bottom + MENU_EDGE_GAP_PX
    : Math.max(
        MENU_EDGE_GAP_PX,
        triggerBounds.top - MENU_EDGE_GAP_PX - menuBounds.height
      );
  const left = Math.min(
    Math.max(MENU_EDGE_GAP_PX, triggerBounds.right - menuBounds.width),
    window.innerWidth - menuBounds.width - MENU_EDGE_GAP_PX
  );
  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;
};

const installArrowKeyNavigationFallback = (group: HTMLElement) => {
  group.setAttribute("role", "menu");
  for (const item of group.querySelectorAll("button:not([role])")) {
    item.setAttribute("role", "menuitem");
  }
  const moveFocus = (event: KeyboardEvent) => {
    if (!MENU_NAVIGATION_KEYS.has(event.key)) {
      return;
    }
    const items = enabledMenuItems(group);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1) {
      return;
    }
    const lastIndex = items.length - 1;
    const nextIndexByKey: Record<string, number> = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current - 1 + items.length) % items.length,
      End: lastIndex,
      Home: 0,
    };
    event.preventDefault();
    items[nextIndexByKey[event.key] ?? current]?.focus({ preventScroll: true });
  };
  group.addEventListener("keydown", moveFocus);
  return () => group.removeEventListener("keydown", moveFocus);
};

export function usePopoverMenu() {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const enterMenuOnOpenRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    loadPopoverPolyfillWhenMissing();
    const trigger = triggerRef.current;
    if (trigger && !supportsInvokerCommands()) {
      trigger.setAttribute("popovertarget", menuId);
    }
    const group = groupRef.current;
    if (group && !supportsFocusgroup()) {
      return installArrowKeyNavigationFallback(group);
    }
  }, [menuId]);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) {
      return;
    }
    let restoreFocusToTrigger = false;
    const rememberFocusBeforeClose = (event: Event) => {
      if ((event as ToggleEvent).newState === "closed") {
        restoreFocusToTrigger = menu.contains(document.activeElement);
      }
    };
    const handleToggle = (event: Event) => {
      const opened = (event as ToggleEvent).newState === "open";
      setIsOpen(opened);
      if (!opened) {
        enterMenuOnOpenRef.current = false;
        if (restoreFocusToTrigger) {
          restoreFocusToTrigger = false;
          triggerRef.current?.focus();
        }
        return;
      }
      const trigger = triggerRef.current;
      if (trigger && !supportsAnchorPositioning()) {
        placeMenuUnderTrigger(menu, trigger);
      }
      if (enterMenuOnOpenRef.current && groupRef.current) {
        enterMenuOnOpenRef.current = false;
        enabledMenuItems(groupRef.current)[0]?.focus();
      }
    };
    menu.addEventListener("beforetoggle", rememberFocusBeforeClose);
    menu.addEventListener("toggle", handleToggle);
    return () => {
      menu.removeEventListener("beforetoggle", rememberFocusBeforeClose);
      menu.removeEventListener("toggle", handleToggle);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeWhenFocusLeaves = (event: FocusEvent) => {
      const target = event.target as Node;
      const focusStayedInMenu =
        menuRef.current?.contains(target) || triggerRef.current === target;
      if (!focusStayedInMenu) {
        menuRef.current?.hidePopover();
      }
    };
    document.addEventListener("focusin", closeWhenFocusLeaves);
    return () => document.removeEventListener("focusin", closeWhenFocusLeaves);
  }, [isOpen]);

  const handleTriggerKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        enterMenuOnOpenRef.current = true;
        return;
      }
      if (event.key !== "ArrowDown") {
        return;
      }
      event.preventDefault();
      if (isOpen && groupRef.current) {
        enabledMenuItems(groupRef.current)[0]?.focus();
        return;
      }
      enterMenuOnOpenRef.current = true;
      triggerRef.current?.click();
    },
    [isOpen]
  );

  const runAndClose = useCallback((action: () => void) => {
    action();
    menuRef.current?.hidePopover();
  }, []);

  return {
    groupRef,
    handleTriggerKeyDown,
    isOpen,
    menuId,
    menuRef,
    runAndClose,
    triggerRef,
  };
}
