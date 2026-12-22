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

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { trackConverterExport, trackConverterShareLink } from "@/lib/analytics";
import { getBackend, queryFileName } from "@/lib/sigma/backends";
import { DetectionPackageExporter } from "@/lib/sigma/export";
import type { ParsedRule } from "@/lib/sigma/parse-rule";

interface ExportDialogProps {
  rule: ParsedRule;
  conversions: Map<string, string>;
  shareUrl: () => string;
}

const itemClass =
  "focus-ring flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm hover:bg-overlay/[0.05] disabled:opacity-50 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";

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
    setOpen(false);
    trackConverterExport(format, format === "yaml" ? 0 : 1);
  }

  async function savePackage() {
    setExporting(true);
    setError("");
    try {
      const { blob, filename } =
        await new DetectionPackageExporter().buildDownload(rule, conversions);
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
    <button
      key={id}
      className={itemClass}
      onClick={() => saveFile(queryFileName(id), query, "query")}
      type="button"
    >
      <SquareTerminal aria-hidden="true" size={16} />
      {getBackend(id)?.name ?? id} query
      <span className="ml-auto font-mono text-muted-foreground text-xs">
        .{getBackend(id)?.extension ?? "txt"}
      </span>
    </button>
  ));

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setError("");
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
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
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={{ top: 64, bottom: 12, left: 12, right: 12 }}
        aria-label="Export rule and queries"
        className="scrollbar-thin max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-1.5"
      >
        {conversions.size === 1 && queryFiles}
        {conversions.size > 0 && (
          <button
            className={itemClass}
            disabled={exporting}
            onClick={savePackage}
            type="button"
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
          </button>
        )}
        <button
          className={itemClass}
          onClick={() => saveFile("rule.yml", rule.text, "yaml")}
          type="button"
        >
          <FileCode2 aria-hidden="true" size={16} />
          Sigma rule
          <span className="ml-auto font-mono text-muted-foreground text-xs">
            .yml
          </span>
        </button>
        {conversions.size > 1 && queryFiles}
        <hr className="mx-2 my-1 border-border" />
        <button
          className={itemClass}
          onClick={copyLink}
          type="button"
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
        </button>
        {error && (
          <p className="px-3 py-2 text-destructive text-xs" role="alert">
            {error}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
};
