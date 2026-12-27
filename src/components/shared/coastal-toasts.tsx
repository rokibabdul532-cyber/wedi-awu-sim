"use client";

import { toast } from "sonner";
import { Printer } from "lucide-react";

export function showTicketSavedToast(opts: {
  receiptCode: string;
  totalFormatted: string;
  printed?: boolean;
}) {
  return toast.custom(
    (t) => (
      <div className="flex w-full max-w-sm items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] border-l-4 border-l-[#10B981] bg-white px-4 py-3.5 shadow-xl">
        <div className="flex items-start gap-3">
          <Printer className="mt-0.5 h-5 w-5 shrink-0 text-[#006C49]" />
          <div>
            <p className="font-display text-sm font-bold text-[#0F172A]">
              Penitipan {opts.receiptCode} Tersimpan
            </p>
            <p className="text-xs text-[#475569] tabular-nums">
              Total {opts.totalFormatted} •{" "}
              {opts.printed ? "Struk sedang dicetak" : "Tersimpan tanpa cetak"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => toast.dismiss(t)}
          className="shrink-0 text-xs font-semibold text-[#006398] hover:underline"
        >
          Tutup
        </button>
      </div>
    ),
    { duration: 4500 }
  );
}
