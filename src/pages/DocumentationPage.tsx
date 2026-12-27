import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  API_ENDPOINTS,
  CORE_MODULES,
  DATABASE_SCHEMAS,
  ENV_VARS,
  PREVIEW_ACCOUNTS,
  PROJECT_INFO,
  PROJECT_STRUCTURE,
  ROLES_MATRIX,
  SECURITY_CONTROLS,
  SETUP_STEPS,
  TECH_STACK,
} from '../lib/projectDocsData';
import { downloadStayScapeProjectPdf } from '../lib/exportProjectPdf';
import { BrandWordmark, BTN_GOLD, BTN_SECONDARY, CARD_CLS } from '../components/ui';

export function DocumentationPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [exporting, setExporting] = useState(false);

  const handleDownloadPdf = () => {
    setExporting(true);
    try {
      downloadStayScapeProjectPdf();
      showToast('success', 'PDF downloaded', 'StayScape_Project_Documentation.pdf saved.');
    } catch {
      showToast('error', 'Could not generate PDF', 'Use the Print option to save as PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={user ? 'space-y-8' : 'min-h-screen bg-[#F8F5F0] dark:bg-[#08111D] text-[#0B192C] dark:text-[#F1ECE4]'}>
      {!user && (
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 flex items-center justify-between gap-4 bg-[#FDFCFA]/92 dark:bg-[#0B192C]/92 backdrop-blur-md border-b border-[#E6DED0] dark:border-[#1B314E]">
          <BrandWordmark />
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-xs font-medium text-[#5B6472] dark:text-[#9CA8B8] hover:text-[#0B192C] dark:hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </Link>
            <button type="button" onClick={handleDownloadPdf} disabled={exporting} className={BTN_GOLD}>
              <Download className="w-4 h-4" />
              <span>{exporting ? 'Preparing...' : 'Download PDF'}</span>
            </button>
          </div>
        </header>
      )}

      <div id="printable-invoice" className={user ? 'space-y-8' : 'max-w-[1160px] mx-auto px-4 sm:px-8 py-8 space-y-8'}>
        {/* Hero Banner */}
        <section className="rounded-xl bg-[#0B192C] text-[#FDFCFA] p-7 sm:p-10 border border-[#1B3658]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs text-[#DFC48C] font-medium">
                {PROJECT_INFO.generatedFor} · Version {PROJECT_INFO.version}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold mt-2 leading-tight">
                Stay<span className="text-[#DFC48C]">Scape</span> — Complete Project Documentation
              </h1>
              <p className="text-sm text-[#CFD8E4] mt-3 leading-relaxed">
                {PROJECT_INFO.summary}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
              <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                <Printer className="w-4 h-4" />
                <span>Print view</span>
              </button>
              <button type="button" onClick={handleDownloadPdf} disabled={exporting} className={BTN_GOLD}>
                <Download className="w-4 h-4" />
                <span>{exporting ? 'Preparing...' : 'Download PDF'}</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/12 text-xs">
            <div>
              <p className="text-2xl font-semibold text-[#DFC48C] tabular-nums">6</p>
              <p className="text-[#B9C5D4] mt-0.5">Role-based access tiers</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#DFC48C] tabular-nums">{API_ENDPOINTS.length}</p>
              <p className="text-[#B9C5D4] mt-0.5">REST API endpoints</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#DFC48C] tabular-nums">{DATABASE_SCHEMAS.length}</p>
              <p className="text-[#B9C5D4] mt-0.5">Mongoose collections</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-[#DFC48C] tabular-nums">10</p>
              <p className="text-[#B9C5D4] mt-0.5">Seeded luxury suites</p>
            </div>
          </div>
        </section>

        {/* 1. Tech Stack */}
        <section className={`${CARD_CLS} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
            <h2 className="font-display text-2xl font-semibold">01. Technology Stack</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3 px-6 font-medium">Layer</th>
                  <th className="py-3 px-4 font-medium">Technology</th>
                  <th className="py-3 px-6 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {TECH_STACK.map((row) => (
                  <tr key={row.layer}>
                    <td className="py-3 px-6 font-medium text-xs whitespace-nowrap">{row.layer}</td>
                    <td className="py-3 px-4 text-xs text-[#96712D] dark:text-[#DFC48C] font-medium whitespace-nowrap">
                      {row.technology}
                    </td>
                    <td className="py-3 px-6 text-xs text-[#4A5463] dark:text-[#B4C0CF]">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Core Modules */}
        <section className={`${CARD_CLS} p-6`}>
          <h2 className="font-display text-2xl font-semibold mb-4">02. Functional Modules</h2>
          <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
            {CORE_MODULES.map((m) => (
              <div key={m.name} className="pb-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
                <h3 className="text-sm font-semibold text-[#0B192C] dark:text-[#FDFCFA]">{m.name}</h3>
                <p className="text-xs text-[#4A5463] dark:text-[#B4C0CF] mt-1.5 leading-relaxed">
                  {m.features}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Design System */}
        <section className={`${CARD_CLS} p-6 space-y-5`}>
          <h2 className="font-display text-2xl font-semibold">03. Design System & Typography</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PROJECT_INFO.designPalette.map((c) => (
              <div key={c.hex} className="flex items-start gap-3">
                <span
                  className="w-9 h-9 rounded-lg border border-[#DDD3C3] dark:border-[#243B5A] shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold">
                    {c.name} <span className="font-mono font-normal text-[#647082] dark:text-[#8E9EB3]">{c.hex}</span>
                  </p>
                  <p className="text-[11px] text-[#5B6472] dark:text-[#9CA8B8] mt-0.5">{c.usage}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[#EFE9DF] dark:border-[#1B314E]">
            {PROJECT_INFO.typography.map((t) => (
              <div key={t.role}>
                <p className="text-xs font-semibold text-[#96712D] dark:text-[#DFC48C]">{t.role}</p>
                <p className="text-sm font-medium mt-0.5">{t.font}</p>
                <p className="text-[11px] text-[#5B6472] dark:text-[#9CA8B8] mt-0.5">{t.usage}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. RBAC Matrix */}
        <section className={`${CARD_CLS} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
            <h2 className="font-display text-2xl font-semibold">04. Role-Based Access Matrix</h2>
            <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5">
              Enforced on every Express REST endpoint via JWT verification and role middleware.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3 px-5 font-medium">Role</th>
                  <th className="py-3 px-3 font-medium">Dashboard</th>
                  <th className="py-3 px-3 font-medium">Rooms</th>
                  <th className="py-3 px-3 font-medium">Bookings</th>
                  <th className="py-3 px-3 font-medium">Billing</th>
                  <th className="py-3 px-3 font-medium">Housekeeping</th>
                  <th className="py-3 px-5 font-medium">Users</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {ROLES_MATRIX.map((r) => (
                  <tr key={r.role}>
                    <td className="py-3 px-5 font-semibold whitespace-nowrap">{r.label}</td>
                    <td className="py-3 px-3 text-[#4A5463] dark:text-[#B4C0CF]">{r.dashboards}</td>
                    <td className="py-3 px-3 text-[#4A5463] dark:text-[#B4C0CF]">{r.rooms}</td>
                    <td className="py-3 px-3 text-[#4A5463] dark:text-[#B4C0CF]">{r.bookings}</td>
                    <td className="py-3 px-3 text-[#4A5463] dark:text-[#B4C0CF]">{r.billing}</td>
                    <td className="py-3 px-3 text-[#4A5463] dark:text-[#B4C0CF]">{r.housekeeping}</td>
                    <td className="py-3 px-5 text-[#4A5463] dark:text-[#B4C0CF]">{r.users}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Database Schemas */}
        <section className={`${CARD_CLS} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
            <h2 className="font-display text-2xl font-semibold">05. Database Schemas (MongoDB / Mongoose)</h2>
          </div>
          <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
            {DATABASE_SCHEMAS.map((s) => (
              <div key={s.collection} className="px-6 py-4">
                <p className="font-mono text-xs font-semibold text-[#96712D] dark:text-[#DFC48C]">
                  {s.collection}
                </p>
                <p className="font-mono text-[11px] text-[#3F4856] dark:text-[#C5D0DF] mt-1 leading-relaxed">
                  {s.fields}
                </p>
                <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1">{s.notes}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. API Endpoints */}
        <section className={`${CARD_CLS} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
            <h2 className="font-display text-2xl font-semibold">06. REST API Endpoints ({API_ENDPOINTS.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3 px-5 font-medium">Method</th>
                  <th className="py-3 px-4 font-medium">Path</th>
                  <th className="py-3 px-4 font-medium">Access</th>
                  <th className="py-3 px-5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {API_ENDPOINTS.map((e) => (
                  <tr key={`${e.method}-${e.path}`}>
                    <td className="py-2.5 px-5 font-mono font-semibold text-[#96712D] dark:text-[#DFC48C]">
                      {e.method}
                    </td>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">{e.path}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#5B6472] dark:text-[#9CA8B8]">
                      {e.access}
                    </td>
                    <td className="py-2.5 px-5 text-[#4A5463] dark:text-[#B4C0CF]">{e.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 7. Security Safeguards */}
        <section className={`${CARD_CLS} p-6`}>
          <h2 className="font-display text-2xl font-semibold mb-4">07. Security Safeguards</h2>
          <ol className="space-y-2.5 text-xs text-[#3F4856] dark:text-[#C5D0DF] leading-relaxed">
            {SECURITY_CONTROLS.map((c, idx) => (
              <li key={idx} className="flex gap-3 pb-2.5 border-b border-[#EFE9DF] dark:border-[#1B314E] last:border-0">
                <span className="font-mono font-semibold text-[#96712D] dark:text-[#DFC48C] shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span>{c}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* 8. Directory Structure, Env Vars & Setup */}
        <section className={`${CARD_CLS} p-6 space-y-6`}>
          <div>
            <h2 className="font-display text-2xl font-semibold mb-3">08. Project Structure</h2>
            <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
              {PROJECT_STRUCTURE.map((f) => (
                <div key={f.path} className="py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs">
                  <span className="font-mono font-medium sm:w-56 shrink-0 text-[#96712D] dark:text-[#DFC48C]">
                    {f.path}
                  </span>
                  <span className="text-[#4A5463] dark:text-[#B4C0CF]">{f.role}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE9DF] dark:border-[#1B314E]">
            <h3 className="font-display text-xl font-semibold mb-3">Environment Variables</h3>
            <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
              {ENV_VARS.map((v) => (
                <div key={v.name} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs">
                  <span className="font-mono font-semibold sm:w-56 shrink-0">{v.name}</span>
                  <span className="text-[#96712D] dark:text-[#DFC48C] sm:w-32 shrink-0">{v.required}</span>
                  <span className="text-[#4A5463] dark:text-[#B4C0CF]">{v.purpose}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE9DF] dark:border-[#1B314E]">
            <h3 className="font-display text-xl font-semibold mb-3">Preview Role Accounts</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {PREVIEW_ACCOUNTS.map((a) => (
                <div key={a.email} className="p-3 rounded-lg bg-[#FAF7F2] dark:bg-[#0B192C] border border-[#EFE9DF] dark:border-[#1B314E]">
                  <p className="font-semibold">{a.role}</p>
                  <p className="font-mono text-[#96712D] dark:text-[#DFC48C] mt-0.5">{a.email}</p>
                  <p className="text-[#647082] dark:text-[#8E9EB3] mt-1">{a.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE9DF] dark:border-[#1B314E]">
            <h3 className="font-display text-xl font-semibold mb-3">Local Setup & Build Steps</h3>
            <div className="space-y-2 text-xs">
              {SETUP_STEPS.map((s) => (
                <div key={s.step} className="flex flex-col sm:flex-row gap-1 sm:gap-4">
                  <span className="font-semibold sm:w-48 shrink-0">{s.step}</span>
                  <span className="text-[#4A5463] dark:text-[#B4C0CF]">{s.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
