
"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AxiosError } from "axios";
import {
  ArrowLeft,
  UserPlus,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";

import api from "@/lib/api";
import ProtectedRoute from "@/components/ProtectedRoute";

interface Department {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
}

interface EmployeeOnboardingResponse {
  employee: {
    id: number;
    employee_code: string;
    first_name: string;
    last_name: string;
    email: string;
    status: string;
  };
  onboarding: {
    id: number;
    employee_id: number;
    manager_email: string;
    status: string;
  };
}

const initialForm = {
  employee_code: "",
  first_name: "",
  last_name: "",
  email: "",
  designation: "",
  department_id: "",
  joining_date: "",
  manager_email: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50";

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">
        {label}
      </span>
      {children}
    </label>
  );
}

function NewEmployeeContent() {
  const router = useRouter();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);

  const [form, setForm] = useState(initialForm);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] =
    useState<EmployeeOnboardingResponse | null>(null);

  // Load active departments from FastAPI
  useEffect(() => {
    let active = true;

    api
      .get<{ items: Department[] }>("/departments", {
        params: { page: 1, page_size: 100 },
      })
      .then((response) => {
        if (!active) return;
        setDepartments(
          response.data.items.filter((department) => department.is_active)
        );
      })
      .catch((requestError) => {
        if (!active) return;
        const axiosError = requestError as AxiosError<{ detail?: string }>;
        setError(
          axiosError.response?.data?.detail ||
            "Unable to load departments. Please refresh the page."
        );
      })
      .finally(() => {
        if (active) setDepartmentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Update form fields
  const updateField = (
    field: keyof typeof initialForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // Submit employee and onboarding request together
  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess(null);

    if (!form.department_id) {
      setError("Please select a department.");
      return;
    }

    setSubmitting(true);

    try {
      const response =
        await api.post<EmployeeOnboardingResponse>(
          "/employees/onboard",
          {
            ...form,
            employee_code: form.employee_code.trim().toUpperCase(),
            first_name: form.first_name.trim(),
            last_name: form.last_name.trim(),
            email: form.email.trim().toLowerCase(),
            designation: form.designation.trim(),
            department_id: Number(form.department_id),
            manager_email: form.manager_email.trim().toLowerCase(),
          }
        );

      setSuccess(response.data);
    } catch (error) {
      const axiosError = error as AxiosError<{
        detail?: string | { msg?: string }[];
      }>;

      const detail = axiosError.response?.data?.detail;

      if (typeof detail === "string") {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(
          detail
            .map((item) => item.msg || "Invalid input")
            .join(", ")
        );
      } else {
        setError(
          "Unable to create employee and onboarding request. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Successful employee creation screen
  if (success) {
    return (
      <main className="min-h-screen bg-[#f6f8fc] p-5 md:p-9">
        <div className="mx-auto max-w-2xl rounded-xl border border-emerald-200 bg-white p-8 shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={30} />
          </div>

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            Employee created successfully!
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            The employee and onboarding request have been saved.
            The outbox event is ready for asynchronous n8n processing.
          </p>

          <div className="mt-6 space-y-3 rounded-lg bg-slate-50 p-5 text-sm">
            <p>
              <span className="text-slate-500">Employee:</span>{" "}
              <strong>
                {success.employee.first_name}{" "}
                {success.employee.last_name}
              </strong>
            </p>

            <p>
              <span className="text-slate-500">Employee ID:</span>{" "}
              <strong>{success.employee.id}</strong>
            </p>

            <p>
              <span className="text-slate-500">Employee code:</span>{" "}
              <strong>{success.employee.employee_code}</strong>
            </p>

            <p>
              <span className="text-slate-500">
                Onboarding request ID:
              </span>{" "}
              <strong>{success.onboarding.id}</strong>
            </p>

            <p>
              <span className="text-slate-500">Manager:</span>{" "}
              <strong>{success.onboarding.manager_email}</strong>
            </p>

            <p>
              <span className="text-slate-500">
                Onboarding status:
              </span>{" "}
              <strong>{success.onboarding.status}</strong>
            </p>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => router.push("/employees")}
              className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              View Employees
            </button>

            <button
              onClick={() => {
                setSuccess(null);
                setError("");
                setForm(initialForm);
              }}
              className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Add Another Employee
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f6f8fc] p-5 text-slate-800 md:p-9">
      <div className="mx-auto max-w-4xl space-y-7">
        <Link
          href="/employees"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Back to Employees
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
            Add New Employee
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Create an employee profile and initiate the onboarding workflow.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
        >
          <section>
            <h2 className="text-base font-semibold text-slate-900">
              Employee Information
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Enter the employee&apos;s basic information.
            </p>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Field label="Employee Code">
                <input
                  required
                  minLength={2}
                  maxLength={30}
                  value={form.employee_code}
                  onChange={(e) =>
                    updateField("employee_code", e.target.value)
                  }
                  placeholder="EMP-001"
                  className={inputClass}
                />
              </Field>

              <Field label="Designation">
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  value={form.designation}
                  onChange={(e) =>
                    updateField("designation", e.target.value)
                  }
                  placeholder="Software Engineer"
                  className={inputClass}
                />
              </Field>

              <Field label="First Name">
                <input
                  required
                  minLength={1}
                  maxLength={100}
                  value={form.first_name}
                  onChange={(e) =>
                    updateField("first_name", e.target.value)
                  }
                  placeholder="First name"
                  className={inputClass}
                />
              </Field>

              <Field label="Last Name">
                <input
                  required
                  minLength={1}
                  maxLength={100}
                  value={form.last_name}
                  onChange={(e) =>
                    updateField("last_name", e.target.value)
                  }
                  placeholder="Last name"
                  className={inputClass}
                />
              </Field>

              <Field label="Work Email">
                <input
                  required
                  type="email"
                  maxLength={255}
                  value={form.email}
                  onChange={(e) =>
                    updateField("email", e.target.value)
                  }
                  placeholder="employee@company.com"
                  className={inputClass}
                />
              </Field>

              <Field label="Joining Date">
                <input
                  required
                  type="date"
                  value={form.joining_date}
                  onChange={(e) =>
                    updateField("joining_date", e.target.value)
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Department">
                <select
                  required
                  value={form.department_id}
                  onChange={(e) =>
                    updateField("department_id", e.target.value)
                  }
                  disabled={
                    departmentsLoading || departments.length === 0
                  }
                  className={inputClass}
                >
                  <option value="">
                    {departmentsLoading
                      ? "Loading departments..."
                      : departments.length === 0
                        ? "No active departments available"
                        : "Select department"}
                  </option>

                  {departments.map((department) => (
                    <option
                      key={department.id}
                      value={department.id}
                    >
                      {department.name} ({department.code})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <div className="border-t border-slate-100" />

          <section>
            <h2 className="text-base font-semibold text-slate-900">
              Reporting Manager
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              The manager will receive the onboarding approval request.
            </p>

            <div className="mt-5 max-w-xl">
              <Field label="Manager Email">
                <input
                  required
                  type="email"
                  maxLength={255}
                  value={form.manager_email}
                  onChange={(e) =>
                    updateField("manager_email", e.target.value)
                  }
                  placeholder="manager@company.com"
                  className={inputClass}
                />
              </Field>
            </div>
          </section>

          <div className="border-t border-slate-100" />

          <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
            <Link
              href="/employees"
              className="rounded-lg border border-slate-200 px-5 py-3 text-center text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={
                submitting ||
                departmentsLoading ||
                departments.length === 0
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Creating Employee...
                </>
              ) : (
                <>
                  <UserPlus size={17} />
                  Save Employee & Start Onboarding
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

export default function NewEmployeePage() {
  return (
    <ProtectedRoute allowedRoles={["HR_ADMIN"]}>
      <NewEmployeeContent />
    </ProtectedRoute>
  );
}
