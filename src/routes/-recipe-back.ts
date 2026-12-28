// ‹ of a recipe that is a page (a phone's): to the room its address names, or to the list it was opened
// from, as it was left.
import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { useRunAction } from "@/actions"
import { backTo } from "@/shell/router-port"

interface Door {
	label: string
	href: string
	/** None for Chat (Ask is a panel) and a collection: the link's own address is the way back. */
	action?: string
}

const ROOMS = {
	plan: { label: "Plan", href: "/plan", action: "go_plan" },
	library: { label: "Library", href: "/library", action: "go_library" },
	shopping: { label: "Shopping", href: "/shopping", action: "go_shopping" },
	activity: { label: "Activity", href: "/library/activity", action: "open_activity" },
	chat: { label: "Chat", href: "/chat" },
} satisfies Record<string, Door>

/** The page at `path`, if it is one that opens recipes. */
const listAt = (path: string): Door | undefined =>
	/^\/library\/collections\/[^/]+$/.test(path)
		? { label: "the collection", href: path }
		: Object.values(ROOMS).find(({ href }) => href === path)

export function useRecipeBack(named: "plan" | "library" | "shopping" | "chat" | "" | undefined) {
	const router = useRouter()
	// Read once, as the page opens: while it is left, the address is already the next one's.
	const [behind] = useState(() => {
		for (const path of router.latestLocation.state.trail ?? []) {
			const list = listAt(path)
			if (list) return list
		}
		return ROOMS.library
	})
	const { label, href, action }: Door = named ? ROOMS[named] : behind
	const { run } = useRunAction(action ?? "go_library")
	const open = () => void (action ? run({}) : router.navigate({ to: href }))
	return { label, href, go: () => void (backTo(href) || open()) }
}
