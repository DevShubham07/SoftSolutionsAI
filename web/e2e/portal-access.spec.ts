import { expect, test } from "@playwright/test";

/*
 * Read-only checks: nothing here signs up, creates or edits data, so it is safe to run against
 * the real database. Signed-in flows (admin / team / client) come once a test database is set up.
 */

test.describe("client portal: signed out", () => {
  test("sign-in page renders", async ({ page }) => {
    await page.goto("/client");
    await expect(page.getByRole("heading", { name: "Sign in to your board" })).toBeVisible();
    await expect(page.getByPlaceholder("you@company.com")).toBeVisible();
    await expect(page.getByPlaceholder("Enter your password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("wrong password shows an error and stays on sign-in", async ({ page }) => {
    await page.goto("/client");
    await page.getByPlaceholder("you@company.com").fill("nobody@example.invalid");
    await page.getByPlaceholder("Enter your password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
    await expect(page).toHaveURL(/\/client(\?|$)/);
  });

  test("admin console sends you to sign in", async ({ page }) => {
    await page.goto("/client/admin");
    await expect(page).toHaveURL(/\/client(\?|$)/);
    await expect(page.getByRole("heading", { name: "Sign in to your board" })).toBeVisible();
  });

  test("board view sends you to sign in", async ({ page }) => {
    await page.goto("/client/board?view=dashboard");
    await expect(page).toHaveURL(/\/client(\?|$)/);
  });
});

test.describe("API: signed out is refused", () => {
  for (const path of ["/api/board", "/api/admin/overview", "/api/notifications"]) {
    test(`GET ${path} → 401`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(401);
    });
  }

  test("POST /api/card → 401", async ({ request }) => {
    const res = await request.post("/api/card", { data: { action: "create", title: "should not be created" } });
    expect(res.status()).toBe(401);
  });

  test("POST /api/admin/users → 401", async ({ request }) => {
    const res = await request.post("/api/admin/users", {
      data: { name: "x", email: "x@example.invalid", password: "xxxxxx", role: "admin" },
    });
    expect(res.status()).toBe(401);
  });
});
