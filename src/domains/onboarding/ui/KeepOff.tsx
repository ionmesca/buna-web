// Keep off (prototype v5.1 › Keep off): whose list the seat control is editing, the three quick
// picks, More for the other eleven EU names, and Something else for a typed food. One register:
// allergies and dislikes alike, no severity. Chips keep their width when toggled, so rows never
// reflow under the finger; state never rests on colour alone (the glyph changes too).
import { type KeyboardEvent, useId, useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Input } from "@/design-system/primitives/input"
import type { KeepOffPick } from "../allergens"
import {
	type ChipState,
	chipState,
	commitTyped,
	EVERYONE,
	seatHelp,
	togglePick,
	typedPreview,
	visibleChips,
} from "./keep-off-ui"
import { initialOf, Monogram } from "./Monogram"

const CHIP =
	"relative inline-flex min-h-11 items-center gap-xs rounded-capsule px-lg text-body transition-[background-color,color,scale] duration-(--dur-press) ease-out active:not-aria-disabled:scale-(--press-scale) outline-offset-2"

const CHIP_STATE: Record<ChipState, string> = {
	unpicked: "bg-muted text-label-primary hover:bg-fill-hover",
	picked: "bg-selection-solid text-selection-on-solid",
	inherited: "bg-muted text-label-secondary cursor-default",
}

function Chip({ item, state, onToggle }: { item: string; state: ChipState; onToggle: () => void }) {
	const inherited = state === "inherited"
	return (
		<button
			type="button"
			aria-pressed={inherited ? undefined : state === "picked"}
			aria-disabled={inherited || undefined}
			aria-label={inherited ? `${item}, kept off for everyone` : undefined}
			onClick={inherited ? undefined : onToggle}
			className={cn(CHIP, CHIP_STATE[state])}
		>
			<Icon name={state === "unpicked" ? "add" : "skipped"} size="sm" />
			{item}
		</button>
	)
}

/** Faces only from four people at the table, or when a name would not fit its segment
 * (prototype v5.3): every seat then fits a phone's width, each still named for a screen reader. */
const facesOnly = (seats: string[]) =>
	seats.length >= 4 || seats.some((name) => [...name].length > 8)

function SeatControl({
	seats,
	seat,
	onSeat,
	me,
}: {
	seats: string[]
	seat: string
	onSeat: (seat: string) => void
	/** The owner's name: the You seat shows their initial, as their row above does. */
	me?: string
}) {
	const group = useId()
	// A grid that always fits. Names while they fit; past that every seat is equal, Everyone is the
	// table's glyph, and people show their initial, or their name if two initials match.
	const compact = facesOnly(seats)
	const faceOf = (name: string) => (name === "You" && me ? me : name)
	const initials = new Set(seats.map((name) => initialOf(faceOf(name)))).size === seats.length
	const columns = compact
		? `repeat(${seats.length + 1}, minmax(0, 1fr))`
		: `minmax(0, 1.18fr) repeat(${seats.length}, minmax(0, 1fr))`
	return (
		<fieldset className="min-w-0">
			<legend className="sr-only">Whose list</legend>
			<div
				className="grid min-h-11 gap-xs rounded-capsule bg-muted p-xs"
				style={{ gridTemplateColumns: columns }}
			>
				{[EVERYONE, ...seats].map((name) => {
					const on = name === seat
					const glyph = compact && (name === EVERYONE || initials)
					return (
						<label
							key={name}
							className={cn(
								"flex min-h-9 min-w-0 cursor-pointer items-center justify-center rounded-capsule px-xs font-semibold text-subtitle transition-[background-color,color,box-shadow] duration-(--dur-segment) ease-out",
								"has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus-ring has-[:focus-visible]:outline-offset-2",
								on
									? "bg-selection-thumb text-label-primary [box-shadow:var(--shadow-hairline),var(--shadow-top-light)]"
									: "text-label-secondary hover:text-label-primary",
							)}
						>
							<input
								type="radio"
								name={group}
								value={name}
								checked={on}
								onChange={() => onSeat(name)}
								className="sr-only"
							/>
							{glyph ? <SeatFace name={faceOf(name)} /> : null}
							<span className={glyph ? "sr-only" : "truncate"}>{name}</span>
						</label>
					)
				})}
			</div>
		</fieldset>
	)
}

/** A seat's face when names do not fit: the table's members glyph for Everyone, else a disc. */
function SeatFace({ name }: { name: string }) {
	if (name === EVERYONE) return <Icon name="members" size="sm" />
	return <Monogram name={name} size={28} />
}

function TypedField({ seat, onDone }: { seat: string; onDone: (text: string) => void }) {
	const [text, setText] = useState("")
	const preview = typedPreview(text)
	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "Enter" && !event.nativeEvent.isComposing) {
			event.preventDefault()
			onDone(text)
		}
		if (event.key === "Escape") onDone("")
	}
	return (
		<div className="mt-md">
			<div className="relative">
				<span className="pointer-events-none absolute top-1/2 left-md -translate-y-1/2">
					{seat === EVERYONE ? (
						<span className="grid size-6 place-items-center rounded-full bg-monogram-wash text-monogram-ink">
							<Icon name="members" size="xs" />
						</span>
					) : (
						<Monogram name={seat} size={24} />
					)}
				</span>
				<Input
					autoFocus
					value={text}
					onChange={(event) => setText(event.target.value)}
					onKeyDown={onKeyDown}
					onBlur={() => onDone(text)}
					placeholder="Type a food, like coriander"
					aria-label={
						seat === EVERYONE
							? "Something else to keep off"
							: `Something else to keep off for ${seat}`
					}
					enterKeyHint="done"
					className="min-h-13 scroll-mb-40 rounded-row pl-11 text-row-title"
				/>
			</div>
			<p aria-live="polite" className="mt-xs min-h-4 text-footnote text-label-secondary">
				{preview}
			</p>
		</div>
	)
}

export interface KeepOffProps {
	/** The people at the table, as the seat control names them ("You" first). */
	seats: string[]
	picks: KeepOffPick[]
	onPicks: (picks: KeepOffPick[]) => void
	/** The signed-in owner's name, for the You seat's initial. */
	me?: string
}

export function KeepOff({ seats, picks, onPicks, me }: KeepOffProps) {
	const [seat, setSeat] = useState(EVERYONE)
	const [moreOpen, setMoreOpen] = useState(false)
	const [typing, setTyping] = useState(false)
	const current = seats.includes(seat) ? seat : EVERYONE
	return (
		<section aria-labelledby="keep-off-title" className="mt-xxl">
			<div className="flex items-baseline justify-between">
				<h2 id="keep-off-title" className="font-semibold text-row-title text-label-primary">
					Keep off
				</h2>
				<span className="text-body text-label-secondary">Optional</span>
			</div>
			<div className="mt-md">
				<SeatControl seats={seats} seat={current} onSeat={setSeat} me={me} />
			</div>
			<p aria-live="polite" className="mt-md text-pretty text-body text-label-secondary">
				{seatHelp(current)}
			</p>
			<div className="mt-md flex flex-wrap gap-sm">
				{visibleChips(picks, moreOpen).map((item) => (
					<Chip
						key={item}
						item={item}
						state={chipState(picks, item, current)}
						onToggle={() => onPicks(togglePick(picks, item, current))}
					/>
				))}
				<button
					type="button"
					aria-expanded={moreOpen}
					onClick={() => setMoreOpen((open) => !open)}
					className={cn(
						CHIP,
						"text-label-primary shadow-[inset_0_0_0_1px_var(--color-separator)] hover:bg-fill-hover",
					)}
				>
					{moreOpen ? "Less" : "More"}
					<Icon
						name={moreOpen ? "chevronUp" : "chevronDown"}
						size="sm"
						className="text-label-secondary"
					/>
				</button>
				<button
					type="button"
					aria-expanded={typing}
					onClick={() => setTyping(true)}
					className={cn(
						CHIP,
						"border border-separator border-dashed text-label-primary hover:bg-fill-hover",
					)}
				>
					<Icon name="edit" size="sm" />
					Something else
				</button>
			</div>
			{typing ? (
				<TypedField
					seat={current}
					onDone={(text) => {
						if (text.trim()) onPicks(commitTyped(picks, text, current))
						setTyping(false)
					}}
				/>
			) : null}
			<p className="mt-lg text-footnote text-label-secondary">
				Buna plans around these. Check labels when you shop.
			</p>
		</section>
	)
}
