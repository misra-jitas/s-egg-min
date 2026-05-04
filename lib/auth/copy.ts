/**
 * Auth UI copy. Generic non-enumerable error messages — never reveals
 * whether an account exists. Per CLAUDE.md §9 immutable contracts.
 */

export const authCopy = {
  signIn: {
    title: "Sign in",
    submit: "Sign in",
    forgotLink: "Forgot password?",
    signUpHint: "New here? Sign-up is by admin invitation.",
    fields: {
      email: "Email",
      password: "Password",
    },
    errors: {
      invalidCredentials: "We couldn't sign you in. Check your details and try again.",
      rateLimited: "Too many attempts. Please wait a minute and try again.",
      disabled: "We couldn't sign you in. Check your details and try again.",
      unknown: "Something went wrong. Please try again.",
    },
  },
  signUp: {
    closed: {
      title: "Sign-up disabled",
      body: "This site requires an admin invitation. Ask an administrator to create your account.",
    },
  },
  forgotPassword: {
    title: "Forgot password",
    submit: "Send reset link",
    body: "Enter your email and we'll send you reset instructions if the account exists.",
    success: "If an account exists for that email, we've sent reset instructions.",
    fields: { email: "Email" },
    errors: { unknown: "Something went wrong. Please try again." },
  },
  resetPassword: {
    title: "Reset password",
    submit: "Update password",
    body: "Choose a new password (12+ characters with letters and a digit).",
    success: "Password updated. Sign in to continue.",
    fields: { password: "New password", confirm: "Confirm password" },
    errors: {
      invalidToken: "This reset link is invalid or expired. Request a new one.",
      mismatch: "Passwords do not match.",
      weak: "Password must be at least 12 characters with mixed case and a digit.",
      unknown: "Something went wrong. Please try again.",
    },
  },
  verifyEmail: {
    title: "Verify email",
    body: "Email verification is not enabled in this build. Sign in directly with credentials provided by your admin.",
  },
  signOut: {
    title: "Sign out",
    submit: "Sign out",
  },
} as const;

export const adminCopy = {
  users: {
    title: "Users",
    addCta: "Add user",
    columns: {
      email: "Email",
      role: "Role",
      status: "Status",
      actions: "Actions",
    },
    statusActive: "active",
    statusDisabled: "disabled",
    disable: "Disable",
    enable: "Enable",
    addNew: {
      title: "Add user",
      submit: "Create user",
      cancel: "Cancel",
      fields: {
        email: "Email",
        password: "Password",
        role: "Role",
      },
    },
    forbidden: "You do not have permission to access that page.",
    errors: {
      duplicateEmail: "An account with that email already exists.",
      cannotDisableSelf: "You cannot disable or demote your own account.",
      unknown: "Something went wrong. Please try again.",
    },
  },
} as const;

export const notesCopy = {
  list: {
    title: "Notes",
    newCta: "+ New note",
    empty: "No notes yet. Create your first one.",
    columns: {
      title: "Title",
      author: "Author",
      created: "Created",
      actions: "Actions",
    },
    edit: "Edit",
    delete: "Delete",
  },
  form: {
    titleNew: "New note",
    titleEdit: "Edit note",
    backToList: "← Back to notes",
    submit: "Save",
    cancel: "Cancel",
    fields: { title: "Title", body: "Body" },
    errors: {
      titleRequired: "Title is required.",
      notFound: "Note not found.",
      forbidden: "You can only edit your own notes.",
      unknown: "Something went wrong. Please try again.",
    },
  },
} as const;

export const homeCopy = {
  brand: "s-egg-min",
  hero: {
    title: "The smallest hatchable egg.",
    body:
      "One entity, two roles, sign-in, and an admin who can create more users. " +
      "If this works end-to-end without manual surgery, the oven-s pipeline is nailed.",
    cta: "Sign in to continue →",
  },
  footer: "s-egg-min · oven-s regression test",
} as const;

export const navCopy = {
  brand: "s-egg-min",
  notes: "Notes",
  admin: "Admin · Users",
  signIn: "Sign in",
  signOut: "Sign out",
} as const;

export const boundaryCopy = {
  errorTitle: "Something went wrong",
  errorRetry: "Try again",
  errorGeneric: "An unexpected error occurred. The team has been notified.",
  errorRoute: {
    signIn: "We couldn't load the sign-in page. Please try again.",
    signUp: "We couldn't load this page. Please try again.",
    forgotPassword: "We couldn't load this page. Please try again.",
    resetPassword: "We couldn't load this page. Please try again.",
    verifyEmail: "We couldn't load this page. Please try again.",
    notes: "We couldn't load your notes. Please try again.",
    notesNew: "We couldn't load this page. Please try again.",
    notesEdit: "We couldn't load this note. Please try again.",
    adminUsers: "We couldn't load the user list. Please try again.",
    adminUsersNew: "We couldn't load this page. Please try again.",
  },
  notFoundTitle: "Not found",
  notFoundBody: "The page you were looking for could not be found.",
  notFoundCta: "Go home",
} as const;

export const honeypotCopy = {
  label: "Website",
} as const;

export const roleLabels = {
  user: "user",
  admin: "admin",
} as const;
