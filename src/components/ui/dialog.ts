const supportsClosedBy = () => "closedBy" in HTMLDialogElement.prototype;

const isPointerOutsideDialog = (
  event: PointerEvent,
  dialog: HTMLDialogElement
) => {
  const bounds = dialog.getBoundingClientRect();
  return (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  );
};

export function installLightDismissFallback(dialog: HTMLDialogElement) {
  if (supportsClosedBy()) {
    return;
  }
  let pressStartedOutside = false;
  const handlePointerDown = (event: PointerEvent) => {
    pressStartedOutside = isPointerOutsideDialog(event, dialog);
  };
  const handlePointerUp = (event: PointerEvent) => {
    if (pressStartedOutside && isPointerOutsideDialog(event, dialog)) {
      dialog.close();
    }
  };
  dialog.addEventListener("pointerdown", handlePointerDown);
  dialog.addEventListener("pointerup", handlePointerUp);
  return () => {
    dialog.removeEventListener("pointerdown", handlePointerDown);
    dialog.removeEventListener("pointerup", handlePointerUp);
  };
}

export function focusPopoverInvoker() {
  // Opening a modal hides the popover. Make its invoker the return target.
  const popover = document.activeElement?.closest("[popover]")?.id;
  if (popover) {
    document
      .querySelector<HTMLElement>(`[popovertarget="${CSS.escape(popover)}"]`)
      ?.focus({ preventScroll: true });
  }
}
