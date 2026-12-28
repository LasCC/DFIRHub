import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentProps, FocusEvent, ReactNode } from "react";

interface ConverterPickerProps {
  children: ReactNode;
  icon: ReactNode;
  label: "Target" | "Pipeline";
  value: string;
}

function focusSelection(event: FocusEvent<HTMLDivElement>) {
  const menu = event.currentTarget;
  if (event.target !== menu || menu.contains(event.relatedTarget)) {
    return;
  }
  const selected = menu.querySelector<HTMLElement>(
    '[aria-checked="true"]:not([data-disabled])'
  );
  if (selected) {
    event.preventDefault();
    selected.focus({ preventScroll: true });
    // Radix measures the available height after moving focus into the menu.
    requestAnimationFrame(() => {
      if (document.activeElement === selected) {
        selected.scrollIntoView({ block: "nearest" });
      }
    });
  }
}

export function ConverterMenu({
  className,
  ...props
}: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        aria-labelledby={undefined}
        className={`converter-menu scrollbar-thin ${className ?? ""}`}
        collisionPadding={{ top: 64, bottom: 12, left: 12, right: 12 }}
        loop
        onKeyDown={(event) => event.stopPropagation()}
        sideOffset={6}
        {...props}
      />
    </Menu.Portal>
  );
}

export const ConverterPicker = ({
  children,
  icon,
  label,
  value,
}: ConverterPickerProps) => (
  <Menu.Root modal={false}>
    <Menu.Trigger
      aria-label={`${label}: ${value}`}
      title={`${label}: ${value}`}
      className="converter-select"
    >
      <span className="converter-choice-icon">{icon}</span>
      <span className="converter-label">{label}</span>
      <span className="converter-value">{value}</span>
      <ChevronDown aria-hidden="true" size={16} />
    </Menu.Trigger>
    <ConverterMenu
      align={label === "Target" ? "start" : "end"}
      aria-label={`${label}s`}
      className="converter-picker"
      onFocus={focusSelection}
    >
      {children}
    </ConverterMenu>
  </Menu.Root>
);

export const PickerChoice = ({
  icon,
  name,
}: {
  icon: ReactNode;
  name: string;
}) => (
  <>
    {icon}
    <span>{name}</span>
    <Menu.ItemIndicator className="picker-check">
      <Check aria-hidden="true" size={16} strokeWidth={2.25} />
    </Menu.ItemIndicator>
  </>
);
