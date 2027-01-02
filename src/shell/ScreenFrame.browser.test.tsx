// The phone screen frame: a room's title stays pinned with its controls and the person's own picture, whose
// menu leads to Settings. What a room can do is behind its name.
import "@/design-system/styles/app.css"
import type { ReactNode } from "react"
import { afterEach, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context"
import { DemoApp } from "../../fixtures/household/demo-world"
import { shellActions } from "./actions"
import { ScreenFrame, type ScreenFrameProps } from "./ScreenFrame"

afterEach(() => page.viewport(414, 896))

async function onPhone(
	props: Omit<ScreenFrameProps, "children">,
	children: ReactNode = <p>Body</p>,
) {
	await page.viewport(390, 844)
	const fake = createFakeBackend()
	const signedOut = { status: "signedOut" }
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: { getSnapshot: () => signedOut, subscribe: () => () => {} } as unknown as AuthPort,
		chat: {} as BackendRuntime["chat"],
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const runner = createRunner({
		registry: createRegistry([...shellActions]),
		client: fake.client,
		screen: createScreenContext(),
	})
	return render(
		<BackendProvider runtime={runtime}>
			<ActionsProvider runner={runner}>
				<ScreenFrame {...props}>{children}</ScreenFrame>
			</ActionsProvider>
		</BackendProvider>,
	)
}

test("a room's title carries the person's own picture; a page under one has the way back", async () => {
	const plan = await onPhone({ title: "Plan" })
	await expect.element(plan.getByRole("heading", { name: "Plan" })).toBeVisible()
	await expect.element(plan.getByRole("button", { name: "Account and settings" })).toBeVisible()
	plan.unmount()

	const back = { href: "/plan", label: "Plan", action: "close_settings" }
	const settings = await onPhone({ title: "Settings", back })
	await expect.element(settings.getByRole("heading", { name: "Settings" })).toBeVisible()
	await expect
		.element(settings.getByRole("button", { name: "Account and settings" }))
		.not.toBeInTheDocument()
	await expect.element(settings.getByRole("link", { name: "Back to Plan" })).toBeVisible()
})

test("the title and its controls stay pinned at full size while the page scrolls", async () => {
	const plan = await onPhone({ title: "Plan" }, <div style={{ height: 3000 }}>Body</div>)
	const heading = plan.getByRole("heading", { name: "Plan" }).element()
	const account = plan.getByRole("button", { name: "Account and settings" }).element()
	const before = [heading, account].map((node) => node.getBoundingClientRect().toJSON())
	window.scrollTo(0, 900)
	await expect.poll(() => window.scrollY).toBe(900)
	expect([heading, account].map((node) => node.getBoundingClientRect().toJSON())).toEqual(before)
	window.scrollTo(0, 0)
})

test("a room that can do things opens them from its name", async () => {
	const add = vi.fn()
	const library = await onPhone({
		title: "Library",
		options: [{ rows: [{ label: "Add a recipe", icon: "add", onSelect: add }] }],
	})
	await userEvent.click(library.getByRole("button", { name: "Library" }))
	const sheet = library.getByRole("dialog", { name: "Library" })
	await userEvent.click(sheet.getByRole("button", { name: "Add a recipe" }))
	expect(add).toHaveBeenCalledOnce()
	await expect.element(sheet).not.toBeInTheDocument()
	library.unmount()

	const plain = await onPhone({ title: "Chat" })
	await expect.element(plain.getByRole("button", { name: "Chat" })).not.toBeInTheDocument()
})

test.each([1180, 1280, 1366])(
	"at %i px, with a recipe beside the Library, its search leaves the tabs uncovered",
	async (width) => {
		await page.viewport(width, 800)
		const path = "/library?read=baked-lemon-cheesecake"
		await render(<DemoApp path={path} />)
		const tab = page.getByRole("tab", { name: "Collections" })
		await expect.element(tab).toBeVisible()
		const search = page.getByRole("searchbox", { name: /Search/ })
		await expect.element(search).toBeVisible()
		const right = () => tab.element().getBoundingClientRect().right
		await expect
			.poll(() => search.element().getBoundingClientRect().left - right())
			.toBeGreaterThan(0)
	},
)
