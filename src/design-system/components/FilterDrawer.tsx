// The one filter (native FilterDrawer): the funnel that opens it, and a sheet from the thumb on the
// phone or a popover under the funnel on the desktop, with the same rows. Each group is a card of
// icon rows; a chosen row takes the muted ground and the green check. It stays open while you
// choose and the page behind it follows, so the sheet never covers more than two thirds of it.
// Clear stands beside the ✕ only while something is chosen.
// Within a group the choices add up (or); between groups they narrow (and). A group too long to scan
// as rows (a household's own tags) is a run of chips instead, and so is every group of a filter that has
// many of them (the Library's).
import { type KeyboardEvent, type MouseEvent, useRef } from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { Button } from "../primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerGroup,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "../primitives/drawer"
import { Chip } from "./Chip"
import { IconButton } from "./IconButton"

export interface FilterOption<Id extends string> {
	id: Id
	label: string
	/** What its row starts with; a chip has none. */
	icon?: IconName
	/** The Fill glyph, for a mark that is itself filled (Cooked). */
	filled?: boolean
}

export interface FilterGroup<Id extends string> {
	title: string
	options: readonly FilterOption<Id>[]
	/** A run of chips, however few. */
	chips?: boolean
}

export interface FilterDrawerProps<Id extends string> {
	/** Only what the page holds: a group without options is left out. */
	groups: readonly FilterGroup<Id>[]
	selected: readonly Id[]
	onToggle(id: Id): void
	onClear(): void
	/** The funnel's own ground and size, where it stands in a row of filled controls. */
	className?: string
}

/** More options than this in one group, and they are chips. */
const MOST_ROWS = 8

/** Letters typed closer together than this are one word (UI SDK's own menus wait as long), ms. */
const ONE_WORD = 500

/** The choices from the keyboard, as in a menu: arrows walk them, a letter goes to the next one that
 *  starts with it, a few letters to the one that starts with them all. No letter leaves the list, so
 *  none is a shortcut while it is open. Tab and Space still work. */
function useWalk() {
	const typed = useRef({ text: "", at: 0 })
	return (event: KeyboardEvent<HTMLElement>) => {
		const { key, timeStamp } = event
		const step = { ArrowDown: 1, ArrowUp: -1 }[key]
		const letter = key.length === 1 && key !== " "
		if (event.metaKey || event.ctrlKey || event.altKey || !(step || letter)) return
		event.preventDefault()
		const choices = [...event.currentTarget.querySelectorAll<HTMLElement>("[aria-pressed]")]
		const at = choices.indexOf(document.activeElement as HTMLElement)
		if (step) {
			const next = at < 0 ? (step > 0 ? 0 : choices.length - 1) : at + step
			choices[(next + choices.length) % choices.length]?.focus()
			return
		}
		const before = timeStamp - typed.current.at < ONE_WORD ? typed.current.text : ""
		const text = before + key.toLowerCase()
		typed.current = { text, at: timeStamp }
		// One letter, or the same one again, moves on; a longer word may be the choice it is on.
		const again = [...text].every((each) => each === text[0])
		const from = again ? at + 1 : Math.max(at, 0)
		const start = again ? text.slice(0, 1) : text
		;[...choices.slice(from), ...choices.slice(0, from)]
			.find((choice) => choice.textContent?.trim().toLowerCase().startsWith(start))
			?.focus()
	}
}

/** Everything chosen here since the page opened. It stays on offer, so a choice that nothing on the
 *  page matches (from a link, or once the last match has gone) can be unticked where it is ticked. */
export function useOffered<Id extends string>(selected: readonly Id[]): readonly Id[] {
	const offered = useRef<readonly Id[]>([])
	const fresh = selected.filter((id) => !offered.current.includes(id))
	if (fresh.length > 0) offered.current = [...offered.current, ...fresh]
	return offered.current
}

export function FilterDrawer<Id extends string>({
	groups,
	selected,
	onToggle,
	onClear,
	className,
}: FilterDrawerProps<Id>) {
	const count = selected.length
	const walk = useWalk()
	const clear = (event: MouseEvent<HTMLElement>) => {
		// Clear leaves with the last choice, so focus goes back to the sheet it was on.
		event.currentTarget.closest<HTMLElement>("[role=dialog]")?.focus()
		onClear()
	}
	return (
		<Drawer desktop="popover" align="end">
			<DrawerTrigger
				render={
					<IconButton
						icon="filter"
						glyph="md"
						filled={count > 0}
						aria-label={count > 0 ? `Filters, ${count} applied` : "Filters"}
						className={cn(
							"desktop:size-(--icon-button)",
							count === 0 && "text-label-secondary",
							className,
						)}
					/>
				}
			/>
			<DrawerContent className="max-h-[66dvh] desktop:w-72" onKeyDown={walk}>
				<DrawerHeader
					trailing={
						count > 0 ? (
							<Button
								variant="quiet"
								size="sm"
								onClick={clear}
								className="text-label-primary transition-opacity duration-(--dur-color) starting:opacity-0 pointer-coarse:min-h-(--touch-target)"
							>
								Clear
							</Button>
						) : null
					}
				>
					<DrawerTitle className="flex items-center gap-sm desktop:min-h-8 desktop:pl-lg">
						<Icon name="filter" className="text-label-secondary" />
						Filters
					</DrawerTitle>
				</DrawerHeader>
				{groups.map(({ title, options, chips }) =>
					options.length === 0 ? null : chips || options.length > MOST_ROWS ? (
						<fieldset key={title} className="flex flex-col">
							<legend className="px-lg pb-sm text-group-label text-label-secondary">{title}</legend>
							<div className="flex flex-wrap gap-xs">
								{options.map(({ id, label }) => (
									<Chip key={id} selected={selected.includes(id)} onClick={() => onToggle(id)}>
										{label}
									</Chip>
								))}
							</div>
						</fieldset>
					) : (
						<DrawerGroup key={title} label={title}>
							{options.map((option) => (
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
			</DrawerContent>
		</Drawer>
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
