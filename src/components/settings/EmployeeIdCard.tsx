"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { QRCodeSVG } from "qrcode.react";
import { FileImage, FileText, Loader2 } from "lucide-react";
import { getInitials } from "@/lib/utils";

export type IdCardData = {
  firstName: string;
  lastName: string;
  position: string | null;
  department: string | null;
  empCode: string;
  avatar: string | null;
  companyName: string;
  companyLogo: string | null;
  companySlug: string;
};

type DownloadKind = "png" | "pdf" | null;

function readCssVar(name: string, fallback: string, el?: HTMLElement | null) {
  if (typeof window === "undefined") return fallback;
  const node = el ?? document.documentElement;
  const v = getComputedStyle(node).getPropertyValue(name).trim();
  return v || fallback;
}

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  if (h.length !== 6) return { r: 37, g: 99, b: 235 };
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

async function captureCardPng(el: HTMLElement) {
  const { toPng } = await import("html-to-image");
  return toPng(el, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: readCssVar("--brand-primary", "#2563EB", el),
  });
}

export function EmployeeIdCard({ data }: { data: IdCardData }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<DownloadKind>(null);
  const [qrFg, setQrFg] = useState("#2563EB");
  const fullName = `${data.firstName} ${data.lastName}`.trim();
  const qrValue = `WORKNEST|${data.companySlug}|${data.empCode}|${fullName}`;

  useEffect(() => {
    setQrFg(readCssVar("--brand-primary", "#2563EB", cardRef.current));
  }, []);

  async function downloadPng() {
    const el = cardRef.current;
    if (!el || busy) return;
    setBusy("png");
    try {
      const url = await captureCardPng(el);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.empCode}-id-card.png`;
      a.click();
    } catch {
      window.print();
    } finally {
      setBusy(null);
    }
  }

  async function downloadPdf() {
    const el = cardRef.current;
    if (!el || busy) return;
    setBusy("pdf");
    try {
      const dataUrl = await captureCardPng(el);
      const { jsPDF } = await import("jspdf");
      const primary = readCssVar("--brand-primary", "#2563EB", el);
      const rgb = hexToRgb(primary);

      const pageW = 54;
      const pageH = 86;
      const margin = 3;

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [pageW, pageH],
      });

      pdf.setFillColor(rgb.r, rgb.g, rgb.b);
      pdf.rect(0, 0, pageW, pageH, "F");
      pdf.addImage(
        dataUrl,
        "PNG",
        margin,
        margin,
        pageW - margin * 2,
        pageH - margin * 2,
        undefined,
        "FAST"
      );
      pdf.save(`${data.empCode}-id-card.pdf`);
    } catch {
      window.print();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div
        ref={cardRef}
        className="mx-auto w-full max-w-[280px] rounded-2xl overflow-hidden shadow-lg border border-slate-200 text-[var(--brand-on-primary)] bg-[var(--brand-primary)]"
      >
        <div className="px-4 pt-4 pb-3 flex items-center gap-2.5 bg-[var(--brand-primary)]">
          {data.companyLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.companyLogo}
              alt=""
              className="h-8 w-8 rounded-md object-contain bg-white/95 p-0.5"
            />
          ) : (
            <div className="h-8 w-8 rounded-md bg-white/15 flex items-center justify-center text-xs font-bold">
              {data.companyName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/80 font-semibold">
              Employee ID
            </p>
            <p className="text-sm font-semibold truncate leading-tight">
              {data.companyName}
            </p>
          </div>
        </div>

        <div className="bg-white text-slate-900 px-4 pt-5 pb-4 flex flex-col items-center text-center">
          <div className="h-24 w-24 rounded-xl overflow-hidden bg-slate-100 ring-2 ring-slate-200 shadow-sm flex items-center justify-center">
            {data.avatar ? (
              <Image
                src={data.avatar}
                alt={fullName}
                width={96}
                height={96}
                className="h-full w-full object-cover object-[center_calc(20%+4px)]"
              />
            ) : (
              <span className="text-2xl font-bold text-[var(--brand-primary)]">
                {getInitials(fullName)}
              </span>
            )}
          </div>

          <p className="mt-3 text-xl font-bold tracking-tight leading-none">
            <span className="text-slate-900">{data.firstName}</span>{" "}
            <span className="font-semibold text-slate-500">{data.lastName}</span>
          </p>
          <p className="mt-1.5 text-sm text-slate-600 font-medium">
            {data.position || "Team Member"}
          </p>
          {data.department && (
            <span className="mt-2 inline-flex text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] border border-[var(--brand-primary)]/15">
              {data.department}
            </span>
          )}

          <p className="mt-3 text-[11px] font-mono text-slate-500 tracking-wide">
            {data.empCode}
          </p>

          <div className="mt-4 p-2.5 rounded-xl bg-white border border-slate-200 shadow-sm">
            <QRCodeSVG
              value={qrValue}
              size={96}
              level="M"
              includeMargin={false}
              bgColor="#ffffff"
              fgColor={qrFg}
            />
          </div>
          <p className="mt-2 text-[10px] text-slate-400 font-medium uppercase tracking-wider">
            Scan to verify
          </p>
        </div>

        <div className="bg-[var(--brand-primary-hover)] px-4 py-2 text-center">
          <p className="text-[10px] text-white/80">WorkNest · Digital Badge</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => void downloadPng()}
          disabled={!!busy}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {busy === "png" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileImage className="w-3.5 h-3.5" />
          )}
          Download PNG
        </button>
        <button
          type="button"
          onClick={() => void downloadPdf()}
          disabled={!!busy}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-[var(--brand-primary)]/25 bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] hover:opacity-90 disabled:opacity-60"
        >
          {busy === "pdf" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileText className="w-3.5 h-3.5" />
          )}
          Download PDF
        </button>
      </div>
    </div>
  );
}
