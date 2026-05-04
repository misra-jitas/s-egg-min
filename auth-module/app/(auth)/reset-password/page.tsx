import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const dynamic = "force-dynamic";

// Supabase's password-recovery email links land here with a session token in
// the URL fragment. The form handles the in-browser exchange and final
// password update.
export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
