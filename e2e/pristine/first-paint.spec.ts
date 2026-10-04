import { expect, test } from "../support/pristine.ts"

// A fresh signed-out browser must not load a household room before it can sign in.
for (const path of ["/", "/plan?view=grid"] as const) {
	test(`a signed-out visit to ${path} reaches sign-in without Plan chunks`, async ({
		page,
		pristine,
	}) => {
		void pristine
		const planChunks: string[] = []
		page.on("request", (request) => {
			const url = new URL(request.url())
			if (url.pathname === "/src/routes/plan.tsx" && url.searchParams.has("tsr-split"))
				planChunks.push(url.pathname + url.search)
		})
		await page.goto(path)
		await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible()
		expect(planChunks).toEqual([])
		const next = new URL(page.url()).searchParams.get("next")
		expect(next).toBe(path === "/" ? null : path)
	})
}

for (const theme of ["light", "dark"] as const) {
	test(`a delayed claim chunk shows the existing Splash (${theme})`, async ({ page, pristine }) => {
		void pristine
		await page.emulateMedia({
			colorScheme: theme,
			reducedMotion: theme === "dark" ? "reduce" : "no-preference",
		})
		let release = () => {}
		let requested = () => {}
		const held = new Promise<void>((resolve) => {
			release = resolve
		})
		const loading = new Promise<void>((resolve) => {
			requested = resolve
		})
		await page.route("**/src/routes/claim.tsx?tsr-split=component", async (route) => {
			requested()
			await held
			await route.continue()
		})
		try {
			await page.goto("/claim?token=test-link", { waitUntil: "commit" })
			await loading
			const splash = page.getByRole("main", { name: "Loading" })
			await expect(splash).toHaveAttribute("aria-busy", "true", { timeout: 300 })
			await expect(splash.locator("svg")).toBeVisible({ timeout: 300 })
		} finally {
			release()
		}
		await expect(page.getByRole("heading", { name: "Claim your Buna" })).toBeVisible()
		// WebKit can wait for the held module while capturing a page. Only capture after release.
		await page.waitForLoadState("load")
		await page.screenshot({
			path: `node_modules/.cache/buna-first-paint/claim-${theme}-${page.viewportSize()?.width}.png`,
		})
	})
}
