import Link from "next/link";
import { boundaryCopy } from "@/lib/auth/copy";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-md w-full text-center">
        <h1 className="text-4xl font-semibold tracking-tight">{boundaryCopy.notFoundTitle}</h1>
        <p className="mt-3 text-slate-600">{boundaryCopy.notFoundBody}</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-md bg-slate-900 text-white px-5 py-2.5"
        >
          {boundaryCopy.notFoundCta}
        </Link>
      </div>
    </main>
  );
}
