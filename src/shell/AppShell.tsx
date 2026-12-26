// The app frame (ADR 0014). Public pages render bare; everything else passes S1's SessionGate,
// then gets the desktop frame (sidebar, main column, Ask panel) or the phone frame (pinned titles,
// floating tab capsule with the detached +; Ask is its Chat room). The one shortcut listener is
// installed here while a signed-in page is up, and leaving a page closes the + sheet (native).
import "./shell.css"
import { useLocation, useMatches, useRouter } from "@tanstack/react-router"
import { type ReactNode, useEffect, useMemo } from "react"
import { beforeEscape, installShortcuts, shortcutTable, useRunner } from "@/actions"
import { useAssistant } from "@/backend"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { AskPanel } from "./AskHost"
import { AFTER_PAINT, CommandPalette, NameTips, ShortcutsSheet } from "./after-paint"
import { useAskOpen } from "./ask-state"
import { Cards, TableHome, UnderTheCards } from "./cards"
import { useIdlePreload } from "./deferred"
import { currentFrame, useFrame } from "./frame"
import { KeptScreens, KeptSlot } from "./kept"
import { couldNotOpen, LoadTrouble } from "./LoadTrouble"
import { noteNavigationSource } from "./nav-motion"
import { shellPreferences } from "./preferences"
import { ReconnectPill } from "./ReconnectPill"
import { type Place, placeOf } from "./rooms"
import { bindRouter, keepSettingsDoor, keptSettingsDoor } from "./router-port"
import { Sidebar } from "./Sidebar"
import { backThrough } from "./scroll-place"
import { useShellSlots } from "./slots-context"
import { TabCapsule } from "./TabCapsule"
import { shellUi, useShellUi, voiceHostProps } from "./ui-store"

const GLOBAL: ReadonlySet<string> = new Set(["global"])

function useShortcuts(on: boolean) {
	const runner = useRunner()
	const screen = useScreenContextStore()
	useEffect(() => {
		if (!on) return
		return installShortcuts(window, {
			table: shortcutTable(runner.registry),
			// While the palette is up a letter is a search, even in the instant before its field
			// takes focus (a fast "⌘K lib" must not leave for Library on the "l").
			enabled: () => shellPreferences.get().singleKeys && !shellUi.get().palette,
			desktop: () => currentFrame() === "desktop",
			activeScopes: () => GLOBAL,
			// A key two actions share goes to the one that applies on this screen (C is Cook on an
			// open recipe, + everywhere else), read live from the screen context.
			available: (name) => runner.registry.get(name)?.available?.({ screen }) ?? true,
			run: (name) => void runner.run(name, {}, { source: "keyboard" }),
		})
	}, [on, runner, screen])
}

/** Ask is the Chat room on a phone: a link that asks for the panel (`?ask=1`), or a window that
 *  shrinks with it open, goes there. In place, so Back still leads to the page before. */
function useAskAsRoom() {
	const wanted = useAskOpen()
	const assistant = useAssistant()
	const askOpen = wanted && assistant
	const router = useRouter()
	useEffect(() => {
		if (askOpen) void router.navigate({ to: "/chat", replace: true })
	}, [askOpen, router])
}

/** Without the assistant, Plan ahead copies a prompt instead (./plan-ahead), loaded ahead of the
 *  press: a browser lets a page write the clipboard only right after a click, which a fetch would
 *  outlast. */
function usePlanAheadCopy() {
	const assistant = useAssistant()
	useEffect(() => {
		if (!assistant) void import("./plan-ahead")
	}, [assistant])
}

/** The pages one press away. Their code is here before the press: without it the router clears the
 *  page being left while it loads, and the slide starts from an empty screen. */
const NEXT_PAGES = ["/plan", "/shopping/", "/library/", "/recipes/$recipeId/"] as const

function useNextPages() {
	const router = useRouter()
	const parts = useMemo(
		() =>
			NEXT_PAGES.map((id) => ({
				preload: async () => void (await router.loadRouteChunk(router.routesById[id])),
			})),
		[router],
	)
	useIdlePreload(parts)
}

function PhoneBar({ place }: { place: Place }) {
	useAskAsRoom()
	return <TabCapsule deep={place.depth > 0} away={place.room === "settings"} />
}

/** Without the assistant there is no Ask: a link that asks for the panel opens only the page. */
function AskBeside() {
	const open = useAskOpen()
	const assistant = useAssistant()
	return assistant ? <AskPanel open={open} /> : null
}

const PHONE =
	"min-h-dvh bg-background pb-[calc(var(--chrome-footprint,calc(var(--chrome-height)+var(--chrome-bottom-inset)))+var(--chrome-rest-breath)+env(safe-area-inset-bottom))]"

const DESKTOP = "flex h-dvh overflow-clip bg-bg-shell pr-[env(safe-area-inset-right)]"

/** One frame in two shapes. The page has the same place in both, so a window that crosses 700 px (a
 *  phone turned on its side) keeps the page as it is, with what is open on it and typed in it. */
function Framed({ children, place, path }: { children: ReactNode; place: Place; path: string }) {
	const desktop = useFrame() === "desktop"
	usePlanAheadCopy()
	useNextPages()
	// Settings is a page over the rooms (native's full-screen cover): no bar, so no room kept for one.
	const away = !desktop && place.room === "settings"
	return (
		<div
			data-shell={desktop ? "desktop" : "mobile"}
			data-chrome={away ? "away" : undefined}
			className={desktop ? DESKTOP : PHONE}
		>
			{desktop ? <Sidebar /> : null}
			<div className={desktop ? "flex min-w-0 flex-1 flex-col pt-sm pr-sm" : "contents"}>
				<Cards desktop={desktop} ask={desktop ? <AskBeside /> : null}>
					<main
						id="main"
						className={cn(
							"@container/main flex flex-col",
							desktop && "relative min-w-0 flex-1 overflow-y-auto",
						)}
					>
						{children}
						<KeptSlot />
					</main>
					{desktop ? <ScrollBar className="top-(--header-height)" /> : null}
				</Cards>
				{desktop ? <UnderTheCards pathname={path} /> : <PhoneBar place={place} />}
			</div>
		</div>
	)
}

const closePalette = couldNotOpen(() => shellUi.close("palette"))
const closeShortcuts = couldNotOpen(() => shellUi.close("shortcuts"))

/** The palette and the Shortcuts sheet load after first paint (after-paint.ts): when idle, or on
 *  their first open, whichever comes first. One that cannot load says so (LoadTrouble). */
function Overlays() {
	const ui = useShellUi()
	useIdlePreload(AFTER_PAINT[useFrame()])
	return (
		<>
			<CommandPalette when={ui.palette} onLoadError={closePalette} />
			<ShortcutsSheet when={ui.shortcuts} onLoadError={closeShortcuts} />
			<NameTips beforeEscape={beforeEscape} />
			<ReconnectPill />
			<LoadTrouble />
		</>
	)
}

/** Chat's scope keeper (S8), once: Chat follows the signed-in person and their household. */
function ChatScopeKeeper() {
	const { ChatScope } = useShellSlots()
	return ChatScope ? <ChatScope /> : null
}

/** Voice's host (S9), once, told what is on screen. */
function Voice() {
	const { VoiceHost } = useShellSlots()
	const ui = useShellUi()
	if (!VoiceHost) return null
	return <VoiceHost {...voiceHostProps(ui)} />
}

/** What the shell's actions ask the router (router-port.ts): where it is (it moves at once; the
 *  address bar follows a microtask later), and the way back to the page Settings was opened from. */
function useRouterForActions() {
	const router = useRouter()
	useEffect(() => {
		const { history } = router
		const back = backThrough(router)
		let door = keptSettingsDoor(history.location.state.__TSR_key)
		const note = () => {
			const { href, pathname, state } = history.location
			const { layer, room: at } = placeOf(pathname)
			if (layer === "frame" && at !== "settings") door = { href, index: state.__TSR_index }
			keepSettingsDoor(door, state.__TSR_key)
		}
		note()
		const unsubscribe = history.subscribe(note)
		bindRouter({
			href: () => new URL(history.location.href, window.location.origin).href,
			leaveSettings: () => {
				const steps = door ? history.location.state.__TSR_index - door.index : 0
				// The entry itself, so Back from there does not lead into Settings again.
				if (steps > 0) history.go(-steps)
				else history.replace(door?.href ?? "/plan")
			},
			backTo: (path) => {
				const goes = back(path)
				if (goes) noteNavigationSource("pointer")
				return goes
			},
		})
		return () => {
			unsubscribe()
			bindRouter(null)
		}
	}, [router])
}

export function AppShell({ children }: { children: ReactNode }) {
	const pathname = useLocation({ select: (location) => location.pathname })
	// The frame follows the page on screen. The router's location moves the moment a navigation
	// starts, while the page it leaves stays drawn until the next one is ready; framing by it would
	// draw the leaving page again in the other layer (Cook inside the frame), and a page that writes
	// its address on arrival would undo the navigation.
	const drawn = useMatches({ select: (matches) => matches.at(-1)?.pathname ?? pathname })
	const place = placeOf(drawn)
	const { SessionGate } = useShellSlots()
	useRouterForActions()
	useShortcuts(place.layer !== "bare")
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the + sheet and the palette
	useEffect(() => shellUi.closeAll(), [pathname])
	if (place.layer === "bare") return children
	// One gate for covers and framed pages, so what sits beside the page (the overlays, Voice's
	// host and its call) stays mounted when Cook opens from a Read page and when it closes. The kept
	// screens (kept.tsx) live above the frame too, so a trip through Cook or a new frame keeps them.
	return (
		<SessionGate>
			<TableHome>
				<KeptScreens>
					{place.layer === "cover" ? (
						children
					) : (
						<Framed place={place} path={drawn}>
							{children}
						</Framed>
					)}
				</KeptScreens>
			</TableHome>
			<Overlays />
			<ChatScopeKeeper />
			<Voice />
		</SessionGate>
	)
}
