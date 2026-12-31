
"use client";

import {
  LayoutDashboard,
  Users,
  Building2,
  UserPlus,
  ClipboardCheck,
  ShieldCheck,
  Workflow,
  Settings,
  Search,
  Bell,
  ChevronDown,
  ArrowUpRight,
  Clock3,
  CircleAlert,
  MoreHorizontal,
  Activity,
  BriefcaseBusiness,
  Menu,
  LogOut,
} from "lucide-react";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/context/AuthContext";
import Link from "next/link";

const navigationByRole: Record<
  UserRole,
  {
    label: string;
    icon: typeof LayoutDashboard;
    href: string;
    count?: string;
  }[]
> = {
  HR_ADMIN: [
    {
      label: "Overview",
      icon: LayoutDashboard,
      href: "/",
    },
    {
      label: "Employees",
      icon: Users,
      href: "/employees",
    },
    {
      label: "Departments",
      icon: Building2,
      href: "/departments",
    },
    {
      label: "Onboarding",
      icon: UserPlus,
      href: "/onboarding",
    },
    {
      label: "IT Access",
      icon: ShieldCheck,
      href: "/it-access",
    },
    {
      label: "Workflow Monitor",
      icon: Workflow,
      href: "/workflows",
    },
  ],

  MANAGER: [
    {
      label: "Overview",
      icon: LayoutDashboard,
      href: "/",
    },
    {
      label: "Onboarding",
      icon: UserPlus,
      href: "/onboarding",
    },
    {
      label: "My Approvals",
      icon: ClipboardCheck,
      href: "/approvals",
    },
  ],

  IT_ADMIN: [
    {
      label: "Overview",
      icon: LayoutDashboard,
      href: "/",
    },
    {
      label: "IT Access",
      icon: ShieldCheck,
      href: "/it-access",
    },
    {
      label: "Workflow Monitor",
      icon: Workflow,
      href: "/workflows",
    },
  ],
};


const dashboardStatsByRole = {
  HR_ADMIN: [
    {
      label: "Total Employees",
      value: "248",
      change: "+12.5%",
      trend: "up",
      icon: Users,
      color: "blue",
    },
    {
      label: "Active Employees",
      value: "231",
      change: "+8.2%",
      trend: "up",
      icon: BriefcaseBusiness,
      color: "green",
    },
    {
      label: "Pending Onboarding",
      value: "08",
      change: "3 this week",
      trend: "neutral",
      icon: UserPlus,
      color: "purple",
    },
    {
      label: "Pending Approvals",
      value: "03",
      change: "Needs attention",
      trend: "down",
      icon: Clock3,
      color: "orange",
    },
  ],

  MANAGER: [
    {
      label: "Assigned Requests",
      value: "08",
      change: "Across your team",
      trend: "neutral",
      icon: Users,
      color: "blue",
    },
    {
      label: "Pending Decisions",
      value: "03",
      change: "Needs attention",
      trend: "down",
      icon: ClipboardCheck,
      color: "orange",
    },
    {
      label: "Approved Requests",
      value: "12",
      change: "This month",
      trend: "up",
      icon: ShieldCheck,
      color: "green",
    },
    {
      label: "In Progress",
      value: "05",
      change: "Team onboarding",
      trend: "neutral",
      icon: Clock3,
      color: "purple",
    },
  ],

  IT_ADMIN: [
    {
      label: "Access Requests",
      value: "12",
      change: "Awaiting processing",
      trend: "neutral",
      icon: ShieldCheck,
      color: "blue",
    },
    {
      label: "Provisioned",
      value: "86",
      change: "This month",
      trend: "up",
      icon: Users,
      color: "green",
    },
    {
      label: "Pending Access",
      value: "05",
      change: "Needs attention",
      trend: "down",
      icon: Clock3,
      color: "orange",
    },
    {
      label: "Active Workflows",
      value: "04",
      change: "Automation",
      trend: "neutral",
      icon: Workflow,
      color: "purple",
    },
  ],
};


const activities = [
  {
    initials: "RS",
    name: "Rahul Sharma",
    description: "Onboarding request approved",
    time: "10 minutes ago",
    color: "bg-blue-100 text-blue-700",
    status: "Approved",
  },
  {
    initials: "AK",
    name: "Ananya Kapoor",
    description: "Employee onboarding initiated",
    time: "35 minutes ago",
    color: "bg-purple-100 text-purple-700",
    status: "In Progress",
  },
  {
    initials: "VM",
    name: "Vikram Mehta",
    description: "IT access request submitted",
    time: "1 hour ago",
    color: "bg-orange-100 text-orange-700",
    status: "Pending",
  },
  {
    initials: "SP",
    name: "Sneha Patel",
    description: "Employee profile created",
    time: "2 hours ago",
    color: "bg-pink-100 text-pink-700",
    status: "Completed",
  },
];

const approvals = [
  {
    name: "Aarav Sharma",
    role: "Backend Developer",
    department: "Engineering",
    date: "29 Dec 2026",
    initials: "AS",
  },
  {
    name: "Priya Verma",
    role: "Data Analyst",
    department: "Analytics",
    date: "29 Dec 2026",
    initials: "PV",
  },
  {
    name: "Rohan Gupta",
    role: "UI/UX Designer",
    department: "Design",
    date: "28 Dec 2026",
    initials: "RG",
  },
];

function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          {title}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {subtitle}
        </p>
      </div>

      {action && (
        <button className="text-xs font-semibold text-blue-600 hover:text-blue-800">
          {action}
        </button>
      )}
    </div>
  );
}


function RoleDashboardPanel({ role }: { role: string }) {
  if (role === "HR_ADMIN") {
    return (
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Workforce Overview
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Employee lifecycle summary
          </p>

          <div className="mt-6 grid grid-cols-2 gap-5">
            <div>
              <p className="text-xs text-slate-500">Active employees</p>
              <p className="mt-2 text-2xl font-bold">231</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Inactive employees</p>
              <p className="mt-2 text-2xl font-bold">17</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Onboarding Overview
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Current onboarding pipeline
          </p>

          <div className="mt-6 space-y-4">
            {[
              { label: "Initiated", value: "12", width: "25%", color: "bg-blue-500" },
              { label: "In Progress", value: "08", width: "45%", color: "bg-purple-500" },
              { label: "Approved", value: "15", width: "70%", color: "bg-emerald-500" },
              { label: "Completed", value: "23", width: "100%", color: "bg-indigo-500" },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-semibold">{item.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: item.width }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (role === "MANAGER") {
    return (
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            My Team Onboarding
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Onboarding requests assigned to you
          </p>

          <div className="mt-6 space-y-4">
            {[
              { name: "Rahul Sharma", position: "Backend Developer", status: "In Progress" },
              { name: "Ananya Kapoor", position: "Data Analyst", status: "Awaiting Review" },
              { name: "Vikram Mehta", position: "Frontend Developer", status: "In Progress" },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0"
              >
                <div>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.position}</p>
                </div>
                <span className="rounded-md bg-orange-50 px-2 py-1 text-[10px] font-semibold text-orange-700">
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Pending Approval Decisions
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Requests waiting for your review
          </p>

          <div className="mt-6 space-y-4">
            {[
              { name: "Aarav Sharma", position: "Backend Developer", date: "29 Dec 2026" },
              { name: "Priya Verma", position: "Data Analyst", date: "29 Dec 2026" },
              { name: "Rohan Gupta", position: "UI/UX Designer", date: "28 Dec 2026" },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0"
              >
                <div>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.position}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{item.date}</p>
                </div>
                <span className="rounded-md bg-orange-50 px-2 py-1 text-[10px] font-semibold text-orange-700">
                  Pending
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (role === "IT_ADMIN") {
    return (
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            IT Access Provisioning
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Access request processing overview
          </p>

          <div className="mt-6 space-y-4">
            {[
              { label: "Pending provisioning", value: "05", color: "text-orange-600" },
              { label: "Provisioned this month", value: "86", color: "text-emerald-600" },
              { label: "Access reviews required", value: "03", color: "text-blue-600" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0"
              >
                <span className="text-sm text-slate-600">{item.label}</span>
                <span className={`text-xl font-bold ${item.color}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Automation & Workflow Status
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Operational service overview
          </p>

          <div className="mt-6 space-y-5">
            {[
              { name: "n8n Workflow Engine", detail: "Workflow dispatcher" },
              { name: "FastAPI Backend", detail: "Access management APIs" },
              { name: "PostgreSQL", detail: "Business database" },
              { name: "Ollama AI", detail: "Local AI engine" },
            ].map((service) => (
              <div
                key={service.name}
                className="flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold">{service.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{service.detail}</p>
                </div>
                <span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                  Demo status
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return null;
}



function DashboardContent() {
  const { user, logout } = useAuth();

  const role = user?.role ?? "HR_ADMIN";
  const stats = dashboardStatsByRole[role];

  const navigation = user
  ? navigationByRole[user.role] ?? []
  : [];

  const userInitials = user?.email
    ? user.email.substring(0, 2).toUpperCase()
    : "US";

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-slate-800 md:flex">

      {/* Sidebar */}
      <aside className="hidden w-[250px] shrink-0 flex-col border-r border-slate-200 bg-[#111c35] text-white md:flex">

        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500">
            <Activity size={21} />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-tight">
              LifeCycle AI
            </h1>
            <p className="text-[10px] tracking-widest text-slate-400">
              EMPLOYEE OPERATIONS
            </p>
          </div>
        </div>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-bold tracking-[2px] text-slate-500">
            WORKSPACE
          </p>

          
            <nav className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = item.href === "/";

                return (
                  <a
                    key={item.label}
                    href={item.href}
                    className={`flex items-center justify-between rounded-lg px-3 py-3 text-sm transition ${
                      isActive
                        ? "bg-blue-600 font-semibold text-white shadow-lg shadow-blue-950/30"
                        : "text-slate-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={18} />
                      {item.label}
                    </span>

                    {item.count && (
                      <span className="rounded-md bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {item.count}
                      </span>
                    )}
                  </a>
                );
              })}
            </nav>
        </div>

        {/* Sidebar bottom */}
        <div className="mt-auto border-t border-white/10 p-4">
          <a
            href="#"
            className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-400 hover:bg-white/5"
          >
            <Settings size={18} />
            Settings
          </a>

          {/* Logged-in user */}
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 text-xs font-bold">
              {userInitials}
            </div>

            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">
                {user?.email ?? "Loading user..."}
              </p>

              <p className="mt-1 text-[10px] text-slate-400">
                {user?.role ?? ""}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1">

        {/* Top navigation */}
        <header className="flex h-[76px] items-center justify-between border-b border-slate-200 bg-white px-5 md:px-9">

          <div className="flex items-center gap-3">
            <button className="text-slate-500 md:hidden">
              <Menu size={22} />
            </button>

            <div>
              <p className="text-xs text-slate-400">
                Workspace / Overview
              </p>

              <h2 className="mt-1 text-sm font-bold text-slate-900">
                Dashboard
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-6">

            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 sm:flex">
              <Search size={15} className="text-slate-400" />

              <span className="text-xs text-slate-400">
                Search anything...
              </span>

              <span className="ml-5 rounded border border-slate-200 px-1.5 text-[10px] text-slate-400">
                /
              </span>
            </div>

            <button className="relative text-slate-500">
              <Bell size={19} />

              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
            </button>

            {/* Logged-in user profile */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                {userInitials}
              </div>

              <div className="hidden sm:block">
                <p className="text-xs font-semibold">
                  {user?.email ?? "Loading user..."}
                </p>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  {user?.role ?? ""}
                </p>
              </div>

              <ChevronDown size={15} className="text-slate-400" />
            </div>

            {/* Logout */}
            <button
              onClick={logout}
              title="Logout"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Logout</span>
            </button>

          </div>
        </header>

        {/* Dashboard body */}
        <div className="mx-auto max-w-[1500px] space-y-7 p-5 md:p-9">

          {/* Welcome */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-slate-500">
                Monday, December 29, 2026
              </p>

              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                Good afternoon, {user?.role === "HR_ADMIN" ? "HR Team" : user?.email?.split("@")[0] ?? "Team"} 👋
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                Here&apos;s what&apos;s happening across your workforce today.
              </p>
            </div>

            <Link
              href="/employees/new"
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-blue-200 hover:bg-blue-700"
            >
              <UserPlus size={17} />
              Add Employee
            </Link>
          </div>

          {/* Stats */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              const colors: Record<string, string> = {
                blue: "bg-blue-50 text-blue-600",
                green: "bg-emerald-50 text-emerald-600",
                purple: "bg-purple-50 text-purple-600",
                orange: "bg-orange-50 text-orange-600",
              };

              return (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">
                      {stat.label}
                    </p>

                    <div className={`rounded-lg p-2.5 ${colors[stat.color]}`}>
                      <Icon size={19} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-end justify-between">
                    <h3 className="text-3xl font-bold tracking-tight text-slate-900">
                      {stat.value}
                    </h3>

                    <span
                      className={`flex items-center gap-1 pb-1 text-[11px] font-semibold ${
                        stat.trend === "up"
                          ? "text-emerald-600"
                          : stat.trend === "down"
                            ? "text-orange-600"
                            : "text-slate-500"
                      }`}
                    >
                      {stat.trend === "up" && <ArrowUpRight size={14} />}
                      {stat.trend === "down" && <CircleAlert size={13} />}
                      {stat.change}
                    </span>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Role-specific dashboard */}
          <RoleDashboardPanel role={role} />

          {/* Footer */}
          <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 py-5 text-[10px] text-slate-400 sm:flex-row">
            <p>
              © 2026 LifeCycle AI. Employee Lifecycle Automation Platform.
            </p>

            <p>
              Enterprise Operations Workspace · Development
            </p>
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
