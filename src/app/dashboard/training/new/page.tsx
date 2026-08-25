import { TrainingCourseForm } from "@/components/training/TrainingCourseForm";
import { requirePageTenant } from "@/lib/tenant";

export default async function NewTrainingPage() {
  await requirePageTenant();
  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Create Training Course</h1>
        <p className="text-sm text-slate-500 mt-0.5">Schedule a new training or learning session</p>
      </div>
      <TrainingCourseForm />
    </div>
  );
}
