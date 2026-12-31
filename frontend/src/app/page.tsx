"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  ClipboardCheck,
  Clock3,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserPlus,
  Users,
  Workflow,
  X,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";
import { useAuth, type UserRole } from "@/context/AuthContext";

interface DashboardCard {
  label: string;
  value: number;
  href: string;
}

interface DashboardSection {
  title: string;
  items: { label: string; value: number }[];
}

interface DashboardActivity {
  id: number;
  title: string;
  description: string;
  status: string;
  occurred_at: string;
}

interface DashboardSummary {
  role: UserRole;
  cards: DashboardCard[];
  sections: DashboardSection[];
  recent_activity: DashboardActivity[];
}

const navigationByRole: Record<
  UserRole,
  { label: string; href: string; icon: typeof LayoutDashboard }[]
> = {
  HR_ADMIN: [
    { label: "Overview", href: "/", icon: LayoutDashboard },
    { label: "Employees", href: "/employees", icon: Users },
    { label: "Departments", href: "/departments", icon: Building2 },
    { label: "Onboarding", href: "/onboarding", icon: UserPlus },
    { label: "IT Access", href: "/it-access", icon: ShieldCheck },
    { label: "Workflow Monitor", href: "/workflows", icon: Workflow },
  ],
  MANAGER: [
    { label: "Overview", href: "/", icon: LayoutDashboard },
    { label: "Onboarding", href: "/onboarding", icon: UserPlus },
    { label: "My Approvals", href: "/approvals", icon: ClipboardCheck },
  ],
  IT_ADMIN: [
    { label: "Overview", href: "/", icon: LayoutDashboard },
    { label: "IT Access", href: "/it-access", icon: ShieldCheck },
    { label: "Workflow Monitor", href: "/workflows", icon: Workflow },
  ],
};

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function DashboardContent() {
  const { user, logout } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function refreshSummary() {
    setRefreshing(true);
    setError("");
    try {
      const response = await api.get<DashboardSummary>("/dashboard/summary");
      setSummary(response.data);
    } catch {
      setError("Dashboard data could not be loaded.");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;
    api
      .get<DashboardSummary>("/dashboard/summary")
      .then((response) => {
        if (active) setSummary(response.data);
      })
      .catch(() => {
        if (active) setError("Dashboard data could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  const role = user?.role;
  const navigation = role ? navigationByRole[role] : [];
  const initials = user?.email.slice(0, 2).toUpperCase() ?? "US";
  const activityHref = role === "MANAGER" ? "/onboarding" : role === "IT_ADMIN" ? "/it-access" : "/employees";
  const recordsHref = role === "MANAGER" ? "/onboarding" : role === "IT_ADMIN" ? "/it-access" : "/employees";

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800 md:flex">
      <aside className="hidden w-[250px] shrink-0 flex-col border-r border-slate-200 bg-[#111c35] text-white md:flex">
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500">
            <Activity size={21} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">LifeCycle AI</h1>
            <p className="text-[10px] tracking-widest text-slate-400">EMPLOYEE OPERATIONS</p>
          </div>
        </div>

        <nav aria-label="Workspace" className="space-y-1 px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-bold tracking-[2px] text-slate-500">WORKSPACE</p>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-white/10 p-4">
          <Link
            href="/settings"
            className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Building2 size={18} />
            Account
          </Link>
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-xs font-bold">{initials}</div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{user?.email}</p>
              <p className="mt-1 text-[10px] text-slate-400">{user?.role}</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="flex min-h-[76px] items-center justify-between border-b border-slate-200 bg-white px-5 md:px-9">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="text-slate-500 md:hidden"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <div>
              <p className="text-xs text-slate-400">Workspace / Overview</p>
              <h2 className="mt-1 text-sm font-bold text-slate-900">Dashboard</h2>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-6">
            <Link
              href={recordsHref}
              className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500 hover:bg-slate-50 sm:flex"
            >
              <span>Browse records</span>
              <span className="rounded border border-slate-200 px-1.5 text-[10px]">/</span>
            </Link>

            <div className="relative">
              <button
                type="button"
                aria-label="Recent activity"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
                className="relative text-slate-500 hover:text-blue-600"
              >
                <Bell size={19} />
                {!!summary?.recent_activity.length && (
                  <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
                )}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 z-20 mt-3 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                  <h3 className="font-semibold text-slate-900">Recent activity</h3>
                  {summary?.recent_activity.length ? (
                    <ul className="mt-3 divide-y divide-slate-100">
                      {summary.recent_activity.slice(0, 5).map((item) => (
                        <li key={item.id} className="py-3">
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">No recent activity.</p>
                  )}
                  <Link href={activityHref} className="mt-2 inline-block text-xs font-semibold text-blue-600">
                    Open activity area
                  </Link>
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 border-l border-slate-200 pl-4 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{initials}</div>
              <div>
                <p className="text-xs font-semibold">{user?.email}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{user?.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title="Logout"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <nav aria-label="Mobile workspace" className="space-y-1 border-b border-slate-200 bg-white p-3 md:hidden">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-700 hover:bg-slate-100"
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
            <Link href="/settings" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-700 hover:bg-slate-100">
              <Building2 size={18} /> Account
            </Link>
          </nav>
        )}

        <div className="mx-auto max-w-[1500px] space-y-7 p-5 md:p-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-slate-500">
                {new Intl.DateTimeFormat("en-US", {
                  dateStyle: "full",
                  timeZone: "UTC",
                }).format(new Date())}
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                Welcome, {user?.email.split("@")[0] ?? "Team"}
              </h1>
              <p className="mt-2 text-sm text-slate-500">Live workforce and workflow data from your database.</p>
            </div>

            <button
              type="button"
              onClick={() => void refreshSummary()}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Clock3 size={16} />
              {refreshing ? "Refreshing..." : "Refresh data"}
            </button>

            {role === "HR_ADMIN" && (
              <Link
                href="/employees/new"
                className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-blue-200 hover:bg-blue-700"
              >
                <UserPlus size={17} /> Add Employee
              </Link>
            )}
            {role === "MANAGER" && (
              <Link href="/approvals" className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
                <ClipboardCheck size={17} /> Review Approvals
              </Link>
            )}
            {role === "IT_ADMIN" && (
              <Link href="/it-access" className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
                <ShieldCheck size={17} /> Review IT Access
              </Link>
            )}
          </div>

          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

          {!summary && !error ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading dashboard data...</div>
          ) : summary && (
            <>
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {summary.cards.map((card) => (
                  <Link key={card.label} href={card.href} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-slate-500">{card.label}</p>
                      <ArrowUpRight size={16} className="text-slate-400" />
                    </div>
                    <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">{card.value}</p>
                  </Link>
                ))}
              </section>

              <section className="grid gap-5 xl:grid-cols-2">
                {summary.sections.map((section) => (
                  <div key={section.title} className="rounded-xl border border-slate-200 bg-white p-6">
                    <h2 className="text-base font-semibold text-slate-900">{section.title}</h2>
                    {section.items.length ? (
                      <ul className="mt-5 space-y-4">
                        {section.items.map((item) => (
                          <li key={item.label} className="flex items-center justify-between gap-4">
                            <span className="text-sm text-slate-600">{item.label}</span>
                            <span className="text-lg font-bold text-slate-900">{item.value}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-5 text-sm text-slate-500">No records yet.</p>
                    )}
                  </div>
                ))}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Recent activity</h2>
                    <p className="mt-1 text-xs text-slate-500">Latest recorded events</p>
                  </div>
                  <Link href={activityHref} className="text-xs font-semibold text-blue-600 hover:text-blue-800">View records</Link>
                </div>
                {summary.recent_activity.length ? (
                  <ul className="mt-5 divide-y divide-slate-100">
                    {summary.recent_activity.map((item) => (
                      <li key={item.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3">
                          <Clock3 size={17} className="mt-0.5 text-slate-400" />
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                            <p className="mt-1 text-xs text-slate-500">{item.description}</p>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400">{formatDate(item.occurred_at)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-5 text-sm text-slate-500">No recorded activity yet.</p>
                )}
              </section>
            </>
          )}

          <footer className="border-t border-slate-200 py-5 text-xs text-slate-400">
            LifeCycle AI · Employee Lifecycle Automation Platform
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function Dashboard() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
