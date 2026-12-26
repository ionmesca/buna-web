// The Read page's chrome, per frame. Phone: ‹ and ⋯ circles pinned over the hero (a dark scrim
// circle over a photo, the calm card circle over a plate and once the photo has scrolled away, over
// a top dissolve the rows melt into), the body clearing the floating bar. Desktop: the sticky 48 px
// bar and a body measured from the page's own width.
import {
	type ComponentProps,
	type MouseEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type BarModel, DesktopReadBar } from "./ReadBar"
import type { ReadBack } from "./read-page-props"

const CIRCLE =
	"grid size-(--touch-target) shrink-0 cursor-pointer place-items-center rounded-full transition-[scale,background-color,color] duration-(--dur-snappy-press) ease-snappy active:scale-(--press-scale-chrome)"
const CARD_FACE =
	"bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)]"
// Over a photo the scrim face, until the photo scrolls away (PhonePage marks its nav row `data-past`).
const circleFace = (overPhoto: boolean) =>
	overPhoto
		? "bg-scrim-photo text-ink-on-solid group-data-[past]/nav:bg-card group-data-[past]/nav:text-label-primary group-data-[past]/nav:shadow-[var(--shadow-hairline),var(--shadow-detached)]"
		: CARD_FACE

/** Back to the room: a real link (new tab, copy address) whose plain click runs the host's go. */
export function BackLink({
	back,
	circle,
	overPhoto,
}: {
	back: ReadBack
	circle?: boolean
	overPhoto?: boolean
}) {
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		back.go()
	}
	if (circle)
		return (
			<a
				href={back.href}
				onClick={onClick}
				aria-label={`Back to ${back.label}`}
				className={cn(CIRCLE, circleFace(Boolean(overPhoto)))}
			>
				<Icon name="chevronLeft" size="lg" />
			</a>
		)
	return (
		<a
			href={back.href}
			onClick={onClick}
			className="shrink-0 rounded-chip text-label-secondary [@media(hover:hover)]:hover:text-label-primary"
		>
			{back.label}
		</a>
	)
}

/** The desktop bar's leading crumb (the shell's deep-page header): "Library › Lemony chickpea stew". */
export function Crumb({ back, title }: { back?: ReadBack; title?: string }) {
	return (
		<p className="flex min-w-0 items-center gap-xs text-subtitle-strong text-label-primary">
			{back ? <BackLink back={back} /> : null}
			{back && title ? (
				<span aria-hidden className="text-label-secondary">
					›
				</span>
			) : null}
			{title ? (
				<span data-crumb-title className="truncate">
					{title}
				</span>
			) : null}
		</p>
	)
}

/** The ⋯ that opens the recipe menu: a circle on the phone, a chrome chip on the desktop. The
 *  menu's trigger renders through it, so its handlers, ref and aria are spread on. */
export function MenuTrigger({
	circle,
	overPhoto,
	...props
}: { circle?: boolean; overPhoto?: boolean } & ComponentProps<"button">) {
	if (circle)
		return (
			<button
				{...props}
				type="button"
				aria-label="Recipe actions"
				className={cn(CIRCLE, circleFace(Boolean(overPhoto)))}
			>
				<Icon name="more" size="lg" />
			</button>
		)
	return (
		<Button
			{...props}
			variant="chrome"
			size="icon-sm"
			className="size-8"
			aria-label="Recipe actions"
		>
			<Icon name="more" />
		</Button>
	)
}

/** Native RecipeReadView's chrome-pinned top dissolve, there only once the hero has scrolled away:
 *  rows resolve into the page under the circles, with no hard line and nothing behind the clock. */
function TopDissolve() {
	return (
		<div
			aria-hidden
			className="edge-fade-top absolute inset-x-0 top-0 h-[calc(env(safe-area-inset-top)+120px)] opacity-0 transition-opacity duration-(--dur-color) ease-out [--edge-plateau:45%] group-data-[past]/nav:opacity-100"
		/>
	)
}

/** Whether the hero's photo has scrolled out from under the circles (whichever element scrolls). */
function usePastHero() {
	const sentinel = useRef<HTMLDivElement>(null)
	const [past, setPast] = useState(false)
	useEffect(() => {
		const node = sentinel.current
		if (!node || typeof IntersectionObserver === "undefined") return
		const observer = new IntersectionObserver(([entry]) => setPast(!entry?.isIntersecting))
		observer.observe(node)
		return () => observer.disconnect()
	}, [])
	return { sentinel, past }
}

export function PhonePage(props: {
	hero: ReactNode
	back?: ReactNode
	menu?: ReactNode
	bar?: ReactNode
	busy?: boolean
	children: ReactNode
}) {
	const { sentinel, past } = usePastHero()
	return (
		<article
			aria-busy={props.busy || undefined}
			className="@container/read relative min-h-dvh bg-background"
		>
			<div
				ref={sentinel}
				aria-hidden
				className="pointer-events-none absolute top-0 h-[calc(min(98vw,56dvh)-80px)] w-px"
			/>
			<div
				data-past={past || undefined}
				className="group/nav pointer-events-none sticky top-0 z-20 h-0"
			>
				<TopDissolve />
				<div className="relative flex items-center justify-between px-(--chrome-edge-inset) pt-[calc(env(safe-area-inset-top)+var(--spacing-xs))] *:pointer-events-auto">
					{props.back ?? <span />}
					{props.menu}
				</div>
			</div>
			{props.hero}
			<div className="flex flex-col gap-10 px-(--chrome-edge-inset) pt-sm pb-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+env(safe-area-inset-bottom)+var(--spacing-xxl))]">
				{props.children}
			</div>
			{props.bar}
		</article>
	)
}

export function DesktopPage(props: {
	/** The recipe's name; the card it stands on beside a list is called by it (ListDetail). */
	name?: string
	leading: ReactNode
	trailing?: ReactNode
	menu?: ReactNode
	model?: BarModel
	busy?: boolean
	children: ReactNode
}) {
	return (
		<article
			aria-busy={props.busy || undefined}
			aria-label={props.name}
			// Never shrunk to the window by the shell's column: the bar holds only as long as this does.
			className="@container/read relative flex min-h-full shrink-0 flex-col bg-background"
		>
			<DesktopReadBar
				model={props.model}
				leading={props.leading}
				menu={props.menu}
				trailing={props.trailing}
			/>
			{/* A recipe is read at arm's length, so its words keep the phone's sizes. */}
			<div
				data-density="comfortable"
				className="mx-auto flex w-full max-w-[680px] flex-col gap-10 px-[28px] pt-[22px] pb-[72px] [&>:first-child]:-mb-3.5"
			>
				{props.children}
			</div>
		</article>
	)
}

export function CloseButton({ onClick }: { onClick(): void }) {
	return (
		<Button variant="quiet" size="icon-sm" aria-label="Close" onClick={onClick}>
			<Icon name="close" />
		</Button>
	)
}
