// Activity: what the people and the agents of the household did, grouped by day, newest first (../activity.ts,
// ../activity-words.ts). The tabs narrow it to one of the two; older days load on Load more. No badges and
// no unread state: nothing here waits for anyone.
import { useBackend } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { useDesktopFrame } from "@/design-system/frame"
import { READING_INSET } from "@/design-system/layout"
import { Button } from "@/design-system/primitives/button"
import { dayOf } from "@/lib/days"
import { type ActivityTab, activityDays } from "../activity"
import { type ActivityPages, useActivity } from "../activity-data"
import { useActivityPeople } from "../activity-people"
import { ActivityRow } from "./ActivityRow"
import type { FrameComponent } from "./CollectionScreen"
import { HEADING, ROWS } from "./layout"
import type { Beside } from "./RecipeGrid"
import { ActivitySkeleton } from "./Skeletons"

const TABS: { value: ActivityTab | "all"; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "people", label: "People" },
	{ value: "agents", label: "Agents" },
]

function ActivityTabs({
	tab,
	onTab,
	room,
}: Pick<ActivityScreenProps, "tab" | "onTab"> & { room?: boolean }) {
	return (
		<SegmentedTabs
			variant={room ? "room" : "tabs"}
			items={TABS}
			value={tab ?? "all"}
			onValueChange={(next) => onTab(next === "all" ? undefined : next)}
			aria-label="Activity views"
		/>
	)
}

function LoadMore({ onLoadMore, busy }: { onLoadMore(): void; busy: boolean }) {
	return (
		<Button
			variant="quiet"
			className="self-center aria-disabled:opacity-40"
			// Not `disabled`, which takes the focus off it.
			aria-disabled={busy || undefined}
			onClick={() => busy || onLoadMore()}
		>
			Load more
		</Button>
	)
}

const NOTHING = {
	all: "No activity yet",
	people: "Nothing from people yet",
	agents: "Nothing from agents yet",
}

function ActivityList({
	activity,
	tab,
	beside,
}: Pick<ActivityScreenProps, "tab" | "beside"> & { activity: ActivityPages }) {
	const { clock } = useBackend()
	const people = useActivityPeople()
	if (activity.status === "error")
		return (
			<EmptyState
				art="toast"
				title="Couldn't load activity"
				message={activity.error.message}
				action={<Button onClick={activity.retry}>Retry</Button>}
			/>
		)
	if (activity.status !== "ready") return null
	const more = activity.hasMore ? (
		<LoadMore onLoadMore={activity.loadMore} busy={activity.loadingMore} />
	) : null
	if (activity.items.length === 0)
		return (
			<EmptyState
				art="bread"
				title={NOTHING[tab ?? "all"]}
				message={activity.hasMore ? "There's older activity to load." : undefined}
				action={more}
			/>
		)
	const now = clock.now()
	const today = dayOf(now)
	return (
		<div className="flex flex-col gap-xxl">
			{activityDays(activity.items, now).map(({ day, title, events }) => (
				<section key={day} aria-labelledby={`activity-${day}`} className="flex flex-col gap-sm">
					<h2 id={`activity-${day}`} className={HEADING}>
						{title}
					</h2>
					<ul className={ROWS}>
						{events.map((event) => (
							<ActivityRow key={event.id} {...{ event, people, now, today, beside }} />
						))}
					</ul>
				</section>
			))}
			{activity.moreError ? (
				<p role="alert" className="text-subtitle text-label-secondary">
					Couldn't load older activity
				</p>
			) : null}
			{more}
		</div>
	)
}

export interface ActivityScreenProps {
	Frame: FrameComponent
	/** The room it was opened from: every room opens it on a phone. */
	back: { href: string; action: string; label: string }
	/** People or agents only; none shows everything. */
	tab?: ActivityTab
	onTab(tab: ActivityTab | undefined): void
	/** On the desktop a recipe reads beside the list. */
	beside?: Beside
}

export function ActivityScreen({ Frame, back, tab, onTab, beside }: ActivityScreenProps) {
	const activity = useActivity(tab)
	const desktop = useDesktopFrame()
	return (
		// A room of its own in the desktop's sidebar; on a phone a page over the rooms, with ‹.
		<Frame
			title="Activity"
			back={desktop ? undefined : back}
			tabs={desktop ? <ActivityTabs {...{ tab, onTab }} /> : undefined}
		>
			<div className="flex flex-col gap-xl px-xl pt-sm desktop:px-lg desktop:pt-lg desktop:pb-xxl">
				{desktop ? null : <ActivityTabs room {...{ tab, onTab }} />}
				<div className={READING_INSET}>
					<SkeletonGate loading={activity.status === "loading"} skeleton={<ActivitySkeleton />}>
						<ActivityList {...{ activity, tab, beside }} />
					</SkeletonGate>
				</div>
			</div>
		</Frame>
	)
}
