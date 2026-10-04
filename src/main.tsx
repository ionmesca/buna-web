// Boot: read the runtime config (ADR 0003); with no backend configured, the calm Setup page. Else
// build the backend runtime, the shell's hosts and the one runner, then render the app.
import { RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { AppProviders, boot, createAppRunner, createScreenContext } from "./app/providers"
import { slots } from "./app/slots"
import { router } from "./router"
import { createShellHosts } from "./shell/hosts"
import { shellPreferences } from "./shell/preferences"
import { BootFailedScreen, SetupScreen } from "./shell/SetupScreen"
import { ShellSlotsProvider } from "./shell/slots-context"
import "./design-system/styles/app.css"
import "./shell/shell.css"

const container = document.getElementById("root")
if (!container) throw new Error("index.html has no #root element")
const root = createRoot(container)
shellPreferences.applyStored()

void boot().then((booted) => {
	if (booted.status === "setup") {
		root.render(<SetupScreen missing={booted.missing} />)
		return
	}
	if (booted.status === "failed") {
		root.render(<BootFailedScreen message={booted.message} />)
		return
	}
	const screen = createScreenContext()
	const shell = createShellHosts((to) => void router.navigate({ href: to }), screen)
	const runner = createAppRunner(booted.runtime, screen, shell.hosts)
	shell.bindRunner(runner)
	root.render(
		<StrictMode>
			<AppProviders runtime={booted.runtime} runner={runner} screen={screen}>
				<ShellSlotsProvider slots={slots}>
					<RouterProvider router={router} />
					<shell.View />
				</ShellSlotsProvider>
			</AppProviders>
		</StrictMode>,
	)
})
