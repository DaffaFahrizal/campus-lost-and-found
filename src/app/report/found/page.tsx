import { ReportForm } from "@/components/ReportForm";

export default function ReportFoundPage() {
  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Report a Found Item
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Your report and approved item photo will be published immediately to
          the Found Items board with status{" "}
          <code className="font-semibold">available</code>.
        </p>
      </div>
      <ReportForm type="found" />
    </div>
  );
}
