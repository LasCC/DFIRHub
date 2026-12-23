import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  Check,
  ChevronDown,
  Download,
  FileArchive,
  FileCode2,
  Link,
  SquareTerminal,
} from "lucide-react";
import { useState } from "react";

import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { trackConverterExport, trackConverterShareLink } from "@/lib/analytics";
import { getBackend, queryFileName } from "@/lib/sigma/backends";
import type { ParsedRule } from "@/lib/sigma/parse-rule";

import { ConverterMenu } from "./ConverterPicker";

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
  const [open, setOpen] = useState(false);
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
      setOpen(false);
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
    <Menu.Item
      key={id}
      className={itemClass}
      onSelect={() => saveFile(queryFileName(id), query, "query")}
    >
      <SquareTerminal aria-hidden="true" size={16} />
      {getBackend(id)?.name ?? id} query
      <span className="ml-auto font-mono text-muted-foreground text-xs">
        .{getBackend(id)?.extension ?? "txt"}
      </span>
    </Menu.Item>
  ));

  return (
    <Menu.Root
      modal={false}
      open={open}
      onOpenChange={(next) => {
        setError("");
        setOpen(next);
      }}
    >
      <Menu.Trigger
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
      </Menu.Trigger>
      <ConverterMenu
        align="end"
        aria-label="Export rule and queries"
        className="w-80"
      >
        {conversions.size === 1 && queryFiles}
        {conversions.size > 0 && (
          <Menu.Item
            className={itemClass}
            disabled={exporting}
            onSelect={(event) => {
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
          </Menu.Item>
        )}
        <Menu.Item
          className={itemClass}
          onSelect={() => saveFile("rule.yml", rule.text, "yaml")}
        >
          <FileCode2 aria-hidden="true" size={16} />
          Sigma rule
          <span className="ml-auto font-mono text-muted-foreground text-xs">
            .yml
          </span>
        </Menu.Item>
        {conversions.size > 1 && queryFiles}
        <Menu.Separator className="picker-divider" />
        <Menu.Item
          className={itemClass}
          onSelect={(event) => {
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
        </Menu.Item>
        {error && (
          <p className="px-3 py-2 text-destructive text-xs" role="alert">
            {error}
          </p>
        )}
      </ConverterMenu>
    </Menu.Root>
  );
};
