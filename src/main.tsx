// Boot: read the runtime config (ADR 0003); with no backend configured, the calm Setup page. Else
// build the backend runtime, the shell's hosts and the one runner, then render the app.
import { RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import {
	AppProviders,
	type Boot,
	boot,
	createAppRunner,
	createScreenContext,
} from "./app/providers"
import { slots } from "./app/slots"
import { preloadScreenCode, router } from "./router"
import { createShellHosts } from "./shell/hosts"
import { takeOverFromPicture } from "./shell/last-screen"
import { shellPreferences } from "./shell/preferences"
import { ShellSlotsProvider } from "./shell/slots-context"
import "./design-system/styles/app.css"

type OfferPageTools = typeof import("./app/webmcp").offerPageTools

const container = document.getElementById("root")
if (!container) throw new Error("index.html has no #root element")
const root = createRoot(container)
shellPreferences.applyStored()
takeOverFromPicture()

/** Setup and the boot failure page are rare, so they load on their own, outside the first load
 *  (docs/decisions/2026-10-04-int-bundle.md). If even that chunk cannot load, plain words. */
async function renderBootPage(booted: Exclude<Boot, { status: "ready" }>) {
	try {
		const { BootFailedScreen, SetupScreen } = await import("./shell/SetupScreen")
		root.render(
			booted.status === "setup" ? (
				<SetupScreen missing={booted.missing} />
			) : (
				<BootFailedScreen message={booted.message} />
			),
		)
	} catch {
		root.render(<p>Buna couldn't start. Check your connection, then reload the page.</p>)
	}
}

void boot().then((booted) => {
	if (booted.status !== "ready") return void renderBootPage(booted)
	// The screen's code downloads beside the session check, not after it (router.tsx).
	if (booted.runtime.auth.getSnapshot().status !== "signedOut") preloadScreenCode(location.pathname)
	const screen = createScreenContext()
	const shell = createShellHosts((to) => void router.navigate({ href: to }), screen)
	const runner = createAppRunner(booted.runtime, screen, shell.hosts)
	shell.bindRunner(runner)
	shell.resumeAfterUpdate(screen)
	// A browser with WebMCP is offered the page's tools; every other one never loads the code.
	const { modelContext } = document as { modelContext?: Parameters<OfferPageTools>[0] }
	if (modelContext)
		void import("./app/webmcp").then(
			({ offerPageTools }) => offerPageTools(modelContext, runner, booted.runtime),
			() => {},
		)
	root.render(
		<StrictMode>
			<AppProviders runtime={booted.runtime} runner={runner} screen={screen}>
				<ShellSlotsProvider slots={slots}>
					<RouterProvider router={router} context={{ auth: booted.runtime.auth }} />
					<shell.View />
				</ShellSlotsProvider>
			</AppProviders>
		</StrictMode>,
	)
	// Visits are counted only where the host names a page for it, and only at that host's own addresses.
	const visits = import.meta.env.VITE_BUNA_VISITS
	if (visits && location.hostname.endsWith(`.${new URL(visits).hostname}`))
		void import("./app/visits").then(
			({ countVisits }) =>
				countVisits({ page: visits, router, runner, billing: booted.runtime.billing }),
			() => {},
		)
})
