import type { DialogProps } from "@radix-ui/react-dialog";
import { Command as CommandPrimitive, useCommandState } from "cmdk";
import { Search } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CommandDialogProps extends Pick<
  DialogProps,
  "open" | "onOpenChange" | "children"
> {
  label: string;
  onSelectionChange?: (value: string) => void;
  selectedValue?: string;
  trigger?: ReactElement;
}

const CommandDialog = ({
  children,
  label,
  onSelectionChange,
  selectedValue,
  trigger,
  ...props
}: CommandDialogProps) => {
  const previousFocus = useRef<HTMLElement | null>(null);
  return (
    <Dialog {...props}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          const active = document.activeElement;
          previousFocus.current =
            active instanceof HTMLElement && active !== document.body
              ? active
              : null;
        }}
        onCloseAutoFocus={(event) => {
          if (previousFocus.current?.isConnected) {
            event.preventDefault();
            previousFocus.current.focus({ preventScroll: true });
          }
        }}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <CommandPrimitive
          className="flex min-h-0 flex-col"
          label={label}
          onKeyDownCapture={(event) => {
            // Let Enter activate a focused control instead of the selected result.
            if (
              event.key === "Enter" &&
              event.target instanceof HTMLElement &&
              event.target.closest("button, a")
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
      </DialogContent>
    </Dialog>
  );
};

interface CommandInputProps extends ComponentProps<
  typeof CommandPrimitive.Input
> {
  trailing?: ReactNode;
}

const CommandInput = ({ className, trailing, ...props }: CommandInputProps) => (
  <div
    className="flex shrink-0 items-center gap-2.5 border-border border-b px-3 has-[input:focus-visible]:border-primary/50 sm:gap-3.5 sm:px-5"
    cmdk-input-wrapper=""
  >
    <Search
      aria-hidden="true"
      className="size-5 shrink-0 text-console-accent sm:size-5.5"
    />
    <CommandPrimitive.Input
      className={cn(
        "h-14 min-w-0 flex-1 bg-transparent text-base tracking-tight caret-console-accent outline-none! placeholder:text-muted-foreground max-[360px]:placeholder:text-sm sm:h-16 sm:text-lg",
        className
      )}
      {...props}
    />
    {trailing}
    <DialogClose
      aria-label="Close search"
      className="focus-ring flex h-10 shrink-0 items-center justify-center rounded-md text-sm text-console-accent transition-colors hover:text-foreground sm:h-6 sm:border sm:bg-muted sm:px-2 sm:font-mono sm:text-muted-foreground sm:text-xs sm:hover:border-primary"
    >
      <span className="hidden sm:inline">Esc</span>
      <span className="sm:hidden">Cancel</span>
    </DialogClose>
  </div>
);

const CommandList = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.List>) => {
  const listRef = useRef<HTMLDivElement>(null);
  const selection = useCommandState((state) => state.value);

  // cmdk sets the active descendant on arrow moves, but misses the first
  // selected option when a new set of results mounts.
  useLayoutEffect(() => {
    const list = listRef.current;
    const input = list?.closest("[cmdk-root]")?.querySelector("[cmdk-input]");
    if (!list || !input) {
      return;
    }
    const selected = selection && list.querySelector('[aria-selected="true"]');
    for (const element of [list, input]) {
      if (selected) {
        element.setAttribute("aria-activedescendant", selected.id);
      } else {
        element.removeAttribute("aria-activedescendant");
      }
    }
  }, [selection]);

  return (
    <CommandPrimitive.List
      ref={listRef}
      className={cn(
        "scrollbar-thin min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain pb-2",
        className
      )}
      {...props}
    />
  );
};

const CommandEmpty = CommandPrimitive.Empty;

const CommandGroup = (
  props: Pick<
    ComponentProps<typeof CommandPrimitive.Group>,
    "children" | "heading"
  >
) => (
  <CommandPrimitive.Group
    className="px-2 pt-3 sm:px-2.5 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[13px] [&_[cmdk-group-heading]]:text-muted-foreground"
    {...props}
  />
);

const CommandItem = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) => (
  <CommandPrimitive.Item
    className={cn(
      "group relative flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-lg px-2.5 py-2.5 text-[0.95rem] outline-none before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full data-[disabled=true]:pointer-events-none data-[selected=true]:bg-primary/10 data-[disabled=true]:opacity-50 data-[selected=true]:before:bg-primary",
      className
    )}
    {...props}
  />
);

const CommandSuggestions = ({
  onSelect,
  suggestions,
}: {
  onSelect: (query: string) => void;
  suggestions: readonly string[];
}) => (
  <fieldset
    className="flex min-w-0 flex-wrap items-center gap-1.5 px-4 pt-4 pb-1.5 sm:px-5"
    aria-label="Popular searches"
  >
    <span className="mr-1.5 text-[13px] text-muted-foreground">Popular</span>
    {suggestions.map((query) => (
      <button
        className="focus-ring rounded-md border border-border bg-background px-2.5 py-1 text-[13px] text-foreground/90 transition-colors hover:border-primary hover:text-console-accent"
        key={query}
        onClick={() => onSelect(query)}
        onMouseDown={(event) => event.preventDefault()}
        type="button"
      >
        {query}
      </button>
    ))}
  </fieldset>
);

export {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSuggestions,
};
