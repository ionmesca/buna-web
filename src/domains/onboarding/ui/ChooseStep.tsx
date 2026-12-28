// Twelve dishes on one table: everything that sounds good is tapped. The first three become dinner, and
// all of them say what this household likes. What the agent already planned with them comes first, and
// is chosen already.
import type { CSSProperties } from "react"
import { useState } from "react"
import type { Loadable } from "@/backend"
import { cn } from "@/design-system/cn"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { formatDuration } from "@/lib/duration"
import type { Board, BoardDish } from "../data"
import { AgentLogo } from "./AgentLogo"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"

const TABLE = "grid grid-cols-2 gap-x-sm gap-y-xl pt-xl desktop:grid-cols-4 split:grid-cols-6"

function Picture({ dish }: { dish: BoardDish }) {
	const [broken, setBroken] = useState<readonly string[]>([])
	const src = [dish.cutoutUrl, dish.imageUrl].find((each) => each && !broken.includes(each))
	if (!src)
		return (
			<span className="grid size-full place-items-center rounded-full bg-surface text-label-secondary">
				<Icon name="forkKnife" size="hero" />
			</span>
		)
	return (
		<img
			src={src}
			alt=""
			decoding="async"
			draggable={false}
			onError={() => setBroken([...broken, src])}
			className={cn(
				"ob-dish size-full drop-shadow-[0_10px_10px_rgb(0_0_0/.14)]",
				src === dish.cutoutUrl ? "object-contain" : "rounded-full object-cover",
			)}
		/>
	)
}

function Dish({
	dish,
	index,
	chosen,
	onTap,
}: {
	dish: BoardDish
	index: number
	chosen: boolean
	onTap: () => void
}) {
	const time = dish.minutes ? formatDuration(dish.minutes) : null
	return (
		<button
			type="button"
			aria-pressed={chosen}
			onClick={onTap}
			style={{ "--i": index } as CSSProperties}
			className="ob-rise group flex w-full flex-col items-center rounded-panel pb-xs text-center outline-offset-2"
		>
			<span className="relative mb-sm block aspect-square w-full max-w-40 p-sm">
				<Picture dish={dish} />
				<span className="ob-check absolute top-sm right-sm grid size-9 place-items-center rounded-full bg-action-affirmative text-ink-on-solid ring-3 ring-background">
					<Icon name="check" size="md" />
				</span>
			</span>
			<span className="text-balance px-xs text-row-title text-label-primary">{dish.title}</span>
			{dish.plannedBy ? (
				<span className="mt-0.5 flex items-center gap-xs text-subtitle text-label-secondary">
					<AgentLogo agent={dish.plannedBy.key} name={dish.plannedBy.name} size={18} />
					You planned it
				</span>
			) : time ? (
				<span className="mt-0.5 text-subtitle text-label-secondary">{time}</span>
			) : null}
		</button>
	)
}

const Waiting = () => (
	<div className={TABLE} aria-hidden="true">
		{Array.from({ length: 12 }, (_, index) => (
			// biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
			<div key={index} className="flex flex-col items-center gap-sm">
				<SkeletonBlock className="aspect-square w-full max-w-36 rounded-full" />
				<SkeletonBlock className="h-md w-3/5" />
			</div>
		))}
	</div>
)

/** What somebody can't eat, but the dishes can't be searched for. */
const Unchecked = ({ foods }: { foods: readonly string[] }) =>
	foods.length > 0 ? (
		<p className="pt-sm text-row-title text-warning-ink desktop:text-center">
			Check yourself: {foods.join(", ")}
		</p>
	) : null

export function ChooseStep({
	board,
	chosen,
	onChosen,
	onPlan,
	onChooseForMe,
	onLeave,
	busy,
	onBack,
	error,
}: {
	board: Loadable<Board>
	chosen: readonly string[]
	onChosen: (keys: string[]) => void
	onPlan: () => void
	onChooseForMe: () => void
	/** On to the app: there is nothing to choose from, or it can't be planned now. */
	onLeave: () => void
	busy: boolean
	onBack?: () => void
	error: string | null
}) {
	const { dishes, unchecked } =
		board.status === "ready" ? board.data : { dishes: [], unchecked: [] }
	const nothing = board.status !== "loading" && dishes.length === 0
	const tap = (key: string) =>
		onChosen(chosen.includes(key) ? chosen.filter((each) => each !== key) : [...chosen, key])
	return (
		<Frame
			wide
			title="What would you all eat?"
			sub={nothing ? undefined : "Tap everything that sounds good"}
			onBack={onBack}
			aside={
				dishes.length > 0 ? (
					<QuietButton onClick={onChooseForMe} disabled={busy}>
						Choose for me
					</QuietButton>
				) : undefined
			}
			waiting={!nothing && chosen.length === 0 && !error}
			footer={
				<>
					<Failure>{error ?? (board.status === "error" ? board.error.message : null)}</Failure>
					{board.status === "error" ? (
						<MainButton onClick={board.retry}>Retry</MainButton>
					) : nothing ? (
						<MainButton onClick={onLeave}>See your plan</MainButton>
					) : (
						<MainButton onClick={onPlan} disabled={busy || chosen.length === 0}>
							Plan with these
						</MainButton>
					)}
					{error || board.status === "error" ? (
						<QuietButton onClick={onLeave} disabled={busy}>
							Skip for now
						</QuietButton>
					) : null}
				</>
			}
		>
			{board.status === "loading" ? <Waiting /> : null}
			{dishes.length > 0 ? <Unchecked foods={unchecked} /> : null}
			<ul className={TABLE}>
				{dishes.map((dish, index) => (
					<li key={dish.key}>
						<Dish
							dish={dish}
							index={index}
							chosen={chosen.includes(dish.key)}
							onTap={() => tap(dish.key)}
						/>
					</li>
				))}
			</ul>
		</Frame>
	)
}
