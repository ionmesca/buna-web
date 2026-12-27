// Activity (native ActivityListView, RC08 §4): what changed in the Library, grouped by day, each
// line with who (when a person, an app or Buna did it) and when, and a quiet reason when there is
// one. Only the Library's own rows: recipes, cooks and collections. A deleted collection the feed can
// still bring back carries Restore, and a change their own agent made (a self-hosted Buna) Undo. No badges, no unread state, no filters; older days load on
// Load more.
import { useRunner } from "@/actions"
import { useBackend } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { useDesktopFrame } from "@/design-system/frame"
import { READING_INSET } from "@/design-system/layout"
import { Button } from "@/design-system/primitives/button"
import { activityActor, activityDays, isLibraryActivity, relativeTime } from "../activity"
import { type ActivityPages, useActivity } from "../data"
import type { ActivityItem } from "../types"
import type { FrameComponent } from "./CollectionScreen"
import { ActivitySkeleton } from "./Skeletons"

function ActivityRow({ item, now }: { item: ActivityItem; now: number }) {
	const runner = useRunner()
	// An agent goes by the name its key was given, whatever it looks like.
	const actor = item.undo ? item.actor : activityActor(item.actor)
	// The run that deleted it, when known (it may have done more); otherwise the collection alone.
	const restore = () =>
		item.runId
			? runner.run("undo_run", { runId: item.runId }, { source: "pointer" })
			: runner.run("restore_collection", { collectionId: item.entityId }, { source: "pointer" })
	return (
		<li className="flex items-start gap-md px-lg py-md">
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<p className="text-body text-label-primary text-pretty">{item.summary}</p>
				<p className="text-subtitle text-label-secondary">
					{actor ? `${actor} · ` : null}
					{relativeTime(item.createdAt, now)}
					{item.undo === "done" ? " · Undone" : null}
				</p>
				{item.reason ? (
					<p className="pt-px text-caption text-label-secondary text-pretty">{item.reason}</p>
				) : null}
			</div>
			{item.canRestore ? (
				<Button
					variant="quiet"
					size="sm"
					className="pointer-coarse:min-h-(--touch-target)"
					aria-label={`Restore: ${item.summary}`}
					onClick={() => void restore()}
				>
					Restore
				</Button>
			) : null}
			{item.undo === "can" && item.runId ? (
				<Button
					variant="quiet"
					size="sm"
					className="pointer-coarse:min-h-(--touch-target)"
					aria-label={`Undo: ${item.summary}`}
					onClick={() => void runner.run("undo_run", { runId: item.runId }, { source: "pointer" })}
				>
					Undo
				</Button>
			) : null}
		</li>
	)
}

function LoadMore({ onLoadMore, busy }: { onLoadMore(): void; busy: boolean }) {
	return (
		<Button variant="quiet" className="self-center" disabled={busy} onClick={onLoadMore}>
			Load more
		</Button>
	)
}

function ActivityList({ activity }: { activity: ActivityPages }) {
	const { clock } = useBackend()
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
		return activity.hasMore ? (
			<EmptyState
				art="bread"
				title="Nothing to show on this page"
				message="There's older activity to load."
				action={more}
			/>
		) : (
			<EmptyState
				art="bread"
				title="No activity yet"
				message="Changes to your library show up here."
			/>
		)
	const now = clock.now()
	return (
		<div className="flex flex-col gap-xl">
			{activityDays(activity.items, now).map((day) => (
				<section
					key={day.key}
					aria-labelledby={`activity-${day.key}`}
					className="flex flex-col gap-sm"
				>
					<h2 id={`activity-${day.key}`} className="text-group-label text-label-secondary">
						{day.title}
					</h2>
					<ul className="card-surface flex flex-col divide-y divide-divider">
						{day.items.map((item) => (
							<ActivityRow key={item.id} item={item} now={now} />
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

export function ActivityScreen({
	Frame,
	back,
}: {
	Frame: FrameComponent
	/** The room it was opened from: every room opens it on a phone. */
	back: { href: string; action: string; label: string }
}) {
	const activity = useActivity(isLibraryActivity)
	return (
		// A room of its own in the desktop's sidebar; on a phone a page over the rooms, with ‹.
		<Frame title="Activity" back={useDesktopFrame() ? undefined : back}>
			<div className="px-xl pt-sm desktop:px-lg desktop:pt-lg desktop:pb-xxl">
				<div className={READING_INSET}>
					<SkeletonGate loading={activity.status === "loading"} skeleton={<ActivitySkeleton />}>
						<ActivityList activity={activity} />
					</SkeletonGate>
				</div>
			</div>
		</Frame>
	)
}
