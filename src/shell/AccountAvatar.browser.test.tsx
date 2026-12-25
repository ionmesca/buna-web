// The person signed in, as the shell and Settings show them side by side.
import "@/design-system/styles/app.css"
import { Suspense } from "react"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { SettingsScreen } from "@/domains/settings"
import { createSettingsWorld } from "../../fixtures/household/settings-world"
import { AccountAvatar } from "./AccountAvatar"

test("somebody without a name has one face and one name: the shell, their card, the members", async () => {
	const world = createSettingsWorld({ signedInAs: "chris", nameless: true })
	const device = world.device.get()
	const screen = await render(
		<world.Providers>
			<div data-testid="shell">
				<AccountAvatar />
			</div>
			<Suspense>
				<SettingsScreen section={null} frame="mobile" device={device} />
				<SettingsScreen section="household" frame="mobile" device={device} />
			</Suspense>
		</world.Providers>,
	)
	const card = screen.getByRole("link", { name: /chris@example.com/ })
	const members = screen.getByRole("region", { name: "Members" })
	for (const place of [screen.getByTestId("shell"), card, members])
		await expect.element(place.getByText("C", { exact: true })).toBeVisible()
	await expect.element(card.getByText("chris", { exact: true })).toBeVisible()
	await expect.element(members.getByText("chris (you)", { exact: true })).toBeVisible()
})
