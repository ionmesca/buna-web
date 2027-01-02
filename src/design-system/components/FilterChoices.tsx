// The choices in the FilterDrawer: each group a card of icon rows or a run of chips.
// What lines up: a name over a card stands over the words inside the card, a name over loose chips shares
// their edge, which is the page's own. Chips with a picture stand in equal columns, so the pictures do too;
// bare words flow. What belongs together is 8 apart, one group 24 from the next.
import type { ReactNode } from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { Button } from "../primitives/button"
import { DrawerGroup } from "../primitives/drawer"
import { Chip } from "./Chip"

export interface FilterOption<Id extends string> {
	id: Id
	label: string
	/** What its row starts with. */
	icon?: IconName
	/** What its chip starts with: a small picture or drawing. */
	mark?: ReactNode
	/** The Fill glyph, for a mark that is itself filled (Cooked). */
	filled?: boolean
}

export interface FilterGroup<Id extends string> {
	title: string
	options: readonly FilterOption<Id>[]
	/** A run of chips, however few. */
	chips?: boolean
}

/** More options than this in one group, and they are chips. */
const MOST_ROWS = 8

const isChips = ({ options, chips }: FilterGroup<string>) => chips || options.length > MOST_ROWS

/** Every group is chips, so nothing stands on a card. */
export const areLoose = (groups: readonly FilterGroup<string>[]) => groups.every(isChips)

interface FilterChoicesProps<Id extends string> {
	groups: readonly FilterGroup<Id>[]
	selected: readonly Id[]
	onToggle(id: Id): void
}

export function FilterChoices<Id extends string>({
	groups,
	selected,
	onToggle,
}: FilterChoicesProps<Id>) {
	return (
		<div className={cn("flex flex-col", areLoose(groups) ? "gap-xxl" : "gap-lg desktop:gap-md")}>
			{groups.map((group) =>
				group.options.length === 0 ? null : isChips(group) ? (
					<Chips key={group.title} group={group} selected={selected} onToggle={onToggle} />
				) : (
					<DrawerGroup key={group.title} label={group.title}>
						{group.options.map((option) => (
							<FilterRow
								key={option.id}
								option={option}
								on={selected.includes(option.id)}
								onToggle={() => onToggle(option.id)}
							/>
						))}
					</DrawerGroup>
				),
			)}
		</div>
	)
}

function Chips<Id extends string>({
	group: { title, options },
	selected,
	onToggle,
}: Omit<FilterChoicesProps<Id>, "groups"> & { group: FilterGroup<Id> }) {
	const marked = options.some(({ mark }) => mark)
	return (
		<fieldset className="flex min-w-0 flex-col">
			<legend className="pb-sm text-group-label text-label-secondary">{title}</legend>
			<div
				className={cn(
					"gap-sm",
					// As many columns as the text at its size has room for: two on a phone, one at the largest.
					marked
						? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.75rem),1fr))]"
						: "flex flex-wrap",
				)}
			>
				{options.map(({ id, label, mark }) => (
					<Chip
						key={id}
						mark={mark}
						selected={selected.includes(id)}
						onClick={() => onToggle(id)}
						// A tag is the household's own words, and may be a sentence.
						className={cn(
							!mark && "max-w-full whitespace-normal py-1 text-left [overflow-wrap:anywhere]",
						)}
					>
						{label}
					</Chip>
				))}
			</div>
		</fieldset>
	)
}

function FilterRow({
	option,
	on,
	onToggle,
}: {
	option: FilterOption<string>
	on: boolean
	onToggle(): void
}) {
	return (
		<Button
			variant="row"
			aria-pressed={on}
			onClick={onToggle}
			className={cn(
				"justify-start gap-md desktop:py-sm desktop:text-body desktop:pointer-fine:min-h-9",
				on && "bg-muted",
			)}
		>
			{option.icon ? (
				<Icon
					name={option.icon}
					active={option.filled}
					size="lg"
					className={on ? undefined : "text-label-secondary"}
				/>
			) : null}
			<span className="min-w-0 truncate">{option.label}</span>
			<Icon
				name="check"
				className={cn(
					"ml-auto text-affirmative-ink transition-opacity duration-(--dur-color)",
					!on && "opacity-0",
				)}
			/>
		</Button>
	)
}
