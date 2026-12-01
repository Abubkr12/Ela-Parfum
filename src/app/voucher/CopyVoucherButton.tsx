"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

export function CopyVoucherButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(`Kode voucher ${code} disalin`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin kode voucher");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="btn"
      style={{
        padding: "6px 12px",
        fontSize: "0.8rem",
        minHeight: 36,
        height: "auto",
        background: "var(--c-surface-2)",
        border: "1px solid var(--c-border)",
        color: copied ? "var(--c-teal)" : "var(--c-ink)",
      }}
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copied ? "Tersalin" : "Salin"}
    </button>
  );
}
