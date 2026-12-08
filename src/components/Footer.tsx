import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-semibold text-slate-800">
            Campus Lost &amp; Found — Instant Publishing System
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Reports are published immediately with private contact details and
            claim evidence strictly isolated for administrator verification.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
          <Link href="/lost" className="hover:text-indigo-600">
            Lost Board
          </Link>
          <Link href="/found" className="hover:text-indigo-600">
            Found Board
          </Link>
          <Link href="/track" className="hover:text-indigo-600">
            Track Status
          </Link>
          <Link href="/admin" className="hover:text-indigo-600">
            Admin Portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
