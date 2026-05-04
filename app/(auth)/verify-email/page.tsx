import { authCopy } from "@/lib/auth/copy";
import Link from "next/link";

export default function VerifyEmailPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-sm w-full border border-slate-200 rounded-lg p-6">
        <h1 className="text-2xl font-semibold mb-2">{authCopy.verifyEmail.title}</h1>
        <p className="text-sm text-slate-600 mb-4">{authCopy.verifyEmail.body}</p>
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
