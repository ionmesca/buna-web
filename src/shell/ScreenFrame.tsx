// One screen's chrome inside the frame. Desktop: a 48 px header row (the title, then the screen's
// own controls). Phone: the native TopBar, pinned: the title at full size, then one glass pill with
// the screen's controls and the account door as its last cell. Settings is a page over the rooms
// (native's full-screen cover), so it ends with Done instead. A deep page (native DeepPageNav, one
// layer below a tab) pins ‹ and its ⋯ as card circles, the title in the content. Rows dissolve into
// the page as they reach the bar.
// Route files wrap their domain screen in it; the screen's controls read and write the URL, so the
// header and the body stay in step without sharing state.
import { type ReactNode, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { TopBarPill } from "@/design-system/components/TopBarPill"
import { Icon } from "@/design-system/icons/Icon"
import { Button, buttonVariants } from "@/design-system/primitives/button"
import { AccountAvatar } from "./AccountAvatar"
import { useFrame } from "./frame"
import { NavLink } from "./NavLink"

export interface ScreenFrameProps {
	title: string
	/** A count beside the title (Imports: how many need you). */
	badge?: ReactNode
	/** The screen's own header controls (tabs, view toggle, ⋯). On a phone they ride the top bar's
	 *  pill (chrome icon buttons, at most two), or stand beside ‹ on a deep page, so a ⋯ there wears
	 *  the same card circle. */
	actions?: ReactNode
	/** A deep page: where ‹ goes, and the action that takes it there. */
	back?: { href: string; action: string; label: string; input?: Record<string, unknown> }
	/** Settings' own home, a page over the rooms: on a phone, Done leaves it for where you were. */
	cover?: boolean
	children: ReactNode
}

/** The account door (native TopBarControlPill's terminal disc). */
function Account() {
	return (
		<NavLink
			href="/settings"
			action="go_settings"
			aria-label="Account and settings"
			className="relative grid size-(--bar-secondary) shrink-0 place-items-center rounded-full after:absolute after:inset-0 after:rounded-[inherit] after:transition-[background-color] after:duration-(--dur-press) after:ease-out active:after:bg-chrome-press-wash"
		>
			{/* The pill's own edge ends the disc; a second line there would double it. */}
			<AccountAvatar size="var(--bar-secondary)" className="after:hidden" />
		</NavLink>
	)
}

function Done() {
	const { run } = useRunAction("close_settings")
	return (
		<Button variant="chrome" onClick={() => void run({})}>
			Done
		</Button>
	)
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

/** The phone's pinned bar on the page's own ground. Under it rows dissolve once the page scrolls; at
 *  rest the first row stays crisp. */
function TopBar({ children }: { children: ReactNode }) {
	const { top, scrolled } = useScrolled()
	return (
		<>
			<div ref={top} aria-hidden="true" />
			<header className="sticky top-0 z-20 flex min-h-[calc(env(safe-area-inset-top)+var(--bar-secondary)+var(--spacing-sm)*2)] items-center justify-between gap-sm bg-background px-(--chrome-edge-inset) pt-[calc(env(safe-area-inset-top)+var(--spacing-sm))] pb-sm">
				{children}
				<div
					aria-hidden="true"
					data-scrolled={scrolled || undefined}
					className="edge-fade-top absolute inset-x-0 top-full h-xxl opacity-0 transition-opacity duration-(--dur-color) ease-out data-scrolled:opacity-100"
				/>
			</header>
		</>
	)
}

function MobileScreen({ title, badge, actions, back, cover, children }: ScreenFrameProps) {
	const heading = "min-w-0 text-title text-label-primary text-balance"
	if (back)
		return (
			<>
				<TopBar>
					<NavLink
						href={back.href}
						action={back.action}
						input={back.input}
						aria-label={`Back to ${back.label}`}
						className={buttonVariants({ variant: "chrome", size: "icon" })}
					>
						<Icon name="chevronLeft" size="lg" />
					</NavLink>
					{actions}
				</TopBar>
				{/* A line tall before its name is known, so nothing under it moves when the name comes. */}
				<div className="flex items-center gap-sm px-(--chrome-edge-inset) pt-xs pb-md">
					<h1 className={`${heading} min-h-lh`}>{title}</h1>
					{badge}
				</div>
				{children}
			</>
		)
	return (
		<>
			<TopBar>
				<div className="flex min-w-0 items-center gap-sm">
					<h1 className={heading}>{title}</h1>
					{badge}
				</div>
				{cover ? (
					<Done />
				) : (
					<TopBarPill aria-label={`${title} actions`} end={<Account />} className="shrink-0">
						{actions}
					</TopBarPill>
				)}
			</TopBar>
			{children}
		</>
	)
}

function DesktopScreen({ title, badge, actions, back, children }: ScreenFrameProps) {
	return (
		<>
			<header className="sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-sm border-b-(length:--hairline) border-divider bg-background px-lg">
				<div className="flex min-w-0 flex-1 items-center gap-sm">
					<h1 className="flex min-w-0 items-center gap-xs truncate text-subtitle-strong text-label-primary">
						{back ? (
							<>
								<NavLink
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
				{actions}
			</header>
			{children}
		</>
	)
}

export function ScreenFrame(props: ScreenFrameProps) {
	return useFrame() === "desktop" ? <DesktopScreen {...props} /> : <MobileScreen {...props} />
}
