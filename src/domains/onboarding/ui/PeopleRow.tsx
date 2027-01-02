// Everyone who eats here: their animal, the name under it, and what they can't eat. The animals are a
// guess at nobody's looks: the name says who is who. A row with `onOpen` opens a person to change them.
import type { CSSProperties } from "react"
import { cn } from "@/design-system/cn"
import { Avatar } from "@/design-system/components/Avatar"
import { Icon } from "@/design-system/icons/Icon"
import { asRule } from "@/lib/food-lines"
import { longestWord } from "@/lib/longest-word"

export interface RowPerson {
	key: string
	name: string
	/** Left out for everyone together. */
	picture?: string
	cantEat?: readonly string[]
	rules?: readonly string[]
}

/** How many stand in a row: all of them while that fits a phone, then rows of the same length. */
const perRow = (count: number) => (count <= 4 ? count : count <= 6 ? 3 : 4)

/** The longest word a place in the row is made wider for. */
const LONGEST = 11
/** A phone has room for four names side by side when none has a word longer than this. */
const SHORT = 8

/** What stands under a name: each food, then rules in somebody's own words. */
export const cannot = ({ cantEat = [], rules = [] }: Pick<RowPerson, "cantEat" | "rules">) => [
	...cantEat.map(asRule),
	...rules,
]

const RING = "ring-3 ring-action-affirmative ring-offset-3 ring-offset-surface"

function Person({ person, chosen }: { person: RowPerson; chosen?: boolean }) {
	return (
		<>
			{person.picture ? (
				<Avatar
					name={person.name}
					picture={person.picture}
					size="var(--face)"
					className={cn("mb-0.5", chosen && RING)}
				/>
			) : (
				<span
					aria-hidden="true"
					className={cn(
						"mb-0.5 grid size-(--face) place-items-center rounded-full bg-muted text-label-secondary",
						chosen && RING,
					)}
				>
					<Icon name="household" size="chrome" />
				</span>
			)}
			<span className="line-clamp-2 max-w-full hyphens-auto break-words text-row-title text-label-primary">
				{person.name}
			</span>
			{cannot(person).map((rule) => (
				<span
					key={rule}
					className="max-w-[calc(100%-4px)] hyphens-auto rounded-chip bg-tip-surface px-1.5 py-0.5 text-balance break-words text-footnote font-semibold text-warning-ink"
				>
					{rule}
				</span>
			))}
		</>
	)
}

export function PeopleRow({
	people,
	onOpen,
	chosen,
	className,
}: {
	people: readonly RowPerson[]
	onOpen?: (key: string) => void
	/** The one that is meant (whose food is asked about). */
	chosen?: string
	className?: string
}) {
	const cell =
		"ob-hop flex w-[calc(100%/var(--row))] min-w-[min(100%,max(3.75rem,calc(var(--word)*0.56*var(--text-row-title))))] flex-col items-center gap-xs text-center"
	const word = Math.min(LONGEST, longestWord(...people.map(({ name }) => name)))
	const isPairs = people.length === 4 && word > SHORT
	return (
		<ul
			style={{ "--all": perRow(people.length), "--word": word } as CSSProperties}
			className={cn(
				"[--row:var(--all)]",
				isPairs && "max-desktop:[--row:2]",
				"mx-auto flex w-full max-w-[calc(var(--row)*7.5rem)] flex-wrap items-start justify-center gap-y-lg [--face:min(68px,18vw)] desktop:[--face:92px]",
				className,
			)}
		>
			{people.map((person, index) => {
				const style = { "--i": index } as CSSProperties
				if (!onOpen)
					return (
						<li key={person.key} className={cell} style={style}>
							<Person person={person} />
						</li>
					)
				return (
					<li key={person.key} className={cell} style={style}>
						<button
							type="button"
							aria-pressed={chosen === undefined ? undefined : chosen === person.key}
							onClick={() => onOpen(person.key)}
							className="press-scale flex w-full flex-col items-center gap-xs rounded-card outline-offset-4"
						>
							<Person person={person} chosen={chosen === person.key} />
						</button>
					</li>
				)
			})}
		</ul>
	)
}
