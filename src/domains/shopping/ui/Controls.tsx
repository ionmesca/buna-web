// The list's controls (native ShoppingView top bar + shoppingTabsHeader). Header, on Groceries only
// (native's pantryInlineButtons is empty): Share (only when the list has a live public link) and the
// units control naming the lens in force, its glyph in the phone pill and its word on the desktop.
// Tab row: Groceries / Pantry, the grouping switch naming its mode, and Clear N checked at the
// trailing end of a row that never changes height, so the first check moves nothing under the finger.
// Beside the pantry rail the row ends at the list column, so Clear sits over the checks it clears.
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { showToast } from "@/design-system/components/Toast"
import { TopBarPill } from "@/design-system/components/TopBarPill"
import { Icon } from "@/design-system/icons/Icon"
import { type UnitsLens, unitsLensOptions } from "@/domains/measure"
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

export function HeaderControls({
	frame,
	tab,
	shareUrl,
	lens,
	onUnits,
}: {
	frame: Frame
	tab: ShoppingTab
	shareUrl?: string
	lens: UnitsLens
	onUnits(): void
}) {
	// Pantry rows carry no amounts and the link shares the grocery list: nothing to hold here.
	if (tab === "pantry") return null
	const size = frame === "desktop" ? "desktop" : "touch"
	const option = LENSES.get(lens)
	const buttons = (
		<>
			{shareUrl ? (
				<IconButton
					icon="share"
					aria-label="Share list"
					register="chrome"
					size={size}
					onClick={() => void share(shareUrl)}
				/>
			) : null}
			<button
				type="button"
				aria-label={`Units: ${option?.label ?? "Original"}`}
				onClick={onUnits}
				className={cn(
					"relative isolate inline-flex shrink-0 cursor-pointer items-center justify-center gap-xs rounded-full text-label-secondary",
					"before:absolute before:inset-[var(--wash-inset,0px)] before:-z-10 before:rounded-[inherit] before:transition-[background-color] before:duration-(--dur-press) before:ease-out hover:before:bg-fill-hover active:before:bg-chrome-press-wash",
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
		</>
	)
	if (frame === "desktop") return <div className="flex items-center gap-xs">{buttons}</div>
	return <TopBarPill aria-label="Shopping actions">{buttons}</TopBarPill>
}

const TABS = [
	{ value: "groceries", label: "Groceries" },
	{ value: "pantry", label: "Pantry" },
] as const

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
	onGrouping(): void
	/** Checked lines on the loaded list; Clear shows only above zero. */
	checked: number
	onClear(): void
	/** The pantry rail is showing beside the list (GroceriesBody's RAIL). */
	rail?: boolean
}) {
	return (
		<div
			className={cn(
				"@container/tabs flex min-h-(--touch-target) items-center gap-xs px-lg desktop:pt-sm",
				// The rail's column (GroceriesBody RAIL), so the row ends where the list does.
				rail && "@min-[780px]/main:pr-[calc(clamp(272px,32%,320px)+var(--spacing-lg))]",
			)}
		>
			<SegmentedTabs items={TABS} value={tab} onValueChange={onTab} aria-label="Shopping views" />
			{tab === "groceries" && grouping ? (
				<button
					type="button"
					aria-label={`Group by: ${grouping === "aisle" ? "By aisle" : "By recipe"}`}
					onClick={onGrouping}
					className="flex min-h-(--touch-target) cursor-pointer items-center gap-xs rounded-capsule px-md text-subtitle text-label-secondary transition-[scale,background-color] duration-(--dur-press) ease-out hover:bg-fill-hover active:scale-(--press-scale) desktop:min-h-8"
				>
					{grouping === "aisle" ? "Aisle" : "Recipe"}
					<Icon name="chevronDown" size="xs" />
				</button>
			) : null}
			<span className="flex-1" />
			{tab === "groceries" && checked > 0 ? (
				<button
					type="button"
					aria-label={`Clear ${checked} checked ${checked === 1 ? "item" : "items"}`}
					onClick={onClear}
					className="-mr-sm flex min-h-(--touch-target) shrink-0 cursor-pointer items-center rounded-capsule px-sm text-subtitle text-label-primary transition-[scale,background-color] duration-(--dur-press) ease-out hover:bg-fill-hover active:scale-(--press-scale) desktop:min-h-8"
				>
					Clear {checked}
					{/* Native's ViewThatFits: "Clear 3 checked" where it fits, "Clear 3" where it does not.
					    In rem, so a larger text size drops the word sooner. */}
					<span className="@max-[24rem]/tabs:hidden">&nbsp;checked</span>
				</button>
			) : null}
		</div>
	)
}

/** The list admits when it stopped keeping up: calm, warm neutral, never error chrome. */
export function StaleHint({ message }: { message: string }) {
	return (
		<p className="mx-xl mt-sm rounded-[20px] bg-muted px-md py-sm text-subtitle text-label-primary shadow-hairline">
			{message}
		</p>
	)
}
