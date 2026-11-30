// E2E: the full Raasta voice flow, spec'd in
// openspec/changes/build-raasta-mvp/specs/*, driven with scripted speech.
import { test, expect, type Page } from "@playwright/test";
import { MOCK_SPEECH } from "./mock-speech";

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(["geolocation", "microphone"], { origin: "http://localhost:3100" });
  await context.setGeolocation({ latitude: 12.9716, longitude: 77.5946 });
  await page.addInitScript(MOCK_SPEECH);
  await page.goto("/");
  await page.evaluate(() => { window.__transcript = undefined; });
});

const say = (page: Page, text: unknown) => page.evaluate((t) => { (window as any).__transcript = t; }, text);

const mic = page => page.getByRole("button", { name: "Ask for help" });
const hold = page => page.getByTestId("hold-to-speak");

async function toggleTo(page: Page, view: "driver" | "customer") {
  await page.getByRole("button", { name: view, exact: true }).click();
}

test("driver asks by voice, ping lands on customer view", async ({ page }) => {
  await say(page, "Mere left pe IDFC bank hai");
  await mic(page).click();

  // ping on the customer view with the quoted line and location
  await expect(page.getByText("The driver says")).toBeVisible();
  await expect(page.getByText("Mere left pe IDFC bank hai")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open driver location" })).toBeVisible();
});

test("customer directions become driver step cards, tap advances, completion ends session", async ({ page }) => {
  // 1. driver ping
  await say(page, "Mere left pe IDFC bank hai");
  await mic(page).click();
  await expect(page.getByText("The driver says")).toBeVisible();

  // 2. customer holds to speak
  await say(page, "Yaha se 100 meter right le lo");
  await hold(page).dispatchEvent("mousedown");
  await page.waitForTimeout(150); // speak while held
  await hold(page).dispatchEvent("mouseup");

  // 3. auto-switch to driver with the step card
  await expect(page.getByText("RIGHT after 100m")).toBeVisible();

  // 4. tap to advance -> completion
  await page.getByText("RIGHT after 100m").click();
  await expect(page.getByText("Reached?")).toBeVisible();

  // 5. "Haan, mil gaya" ends the session on the driver view
  await page.getByRole("button", { name: /Yes, reached/ }).click();
  await expect(page.getByText("Session ended")).toBeVisible();

  // and the customer view also sees it ended
  await toggleTo(page, "customer");
  await expect(page.getByText("Session ended")).toBeVisible();
});

test("low-confidence customer speech asks to retry, does not generate steps", async ({ page }) => {
  await say(page, "Mere left pe IDFC bank hai");
  await mic(page).click();
  await expect(page.getByText("The driver says")).toBeVisible();

  await say(page, ["yaha se kuch kuch right", 0.3]);
  await hold(page).dispatchEvent("mousedown");
  await page.waitForTimeout(150);
  await hold(page).dispatchEvent("mouseup");

  await expect(page.getByText(/Didn't catch that/)).toBeVisible();
  await toggleTo(page, "driver");
  await expect(page.getByText("Waiting for your customer")).toBeVisible(); // still waiting, no cards
  await expect(page.getByText("RIGHT after 100m")).toBeHidden();
});

test("customer self-correction replaces the previous instruction", async ({ page }) => {
  await say(page, "Mere left pe IDFC bank hai");
  await mic(page).click();
  await expect(page.getByText("The driver says")).toBeVisible();

  await say(page, "Yaha se 100 meter right le lo");
  await hold(page).dispatchEvent("mousedown");
  await page.waitForTimeout(150);
  await hold(page).dispatchEvent("mouseup");
  await expect(page.getByText("RIGHT after 100m")).toBeVisible();

  // driver advances through the step, then says he's lost -> re-describe
  await page.getByText("RIGHT after 100m").click();
  await expect(page.getByText("Reached?")).toBeVisible();
  await page.getByRole("button", { name: /Not yet/ }).click();
  await expect(page.getByText("The driver says the route seems wrong. Please describe it again.")).toBeVisible();

  await say(page, "nahi nahi, left le lo");
  await hold(page).dispatchEvent("mousedown");
  await page.waitForTimeout(150);
  await hold(page).dispatchEvent("mouseup");

  await expect(page.getByText(/LEFT/)).toBeVisible();
  await expect(page.getByText(/RIGHT/)).toBeHidden();
});

test("broken browser recognition falls back to server transcription", async ({ page }) => {
  await page.evaluate(() => { (window as any).__speechError = "network"; });
  // server STT available and working
  await page.route("**/api/transcribe", (route) =>
    route.fulfill({ json: { text: "Mere left pe IDFC bank hai" } })
  );
  await mic(page).click();
  await expect(page.getByText("The driver says")).toBeVisible();
  await expect(page.getByText("Mere left pe IDFC bank hai")).toBeVisible();
});

test("broken browser recognition without an STT key shows the error code and typed input", async ({ page }) => {
  await page.evaluate(() => { (window as any).__speechError = "network"; });
  await mic(page).click();
  await expect(page.getByText(/mic error: network/i)).toBeVisible();
  await expect(page.getByPlaceholder(/Type the landmark/)).toBeVisible();
});

test("denied mic permission asks for access, not a retry", async ({ page }) => {
  // no transcript set: the mock fires a permission error
  await mic(page).click();
  await expect(page.getByText("Mic access is off. Allow the mic, then tap again.")).toBeVisible();
  await expect(page.getByText("Say it once more")).toBeHidden();
});

test("silence asks the driver to repeat, then falls back to typing", async ({ page }) => {
  await page.evaluate(() => { (window as any).__speechError = "no-speech"; });
  await mic(page).click();
  await expect(page.getByText("Say it once more")).toBeVisible();
  await mic(page).click();
  await expect(page.getByPlaceholder(/Type the landmark/)).toBeVisible();
});

test("two failed driver attempts fall back to typing a landmark", async ({ page }) => {
  await page.evaluate(() => { (window as any).__speechError = "no-speech"; });
  await mic(page).click(); // no transcript -> failure 1
  await expect(page.getByText("Say it once more")).toBeVisible();
  await mic(page).click(); // failure 2
  await expect(page.getByPlaceholder(/Type the landmark/)).toBeVisible();

  await say(page, undefined);
  await page.getByPlaceholder(/Type the landmark/).fill("IDFC Bank");
  await page.getByPlaceholder(/Type the landmark/).press("Enter");

  await expect(page.getByText("The driver says")).toBeVisible();
  await expect(page.getByText("Landmark: Idfc Bank")).toBeVisible();
});

test("demo toggle switches views without reloading", async ({ page }) => {
  await toggleTo(page, "customer");
  await expect(hold(page)).toBeVisible();
  await toggleTo(page, "driver");
  await expect(mic(page)).toBeVisible();
});

test("no keys: app starts with main screen and shows key-not-set placeholders", async ({ page }) => {
  // customer view ping image area shows the key-not-set placeholder
  await say(page, "Mere left pe IDFC bank hai");
  await mic(page).click();
  await expect(page.getByText(/Key not set/)).toBeVisible();
});
