import { AlertForm } from "@/components/alerts/AlertForm";

export default function NewAlertPage() {
  return (
    <div className="max-w-xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Schedule New Alert</h1>
        <p className="text-sm text-slate-500 mt-0.5">Set up automated reminders and notifications</p>
      </div>
      <AlertForm />
    </div>
  );
}
