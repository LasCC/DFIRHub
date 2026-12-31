// The button handles clicks, taps and light dismissal without JavaScript.
// Delegate the hover and focus fallback so it also covers replaced React panels.
if (!("interestForElement" in HTMLButtonElement.prototype)) {
  const hover = ({ target, type, pointerType }: PointerEvent) => {
    if (
      pointerType === "touch" ||
      !(target instanceof HTMLElement && target.matches(".info-hint"))
    ) {
      return;
    }
    const tip = target.querySelector<HTMLElement>("[popover]");
    const open = type === "pointerenter";
    if (!tip || tip.matches(":popover-open") === open) {
      return;
    }
    // Let the pointer cross the gap between the button and its hint.
    window.setTimeout(
      () => {
        if (
          tip.isConnected &&
          target.matches(":hover") === open &&
          !target.matches(":focus-within")
        ) {
          tip.togglePopover(open);
        }
      },
      open ? 220 : 160
    );
  };

  const focusHint = ({ target, type }: FocusEvent) => {
    if (!(
      target instanceof HTMLButtonElement && target.matches(".info-hint button")
    )) {
      return;
    }
    const tip = target.popoverTargetElement;
    if (tip instanceof HTMLElement) {
      if (type === "focusout") {
        tip.hidePopover();
      } else if (target.matches(":focus-visible")) {
        tip.showPopover();
      }
    }
  };

  document.addEventListener("pointerenter", hover, true);
  document.addEventListener("pointerleave", hover, true);
  document.addEventListener("focusin", focusHint);
  document.addEventListener("focusout", focusHint);
}
