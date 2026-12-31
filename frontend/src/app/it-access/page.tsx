"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AxiosError } from "axios";
import { ArrowLeft, BrainCircuit, Check, CircleX, RefreshCw, ShieldCheck, X } from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";

interface Employee {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  designation: string;
  department_id: number;
  status: string;
}

interface EmployeeListResponse {
  items: Employee[];
  total: number;
  page: number;
  page_size: number;
}

interface AccessItem {
  id: number;
  application: string;
  access_level: string;
  status: string;
  external_account_id: string | null;
  provisioning_reference: string | null;
  error_message: string | null;
}

interface AccessRequest {
  id: number;
  employee_id: number;
  onboarding_id: number | null;
  request_type: string;
  status: string;
  comments: string | null;
  requested_at: string;
  items: AccessItem[];
}

interface Recommendation {
  application: string;
  access_level: string;
  rationale: string;
}

interface RecommendationResponse {
  employee_id: number;
  designation: string;
  department: string;
  model: string;
  summary: string;
  recommendations: Recommendation[];
  advisory_only: boolean;
}

interface ReviewTarget {
  requestId: number;
  itemId: number;
  application: string;
  decision: "APPROVED" | "REJECTED";
}

interface ProvisionTarget {
  requestId: number;
  itemId: number;
  application: string;
  status: "PROVISIONED" | "FAILED";
}

function ITAccessContent() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [recommendation, setRecommendation] = useState<RecommendationResponse | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [reviewComments, setReviewComments] = useState("");
  const [provisionTarget, setProvisionTarget] = useState<ProvisionTarget | null>(null);
  const [externalAccountId, setExternalAccountId] = useState("");
  const [provisioningReference, setProvisioningReference] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function refreshData() {
    setLoading(true);
    setErrorMessage("");
    try {
      const [requestResponse, employeeResponse] = await Promise.all([
        api.get<AccessRequest[]>("/it-access/"),
        api.get<EmployeeListResponse>("/employees", { params: { page: 1, page_size: 100 } }),
      ]);
      setRequests(requestResponse.data);
      setEmployees(employeeResponse.data.items);
      setSelectedEmployeeId((current) => current || String(employeeResponse.data.items[0]?.id || ""));
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail || "Unable to load IT access data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<AccessRequest[]>("/it-access/"),
      api.get<EmployeeListResponse>("/employees", { params: { page: 1, page_size: 100 } }),
    ])
      .then(([requestResponse, employeeResponse]) => {
        if (!active) return;
        setRequests(requestResponse.data);
        setEmployees(employeeResponse.data.items);
        setSelectedEmployeeId(String(employeeResponse.data.items[0]?.id || ""));
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setErrorMessage(axiosError.response?.data?.detail || "Unable to load IT access data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function getRecommendation() {
    if (!selectedEmployeeId) return;
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const response = await api.post<RecommendationResponse>(
        "/it-access/recommendations",
        { employee_id: Number(selectedEmployeeId) }
      );
      setRecommendation(response.data);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail || "Unable to generate a recommendation.");
    } finally {
      setBusy(false);
    }
  }

  async function createRequestFromRecommendation() {
    if (!recommendation || !recommendation.recommendations.length) return;
    const employee = employees.find(
      (candidate) => candidate.id === recommendation.employee_id
    );
    if (!employee || employee.status !== "ACTIVE") {
      setErrorMessage(
        "Additional access requests are available after employee onboarding is complete."
      );
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await api.post("/it-access/requests", {
        employee_id: employee.id,
        request_type: "ADDITIONAL_ACCESS",
        comments: "Created from AI role-based recommendations for IT review.",
        items: recommendation.recommendations.map((item) => ({
          application: item.application,
          access_level: item.access_level,
        })),
      });
      setSuccessMessage(
        "Access request created. Review and provision its items below."
      );
      await refreshData();
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setErrorMessage(
        axiosError.response?.data?.detail ||
          "Unable to create an access request from these suggestions."
      );
    } finally {
      setBusy(false);
    }
  }

  async function reviewItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewTarget) return;
    setBusy(true);
    setErrorMessage("");
    try {
      await api.post(
        `/it-access/${reviewTarget.requestId}/items/${reviewTarget.itemId}/review`,
        { status: reviewTarget.decision, comments: reviewComments.trim() || null }
      );
      setSuccessMessage(`${reviewTarget.application} access ${reviewTarget.decision.toLowerCase()}.`);
      setReviewTarget(null);
      setReviewComments("");
      await refreshData();
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail || "Unable to save access review.");
    } finally {
      setBusy(false);
    }
  }

  async function setProvisioningStatus(
    requestId: number,
    itemId: number,
    status: "IN_PROGRESS" | "PROVISIONED" | "FAILED",
    externalId?: string,
    reference?: string,
    error?: string
  ) {
    setBusy(true);
    setErrorMessage("");
    try {
      await api.patch(`/it-access/${requestId}/items/${itemId}/provisioning`, {
        status,
        external_account_id: externalId || null,
        provisioning_reference: reference || null,
        error_message: error || null,
      });
      setSuccessMessage(`Provisioning status updated to ${status.replaceAll("_", " ").toLowerCase()}.`);
      setProvisionTarget(null);
      setExternalAccountId("");
      setProvisioningReference("");
      await refreshData();
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setErrorMessage(axiosError.response?.data?.detail || "Unable to update provisioning status.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProvisioning(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!provisionTarget) return;
    const isProvisioned = provisionTarget.status === "PROVISIONED";
    await setProvisioningStatus(
      provisionTarget.requestId,
      provisionTarget.itemId,
      provisionTarget.status,
      isProvisioned ? externalAccountId.trim() : undefined,
      provisioningReference.trim(),
      isProvisioned ? undefined : externalAccountId.trim()
    );
  }

  const employeeById = new Map(employees.map((employee) => [employee.id, employee]));

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-6xl space-y-7">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"><ArrowLeft size={16} /> Back to dashboard</Link>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-blue-600 p-3 text-white"><ShieldCheck size={23} /></div><div><h1 className="text-2xl font-bold text-slate-900">IT Access</h1><p className="mt-1 text-sm text-slate-500">Review access requests, update provisioning, and get role-based AI advice.</p></div></div>
          <button type="button" onClick={() => void refreshData()} disabled={loading || busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={15} /> Refresh</button>
        </header>

        {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
        {successMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{successMessage}</p>}

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2"><BrainCircuit size={19} className="text-blue-600" /><h2 className="font-semibold text-slate-900">AI role advisor</h2></div>
          <p className="mt-2 text-sm text-slate-600">Uses designation and department only. Suggestions are not written to the request or provisioned automatically.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <select aria-label="Employee for access advice" value={selectedEmployeeId} onChange={(event) => { setSelectedEmployeeId(event.target.value); setRecommendation(null); }} disabled={!employees.length || busy} className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
              <option value="">Select an employee</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.first_name} {employee.last_name} · {employee.designation}</option>)}
            </select>
            <button type="button" onClick={() => void getRecommendation()} disabled={!selectedEmployeeId || busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"><BrainCircuit size={16} /> {busy ? "Working..." : "Suggest access"}</button>
          </div>
          {recommendation && <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/50 p-4"><p className="font-semibold text-slate-900">{recommendation.designation} · {recommendation.department}</p><p className="mt-2 text-sm text-slate-700">{recommendation.summary}</p><ul className="mt-3 space-y-2">{recommendation.recommendations.map((item) => <li key={item.application} className="text-sm"><span className="font-semibold">{item.application.replaceAll("_", " ")} ({item.access_level})</span><span className="text-slate-600"> — {item.rationale}</span></li>)}</ul>
            {recommendation.recommendations.length > 0 && employeeById.get(recommendation.employee_id)?.status === "ACTIVE" && <button type="button" onClick={() => void createRequestFromRecommendation()} disabled={busy} className="mt-4 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Create access request from suggestions</button>}
            {employeeById.get(recommendation.employee_id)?.status !== "ACTIVE" && <p className="mt-4 text-xs text-slate-600">This employee is still onboarding. Their existing onboarding access request appears below; review its items there.</p>}
            <p className="mt-3 text-xs text-slate-500">This creates a pending request. It does not grant access; IT review and provisioning are still required.</p></div>}
        </section>

        {reviewTarget && (
          <form onSubmit={(event) => void reviewItem(event)} className="rounded-xl border border-blue-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold text-slate-900">{reviewTarget.decision === "APPROVED" ? "Approve" : "Reject"} {reviewTarget.application.replaceAll("_", " ")}</h2><p className="mt-1 text-sm text-slate-500">A reason is required when rejecting an item.</p></div><button type="button" onClick={() => setReviewTarget(null)} aria-label="Close review form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={16} /></button></div>
            <textarea value={reviewComments} onChange={(event) => setReviewComments(event.target.value)} maxLength={2000} required={reviewTarget.decision === "REJECTED"} placeholder="Review comments" className="mt-4 w-full rounded-lg border border-slate-200 p-3 text-sm" />
            <button disabled={busy} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Save review</button>
          </form>
        )}

        {provisionTarget && (
          <form onSubmit={(event) => void saveProvisioning(event)} className="rounded-xl border border-blue-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold text-slate-900">{provisionTarget.status === "PROVISIONED" ? "Complete provisioning" : "Record provisioning failure"}</h2><p className="mt-1 text-sm text-slate-500">{provisionTarget.application.replaceAll("_", " ")}</p></div><button type="button" onClick={() => setProvisionTarget(null)} aria-label="Close provisioning form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={16} /></button></div>
            <input value={externalAccountId} onChange={(event) => setExternalAccountId(event.target.value)} required maxLength={255} placeholder={provisionTarget.status === "PROVISIONED" ? "External account ID" : "Explain the provisioning failure"} className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
            {provisionTarget.status === "PROVISIONED" && <input value={provisioningReference} onChange={(event) => setProvisioningReference(event.target.value)} maxLength={255} placeholder="Provisioning reference (optional)" className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />}
            <button disabled={busy} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Save status</button>
          </form>
        )}

        <section className="space-y-4">
          <div><h2 className="text-lg font-semibold text-slate-900">Access requests</h2><p className="mt-1 text-sm text-slate-500">{requests.length} requests from the database</p></div>
          {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading access requests...</p> : requests.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No access requests yet.</p> : requests.map((request) => {
            const employee = employeeById.get(request.employee_id);
            return (
              <article key={request.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">{employee ? `${employee.first_name} ${employee.last_name}` : `Employee #${request.employee_id}`}</h3><p className="mt-1 text-xs text-slate-500">Request #{request.id} · {request.request_type.replaceAll("_", " ")} · {request.status.replaceAll("_", " ")}</p></div><span className="text-xs text-slate-400">{new Date(request.requested_at).toLocaleDateString()}</span></div>
                <div className="mt-4 grid gap-3 lg:grid-cols-2">
                  {request.items.map((item) => (
                    <div key={item.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                      <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900">{item.application.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-slate-500">{item.access_level} · {item.status.replaceAll("_", " ")}</p></div><span className="text-xs text-slate-400">#{item.id}</span></div>
                      {item.error_message && <p className="mt-2 text-xs text-red-600">{item.error_message}</p>}
                      {item.external_account_id && <p className="mt-2 text-xs text-slate-500">Account: {item.external_account_id}</p>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {item.status === "PENDING" && <>
                          <button type="button" onClick={() => { setReviewComments(""); setReviewTarget({ requestId: request.id, itemId: item.id, application: item.application, decision: "APPROVED" }); }} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"><Check size={13} /> Approve</button>
                          <button type="button" onClick={() => { setReviewComments(""); setReviewTarget({ requestId: request.id, itemId: item.id, application: item.application, decision: "REJECTED" }); }} className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"><CircleX size={13} /> Reject</button>
                        </>}
                        {["APPROVED", "IN_PROGRESS", "FAILED"].includes(item.status) && <>
                          {item.status !== "IN_PROGRESS" && <button type="button" onClick={() => void setProvisioningStatus(request.id, item.id, "IN_PROGRESS")} disabled={busy} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-60">Start provisioning</button>}
                          <button type="button" onClick={() => { setExternalAccountId(""); setProvisioningReference(""); setProvisionTarget({ requestId: request.id, itemId: item.id, application: item.application, status: "PROVISIONED" }); }} className="rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">Mark provisioned</button>
                          <button type="button" onClick={() => { setExternalAccountId(""); setProvisioningReference(""); setProvisionTarget({ requestId: request.id, itemId: item.id, application: item.application, status: "FAILED" }); }} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Mark failed</button>
                        </>}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}

export default function ITAccessPage() {
  return <ProtectedRoute allowedRoles={["IT_ADMIN"]}><ITAccessContent /></ProtectedRoute>;
}
