"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AxiosError } from "axios";
import { ArrowLeft, ClipboardCheck, RefreshCw, UserPlus } from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface OnboardingRequest {
  id: number;
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_email: string;
  designation: string;
  department_id: number;
  manager_email: string;
  status: string;
  requested_at: string;
  updated_at: string;
}

interface OnboardingListResponse {
  items: OnboardingRequest[];
  total: number;
  page: number;
  page_size: number;
}

const statuses = ["", "REQUESTED", "PENDING_APPROVAL", "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED", "FAILED", "CANCELLED"];

function OnboardingContent() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<OnboardingRequest[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadRequests() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get<OnboardingListResponse>("/onboarding/requests", {
        params: { page: 1, page_size: 100, ...(status ? { status } : {}) },
      });
      setRequests(response.data.items);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || "Unable to load onboarding requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api
      .get<OnboardingListResponse>("/onboarding/requests", {
        params: { page: 1, page_size: 100 },
      })
      .then((response) => {
        if (active) setRequests(response.data.items);
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setError(axiosError.response?.data?.detail || "Unable to load onboarding requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-6xl space-y-7">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"><ArrowLeft size={16} /> Back to dashboard</Link>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-600 p-3 text-white"><UserPlus size={22} /></div>
            <div><h1 className="text-2xl font-bold text-slate-900">Onboarding</h1><p className="mt-1 text-sm text-slate-500">Live onboarding requests and their current state.</p></div>
          </div>
          <div className="flex gap-2">
            {user?.role === "HR_ADMIN" ? (
              <Link href="/employees/new" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><UserPlus size={16} /> Add employee</Link>
            ) : (
              <Link href="/approvals" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><ClipboardCheck size={16} /> Review approvals</Link>
            )}
            <button type="button" onClick={() => void loadRequests()} disabled={loading} aria-label="Refresh onboarding requests" className="rounded-lg border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={16} /></button>
          </div>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-slate-900">Requests</h2><p className="mt-1 text-xs text-slate-500">{requests.length} shown</p></div>
            <div className="flex items-center gap-2 text-sm">
              <label htmlFor="onboarding-status" className="text-slate-500">Status</label>
              <select id="onboarding-status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2">
                {statuses.map((item) => <option key={item || "all"} value={item}>{item ? item.replaceAll("_", " ") : "All"}</option>)}
              </select>
              <button type="button" onClick={() => void loadRequests()} disabled={loading} className="rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60">Apply</button>
            </div>
          </div>

          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading onboarding requests...</p> : requests.length === 0 ? <p className="py-12 text-center text-sm text-slate-500">No onboarding requests match this filter.</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="px-3 py-3">Employee</th><th className="px-3 py-3">Role</th><th className="px-3 py-3">Manager</th><th className="px-3 py-3">Requested</th><th className="px-3 py-3">Status</th></tr></thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-3 py-4"><p className="text-sm font-semibold text-slate-900">{request.employee_name}</p><p className="mt-1 text-xs text-slate-500">{request.employee_code} · {request.employee_email}</p></td>
                      <td className="px-3 py-4 text-sm">{request.designation}</td>
                      <td className="px-3 py-4 text-sm">{request.manager_email}</td>
                      <td className="px-3 py-4 text-xs text-slate-500">{new Date(request.requested_at).toLocaleDateString()}</td>
                      <td className="px-3 py-4"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{request.status.replaceAll("_", " ")}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function OnboardingPage() {
  return <ProtectedRoute allowedRoles={["HR_ADMIN", "MANAGER"]}><OnboardingContent /></ProtectedRoute>;
}
