// The Read page's action bar (native FloatingGlassBar+Recipe): the primary (Cook, or Add to plan
// for a suggested meal), then Mark as cooked and Swap for a plan meal whose turn allows them, and
// the cart's "+N" only for a recipe with no meal behind it (a planned meal's ingredients are already
// on the list). On the phone it is the floating glass capsule where the tabs were, beside the +; on
// the desktop it is a sticky 48 px bar at the top of the page (decision 2026-10-04-s6-read-page-web),
// where the cart reads "Add 5 to shopping list" in full.
import type { ReactNode } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"

export interface BarModel {
	primary: { kind: "cook" | "resume" | "accept"; run(): void; shortcut?: string }
	markCooked?: () => void
	swap?: () => void
	cart?: { count: number; run(): void }
}

const PRIMARY = {
	cook: { label: "Cook", spoken: "Start cooking", icon: "play" },
	resume: { label: "Back to cooking", spoken: "Back to cooking", icon: "play" },
	accept: { label: "Add to plan", spoken: "Add to plan", icon: "check" },
} as const

const cartLabel = (count: number) =>
	`Add ${count} ${count === 1 ? "ingredient" : "ingredients"} to shopping list`

const PHONE_CONTROL =
	"grid h-full shrink-0 cursor-pointer grid-flow-col place-items-center gap-xs rounded-capsule px-sm text-label-secondary transition-[scale,background-color] duration-(--dur-snappy-press) ease-snappy active:scale-(--press-scale-chrome) active:bg-chrome-press-wash"

/** The phone's floating capsule, standing where the tabs were (they recede on a deep page). It
 *  renders on the body, beside the shell's chrome: inside `main` the page's edge fade painted over
 *  it and the bar read as faded (owner report, 2026-11-12). Its controls fill it, with the same room on
 *  every side: 8, and 4 on the smallest phones, whose bar is lower. */
export function PhoneReadBar({ model }: { model: BarModel }) {
	const primary = PRIMARY[model.primary.kind]
	// The pill of a cook in hand stands right over this bar and says it already (CookInHand.tsx).
	const label = model.primary.kind === "resume" ? PRIMARY.cook.label : primary.label
	const crowded = Boolean(model.markCooked || model.cart)
	return createPortal(
		<div
			role="toolbar"
			aria-label="Recipe"
			className="material-chrome fixed right-[calc(var(--chrome-edge-inset)+var(--chrome-orb-diameter)+var(--chrome-gap))] bottom-[calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom))] left-(--chrome-edge-inset) z-30 @container/bar flex h-(--chrome-height) items-center gap-xs rounded-capsule p-[max(var(--spacing-xs),calc((var(--chrome-height)-50px)/2))] [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]"
		>
			<button
				type="button"
				aria-label={primary.spoken}
				onClick={model.primary.run}
				className="flex h-full min-w-0 flex-1 cursor-pointer items-center justify-center gap-sm rounded-capsule bg-action-affirmative px-md text-row-title text-ink-on-solid transition-[scale] duration-(--dur-snappy-press) ease-snappy active:scale-(--press-scale-chrome)"
			>
				<Icon
					name={primary.icon}
					active={primary.icon === "play"}
					className="@max-[180px]/bar:hidden"
				/>
				<span className="truncate">{label}</span>
			</button>
			{model.markCooked ? (
				<button
					type="button"
					aria-label="Mark as cooked"
					onClick={model.markCooked}
					className={PHONE_CONTROL}
				>
					<Icon name="done" size="lg" />
				</button>
			) : null}
			{model.swap ? (
				<button
					type="button"
					aria-label="Swap this meal"
					onClick={model.swap}
					className={PHONE_CONTROL}
				>
					{/* The one side verb that spells itself out, so the one that gives way (native): beside
					    another control, or on a narrow phone, it is its glyph and the primary keeps its words. */}
					{crowded ? null : (
						<span className="contents @max-[236px]/bar:hidden">
							<Icon name="swap" />
							<span className="text-subtitle-strong text-label-primary">Swap</span>
						</span>
					)}
					<span className={cn("hidden", crowded ? "grid" : "@max-[236px]/bar:grid")}>
						<Icon name="swap" size="lg" />
					</span>
				</button>
			) : null}
			{model.cart ? (
				<button
					type="button"
					aria-label={cartLabel(model.cart.count)}
					onClick={model.cart.run}
					className={cn(PHONE_CONTROL, "px-md")}
				>
					<Icon name="addToShopping" size="lg" />
					<span className="text-subtitle-strong tabular">{model.cart.count}</span>
				</button>
			) : null}
		</div>,
		document.body,
	)
}

/** The desktop's sticky bar: where you came from on the left, the verbs and the menu on the right. */
export function DesktopReadBar(props: {
	model?: BarModel
	leading: ReactNode
	menu?: ReactNode
	trailing?: ReactNode
}) {
	const { model } = props
	const primary = model ? PRIMARY[model.primary.kind] : undefined
	return (
		<div
			role="toolbar"
			aria-label="Recipe"
			className="card-bar sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-[6px] bg-background px-lg"
		>
			<div className="flex min-w-0 flex-1 items-center">{props.leading}</div>
			{model?.markCooked ? (
				<Button variant="chrome" size="sm" onClick={model.markCooked}>
					<Icon name="done" />
					Mark as cooked
				</Button>
			) : null}
			{model?.swap ? (
				<Button variant="chrome" size="sm" aria-label="Swap this meal" onClick={model.swap}>
					<Icon name="swap" />
					Swap
				</Button>
			) : null}
			{model?.cart ? (
				// The bar has the room the phone's capsule lacks: native's own label, which is its name.
				<Button variant="chrome" size="sm" onClick={model.cart.run}>
					<Icon name="addToShopping" />
					<span>
						Add <span className="tabular">{model.cart.count}</span> to shopping list
					</span>
				</Button>
			) : null}
			{props.menu}
			{model && primary ? (
				<Button
					variant="affirmative"
					size="sm"
					aria-label={primary.spoken}
					onClick={model.primary.run}
				>
					<Icon name={primary.icon} active={primary.icon === "play"} />
					{primary.label}
					{model.primary.shortcut ? (
						<kbd
							aria-hidden
							className="ml-xs rounded-xs bg-ink-on-solid/20 px-xs font-sans text-caption uppercase"
						>
							{model.primary.shortcut}
						</kbd>
					) : null}
				</Button>
			) : null}
			{props.trailing}
		</div>
	)
}
