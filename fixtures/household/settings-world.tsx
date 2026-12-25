// A whole fake Settings world for browser tests and the shots page: the fictional household seeded
// for Settings (fixtures/household/settings.ts) on the registry's fakes plus S1's stand-ins, the
// app's real catalogue and the shell's real hosts (confirm dialog, toasts), and recorded
// navigation. `sign_out` stands in until S1's action is in the catalogue. Test and shots only.
import type { ReactNode } from "react"
import { z } from "zod"
import {
	type ActionDef,
	ActionsProvider,
	createRegistry,
	createRunner,
	defineAction,
} from "../../src/actions"
import { catalog } from "../../src/app/catalog"
import { BackendProvider, realClock } from "../../src/backend"
import {
	createFakeBackend,
	createFakeBillingLinks,
	createScriptedChat,
	sseTurn,
} from "../../src/backend/fake"
import { createFakeAuth } from "../../src/backend/fake/fakeAuth"
import { observeConnection } from "../../src/backend/query"
import type { BackendRuntime } from "../../src/backend/seams"
import { createScreenContext, ScreenContextProvider } from "../../src/context"
import { createShellHosts } from "../../src/shell/hosts"
import { shellPreferences } from "../../src/shell/preferences"
import { type HostedPlan, seedBillingStatus } from "./billing"
import { HOUSEHOLD, type MemberKey, seedHousehold } from "./index"
import { type SettingsSeedOptions, seedSettings } from "./settings"
import { settingsWorldHandlers } from "./settings-fakes"

export interface SettingsWorldOptions extends SettingsSeedOptions {
	latencyMs?: number
	/** The signed-in person never gave a name: neither sign-in nor the backend knows one. */
	nameless?: boolean
	/** What the confirm host answers without showing a dialog; unset shows the real dialog. */
	answer?: boolean
	/** Where navigation actions go (a router); recorded only when absent. */
	navigate?: (to: string) => void
	/** The household on a hosted plan (Plan shows); unset is a self-hosted Buna (it never does). */
	plan?: HostedPlan
}

const signOutStandIn = defineAction({
	name: "sign_out",
	title: "Sign out",
	description: "Use when the person wants to sign out on this device (test stand-in for S1).",
	phase: "ui",
	input: z.object({}).strict(),
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: async () => ({ default: { run: async () => ({ ok: true, summary: "Signed out" }) } }),
})

export function createSettingsWorld(options: SettingsWorldOptions = {}) {
	const fake = createFakeBackend({ handlers: settingsWorldHandlers, latencyMs: options.latencyMs })
	const seeded = seedHousehold(fake.db)
	const settings = seedSettings(fake.db, seeded, options)
	if (options.plan) seedBillingStatus(fake.db, seeded, options.plan, Date.now())
	const billing = createFakeBillingLinks({ origin: window.location.origin })
	const as: MemberKey = options.signedInAs ?? "ana"
	const person = HOUSEHOLD.members.find((member) => member.key === as) ?? HOUSEHOLD.members[0]
	if (options.nameless) fake.db.patch(seeded.userIds[as], { name: "" })
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [
				{
					email: person.email,
					password: "fixture password",
					name: options.nameless ? "" : person.name,
				},
			],
			signedInAs: person.email,
		}),
		chat: createScriptedChat((request) =>
			sseTurn(`t_${request.clientTurnId}`, request.clientTurnId, "Ok."),
		),
		billing,
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const screen = createScreenContext()
	const navigations: string[] = []
	const shell = createShellHosts((to) => {
		navigations.push(to)
		options.navigate?.(to)
	}, screen)
	const defs: readonly ActionDef[] = catalog.some((def) => def.name === "sign_out")
		? catalog
		: [...catalog, signOutStandIn]
	const runner = createRunner({
		registry: createRegistry(defs),
		client: fake.client,
		screen,
		clock: realClock,
		...shell.hosts,
		navigate: (to) => shell.hosts.navigate(to),
		...(options.answer === undefined ? {} : { confirm: async () => options.answer as boolean }),
	})
	shell.bindRunner(runner)
	function Providers({ children }: { children: ReactNode }) {
		return (
			<BackendProvider runtime={runtime}>
				<ScreenContextProvider store={screen}>
					<ActionsProvider runner={runner}>
						{children}
						<shell.View />
					</ActionsProvider>
				</ScreenContextProvider>
			</BackendProvider>
		)
	}
	/** This device's shell preferences, as the shell's actions left them (a domain can't read them). */
	const device = {
		get: () => shellPreferences.get(),
		reset: () => shellPreferences.set({ theme: "system", singleKeys: true }),
	}
	return {
		fake,
		seeded,
		settings,
		runtime,
		billing,
		screen,
		runner,
		navigations,
		device,
		Providers,
	}
}

export type SettingsWorld = ReturnType<typeof createSettingsWorld>
