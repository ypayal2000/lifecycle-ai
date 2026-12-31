
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { AxiosError } from "axios";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Clock,
  ClipboardCheck,
  LoaderCircle,
  History,
} from "lucide-react";

import api from "@/lib/api";
import ProtectedRoute from "@/components/ProtectedRoute";

interface PendingApproval {
  onboarding_id: number;
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_email: string;
  designation: string;
  department_id: number;
  manager_email: string;
  status: string;
  requested_at: string;
}

interface ApprovalListResponse {
  items: PendingApproval[];
  total: number;
  page: number;
  page_size: number;
}

interface ApprovalHistory {
  onboarding_id: number;
  decision?: string | null;
  approver_user_id?: number;
  comments?: string | null;
  decided_at?: string;
  message?: string;
}

function ManagerApprovalsContent() {
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedRequest, setSelectedRequest] =
    useState<PendingApproval | null>(null);

  const [decision, setDecision] = useState<
    "APPROVED" | "REJECTED" | null
  >(null);

  const [comments, setComments] = useState("");
  const [history, setHistory] = useState<ApprovalHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchApprovals = useCallback(() =>
    api.get<ApprovalListResponse>("/approvals/me/pending", {
      params: { page: 1, page_size: 100 },
    }),
  []);

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetchApprovals();

      setApprovals(response.data.items);
      setTotal(response.data.total);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;

      setError(
        axiosError.response?.data?.detail ||
          "Unable to load your pending approvals."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchApprovals]);

  useEffect(() => {
    let active = true;

    fetchApprovals()
      .then((response) => {
        if (!active) return;
        setError("");
        setApprovals(response.data.items);
        setTotal(response.data.total);
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setError(
          axiosError.response?.data?.detail ||
            "Unable to load your pending approvals."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchApprovals]);

  const openDecision = (
    request: PendingApproval,
    selectedDecision: "APPROVED" | "REJECTED"
  ) => {
    setSelectedRequest(request);
    setDecision(selectedDecision);
    setComments("");
    setError("");
    setSuccess("");
  };

  const submitDecision = async () => {
    if (!selectedRequest || !decision) return;

    if (decision === "REJECTED" && !comments.trim()) {
      setError("Please provide a reason for rejecting this request.");
      return;
    }

    setProcessingId(selectedRequest.onboarding_id);
    setError("");
    setSuccess("");

    try {
      await api.post(
        `/approvals/${selectedRequest.onboarding_id}/decide`,
        {
          decision,
          comments: comments.trim() || null,
        }
      );

      setSuccess(
        `Onboarding request #${selectedRequest.onboarding_id} was ${decision.toLowerCase()} successfully.`
      );

      setSelectedRequest(null);
      setDecision(null);
      setComments("");

      await loadApprovals();
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;

      setError(
        axiosError.response?.data?.detail ||
          "Unable to process this approval. Please try again."
      );
    } finally {
      setProcessingId(null);
    }
  };

  const viewHistory = async (onboardingId: number) => {
    setHistory(null);
    setHistoryLoading(true);
    setError("");

    try {
      const response = await api.get<ApprovalHistory>(
        `/approvals/${onboardingId}/history`
      );

      setHistory(response.data);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;

      setError(
        axiosError.response?.data?.detail ||
          "Unable to load approval history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-[1400px] space-y-7">

        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              My Approvals
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Review employee onboarding requests assigned to you.
            </p>
          </div>

          <button
            onClick={() => void loadApprovals()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-50 p-3 text-amber-600">
                <Clock size={22} />
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  Pending decisions
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {total}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                <ClipboardCheck size={22} />
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  Requests loaded
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {approvals.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {error && !selectedRequest && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Pending Onboarding Requests
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              These requests require your decision.
            </p>
          </div>

          {loading ? (
            <div className="py-14 text-center text-sm text-slate-500">
              Loading approval requests...
            </div>
          ) : approvals.length === 0 ? (
            <div className="py-14 text-center">
              <CheckCircle2
                size={35}
                className="mx-auto text-emerald-500"
              />
              <p className="mt-3 font-semibold text-slate-800">
                No pending approvals
              </p>
              <p className="mt-1 text-sm text-slate-500">
                You&apos;re all caught up!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {approvals.map((request) => (
                <div
                  key={request.onboarding_id}
                  className="rounded-xl border border-slate-200 p-5 transition hover:border-blue-200"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-base font-semibold text-slate-900">
                          {request.employee_name}
                        </h3>

                        <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
                          {request.status.replaceAll("_", " ")}
                        </span>
                      </div>

                      <div className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                        <p>
                          <span className="text-slate-500">
                            Employee code:{" "}
                          </span>
                          {request.employee_code}
                        </p>

                        <p>
                          <span className="text-slate-500">
                            Employee email:{" "}
                          </span>
                          {request.employee_email}
                        </p>

                        <p>
                          <span className="text-slate-500">
                            Designation:{" "}
                          </span>
                          {request.designation}
                        </p>

                        <p>
                          <span className="text-slate-500">
                            Department ID:{" "}
                          </span>
                          {request.department_id}
                        </p>

                        <p>
                          <span className="text-slate-500">
                            Joining request date:{" "}
                          </span>
                          {formatDate(request.requested_at)}
                        </p>

                        <p>
                          <span className="text-slate-500">
                            Onboarding ID:{" "}
                          </span>
                          {request.onboarding_id}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-start gap-2">
                      <button
                        type="button"
                        onClick={() => {
                            console.log("Approve button clicked:", request.onboarding_id);
                            openDecision(request, "APPROVED");
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                        >
                        <CheckCircle2 size={16} />
                        Approve
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                            console.log("Reject button clicked:", request.onboarding_id);
                            openDecision(request, "REJECTED");
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                        >
                        <XCircle size={16} />
                        Reject
                        </button>

                      <button
                        onClick={() =>
                          void viewHistory(request.onboarding_id)
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
                      >
                        <History size={16} />
                        History
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && total > approvals.length && (
            <p className="mt-4 text-xs text-slate-500">
              Showing {approvals.length} of {total} requests.
            </p>
          )}
        </section>

        {selectedRequest && decision && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              {decision === "APPROVED"
                ? "Confirm onboarding approval"
                : "Reject onboarding request"}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {selectedRequest.employee_name} ·{" "}
              {selectedRequest.employee_code}
            </p>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              Comments {decision === "REJECTED" ? "(Required)" : "(Optional)"}
            </label>

            <textarea
              value={comments}
              onChange={(event) => setComments(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder={
                decision === "REJECTED"
                  ? "Please explain why this onboarding request is being rejected..."
                  : "Add optional approval comments..."
              }
              className="mt-2 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
            />

            {error && (
              <p className="mt-2 text-sm text-red-600">{error}</p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                onClick={() => {
                  setSelectedRequest(null);
                  setDecision(null);
                  setError("");
                }}
                disabled={processingId !== null}
                className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                onClick={() => void submitDecision()}
                disabled={
                  processingId !== null ||
                  (decision === "REJECTED" && !comments.trim())
                }
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 ${
                  decision === "APPROVED"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {processingId !== null ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" />
                    Processing...
                  </>
                ) : decision === "APPROVED" ? (
                  "Confirm Approval"
                ) : (
                  "Confirm Rejection"
                )}
              </button>
            </div>
          </div>
        )}

        {historyLoading && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
            Loading approval history...
          </div>
        )}

        {history && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">
                Approval History
              </h2>
              <button
                onClick={() => setHistory(null)}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <p>
                <span className="text-slate-500">Onboarding ID: </span>
                {history.onboarding_id}
              </p>

              <p>
                <span className="text-slate-500">Decision: </span>
                {history.decision || "No decision recorded"}
              </p>

              {history.approver_user_id !== undefined && (
                <p>
                  <span className="text-slate-500">Approver user ID: </span>
                  {history.approver_user_id}
                </p>
              )}

              {history.comments && (
                <p>
                  <span className="text-slate-500">Comments: </span>
                  {history.comments}
                </p>
              )}

              {history.decided_at && (
                <p>
                  <span className="text-slate-500">Decision date: </span>
                  {new Date(history.decided_at).toLocaleString()}
                </p>
              )}

              {history.message && (
                <p className="text-slate-500">{history.message}</p>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default function ManagerApprovalsPage() {
  return (
    <ProtectedRoute allowedRoles={["MANAGER"]}>
      <ManagerApprovalsContent />
    </ProtectedRoute>
  );
}
