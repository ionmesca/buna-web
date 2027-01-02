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
import { Icon } from "../icons/Icon"
import { Button } from "../primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "../primitives/drawer"
import { areLoose, FilterChoices, type FilterGroup } from "./FilterChoices"
import { IconButton } from "./IconButton"

export type { FilterGroup, FilterOption } from "./FilterChoices"

export interface FilterDrawerProps<Id extends string> {
	/** Only what the page holds: a group without options is left out. */
	groups: readonly FilterGroup<Id>[]
	selected: readonly Id[]
	onToggle(id: Id): void
	onClear(): void
	/** The funnel's own ground and size, where it stands in a row of filled controls. */
	className?: string
}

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
	const loose = areLoose(groups)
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
			<DrawerContent
				className={cn(
					"max-h-[66dvh] desktop:w-72 desktop:max-h-[min(80dvh,var(--available-height))]",
					loose && "[--sheet-inset:var(--spacing-xl)] desktop:w-[23.5rem]",
				)}
				onKeyDown={walk}
			>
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
					<DrawerTitle
						className={cn("flex items-center gap-sm desktop:min-h-8", !loose && "desktop:pl-lg")}
					>
						<Icon name="filter" className="text-label-secondary" />
						Filters
					</DrawerTitle>
				</DrawerHeader>
				<FilterChoices groups={groups} selected={selected} onToggle={onToggle} />
			</DrawerContent>
		</Drawer>
	)
}
