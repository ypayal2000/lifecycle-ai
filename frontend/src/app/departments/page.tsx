"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AxiosError } from "axios";
import { ArrowLeft, Building2, Pencil, Plus, RefreshCw, Save, X } from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";

interface Department {
  id: number;
  name: string;
  code: string;
  description: string | null;
  is_active: boolean;
}

interface DepartmentPageResponse {
  items: Department[];
  total: number;
}

const emptyForm = { name: "", code: "", description: "" };

function DepartmentsContent() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadDepartments() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get<DepartmentPageResponse>("/departments", {
        params: { page: 1, page_size: 100 },
      });
      setDepartments(response.data.items);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || "Unable to load departments.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api
      .get<DepartmentPageResponse>("/departments", {
        params: { page: 1, page_size: 100 },
      })
      .then((response) => {
        if (active) setDepartments(response.data.items);
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setError(axiosError.response?.data?.detail || "Unable to load departments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.post("/departments", {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
      });
      setForm(emptyForm);
      setMessage("Department created.");
      await loadDepartments();
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || "Unable to create department.");
    } finally {
      setSaving(false);
    }
  }

  function startEditing(department: Department) {
    setEditingId(department.id);
    setEditForm({
      name: department.name,
      code: department.code,
      description: department.description || "",
    });
    setError("");
    setMessage("");
  }

  async function saveDepartment(departmentId: number) {
    setSaving(true);
    setError("");
    try {
      await api.patch(`/departments/${departmentId}`, {
        name: editForm.name.trim(),
        code: editForm.code.trim().toUpperCase(),
        description: editForm.description.trim() || null,
      });
      setEditingId(null);
      setMessage("Department updated.");
      await loadDepartments();
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || "Unable to update department.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleDepartment(department: Department) {
    setSaving(true);
    setError("");
    try {
      await api.patch(`/departments/${department.id}`, {
        is_active: !department.is_active,
      });
      setMessage(`Department ${department.is_active ? "deactivated" : "activated"}.`);
      await loadDepartments();
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || "Unable to update department status.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-6xl space-y-7">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600">
          <ArrowLeft size={16} /> Back to dashboard
        </Link>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-3 text-white"><Building2 size={23} /></div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
              <p className="mt-1 text-sm text-slate-500">Manage departments used by employee records.</p>
            </div>
          </div>
          <button type="button" onClick={() => void loadDepartments()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-60">
            <RefreshCw size={15} /> Refresh
          </button>
        </header>

        <form onSubmit={createDepartment} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-[1fr_140px_2fr_auto]">
          <input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Department name" aria-label="Department name" className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
          <input required minLength={2} maxLength={20} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="Code" aria-label="Department code" className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
          <input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Description (optional)" aria-label="Description" className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
          <button disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"><Plus size={16} /> Add</button>
        </form>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Department directory <span className="ml-2 text-sm font-normal text-slate-500">{departments.length}</span></h2></div>
          {loading ? <p className="p-8 text-center text-sm text-slate-500">Loading departments...</p> : departments.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No departments have been created.</p> : (
            <div className="divide-y divide-slate-100">
              {departments.map((department) => (
                <div key={department.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_120px_2fr_auto] md:items-center">
                  {editingId === department.id ? (
                    <>
                      <input value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} aria-label="Edit department name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input value={editForm.code} onChange={(event) => setEditForm({ ...editForm, code: event.target.value })} aria-label="Edit department code" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} aria-label="Edit department description" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void saveDepartment(department.id)} disabled={saving} aria-label="Save department" className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-60"><Save size={16} /></button>
                        <button type="button" onClick={() => setEditingId(null)} aria-label="Cancel edit" className="rounded-lg border border-slate-200 p-2 text-slate-600"><X size={16} /></button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div><p className="font-semibold text-slate-900">{department.name}</p><p className="mt-1 text-xs text-slate-500">{department.code}</p></div>
                      <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${department.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{department.is_active ? "Active" : "Inactive"}</span>
                      <p className="text-sm text-slate-600">{department.description || "No description"}</p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => startEditing(department)} aria-label={`Edit ${department.name}`} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Pencil size={15} /></button>
                        <button type="button" onClick={() => void toggleDepartment(department)} disabled={saving} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60">{department.is_active ? "Deactivate" : "Activate"}</button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function DepartmentsPage() {
  return <ProtectedRoute allowedRoles={["HR_ADMIN"]}><DepartmentsContent /></ProtectedRoute>;
}
