import { test, expect } from "@playwright/test";

test("production GA4 tracks demo clicks once and respects analytics consent", async ({ page }) => {
  const googleRequests: string[] = [];
  // Exercise the real provider and bridge without adding test traffic to GA4.
  await page.route(/https:\/\/([^/]+\.)?(googletagmanager\.com|google-analytics\.com|analytics\.google\.com)\//, async route => {
    googleRequests.push(route.request().url());
    await route.fulfill({ contentType: "application/javascript", body: "" });
  });
  await page.goto("/?utm_source=analytics-test#contact");
  const allow = page.getByRole("button", { name: "Allow analytics", exact: true });
  await expect(allow).toBeVisible();
  const events = () => page.evaluate(() => (window.dataLayer || [])
    .map(item => Array.from(item as ArrayLike<unknown>))
    .filter(item => item[0] === "event"));
  const clickDemo = async (selector: string) => page.locator(selector).evaluate(anchor => {
    anchor.addEventListener("click", event => event.preventDefault(), { once: true });
    (anchor as HTMLAnchorElement).click();
  });
  const header = '.header-actions a[data-track="demo_booking_click"]';
  await clickDemo(header);
  expect(await events()).toEqual([]);
  expect(googleRequests).toEqual([]);

  await page.getByRole("button", { name: "Decline analytics", exact: true }).click();
  await clickDemo(header);
  expect(await events()).toEqual([]);
  expect(googleRequests).toEqual([]);
  await page.getByRole("button", { name: "Analytics preferences", exact: true }).click();
  await allow.click();
  await expect.poll(() => googleRequests.length).toBe(1);
  expect(googleRequests[0]).toBe("https://www.googletagmanager.com/gtag/js?id=G-JZR0K1Q8QM");
  const initialEvents = await events();
  const pageViews = initialEvents.filter(event => event[1] === "page_view");
  expect(pageViews).toHaveLength(1);
  expect(pageViews[0][2]).toMatchObject({ page_location: "https://footfalliq.in/" });
  expect(initialEvents.filter(event => event[1] === "demo_booking_click")).toHaveLength(0);

  for (const [selector, location] of [
    [header, "header"],
    ['.hero-actions a[href="https://cal.com/spopsy/footfalliq-demo"]', "demo_booking"],
    ['#pricing a[data-track="pricing_cta_click"]', "page"],
    ['.floating-demo-booking', "floating"],
  ]) {
    const before = (await events()).filter(event => event[1] === "demo_booking_click").length;
    await clickDemo(selector);
    const bookings = (await events()).filter(event => event[1] === "demo_booking_click");
    expect(bookings).toHaveLength(before + 1);
    expect(bookings.at(-1)![2]).toMatchObject({ location, page_location: "https://footfalliq.in/" });
  }
  await page.getByRole("button", { name: "Analytics preferences", exact: true }).click();
  await page.getByRole("button", { name: "Decline analytics", exact: true }).click();
  const beforeDeclinedClick = await events();
  await clickDemo(header);
  expect(await events()).toEqual(beforeDeclinedClick);
  expect(await page.evaluate(() => localStorage.getItem("footfalliq-analytics-consent-v1"))).toBe("denied");
  expect(googleRequests).toHaveLength(1);
});
