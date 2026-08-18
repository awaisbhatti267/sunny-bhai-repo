"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Loader2, Plus, Radio } from "lucide-react";

type Device = {
  id: string;
  serialNumber: string;
  name: string;
  location: string | null;
  authKey: string;
  isActive: boolean;
  lastSeenAt: string | null;
};

export function PhysicalAttendanceTools({
  devices: initialDevices,
  sampleEmpCode,
  admsBaseUrl,
}: {
  devices: Device[];
  sampleEmpCode: string;
  admsBaseUrl: string;
}) {
  const router = useRouter();
  const [devices, setDevices] = useState(initialDevices);
  const [tab, setTab] = useState<"setup" | "simulate">("setup");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "Main Gate",
    serialNumber: "",
    location: "Main entrance",
  });

  const [sim, setSim] = useState({
    biometricPin: sampleEmpCode,
    punchType: "IN" as "IN" | "OUT" | "UNKNOWN",
    deviceId: initialDevices[0]?.id ?? "",
  });

  async function registerDevice() {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/biometric/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setDevices((d) => [data.device, ...d]);
      setSim((s) => ({ ...s, deviceId: data.device.id }));
      setMsg(`Device registered. SN: ${data.device.serialNumber}`);
      setForm((f) => ({ ...f, serialNumber: "" }));
      router.refresh();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function simulatePunch() {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/biometric/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          biometricPin: sim.biometricPin,
          punchType: sim.punchType,
          deviceId: sim.deviceId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Simulate failed");
      setMsg(
        `Physical punch saved for ${data.employee.firstName} ${data.employee.lastName} (${data.employee.empCode}) — status ${data.physical.status}`
      );
      router.refresh();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex border-b border-slate-100">
        <button
          type="button"
          onClick={() => setTab("setup")}
          className={`flex-1 px-4 py-2.5 text-xs font-semibold ${
            tab === "setup"
              ? "text-[var(--brand-primary)] border-b-2 border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
              : "text-slate-500"
          }`}
        >
          Device setup
        </button>
        <button
          type="button"
          onClick={() => setTab("simulate")}
          className={`flex-1 px-4 py-2.5 text-xs font-semibold ${
            tab === "simulate"
              ? "text-[var(--brand-primary)] border-b-2 border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
              : "text-slate-500"
          }`}
        >
          Test punch (no device)
        </button>
      </div>

      <div className="p-4 space-y-4">
        {err && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {err}
          </div>
        )}
        {msg && (
          <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
            {msg}
          </div>
        )}

        {tab === "setup" && (
          <>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600 space-y-1.5">
              <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                When device arrives (ZKTeco ADMS)
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Register device below with exact Serial Number (SN).</li>
                <li>
                  On device: Menu → Comm → Cloud Server / ADMS → enable.
                </li>
                <li>
                  Server address:{" "}
                  <code className="bg-white px-1 rounded border">
                    {admsBaseUrl}
                  </code>{" "}
                  (path uses{" "}
                  <code className="bg-white px-1 rounded border">/iclock</code>
                  ).
                </li>
                <li>
                  Employee device User ID / PIN must equal{" "}
                  <strong>empCode</strong> (or set biometric PIN on employee).
                </li>
                <li>Test punch → appears in Physical Attendance table.</li>
              </ol>
              <p className="text-slate-500 pt-1">
                Web Attendance (browser clock) stays unchanged — this is Hybrid
                Physical Attendance (gate 09:00–19:00).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                className="form-input text-sm"
                placeholder="Device name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              <input
                className="form-input text-sm"
                placeholder="Serial Number (SN)"
                value={form.serialNumber}
                onChange={(e) =>
                  setForm((f) => ({ ...f, serialNumber: e.target.value }))
                }
              />
              <input
                className="form-input text-sm"
                placeholder="Location"
                value={form.location}
                onChange={(e) =>
                  setForm((f) => ({ ...f, location: e.target.value }))
                }
              />
            </div>
            <button
              type="button"
              disabled={busy || !form.serialNumber.trim() || !form.name.trim()}
              onClick={() => void registerDevice()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Register device
            </button>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Registered devices ({devices.length})
              </p>
              {devices.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No device yet — register SN now; connect hardware in 2–3 days.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {devices.map((d) => (
                    <div
                      key={d.id}
                      className="px-3 py-2.5 flex flex-wrap items-center gap-2 text-xs"
                    >
                      <Fingerprint className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                      <span className="font-semibold text-slate-800">
                        {d.name}
                      </span>
                      <span className="font-mono text-slate-500">
                        SN {d.serialNumber}
                      </span>
                      {d.location && (
                        <span className="text-slate-400">{d.location}</span>
                      )}
                      <span
                        className={`ml-auto px-1.5 py-0.5 rounded-md font-medium ${
                          d.lastSeenAt
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {d.lastSeenAt
                          ? `Seen ${new Date(d.lastSeenAt).toLocaleString()}`
                          : "Waiting for device"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {tab === "simulate" && (
          <>
            <p className="text-xs text-slate-500">
              Simulate a gate punch now (no hardware). Uses same pipeline as
              real biometric. PIN = empCode of an employee (e.g.{" "}
              <code className="bg-slate-50 px-1 rounded">{sampleEmpCode || "EMP001"}</code>
              ).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                className="form-input text-sm"
                placeholder="Biometric PIN / empCode"
                value={sim.biometricPin}
                onChange={(e) =>
                  setSim((s) => ({ ...s, biometricPin: e.target.value }))
                }
              />
              <select
                className="form-input text-sm"
                value={sim.punchType}
                onChange={(e) =>
                  setSim((s) => ({
                    ...s,
                    punchType: e.target.value as "IN" | "OUT" | "UNKNOWN",
                  }))
                }
              >
                <option value="IN">Check-in (IN)</option>
                <option value="OUT">Check-out (OUT)</option>
                <option value="UNKNOWN">Auto (first=in, next=out)</option>
              </select>
              <select
                className="form-input text-sm"
                value={sim.deviceId}
                onChange={(e) =>
                  setSim((s) => ({ ...s, deviceId: e.target.value }))
                }
              >
                <option value="">No device</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={busy || !sim.biometricPin.trim()}
              onClick={() => void simulatePunch()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Fingerprint className="w-3.5 h-3.5" />
              )}
              Simulate physical punch
            </button>
          </>
        )}
      </div>
    </div>
  );
}
