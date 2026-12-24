// Activity (native ActivityListView, RC08 §4): what changed in the Library, grouped by day, each
// line with who (when a person, an app or Buna did it) and when, and a quiet reason when there is
// one. Only the Library's own rows: recipes, cooks and collections. A deleted collection the feed can
// still bring back carries Restore. No badges, no unread state, no filters; older days load on
// Load more.
import { useRunner } from "@/actions"
import { useBackend } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { activityActor, activityDays, isLibraryActivity, relativeTime } from "../activity"
import { type ActivityPages, useActivity } from "../data"
import type { ActivityItem } from "../types"
import type { FrameComponent } from "./CollectionScreen"

const BACK = { href: "/library", action: "go_library", label: "Library" }

function ActivityRow({ item, now }: { item: ActivityItem; now: number }) {
	const runner = useRunner()
	const actor = activityActor(item.actor)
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
				icon="warning"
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
				art="notepad"
				title="Nothing to show on this page"
				message="There's older activity to load."
				action={more}
			/>
		) : (
			<EmptyState
				art="notepad"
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
					<h2 id={`activity-${day.key}`} className="px-0.5 text-group-label text-label-secondary">
						{day.title}
					</h2>
					<ul className="flex flex-col divide-y divide-divider rounded-card bg-card shadow-hairline">
						{day.items.map((item) => (
							<ActivityRow key={item.id} item={item} now={now} />
						))}
					</ul>
				</section>
			))}
			{activity.moreError ? (
				<p role="alert" className="px-0.5 text-subtitle text-label-secondary">
					Couldn't load older activity.
				</p>
			) : null}
			{more}
		</div>
	)
}

export function ActivityScreen({ Frame }: { Frame: FrameComponent }) {
	const activity = useActivity(isLibraryActivity)
	return (
		<Frame title="Activity" back={BACK}>
			<div className="px-lg pb-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--spacing-xl))] desktop:max-w-3xl desktop:pt-lg desktop:pb-xxl">
				<SkeletonGate
					loading={activity.status === "loading"}
					skeleton={
						<div className="flex flex-col gap-sm">
							<SkeletonRow />
							<SkeletonRow />
							<SkeletonRow />
						</div>
					}
				>
					<ActivityList activity={activity} />
				</SkeletonGate>
			</div>
		</Frame>
	)
}
