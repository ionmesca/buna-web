// The in-content switch at the top of a screen (Plan / History, Groceries / Pantry) and the
// settings-sized segmented control. Native: SplitTabBar.swift (variant "tabs": a muted capsule
// slides under the active label) and AppSegmented (variant "segmented": a card pill on a muted
// track, equal-width cells). The web adds "room": the phone's switch under a room's name, across the
// whole width and as tall as a button. Flat in content; glass stays on chrome.
// UI SDK Tabs gives roles, roving focus and arrow keys; arrows move the selection. The pill slides
// on the native spring when a pointer chooses; a key press jumps it (keyboard moves are frequent).
// The words take the press, not the tab: the pill is measured as it slides, and scaling its box
// under it would throw the measure off. It is placed inside the list and slides in CSS, so a page that
// scrolls under a pinned row (PinnedRow) never drags it.
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { type ReactNode, useState } from "react"
import { cn } from "../cn"
import { CountBadge } from "./CountBadge"

export interface SegmentedTabsItem<V extends string> {
	value: V
	label: string
	/** An attention count beside the label (0 or undefined shows nothing). */
	badge?: number
}

export type SegmentedTabsVariant = "tabs" | "segmented" | "room"

export interface SegmentedTabsProps<V extends string> {
	items: readonly SegmentedTabsItem<V>[]
	/** None is on (null) while what shows is none of them: the Plan's calendar. */
	value: V | null
	onValueChange: (value: V) => void
	/** Names the tab list ("Plan views"). */
	"aria-label": string
	variant?: SegmentedTabsVariant
	/** Panels (`SegmentedTabsPanel`), when the tabs own their content. */
	children?: ReactNode
	className?: string
}

const LIST: Record<SegmentedTabsVariant, string> = {
	tabs: "relative isolate flex items-center gap-xs",
	segmented:
		"relative isolate grid auto-cols-fr grid-flow-col gap-0.5 rounded-[calc(var(--radius-chip)+2px)] bg-muted p-0.5",
	room: "relative isolate grid w-full auto-cols-fr grid-flow-col rounded-capsule bg-muted p-1",
}

const TAB: Record<SegmentedTabsVariant, string> = {
	tabs: "px-md py-sm",
	segmented: "justify-center px-sm py-1.75 max-[340px]:px-0",
	room: "h-(--touch-target) justify-center px-sm text-body font-medium max-[340px]:px-0",
}

/** A finger gets 44 px of height around a tab that draws less. */
const REACH =
	"relative after:absolute after:inset-x-0 after:top-1/2 after:h-(--touch-target) after:-translate-y-1/2 pointer-fine:after:hidden"

const PILL: Record<SegmentedTabsVariant, string> = {
	tabs: "rounded-capsule bg-muted duration-(--dur-snappy-selection)",
	segmented: "thumb-surface rounded-chip duration-(--dur-snappy-segment)",
	room: "thumb-surface rounded-capsule duration-(--dur-snappy-segment)",
}

export function SegmentedTabs<V extends string>({
	items,
	value,
	onValueChange,
	"aria-label": label,
	variant = "tabs",
	children,
	className,
}: SegmentedTabsProps<V>) {
	const [byKey, setByKey] = useState(false)
	return (
		<Tabs value={value} onValueChange={(next) => next && onValueChange(next as V)}>
			<TabsList
				aria-label={label}
				onKeyDownCapture={() => setByKey(true)}
				onPointerDownCapture={() => setByKey(false)}
				className={cn(LIST[variant], className)}
			>
				<TabsIndicator
					aria-hidden="true"
					className={cn(
						"absolute top-(--active-tab-top) left-0 -z-10 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left)",
						"transition-[translate,width] ease-snappy motion-reduce:transition-none",
						PILL[variant],
						byKey && "transition-none",
					)}
				/>
				{items.map((item) => (
					<TabsTab
						key={item.value}
						value={item.value}
						className={cn(
							"group/tab flex min-w-0 cursor-pointer items-center whitespace-nowrap text-tab text-label-secondary",
							"transition-colors duration-(--dur-color) ease-out hover:text-label-primary aria-selected:text-label-primary",
							variant === "segmented" ? "rounded-chip" : "rounded-capsule",
							TAB[variant],
							REACH,
						)}
					>
						<span className="flex min-w-0 items-center gap-sm max-[340px]:gap-xs transition-[scale,opacity] duration-(--dur-press) ease-out group-active/tab:scale-(--press-scale) group-active/tab:opacity-(--press-opacity)">
							<span className="truncate">{item.label}</span>
							{item.badge ? <span className="sr-only">, </span> : null}
							<CountBadge count={item.badge} />
						</span>
					</TabsTab>
				))}
			</TabsList>
			{children}
		</Tabs>
	)
}

export function SegmentedTabsPanel({
	value,
	children,
	className,
}: {
	value: string
	children: ReactNode
	className?: string
}) {
	return (
		<TabsPanel value={value} className={className}>
			{children}
		</TabsPanel>
	)
}
