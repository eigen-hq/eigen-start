import { test as base } from "@playwright/test";
export { devices, expect, type Page } from "@playwright/test";

/** What is said aloud stands in a hidden place for a moment, too. A walk looks for what one sees. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const text = page.getByText.bind(page);
    page.getByText = (...what) => text(...what).and(page.locator(":not(.vh)"));
    await use(page);
  },
});
