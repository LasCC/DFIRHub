import { Info } from "lucide-react";

import "./infoHints.css";

interface Props {
  id: string;
  label: string;
  text: string;
}

// Both static Astro panels and hydrated React panels use the same markup.
export function InfoHint({ id, label, text }: Props) {
  return (
    <span className="info-hint" data-pagefind-ignore="">
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        popoverTarget={id}
        {...{ interestfor: id }}
      >
        <Info size={15} aria-hidden="true" />
      </button>
      <span role="tooltip" popover="auto" id={id}>
        {text}
      </span>
    </span>
  );
}
