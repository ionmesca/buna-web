// Activity's read, a page at a time (S5). Apart from the Library's: the app's first load has those.
import { useCallback, useEffect, useRef } from "react"
import { api, type Paged, type PagedSpec, useKeptPages } from "@/backend"
import { activityEventSchema, activityPageSchema } from "@/backend/schemas/activity"
import { logoOf } from "@/lib/agent-sites"
import { type ActivityTab, inTab } from "./activity"
import type { ActivityEvent } from "./types"

const present = <T>(value: T | null | undefined): T | undefined => value ?? undefined

/** A page of what happened. An event of another shape, or of a kind this app doesn't know, is dropped. */
export function readActivityPage(raw: unknown): { items: ActivityEvent[]; cursor: string | null } {
	const page = activityPageSchema.parse(raw)
	const items = page.items.flatMap((value): ActivityEvent[] => {
		const parsed = activityEventSchema.safeParse(value)
		if (!parsed.success) return []
		const { id, at, who, what, count, names, undo, ...event } = parsed.data
		return [
			{
				...{ id, at, what, count, names },
				who: {
					kind: who.kind,
					name: present(who.name),
					userId: present(who.userId),
					mark: who.kind === "app" ? logoOf(who) : undefined,
				},
				dishes: event.dishes.map(({ recipeId, title, thumbUrl, imageUrl }) => ({
					recipeId: present(recipeId),
					title,
					picture: thumbUrl || imageUrl || undefined,
				})),
				collection: present(event.collection),
				mealType: present(event.mealType),
				date: present(event.date),
				was: present(event.was),
				reason: event.reason?.trim() || undefined,
				undo: undo ? { runId: undo.runId, state: undo.state } : undefined,
			},
		]
	})
	return { items, cursor: page.hasMore ? (page.cursor ?? null) : null }
}

const activityPages: PagedSpec<ActivityEvent> = {
	ref: api.activityEvents.list,
	args: (cursor) => (cursor ? { cursor } : {}),
	page: readActivityPage,
	id: (item) => item.id,
}

export type ActivityPages = Paged<ActivityEvent> & { loadMore(): void }

/** Pages the list skips on its own while a page adds no row (native: three). */
const EMPTY_PAGE_HOPS = 3

/**
 * What happened in the household, newest first, or only what `tab` shows; later pages load when the
 * person asks (Load more). A page that adds no line (unreadable, or of the other tab) advances on its
 * own, at most three times a turn, so "No activity yet" is never shown over older history and Load
 * more never looks like it did nothing (native ActivityStore).
 */
export function useActivity(tab: ActivityTab | undefined): ActivityPages {
	const raw = useKeptPages(activityPages)
	const pages =
		raw.status === "ready" ? { ...raw, items: raw.items.filter((event) => inTab(event, tab)) } : raw
	const shown = pages.status === "ready" ? pages.items.length : 0
	// How many lines showed when the latest page was asked for; a page that adds none is skipped.
	const askedAt = useRef<number | null>(null)
	const hops = useRef(0)
	// biome-ignore lint/correctness/useExhaustiveDependencies: another tab starts its own turn.
	useEffect(() => {
		askedAt.current = null
		hops.current = 0
	}, [tab])
	const { loadMore } = raw
	const stalled =
		pages.status === "ready" &&
		pages.hasMore &&
		!pages.loadingMore &&
		!pages.moreError &&
		(shown === 0 || askedAt.current === shown)
	useEffect(() => {
		if (!stalled || hops.current >= EMPTY_PAGE_HOPS) return
		hops.current += 1
		askedAt.current = shown
		loadMore()
	}, [stalled, shown, loadMore])
	const more = useCallback(() => {
		hops.current = 0
		askedAt.current = shown
		loadMore()
	}, [shown, loadMore])
	return { ...pages, loadMore: more }
}
