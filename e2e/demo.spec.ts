/**
 * Playwright smoke covering BRIEF.md > Demo script (5 steps) plus the
 * BRIEF Polish floor admin user-management flows (add_user,
 * disable_user, role_toggle) and the adversarial admin-gate.
 *
 * Tests must run sequentially — they mutate shared state in the live
 * Turso instance. The seed populates exactly one user (admin) and one
 * note; Step 4 (`adminCreatesUser`) creates user@demo.example, which
 * Step 5 (`signOutThenInAsUser`) and the disable/role tests rely on.
 *
 * Each test uses a deterministic email per run (timestamp suffix) for
 * the second user, so re-runs don't collide on the unique email index.
 * We then disable / re-enable / role-flip that fresh user before
 * exiting, leaving Turso in a stable shape.
 */

import { test, expect, type Page } from "@playwright/test";

const ADMIN_EMAIL = "admin@demo.example";
const ADMIN_PASSWORD = "demo1234";

const RUN_ID = Date.now().toString(36);
const NEW_USER_EMAIL = `user-${RUN_ID}@demo.example`;
const NEW_USER_PASSWORD = "userpass123";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/notes**");
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
}

test.describe.configure({ mode: "serial" });

test("step 1 — anon lands on home and sees sign-in CTA", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("smallest hatchable egg");
  const cta = page.getByRole("link", { name: /sign in/i }).first();
  await expect(cta).toBeVisible();
  await cta.click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("step 2 — admin signs in and sees the seeded note", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.getByRole("heading", { name: "Notes" })).toBeVisible();
  await expect(page.getByText("Welcome to s-egg-min")).toBeVisible();
});

test("step 3 — admin creates a new note", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.getByRole("link", { name: /new note/i }).click();
  await expect(page).toHaveURL(/\/notes\/new/);
  await page.getByLabel("Title").fill(`Test note ${RUN_ID}`);
  await page.getByLabel("Body").fill("lorem ipsum");
  await page.getByRole("button", { name: "Save" }).click();
  await page.waitForURL("**/notes");
  await expect(page.getByText(`Test note ${RUN_ID}`)).toBeVisible();
});

test("step 4 — admin opens /admin/users and adds a user", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.getByRole("link", { name: /admin/i }).click();
  await page.waitForURL("**/admin/users");
  await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  await page.getByRole("link", { name: /add user/i }).click();
  await page.waitForURL("**/admin/users/new");
  await page.getByLabel("Email").fill(NEW_USER_EMAIL);
  await page.getByLabel("Password").fill(NEW_USER_PASSWORD);
  await page.getByLabel("Role").selectOption("user");
  await page.getByRole("button", { name: /create user/i }).click();
  await page.waitForURL("**/admin/users");
  await expect(page.getByText(NEW_USER_EMAIL)).toBeVisible();
});

test("step 5 — sign out, sign in as new user, /admin/users blocked", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await signOut(page);
  await signIn(page, NEW_USER_EMAIL, NEW_USER_PASSWORD);
  await expect(page.getByRole("heading", { name: "Notes" })).toBeVisible();

  await page.goto("/admin/users");
  // Non-admin → redirect to /notes?denied=1 with toast.
  await expect(page).toHaveURL(/\/notes\?denied=1/);
  // Filter to skip Next.js's empty route-announcer alert.
  await expect(page.getByRole("alert").filter({ hasText: /permission/i })).toBeVisible();
});

test("admin user-mgmt floor — disable then re-enable the new user", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.goto("/admin/users");
  const row = page.locator("tr", { hasText: NEW_USER_EMAIL });
  await expect(row).toBeVisible();
  // Disable
  await row.getByRole("button", { name: "Disable" }).click();
  await expect(row).toContainText("disabled");
  // Re-enable
  await row.getByRole("button", { name: "Enable" }).click();
  await expect(row).toContainText("active");
});

test("admin user-mgmt floor — toggle role user→admin→user", async ({ page }) => {
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.goto("/admin/users");
  const row = page.locator("tr", { hasText: NEW_USER_EMAIL });
  const select = row.getByRole("combobox", { name: "Role" });
  await select.selectOption("admin");
  // Form auto-submits via onChange. useFormStatus disables the select while
  // the action is in flight; wait for it to be re-enabled (= action settled)
  // before reloading, otherwise reload would abort the request.
  await expect(select).toBeEnabled();
  await page.reload();
  const select2 = page.locator("tr", { hasText: NEW_USER_EMAIL }).getByRole("combobox", { name: "Role" });
  await expect(select2).toHaveValue("admin");
  // Flip back.
  await select2.selectOption("user");
  await expect(select2).toBeEnabled();
  await page.reload();
  await expect(
    page.locator("tr", { hasText: NEW_USER_EMAIL }).getByRole("combobox", { name: "Role" }),
  ).toHaveValue("user");
});

test("security — sign-out is POST-only (GET → 405)", async ({ request }) => {
  const res = await request.get("/sign-out", { maxRedirects: 0, failOnStatusCode: false });
  expect(res.status()).toBe(405);
});

test("security — open-redirect probe lands at /", async ({ page }) => {
  await page.goto("/auth/callback?next=//evil.example/path");
  // Stub redirects to /sign-in (or /) — anything in same origin.
  await expect(page.url()).toMatch(/^https?:\/\/[^/]+(\/sign-in)?\/?$/);
});
