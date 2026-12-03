"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";

export default function RequestEditProfilePage() {
  const router = useRouter();
  const [busy,  setBusy]  = useState(false);
  const [error, setError] = useState("");
  const [ok,    setOk]    = useState("");

  const [form, setForm] = useState({
    phone:      "",
    gender:     "",
    dateOfBirth:"",
    address:    "",
    city:       "",
    country:    "",
    emergencyName:     "",
    emergencyRelation: "",
    emergencyPhone:    "",
    emergencyEmail:    "",
    note:       "",
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setOk("");
    setBusy(true);
    try {
      const res = await fetch("/api/profile-change-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone:       form.phone       || undefined,
          gender:      form.gender      || undefined,
          dateOfBirth: form.dateOfBirth || undefined,
          address:     form.address     || undefined,
          city:        form.city        || undefined,
          country:     form.country     || undefined,
          emergencyContact: (form.emergencyName || form.emergencyPhone) ? {
            name:     form.emergencyName,
            relation: form.emergencyRelation,
            phone:    form.emergencyPhone,
            email:    form.emergencyEmail || undefined,
          } : undefined,
          note: form.note || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      setOk("Request sent to HR successfully!");
      router.push("/dashboard/profile");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">

      {/* Back link */}
      <Link href="/dashboard/profile" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back To Request Edit Profile
      </Link>

      {/* Form card */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
        <h1 className="text-xl font-bold text-gray-900 mb-5">Request Profile Update</h1>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{error}</div>}
        {ok    && <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm mb-4">{ok}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Phone + Gender */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Phone</label>
              <input type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)}
                placeholder="03234567765"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Gender</label>
              <div className="relative">
                <select value={form.gender} onChange={(e) => set("gender", e.target.value)}
                  className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-8">
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
              </div>
            </div>
          </div>

          {/* Date of Birth */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Date Of Birth</label>
            <input type="date" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
          </div>

          {/* Address */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Address</label>
            <input type="text" value={form.address} onChange={(e) => set("address", e.target.value)}
              placeholder="149A Iqbal Town, Lahore"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
          </div>

          {/* City + Country */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">City</label>
              <input type="text" value={form.city} onChange={(e) => set("city", e.target.value)}
                placeholder="Lahore"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Country</label>
              <input type="text" value={form.country} onChange={(e) => set("country", e.target.value)}
                placeholder="Pakistan"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
            </div>
          </div>

          {/* Emergency Contact */}
          <div>
            <p className="text-sm font-semibold text-gray-800 mb-3">Emergency Contact</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-700 mb-1.5">Name</label>
                <input type="text" value={form.emergencyName} onChange={(e) => set("emergencyName", e.target.value)}
                  placeholder="Yasra Mushtaq"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1.5">Relation</label>
                <input type="text" value={form.emergencyRelation} onChange={(e) => set("emergencyRelation", e.target.value)}
                  placeholder="Sister"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1.5">Phone Number</label>
                <input type="tel" value={form.emergencyPhone} onChange={(e) => set("emergencyPhone", e.target.value)}
                  placeholder="03236754433"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1.5">Email</label>
                <input type="email" value={form.emergencyEmail} onChange={(e) => set("emergencyEmail", e.target.value)}
                  placeholder=""
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]" />
              </div>
            </div>
          </div>

          {/* Note to HR */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Note To HR (Optional)</label>
            <textarea value={form.note} onChange={(e) => set("note", e.target.value)}
              rows={4}
              placeholder="Why these details need updating...."
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] resize-none" />
          </div>

          {/* Submit — right aligned */}
          <div className="flex justify-end">
            <button type="submit" disabled={busy}
              className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-60 transition-colors">
              <Send className="w-4 h-4" />
              {busy ? "Sending..." : "Send to HR"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
