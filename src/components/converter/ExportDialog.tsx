import {
  Check,
  ChevronDown,
  Download,
  FileArchive,
  FileCode2,
  Link,
  SquareTerminal,
} from "lucide-react";
import { useId, useRef, useState } from "react";

import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { trackConverterExport, trackConverterShareLink } from "@/lib/analytics";
import { getBackend, queryFileName } from "@/lib/sigma/backends";
import type { ParsedRule } from "@/lib/sigma/parse-rule";

import { ConverterMenu, MenuItem, MenuTrigger } from "./ConverterPicker";

interface ExportDialogProps {
  rule: ParsedRule;
  conversions: Map<string, string>;
  shareUrl: () => string;
}

const itemClass =
  "flex items-center gap-2.5 px-3 py-2 text-sm [&>svg]:shrink-0 [&>svg]:text-muted-foreground";

const loadExporter = () => import("@/lib/sigma/export");

function downloadFile(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ExportDialog = ({
  rule,
  conversions,
  shareUrl,
}: ExportDialogProps) => {
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [copied, triggerCopied] = useCopyFeedback();

  function saveFile(filename: string, text: string, format: "query" | "yaml") {
    downloadFile(
      filename,
      new Blob([text], { type: "text/plain;charset=utf-8" })
    );
    trackConverterExport(format, format === "yaml" ? 0 : 1);
  }

  async function savePackage() {
    setExporting(true);
    setError("");
    try {
      const { buildDownload } = await loadExporter();
      const { blob, filename } = buildDownload(rule, conversions);
      downloadFile(filename, blob);
      menu.current?.hidePopover();
      trackConverterExport("zip", conversions.size);
    } catch {
      setError("Could not create the ZIP file. Try again.");
    }
    setExporting(false);
  }

  async function copyLink() {
    setError("");
    try {
      await navigator.clipboard.writeText(shareUrl());
    } catch {
      setError("Could not copy the link. Check clipboard access.");
      return;
    }
    triggerCopied();
    trackConverterShareLink();
  }

  const queryFiles = [...conversions].map(([id, query]) => (
    <MenuItem
      key={id}
      className={itemClass}
      onClick={() => saveFile(queryFileName(id), query, "query")}
    >
      <SquareTerminal aria-hidden="true" size={16} />
      {getBackend(id)?.name ?? id} query
      <span className="ml-auto font-mono text-muted-foreground text-xs">
        .{getBackend(id)?.extension ?? "txt"}
      </span>
    </MenuItem>
  ));

  return (
    <>
      <MenuTrigger
        popoverTarget={menuId}
        className="converter-utility"
        aria-label="Export"
        title="Export"
      >
        <Download aria-hidden="true" size={15} />
        <span className="converter-action-label">Export</span>
        <ChevronDown
          aria-hidden="true"
          className="converter-action-label"
          size={13}
        />
      </MenuTrigger>
      <ConverterMenu
        id={menuId}
        ref={menu}
        onBeforeToggle={() => setError("")}
        align="end"
        aria-label="Export rule and queries"
        className="w-80"
      >
        {conversions.size === 1 && queryFiles}
        {conversions.size > 0 && (
          <MenuItem
            className={itemClass}
            disabled={exporting}
            onClick={(event) => {
              event.preventDefault();
              savePackage();
            }}
          >
            <FileArchive aria-hidden="true" size={16} />
            <span>
              {exporting ? "Creating ZIP…" : "Detection package"}
              <span className="mt-0.5 block text-muted-foreground text-xs">
                Rule, {conversions.size}{" "}
                {conversions.size === 1 ? "query" : "queries"}, README and test
                template
              </span>
            </span>
            <span className="ml-auto font-mono text-muted-foreground text-xs">
              .zip
            </span>
          </MenuItem>
        )}
        <MenuItem
          className={itemClass}
          onClick={() => saveFile("rule.yml", rule.text, "yaml")}
        >
          <FileCode2 aria-hidden="true" size={16} />
          Sigma rule
          <span className="ml-auto font-mono text-muted-foreground text-xs">
            .yml
          </span>
        </MenuItem>
        {conversions.size > 1 && queryFiles}
        <hr className="picker-divider" />
        <MenuItem
          className={itemClass}
          onClick={(event) => {
            event.preventDefault();
            copyLink();
          }}
          title="Include the rule, target and pipeline in a link"
        >
          {copied ? (
            <Check aria-hidden="true" size={16} />
          ) : (
            <Link aria-hidden="true" size={16} />
          )}
          <span aria-live="polite">
            {copied ? "Link copied" : "Copy rule link"}
          </span>
        </MenuItem>
        {error && (
          <p className="px-3 py-2 text-destructive text-xs" role="alert">
            {error}
          </p>
        )}
      </ConverterMenu>
    </>
  );
};
