import { NextResponse, type NextRequest } from "next/server";

import { getClientIp, getUserAgent, writeAudit } from "@/lib/auth/security";
import { createClient } from "@/lib/supabase/server";

// POST-only sign-out. Form-driven so it counts as a state-changing action and
// is protected by Next.js's built-in same-origin checks for server actions /
// route handlers. GET sign-out is a CSRF foot-gun (any link can log you out).
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  await supabase.auth.signOut();

  const ip = await getClientIp();
  const userAgent = await getUserAgent();
  await writeAudit({
    event: "sign_out",
    userId: user?.id ?? null,
    email: user?.email ?? null,
    ip,
    userAgent,
  });

  const url = new URL("/", request.url);
  return NextResponse.redirect(url, { status: 303 });
}

// Reject GET to make CSRF mistakes loud.
export function GET() {
  return new NextResponse("Method Not Allowed", {
    status: 405,
    headers: { Allow: "POST" },
  });
}
