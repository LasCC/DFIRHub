import * as Dialog from "@radix-ui/react-dialog";
import { Command as CommandPrimitive, useCommandState } from "cmdk";
import { ArrowUpLeft, Loader2, Search, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type {
  ComponentProps,
  CSSProperties,
  ReactElement,
  ReactNode,
} from "react";

import "@/components/search/palette.css";

function getReturnFocus() {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) {
    return null;
  }
  // Moving focus to the palette closes the reference outline popover.
  const popover = active.closest("[popover]")?.id;
  return popover
    ? document.querySelector<HTMLElement>(
        `[popovertarget="${CSS.escape(popover)}"]`
      )
    : active;
}

// On phones the keyboard can cover part of the layout viewport.
function fitKeyboard(dialog: HTMLDivElement | null) {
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

interface CommandDialogProps extends Pick<
  Dialog.DialogProps,
  "open" | "onOpenChange" | "children"
> {
  accent?: string;
  label: string;
  className?: string;
  onSelectionChange: (value: string) => void;
  selectedValue: string;
  trigger?: ReactElement;
}

const CommandDialog = ({
  accent,
  children,
  className,
  label,
  onSelectionChange,
  selectedValue,
  trigger,
  ...props
}: CommandDialogProps) => {
  const previousFocus = useRef<HTMLElement | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const cancelHover = useCallback(
    () => window.clearTimeout(hoverTimer.current),
    []
  );
  useEffect(() => cancelHover, [cancelHover]);

  return (
    <Dialog.Root {...props}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs dark:bg-black/55" />
        <Dialog.Content
          aria-describedby={undefined}
          ref={fitKeyboard}
          style={{ "--console-accent": accent } as CSSProperties}
          className={`palette-dialog fixed left-1/2 z-50 flex -translate-x-1/2 flex-col overflow-hidden text-foreground ${className ?? ""}`}
          onOpenAutoFocus={() => {
            previousFocus.current = getReturnFocus();
          }}
          onCloseAutoFocus={(event) => {
            if (previousFocus.current?.isConnected) {
              event.preventDefault();
              previousFocus.current.focus({ preventScroll: true });
            }
          }}
        >
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          <CommandPrimitive
            className="flex min-h-0 flex-col"
            disablePointerSelection
            label={label}
            loop
            onPointerMove={(event) => {
              // Crossing the list to reach a footer action must not change its target.
              cancelHover();
              if (
                event.pointerType !== "mouse" ||
                !(event.target instanceof Element)
              ) {
                return;
              }
              const item = event.target.closest<HTMLElement>(
                '[cmdk-item]:not([aria-disabled="true"])'
              );
              const value = item?.dataset.value;
              if (item && value && value !== selectedValue) {
                hoverTimer.current = window.setTimeout(() => {
                  if (item.isConnected && item.matches(":hover")) {
                    onSelectionChange(value);
                  }
                }, 90);
              }
            }}
            onPointerLeave={cancelHover}
            onPointerDownCapture={cancelHover}
            onKeyDownCapture={(event) => {
              cancelHover();
              // Let controls and scrollable details handle their own keys.
              if (
                event.key !== "Tab" &&
                event.key !== "Escape" &&
                !(event.target instanceof HTMLInputElement)
              ) {
                event.stopPropagation();
              }
            }}
            onValueChange={onSelectionChange}
            shouldFilter={false}
            value={selectedValue}
          >
            {children}
          </CommandPrimitive>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

const CommandInput = ({
  onValueChange,
  value,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) => (
  <div
    className="flex shrink-0 items-center gap-2.5 border-b border-overlay/10 px-3.5 sm:gap-3 sm:px-5"
    cmdk-input-wrapper=""
  >
    <Search
      aria-hidden="true"
      className="size-5 shrink-0 text-console-accent"
    />
    <CommandPrimitive.Input
      autoCapitalize="none"
      className="h-14 min-w-0 flex-1 bg-transparent text-base caret-console-accent outline-none! placeholder:text-muted-foreground sm:h-[60px]"
      enterKeyHint="go"
      spellCheck={false}
      onValueChange={onValueChange}
      value={value}
      {...props}
    />
    {value && (
      <button
        aria-label="Clear search"
        className="focus-ring -mx-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-overlay/5 hover:text-foreground"
        onClick={() => onValueChange?.("")}
        onMouseDown={(event) => event.preventDefault()}
        type="button"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    )}
    <Dialog.Close
      aria-keyshortcuts="Escape"
      className="focus-ring h-10 shrink-0 rounded-sm text-console-accent text-sm hover:text-foreground sm:h-6 sm:border sm:border-overlay/10 sm:px-1.5 sm:text-muted-foreground sm:text-xs sm:hover:bg-overlay/5"
    >
      <span className="hidden sm:inline">
        Esc<span className="sr-only"> to close search</span>
      </span>
      <span className="sm:hidden">
        Cancel<span className="sr-only"> search</span>
      </span>
    </Dialog.Close>
  </div>
);

const CommandList = (props: ComponentProps<typeof CommandPrimitive.List>) => {
  const listRef = useRef<HTMLDivElement>(null);
  const selection = useCommandState((state) => state.value);
  const query = useCommandState((state) => state.search);
  const previousQuery = useRef(query);

  // cmdk sets the active descendant on arrow moves, but misses the first
  // selected option when a new set of results mounts.
  useLayoutEffect(() => {
    const list = listRef.current;
    const input = list?.closest("[cmdk-root]")?.querySelector("[cmdk-input]");
    if (!list || !input) {
      return;
    }
    if (previousQuery.current !== query) {
      previousQuery.current = query;
      list.scrollTop = 0;
    }
    const selected = selection && list.querySelector('[aria-selected="true"]');
    for (const element of [list, input]) {
      if (selected) {
        element.setAttribute("aria-activedescendant", selected.id);
      } else {
        element.removeAttribute("aria-activedescendant");
      }
    }
  }, [query, selection]);

  return (
    <CommandPrimitive.List
      ref={listRef}
      className="scroll-viewport h-full min-h-0 overflow-x-hidden overscroll-contain"
      {...props}
    />
  );
};

const CommandGroup = (
  props: Pick<
    ComponentProps<typeof CommandPrimitive.Group>,
    "children" | "heading"
  >
) => (
  <CommandPrimitive.Group
    className="[&+[cmdk-group]]:mt-2 [&+[cmdk-group]]:border-overlay/10 [&+[cmdk-group]]:border-t [&+[cmdk-group]]:pt-1.5 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:text-xs"
    {...props}
  />
);

const CommandItem = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) => (
  <CommandPrimitive.Item
    className={`group flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 sm:min-h-10 ${className ?? ""}`}
    {...props}
  />
);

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
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandLoading,
  CommandSuggestions,
};
