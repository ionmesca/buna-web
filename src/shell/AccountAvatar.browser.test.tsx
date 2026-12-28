// The person signed in, as the shell and Settings show them side by side.
import "@/design-system/styles/app.css"
import { Suspense } from "react"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { presumeFirst } from "@/backend/fake/fakeAuth"
import { SettingsScreen } from "@/domains/settings"
import { createLibraryApp } from "../../fixtures/household/library-app"
import { createSettingsWorld } from "../../fixtures/household/settings-world"
import { AccountAvatar } from "./AccountAvatar"

test("somebody without a name has one face and one name: the shell, their card, the members", async () => {
	const world = createSettingsWorld({ signedInAs: "chris", nameless: true })
	const device = world.device.get()
	const frame = { Side: () => null, onConnect: () => {}, onUnsold: () => {} }
	const screen = await render(
		<world.Providers>
			<div data-testid="shell">
				<AccountAvatar />
			</div>
			<Suspense>
				<SettingsScreen section="you" frame="mobile" {...{ device, ...frame }} />
				<SettingsScreen section="household" frame="mobile" {...{ device, ...frame }} />
			</Suspense>
		</world.Providers>,
	)
	const card = screen.getByRole("link", { name: /chris@example.com/ })
	const members = screen.getByRole("region", { name: "Ana's Kitchen" })
	for (const place of [screen.getByTestId("shell"), card, members])
		await expect.element(place.getByText("C", { exact: true })).toBeVisible()
	await expect.element(card.getByText("chris", { exact: true })).toBeVisible()
	await expect.element(members.getByText("chris (you)", { exact: true })).toBeVisible()
})

test("opened again, the disc has the person's initial before the session answers", async () => {
	localStorage.clear()
	const known = createLibraryApp()
	const first = await render(<AccountAvatar />, { wrapper: known.Providers })
	await expect.element(first.getByText("A", { exact: true })).toBeVisible()
	await expect
		.poll(() => Object.keys(localStorage).some((key) => key.includes("getCurrentUser")))
		.toBe(true)
	await first.unmount()
	const unanswered = createLibraryApp({ session: (auth) => presumeFirst(auth, "users_1").port })
	const again = await render(<AccountAvatar />, { wrapper: unanswered.Providers })
	await expect.element(again.getByText("A", { exact: true })).toBeVisible()
})
