// "How was it?" on Done: native FeedbackControl's vocabulary (thumbs up and down in the soft
// sentiment tints, a note for next time, Done or Save, then Skip). Plan's meal sheet owns the
// shared control (S3); Cook carries this copy until it lands (decision s7-cook-ui).
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Textarea } from "@/design-system/primitives/textarea"
import { Kbd } from "./Kbd"

export type Sentiment = "up" | "down"

export interface FeedbackFormProps {
	sentiment: Sentiment | null
	onSentiment: (sentiment: Sentiment | null) => void
	note: string
	onNote: (note: string) => void
	lastNote: string | undefined
	pending: boolean
	failed: boolean
	/** Esc skips (desktop), shown on Skip only while nothing has been entered. */
	escSkips: boolean
	onSave: () => void
	onSkip: () => void
}

const TILE =
	"grid h-12 flex-1 place-items-center rounded-card transition-[background-color,color,box-shadow,scale] duration-(--dur-color) ease-out active:scale-(--press-scale) motion-reduce:duration-(--dur-press)"

export function FeedbackForm(props: FeedbackFormProps) {
	const { sentiment, onSentiment, note, onNote, lastNote, pending, failed, escSkips } = props
	const tile = (value: Sentiment, label: string) => {
		const on = sentiment === value
		const tint =
			value === "up"
				? "text-status-success bg-sentiment-positive-fill shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-status-success)_50%,transparent)]"
				: "text-status-error bg-sentiment-negative-fill shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-status-error)_50%,transparent)]"
		return (
			<button
				type="button"
				aria-label={label}
				aria-pressed={on}
				onClick={() => onSentiment(on ? null : value)}
				className={cn(TILE, on ? tint : "bg-muted text-label-secondary hover:bg-fill-press")}
			>
				{/* Native draws the thumbs as 22 pt type; a web icon's box is 1.3 × its type, so 28 px. */}
				<Icon name={value === "up" ? "thumbsUp" : "thumbsDown"} active={on} size="chrome" />
			</button>
		)
	}
	return (
		<div className="flex w-full flex-col gap-lg">
			<div className="flex flex-col gap-md">
				<p className="text-left text-row-title text-label-primary">How was it?</p>
				<div className="flex gap-md">
					{tile("up", "Liked it")}
					{tile("down", "Didn't like it")}
				</div>
				{lastNote ? (
					<p className="line-clamp-2 text-left text-footnote text-label-secondary">
						Your last note: “{lastNote}”
					</p>
				) : null}
			</div>
			<Textarea
				aria-label="Note"
				value={note}
				maxLength={500}
				rows={1}
				onChange={(event) => onNote(event.target.value)}
				placeholder="Add a note for next time…"
				className="max-h-[116px] min-h-[50px] text-subtitle"
			/>
			<div className="flex flex-col gap-xs">
				{failed ? (
					<p role="status" className="pb-xs text-center text-subtitle text-error-ink">
						Couldn't save that cook.
					</p>
				) : null}
				<Button
					variant="affirmative"
					onClick={props.onSave}
					disabled={pending}
					className="h-[54px] w-full rounded-card text-row-title"
				>
					{failed ? "Retry" : sentiment ? "Save" : "Done"}
				</Button>
				<Button
					variant="quiet"
					onClick={props.onSkip}
					disabled={pending}
					aria-label="Skip feedback"
					className="gap-sm self-center"
				>
					Skip
					{escSkips ? <Kbd>Esc</Kbd> : null}
				</Button>
			</div>
		</div>
	)
}
