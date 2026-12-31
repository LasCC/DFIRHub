import { useEffect, useRef } from "react";

import { installLightDismissFallback } from "@/components/ui/dialog";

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
    const removeLightDismissFallback = installLightDismissFallback(dialog);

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
