"use client";

import Link from "next/link";
import { ArrowLeft, LogOut, UserRound } from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";

function AccountContent() {
  const { user, logout } = useAuth();

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-3xl space-y-7">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"><ArrowLeft size={16} /> Back to dashboard</Link>
        <header className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-600 p-3 text-white"><UserRound size={22} /></div>
          <div><h1 className="text-2xl font-bold text-slate-900">Account</h1><p className="mt-1 text-sm text-slate-500">Your signed-in LifeCycle AI account.</p></div>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <dl className="divide-y divide-slate-100">
            <div className="grid gap-1 py-4 sm:grid-cols-[150px_1fr]"><dt className="text-sm text-slate-500">Email</dt><dd className="text-sm font-medium text-slate-900">{user?.email}</dd></div>
            <div className="grid gap-1 py-4 sm:grid-cols-[150px_1fr]"><dt className="text-sm text-slate-500">Role</dt><dd className="text-sm font-medium text-slate-900">{user?.role?.replaceAll("_", " ")}</dd></div>
            <div className="grid gap-1 py-4 sm:grid-cols-[150px_1fr]"><dt className="text-sm text-slate-500">Employee link</dt><dd className="text-sm font-medium text-slate-900">{user?.employee_id ?? "Not linked"}</dd></div>
          </dl>
          <button type="button" onClick={logout} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"><LogOut size={16} /> Sign out</button>
        </section>
      </div>
    </main>
  );
}

export default function SettingsPage() {
  return <ProtectedRoute><AccountContent /></ProtectedRoute>;
}
