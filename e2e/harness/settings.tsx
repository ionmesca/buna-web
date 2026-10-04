// The Settings shots page (dev server only; never in the build): the real app frame and routes on
// the fake Settings world, deep-linked and seeded from the query string:
//   ?path=/settings/household&as=chris&claimedBy=ana&keys=agent,voice&theme=dark&card=plan&households=2
// `card=plan` shows the Plan setup card alone (Plan's route is S3's).
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { createRoot } from "react-dom/client"
import { createSettingsWorld } from "../../fixtures/household/settings-world"
import { slots } from "../../src/app/slots"
import { SetupCard } from "../../src/domains/household"
import { routeTree } from "../../src/routeTree.gen"
import { shellPreferences } from "../../src/shell/preferences"
import { ShellSlotsProvider } from "../../src/shell/slots-context"
import "../../src/design-system/styles/app.css"
import "../../src/shell/shell.css"

const query = new URLSearchParams(location.search)
const as = (query.get("as") ?? "ana") as "ana" | "chris" | "mia"
const claimedBy = query.get("claimedBy")
const keys = new Set((query.get("keys") ?? "").split(",").filter(Boolean))
const theme = query.get("theme")
// A shot names its theme; without one the page keeps this device's stored choice, like the app.
if (theme === "dark" || theme === "light" || theme === "system") shellPreferences.set({ theme })
else shellPreferences.applyStored()
localStorage.removeItem("buna.setup.device")

const history = createMemoryHistory({ initialEntries: [query.get("path") ?? "/settings"] })
const router = createRouter({ routeTree, history })
const world = createSettingsWorld({
	signedInAs: as,
	claimedBy: claimedBy === "none" ? null : ((claimedBy ?? "ana") as "ana" | "chris" | "mia"),
	keys: {
		agent: keys.has("agent"),
		voice: keys.has("voice"),
		email: keys.has("email"),
		webSearch: keys.has("webSearch"),
	},
	navigate: (to) => void router.navigate({ href: to }),
})

// `households=2`: the signed-in person also belongs to Lindqvist Table (Account › Households).
if (query.get("households") === "2")
	world.fake.db.insert("householdMembers", {
		householdId: world.settings.otherHouseholdId,
		userId: world.seeded.userIds[as],
		role: "member",
	})

const container = document.getElementById("root")
if (!container) throw new Error("no #root")
createRoot(container).render(
	<world.Providers>
		{query.get("card") === "plan" ? (
			<main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-lg p-lg">
				<h1 className="text-title text-label-primary">Plan</h1>
				<SetupCard placement="plan" />
			</main>
		) : (
			<ShellSlotsProvider slots={slots}>
				<RouterProvider router={router} context={{ auth: world.runtime.auth }} />
			</ShellSlotsProvider>
		)}
	</world.Providers>,
)
