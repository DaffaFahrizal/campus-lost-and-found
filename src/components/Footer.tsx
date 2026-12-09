import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8 text-sm text-slate-600 dark:text-slate-400 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Campus Lost &amp; Found
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Reports are published immediately with private contact details and
              claim evidence strictly isolated for administrator verification.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <Link
              href="/lost"
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Lost Board
            </Link>
            <Link
              href="/found"
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Found Board
            </Link>
            <Link
              href="/track"
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Track Status
            </Link>
            <Link
              href="/admin"
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Admin Portal
            </Link>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-200 pt-5 text-center dark:border-slate-800">
          <p className="text-xs font-semibold tracking-wider text-slate-700 dark:text-slate-300">
            MADE BY MUHAMMAD DAFFA FAHRIZAL DESPRIYAMBODO AND JOSHUA NATHANAEL SINUHAJI
          </p>
        </div>
      </div>
    </footer>
  );
}
