// The in-content switch at the top of a screen (Plan / History, Groceries / Pantry) and the
// settings-sized segmented control. Native: SplitTabBar.swift (variant "tabs": a muted capsule
// slides under the active label) and AppSegmented (variant "segmented": a card pill on a muted
// track, equal-width cells). Flat in content; glass stays on chrome.
// Base UI Tabs gives roles, roving focus and arrow keys; arrows move the selection. The pill slides
// on the native spring when a pointer chooses; a key press jumps it (keyboard moves are frequent).
// The words take the press, not the tab: the pill is measured as it slides, and scaling its box
// under it would throw the measure off.
import { Tabs } from "@base-ui/react/tabs"
import { LayoutGroup, MotionConfig, motion } from "motion/react"
import { type ReactNode, useId, useState } from "react"
import { cn } from "../cn"
import { spring } from "../motion"
import { CountBadge } from "./CountBadge"

export interface SegmentedTabsItem<V extends string> {
	value: V
	label: string
	/** An attention count beside the label (0 or undefined shows nothing). */
	badge?: number
}

export type SegmentedTabsVariant = "tabs" | "segmented"

export interface SegmentedTabsProps<V extends string> {
	items: readonly SegmentedTabsItem<V>[]
	value: V
	onValueChange: (value: V) => void
	/** Names the tab list ("Plan views"). */
	"aria-label": string
	variant?: SegmentedTabsVariant
	/** Panels (`SegmentedTabsPanel`), when the tabs own their content. */
	children?: ReactNode
	className?: string
}

const LIST: Record<SegmentedTabsVariant, string> = {
	tabs: "flex items-center gap-xs",
	segmented:
		"grid auto-cols-fr grid-flow-col gap-0.5 rounded-[calc(var(--radius-chip)+2px)] bg-muted p-0.5",
}

const TAB: Record<SegmentedTabsVariant, string> = {
	tabs: "px-md py-sm",
	segmented: "justify-center px-sm py-1.75",
}

const PILL: Record<SegmentedTabsVariant, string> = {
	tabs: "rounded-capsule bg-muted",
	segmented: "card-surface rounded-chip",
}

const SPRING = { tabs: spring("snappy-selection"), segmented: spring("snappy-segment") } as const

export function SegmentedTabs<V extends string>({
	items,
	value,
	onValueChange,
	"aria-label": label,
	variant = "tabs",
	children,
	className,
}: SegmentedTabsProps<V>) {
	const pillId = `${useId()}-pill`
	const [byKey, setByKey] = useState(false)
	const transition = byKey ? { duration: 0 } : SPRING[variant]
	return (
		<Tabs.Root value={value} onValueChange={(next) => onValueChange(next as V)}>
			<MotionConfig reducedMotion="user" transition={transition}>
				<LayoutGroup id={pillId}>
					<Tabs.List
						activateOnFocus
						aria-label={label}
						onKeyDownCapture={() => setByKey(true)}
						onPointerDownCapture={() => setByKey(false)}
						className={cn(LIST[variant], className)}
					>
						{items.map((item) => (
							<Tabs.Tab
								key={item.value}
								value={item.value}
								className={cn(
									"group/tab relative isolate flex min-w-0 cursor-pointer items-center whitespace-nowrap text-tab text-label-secondary",
									"transition-colors duration-(--dur-color) ease-out hover:text-label-primary aria-selected:text-label-primary",
									variant === "tabs" ? "rounded-capsule" : "rounded-chip",
									TAB[variant],
								)}
							>
								{item.value === value ? (
									<motion.span
										layoutId="pill"
										aria-hidden="true"
										className={cn("absolute inset-0 -z-10", PILL[variant])}
									/>
								) : null}
								<span className="flex min-w-0 items-center gap-sm transition-[scale,opacity] duration-(--dur-press) ease-out group-active/tab:scale-(--press-scale) group-active/tab:opacity-(--press-opacity)">
									<span className="truncate">{item.label}</span>
									{item.badge ? <span className="sr-only">, </span> : null}
									<CountBadge count={item.badge} />
								</span>
							</Tabs.Tab>
						))}
					</Tabs.List>
				</LayoutGroup>
			</MotionConfig>
			{children}
		</Tabs.Root>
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
		<Tabs.Panel value={value} className={className}>
			{children}
		</Tabs.Panel>
	)
}
