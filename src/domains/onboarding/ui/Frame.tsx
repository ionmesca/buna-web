// The onboarding page: back, the plain stepper and Skip on one row; the title (a display title, so
// no period); the body; one primary and at most one quiet secondary. On a phone they are pinned at
// the bottom; on a wide screen they follow the content, and stay in the window when a tall step
// scrolls (prototype v5.4: the body scrolls, the actions stay). A 24 px scroll edge fades the body
// out above them. The column is the phone's width on every screen, centred, at the phone's type
// size (comfortable density), as the prototype's desktop frame.
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Button } from "@/design-system/primitives/button"

/** The prototype's onboarding title: 34 px extra bold on a phone, 44 px on a wide screen. */
export const ONBOARDING_TITLE =
	"text-balance font-extrabold text-[2.125rem] text-label-primary leading-[1.06] tracking-[-0.026em] sm:text-[2.75rem] sm:tracking-[-0.03em]"

export function Stepper({ at, of }: { at: number; of: number }) {
	return (
		<div
			role="progressbar"
			aria-label="Progress"
			aria-valuemin={1}
			aria-valuemax={of}
			aria-valuenow={at}
			aria-valuetext={`Step ${at} of ${of}`}
			className="flex flex-1 gap-1"
		>
			{Array.from({ length: of }, (_, index) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed segments
					key={index}
					className={cn(
						"h-1 flex-1 rounded-capsule transition-colors duration-(--dur-color) ease-out",
						index < at ? "bg-brand" : "bg-muted",
					)}
				/>
			))}
		</div>
	)
}

export interface FrameProps {
	title: ReactNode
	/** The title as plain words, when `title` carries markup (the green key word). */
	titleText?: string
	step?: { at: number; of: number }
	onBack?: () => void
	onSkip?: () => void
	skipping?: boolean
	primary?: ReactNode
	secondary?: ReactNode
	children?: ReactNode
	className?: string
}

export function Frame({
	title,
	titleText,
	step,
	onBack,
	onSkip,
	skipping,
	primary,
	secondary,
	children,
	className,
}: FrameProps) {
	const heading = useRef<HTMLHeadingElement>(null)
	// A step change moves focus to the new title, so a screen reader hears where it landed.
	useEffect(() => {
		heading.current?.focus({ preventScroll: true })
	}, [])
	return (
		// The cover layer has no shell frame, so the step is the page's one main landmark.
		<main
			id="main"
			data-density="comfortable"
			className={cn("flex min-h-dvh flex-col bg-background", className)}
		>
			<div className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col px-xl pt-sm sm:pt-10">
				<div className="-mx-sm flex h-(--touch-target) items-center gap-md">
					<div className="w-12 shrink-0">
						{onBack ? (
							<IconButton icon="chevronLeft" aria-label="Back" register="chrome" onClick={onBack} />
						) : null}
					</div>
					{step ? <Stepper at={step.at} of={step.of} /> : <div className="flex-1" />}
					<div className="flex w-12 shrink-0 justify-end">
						{onSkip ? (
							<Button
								variant="quiet"
								size="md"
								className="px-sm"
								onClick={onSkip}
								disabled={skipping}
							>
								Skip
							</Button>
						) : null}
					</div>
				</div>
				<h1
					ref={heading}
					tabIndex={-1}
					aria-label={titleText}
					className={cn(ONBOARDING_TITLE, "mt-lg outline-none")}
				>
					{title}
				</h1>
				<div className="flex flex-col pt-xxl max-sm:flex-1">{children}</div>
				{primary || secondary ? (
					<div className="sticky bottom-0 -mx-xl mt-xxl flex flex-col items-stretch gap-xs bg-background px-xl pt-lg pb-[max(var(--spacing-xxl),env(safe-area-inset-bottom))] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-linear-to-t before:from-background before:to-transparent">
						{primary}
						{secondary}
					</div>
				) : null}
			</div>
		</main>
	)
}

/** The step's one filled button. */
export function PrimaryButton(props: React.ComponentProps<typeof Button>) {
	return (
		<Button
			variant="affirmative"
			size="md"
			{...props}
			className={cn("min-h-12 w-full", props.className)}
		/>
	)
}

/** The quiet second choice under the primary. */
export function SecondaryButton(props: React.ComponentProps<typeof Button>) {
	return <Button variant="quiet" size="md" {...props} className={cn("w-full", props.className)} />
}
