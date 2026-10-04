// One screen's chrome inside the frame. Desktop: a 48 px header row (the title, then the screen's
// own controls). Phone: the native large title with the avatar door to Settings, and a small title
// that appears in the top bar once the large one scrolls away. A deep page (native DeepPageNav, one
// layer below a tab) floats ‹ and its ⋯ as card circles over the veil, the title in the content.
// Route files wrap their domain screen in it; the screen's controls read and write the URL, so the
// header and the body stay in step without sharing state.
import { type ReactNode, useEffect, useRef, useState } from "react"
import { useSession } from "@/backend"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { buttonVariants } from "@/design-system/primitives/button"
import { useFrame } from "./frame"
import { NavLink } from "./NavLink"

export interface ScreenFrameProps {
	title: string
	/** The screen's own header controls (tabs, view toggle, ⋯). On a phone's deep page they ride
	 *  the top bar beside ‹, so a ⋯ there wears the same card circle. */
	actions?: ReactNode
	/** A deep page: where ‹ goes, and the action that takes it there. */
	back?: { href: string; action: string; label: string }
	children: ReactNode
}

function Avatar() {
	const session = useSession()
	const initial = session.status === "signedIn" ? session.user.name.slice(0, 1).toUpperCase() : ""
	return (
		<NavLink
			href="/settings"
			action="go_settings"
			aria-label="Account and settings"
			className="grid size-(--touch-target) shrink-0 place-items-center rounded-full"
		>
			<span className="grid size-8 place-items-center rounded-full bg-muted text-subtitle-strong text-label-secondary">
				{initial}
			</span>
		</NavLink>
	)
}

function useScrolledPast(px: number) {
	const sentinel = useRef<HTMLDivElement>(null)
	const [past, setPast] = useState(false)
	useEffect(() => {
		const node = sentinel.current
		if (!node) return
		const observer = new IntersectionObserver(([entry]) => setPast(!entry?.isIntersecting), {
			rootMargin: `-${px}px 0px 0px 0px`,
		})
		observer.observe(node)
		return () => observer.disconnect()
	}, [px])
	return { sentinel, past }
}

function MobileScreen({ title, actions, back, children }: ScreenFrameProps) {
	const { sentinel, past } = useScrolledPast(44)
	return (
		<>
			{back ? (
				<div
					className={cn(
						"sticky top-0 z-10 flex items-center justify-between gap-xs px-lg pt-[calc(env(safe-area-inset-top)+var(--spacing-xs))] pb-xs",
						past && "material-sheet",
					)}
				>
					<NavLink
						href={back.href}
						action={back.action}
						aria-label={`Back to ${back.label}`}
						className={buttonVariants({ variant: "chrome", size: "icon" })}
					>
						<Icon name="chevronLeft" size="lg" />
					</NavLink>
					{actions ? <div className="flex items-center gap-xs">{actions}</div> : null}
				</div>
			) : (
				<div
					className={cn(
						"sticky top-0 z-10 flex h-(--bar-secondary) items-center gap-xs px-xs pt-[env(safe-area-inset-top)]",
						// Scrolled rows go under the page's own cream, not the card-white chrome: native's
						// header veil holds near-opaque (a faint ghost at most) and closes fully under Reduce
						// Transparency, which is the warm material (cream 94% over blur; solid when reduced).
						past && "material-sheet",
					)}
				>
					{/* A room's large title condenses into the bar. */}
					<span
						aria-hidden={!past}
						className={cn(
							"pointer-events-none absolute inset-x-0 text-center text-subtitle-strong text-label-primary transition-opacity duration-(--dur-color) ease-out",
							past ? "opacity-100" : "opacity-0",
						)}
					>
						{title}
					</span>
				</div>
			)}
			<div className="flex items-center gap-sm px-lg pb-sm">
				<h1 className="min-w-0 flex-1 text-title text-label-primary text-balance">{title}</h1>
				{back ? null : actions}
				{back ? null : <Avatar />}
			</div>
			<div ref={sentinel} aria-hidden="true" />
			{children}
		</>
	)
}

function DesktopScreen({ title, actions, back, children }: ScreenFrameProps) {
	return (
		<>
			<header className="sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-sm border-b-(length:--hairline) border-divider bg-background px-lg">
				<h1 className="flex min-w-0 flex-1 items-center gap-xs truncate text-subtitle-strong text-label-primary">
					{back ? (
						<>
							<NavLink
								href={back.href}
								action={back.action}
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
				{actions}
			</header>
			{children}
		</>
	)
}

export function ScreenFrame(props: ScreenFrameProps) {
	return useFrame() === "desktop" ? <DesktopScreen {...props} /> : <MobileScreen {...props} />
}
