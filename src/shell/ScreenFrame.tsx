// One screen's chrome inside the frame. Desktop: a 48 px header row on the page's card (the title,
// the screen's tabs, then its own controls at the end). Phone: the room's name, large, which opens what
// the room can do (`options`), then the one or two things done most as round buttons, and your own
// picture, which opens the household's menu. The bar stays as the page scrolls. Settings is a page over the
// rooms, so it ends with Done instead. A deep page (one layer below a tab) pins ‹ and its ⋯, the title in
// the content. Rows dissolve into the page as they reach the bar.
// Route files wrap their domain screen in it; the screen's controls read and write the URL, so the
// header and the body stay in step without sharing state.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuSection } from "@/design-system/components/AdaptiveMenu"
import { ROUND } from "@/design-system/components/IconButton"
import { opensMenu } from "@/design-system/components/menu-rows"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { AccountAvatar } from "./AccountAvatar"
import { HouseholdMenu } from "./after-paint"
import { useFrame } from "./frame"
import { couldNotOpen } from "./LoadTrouble"
import { NavLink } from "./NavLink"

export interface ScreenFrameProps {
	title: string
	/** A count beside the title (Imports: how many need you). */
	badge?: ReactNode
	/** The desktop's one header row: the screen's tabs and what narrows its list, beside the title. A
	 *  phone keeps them in a row of the screen's own, under the title. */
	tabs?: ReactNode
	/** The screen's own header controls (view toggle, ⋯). On a phone, at most two round buttons
	 *  (`IconButton register="round"`). */
	actions?: ReactNode
	/** Phone: what else the room can do, behind its name. On the desktop it stands in the header. */
	options?: readonly MenuSection[]
	/** A deep page: where ‹ goes, and the action that takes it there. */
	back?: { href: string; action: string; label: string; input?: Record<string, unknown> }
	/** Settings' own home, a page over the rooms: on a phone, Done leaves it for where you were. */
	cover?: boolean
	children: ReactNode
}

/** Your picture: the household's menu, with Settings in it. */
function Account() {
	const [open, setOpen] = useState(false)
	const close = () => setOpen(false)
	return (
		<>
			<button
				type="button"
				aria-label="Account and settings"
				aria-haspopup="dialog"
				aria-expanded={open}
				className="press-scale relative grid size-(--touch-target) shrink-0 cursor-pointer place-items-center rounded-full"
				{...opensMenu(false, () => setOpen(true))}
			>
				<AccountAvatar size="var(--touch-target)" />
			</button>
			<HouseholdMenu when={open} open={open} onClose={close} onLoadError={couldNotOpen(close)} />
		</>
	)
}

function Done() {
	const { run } = useRunAction("close_settings")
	return <Button onClick={() => void run({})}>Done</Button>
}

/** Whether the page has left its top. One change each way, never one per scrolled frame. */
function useScrolled() {
	const top = useRef<HTMLDivElement>(null)
	const [scrolled, setScrolled] = useState(false)
	useEffect(() => {
		const node = top.current
		if (!node) return
		const observer = new IntersectionObserver(([entry]) => setScrolled(!entry?.isIntersecting))
		observer.observe(node)
		return () => observer.disconnect()
	}, [])
	return { top, scrolled }
}

/** The phone's pinned bar on the page's own ground. In Chat it stays in sight while an iPhone's keyboard is
 *  up (domains/chat/ui/keyboard.ts), further down the page, and covers what would show above it behind
 *  the clock. Under it rows dissolve once the page scrolls; at
 *  rest the first row stays crisp. */
function TopBar({ page, children }: { page?: boolean; children: ReactNode }) {
	const { top, scrolled } = useScrolled()
	return (
		<>
			<div ref={top} aria-hidden="true" />
			<header
				data-top-bar={page ? "page" : "room"}
				data-scrolled={scrolled || undefined}
				className={cn(
					"sticky top-(--keyboard-top,0px) z-20 flex min-h-(--top-bar-height) items-center justify-between gap-sm bg-background px-(--chrome-edge-inset) pt-[calc(env(safe-area-inset-top)+var(--spacing-sm))] pb-sm",
					"before:absolute before:inset-x-0 before:bottom-full before:h-20 before:bg-background",
				)}
			>
				{children}
				<div aria-hidden="true" className="scroll-edge edge-fade-top" />
			</header>
		</>
	)
}

type BarProps = Omit<ScreenFrameProps, "children">

const NAME = "min-w-0 text-room text-label-primary text-balance"

/** Where the person's own text size is large, a room's name grows only as far as the buttons beside it:
 *  a letter is a little over half as wide as it is tall, and the arrow takes 24 px. */
const ROOM_NAME = cn(
	NAME,
	"[font-size:min(var(--text-room),calc((100cqi-24px)/(var(--letters)*0.54)))]",
)

/** The room's name. With `options` it is the button that opens them. */
function RoomName({ title, options }: Pick<BarProps, "title" | "options">) {
	const letters = { "--letters": title.length } as CSSProperties
	if (!options?.length)
		return (
			<h1 className={ROOM_NAME} style={letters}>
				{title}
			</h1>
		)
	return (
		<h1 className={ROOM_NAME} style={letters}>
			<AdaptiveMenu
				label={title}
				sections={options}
				trigger={
					<button
						type="button"
						className="press-scale flex cursor-pointer items-center gap-sm rounded-chip"
					>
						{title}
						<Icon name="chevronDown" size="sm" className="mt-1 text-label-secondary" />
					</button>
				}
			/>
		</h1>
	)
}

function MobileBar({ title, badge, actions, options, back, cover }: BarProps) {
	if (back)
		return (
			<>
				<TopBar page>
					<NavLink
						back
						href={back.href}
						action={back.action}
						input={back.input}
						aria-label={`Back to ${back.label}`}
						className={cn(
							ROUND,
							"relative isolate grid size-(--touch-target) place-items-center rounded-full",
						)}
					>
						<Icon name="chevronLeft" size="lg" />
					</NavLink>
					{actions}
				</TopBar>
				{/* A line tall before its name is known, so nothing under it moves when the name comes. */}
				<div className="flex items-center gap-sm px-(--chrome-edge-inset) pt-xs pb-md">
					<h1 className={cn(NAME, "min-h-lh")}>{title}</h1>
					{badge}
				</div>
			</>
		)
	return (
		<TopBar>
			<div className="@container flex min-w-0 flex-1 items-center gap-sm">
				<RoomName title={title} options={options} />
				{badge}
			</div>
			{cover ? (
				<Done />
			) : (
				<fieldset aria-label={`${title} actions`} className="flex shrink-0 items-center gap-sm">
					{actions}
					<Account />
				</fieldset>
			)}
		</TopBar>
	)
}

/** No line under it until something has scrolled there (`card-bar`, shell.css). */
function DesktopBar({ title, badge, tabs, actions, back }: BarProps) {
	return (
		<header className="card-bar sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-md bg-background px-lg">
			<div className={cn("flex min-w-0 items-center gap-sm", tabs ? "shrink-0" : "flex-1")}>
				<h1 className="flex min-w-0 items-center gap-xs truncate text-subtitle-strong text-label-primary">
					{back ? (
						<>
							<NavLink
								back
								href={back.href}
								action={back.action}
								input={back.input}
								className="rounded-chip text-label-secondary hover:text-label-primary"
							>
								{back.label}
							</NavLink>
							<span aria-hidden="true" className="text-label-secondary">
								›
							</span>
						</>
					) : null}
					<span className="truncate">{title}</span>
				</h1>
				{badge}
			</div>
			{tabs ? <div className="flex min-w-0 flex-1 items-center gap-xs">{tabs}</div> : null}
			{actions ? (
				<div data-end="actions" className="flex min-w-0 items-center gap-sm">
					{actions}
				</div>
			) : null}
		</header>
	)
}

/** The bar changes with the frame; the page under it stays mounted, with what is typed in it. */
export function ScreenFrame({ children, ...bar }: ScreenFrameProps) {
	return (
		<>
			{useFrame() === "desktop" ? <DesktopBar {...bar} /> : <MobileBar {...bar} />}
			{children}
		</>
	)
}
