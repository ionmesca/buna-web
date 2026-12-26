import { expect, type Locator, type Page, test } from "@playwright/test"

// S8 acceptance: Chat and Ask, reached by deep link only, on seeded state with a fake model. It
// runs on the seeded lane (the local backend and scripts/fake-openai.ts), signed in as the owner,
// and on a fake-backend build whose demo model answers instead (E2E_FAKE_BUILD=1). Every turn
// carries a unique suffix, so reruns and the phone project never collide with earlier writes. Voice
// runs on S9's fake pair (window.__bunaVoice), which an e2e build always uses.

const FAKE_BUILD = process.env.E2E_FAKE_BUILD === "1"

type VoiceWindow = Window & {
	__bunaVoice?: {
		current(): { input(text: string, startMs: number, endMs: number): void } | undefined
	}
	__buna?: { actions: { run(name: string, input: unknown): Promise<{ ok: boolean }> } }
}

const suffix = () => Math.random().toString(36).slice(2, 8)
const field = (scope: Page | Locator) => scope.getByRole("textbox", { name: "Ask Buna" })
/** The composer's capsule (the field and its trailing control). */
const composer = (page: Page) => page.locator("form").filter({ has: field(page) })
const conversation = (scope: Page | Locator) => scope.getByRole("list", { name: "Conversation" })

/** Sends a message from the composer and returns the rows that came after it. */
async function ask(scope: Page | Locator, message: string): Promise<Locator> {
	await field(scope).fill(message)
	await field(scope).press("Enter")
	await expect(field(scope)).toHaveValue("")
	const mine = conversation(scope).locator("li", { hasText: message })
	await expect(mine).toBeVisible()
	return mine.locator("xpath=following-sibling::li")
}

/** Voice consent given on this device, so a start goes straight to the call. */
const consented = (page: Page) =>
	page.addInitScript(() => localStorage.setItem("buna.voice.consent.acceptedAt", "1759536000000"))

/** Opens /chat with consent given, and starts a call there. */
async function callFromChat(page: Page) {
	await consented(page)
	await page.goto("/chat")
	await expect(field(page)).toBeVisible()
	// The voice room binds just after the page boots; until then a start answers "still loading".
	await expect
		.poll(() =>
			page.evaluate(() =>
				(window as VoiceWindow).__buna?.actions.run("talk_to_buna", {}).then((a) => a.ok),
			),
		)
		.toBe(true)
}

/** `a` ends above where `b` begins. */
async function expectAbove(a: Locator, b: Locator) {
	const [upper, lower] = await Promise.all([a.boundingBox(), b.boundingBox()])
	if (!upper || !lower) throw new Error("Not on screen")
	expect(upper.y + upper.height).toBeLessThanOrEqual(lower.y)
}

test("a turn: the reply brings its receipt, Undo puts it back, and a receipt opens only on a tap", async ({
	page,
}) => {
	await page.goto("/chat")
	const after = await ask(page, `Add lemons to the shopping list (${suffix()})`)
	await expect(after.getByText(/lemons/i).first()).toBeVisible()
	const undo = after.getByRole("button", { name: /^Undo/ })
	await expect(undo).toBeVisible()
	// The receipt never walks anywhere by itself (owner ruling): the room stays put until a tap.
	await expect(page).toHaveURL(/\/chat$/)
	await after
		.getByRole("button", { name: /lemons/i })
		.first()
		.click()
	await expect(page).toHaveURL(/\/shopping$/)
	// The room shows the receipt it was opened from as its first row, with Undo.
	const strip = page.getByLabel(/^Change: /)
	await expect(strip).toBeVisible()
	await expect(strip.getByRole("button", { name: "Undo" })).toBeVisible()
	await page.goBack()
	await expect(page).toHaveURL(/\/chat$/)

	await undo.click()
	await expect(after.getByRole("button", { name: "Undone", exact: true })).toBeDisabled()
	await expect(after.getByText("Reverted")).toBeVisible()
	// Read to the end, New chat and History are still in reach (native pins its top bar).
	await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
	await expect(page.getByRole("button", { name: "New chat" })).toBeInViewport()
	await expect(page.getByRole("button", { name: "History" })).toBeInViewport()
})

test("a plan receipt leads the Plan as its strip, and the strip's Undo takes the meal back", async ({
	page,
}) => {
	await page.goto("/chat")
	const after = await ask(page, `Plan dinner for tomorrow (${suffix()})`)
	const receipt = after
		.getByRole("button", { name: /dinner/i })
		.filter({ hasNotText: /^Undo/ })
		.first()
	await expect(receipt).toBeVisible()
	await receipt.click()
	await expect(page).toHaveURL(/\/plan\?meal=/)
	const strip = page.getByLabel(/^Change: /)
	await expect(strip).toBeVisible()
	// The link opened the meal's sheet; the strip stays on the Plan underneath it. The sheet mounts once
	// the Plan's rows load, so a cold first run must wait for it before Escape has anything to close.
	await expect(page.getByTestId("resolve-sheet")).toBeVisible()
	await page.keyboard.press("Escape")
	await expect(page).toHaveURL(/\/plan$/)
	await strip.getByRole("button", { name: "Undo" }).click()
	await expect(strip).toHaveCount(0)
})

test("a heybuna.com recipe link in a reply opens the in-app Read page", async ({ page }) => {
	test.skip(
		!FAKE_BUILD,
		"The local lane's fake model never writes a link (scripts/fake-openai.ts); the demo model does",
	)
	await page.goto("/chat")
	const after = await ask(page, `Plan dinner for Friday (${suffix()})`)
	const link = after.getByRole("link", { name: "lentil curry" })
	await expect(link).toHaveAttribute("href", "/recipes/lentil-curry")
	await expect(link).not.toHaveAttribute("target", /.+/)
	const pages = page.context().pages().length
	await link.click()
	// A phone's page of it; on the desktop beside the Library.
	const phone = (page.viewportSize()?.width ?? 0) < 700
	await expect(page).toHaveURL(phone ? /\/recipes\/lentil-curry$/ : /\/library\?read=lentil-curry$/)
	await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible()
	expect(page.context().pages()).toHaveLength(pages)
})

test("Ask opens by deep link and by its button, with today's composer inside", async ({
	page,
	isMobile,
}) => {
	// Beside the room on desktop; the Chat room on a phone.
	const frame = isMobile
		? page.getByRole("main")
		: page.getByRole("complementary", { name: "Ask Buna" })

	await page.goto("/plan?ask=1")
	await expect(field(frame)).toBeVisible()
	if (isMobile) {
		await expect(page).toHaveURL(/\/chat$/)
		await page.goto("/plan")
	} else {
		await frame.getByRole("button", { name: /^Close/ }).click()
		await expect(frame).toHaveCount(0)
		await expect(page).toHaveURL(/\/plan$/)
	}

	await (isMobile
		? page.getByRole("link", { name: "Chat", exact: true })
		: page.getByRole("button", { name: "Ask Buna", exact: true })
	).click()
	await expect(field(frame)).toBeVisible()
	const after = await ask(frame, `What is for dinner tonight (${suffix()})`)
	await expect(after.first()).toBeVisible()
})

test("a draft comes back after a reload, kept for this person in this household only", async ({
	page,
}) => {
	const words = `Half a thought about Sunday (${suffix()})`
	await page.goto("/chat")
	await field(page).fill(words)
	const stored = () =>
		page.evaluate(() =>
			Object.keys(localStorage).filter((key) => key.startsWith("buna.chat.draft")),
		)
	// One key, and it names the person and the household (buna.chat.draft:<user>:<household>).
	await expect.poll(stored).toEqual([expect.stringMatching(/^buna\.chat\.draft:[^:]+:[^:]+$/)])
	await page.reload()
	await expect(field(page)).toHaveValue(words)
})

test("a call in Chat: its pill sits on the composer, and words no request used come back to the draft", async ({
	page,
}) => {
	await callFromChat(page)
	const pill = page.locator("[data-voice-pill]")
	await expect(pill).toBeVisible()
	// One call at a time: the field's own voice door steps aside while the pill carries Mute and ✕.
	await expect(page.getByRole("button", { name: "Talk to Buna" })).toHaveCount(0)
	await expectAbove(pill, composer(page))
	await page.evaluate(() =>
		(window as VoiceWindow).__bunaVoice?.current()?.input("Remind me to buy", 0, 600),
	)
	await page.getByRole("button", { name: "End voice session" }).click()
	await expect(pill).toHaveCount(0)
	await expect(field(page)).toHaveValue("Remind me to buy")
	await expect(page.getByRole("button", { name: "Send" })).toBeEnabled()
})

test("on a phone, the note about a call that ended in the background floats above the composer", async ({
	page,
}, info) => {
	test.skip(info.project.name !== "iphone-webkit", "a call ends in the background only on touch")
	await callFromChat(page)
	await expect(page.locator("[data-voice-pill]")).toBeVisible()
	const hidden = (state: "hidden" | "visible") =>
		page.evaluate((value) => {
			Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value })
			document.dispatchEvent(new Event("visibilitychange"))
		}, state)
	await hidden("hidden")
	await page.waitForTimeout(2300)
	await hidden("visible")
	const note = page.locator("[data-voice-capsule=notice]")
	await expect(note).toContainText("Call ended when Buna went to the background")
	await expectAbove(note, composer(page))
})

test('the "+" field\'s Talk to Buna starts a call in place and closes the sheet', async ({
	page,
}) => {
	await consented(page)
	await page.goto("/plan")
	await page.waitForFunction(() => Boolean((window as VoiceWindow).__bunaVoice))
	await page.getByRole("button", { name: "Add or ask" }).first().click()
	const sheet = page.getByRole("dialog", { name: "Plan" })
	await expect(field(sheet)).toBeVisible()
	await sheet.getByRole("button", { name: "Talk to Buna" }).click()
	await expect(sheet).toHaveCount(0)
	await expect(page.locator("[data-voice-face]").first()).toBeVisible()
	await expect(page).toHaveURL(/\/plan$/)
	await page.evaluate(() => (window as VoiceWindow).__buna?.actions.run("end_voice", {}))
})
