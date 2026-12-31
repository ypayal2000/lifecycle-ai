
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AxiosError } from "axios";
import {
  ArrowLeft,
  Plus,
  Search,
  Users,
  RefreshCw,
  Building2,
} from "lucide-react";

import api from "@/lib/api";
import ProtectedRoute from "@/components/ProtectedRoute";

interface Employee {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  designation: string;
  department_id: number;
  status: string;
  joining_date: string;
  created_at: string;
  updated_at: string;
}

interface Department {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
}

interface EmployeeListResponse {
  items: Employee[];
  total: number;
  page: number;
  page_size: number;
}

interface OnboardingListResponse {
  items: {
    employee_id: number;
    status: string;
  }[];
  total: number;
  page: number;
  page_size: number;
}

function EmployeesContent() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [onboardingStatuses, setOnboardingStatuses] = useState<OnboardingListResponse["items"]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [employeeResponse, departmentResponse, onboardingResponse] = await Promise.all([
        api.get<EmployeeListResponse>("/employees", {
          params: { page: 1, page_size: 100 },
        }),
        api.get<{ items: Department[] }>("/departments", {
          params: { page: 1, page_size: 100 },
        }),
        api.get<OnboardingListResponse>("/onboarding/requests", {
          params: { page: 1, page_size: 100 },
        }),
      ]);

      setError("");
      setEmployees(employeeResponse.data.items);
      setTotal(employeeResponse.data.total);
      setDepartments(departmentResponse.data.items);
      setOnboardingStatuses(onboardingResponse.data.items);
    } catch (error) {
      const axiosError = error as AxiosError<{ detail?: string }>;
      setError(
        axiosError.response?.data?.detail ||
          "Unable to load employee records. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get<EmployeeListResponse>("/employees", {
        params: { page: 1, page_size: 100 },
      }),
      api.get<{ items: Department[] }>("/departments", {
        params: { page: 1, page_size: 100 },
      }),
      api.get<OnboardingListResponse>("/onboarding/requests", {
        params: { page: 1, page_size: 100 },
      }),
    ])
      .then(([employeeResponse, departmentResponse, onboardingResponse]) => {
        if (!active) return;
        setError("");
        setEmployees(employeeResponse.data.items);
        setTotal(employeeResponse.data.total);
        setDepartments(departmentResponse.data.items);
        setOnboardingStatuses(onboardingResponse.data.items);
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setError(
          axiosError.response?.data?.detail ||
            "Unable to load employee records. Please try again."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredEmployees = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return employees.filter((employee) => {
      const matchesSearch =
        !normalizedSearch ||
        `${employee.first_name} ${employee.last_name}`
          .toLowerCase()
          .includes(normalizedSearch) ||
        employee.email.toLowerCase().includes(normalizedSearch) ||
        employee.employee_code.toLowerCase().includes(normalizedSearch);

      const matchesDepartment =
        departmentFilter === "all" ||
        String(employee.department_id) === departmentFilter;

      return matchesSearch && matchesDepartment;
    });
  }, [employees, search, departmentFilter]);

  const departmentName = (departmentId: number) =>
    departments.find((department) => department.id === departmentId)?.name ||
    `Department ${departmentId}`;
  const onboardingStatusByEmployee = new Map(
    onboardingStatuses.map((request) => [request.employee_id, request.status])
  );

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-[1400px] space-y-7">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Back to dashboard
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Employee Management
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Manage employee records and initiate onboarding.
            </p>
          </div>

          <Link
            href="/employees/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={17} />
            Add Employee
          </Link>
        </div>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                <Users size={21} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Total employees</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {total}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-50 p-3 text-purple-600">
                <Building2 size={21} />
              </div>
              <div>
                <p className="text-xs text-slate-500">Active departments</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {departments.filter((department) => department.is_active).length}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email or employee code..."
                className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={departmentFilter}
              onChange={(event) => setDepartmentFilter(event.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"
            >
              <option value="all">All departments</option>
              {departments
                .filter((department) => department.is_active)
                .map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
            </select>

            <button
              onClick={() => {
                setLoading(true);
                setError("");
                void loadData();
              }}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="px-3 py-4 font-semibold">Employee</th>
                  <th className="px-3 py-4 font-semibold">Employee code</th>
                  <th className="px-3 py-4 font-semibold">Department</th>
                  <th className="px-3 py-4 font-semibold">Designation</th>
                  <th className="px-3 py-4 font-semibold">Joining date</th>
                  <th className="px-3 py-4 font-semibold">Status</th>
                  <th className="px-3 py-4 font-semibold">Onboarding</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-12 text-center text-sm text-slate-500">
                      Loading employees...
                    </td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-12 text-center text-sm text-slate-500">
                      No employees found.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((employee) => (
                    <tr
                      key={employee.id}
                      className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                    >
                      <td className="px-3 py-4">
                        <p className="text-sm font-semibold text-slate-800">
                          {employee.first_name} {employee.last_name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {employee.email}
                        </p>
                      </td>
                      <td className="px-3 py-4 text-sm">
                        {employee.employee_code}
                      </td>
                      <td className="px-3 py-4 text-sm">
                        {departmentName(employee.department_id)}
                      </td>
                      <td className="px-3 py-4 text-sm">
                        {employee.designation}
                      </td>
                      <td className="px-3 py-4 text-sm">
                        {employee.joining_date}
                      </td>
                      <td className="px-3 py-4">
                        <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                          {employee.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <span className="rounded-md bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700">
                          {onboardingStatusByEmployee.get(employee.id)?.replaceAll("_", " ") || "Not started"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && (
            <p className="mt-4 text-xs text-slate-500">
              Showing {filteredEmployees.length} of {total} employees loaded.
              {total > employees.length &&
                " This view currently loads the first 100 records."}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

export default function EmployeesPage() {
  return (
    <ProtectedRoute allowedRoles={["HR_ADMIN"]}>
      <EmployeesContent />
    </ProtectedRoute>
  );
}
