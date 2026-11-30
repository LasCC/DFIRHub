import { useEffect, useRef } from "react";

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

const installLightDismissFallback = (dialog: HTMLDialogElement) => {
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
};

export function useModalDialog(onClose: () => void) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    const handleClose = () => onCloseRef.current();
    dialog.addEventListener("close", handleClose);
    const removeLightDismissFallback = supportsClosedBy()
      ? undefined
      : installLightDismissFallback(dialog);

    return () => {
      dialog.removeEventListener("close", handleClose);
      removeLightDismissFallback?.();
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  return dialogRef;
}
