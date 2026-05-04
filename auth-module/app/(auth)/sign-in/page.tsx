import { redirect } from "next/navigation";

import { SignInForm } from "@/components/auth/sign-in-form";
import { authConfig } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next =
    typeof params.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : authConfig.defaultRedirectAfterSignIn;

  const user = await getSessionUser();
  if (user) redirect(next);

  return <SignInForm next={next} />;
}
