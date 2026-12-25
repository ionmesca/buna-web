// The phone screen frame: a room's title stays pinned with its controls and the door to Settings;
// Settings home ends with Done instead, since that door would lead back to the same page (POL F54).
import "@/design-system/styles/app.css"
import type { ReactNode } from "react"
import { afterEach, expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context"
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

test("a room's title carries the avatar door to Settings; Settings home ends with Done", async () => {
	const plan = await onPhone({ title: "Plan" })
	await expect.element(plan.getByRole("heading", { name: "Plan" })).toBeVisible()
	await expect.element(plan.getByRole("link", { name: "Account and settings" })).toBeVisible()
	plan.unmount()

	const settings = await onPhone({ title: "Settings", cover: true })
	await expect.element(settings.getByRole("heading", { name: "Settings" })).toBeVisible()
	await expect
		.element(settings.getByRole("link", { name: "Account and settings" }))
		.not.toBeInTheDocument()
	await expect.element(settings.getByRole("button", { name: "Done" })).toBeVisible()
})

test("the title and its controls stay pinned at full size while the page scrolls", async () => {
	const plan = await onPhone({ title: "Plan" }, <div style={{ height: 3000 }}>Body</div>)
	const heading = plan.getByRole("heading", { name: "Plan" }).element()
	const account = plan.getByRole("link", { name: "Account and settings" }).element()
	const before = [heading, account].map((node) => node.getBoundingClientRect().toJSON())
	window.scrollTo(0, 900)
	await expect.poll(() => window.scrollY).toBe(900)
	expect([heading, account].map((node) => node.getBoundingClientRect().toJSON())).toEqual(before)
	window.scrollTo(0, 0)
})
