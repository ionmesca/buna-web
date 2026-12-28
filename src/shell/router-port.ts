// What the shell's actions ask the router: where the app is, and the way out of Settings. The router
// moves its location the moment it navigates and writes the address bar a microtask later, so a handler
// reading `window.location` can act on a page the app has already left (a receipt in Ask closes it,
// then opens its meal; a close read from the address bar sent the person back to the bare page). The
// shell binds the router's own (AppShell); until then, and in unit tests, the address bar.
import type { ActionSource } from "@/actions"

interface ShellRouter {
	href(): string
	/** Back to the page Settings was opened from, as it was. */
	leaveSettings(): void
	/** Back to the page at `path` as it was left; false when it is not behind this one. Without a path,
	 *  to what this entry was opened beside. */
	backTo(path?: string): boolean
	/** Out of Cook, back to the page it was opened from; false when none is behind it. */
	leaveCook(source: ActionSource): boolean
}
let router: ShellRouter | null = null

export function bindRouter(bound: ShellRouter | null): void {
	router = bound
}

export const currentHref = () => router?.href() ?? window.location.href

/** False when no router is bound. */
export function leaveSettings(): boolean {
	router?.leaveSettings()
	return router !== null
}

/** A page's own ‹: back to where the page it names was left. False when that page was never open here
 *  (a link from outside), or no router is bound: the caller opens it. */
export const backTo = (path: string) => router?.backTo(path) ?? false

/** Out of a recipe beside its list, back to the list; out of Cook opened from there, back to the two of
 *  them. False when it was opened from anywhere else. */
export const backBeside = () => router?.backTo() ?? false

/** Out of Cook, for a moment or for good, back to the page it was opened from, as it was left. False when
 *  there is none (a link from outside): the caller opens the recipe. */
export const leaveCook = (source: ActionSource) => router?.leaveCook(source) ?? false

/** The page Settings was opened from, and where it is in the tab's history. */
export interface SettingsDoor {
	href: string
	index: number
}
const DOOR = "buna.settings-door"

/** Kept for the tab, so a reload in Settings still knows the way out. `entry` is the history entry it
 *  is kept from: read on any other (an address typed into the tab), the count of steps would be wrong. */
export function keepSettingsDoor(door: SettingsDoor | null, entry: string | undefined): void {
	try {
		sessionStorage.setItem(DOOR, JSON.stringify({ door, entry }))
	} catch {
		// Full or blocked: only a reload forgets the way.
	}
}

export function keptSettingsDoor(entry: string | undefined): SettingsDoor | null {
	try {
		const kept = JSON.parse(sessionStorage.getItem(DOOR) ?? "null")
		return entry !== undefined && kept?.entry === entry ? (kept.door as SettingsDoor | null) : null
	} catch {
		return null
	}
}
