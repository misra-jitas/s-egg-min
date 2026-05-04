import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth/SignInForm";
import { getSessionUser } from "@/lib/auth/session";
import { authConfig, safeNext } from "@/lib/auth/config";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const existing = await getSessionUser();
  if (existing) {
    redirect(safeNext(sp.next, authConfig.defaultRedirectAfterSignIn));
  }
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <SignInForm next={sp.next} />
    </main>
  );
}
