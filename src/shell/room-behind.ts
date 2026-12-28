// The way back from a page that every room opens (Activity, on a phone): the room it was opened from, as
// it was left. Opened from outside, the Library, where it lives.
import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { placeOf, ROOM_TITLE, type Room } from "./rooms"

/** The rooms a phone's bar has, and the action that goes to each. */
const DOORS: Partial<Record<Room, { href: string; action: string }>> = {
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

/** Pure: the nearest room in a page's trail (scroll-place.ts), or the Library. */
export function roomBehind(trail: readonly string[] | undefined): RoomBehind {
	for (const path of trail ?? []) {
		const { room, depth } = placeOf(path)
		const door = room && depth === 0 && DOORS[room]
		if (door) return { ...door, label: ROOM_TITLE[room] }
	}
	return { href: "/library", action: "go_library", label: ROOM_TITLE.library }
}

/** Read once, as the page opens: while it is left, the address is already the next one's. */
export function useRoomBehind(): RoomBehind {
	const router = useRouter()
	const [room] = useState(() => roomBehind(router.latestLocation.state.trail))
	return room
}
