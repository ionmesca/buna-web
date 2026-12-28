// The page being left stays drawn until the next one can draw (router.tsx). It no longer decides
// anything: a step moved in a finished Cook does not call Cook back, a second Cancel goes no further,
// and a page of a household that was just signed out of is gone at once.
import "@/design-system/styles/app.css"
import { createMemoryHistory } from "@tanstack/react-router"
import { expect, onTestFinished, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { Route as doneRoute } from "@/routes/recipes.$recipeId.done"
import { Route as readRoute } from "@/routes/recipes.$recipeId.index"
import { Route as signInRoute } from "@/routes/sign-in"
import { DemoApp } from "../fixtures/household/demo-world"

/** Holds a page's code back until the returned call. */
function holdBack(route: { options: object }) {
	let release = () => {}
	const held = new Promise<void>((resolve) => {
		release = resolve
	})
	Object.assign(route.options, { loader: () => held })
	onTestFinished(() => {
		release()
		Object.assign(route.options, { loader: undefined })
	})
	return release
}

async function openAt(...entries: string[]) {
	const history = createMemoryHistory({ initialEntries: entries })
	await render(<DemoApp path={entries.at(-1) ?? "/"} history={history} />)
	return () => history.location.pathname
}

test("a step moved after the last press of Cook still ends on Done", async () => {
	await page.viewport(1280, 800)
	const arrive = holdBack(doneRoute)
	const at = await openAt("/recipes/recipes_30/cook?step=4")
	await page.getByRole("button", { name: "I cooked it" }).click()
	await expect.poll(at).toMatch(/\/done$/)
	await expect.element(page.getByRole("button", { name: "I cooked it" })).toBeVisible()
	;(page.getByRole("button", { name: /^Step 3\. / }).element() as HTMLElement).click()
	await expect.element(page.getByText("Step 3 of 4").first()).toBeVisible()
	arrive()
	await expect.element(page.getByRole("heading", { name: "Enjoy your meal" })).toBeVisible()
	expect(at()).toMatch(/\/done$/)
})

test("a second press of Cancel in the editor goes no further back", async () => {
	await page.viewport(390, 844)
	const arrive = holdBack(readRoute)
	const at = await openAt("/shopping", "/recipes/recipes_30", "/recipes/recipes_30/edit")
	const cancel = page.getByRole("button", { name: "Cancel" })
	await cancel.click()
	await expect.poll(at).toBe("/recipes/recipes_30")
	;(cancel.element() as HTMLElement).click()
	arrive()
	await expect.element(cancel).not.toBeInTheDocument()
	expect(at()).toBe("/recipes/recipes_30")
})

test("signing out takes the household's page away before sign-in has loaded", async () => {
	await page.viewport(1280, 800)
	const arrive = holdBack(signInRoute)
	const at = await openAt("/settings/account")
	const collection = page.getByText("Weeknight favourites")
	await expect.element(collection).toBeVisible()
	await page.getByRole("button", { name: "Sign out" }).click()
	await expect.poll(at).toBe("/sign-in")
	// At once, not when Splash would take over anyway.
	await expect.element(collection, { timeout: 300 }).not.toBeInTheDocument()
	arrive()
	await expect.element(page.getByRole("button", { name: /Continue|Sign in/ }).first()).toBeVisible()
})
