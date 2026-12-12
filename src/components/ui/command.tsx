import type { DialogProps } from "@radix-ui/react-dialog";
import { Command as CommandPrimitive } from "cmdk";
import { Search } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CommandDialogProps extends Pick<
  DialogProps,
  "open" | "onOpenChange" | "children"
> {
  onSelectionChange?: (value: string) => void;
  selectedValue?: string;
}

const CommandDialog = ({
  children,
  onSelectionChange,
  selectedValue,
  ...props
}: CommandDialogProps) => (
  <Dialog {...props}>
    <DialogContent
      aria-describedby={undefined}
      className="overflow-hidden p-0 shadow-lg"
    >
      <DialogTitle className="sr-only">Command Menu</DialogTitle>
      <DialogDescription className="sr-only">
        Search for commands or actions
      </DialogDescription>
      <CommandPrimitive
        className="glass-strong flex h-full w-full flex-col overflow-hidden rounded-md text-popover-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5"
        onValueChange={onSelectionChange}
        shouldFilter={false}
        value={selectedValue}
      >
        {children}
      </CommandPrimitive>
    </DialogContent>
  </Dialog>
);

interface CommandInputProps extends ComponentProps<
  typeof CommandPrimitive.Input
> {
  trailing?: ReactNode;
}

const CommandInput = ({ className, trailing, ...props }: CommandInputProps) => (
  <div
    className="flex items-center border-overlay/[0.06] border-b bg-overlay/[0.02] px-4"
    cmdk-input-wrapper=""
  >
    <Search className="mr-3 h-4 w-4 shrink-0 text-primary/60" />
    <CommandPrimitive.Input
      className={cn(
        "flex h-12 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
    {trailing}
  </div>
);

const CommandList = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.List>) => (
  <CommandPrimitive.List
    className={cn("overflow-y-auto overflow-x-hidden", className)}
    {...props}
  />
);

const CommandEmpty = CommandPrimitive.Empty;

const CommandGroup = (
  props: Pick<
    ComponentProps<typeof CommandPrimitive.Group>,
    "children" | "heading"
  >
) => (
  <CommandPrimitive.Group
    className="overflow-hidden p-2 text-foreground [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground/70 [&_[cmdk-group-heading]]:text-xs"
    {...props}
  />
);

const CommandItem = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) => (
  <CommandPrimitive.Item
    className={cn(
      "relative flex cursor-pointer select-none items-center gap-2 px-3 py-2 text-sm outline-none transition-colors duration-150 data-[disabled=true]:pointer-events-none data-[selected=true]:bg-overlay/[0.06] data-[selected=true]:text-foreground data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
      className
    )}
    {...props}
  />
);

export {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
};
