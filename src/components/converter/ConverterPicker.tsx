import { Check, ChevronDown } from "lucide-react";
import { useId, useRef } from "react";
import type { ComponentProps, KeyboardEvent, ReactNode } from "react";

const enabledItem = '[role^="menuitem"]:not(:disabled)';

export function MenuTrigger(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-haspopup="menu"
      // WebKit doesn't focus a clicked button. Give Escape a focus target.
      onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
      {...props}
    />
  );
}

export function MenuItem(props: ComponentProps<"button">) {
  return <button type="button" role="menuitem" tabIndex={-1} {...props} />;
}

export function ConverterMenu({
  className,
  align,
  ...props
}: ComponentProps<"div"> & { align?: "start" | "end" }) {
  const search = useRef({ text: "", time: 0 });

  // Popovers handle Escape and light dismissal. A menu still needs arrow
  // navigation and typeahead, including browsers without focusgroup.
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    event.stopPropagation();
    const { currentTarget: menu, key, timeStamp } = event;
    if (key === "Tab") {
      menu.hidePopover();
      return;
    }
    if (key === " " && event.target instanceof HTMLAnchorElement) {
      event.preventDefault();
      event.target.click();
      return;
    }
    const items = [...menu.querySelectorAll<HTMLElement>(enabledItem)];
    const index = items.indexOf(event.target as HTMLElement);
    let next: HTMLElement | undefined;
    if (key === "ArrowDown" || key === "ArrowUp") {
      const step = key === "ArrowDown" ? 1 : -1;
      next = items[(index + step + items.length) % items.length];
    } else if (key === "Home" || key === "PageUp") {
      next = items[0];
    } else if (key === "End" || key === "PageDown") {
      next = items.at(-1);
    } else if (
      key.length === 1 &&
      key !== " " &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const previous = search.current;
      const letter = key.toLowerCase();
      const prefix = timeStamp - previous.time < 750 ? previous.text : "";
      const text = prefix === letter ? letter : prefix + letter;
      search.current = { text, time: timeStamp };
      const start = text.length === 1 ? index + 1 : index;
      next = [...items.slice(start), ...items.slice(0, start)].find((item) =>
        item.textContent.trim().toLowerCase().startsWith(text)
      );
    }
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  return (
    <div
      role="menu"
      tabIndex={-1}
      popover="auto"
      className={`converter-menu scrollbar-thin ${className ?? ""}`}
      data-align={align}
      onKeyDown={navigate}
      onToggle={({ currentTarget: menu, newState }) => {
        if (newState === "open") {
          search.current.text = "";
          const selected =
            menu.querySelector<HTMLElement>(
              '[aria-checked="true"]:not(:disabled)'
            ) ?? menu.querySelector<HTMLElement>(enabledItem);
          selected?.focus({ preventScroll: true });
          selected?.scrollIntoView({ block: "nearest" });
        }
      }}
      onClick={(event) => {
        if (event.defaultPrevented || !(event.target instanceof Element)) {
          return;
        }
        const item = event.target.closest(enabledItem);
        if (item && item.role !== "menuitemcheckbox") {
          event.currentTarget.hidePopover();
        }
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse" && event.target instanceof Element) {
          event.target
            .closest<HTMLElement>(enabledItem)
            ?.focus({ preventScroll: true });
        }
      }}
      {...props}
    />
  );
}

interface ConverterPickerProps {
  children: ReactNode;
  icon: ReactNode;
  label: "Target" | "Pipeline";
  value: string;
}

export const ConverterPicker = ({
  children,
  icon,
  label,
  value,
}: ConverterPickerProps) => {
  const id = useId();
  return (
    <>
      <MenuTrigger
        popoverTarget={id}
        aria-label={`${label}: ${value}`}
        title={`${label}: ${value}`}
        className="converter-select"
      >
        <span className="converter-choice-icon">{icon}</span>
        <span className="converter-label">{label}</span>
        <span className="converter-value">{value}</span>
        <ChevronDown aria-hidden="true" size={16} />
      </MenuTrigger>
      <ConverterMenu
        id={id}
        align={label === "Target" ? "start" : "end"}
        aria-label={`${label}s`}
        className="converter-picker"
      >
        {children}
      </ConverterMenu>
    </>
  );
};

interface PickerChoiceProps {
  checked: boolean;
  disabled?: boolean;
  icon: ReactNode;
  multiple?: boolean;
  name: string;
  onClick: () => void;
  title?: string;
}

export const PickerChoice = ({
  checked,
  icon,
  multiple,
  name,
  ...props
}: PickerChoiceProps) => (
  <MenuItem
    role={multiple ? "menuitemcheckbox" : "menuitemradio"}
    aria-checked={checked}
    {...props}
  >
    {icon}
    <span>{name}</span>
    {checked && (
      <Check
        className="picker-check"
        aria-hidden="true"
        size={16}
        strokeWidth={2.25}
      />
    )}
  </MenuItem>
);
