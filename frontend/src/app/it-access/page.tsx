"use client";

import { useState } from "react";
import Link from "next/link";
import { AxiosError } from "axios";
import { ArrowLeft, BrainCircuit, RefreshCw, ShieldCheck } from "lucide-react";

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

interface AccessRecommendation {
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
  recommendations: AccessRecommendation[];
  advisory_only: boolean;
}

function ITAccessContent() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [recommendation, setRecommendation] =
    useState<RecommendationResponse | null>(null);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [loadingRecommendation, setLoadingRecommendation] = useState(false);
  const [error, setError] = useState("");

  async function loadEmployees() {
    setLoadingEmployees(true);
    setError("");

    try {
      const response = await api.get<EmployeeListResponse>("/employees", {
        params: { page: 1, page_size: 100 },
      });
      setEmployees(response.data.items);
      setSelectedEmployeeId((current) =>
        current || String(response.data.items[0]?.id || "")
      );
      setRecommendation(null);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(
        axiosError.response?.data?.detail ||
          "Unable to load employees. Please try again."
      );
    } finally {
      setLoadingEmployees(false);
    }
  }

  async function getRecommendation() {
    if (!selectedEmployeeId) return;

    setLoadingRecommendation(true);
    setError("");
    setRecommendation(null);

    try {
      const response = await api.post<RecommendationResponse>(
        "/it-access/recommendations",
        { employee_id: Number(selectedEmployeeId) }
      );
      setRecommendation(response.data);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(
        axiosError.response?.data?.detail ||
          "Unable to generate a recommendation. Please try again."
      );
    } finally {
      setLoadingRecommendation(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-5xl space-y-7">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Back to dashboard
        </Link>

        <header>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-3 text-white">
              <BrainCircuit size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
                IT Access Advisor
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Get a role-based draft using your local AI model.
              </p>
            </div>
          </div>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Review an employee role
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            The advisor uses department and designation only. It does not grant
            access or change onboarding.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void loadEmployees()}
              disabled={loadingEmployees}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={16} />
              {loadingEmployees
                ? "Loading employees..."
                : employees.length
                  ? "Refresh employees"
                  : "Load employees"}
            </button>

            <select
              aria-label="Employee"
              value={selectedEmployeeId}
              onChange={(event) => {
                setSelectedEmployeeId(event.target.value);
                setRecommendation(null);
              }}
              disabled={!employees.length || loadingRecommendation}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select an employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name} {employee.last_name} · {employee.designation}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void getRecommendation()}
              disabled={!selectedEmployeeId || loadingRecommendation}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <BrainCircuit size={17} />
              {loadingRecommendation ? "Thinking..." : "Suggest access"}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
        </section>

        {recommendation && (
          <section className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 shrink-0 text-emerald-600" size={21} />
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Suggested for {recommendation.designation}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {recommendation.department} · Model {recommendation.model}
                </p>
                <p className="mt-4 text-sm leading-6 text-slate-700">
                  {recommendation.summary}
                </p>
              </div>
            </div>

            {recommendation.recommendations.length ? (
              <ul className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {recommendation.recommendations.map((item) => (
                  <li
                    key={item.application}
                    className="flex flex-col gap-1 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.application.replaceAll("_", " ")}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {item.rationale}
                      </p>
                    </div>
                    <span className="mt-1 w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:mt-0">
                      {item.access_level}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                The model did not identify a supported application for this role.
              </p>
            )}

            <p className="mt-4 text-xs text-slate-500">
              Advisory only. An IT administrator must review every suggestion.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}

export default function ITAccessPage() {
  return (
    <ProtectedRoute allowedRoles={["IT_ADMIN"]}>
      <ITAccessContent />
    </ProtectedRoute>
  );
}
