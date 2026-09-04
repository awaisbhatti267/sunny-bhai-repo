"use client";

import { useEffect, useRef, useState } from "react";
import type { PayslipPdfFieldMapping } from "@/lib/payslip-templates";

const FIELD_LABELS: Record<string, string> = {
  employee_name: "Employee name",
  employee_code: "Employee code",
  department: "Department",
  designation: "Designation",
  pay_period: "Pay period",
  basic_salary: "Basic salary",
  allowances: "Allowances",
  overtime: "Overtime",
  gross_salary: "Gross salary",
  deductions: "Deductions",
  tax: "Tax",
  total_deductions: "Total deductions",
  net_salary: "Net salary",
  generated_date: "Generated date",
};

type Props = { url: string; value: PayslipPdfFieldMapping[]; onChange: (value: PayslipPdfFieldMapping[]) => void };

export function PayslipPdfMapper({ url, value, onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pdfSize, setPdfSize] = useState({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [field, setField] = useState("employee_name");
  const [drawing, setDrawing] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
        const doc = await pdfjs.getDocument({ url }).promise;
        if (cancelled) return;
        setPageCount(doc.numPages);
        const page = await doc.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const maxWidth = 720;
        const nextScale = Math.min(1.5, maxWidth / base.width);
        const viewport = page.getViewport({ scale: nextScale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        setPdfSize({ width: base.width, height: base.height });
        setScale(nextScale);
        await page.render({ canvas, viewport }).promise;
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not preview PDF");
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [url, pageNumber]);

  const startDrawing = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrawing(point);
    setDraft({ ...point, width: 0, height: 0 });
  };

  const moveDrawing = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drawing) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(event.clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(event.clientY - rect.top, rect.height));
    setDraft({ x: Math.min(drawing.x, x), y: Math.min(drawing.y, y), width: Math.abs(x - drawing.x), height: Math.abs(y - drawing.y) });
  };

  const finishDrawing = () => {
    if (!draft || draft.width < 5 || draft.height < 5 || !pdfSize.width) return;
    const mapping: PayslipPdfFieldMapping = {
      field,
      page: pageNumber,
      x: draft.x / scale,
      y: pdfSize.height - (draft.y + draft.height) / scale,
      width: draft.width / scale,
      height: draft.height / scale,
      fontSize: Math.max(8, Math.round(10 / scale)),
    };
    onChange([...value.filter((item) => !(item.field === field && item.page === pageNumber)), mapping]);
    setDrawing(null);
    setDraft(null);
  };

  const currentMappings = value.filter((item) => item.page === pageNumber);

  return (
    <div className="space-y-3 rounded-xl border border-sky-100 bg-sky-50/40 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-slate-600">Field to place<select className="form-input mt-1 text-sm" value={field} onChange={(e) => setField(e.target.value)}>{Object.entries(FIELD_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="text-xs font-medium text-slate-600">PDF page<input className="form-input mt-1 w-20 text-sm" type="number" min={1} max={pageCount || 1} value={pageNumber} onChange={(e) => setPageNumber(Math.max(1, Number(e.target.value) || 1))} /></label>
        <p className="pb-2 text-xs text-slate-500">Drag a box around the old value on the PDF.</p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : <div ref={stageRef} className="relative w-fit max-w-full overflow-auto rounded-lg border border-slate-300 bg-slate-200 shadow-sm"><canvas ref={canvasRef} className="block max-w-full" /><div className="absolute inset-0 touch-none" onPointerDown={startDrawing} onPointerMove={moveDrawing} onPointerUp={finishDrawing}>{currentMappings.map((item) => <div key={`${item.field}-${item.page}`} className="pointer-events-none absolute border-2 border-sky-500 bg-sky-300/20" style={{ left: item.x * scale, top: (pdfSize.height - item.y - item.height) * scale, width: item.width * scale, height: item.height * scale }}><span className="absolute -top-5 left-0 whitespace-nowrap bg-sky-600 px-1 text-[10px] text-white">{FIELD_LABELS[item.field] || item.field}</span></div>)}{draft && <div className="pointer-events-none absolute border-2 border-amber-500 bg-amber-300/20" style={{ left: draft.x, top: draft.y, width: draft.width, height: draft.height }} />}</div></div>}
      {value.length > 0 && <div className="flex flex-wrap gap-2">{value.map((item) => <button key={`${item.field}-${item.page}`} type="button" className="rounded-full border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:border-red-300 hover:text-red-600" onClick={() => onChange(value.filter((candidate) => candidate !== item))}>{FIELD_LABELS[item.field] || item.field} (remove)</button>)}</div>}
    </div>
  );
}
