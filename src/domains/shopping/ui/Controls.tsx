// The list's controls. Desktop: Groceries / Pantry, the grouping switch naming its mode and Clear N checked
// stand in the header beside the title, then Share (only when the list has a live public link) and the
// units control naming the lens in force. Phone: Groceries / Pantry is one switch across the page, Share
// stands beside the room's name, and grouping, units and Clear are behind that name (shopping-options.ts).
import { useEffect, useState } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { IconButton } from "@/design-system/components/IconButton"
import { RollingCount } from "@/design-system/components/RollingCount"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { showToast } from "@/design-system/components/Toast"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { READING_INSET } from "@/design-system/layout"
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
function ShareButton({ url, frame }: { url: string | undefined; frame: Frame }) {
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
			{...(frame === "desktop"
				? { register: "chrome", size: "desktop" }
				: { register: "round", size: "touch" })}
			onClick={() => (url ? void share(url) : setAsked(true))}
		/>
	)
}

export function HeaderControls({
	frame,
	tab,
	shareUrl,
	filled,
	lens,
	onLens,
}: {
	frame: Frame
	tab: ShoppingTab
	/** The list's public link: null for none, undefined while it is on its way. */
	shareUrl: string | null | undefined
	/** The list has lines, so there are amounts to show. */
	filled: boolean
	lens: UnitsLens
	onLens(lens: UnitsLens): void
}) {
	// Pantry rows carry no amounts and the link shares the grocery list: nothing to hold here.
	if (tab === "pantry") return null
	const shared = shareUrl !== null ? <ShareButton url={shareUrl} frame={frame} /> : null
	if (frame === "mobile" || !filled) return shared
	return (
		<div className="flex items-center gap-xs">
			{shared}
			<UnitsMenu
				scope="list"
				lens={lens}
				onPick={onLens}
				align="end"
				trigger={
					<button
						type="button"
						aria-label={`Units: ${LENSES.get(lens)?.label ?? "Original"}`}
						className="press-scale hover-wash flex h-(--icon-button) items-center gap-xs rounded-capsule px-sm text-subtitle text-label-secondary data-open:bg-muted"
					>
						{LENSES.get(lens)?.label ?? "Original"}
						<Icon name="chevronDown" size="xs" />
					</button>
				}
			/>
		</div>
	)
}

const TABS = [
	{ value: "groceries", label: "Groceries" },
	{ value: "pantry", label: "Pantry" },
] as const

export const GROUPINGS = [
	{ value: "aisle", label: "By aisle", short: "Aisle", icon: "shopping" },
	{ value: "recipe", label: "By recipe", short: "Recipe", icon: "library" },
] as const satisfies readonly { value: Grouping; label: string; short: string; icon: IconName }[]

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
					className="press-scale hover-wash flex min-h-8 items-center gap-xs rounded-capsule px-md text-subtitle text-label-secondary data-open:bg-muted @max-[19.5rem]/tabs:px-xs"
				>
					{current.short}
					<Icon name="chevronDown" size="xs" />
				</button>
			}
		/>
	)
}

interface TabRowProps {
	tab: ShoppingTab
	onTab(tab: ShoppingTab): void
	/** Shown once the list has lines. */
	grouping?: Grouping
	onGrouping(grouping: Grouping): void
	/** Checked lines on the loaded list; Clear shows only above zero. */
	checked: number
	onClear(): void
}

export const clearLabel = (checked: number) =>
	`Clear ${checked} checked ${checked === 1 ? "item" : "items"}`

/** A Clear button goes with the checks it cleared: focus moves to the switch over the list. */
export function clearFrom(onClear: () => void) {
	onClear()
	document
		.querySelector<HTMLElement>("[data-shopping-tabs] [role=tab][aria-selected=true]")
		?.focus({ preventScroll: true })
}

/** The phone's switch, pinned under the room's name. */
export function RoomTabs({ tab, onTab }: Pick<TabRowProps, "tab" | "onTab">) {
	return (
		<div data-shopping-tabs className="px-xl pb-md">
			<SegmentedTabs
				variant="room"
				items={TABS}
				value={tab}
				onValueChange={onTab}
				aria-label="Shopping views"
			/>
		</div>
	)
}

export function TabRow({ tab, onTab, grouping, onGrouping, checked, onClear }: TabRowProps) {
	return (
		<div data-shopping-tabs className="@container/tabs flex min-w-0 flex-1 items-center gap-xs">
			<SegmentedTabs items={TABS} value={tab} onValueChange={onTab} aria-label="Shopping views" />
			{tab === "groceries" && grouping ? (
				<GroupingMenu grouping={grouping} onGrouping={onGrouping} />
			) : null}
			<span className="flex-1" />
			{tab === "groceries" && checked > 0 ? (
				<button
					type="button"
					aria-label={clearLabel(checked)}
					onClick={() => clearFrom(onClear)}
					className="press-scale hover-wash -mr-sm flex min-h-8 shrink-0 items-center rounded-capsule px-sm text-subtitle text-label-primary"
				>
					{/* "Clear 3 checked" where it fits, else "Clear 3", and "Clear" in the narrowest header. */}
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
				"desktop:mx-lg desktop:mt-sm",
				READING_INSET,
			)}
		>
			{message}
		</p>
	)
}
