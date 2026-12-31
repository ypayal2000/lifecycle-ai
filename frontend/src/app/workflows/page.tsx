"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AxiosError } from "axios";
import { ArrowLeft, RefreshCw, Workflow } from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";

interface WorkflowEvent {
  id: number;
  event_type: string;
  aggregate_type: string;
  aggregate_id: number;
  status: string;
  attempts: number;
  available_at: string;
  created_at: string;
  delivered_at: string | null;
  last_error: string | null;
}

interface WorkflowEventList {
  items: WorkflowEvent[];
  total: number;
  page: number;
  page_size: number;
}

const statusOptions = ["", "PENDING", "PROCESSING", "DELIVERED", "FAILED"];

function WorkflowContent() {
  const [events, setEvents] = useState<WorkflowEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadEvents(filter = status) {
    setLoading(true);
    setError("");
    try {
      const response = await api.get<WorkflowEventList>("/workflows/outbox", {
        params: { page: 1, page_size: 100, ...(filter ? { status: filter } : {}) },
      });
      setEvents(response.data.items);
      setTotal(response.data.total);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || "Unable to load workflow events.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api
      .get<WorkflowEventList>("/workflows/outbox", {
        params: { page: 1, page_size: 100 },
      })
      .then((response) => {
        if (!active) return;
        setEvents(response.data.items);
        setTotal(response.data.total);
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setError(axiosError.response?.data?.detail || "Unable to load workflow events.");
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
            <div className="rounded-xl bg-indigo-600 p-3 text-white"><Workflow size={22} /></div>
            <div><h1 className="text-2xl font-bold text-slate-900">Workflow Monitor</h1><p className="mt-1 text-sm text-slate-500">Database outbox handoffs used by the existing n8n workflow.</p></div>
          </div>
          <button type="button" onClick={() => void loadEvents()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={15} /> Refresh</button>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-slate-900">Outbox events</h2><p className="mt-1 text-xs text-slate-500">{total} matching events · this page is read-only</p></div>
            <div className="flex items-center gap-2 text-sm">
              <label htmlFor="workflow-status" className="text-slate-500">Status</label>
              <select id="workflow-status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2">
                {statusOptions.map((item) => <option key={item || "all"} value={item}>{item || "All"}</option>)}
              </select>
              <button type="button" onClick={() => void loadEvents(status)} disabled={loading} className="rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60">Apply</button>
            </div>
          </div>

          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading workflow events...</p> : events.length === 0 ? <p className="py-12 text-center text-sm text-slate-500">No workflow events match this filter.</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="px-3 py-3">Event</th><th className="px-3 py-3">Aggregate</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Attempts</th><th className="px-3 py-3">Created</th><th className="px-3 py-3">Last error</th></tr></thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-b border-slate-100 align-top last:border-0">
                      <td className="px-3 py-4"><p className="text-sm font-semibold text-slate-900">{event.event_type}</p><p className="mt-1 text-xs text-slate-400">#{event.id}</p></td>
                      <td className="px-3 py-4 text-sm">{event.aggregate_type} #{event.aggregate_id}</td>
                      <td className="px-3 py-4"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{event.status}</span></td>
                      <td className="px-3 py-4 text-sm">{event.attempts}</td>
                      <td className="px-3 py-4 text-xs text-slate-500">{new Date(event.created_at).toLocaleString()}</td>
                      <td className="max-w-xs px-3 py-4 text-xs text-red-600">{event.last_error || "—"}</td>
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

export default function WorkflowsPage() {
  return <ProtectedRoute allowedRoles={["HR_ADMIN", "IT_ADMIN"]}><WorkflowContent /></ProtectedRoute>;
}
