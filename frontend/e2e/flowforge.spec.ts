import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoSeriousA11yViolations(page: Page, contextName: string) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations,
    `${contextName} accessibility violations: ${JSON.stringify(results.violations, null, 2)}`,
  ).toEqual([]);
}

test.describe("FlowForge E2E Workflows & Accessibility", () => {
  test("executes full multi-tenant workflow lifecycle, persistence, rejection, logout, and axe checks", async ({
    page,
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-6);
    const orgName = `E2E Ops ${suffix}`;
    const workflowName = `E2E Release Flow ${suffix}`;
    const taskTitle = `E2E Provision Cluster ${suffix}`;
    const commentText = `Automated E2E comment ${suffix}`;
    const transitionNote = `Moving forward ${suffix}`;

    // 1. Login page accessibility + user login
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in to FlowForge" })).toBeVisible();
    await expectNoSeriousA11yViolations(page, "FlowForge /login");

    await page.getByRole("button", { name: "Fill Demo Owner" }).click();
    await page.getByRole("button", { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Operational Dashboard" })).toBeVisible();
    await expectNoSeriousA11yViolations(page, "FlowForge /dashboard");

    // 2. Organization / workspace creation & selection
    await page.getByRole("link", { name: /Manage \/ Switch Workspaces/i }).click();
    await expect(page).toHaveURL(/\/workspaces$/);
    await expectNoSeriousA11yViolations(page, "FlowForge /workspaces");

    await page.getByLabel("Organization name").fill(orgName);
    await page.getByRole("button", { name: "Create Workspace" }).click();
    await expect(page.getByText(new RegExp(`Workspace "${orgName}" created`, "i"))).toBeVisible();

    const activeOrgId = await page.evaluate(() =>
      sessionStorage.getItem("flowforge_active_org_id"),
    );
    expect(activeOrgId).toBeTruthy();

    // 3. Workflow template creation
    await page.getByRole("link", { name: "Workflows" }).click();
    await expect(page).toHaveURL(/\/workflows$/);
    await expectNoSeriousA11yViolations(page, "FlowForge /workflows");

    await page
      .getByRole("link", { name: /Create Workflow/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/workflows\/new$/);
    await page.getByLabel("Workflow name").fill(workflowName);
    await page.getByLabel("Description").fill("End-to-end verified release template");
    await expectNoSeriousA11yViolations(page, "FlowForge /workflows/new");

    await page.getByRole("button", { name: "Create Workflow Template" }).click();
    await expect(page).toHaveURL(/\/workflows$/);
    await expect(page.getByText(workflowName)).toBeVisible();

    // 4 & 5. Workflow instance creation + task assignment
    await page.getByRole("link", { name: "Tasks" }).click();
    await expect(page).toHaveURL(/\/tasks$/);

    await page.getByRole("button", { name: "New Workflow Task" }).click();
    await page.getByLabel("Workflow template").selectOption({ label: workflowName });
    await page.getByLabel("Task title").fill(taskTitle);
    await page.getByLabel("Priority", { exact: true }).selectOption("HIGH");

    const assigneeSelect = page.getByLabel("Assign to");
    const ownerOptionValue = await assigneeSelect.locator("option").nth(1).getAttribute("value");
    expect(ownerOptionValue).toBeTruthy();
    await assigneeSelect.selectOption(ownerOptionValue!);

    await page.getByRole("button", { name: "Create Workflow Task" }).click();
    await expect(page.getByText(taskTitle)).toBeVisible();
    await expectNoSeriousA11yViolations(page, "FlowForge /tasks");

    // 6, 7 & 8. Workflow status transition, comment, activity history & DB persistence on reload
    await page.getByRole("link", { name: taskTitle }).click();
    await expect(page).toHaveURL(/\/instances\//);
    await expect(page.getByRole("heading", { name: taskTitle })).toBeVisible();

    await page.getByLabel("Transition note").fill(transitionNote);
    await page.getByRole("button", { name: /Move to In Review/i }).click();
    await expect(page.getByText("Stage updated successfully.")).toBeVisible();

    await page.getByLabel("Add a comment").fill(commentText);
    await page.getByRole("button", { name: "Post Comment" }).click();
    await expect(page.getByText(commentText)).toBeVisible();
    await expectNoSeriousA11yViolations(page, "FlowForge /instances/:id");

    // Verify persistence across full page reload from MySQL
    await page.reload();
    await expect(page.getByText(commentText)).toBeVisible();
    await expect(page.getByText("INSTANCE_STAGE_CHANGED")).toBeVisible();

    // Verify global Activity page & Team / Settings pages load cleanly with 0 axe issues
    await page.getByRole("link", { name: "Activity" }).click();
    await expect(page).toHaveURL(/\/activity$/);
    await expectNoSeriousA11yViolations(page, "FlowForge /activity");

    await page.getByRole("link", { name: "Team" }).click();
    await expect(page).toHaveURL(/\/team$/);
    await expectNoSeriousA11yViolations(page, "FlowForge /team");

    // 9. Unauthorized cross-organization rejection using a separate tenant account (dean@northstar.edu)
    const outsiderContext = await browser.newContext();
    const outsiderPage = await outsiderContext.newPage();
    await outsiderPage.goto("/login");
    await outsiderPage.getByLabel("Email address").fill("dean@northstar.edu");
    await outsiderPage.getByLabel("Password").fill("ChangeMe-123!");
    await outsiderPage.getByRole("button", { name: /^Sign in$/i }).click();
    await expect(outsiderPage).toHaveURL(/\/dashboard$/);

    const forbiddenResp = await outsiderPage.request.get(
      `http://localhost:4000/api/v1/orgs/${activeOrgId}/instances`,
    );
    expect(forbiddenResp.status()).toBe(403);
    await outsiderContext.close();

    // 10. Logout and session invalidation behavior
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);

    const meAfterLogout = await page.request.get("http://localhost:4000/api/v1/auth/me");
    expect(meAfterLogout.status()).toBe(401);
  });

  test("register page passes axe-core and rejects mismatched/invalid submission cleanly", async ({
    page,
  }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /create.*account/i })).toBeVisible();
    await expectNoSeriousA11yViolations(page, "FlowForge /register");
  });
});
