import { authCopy } from "@/lib/auth/copy";
import Link from "next/link";

// Reset-password landing. Email is not wired this bake (BRIEF section
// "Stack overrides": Email NOT used), so this route renders an explanatory
// notice instead of the form. The form scaffold lives in components/auth/
// for the next bake / lift to oven-1.0.
export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-sm w-full border border-slate-200 rounded-lg p-6">
        <h1 className="text-2xl font-semibold mb-2">{authCopy.resetPassword.title}</h1>
        <p className="text-sm text-slate-600 mb-4">
          Password reset by email is not enabled in this build. To recover an
          account, contact an administrator who can update your password from
          the user-management page.
        </p>
        <Link
          href="/sign-in"
          className="inline-block rounded-md bg-slate-900 text-white px-4 py-2 text-sm"
        >
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
