// "Who's at the table?" (prototype v5 › tell): the table is the hero, the composer sits under it,
// and the faces follow the names as they are typed (readHouse, the same parser that writes them).
// Enter sends, Shift+Enter adds a line. Only Send is pinned to the bottom.
import type { CSSProperties, KeyboardEvent } from "react"
import { cn } from "@/design-system/cn"
import { Textarea } from "@/design-system/primitives/textarea"
import { readHouse } from "../rules"
import { Frame, PrimaryButton } from "./Frame"
import { Monogram } from "./Monogram"

export interface TableStepProps {
	text: string
	onText: (text: string) => void
	onSend: () => void
	onBack: () => void
	onSkip: () => void
	skipping?: boolean
	/** The signed-in person's name, for their own disc. */
	me?: string
}

/** The face size for `count` people: 88 px while one row of them fits the column, smaller only as
 *  far as one row needs, and never below 56 px (past that they wrap). `cqi` is the column's width. */
function faceSize(count: number): string {
	const gaps = Math.max(count - 1, 0)
	return `clamp(56px, (100cqi - ${gaps} * var(--spacing-lg) - 1px) / ${Math.max(count, 1)}, 88px)`
}

function TableFaces({ text, me }: { text: string; me?: string }) {
	const people = readHouse(text).people
	// Each seat is exactly a face wide; a longer name truncates instead of widening the row.
	const face = { "--face": faceSize(people.length) } as CSSProperties
	return (
		<ul
			aria-label="At the table"
			className="@container flex flex-wrap gap-x-lg gap-y-md"
			style={face}
		>
			{people.map((person) => (
				<li
					key={person.you ? "you" : person.name}
					className="flex w-(--face) flex-col items-center gap-xs transition-[opacity,translate] duration-(--dur-color) ease-out starting:translate-y-(--rise-xs) starting:opacity-0 motion-reduce:starting:translate-y-0"
				>
					<Monogram name={person.you ? me || "You" : person.name} size="var(--face)" />
					<span className="w-full truncate text-center text-subtitle-strong text-label-secondary">
						{person.you ? "You" : person.name}
					</span>
				</li>
			))}
		</ul>
	)
}

export function TableStep({ text, onText, onSend, onBack, onSkip, skipping, me }: TableStepProps) {
	const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
			event.preventDefault()
			onSend()
		}
	}
	return (
		<Frame
			title={
				<>
					Who’s at the <span className="text-brand">table</span>?
				</>
			}
			titleText="Who’s at the table?"
			step={{ at: 1, of: 3 }}
			onBack={onBack}
			onSkip={onSkip}
			skipping={skipping}
			primary={<PrimaryButton onClick={onSend}>Send</PrimaryButton>}
		>
			<TableFaces text={text} me={me} />
			<div className="mt-xxl">
				<Textarea
					value={text}
					onChange={(event) => onText(event.target.value)}
					onKeyDown={onKeyDown}
					placeholder="Me, Sam, Mia and Leo…"
					aria-label="Tell Buna who’s at the table"
					enterKeyHint="send"
					rows={2}
					className={cn("min-h-28 rounded-card px-lg py-md text-row-title")}
				/>
			</div>
		</Frame>
	)
}
