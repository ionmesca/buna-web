// "How was it?" (native FeedbackControl.swift), shared by the Plan's resolve sheet and Cook's Done:
// thumbs up and down tiles, a note of up to four lines, and one committing button that says "Done"
// until a thumb is chosen, then "Save". The sentiment exception: a feeling keeps green for yes and
// red for no, at soft weights. The tiles are toggle buttons (aria-pressed); a second press clears.
import { type ReactNode, useEffect, useId, useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Textarea } from "@/design-system/primitives/textarea"

export type Sentiment = "up" | "down"

export interface FeedbackControlProps {
	/** "How was it?" by default; Done asks "How was dinner?". */
	prompt?: string
	/** A quiet second action under the button ("Didn't cook it", "Skip"); hidden when absent. */
	quietTitle?: string
	/** The chosen thumb (or null) and the trimmed note. */
	onSave(sentiment: Sentiment | null, note: string): void
	onQuiet?(): void
	/** Beside the quiet action while nothing has been entered: the key that does the same. */
	quietKey?: ReactNode
	/** What this household wrote after the last cook. */
	lastNote?: string
	/** The last save failed, in words; the button then tries again. */
	trouble?: string
	/** A save is on its way: the buttons hold still. */
	busy?: boolean
	/** Whether anything has been entered. */
	onBlank?(blank: boolean): void
	className?: string
}

const TILE = {
	up: {
		icon: "thumbsUp",
		label: "Liked it",
		on: "bg-sentiment-positive-fill text-status-success shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-status-success)_50%,transparent)]",
	},
	down: {
		icon: "thumbsDown",
		label: "Didn't like it",
		on: "bg-sentiment-negative-fill text-status-error shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-status-error)_50%,transparent)]",
	},
} as const

export function FeedbackControl({
	prompt = "How was it?",
	quietTitle,
	onSave,
	onQuiet,
	quietKey,
	lastNote,
	trouble,
	busy = false,
	onBlank,
	className,
}: FeedbackControlProps) {
	const [sentiment, setSentiment] = useState<Sentiment | null>(null)
	const [note, setNote] = useState("")
	const blank = sentiment === null && !note.trim()
	useEffect(() => onBlank?.(blank), [blank, onBlank])
	const promptId = useId()
	return (
		<div className={cn("flex flex-col gap-lg", className)}>
			<fieldset aria-labelledby={promptId}>
				<legend id={promptId} className="mb-md text-row-title text-label-primary">
					{prompt}
				</legend>
				<div className="grid grid-cols-2 gap-md">
					{(["up", "down"] as const).map((value) => (
						<Thumb
							key={value}
							value={value}
							on={sentiment === value}
							onPress={() => setSentiment(sentiment === value ? null : value)}
						/>
					))}
				</div>
				{lastNote ? (
					<p className="mt-md line-clamp-2 text-footnote text-label-secondary">
						Your last note: “{lastNote}”
					</p>
				) : null}
			</fieldset>
			<Textarea
				aria-label="Note"
				placeholder="Add a note for next time…"
				value={note}
				maxLength={500}
				onChange={(event) => setNote(event.target.value)}
				className="min-h-0 max-h-[calc(4lh+var(--spacing-sm)*2)] px-md py-md"
				rows={1}
			/>
			{trouble ? (
				<p role="status" className="text-center text-subtitle text-error-ink">
					{trouble}
				</p>
			) : null}
			<Button
				variant="affirmative"
				size="block"
				className="desktop:w-full"
				disabled={busy}
				data-testid="feedback-save"
				onClick={() => onSave(sentiment, note.trim())}
			>
				{trouble ? "Retry" : sentiment === null ? "Done" : "Save"}
			</Button>
			{quietTitle && onQuiet ? (
				<Button
					variant="quiet"
					className="w-full gap-sm text-subtitle"
					aria-label={quietTitle === "Skip" ? "Skip feedback" : undefined}
					disabled={busy}
					onClick={onQuiet}
				>
					{quietTitle}
					{blank ? quietKey : null}
				</Button>
			) : null}
		</div>
	)
}

function Thumb({ value, on, onPress }: { value: Sentiment; on: boolean; onPress(): void }) {
	const tile = TILE[value]
	return (
		<button
			type="button"
			aria-pressed={on}
			aria-label={tile.label}
			data-testid={`feedback-${value}`}
			onClick={onPress}
			className={cn(
				"press-scale grid h-12 place-items-center rounded-card text-[calc(var(--icon-lg)/1.3)]",
				on ? tile.on : "hover-wash bg-muted text-label-secondary",
			)}
		>
			<Icon name={tile.icon} active={on} />
		</button>
	)
}
