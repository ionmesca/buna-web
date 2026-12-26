// The list's controls (native ShoppingView top bar + shoppingTabsHeader). Header, on Groceries only
// (native's pantryInlineButtons is empty): Share (only when the list has a live public link) and the
// units control naming the lens in force, its glyph in the phone pill and its word on the desktop.
// Tab row: Groceries / Pantry, the grouping switch naming its mode, and Clear N checked at the
// trailing end of a row that never changes height, so the first check moves nothing under the finger.
// Beside the pantry rail the row ends at the list column, so Clear sits over the checks it clears.
import { useEffect, useState } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { IconButton } from "@/design-system/components/IconButton"
import { RollingCount } from "@/design-system/components/RollingCount"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { showToast } from "@/design-system/components/Toast"
import { Icon } from "@/design-system/icons/Icon"
import { READING, READING_INSET } from "@/design-system/layout"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { type UnitsLens, UnitsMenu, unitsLensOptions } from "@/domains/measure"
import type { Grouping } from "../rules"
import type { ShoppingTab } from "../search"

export type Frame = "desktop" | "mobile"

const LENSES = new Map(unitsLensOptions("list").map((option) => [option.lens, option]))

async function share(url: string) {
	if (typeof navigator.share === "function") {
		try {
			await navigator.share({ title: "Shopping list", url })
			return
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") return
		}
	}
	try {
		await navigator.clipboard.writeText(url)
		showToast({ message: "Link copied" })
	} catch {
		showToast({ message: "Couldn't copy the link" })
	}
}

/** How long a press waits for a link still on its way: about as long as a browser lets a page open
 *  the share sheet after a press. */
const LINK_WAIT_MS = 4000

/** Share. Pressed before the link is known, it shares as soon as it is. */
function ShareButton({ url, size }: { url: string | undefined; size: "desktop" | "touch" }) {
	const [asked, setAsked] = useState(false)
	useClosedWhenHidden(setAsked)
	useEffect(() => {
		if (!asked) return
		if (url) {
			setAsked(false)
			return void share(url)
		}
		const late = setTimeout(() => {
			setAsked(false)
			showToast({ message: "Couldn't copy the link" })
		}, LINK_WAIT_MS)
		return () => clearTimeout(late)
	}, [asked, url])
	return (
		<IconButton
			icon="share"
			aria-label="Share list"
			register="chrome"
			size={size}
			onClick={() => (url ? void share(url) : setAsked(true))}
		/>
	)
}

export function HeaderControls({
	frame,
	tab,
	shareUrl,
	lens,
	onLens,
}: {
	frame: Frame
	tab: ShoppingTab
	/** The list's public link: null for none, undefined while it is on its way. */
	shareUrl: string | null | undefined
	lens: UnitsLens
	onLens(lens: UnitsLens): void
}) {
	// Pantry rows carry no amounts and the link shares the grocery list: nothing to hold here.
	if (tab === "pantry") return null
	const size = frame === "desktop" ? "desktop" : "touch"
	const option = LENSES.get(lens)
	const buttons = (
		<>
			{shareUrl !== null ? <ShareButton url={shareUrl} size={size} /> : null}
			<UnitsMenu
				scope="list"
				lens={lens}
				onPick={onLens}
				align="end"
				trigger={
					<button
						type="button"
						aria-label={`Units: ${option?.label ?? "Original"}`}
						className={cn(
							"relative isolate inline-flex shrink-0 cursor-pointer items-center justify-center gap-xs rounded-full text-label-secondary",
							"before:absolute before:inset-[var(--wash-inset,0px)] before:-z-10 before:rounded-[inherit] before:transition-[background-color] before:duration-(--dur-press) before:ease-out hover:before:bg-fill-hover active:before:bg-chrome-press-wash data-popup-open:before:bg-chrome-selected-wash",
							frame === "desktop"
								? "h-(--icon-button) px-sm text-subtitle"
								: "size-(--touch-target) text-subtitle-strong",
						)}
					>
						{/* A lone letter reads as a stray character on a wide bar: the desktop names the lens. */}
						{frame === "desktop" ? (
							<>
								{option?.label ?? "Original"}
								<Icon name="chevronDown" size="xs" />
							</>
						) : (
							(option?.glyph ?? "mix")
						)}
					</button>
				}
			/>
		</>
	)
	// The phone's frame puts them in its top-bar pill, before the account.
	return frame === "desktop" ? <div className="flex items-center gap-xs">{buttons}</div> : buttons
}

const TABS = [
	{ value: "groceries", label: "Groceries" },
	{ value: "pantry", label: "Pantry" },
] as const

const GROUPINGS = [
	{ value: "aisle", label: "By aisle", short: "Aisle" },
	{ value: "recipe", label: "By recipe", short: "Recipe" },
] as const satisfies readonly { value: Grouping; label: string; short: string }[]

function GroupingMenu({
	grouping,
	onGrouping,
}: {
	grouping: Grouping
	onGrouping(grouping: Grouping): void
}) {
	const current = GROUPINGS.find((option) => option.value === grouping) ?? GROUPINGS[0]
	const rows = GROUPINGS.map(({ value, label }) => ({
		label,
		selected: value === grouping,
		onSelect: () => onGrouping(value),
	}))
	return (
		<AdaptiveMenu
			label="Group by"
			sections={[{ rows }]}
			trigger={
				<button
					type="button"
					aria-label={`Group by: ${current.label}`}
					className="press-scale hover-wash flex min-h-(--touch-target) items-center gap-xs rounded-capsule px-md text-subtitle text-label-secondary data-popup-open:bg-muted desktop:min-h-8 @max-[19.5rem]/tabs:px-xs"
				>
					{current.short}
					<Icon name="chevronDown" size="xs" />
				</button>
			}
		/>
	)
}

export function TabRow({
	tab,
	onTab,
	grouping,
	onGrouping,
	checked,
	onClear,
	rail = false,
}: {
	tab: ShoppingTab
	onTab(tab: ShoppingTab): void
	/** Shown once the list has loaded. */
	grouping?: Grouping
	onGrouping(grouping: Grouping): void
	/** Checked lines on the loaded list; Clear shows only above zero. */
	checked: number
	onClear(): void
	/** The pantry rail is showing beside the list (GroceriesBody's RAIL). */
	rail?: boolean
}) {
	return (
		<div
			className={cn(
				"@container/tabs flex min-h-[calc(var(--touch-target)+var(--spacing-md))] items-center gap-xs px-xl pb-md",
				"desktop:min-h-0 desktop:px-lg desktop:pt-sm",
				READING,
				// Less the rail's column (GroceriesBody RAIL), so the row ends where the list does.
				rail && "@min-[780px]/main:w-[calc(100%-clamp(272px,32%,320px))]",
			)}
		>
			<SegmentedTabs items={TABS} value={tab} onValueChange={onTab} aria-label="Shopping views" />
			{tab === "groceries" && grouping ? (
				<GroupingMenu grouping={grouping} onGrouping={onGrouping} />
			) : null}
			<span className="flex-1" />
			{tab === "groceries" && checked > 0 ? (
				<button
					type="button"
					aria-label={`Clear ${checked} checked ${checked === 1 ? "item" : "items"}`}
					onClick={(event) => {
						onClear()
						// The button goes with the checks it cleared: focus stays in this row, on the tab.
						event.currentTarget.parentElement
							?.querySelector<HTMLElement>("[role=tab][aria-selected=true]")
							?.focus({ preventScroll: true })
					}}
					className="press-scale hover-wash -mr-sm flex min-h-(--touch-target) shrink-0 items-center rounded-capsule px-sm text-subtitle text-label-primary desktop:min-h-8"
				>
					{/* Native's ViewThatFits: "Clear 3 checked" where it fits, else "Clear 3", and "Clear" on
					    the narrowest screens. In rem, so a larger text size drops a word sooner. */}
					Clear
					<span className="flex @max-[19.5rem]/tabs:hidden">
						&nbsp;
						<RollingCount value={checked} />
					</span>
					<span className="@max-[24rem]/tabs:hidden">&nbsp;checked</span>
				</button>
			) : null}
		</div>
	)
}

/** The list admits when it stopped keeping up: calm, warm neutral, never error chrome. */
export function StaleHint({ message }: { message: string }) {
	return (
		<p
			className={cn(
				"mx-xl mb-md rounded-[20px] bg-muted px-md py-sm text-subtitle text-label-primary shadow-hairline",
				"desktop:mx-lg",
				READING_INSET,
			)}
		>
			{message}
		</p>
	)
}
