import Link from "next/link";
import { navCopy } from "@/lib/auth/copy";
import type { SessionUser } from "@/lib/auth/session";

export function Nav({
  user,
  active,
}: {
  user: SessionUser | null;
  active?: "notes" | "admin" | "none";
}) {
  return (
    <header className="border-b border-slate-200">
      <nav className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold tracking-tight">
            {navCopy.brand}
          </Link>
          {user && (
            <>
              <Link
                href="/notes"
                className={
                  active === "notes"
                    ? "text-sm font-medium text-slate-900 underline-offset-4 underline"
                    : "text-sm font-medium text-slate-700 hover:underline"
                }
              >
                {navCopy.notes}
              </Link>
              {user.role === "admin" && (
                <Link
                  href="/admin/users"
                  className={
                    active === "admin"
                      ? "text-sm font-medium text-slate-900 underline-offset-4 underline"
                      : "text-sm font-medium text-slate-700 hover:underline"
                  }
                >
                  {navCopy.admin}
                </Link>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="text-sm text-slate-600">{user.email}</span>
              <form action="/sign-out" method="post" className="inline">
                <button className="text-sm rounded-md border border-slate-300 px-3 py-1.5">
                  {navCopy.signOut}
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/sign-in"
              className="text-sm rounded-md bg-slate-900 text-white px-3 py-1.5"
            >
              {navCopy.signIn}
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
