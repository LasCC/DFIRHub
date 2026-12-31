import { focusPopoverInvoker } from "../ui/dialog";
import { onSearchShortcut } from "./keyboardNavigation";

// The dialog opens synchronously. Keep the form usable while the result list,
// inspectors and React load, including the first keystrokes on slow networks.
export function bindQuickFind(path: string) {
  const trigger = document.querySelector<HTMLButtonElement>(
    "[data-search-trigger]"
  );
  const dialog = document.querySelector<HTMLDialogElement>("#quick-find");
  const form = dialog?.querySelector("form");
  const input = form?.querySelector("input");
  if (!(trigger && dialog && form && input)) {
    return;
  }

  let unmount: (() => void) | undefined;
  const reset = () => {
    unmount?.();
    unmount = undefined;
    form.reset();
    dialog.replaceChildren(form);
  };
  const load = async () => {
    const search = await import("../search/Search").catch(() => null);
    if (!search) {
      // Keep native form submission available if a chunk cannot be loaded.
      input.placeholder = "Search Windows artifacts";
      return;
    }
    if (dialog.isConnected && dialog.open && !unmount) {
      unmount = search.mountSearch(dialog, path, input.value);
    }
  };
  const open = () => {
    focusPopoverInvoker();
    dialog.showModal();
    load();
  };
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    open();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      reset();
    }
  });
  const unsubscribe = onSearchShortcut(
    () => dialog.open,
    () => (dialog.open ? dialog.close() : open())
  );
  if (dialog.open) {
    load();
  }
  return () => {
    unsubscribe();
    dialog.close();
    unmount?.();
    unmount = undefined;
  };
}
