import { ArrowUpLeft, Loader2, Search, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type {
  ComponentProps,
  CSSProperties,
  KeyboardEvent,
  ReactNode,
} from "react";

import { useModalDialog } from "@/hooks/useModalDialog";

import { focusPopoverInvoker } from "./dialog";

import "@/components/search/palette.css";

// On phones the keyboard can cover part of the layout viewport.
function fitKeyboard(dialog: HTMLDialogElement | null) {
  const viewport = window.visualViewport;
  if (!dialog || !viewport) {
    return;
  }
  const resize = () => {
    const inset =
      viewport.scale === 1 && viewport.height < window.innerHeight - 1;
    dialog.style.top = inset ? `calc(${viewport.offsetTop}px + 0.75rem)` : "";
    dialog.style.maxHeight = inset ? `calc(${viewport.height}px - 1.5rem)` : "";
    dialog.toggleAttribute("data-short", viewport.height < 415);
    dialog.toggleAttribute("data-compact", viewport.height < 270);
  };
  resize();
  viewport.addEventListener("resize", resize);
  viewport.addEventListener("scroll", resize);
  return () => {
    viewport.removeEventListener("resize", resize);
    viewport.removeEventListener("scroll", resize);
  };
}

const CommandContext = createContext({
  label: "",
  listId: "",
  selectedValue: "",
});
const enabledOption = '[role="option"]:not(:disabled)';

function optionId(listId: string, value: string) {
  return `${listId}-${encodeURIComponent(value)}`;
}

// Only the text field drives the list. Filters, buttons and the scrollable
// preview keep their native keys, including Escape for the enclosing dialog.
function navigateOptions(
  event: KeyboardEvent<HTMLDivElement>,
  select: (value: string) => void
) {
  if (
    !(event.target instanceof HTMLInputElement) ||
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.keyCode === 229
  ) {
    return;
  }
  const { key, ctrlKey, metaKey, altKey } = event;
  const down = key === "ArrowDown" || (ctrlKey && (key === "n" || key === "j"));
  const up = key === "ArrowUp" || (ctrlKey && (key === "p" || key === "k"));
  if (!(down || up || key === "Home" || key === "End" || key === "Enter")) {
    return;
  }
  event.preventDefault();
  const options = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(enabledOption),
  ];
  const current = options.findIndex((item) => item.ariaSelected === "true");
  if (key === "Enter") {
    options[current]?.click();
    return;
  }
  let next: HTMLButtonElement | undefined =
    options[current + (down ? 1 : -1)] ?? (down ? options[0] : options.at(-1));
  if (key === "Home" || (up && metaKey)) {
    next = options[0];
  } else if (key === "End" || (down && metaKey)) {
    next = options.at(-1);
  } else if (altKey) {
    const group = options[current]?.closest('[role="group"]');
    const sibling = down
      ? group?.nextElementSibling
      : group?.previousElementSibling;
    next = sibling?.querySelector<HTMLButtonElement>(enabledOption) ?? next;
  }
  if (next) {
    select(next.value);
  }
}

interface CommandPaletteProps {
  accent?: string;
  children: ReactNode;
  label: string;
  className?: string;
  onSelectionChange: (value: string) => void;
  selectedValue: string;
}

const CommandDialog = ({
  onClose,
  className,
  ...props
}: CommandPaletteProps & { onClose: () => void }) => {
  const dialog = useModalDialog(onClose);

  useLayoutEffect(() => {
    focusPopoverInvoker();
    const node = dialog.current;
    return () => node?.close();
  }, [dialog]);

  return (
    <dialog
      aria-label={props.label}
      closedby="any"
      ref={dialog}
      className={`palette-dialog flex-col overflow-hidden text-foreground ${className ?? ""}`}
    >
      <CommandPalette {...props} />
    </dialog>
  );
};

const CommandPalette = ({
  accent,
  children,
  className,
  label,
  onSelectionChange,
  selectedValue,
}: CommandPaletteProps) => {
  const body = useRef<HTMLDivElement>(null);
  const listId = useId();
  const context = useMemo(
    () => ({ label, listId, selectedValue }),
    [label, listId, selectedValue]
  );
  const hoverTimer = useRef<number | undefined>(undefined);
  const cancelHover = useCallback(
    () => window.clearTimeout(hoverTimer.current),
    []
  );
  useEffect(() => cancelHover, [cancelHover]);

  useLayoutEffect(
    () => fitKeyboard(body.current?.closest("dialog") ?? null),
    []
  );

  // A later batch of results may insert new groups before the selected item.
  // Choose the first enabled option only if the previous one is gone.
  useLayoutEffect(() => {
    const root = body.current;
    if (!root || root.querySelector('[role="option"][aria-selected="true"]')) {
      return;
    }
    const first =
      root.querySelector<HTMLButtonElement>(enabledOption)?.value ?? "";
    if (first !== selectedValue) {
      onSelectionChange(first);
    }
  });

  return (
    <div
      ref={body}
      role="presentation"
      style={{ "--console-accent": accent } as CSSProperties}
      className={`contents ${className ?? ""}`}
      onPointerMove={(event) => {
        // Crossing the list to reach a footer action must not change its target.
        cancelHover();
        if (
          event.pointerType !== "mouse" ||
          !(event.target instanceof Element)
        ) {
          return;
        }
        const item = event.target.closest<HTMLButtonElement>(enabledOption);
        if (item && item.value !== selectedValue) {
          hoverTimer.current = window.setTimeout(() => {
            if (item.matches(":hover:enabled")) {
              onSelectionChange(item.value);
            }
          }, 90);
        }
      }}
      onPointerLeave={cancelHover}
      onPointerDownCapture={cancelHover}
      onKeyDown={(event) => {
        cancelHover();
        navigateOptions(event, onSelectionChange);
      }}
    >
      <CommandContext value={context}>{children}</CommandContext>
    </div>
  );
};

const CommandInput = ({
  onValueChange,
  value,
  ...props
}: ComponentProps<"input"> & { onValueChange: (value: string) => void }) => {
  const { label, listId, selectedValue } = useContext(CommandContext);
  return (
    <div className="command-field flex shrink-0 items-center">
      <Search
        aria-hidden="true"
        className="size-5 shrink-0 text-console-accent"
      />
      <input
        role="combobox"
        aria-label={label}
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={
          selectedValue ? optionId(listId, selectedValue) : undefined
        }
        aria-autocomplete="list"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent caret-console-accent outline-none!"
        enterKeyHint="go"
        spellCheck={false}
        onChange={(event) => onValueChange(event.target.value)}
        value={value}
        {...props}
      />
      <button
        aria-label="Clear search"
        className="focus-ring -mx-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-overlay/5 hover:text-foreground"
        onClick={() => onValueChange("")}
        onMouseDown={(event) => event.preventDefault()}
        type="button"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
      <form method="dialog" className="contents">
        <button
          type="submit"
          aria-keyshortcuts="Escape"
          className="focus-ring h-10 shrink-0 rounded-sm text-console-accent text-sm hover:text-foreground sm:h-6 sm:border sm:border-overlay/10 sm:px-1.5 sm:text-muted-foreground sm:text-xs sm:hover:bg-overlay/5"
        >
          <span className="hidden sm:inline">
            Esc<span className="sr-only"> to close search</span>
          </span>
          <span className="sm:hidden">
            Cancel<span className="sr-only"> search</span>
          </span>
        </button>
      </form>
    </div>
  );
};

const CommandList = ({
  label,
  ...props
}: ComponentProps<"div"> & { label: string }) => {
  const { listId } = useContext(CommandContext);
  return (
    <div
      // A native select cannot display grouped references with path previews.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="listbox"
      aria-label={label}
      id={listId}
      className="scroll-viewport h-full min-h-0 overflow-x-hidden overscroll-contain"
      {...props}
    />
  );
};

const CommandGroup = ({
  children,
  heading,
}: {
  children: ReactNode;
  heading?: string;
}) => {
  const id = useId();
  return (
    // An optgroup can only be used inside a native select.
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    <div role="group" aria-labelledby={heading ? id : undefined}>
      {heading && (
        <div className="command-group-heading text-muted-foreground" id={id}>
          {heading}
        </div>
      )}
      {children}
    </div>
  );
};

interface CommandItemProps {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  onSelect: () => void;
  value: string;
}

const CommandItem = ({
  children,
  className,
  disabled,
  onSelect,
  value,
}: CommandItemProps) => {
  const { listId, selectedValue } = useContext(CommandContext);
  return (
    <button
      type="button"
      // The input owns keyboard focus and announces the active option.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="option"
      tabIndex={-1}
      id={optionId(listId, value)}
      value={value}
      aria-selected={!disabled && value === selectedValue}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onSelect}
      className={`group flex w-full select-none items-center text-left disabled:pointer-events-none disabled:opacity-50 ${className ?? ""}`}
    >
      {children}
    </button>
  );
};

const CommandLoading = ({ label = "Searching…" }: { label?: string }) => (
  <output className="flex h-[min(24rem,54dvh)] items-center justify-center gap-2 text-muted-foreground text-sm">
    <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
    {label}
  </output>
);

const CommandEmpty = ({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) => (
  <div className="flex items-start gap-3 px-2.5 py-5 text-muted-foreground text-sm">
    <img alt="" className="size-9 shrink-0" src="/sources/loupe.svg" />
    <div className="min-w-0 space-y-1">
      <output className="block wrap-anywhere font-medium text-foreground">
        {title}
      </output>
      {children}
    </div>
  </div>
);

const CommandSuggestions = ({
  onSelect,
  suggestions,
}: {
  onSelect: (query: string) => void;
  suggestions: readonly string[];
}) => (
  <CommandGroup heading="Suggested searches">
    {suggestions.map((query) => (
      <CommandItem key={query} onSelect={() => onSelect(query)} value={query}>
        <Search aria-hidden="true" className="size-4 text-muted-foreground" />
        {query}
        <ArrowUpLeft
          aria-hidden="true"
          className="ml-auto size-4 text-muted-foreground"
        />
      </CommandItem>
    ))}
  </CommandGroup>
);

export {
  CommandDialog,
  CommandPalette,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandLoading,
  CommandSuggestions,
};
