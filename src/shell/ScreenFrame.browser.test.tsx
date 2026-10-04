// The phone screen frame's avatar: a room's large title carries the door to Settings; Settings home
// turns it off, since it would lead back to the same page (POL F54).
import "@/design-system/styles/app.css"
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

async function onPhone(props: Omit<ScreenFrameProps, "children">) {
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
				<ScreenFrame {...props}>
					<p>Body</p>
				</ScreenFrame>
			</ActionsProvider>
		</BackendProvider>,
	)
}

test("a room's title carries the avatar door to Settings; Settings home does without it", async () => {
	const plan = await onPhone({ title: "Plan" })
	await expect.element(plan.getByRole("heading", { name: "Plan" })).toBeVisible()
	await expect.element(plan.getByRole("link", { name: "Account and settings" })).toBeVisible()
	plan.unmount()

	const settings = await onPhone({ title: "Settings", avatar: false })
	await expect.element(settings.getByRole("heading", { name: "Settings" })).toBeVisible()
	await expect
		.element(settings.getByRole("link", { name: "Account and settings" }))
		.not.toBeInTheDocument()
})
