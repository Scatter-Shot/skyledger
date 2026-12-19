import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          <span className="font-semibold text-slate-700">SkyLedger</span> ·
          Cloud Hackathon 2026 (Problem 2: CloudWise · 25VA302) · ABES Engineering College,
          Ghaziabad
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>All prices are fictional ABES Cloud simulations (₹0 charged).</span>
          <Link
            href="/how-we-decide"
            className="text-blue-700 hover:underline font-medium"
          >
            Decision Rules
          </Link>
          <a
            href="/health"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 hover:underline font-medium font-mono"
          >
            /health
          </a>
        </div>
      </div>
    </footer>
  );
}
