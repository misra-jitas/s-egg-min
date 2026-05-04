import { VerifyEmailPanel } from "@/components/auth/verify-email-panel";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  const user = await getSessionUser();
  return <VerifyEmailPanel email={user?.email ?? (typeof email === "string" ? email : "")} />;
}
