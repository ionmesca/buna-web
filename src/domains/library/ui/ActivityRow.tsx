// One line of Activity: whose it was, what they did, when, and the dishes in pictures. A dish's name or
// picture opens its recipe; a line about one dish opens it anywhere. Undo stands on what an agent did, and
// on what was deleted, for as long as the backend says it can be taken back.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AgentTile } from "@/design-system/components/AgentLogo"
import { Avatar } from "@/design-system/components/Avatar"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { Day } from "@/lib/days"
import { useFocusKept } from "@/lib/focus-kept"
import { whenLine } from "../activity"
import type { ActivityPeople } from "../activity-people"
import { activityWords, whoName } from "../activity-words"
import type { ActivityDish, ActivityEvent, ActivityWho } from "../types"
import { ActionLink, recipeHref } from "./ActionLink"
import type { Beside } from "./RecipeGrid"

/** More than this and the words say how many there were. */
const PICTURES = 4

export interface ActivityRowProps {
	event: ActivityEvent
	people: ActivityPeople
	now: number
	today: Day
	/** On the desktop a recipe reads beside the list. */
	beside?: Beside
}

/** An app goes by the first letter of what it calls itself, and Buna by the sign of Ask Buna: never the b
 *  beside its own name. */
function Face({ who, people }: { who: ActivityWho; people: ActivityPeople }) {
	if (who.kind === "app") return <AgentTile name={whoName(who, undefined)} />
	if (who.kind === "buna")
		return (
			<span className="grid size-10 shrink-0 place-items-center rounded-chip bg-card text-label-primary shadow-hairline">
				<Icon name="chat" size="sm" />
			</span>
		)
	return <Avatar name={who.name ?? ""} photo={people.photoOf(who.userId)} size={40} />
}

const opens = (recipeId: string, beside: Beside | undefined) => ({
	href: recipeHref(recipeId),
	action: "open_recipe",
	input: { recipeId },
	onOpen: beside && (() => beside.onRead(recipeId)),
	"aria-current": beside?.reading === recipeId || undefined,
	"data-opens-beside": beside && "",
})

type Pictured = ActivityDish & { recipeId: string; picture: string }
const isPictured = (dish: ActivityDish): dish is Pictured => Boolean(dish.recipeId && dish.picture)
/** Each recipe once, also one that was planned for two evenings. */
const pictured = (dishes: readonly ActivityDish[]) => [
	...new Map(dishes.filter(isPictured).map((dish) => [dish.recipeId, dish])).values(),
]

function Pictures({ dishes, beside }: { dishes: Pictured[]; beside?: Beside }) {
	return (
		<div className="flex gap-sm max-desktop:col-span-2 max-desktop:col-start-2">
			{dishes.map((dish) => (
				<ActionLink
					key={dish.recipeId}
					{...opens(dish.recipeId, beside)}
					data-tip={dish.title}
					className="press-scale rounded-row aria-[current]:outline-2 aria-[current]:outline-offset-2 aria-[current]:outline-label-primary"
				>
					<Thumb src={dish.picture} alt={dish.title} className="size-14 desktop:size-11" />
				</ActionLink>
			))}
		</div>
	)
}

function UndoButton({
	runId,
	what,
	className,
}: {
	runId: string
	what: string
	className?: string
}) {
	const { run, pending } = useRunAction("undo_run")
	return (
		<Button
			variant="ordinary"
			size="sm"
			className={cn(
				"relative z-1 aria-disabled:opacity-40 pointer-coarse:min-h-(--touch-target)",
				className,
			)}
			aria-label={`Undo: ${what}`}
			// Not `disabled`: a browser takes the focus off a disabled button, and the line then can't keep it.
			aria-disabled={pending || undefined}
			onClick={() => void (pending || run({ runId }))}
		>
			Undo
		</Button>
	)
}

export function ActivityRow({ event, people, now, today, beside }: ActivityRowProps) {
	const { before, dish, after } = activityWords(event, today)
	const who = whoName(event.who, people.me)
	const only = dish?.recipeId
	const pictures = pictured(event.dishes).slice(0, PICTURES)
	const one = only ? pictures[0] : undefined
	const quiet = [
		whenLine(event.at, now),
		event.undo?.state === "done" ? "Undone" : undefined,
		event.reason,
	]
	const kept = useFocusKept<HTMLLIElement>()
	return (
		<li
			{...kept}
			tabIndex={-1}
			className={cn(
				"relative grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-lg gap-y-md rounded-row px-xl py-md desktop:flex desktop:gap-md desktop:px-sm desktop:py-2.5",
				only && "press-row has-aria-[current]:bg-muted",
			)}
		>
			<Face who={event.who} people={people} />
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<p className="text-body text-label-primary text-pretty">
					<b className="font-semibold">{who}</b> {before}
					{dish && only ? (
						<ActionLink
							{...opens(only, beside)}
							className="after:absolute after:inset-0 after:rounded-row"
						>
							{dish.title}
						</ActionLink>
					) : (
						dish?.title
					)}
					{after}
				</p>
				<p className="text-subtitle text-label-secondary text-pretty">
					{quiet.filter(Boolean).join(" · ")}
				</p>
			</div>
			{one ? (
				<Thumb
					src={one.picture}
					alt=""
					className="pointer-events-none size-17 desktop:order-1 desktop:size-11"
				/>
			) : null}
			{event.undo?.state === "can" ? (
				<UndoButton
					runId={event.undo.runId}
					what={`${who} ${before}${dish?.title ?? ""}${after ?? ""}`}
					className={one && "max-desktop:col-start-2 max-desktop:justify-self-start"}
				/>
			) : null}
			{pictures.length > 0 && !one ? <Pictures dishes={pictures} beside={beside} /> : null}
		</li>
	)
}
