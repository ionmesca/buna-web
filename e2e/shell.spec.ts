import { expect, type Page, test } from "@playwright/test"

// P1 acceptance: the shell around stub screens. The session gate is the pass-through stand-in and
// the backend is the fake (a VITE_FAKE_BACKEND build); no Convex is needed for a shell. Every
// navigation and overlay here runs through the actions (keys, palette, pointer), never the router.

function watchErrors(page: Page) {
	const errors: string[] = []
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	page.on("pageerror", (error) => errors.push(error.message))
	return errors
}

/** Opens a page and waits for the frame, so the shortcut listener is installed before any key. */
async function visit(page: Page, path: string) {
	await page.goto(path)
	await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
}

/** Holds the primary button on an element for `ms`, then lets go (the release clicks it). */
async function hold(page: Page, name: string, ms: number) {
	const box = await page.getByRole("button", { name }).boundingBox()
	if (!box) throw new Error(`No ${name} button to hold`)
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.waitForTimeout(ms)
	await page.mouse.up()
}

/** Makes a shell part's chunk unloadable (the dev server serves each source file as its module),
 *  including the retries that ask for it afresh; returns the way to let it load again. */
async function unloadable(page: Page, file: string) {
	const url = new RegExp(`/src/shell/${file}\\.tsx(\\?|$)`)
	await page.route(url, (route) => route.abort())
	return () => page.unroute(url)
}

/** The calm line a part that could not open leaves, with Reload (LoadTrouble.tsx). */
function couldNotOpen(page: Page) {
	return page.getByRole("alert").filter({ hasText: /Buna has been updated|Couldn't open this/ })
}

/** Every running animation, named, so a failure says what moved. */
// The palette and the frame never animate. A room's own loops (the skeleton shimmer, the trembling kernel
// of an import being read) are content, not chrome, and may still be running when ⌘K lands on a cold Plan.
async function animationsRunning(page: Page) {
	return page.evaluate(() =>
		document.getAnimations().flatMap((animation) => {
			const named = animation as Animation & { transitionProperty?: string; animationName?: string }
			const target = (animation.effect as KeyframeEffect | null)?.target as Element | null
			const loops = animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY
			if (named.animationName === "shimmer" || (loops && target?.closest("[data-still-life]")))
				return []
			return `${named.transitionProperty ?? named.animationName ?? "?"} on ${target?.getAttribute("data-shell") ?? target?.tagName ?? "?"}`
		}),
	)
}

/**
 * Waits until the room behind has arrived: its data in, its photos downloaded and faded in, nothing
 * moving. Under load a dish photo can still be fading in when ⌘K lands; that is the room's content,
 * so the palette's zero-animation check starts from a still page and sees only what ⌘K moved.
 */
async function roomSettled(page: Page) {
	await page.waitForFunction(() => {
		const moving = document.getAnimations().some((animation) => {
			const target = (animation.effect as KeyframeEffect | null)?.target as Element | null
			const loops = animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY
			return (
				(animation as CSSAnimation).animationName !== "shimmer" &&
				!(loops && target?.closest("[data-still-life]"))
			)
		})
		const photoArriving = [...document.images].some(
			(image) =>
				!image.complete ||
				// A still life may rest with something in it out of sight.
				(!image.closest("[data-still-life]") &&
					image.checkVisibility() &&
					!image.checkVisibility({ opacityProperty: true })),
		)
		return !moving && !photoArriving && !document.querySelector("[aria-busy=true]")
	})
}

/** The Shortcuts sheet, from the menu under the household's name. */
async function openShortcuts(page: Page) {
	await page.getByRole("button", { name: /, household menu$/ }).click()
	await page.getByRole("menuitem", { name: "Shortcuts" }).click()
}

test.describe("desktop frame", () => {
	test.skip(({ isMobile }) => isMobile, "desktop only")

	test("renders the sidebar, the Plan stub and the slots, with no console errors", async ({
		page,
	}) => {
		const errors = watchErrors(page)
		await visit(page, "/")
		await expect(page).toHaveURL(/\/plan$/)
		const nav = page.getByRole("complementary", { name: "Navigation" })
		await expect(nav.getByRole("button", { name: /, household menu$/ })).toBeVisible()
		await expect(nav.getByRole("link", { name: "Plan", exact: true })).toHaveAttribute(
			"aria-current",
			"page",
		)
		await expect(page.getByRole("heading", { level: 1, name: "Plan" })).toBeVisible()
		await expect(page.locator("html")).toHaveAttribute("data-density", "compact")
		expect(errors).toEqual([])
	})

	test("P, S, L and A move between rooms and toggle Ask Buna", async ({ page }) => {
		await visit(page, "/plan")
		await page.keyboard.press("s")
		await expect(page).toHaveURL(/\/shopping$/)
		await page.keyboard.press("l")
		await expect(page).toHaveURL(/\/library$/)
		await page.keyboard.press("p")
		await expect(page).toHaveURL(/\/plan$/)
		await page.keyboard.press("a")
		await expect(page).toHaveURL(/\/plan\?ask=1$/)
		await expect(page.getByRole("complementary", { name: "Ask Buna" })).toBeVisible()
		await page.keyboard.press("a")
		await expect(page).toHaveURL(/\/plan$/)
		await expect(page.getByRole("complementary", { name: "Ask Buna" })).toHaveCount(0)
		// Opened by its key, the panel takes focus, so Esc closes it straight away.
		await page.keyboard.press("a")
		await expect(page.getByRole("complementary", { name: "Ask Buna" })).toBeVisible()
		await page.keyboard.press("Escape")
		await expect(page).toHaveURL(/\/plan$/)
		await expect(page.getByRole("complementary", { name: "Ask Buna" })).toHaveCount(0)
	})

	test("⌘K opens the palette with zero animations; Enter runs a command; Esc closes", async ({
		page,
	}) => {
		await visit(page, "/plan")
		await roomSettled(page)
		await page.keyboard.press("ControlOrMeta+k")
		const palette = page.getByRole("dialog", { name: "Search and commands" })
		await expect(palette).toBeVisible()
		expect(await animationsRunning(page)).toEqual([])
		// A letter typed into the palette is a search, not a shortcut (even before the field has focus).
		await page.keyboard.press("l")
		await expect(page).toHaveURL(/\/plan$/)
		await expect(palette.getByPlaceholder("Search recipes, pages and commands")).toBeFocused()
		await page.keyboard.type("ib")
		await expect(page).toHaveURL(/\/plan$/)
		await expect(palette.getByRole("option", { name: "Library" })).toBeVisible()
		await page.keyboard.press("Enter")
		await expect(page).toHaveURL(/\/library$/)
		await expect(palette).toHaveCount(0)
		await roomSettled(page)
		await page.keyboard.press("ControlOrMeta+k")
		await expect(palette).toBeVisible()
		expect(await animationsRunning(page)).toEqual([])
		await page.keyboard.press("Escape")
		await expect(palette).toHaveCount(0)
		expect(await animationsRunning(page)).toEqual([])
	})

	test("a palette that cannot load says so with Reload and gives the focus back; once it can, ⌘K opens it", async ({
		page,
	}) => {
		const restore = await unloadable(page, "CommandPalette")
		await visit(page, "/plan")
		const fold = page.getByRole("button", { name: "Fold the sidebar" })
		await fold.focus()
		await page.keyboard.press("ControlOrMeta+k")
		await expect(couldNotOpen(page)).toBeVisible()
		await expect(couldNotOpen(page).getByRole("button", { name: "Reload" })).toBeVisible()
		await expect(page.getByRole("dialog", { name: "Search and commands" })).toHaveCount(0)
		await expect(fold).toBeFocused()
		// The connection (or the chunk) is back: the next ⌘K asks again, and the line steps aside.
		await restore()
		await page.keyboard.press("ControlOrMeta+k")
		await expect(page.getByRole("dialog", { name: "Search and commands" })).toBeVisible()
		await expect(couldNotOpen(page)).toHaveCount(0)
	})

	test("C opens the + sheet named for each room; Esc closes it", async ({ page }) => {
		for (const [path, title] of [
			["/plan", "Plan"],
			["/shopping", "Shopping"],
			["/library", "Library"],
			// On the desktop a recipe opens beside the Library.
			["/recipes/r1", "Library"],
		] as const) {
			await visit(page, path)
			await page.keyboard.press("c")
			const sheet = page.getByRole("dialog", { name: title })
			await expect(sheet).toBeVisible()
			// The Ask field is Chat's (S8): one line on the shared draft.
			await expect(sheet.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
			// Keyboard-opened: it appears at once.
			await expect(sheet).toHaveAttribute("data-instant", "")
			await page.keyboard.press("Escape")
			await expect(sheet).toHaveCount(0)
		}
	})

	test("the + button opens the same sheet by pointer", async ({ page }) => {
		await visit(page, "/shopping")
		await page.getByRole("button", { name: "Add or ask" }).click()
		await expect(page.getByRole("dialog", { name: "Shopping" })).toBeVisible()
	})

	test("holding the + talks to Buna and its release opens nothing; a tap still opens", async ({
		page,
	}) => {
		await visit(page, "/plan")
		await hold(page, "Add or ask", 600)
		// The release's click is the long press's own; give it time to (not) open the popover.
		await page.waitForTimeout(250)
		await expect(page.getByRole("dialog", { name: "Plan" })).toHaveCount(0)
		// The hold is voice's: a first call asks for consent where the browser can talk at all.
		const consent = page.getByRole("dialog", { name: "Talking to Buna" })
		if (await consent.isVisible()) await consent.getByRole("button", { name: "Not now" }).click()
		await expect(consent).toHaveCount(0)
		await hold(page, "Add or ask", 80)
		await expect(page.getByRole("dialog", { name: "Plan" })).toBeVisible()
	})

	test("the + sheet's number keys pick a tile only while single letters are on, never mid-composition", async ({
		page,
	}) => {
		await visit(page, "/plan")
		const sheet = page.getByRole("dialog", { name: "Plan" })
		const open = async () => {
			await page.getByRole("button", { name: "Add or ask" }).click()
			// Keys reach the sheet once its heading holds focus.
			await expect(sheet.getByRole("heading", { name: "Plan" })).toBeFocused()
		}
		/** A "1" that is part of an IME composition (a key event that types, not a shortcut). */
		const composing1 = () =>
			page.evaluate(() =>
				document.activeElement?.dispatchEvent(
					new KeyboardEvent("keydown", { key: "1", isComposing: true, bubbles: true }),
				),
			)
		const shortcuts = async (button: string) => {
			await openShortcuts(page)
			await page.getByRole("button", { name: button }).click()
			await page.keyboard.press("Escape")
		}

		await open()
		await composing1()
		await page.waitForTimeout(250)
		await expect(sheet).toBeVisible()
		await page.keyboard.press("Escape")

		await shortcuts("Turn off single letters")
		await open()
		await page.keyboard.press("1")
		await page.waitForTimeout(250)
		await expect(sheet).toBeVisible()
		await page.keyboard.press("Escape")

		// Back on for the next test's page (the preference lives on this device): 1 picks again.
		await shortcuts("Turn on single letters")
		await open()
		await page.keyboard.press("1")
		await expect(sheet).toHaveCount(0)
	})

	test("? opens the Shortcuts sheet; single letters can be turned off; ⌘K still works", async ({
		page,
	}) => {
		await visit(page, "/plan")
		await page.keyboard.press("?")
		const sheet = page.getByRole("dialog", { name: "Keyboard shortcuts" })
		await expect(sheet).toBeVisible()
		await expect(sheet.getByText("Search and commands")).toBeVisible()
		// The keys are read out too, not only drawn.
		await expect(sheet.getByText("Question mark", { exact: true })).toBeAttached()
		await sheet.getByRole("button", { name: "Turn off single letters" }).click()
		await expect(sheet.getByText("Single-letter shortcuts are off.")).toBeVisible()
		await page.keyboard.press("Escape")
		await expect(sheet).toHaveCount(0)
		await page.keyboard.press("s")
		await expect(page).toHaveURL(/\/plan$/)
		await page.keyboard.press("ControlOrMeta+k")
		await expect(page.getByRole("dialog", { name: "Search and commands" })).toBeVisible()
		await page.keyboard.press("Escape")
		// Back on for the next test's page (the preference lives on this device).
		await openShortcuts(page)
		await page.getByRole("button", { name: "Turn on single letters" }).click()
	})

	test("[ folds the sidebar to icons that say their names, and a reload keeps it", async ({
		page,
	}) => {
		await visit(page, "/plan")
		const nav = page.getByRole("complementary", { name: "Navigation" })
		await page.keyboard.press("[")
		await expect(nav.getByRole("button", { name: "Open the sidebar" })).toBeVisible()
		expect((await nav.boundingBox())?.width).toBeLessThan(80)
		await nav.getByRole("link", { name: "Activity" }).click()
		await expect(page).toHaveURL(/\/library\/activity$/)
		await page.reload()
		await nav.getByRole("button", { name: "Open the sidebar" }).click()
		await expect(nav.getByText("Activity")).toBeVisible()
	})

	test("sidebar links are real links that run the room actions", async ({ page }) => {
		await visit(page, "/plan")
		const library = page.getByRole("link", { name: "Library", exact: true })
		await expect(library).toHaveAttribute("href", "/library")
		await library.click()
		await expect(page).toHaveURL(/\/library$/)
		await expect(library).toHaveAttribute("aria-current", "page")
	})
})

test.describe("phone frame", () => {
	test.skip(({ isMobile }) => !isMobile, "phone only")

	test("renders a large title, the tab capsule and the detached +", async ({ page }) => {
		const errors = watchErrors(page)
		await visit(page, "/plan")
		await expect(page.getByRole("heading", { level: 1, name: "Plan" })).toBeVisible()
		const tabs = page.getByRole("navigation", { name: "Rooms" })
		await expect(tabs.getByRole("link", { name: "Plan" })).toHaveAttribute("aria-current", "page")
		await expect(page.getByRole("button", { name: "Add or ask" })).toBeVisible()
		await expect(page.locator("html")).toHaveAttribute("data-density", "comfortable")
		expect(errors).toEqual([])
	})

	test("tabs switch rooms; the menu behind the picture opens Settings", async ({ page }) => {
		await visit(page, "/plan")
		const tabs = page.getByRole("navigation", { name: "Rooms" })
		await tabs.getByRole("link", { name: "Shopping" }).tap()
		await expect(page).toHaveURL(/\/shopping$/)
		await tabs.getByRole("link", { name: "Library" }).tap()
		await expect(page).toHaveURL(/\/library$/)
		await page.getByRole("button", { name: "Account and settings" }).tap()
		await page.getByRole("button", { name: "Settings", exact: true }).tap()
		await expect(page).toHaveURL(/\/settings$/)
		// Settings is a page over the rooms: no bar, and ‹ goes back where it was opened.
		await expect(tabs).toHaveCount(0)
		await page.getByRole("link", { name: "Back to Library" }).tap()
		await expect(page).toHaveURL(/\/library$/)
		await expect(tabs).toBeVisible()
	})

	test("+ opens the sheet over the dimmed page with the Ask field and a close", async ({
		page,
	}) => {
		await visit(page, "/library")
		await page.getByRole("button", { name: "Add or ask" }).tap()
		const sheet = page.getByRole("dialog", { name: "Library" })
		await expect(sheet).toBeVisible()
		// The Ask field is Chat's (S8): one line on the shared draft.
		await expect(sheet.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
		await sheet.getByRole("button", { name: "Close" }).tap()
		await expect(sheet).toHaveCount(0)
	})

	test("holding the + talks to Buna and its release opens nothing; a tap still opens", async ({
		page,
	}) => {
		await visit(page, "/shopping")
		await hold(page, "Add or ask", 600)
		await page.waitForTimeout(250)
		await expect(page.getByRole("dialog", { name: "Shopping" })).toHaveCount(0)
		// The hold is voice's: a first call asks for consent where the browser can talk at all.
		const consent = page.getByRole("dialog", { name: "Talking to Buna" })
		if (await consent.isVisible()) await consent.getByRole("button", { name: "Not now" }).tap()
		await expect(consent).toHaveCount(0)
		await page.getByRole("button", { name: "Add or ask" }).tap()
		await expect(page.getByRole("dialog", { name: "Shopping" })).toBeVisible()
	})

	test("The Chat tab opens the Chat room, and Back returns to the page", async ({ page }) => {
		await visit(page, "/plan")
		await page.getByRole("navigation", { name: "Rooms" }).getByRole("link", { name: "Chat" }).tap()
		await expect(page).toHaveURL(/\/chat$/)
		await expect(page.getByRole("heading", { level: 1, name: "Chat" })).toBeVisible()
		await page.goBack()
		await expect(page).toHaveURL(/\/plan$/)
	})

	test("a + sheet that cannot load says so with Reload; once it can, + opens", async ({ page }) => {
		const restorePlus = await unloadable(page, "PlusMobile")
		await visit(page, "/plan")
		await page.getByRole("button", { name: "Add or ask" }).tap()
		await expect(couldNotOpen(page)).toBeVisible()
		await expect(couldNotOpen(page).getByRole("button", { name: "Reload" })).toBeVisible()
		// Nothing is left half-open: the page is back as it was.
		await expect(page.getByRole("dialog", { name: "Plan" })).toHaveCount(0)
		await couldNotOpen(page).getByRole("button", { name: "Dismiss" }).tap()
		await expect(couldNotOpen(page)).toHaveCount(0)

		await restorePlus()
		await page.getByRole("button", { name: "Add or ask" }).tap()
		await expect(page.getByRole("dialog", { name: "Plan" })).toBeVisible()
		await expect(couldNotOpen(page)).toHaveCount(0)
	})

	test("single letters do nothing on a phone", async ({ page }) => {
		await visit(page, "/plan")
		await page.keyboard.press("s")
		await expect(page).toHaveURL(/\/plan$/)
	})
})
