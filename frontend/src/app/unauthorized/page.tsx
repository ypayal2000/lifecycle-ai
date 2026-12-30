
"use client";

import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6">
      <h1 className="text-2xl font-semibold">Access Denied</h1>
      <p className="text-sm text-gray-500">
        You do not have permission to access this page.
      </p>
      <Link href="/" className="text-sm font-medium underline">
        Return to dashboard
      </Link>
    </main>
  );
}
