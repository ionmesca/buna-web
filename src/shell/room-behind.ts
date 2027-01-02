// The way back from a page that every room opens (Activity and Settings, on a phone): the room it was opened
// from, as it was left. Opened from outside, Activity leads to the Library, where it lives, and Settings to
// the Plan.
import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { placeOf, ROOM_TITLE, type Room } from "./rooms"

/** The rooms a phone's bar has, and the action that goes to each. */
const DOORS: { [room in Room]?: { href: string; action: string } } & Record<
	"plan" | "library",
	{ href: string; action: string }
> = {
	plan: { href: "/plan", action: "go_plan" },
	shopping: { href: "/shopping", action: "go_shopping" },
	library: { href: "/library", action: "go_library" },
	chat: { href: "/chat", action: "open_ask" },
}

export interface RoomBehind {
	href: string
	action: string
	label: string
}

/** Pure: the nearest room in a page's trail (scroll-place.ts), or `otherwise`. */
export function roomBehind(
	trail: readonly string[] | undefined,
	otherwise: "plan" | "library" = "library",
): RoomBehind {
	for (const path of trail ?? []) {
		const { room, depth } = placeOf(path)
		const door = room && depth === 0 && DOORS[room]
		if (door) return { ...door, label: ROOM_TITLE[room] }
	}
	return { ...DOORS[otherwise], label: ROOM_TITLE[otherwise] }
}

/** Read once, as the page opens: while it is left, the address is already the next one's. */
export function useRoomBehind(otherwise?: "plan"): RoomBehind {
	const router = useRouter()
	const [room] = useState(() => roomBehind(router.latestLocation.state.trail, otherwise))
	return room
}
