// E2E: the full Rasta voice flow. Voice is one API call: the app records
// the mic and posts to /api/transcribe (ElevenLabs Scribe, key-gated).
// Tests intercept that route to script what the STT service returns.
import { test, expect, type Page } from "@playwright/test";

const DRIVER_REQUEST = "Mere left pe IDFC bank hai";
const CUSTOMER_DIRECTIONS = "Yaha se 100 meter right le lo";
const CUSTOMER_LEFT = "nahi nahi, left le lo";

const mic = (page: Page) => page.getByRole("button", { name: "Ask for help" });
const customerMic = (page: Page) => page.getByTestId("customer-mic");

async function toggleTo(page: Page, view: "driver" | "customer") {
  const label = view === "driver" ? "Driver" : "Customer";
  await page.getByRole("button", { name: label, exact: true }).click();
}

/** Script what the STT service answers for the next capture(s). */
function sttReturns(page: Page, text: string | { status: number }) {
  return page.route("**/api/transcribe", (route) =>
    typeof text === "string"
      ? route.fulfill({ json: { text } })
      : route.fulfill({ status: text.status, json: { error: "stt failed" } })
  );
}

/** Script what Gemini answers for the next translation. */
function geminiReturns(page: Page, data: unknown, status = 200) {
  return page.route("**/api/chat", (route) => route.fulfill({ status, json: data }));
}

const PING = { landmark: "Idfc Bank" };
const RIGHT_STEPS = { steps: [{ action: "right", text: "RIGHT after 100m", speak: "Turn right after 100 meters" }] };
const LEFT_STEPS = { steps: [{ action: "left", text: "LEFT", speak: "Turn left" }] };

/** Driver: tap to record, tap again to send. */
async function driverSpeaks(page: Page, text: string | { status: number }) {
  await sttReturns(page, text);
  await geminiReturns(page, PING);
  await mic(page).click(); // start recording
  await page.waitForTimeout(150); // speak while recording
  await mic(page).click(); // stop and send
}

/** Customer: tap to record, tap again to send. */
async function customerSpeaks(page: Page, text: string | { status: number }, steps: unknown = RIGHT_STEPS) {
  await sttReturns(page, text);
  await geminiReturns(page, steps);
  await customerMic(page).click(); // start recording
  await expect(customerMic(page)).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(150); // speak while recording
  await customerMic(page).click(); // stop and send
}

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(["geolocation", "microphone"], { origin: "http://localhost:3100" });
  await context.setGeolocation({ latitude: 12.9716, longitude: 77.5946 });
  await page.goto("/");
});

test("driver asks by voice, ping lands on customer view", async ({ page }) => {
  await driverSpeaks(page, DRIVER_REQUEST);

  await expect(page.getByText("The driver says")).toBeVisible();
  await expect(page.getByText(`“${DRIVER_REQUEST}”`)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open driver location" })).toBeVisible();
});

test("customer directions become driver step cards, tap advances, completion ends session", async ({ page }) => {
  await driverSpeaks(page, DRIVER_REQUEST);
  await expect(page.getByText("The driver says")).toBeVisible();

  await customerSpeaks(page, CUSTOMER_DIRECTIONS);
  await expect(page.getByText("RIGHT after 100m")).toBeVisible();

  await page.getByText("RIGHT after 100m").click();
  await expect(page.getByText("Reached?")).toBeVisible();

  await page.getByRole("button", { name: /Yes, reached/ }).click();
  await expect(page.getByText("Session ended")).toBeVisible();

  await toggleTo(page, "customer");
  await expect(page.getByText("Session ended")).toBeVisible();
});

test("failed STT asks the driver to repeat, then falls back to typing", async ({ page }) => {
  await driverSpeaks(page, { status: 502 });
  await expect(page.getByText("Say it once more")).toBeVisible();

  await driverSpeaks(page, { status: 502 });
  await expect(page.getByText("Could not hear that")).toBeVisible();
  await expect(page.getByPlaceholder(/Type the landmark/)).toBeVisible();

  await page.getByPlaceholder(/Type the landmark/).fill("IDFC Bank");
  await page.getByPlaceholder(/Type the landmark/).press("Enter");

  await expect(page.getByText("The driver says")).toBeVisible();
  await expect(page.getByText("Landmark: IDFC Bank")).toBeVisible();
});

test("missing STT key says exactly that, with the typed fallback", async ({ page }) => {
  await sttReturns(page, { status: 501 });
  await mic(page).click();
  await page.waitForTimeout(150);
  await mic(page).click();
  await expect(page.getByText(/Speech key not set: add ELEVEN_LABS_API_KEY/)).toBeVisible();
});

test("low-confidence STT does not guess: empty text means a retry", async ({ page }) => {
  await driverSpeaks(page, DRIVER_REQUEST);
  await expect(page.getByText("The driver says")).toBeVisible();

  // STT understood nothing: empty text -> 502 path
  await customerSpeaks(page, { status: 502 });
  await expect(page.getByText("Didn't catch that. Please try again.")).toBeVisible();

  // driver is still waiting, no steps were generated
  await toggleTo(page, "driver");
  await expect(page.getByText("Waiting for directions")).toBeVisible();
  await expect(page.getByText("RIGHT after 100m")).toBeHidden();
});

test("customer self-correction replaces the previous instruction", async ({ page }) => {
  await driverSpeaks(page, DRIVER_REQUEST);
  await expect(page.getByText("The driver says")).toBeVisible();

  await customerSpeaks(page, CUSTOMER_DIRECTIONS);
  await expect(page.getByText("RIGHT after 100m")).toBeVisible();

  await page.getByText("RIGHT after 100m").click();
  await expect(page.getByText("Reached?")).toBeVisible();
  await page.getByRole("button", { name: /Not yet/ }).click();
  await expect(page.getByText("The driver says the route seems wrong. Please describe it again.")).toBeVisible();

  await customerSpeaks(page, CUSTOMER_LEFT, LEFT_STEPS);
  await expect(page.getByText(/LEFT/).first()).toBeVisible();
  await expect(page.getByText(/RIGHT/)).toBeHidden();
});

test("demo toggle switches views without reloading", async ({ page }) => {
  await toggleTo(page, "customer");
  await expect(customerMic(page)).toBeVisible();
  await toggleTo(page, "driver");
  await expect(mic(page)).toBeVisible();
});

test("no keys: app starts with main screen and shows key-not-set placeholders", async ({ page }) => {
  await driverSpeaks(page, DRIVER_REQUEST);
  await expect(page.getByText(/Key not set. Map preview off./)).toBeVisible();
});
