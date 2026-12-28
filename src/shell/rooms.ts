// Where a path sits in the app frame (pure; no React, no router): which room it belongs to, how deep
// it is, and which + tiles that room offers. The frame, the + sheet, the nav highlight and the
// mobile push motion all read the same answer, so they cannot disagree.
import { type ActionDef, type PlusTile, plusTileIn, type Registry } from "@/actions"
import type { ScreenContextReader } from "@/context"

export type Room = "plan" | "shopping" | "library" | "activity" | "chat" | "settings"

export interface Place {
	/** The top-level place the path belongs to; null for Cook and outside the app frame (sign-in, claim). */
	room: Room | null
	/** The + sheet's room: a Read page offers the recipe's doors, not its room's. */
	plusRoom: PlusTile["room"] | null
	/** 0 for a room, 1 for a page under it (a collection, Activity, a page of Settings), 2 for one that those
	 *  lead to as well (a recipe), and so on down. */
	depth: number
	/** `frame`: sidebar or tab bar. `cook`: Cook and Done, in the page's own card on a desktop, the whole
	 *  screen on a phone. `cover`: signed in, full screen (the recipe editor, onboarding). `bare`: public pages
	 *  (sign-in, claim, join, a shared list, setup). */
	layer: "frame" | "cook" | "cover" | "bare"
	/** The place's name, for the + sheet and the page title. */
	title: string
}

export const ROOM_TITLE: Record<Room, string> = {
	plan: "Plan",
	shopping: "Shopping",
	library: "Library",
	activity: "Activity",
	chat: "Chat",
	settings: "Settings",
}

const BARE: Place = { room: null, plusRoom: null, depth: 0, layer: "bare", title: "Buna" }

function framed(room: Room, depth: number, plusRoom: Place["plusRoom"] = null): Place {
	return { room, plusRoom, depth, layer: "frame", title: ROOM_TITLE[room] }
}

/** The place for a pathname ("/library/collections/abc"). Unknown paths are bare. */
export function placeOf(pathname: string): Place {
	const parts = pathname.split("/").filter(Boolean)
	const [head, second, third] = parts
	switch (head) {
		case "plan":
			return framed("plan", 0, "plan")
		case "shopping":
			// A shared list (/shopping/<token>) is a public page, outside the frame.
			return second ? BARE : framed("shopping", 0, "shopping")
		case "library":
			// What changed, in every room: its own place in the sidebar, a deep page on a phone.
			if (second === "activity") return framed("activity", 1, "library")
			return framed("library", second ? 1 : 0, "library")
		case "recipes":
			if (second === "new" && !third)
				return { room: null, plusRoom: null, depth: 2, layer: "cover", title: "New recipe" }
			if (third === "edit")
				return { room: null, plusRoom: null, depth: 2, layer: "cover", title: "Edit recipe" }
			if (third === "cook" || third === "done")
				return { room: null, plusRoom: null, depth: 2, layer: "cook", title: "Cook" }
			return { ...framed("library", 2, "recipe"), title: "Recipe" }
		case "chat":
			return framed("chat", 0)
		case "settings":
			// Account is a page under You, and Delete account one under that.
			return framed(
				"settings",
				second === "delete-account" ? 3 : second === "account" ? 2 : second ? 1 : 0,
			)
		case "onboarding":
			// Signed in, but before the household has a frame to stand in.
			return { room: null, plusRoom: null, depth: 0, layer: "cover", title: "Welcome" }
		default:
			return BARE
	}
}

/** The page Cook was opened from, by the pages behind it (nearest first): the first with a frame of its own. */
export const underCook = (trail: readonly string[] | undefined): string | undefined =>
	trail?.find((path) => placeOf(path).layer === "frame")

/** The room to mark in the sidebar: while cooking, the one that waits under it. */
export const roomAt = (pathname: string, trail: readonly string[] | undefined): Room | null => {
	const { room, layer } = placeOf(pathname)
	const under = layer === "cook" ? underCook(trail) : undefined
	return under ? placeOf(under).room : room
}

/** The + sheet's doors for a room: actions that declare a tile there and are available, main first. */
export function plusTilesFor(
	registry: Registry,
	room: PlusTile["room"] | null,
	screen: ScreenContextReader,
): ActionDef[] {
	if (!room) return []
	return registry
		.list()
		.filter((def) => plusTileIn(def, room) && (!def.available || def.available({ screen })))
		.sort((a, b) => (plusTileIn(a, room)?.order ?? 0) - (plusTileIn(b, room)?.order ?? 0))
		.slice(0, PLUS_TILE_LIMIT)
}

export interface PlusDoor {
	def: ActionDef
	tile: PlusTile
}

/**
 * What the + sheet offers here. With a recipe open beside its list (the desktop's Library and Plan),
 * the recipe's doors come first, then the room's: the recipe is what the person is looking at.
 */
export function plusDoors(
	registry: Registry,
	room: PlusTile["room"] | null,
	screen: ScreenContextReader,
	{ reading }: { reading: boolean },
): PlusDoor[] {
	if (!room) return []
	const rooms = reading ? [...new Set<PlusTile["room"]>(["recipe", room])] : [room]
	const doors = new Map<string, PlusDoor>()
	for (const at of rooms)
		for (const def of plusTilesFor(registry, at, screen)) {
			const tile = plusTileIn(def, at)
			if (tile && !doors.has(def.name)) doors.set(def.name, { def, tile })
		}
	return [...doors.values()].slice(0, PLUS_TILE_LIMIT)
}

/** Native shows at most four doors; number keys 1 to 4 pick them. */
export const PLUS_TILE_LIMIT = 4
