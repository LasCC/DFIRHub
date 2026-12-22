import {
  Blocks,
  FolderOpen,
  Home,
  Layers,
  LayoutGrid,
  Logs,
} from "lucide-react";
import type { ComponentType } from "react";

import type { NavShortcut } from "@/lib/navigation";

import { ConverterIcon } from "../ui/ConverterIcon";

export const NAV_ICONS = {
  artifacts: FolderOpen,
  dashboard: LayoutGrid,
  collections: Layers,
  converter: ConverterIcon,
  eventlogs: Logs,
  home: Home,
  registry: Blocks,
} satisfies Record<NavShortcut["key"], ComponentType<{ className?: string }>>;
