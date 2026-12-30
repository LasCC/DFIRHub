import {
  Blocks,
  BrainCircuit,
  Cloud,
  Container,
  ShipWheel,
  FolderOpen,
  Home,
  Layers,
  LayoutGrid,
  Logs,
  Terminal,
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
  linux: Terminal,
  containers: Container,
  kubernetes: ShipWheel,
  cloud: Cloud,
  "ai-framework": BrainCircuit,
  registry: Blocks,
} satisfies Record<NavShortcut["key"], ComponentType<{ className?: string }>>;
