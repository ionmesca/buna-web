// The demo household (./demo) for Storybook: `DemoApp` is the whole app at a path, `DemoParts` holds
// one component in the app's real providers, runner, toasts and confirm dialog. Both run on the fake
// backend with no latency, in any of the demo's scenes, and nothing here reaches a network.
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router"
import { createContext, type ReactNode, useContext, useEffect, useState } from "react"
import { AppProviders, createAppRunner, createScreenContext } from "../../src/app/providers"
import { slots } from "../../src/app/slots"
import type { Loadable } from "../../src/backend"
import type { FakeBackend } from "../../src/backend/fake"
import { createDemo, type Scene } from "../../src/backend/fake/demo"
import { setupDevice } from "../../src/domains/household/device"
import { createAppRouter } from "../../src/router"
import { createShellHosts } from "../../src/shell/hosts"
import { clearLoadTrouble } from "../../src/shell/LoadTrouble"
import { ShellSlotsProvider } from "../../src/shell/slots-context"
import { type Overlay, shellUi } from "../../src/shell/ui-store"

export interface DemoOptions {
	scene?: Scene
	/** How long each answer takes (default none; `slow` never answers while you look). */
	latencyMs?: number
	/** Changes the household before anything reads it: a refusal, a missing row, a held write. */
	arrange?(fake: FakeBackend): void
}

/** An `arrange` for a household with nothing in these tables: a room's own empty state. */
export const without =
	(...tables: string[]) =>
	({ db }: FakeBackend) => {
		for (const table of tables) for (const row of db.all(table)) db.delete(row._id)
	}

/** The app keeps a little on the device (the last screens, a cook in progress, a dismissed card).
 *  A story starts from a clean device, or it would open on what the story before it left there. */
function forgetDevice() {
	for (const storage of [localStorage, sessionStorage])
		for (const key of Object.keys(storage)) if (key.startsWith("buna.")) storage.removeItem(key)
	setupDevice.reset()
	clearLoadTrouble()
}

function createWorld(
	{ scene = "full", latencyMs, arrange }: DemoOptions,
	go: (to: string) => void,
) {
	forgetDevice()
	const { fake, runtime } = createDemo(scene, latencyMs ?? (scene === "slow" ? 600_000 : 0))
	arrange?.(fake)
	const screen = createScreenContext()
	const shell = createShellHosts(go, screen)
	const runner = createAppRunner(runtime, screen, shell.hosts)
	shell.bindRunner(runner)
	return { runtime, runner, screen, shell }
}

/** The app at `path` with its own history; `open` starts with one of the shell's overlays up. */
export function DemoApp({
	path,
	open,
	...options
}: DemoOptions & { path: string; open?: Overlay }) {
	const [{ world, router }] = useState(() => {
		const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }))
		return { router, world: createWorld(options, (to) => void router.navigate({ href: to })) }
	})
	useEffect(() => {
		// Arriving at a page closes the overlays, so this one opens once the page is drawn.
		const stop = router.subscribe("onRendered", () => {
			stop()
			if (open) shellUi.open(open, true)
		})
		return () => {
			stop()
			shellUi.reset()
		}
	}, [open, router])
	return (
		<AppProviders runtime={world.runtime} runner={world.runner} screen={world.screen}>
			<ShellSlotsProvider slots={slots}>
				<RouterProvider router={router} context={{ auth: world.runtime.auth }} />
				<world.shell.View />
			</ShellSlotsProvider>
		</AppProviders>
	)
}

const Held = createContext<ReactNode>(null)
const HeldChildren = () => useContext(Held)

/** `children` on their own, where every hook and action they use works. Links go nowhere. */
export function DemoParts({
	children,
	path = "/plan",
	...options
}: DemoOptions & { children: ReactNode; path?: string }) {
	const [{ world, router }] = useState(() => ({
		world: createWorld(options, () => {}),
		router: createRouter({
			routeTree: createRootRoute({ component: HeldChildren, notFoundComponent: HeldChildren }),
			history: createMemoryHistory({ initialEntries: [path] }),
		}),
	}))
	return (
		<AppProviders runtime={world.runtime} runner={world.runner} screen={world.screen}>
			<ShellSlotsProvider slots={slots}>
				<Held.Provider value={children}>
					<RouterProvider router={router as never} />
				</Held.Provider>
				<world.shell.View />
			</ShellSlotsProvider>
		</AppProviders>
	)
}

/** A read's answer once it is in. A read that failed fails the story, which would else show nothing. */
export function answered<T>(loaded: Loadable<T>): T | undefined {
	if (loaded.status === "error") throw new Error(`The story's read failed: ${loaded.error.message}`)
	return loaded.status === "ready" ? loaded.data : undefined
}

/** `children` with what a domain's own read hook (`load`) answers, once it has. */
export function Ready<T>({
	load,
	children,
}: {
	load(): Loadable<T>
	children(data: T): ReactNode
}) {
	const data = answered(load())
	return data === undefined ? null : children(data)
}

/** Parameters for a story whose part breaks these axe rules until its own polish. Every other rule
 *  still fails the story. */
export const knownFindings = (...rules: string[]) => ({
	a11y: { config: { rules: rules.map((id) => ({ id, enabled: false })) } },
})

/** A labelled state inside a gallery story. */
export function State({ name, children }: { name: string; children: ReactNode }) {
	return (
		<section aria-label={name} className="flex flex-col gap-sm">
			<p className="text-footnote text-label-secondary">{name}</p>
			{children}
		</section>
	)
}

export const Gallery = ({ children }: { children: ReactNode }) => (
	<div className="mx-auto flex max-w-xl flex-col gap-xxl">{children}</div>
)
