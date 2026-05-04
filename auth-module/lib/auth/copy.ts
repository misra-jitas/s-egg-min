// Generic, deliberately non-enumerable strings. Override per project if your
// UI language is not English (drop a translated copy of this file at
// `lib/copy.ts > auth` or use `messages/<lang>.json`).
//
// Important: messages around credential validity, account existence, and
// reset-password should NOT distinguish "no such email" from "wrong password"
// or "not verified". That's an enumeration leak.

export const authCopy = {
  generic: {
    invalidCredentials:
      "Email or password is incorrect, or your account is not yet verified.",
    rateLimited:
      "Too many attempts. Please wait a few minutes and try again.",
    securityCheckFailed:
      "Security check failed. Please refresh the page and try again.",
    unexpectedError:
      "Something went wrong. Please try again.",
    forgotPasswordSent:
      "If an account exists for that email, we sent a reset link.",
    signUpInitiated:
      "Almost done. Check your inbox to verify your email address.",
    verificationResent:
      "If an account exists and is unverified, we sent a fresh verification link.",
    magicLinkSent:
      "If an account exists for that email, we sent a sign-in link.",
    passwordReset:
      "Your password has been updated. Please sign in.",
    emailVerified:
      "Your email is verified. You can now sign in.",
  },

  signIn: {
    pageTitle: "Sign in",
    pageSub: "Welcome back.",
    fldEmail: "Email",
    fldEmailPlaceholder: "you@example.com",
    fldPassword: "Password",
    fldPasswordPlaceholder: "••••••••••••",
    submit: "Sign in",
    forgot: "Forgot password?",
    noAccount: "No account?",
    signUp: "Create one",
    magicLink: "Email me a sign-in link instead",
  },

  signUp: {
    pageTitle: "Create account",
    pageSub: "We'll send a verification link.",
    fldFullName: "Full name",
    fldEmail: "Email",
    fldPassword: "Password",
    fldConfirmPassword: "Confirm password",
    submit: "Create account",
    haveAccount: "Already have an account?",
    signIn: "Sign in",
  },

  forgotPassword: {
    pageTitle: "Forgot your password?",
    pageSub: "We'll email you a link to reset it.",
    fldEmail: "Email",
    submit: "Send reset link",
    backToSignIn: "Back to sign in",
  },

  resetPassword: {
    pageTitle: "Choose a new password",
    pageSub: "Enter and confirm your new password.",
    fldPassword: "New password",
    fldConfirmPassword: "Confirm password",
    submit: "Update password",
    expired:
      "This reset link is invalid or expired. Request a new one.",
  },

  verifyEmail: {
    pageTitle: "Verify your email",
    pageSub:
      "We sent a verification link. Click the link in the email to finish.",
    resendCta: "Resend verification email",
    backToSignIn: "Back to sign in",
  },

  signOut: {
    confirm: "Sign out",
  },

  password: {
    requirements: "At least 12 characters, including upper- and lower-case letters and a digit.",
  },
} as const;
