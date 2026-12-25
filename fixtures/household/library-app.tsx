// A Library on the fake backend for browser tests and shots: Ana's Kitchen with its Library seeded,
// the real runner over the fake client, acknowledgements shown as toasts (Undo runs `undo_run`) and
// recorded, navigations recorded instead of routed, and confirm dialogs answered by the test.
import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { z } from "zod"
import {
	type Ack,
	ActionsProvider,
	createRegistry,
	createRunner,
	defineAction,
	type Runner,
	undoRun,
} from "../../src/actions"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "../../src/backend"
import {
	createFakeBackend,
	createScriptedChat,
	type FakeBackend,
	type FakeHandlers,
	fakeHandlers,
	sseTurn,
} from "../../src/backend/fake"
import { createFakeAuth } from "../../src/backend/fake/fakeAuth"
import { createFakeImportFiles, type FakeImportFiles } from "../../src/backend/fake/import-files"
import { observeConnection } from "../../src/backend/query"
import { createScreenContext, ScreenContextProvider } from "../../src/context"
import { createToastManager, showToast, Toaster } from "../../src/design-system/components/Toast"
import { libraryActions } from "../../src/domains/library"
import { Route as ImportsRoute } from "../../src/routes/library.imports"
import { HOUSEHOLD, type SeededHousehold, seedHousehold } from "./index"
import { type SeededLibrary, seedLibrary } from "./library"

/** S6 owns `open_recipe`; tests only need to see that a card asked for the Read page. */
const openRecipeStandIn = defineAction({
	name: "open_recipe",
	title: "Open a recipe",
	description: "Use when the person wants to read a recipe.",
	phase: "orient",
	input: z.strictObject({ recipeId: z.string().describe("The recipe.") }),
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	load: async () => ({
		default: {
			async run(ctx, input: { recipeId: string }) {
				ctx.navigate(`/recipes/${input.recipeId}`)
				return { ok: true as const, summary: "Opened" }
			},
		},
	}),
})

/** The shell's `go_library` (P1), recorded like any navigation. */
const goLibraryStandIn = defineAction({
	name: "go_library",
	title: "Library",
	description: "Use when the person wants the Library.",
	phase: "orient",
	input: z.strictObject({}),
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	load: async () => ({
		default: {
			async run(ctx) {
				ctx.navigate("/library")
				return { ok: true as const, summary: "Opened" }
			},
		},
	}),
})

export interface LibraryApp {
	fake: FakeBackend
	/** The import sheet's photo and PDF route. */
	files: FakeImportFiles
	household: SeededHousehold
	library: SeededLibrary | undefined
	runner: Runner
	acks: Ack[]
	navigations: string[]
	/** Names of the actions that asked for a confirm dialog. */
	confirms: string[]
	Providers(props: { children: ReactNode }): ReactNode
}

export interface LibraryAppOptions {
	/** Seed the Library (default true); false is a brand-new household. */
	seed?: boolean
	/** Extra plain recipes, to page past the first 48. */
	extra?: number
	/** Seed no imports. */
	noImports?: boolean
	/** Override selected functions at the existing fake-client seam. */
	handlers?: FakeHandlers
	latencyMs?: number
	/** The session as this open finds it (default: Ana, signed in). */
	session?: (auth: AuthPort) => AuthPort
	/** How the person answers a confirm dialog (default yes). */
	confirm?: boolean
}

export function createLibraryApp(options: LibraryAppOptions = {}): LibraryApp {
	const fake = createFakeBackend({
		latencyMs: options.latencyMs ?? 0,
		handlers: { ...fakeHandlers, ...options.handlers },
	})
	const household = seedHousehold(fake.db)
	const library =
		options.seed === false
			? undefined
			: seedLibrary(fake.db, household, {
					extra: options.extra,
					imports: options.noImports ? false : undefined,
				})
	const ana = HOUSEHOLD.members[0]
	const files = createFakeImportFiles(fake.db)
	const auth = createFakeAuth({
		users: [{ email: ana.email, password: "test-password", name: ana.name }],
		signedInAs: ana.email,
	})
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: options.session ? options.session(auth) : auth,
		chat: createScriptedChat((request) =>
			sseTurn(`t_${request.clientTurnId}`, request.clientTurnId, "", "Nothing was changed."),
		),
		importFiles: files,
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const acks: Ack[] = []
	const navigations: string[] = []
	const confirms: string[] = []
	const toasts = createToastManager()
	const screen = createScreenContext()
	const runner: Runner = createRunner({
		registry: createRegistry([...libraryActions, undoRun, openRecipeStandIn, goLibraryStandIn]),
		client: fake.client,
		screen,
		confirm: async (request) => {
			confirms.push(request.def.name)
			return options.confirm ?? true
		},
		navigate: (to) => navigations.push(to),
		acks: {
			show(ack) {
				acks.push(ack)
				if (ack.kind === "pending") return
				const undo = ack.undo
				showToast(
					{
						message: ack.message,
						...(undo
							? {
									actionLabel: "Undo",
									onAction: () => void runner.run(undo.name, undo.input, { source: "pointer" }),
								}
							: {}),
					},
					toasts,
				)
			},
		},
	})
	function Providers({ children }: { children: ReactNode }) {
		return (
			<BackendProvider runtime={runtime}>
				<ScreenContextProvider store={screen}>
					<ActionsProvider runner={runner}>
						<Toaster toastManager={toasts}>{children}</Toaster>
					</ActionsProvider>
				</ScreenContextProvider>
			</BackendProvider>
		)
	}
	return { fake, files, household, library, runner, acks, navigations, confirms, Providers }
}

/** Mount the real Imports route with isolated history, leaving the shell's session gate out. */
export function createLibraryImportsRouter() {
	const root = createRootRoute()
	const imports = ImportsRoute.update({
		id: "/library/imports",
		path: "/library/imports",
		getParentRoute: () => root,
	} as never)
	const history = createMemoryHistory({ initialEntries: ["/library/imports"] })
	const router = createRouter({ routeTree: root.addChildren([imports]), history })
	return { router, history }
}
