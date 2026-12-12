import { Download, X } from "lucide-react";
import { useState } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { trackConverterExport } from "@/lib/analytics";
import { queryFileName } from "@/lib/sigma/backends";
import { DetectionPackageExporter } from "@/lib/sigma/export";
import type { ParsedRule } from "@/lib/sigma/parse-rule";

interface ExportDialogProps {
  rule: ParsedRule;
  conversions: Map<string, string>;
  onClose: () => void;
}

export const ExportDialog = ({
  rule,
  conversions,
  onClose,
}: ExportDialogProps) => {
  const [exporting, setExporting] = useState(false);

  const dialogRef = useModalDialog(onClose);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { blob, filename } =
        await new DetectionPackageExporter().buildDownload(rule, conversions);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      trackConverterExport("zip", conversions.size);
      onClose();
    } catch (error) {
      setExporting(false);
      throw error;
    }
  };

  return (
    <dialog
      aria-labelledby="export-dialog-title"
      className="w-[calc(100%-2rem)] max-w-md rounded-lg border border-overlay/[0.06] bg-popover p-6 text-foreground shadow-xl backdrop:bg-black/60"
      closedby="any"
      ref={dialogRef}
    >
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-semibold text-lg" id="export-dialog-title">
          Export detection package
        </h1>
        <button
          aria-label="Close"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      <p className="mb-4 text-muted-foreground text-sm">
        Download a ZIP package containing the original Sigma rule, converted
        queries ({conversions.size} backend{conversions.size === 1 ? "" : "s"}
        ), README with metadata, and test case template.
      </p>

      <div className="mb-4 rounded-lg border border-overlay/[0.06] bg-overlay/[0.02] p-3">
        <div className="text-muted-foreground text-xs">Package contents:</div>
        <ul className="mt-2 space-y-1 font-mono text-sm">
          <li className="text-foreground/80">rule.yml</li>
          {[...conversions.keys()].map((backend) => (
            <li className="text-foreground/80" key={backend}>
              {queryFileName(backend)}
            </li>
          ))}
          <li className="text-foreground/80">README.md</li>
          <li className="text-foreground/80">test-cases.md</li>
        </ul>
      </div>

      <button
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-medium text-background text-sm transition-all hover:bg-primary/90 disabled:opacity-50"
        disabled={exporting}
        onClick={handleExport}
        type="button"
      >
        {exporting ? (
          <>
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
            Generating…
          </>
        ) : (
          <>
            <Download aria-hidden="true" className="h-4 w-4" />
            Download Package
          </>
        )}
      </button>
    </dialog>
  );
};
