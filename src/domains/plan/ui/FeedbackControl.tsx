// "How was it?" (native FeedbackControl.swift), shared by a cooked meal's sheet and Cook's Done: two
// buttons, each of which is the whole answer, and a note for next time for whoever wants to leave one. The
// note goes along with the answer, or by itself. The sentiment exception: an answer that was given keeps
// green for yes and red for no, at soft weights.
import { useId, useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button, type ButtonProps } from "@/design-system/primitives/button"
import { Textarea } from "@/design-system/primitives/textarea"

export type Sentiment = "up" | "down"

const VERDICT = {
	up: {
		icon: "thumbsUp",
		label: "Loved it",
		given:
			"bg-sentiment-positive-fill text-success-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-status-success)_50%,transparent)]",
	},
	down: {
		icon: "thumbsDown",
		label: "Not again",
		given:
			"bg-sentiment-negative-fill text-error-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-status-error)_50%,transparent)]",
	},
} as const

export interface VerdictsProps {
	/** The answer already given; pressed again, it is taken back. */
	given?: Sentiment
	onGive(sentiment: Sentiment | null): void
	disabled?: boolean
	size?: ButtonProps["size"]
	/** Each button. */
	className?: string
}

/** The two answers, side by side. */
export function Verdicts({ given, onGive, disabled, size, className }: VerdictsProps) {
	return (["up", "down"] as const).map((value) => {
		const { icon, label, given: on } = VERDICT[value]
		const pressed = given === value
		return (
			<Button
				key={value}
				size={size}
				aria-pressed={pressed}
				data-testid={`feedback-${value}`}
				disabled={disabled}
				onClick={() => onGive(pressed ? null : value)}
				className={cn("gap-sm", className, pressed && on)}
			>
				<Icon name={icon} active={pressed} />
				{label}
			</Button>
		)
	})
}

export interface FeedbackControlProps {
	/** The answer already given. */
	given?: Sentiment
	/** The answer (or null) and the trimmed note. */
	onSave(sentiment: Sentiment | null, note: string): void
	/** What stands in the note, for whoever has to keep it when the person leaves. */
	onNote?(note: string): void
	/** What this household wrote after the last cook. */
	lastNote?: string
	/** A quiet second action under it all ("Didn't cook it"); hidden when absent. */
	quietTitle?: string
	onQuiet?(): void
	/** The last save failed, in words; the same button tries again. */
	trouble?: string
	/** A save is on its way: the buttons hold still. */
	busy?: boolean
	className?: string
}

export function FeedbackControl(props: FeedbackControlProps) {
	const { given, onSave, lastNote, quietTitle, onQuiet, trouble, busy = false, className } = props
	const [note, setNote] = useState("")
	const promptId = useId()
	return (
		<div className={cn("flex flex-col items-center gap-md", className)}>
			<fieldset aria-labelledby={promptId} className="w-full">
				<legend id={promptId} className="w-full pb-md text-center text-body text-label-secondary">
					How was it?
				</legend>
				<div className="grid grid-cols-2 gap-sm">
					<Verdicts
						given={given}
						size="block"
						className="rounded-capsule desktop:w-full"
						disabled={busy}
						onGive={(sentiment) => onSave(sentiment, note.trim())}
					/>
				</div>
			</fieldset>
			{trouble ? (
				<p role="status" className="text-center text-subtitle text-error-ink">
					{trouble}
				</p>
			) : null}
			<Note
				note={note}
				lastNote={lastNote}
				busy={busy}
				onNote={(next) => {
					setNote(next)
					props.onNote?.(next.trim())
				}}
				onSave={() => onSave(given ?? null, note.trim())}
			/>
			{quietTitle && onQuiet ? (
				<Button variant="quiet" className="w-full text-subtitle" disabled={busy} onClick={onQuiet}>
					{quietTitle}
				</Button>
			) : null}
		</div>
	)
}

/** One quiet line until it is wanted; then a field of up to four lines, and a button once it says something.
 *  The line is the field all along: an iPhone brings its keyboard only for the field that was tapped, so one
 *  put there by the tap took a second. What the field adds stands under it, so it stays where the finger was. */
function Note({
	note,
	lastNote,
	busy,
	onNote,
	onSave,
}: {
	note: string
	lastNote?: string
	busy: boolean
	onNote(note: string): void
	onSave(): void
}) {
	const [open, setOpen] = useState(false)
	return (
		<div className="flex w-full flex-col gap-sm">
			<Textarea
				aria-label="Add a note for next time"
				placeholder="Add a note for next time"
				value={note}
				maxLength={500}
				onFocus={() => setOpen(true)}
				onChange={(event) => onNote(event.target.value)}
				className={cn(
					"min-h-0 max-h-[calc(4lh+var(--spacing-sm)*2)] px-md py-md",
					open
						? "text-left"
						: "cursor-pointer bg-transparent text-center shadow-none placeholder:text-label-secondary hover:bg-fill-hover",
				)}
				rows={1}
			/>
			{open && lastNote ? (
				<p className="line-clamp-2 text-footnote text-label-secondary">
					Your last note: “{lastNote}”
				</p>
			) : null}
			{note.trim() ? (
				<Button
					size="block"
					className="rounded-capsule desktop:w-full"
					disabled={busy}
					onClick={onSave}
				>
					Save the note
				</Button>
			) : null}
		</div>
	)
}
