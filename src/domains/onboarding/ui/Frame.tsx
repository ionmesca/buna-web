// The first session's page: back and at most one quiet way on, both on the first row; the title; what
// it asks; one main button. With a `picture` it is two halves on a wide screen (the picture beside the
// words) and one column on a phone (above them). Without, one column, as wide as `wide` allows, whose
// button floats over its end. Comfortable type at every size: this is read once, from far away.
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Button, buttonVariants } from "@/design-system/primitives/button"
import "./onboarding.css"

export interface FrameProps {
	title: string
	/** One line under the title. */
	sub?: string
	onBack?: () => void
	/** The quiet way on, at the end of the first row. */
	aside?: ReactNode
	picture?: ReactNode
	/** The main button and what belongs to it. */
	footer?: ReactNode
	/** Nothing to do with the button yet: it waits out of sight. */
	waiting?: boolean
	/** A page of many things, not of one question. */
	wide?: boolean
	children?: ReactNode
}

function Title({ title, sub, centred }: { title: string; sub?: string; centred?: boolean }) {
	const heading = useRef<HTMLHeadingElement>(null)
	// A step change moves focus to the new title, so a screen reader hears where it landed.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new title is a new page
	useEffect(() => {
		heading.current?.focus({ preventScroll: true })
	}, [title])
	return (
		<div className={cn("flex flex-col gap-sm", centred && "desktop:text-center")}>
			<h1
				ref={heading}
				tabIndex={-1}
				className="text-balance text-room text-label-primary outline-none split:text-[2.75rem] split:leading-[1.08]"
			>
				{title}
			</h1>
			{sub ? <p className="text-pretty text-body text-label-secondary">{sub}</p> : null}
		</div>
	)
}

function TopRow({ onBack, aside }: Pick<FrameProps, "onBack" | "aside">) {
	if (!onBack && !aside) return null
	return (
		<div className="flex min-h-(--touch-target) items-center justify-between">
			{onBack ? (
				<IconButton
					icon="chevronLeft"
					aria-label="Back"
					register="chrome"
					onClick={onBack}
					className="-ml-sm"
				/>
			) : (
				<span />
			)}
			{aside}
		</div>
	)
}

const FOOT_ROOM = "pb-[max(var(--spacing-xl),env(safe-area-inset-bottom))]"

/** One question beside its picture. */
function Halves({ title, sub, onBack, aside, picture, footer, children }: FrameProps) {
	return (
		<div className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col px-xl pt-lg split:max-w-[74rem] ob-page">
			<TopRow onBack={onBack} aside={aside} />
			<div className="flex flex-1 flex-col split:grid split:grid-cols-2 split:items-center split:gap-20 split:pb-20">
				{picture}
				<div className="flex flex-1 flex-col split:flex-none">
					<div className="flex flex-col gap-xl pt-xxl split:pt-0">
						<Title title={title} sub={sub} />
						{children}
					</div>
					{footer ? (
						<div
							className={cn(
								"ob-foot mt-auto flex flex-col gap-xs pt-xxl split:mt-0 split:pb-0",
								FOOT_ROOM,
							)}
						>
							{footer}
						</div>
					) : null}
				</div>
			</div>
		</div>
	)
}

/** A page of things to look through. */
function Column(props: FrameProps) {
	const { title, sub, onBack, aside, footer, waiting, wide, children } = props
	return (
		<>
			<div
				className={cn(
					"mx-auto flex w-full flex-1 flex-col px-xl pt-lg pb-32",
					"has-[+_.ob-float_[role=alert]]:pb-48",
					wide ? "max-w-[72rem]" : "max-w-[30rem] desktop:max-w-[44rem]",
				)}
			>
				<TopRow onBack={onBack} aside={aside} />
				<Title title={title} sub={sub} centred />
				{children}
			</div>
			{footer ? (
				<div
					data-waiting={waiting ? "" : undefined}
					inert={waiting}
					className={cn("ob-foot ob-float fixed inset-x-0 bottom-0 z-10 px-xl pt-14", FOOT_ROOM)}
				>
					<div className="mx-auto flex w-full max-w-[26rem] flex-col gap-sm">{footer}</div>
				</div>
			) : null}
		</>
	)
}

export function Frame(props: FrameProps) {
	return (
		// The cover layer has no shell frame, so the step is the page's one main landmark.
		<main
			id="main"
			data-density="comfortable"
			className="flex min-h-dvh flex-col overflow-x-clip bg-background"
		>
			{props.picture ? <Halves {...props} /> : <Column {...props} />}
		</main>
	)
}

/** The same big button at every size: there is one on the page. Large type goes on to a second line. */
const MAIN =
	"h-auto min-h-14 py-sm text-balance whitespace-normal desktop:h-auto desktop:min-h-14 desktop:w-full"

/** The step's one filled button. `busy` takes no press, says why to who can't see it dim, and keeps the
 *  focus for when it is over. */
export function MainButton({
	busy,
	onClick,
	className,
	...props
}: React.ComponentProps<typeof Button> & { busy?: boolean }) {
	return (
		<>
			<Button
				variant="affirmative"
				size="block"
				{...props}
				aria-disabled={busy || undefined}
				onClick={busy ? undefined : onClick}
				className={cn(MAIN, "aria-disabled:cursor-not-allowed aria-disabled:opacity-40", className)}
			/>
			{busy === undefined ? null : (
				<span role="status" className="sr-only">
					{busy ? "Saving…" : ""}
				</span>
			)}
		</>
	)
}

/** The main button when it leads out of Buna. */
export function MainLink({ children, ...rest }: React.ComponentProps<"a">) {
	return (
		<a
			target="_blank"
			rel="noopener"
			{...rest}
			className={cn(buttonVariants({ variant: "affirmative", size: "block" }), MAIN)}
		>
			{children}
		</a>
	)
}

/** A quiet way round under the main button. */
export function QuietButton(props: React.ComponentProps<typeof Button>) {
	return (
		<Button
			variant="quiet"
			size="md"
			{...props}
			className={cn("h-auto px-sm whitespace-normal", props.className)}
		/>
	)
}

/** Two quiet ways side by side, one under the other once the type is large. */
export const QuietRow = ({ children }: { children: ReactNode }) => (
	<div className="flex flex-wrap gap-x-sm *:grow *:basis-36">{children}</div>
)

/** Something couldn't be saved: said beside the button that tries again. */
export function Failure({ children }: { children: string | null }) {
	if (!children) return null
	return (
		<p role="alert" className="text-pretty text-center text-body text-error-ink">
			{children}
		</p>
	)
}
