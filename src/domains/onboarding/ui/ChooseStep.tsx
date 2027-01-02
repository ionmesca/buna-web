// Twelve dishes on one table: everything that sounds good is tapped. The first three become dinner, and
// all of them say what this household likes. What the agent already planned with them comes first, and
// is chosen already, unless somebody here can't eat it. What no dish here stands for is typed under them.
import type { CSSProperties } from "react"
import { useState } from "react"
import type { Loadable } from "@/backend"
import type { ConnectedToken } from "@/backend/schemas/settings"
import { cn } from "@/design-system/cn"
import { AgentTile } from "@/design-system/components/AgentTile"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import { usePicture } from "@/design-system/components/use-picture"
import { Icon } from "@/design-system/icons/Icon"
import { formatDuration } from "@/lib/duration"
import { logoByName } from "../connected"
import type { Board, BoardDish } from "../data"
import { clashText } from "../rules"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { type Habit, Habits } from "./Habits"
import type { SaveTyped } from "./SomethingElse"

/** The household's connected agents; null while they can't be read. */
type Connections = readonly ConnectedToken[] | null

const TABLE = "grid grid-cols-2 gap-x-sm gap-y-xl pt-xl desktop:grid-cols-4 split:grid-cols-6"

function Picture({ dish }: { dish: BoardDish }) {
	const picture = usePicture(dish)
	if (!picture)
		return (
			<span className="grid size-full place-items-center rounded-full bg-surface text-label-secondary">
				<Icon name="forkKnife" size="hero" />
			</span>
		)
	return (
		<img
			src={picture.src}
			alt=""
			decoding="async"
			draggable={false}
			onError={picture.onError}
			className={cn(
				"ob-dish size-full drop-shadow-[0_10px_10px_rgb(0_0_0/.14)]",
				picture.isCutout ? "object-contain" : "rounded-full object-cover",
			)}
		/>
	)
}

const TILE = 18

/** The agent a dish comes from, known only by what it calls itself. */
function From({ name, connections }: { name: string; connections: Connections }) {
	// Which picture it has isn't known yet: its room is kept.
	if (!connections) return <span style={{ width: TILE, height: TILE }} />
	return <AgentTile mark={logoByName(name, connections)} name={name} size={TILE} />
}

function Dish({
	dish,
	connections,
	index,
	chosen,
	onTap,
}: {
	dish: BoardDish
	connections: Connections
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
			{dish.clashes.length > 0 ? (
				<span className="mt-0.5 text-balance break-words px-xs text-subtitle-strong text-warning-ink">
					<Icon name="warning" active label="Allergy" className="mr-xs inline align-[-0.15em]" />
					{clashText(dish.clashes)}
				</span>
			) : dish.plannedBy ? (
				<span className="mt-0.5 flex items-center gap-xs text-subtitle text-label-secondary">
					<From name={dish.plannedBy.name} connections={connections} />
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

interface ChooseStepProps {
	board: Loadable<Board>
	connections: Connections
	chosen: readonly string[]
	onChosen: (keys: string[]) => void
	onPlan: () => void
	onChooseForMe: () => void
	/** What they like that none of these dishes stands for. */
	likes: readonly Habit[]
	onKeep: (key: string, keep: boolean) => void
	/** Something else they like, in their own words. */
	onLike: SaveTyped
	/** On to the app: there is nothing to choose from, or it can't be planned now. */
	onLeave: () => void
	busy: boolean
	onBack?: () => void
	error: string | null
}

/** The way on: plan the chosen dishes, or let Buna choose by what was typed. */
function Ways({
	board,
	chosen,
	onPlan,
	onChooseForMe,
	onLeave,
	busy,
	error,
	byTaste,
}: ChooseStepProps & { byTaste: boolean }) {
	const failed = board.status === "error"
	const nothing = board.status === "ready" && board.data.dishes.length === 0
	return (
		<>
			<Failure>{error ?? (failed ? board.error.message : null)}</Failure>
			{failed ? (
				<MainButton onClick={board.retry}>Retry</MainButton>
			) : nothing ? (
				<MainButton onClick={onLeave}>See your plan</MainButton>
			) : byTaste ? (
				<MainButton onClick={onChooseForMe} disabled={busy}>
					Choose for me
				</MainButton>
			) : (
				<MainButton onClick={onPlan} disabled={busy || chosen.length === 0}>
					Plan with these
				</MainButton>
			)}
			{error || failed ? (
				<QuietButton onClick={onLeave} disabled={busy}>
					Skip for now
				</QuietButton>
			) : null}
		</>
	)
}

export function ChooseStep(props: ChooseStepProps) {
	const {
		board,
		connections,
		chosen,
		onChosen,
		onChooseForMe,
		likes,
		onKeep,
		onLike,
		busy,
		error,
	} = props
	/** Something was typed here: without a dish, Buna chooses by it. */
	const [typed, setTyped] = useState(false)
	const { dishes, unchecked } =
		board.status === "ready" ? board.data : { dishes: [], unchecked: [] }
	const nothing = board.status !== "loading" && dishes.length === 0
	const tap = (key: string) =>
		onChosen(chosen.includes(key) ? chosen.filter((each) => each !== key) : [...chosen, key])
	const add: SaveTyped = async (text) => {
		const refused = await onLike(text)
		if (!refused) setTyped(true)
		return refused
	}
	const byTaste = typed && chosen.length === 0
	return (
		<Frame
			wide
			title="What would you all eat?"
			sub={nothing ? undefined : "Tap everything that sounds good"}
			onBack={props.onBack}
			aside={
				dishes.length > 0 && !byTaste ? (
					<QuietButton onClick={onChooseForMe} disabled={busy}>
						Choose for me
					</QuietButton>
				) : undefined
			}
			waiting={!nothing && chosen.length === 0 && !typed && !error}
			footer={<Ways {...props} byTaste={byTaste} />}
		>
			{board.status === "loading" ? <Waiting /> : null}
			{dishes.length > 0 ? <Unchecked foods={unchecked} /> : null}
			<ul className={TABLE}>
				{dishes.map((dish, index) => (
					<li key={dish.key}>
						<Dish
							dish={dish}
							connections={connections}
							index={index}
							chosen={chosen.includes(dish.key)}
							onTap={() => tap(dish.key)}
						/>
					</li>
				))}
			</ul>
			{dishes.length > 0 ? (
				<Habits
					bare
					title="You like"
					habits={likes}
					onKeep={onKeep}
					onAdd={add}
					placeholder="Sushi"
				/>
			) : null}
		</Frame>
	)
}
