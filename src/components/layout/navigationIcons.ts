import {
  FileSearch,
  Hammer,
  Home,
  KeyRound,
  Layers,
  ScrollText,
} from "lucide-react";
import type { ComponentType } from "react";

import type { NavShortcut } from "@/lib/navigation";

import { ConverterIcon } from "../ui/ConverterIcon";

export const NAV_ICONS = {
  artifacts: FileSearch,
  builder: Hammer,
  collections: Layers,
  converter: ConverterIcon,
  eventlogs: ScrollText,
  home: Home,
  registry: KeyRound,
} satisfies Record<NavShortcut["key"], ComponentType<{ className?: string }>>;
