// "How was it?" (native FeedbackControl.swift), shared by the Plan's resolve sheet and Cook's Done:
// thumbs up and down tiles, a note of up to four lines, and one committing button that says "Done"
// until a thumb is chosen, then "Save". The sentiment exception: a feeling keeps green for yes and
// red for no, at soft weights. The tiles are toggle buttons (aria-pressed); a second press clears.
import { useId, useState } from "react"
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
	/** A save is on its way: the button holds still. */
	busy?: boolean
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
	busy = false,
	className,
}: FeedbackControlProps) {
	const [sentiment, setSentiment] = useState<Sentiment | null>(null)
	const [note, setNote] = useState("")
	const promptId = useId()
	return (
		<div className={cn("flex flex-col gap-lg", className)}>
			<fieldset className="flex flex-col gap-md" aria-labelledby={promptId}>
				<legend id={promptId} className="text-row-title text-label-primary">
					{prompt}
				</legend>
				<div className="grid grid-cols-2 gap-md">
					{(["up", "down"] as const).map((value) => {
						const tile = TILE[value]
						const on = sentiment === value
						return (
							<button
								key={value}
								type="button"
								aria-pressed={on}
								aria-label={tile.label}
								data-testid={`feedback-${value}`}
								onClick={() => setSentiment(on ? null : value)}
								className={cn(
									"grid h-12 cursor-pointer place-items-center rounded-card text-[calc(var(--icon-lg)/1.3)]",
									"transition-[background-color,color,scale] duration-(--dur-color) ease-out",
									"active:scale-(--press-scale)",
									on ? tile.on : "bg-muted text-label-secondary hover:bg-fill-hover",
								)}
							>
								<Icon name={tile.icon} active={on} />
							</button>
						)
					})}
				</div>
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
			<Button
				variant="affirmative"
				className="min-h-13.5 w-full rounded-card"
				disabled={busy}
				data-testid="feedback-save"
				onClick={() => onSave(sentiment, note.trim())}
			>
				{sentiment === null ? "Done" : "Save"}
			</Button>
			{quietTitle && onQuiet ? (
				<Button
					variant="quiet"
					className="w-full"
					aria-label={quietTitle === "Skip" ? "Skip feedback" : undefined}
					onClick={onQuiet}
				>
					{quietTitle}
				</Button>
			) : null}
		</div>
	)
}
