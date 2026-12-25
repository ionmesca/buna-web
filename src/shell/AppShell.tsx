// The app frame (ADR 0014). Public pages render bare; everything else passes S1's SessionGate,
// then gets the desktop frame (sidebar, main column, Ask panel) or the phone frame (large titles,
// floating tab capsule with the detached +, Ask sheet). The one shortcut listener is installed here
// while a signed-in page is up, and leaving a page closes the + sheet (native).
import { useLocation, useMatches, useRouter } from "@tanstack/react-router"
import { type ReactNode, useEffect } from "react"
import { installShortcuts, shortcutTable, useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { AskPanel, useClose } from "./AskHost"
import { bindCurrentHref } from "./actions"
import { AFTER_PAINT, AskSheet, CommandPalette, ShortcutsSheet } from "./after-paint"
import { useAskOpen } from "./ask-state"
import { useIdlePreload } from "./deferred"
import { currentFrame, useFrame } from "./frame"
import { KeptScreens, KeptSlot } from "./kept"
import { couldNotOpen, LoadTrouble } from "./LoadTrouble"
import { shellPreferences } from "./preferences"
import { ReconnectPill } from "./ReconnectPill"
import { placeOf } from "./rooms"
import { Sidebar } from "./Sidebar"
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

function DesktopFrame({ children }: { children: ReactNode }) {
	const askOpen = useAskOpen()
	return (
		<div data-shell="desktop" className="flex h-dvh overflow-clip bg-background">
			<Sidebar />
			<main id="main" className="@container/main flex min-w-0 flex-1 flex-col overflow-y-auto">
				{children}
				<KeptSlot />
			</main>
			{askOpen ? <AskPanel /> : null}
		</div>
	)
}

function MobileFrame({ children, deep }: { children: ReactNode; deep: boolean }) {
	const askOpen = useAskOpen()
	const closeAsk = useClose()
	return (
		<div
			data-shell="mobile"
			className="min-h-dvh bg-background pb-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--chrome-rest-breath)+env(safe-area-inset-bottom))]"
		>
			<main id="main" className="@container/main flex flex-col [view-transition-name:page]">
				{children}
				<KeptSlot />
			</main>
			<TabCapsule deep={deep} />
			<AskSheet when={askOpen} onLoadError={couldNotOpen(closeAsk)} open={askOpen} />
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

/** The shell's actions read where the router is (it moves at once), not the address bar it writes a
 *  microtask later (src/shell/actions.ts `currentHref`). */
function useRouterHref() {
	const router = useRouter()
	useEffect(() => {
		bindCurrentHref(() => new URL(router.history.location.href, window.location.origin).href)
		return () => bindCurrentHref(null)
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
	const frame = useFrame()
	const { SessionGate } = useShellSlots()
	useRouterHref()
	useShortcuts(place.layer !== "bare")
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the + sheet and the palette
	useEffect(() => shellUi.closeAll(), [pathname])
	if (place.layer === "bare") return children
	// One gate for covers and framed pages, so what sits beside the page (the overlays, Voice's
	// host and its call) stays mounted when Cook opens from a Read page and when it closes. The kept
	// screens (kept.tsx) live above the frame too, so a trip through Cook or a new frame keeps them.
	return (
		<SessionGate>
			<KeptScreens>
				{place.layer === "cover" ? (
					children
				) : frame === "desktop" ? (
					<DesktopFrame>{children}</DesktopFrame>
				) : (
					<MobileFrame deep={place.depth > 0}>{children}</MobileFrame>
				)}
			</KeptScreens>
			<Overlays />
			<ChatScopeKeeper />
			<Voice />
		</SessionGate>
	)
}
