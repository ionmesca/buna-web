// Welcome (prototype v5.2 to v5.4): the family at the counter, full bleed, the promise over it and
// the agent's own UI floating over the table: the ask, then "Planned 3 dinners", then "Wrote the
// list", in dark glass. The still poster tonight (no video file in the repo); the cards rise in one
// after another and rest. Reduced motion: everything at rest, a plain fade. The B mark appears here
// and nowhere else in onboarding. On a wide screen the photo sits right, feathered into the dark.
import type { CSSProperties } from "react"
import { cn } from "@/design-system/cn"
import { BeetMarkTile } from "@/design-system/components/BeetMark"
import { Handwritten, Signature } from "@/design-system/components/Handwriting"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import posterTall from "./assets/welcome-poster.webp"
import posterWide from "./assets/welcome-poster-4x5.webp"
import { PrimaryButton, SecondaryButton } from "./Frame"

/** The ask in the welcome picture, in the signed-in person's own voice (no fictional names). */
export const WELCOME_ASK = "Plan till Friday. I’m late on Thursday."

/** The one hero title: 34 px extra bold on a phone, 44 px on a wide screen (prototype v5.2). */
const HERO_TITLE =
	"text-balance font-extrabold text-[2.125rem] leading-[1.06] tracking-[-0.026em] sm:text-[2.75rem] sm:tracking-[-0.03em]"

const CARDS_DESCRIPTION =
	"You ask Buna to plan till Friday. Buna plans 3 dinners and writes one list for the house."

// Each card rises in once on arrival (@starting-style), one after another, and rests. Reduced
// motion: a 150 ms fade, no travel.
const RISE =
	"transition-[opacity,translate] duration-(--dur-morph) ease-out starting:translate-y-(--rise-md) starting:opacity-0 motion-reduce:duration-(--dur-press) motion-reduce:starting:translate-y-0 delay-(--delay) motion-reduce:delay-0"

function GlassCard({
	glyph,
	title,
	subtitle,
	delay,
}: {
	glyph: IconName
	title: string
	subtitle: string
	delay: number
}) {
	return (
		<div
			className={cn(
				"flex w-[17.5rem] items-center gap-md rounded-card border border-ink-on-solid/12 bg-ink-on-bright/45 p-sm pr-lg backdrop-blur-xl",
				RISE,
			)}
			style={{ "--delay": `${delay}ms` } as CSSProperties}
		>
			<span className="grid size-11 place-items-center rounded-row bg-ink-on-solid/10 text-ink-on-solid">
				<Icon name={glyph} size="md" />
			</span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-row-title text-ink-on-solid">{title}</span>
				<span className="text-subtitle text-ink-on-solid/72">{subtitle}</span>
			</span>
			<span className="grid size-6 place-items-center rounded-full bg-status-success text-ink-on-solid">
				<Icon name="check" size="xs" />
			</span>
		</div>
	)
}

function FloatingCards({ className }: { className?: string }) {
	return (
		<div aria-hidden="true" className={cn("flex flex-col items-start gap-sm", className)}>
			<div
				className={cn(
					"self-end rounded-card border border-ink-on-solid/12 bg-ink-on-bright/45 px-lg py-sm text-body text-ink-on-solid backdrop-blur-xl",
					RISE,
				)}
				style={{ "--delay": "300ms" } as CSSProperties}
			>
				{WELCOME_ASK}
			</div>
			<GlassCard glyph="plan" title="Planned 3 dinners" subtitle="Tonight to Friday" delay={700} />
			<GlassCard
				glyph="shopping"
				title="Wrote the list"
				subtitle="One list for the house"
				delay={1000}
			/>
		</div>
	)
}

export interface WelcomeStepProps {
	onStart: () => void
	onSkip: () => void
	skipping?: boolean
}

export function WelcomeStep({ onStart, onSkip, skipping }: WelcomeStepProps) {
	return (
		// The cover layer has no shell frame, so the step is the page's one main landmark.
		<main
			id="main"
			data-density="comfortable"
			className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-ink-on-bright text-ink-on-solid"
			data-theme="dark"
		>
			<picture className="absolute inset-0 -z-10 lg:left-auto lg:w-[62%]">
				<source media="(min-width: 64rem)" srcSet={posterWide} />
				<img
					src={posterTall}
					alt=""
					className="size-full object-cover object-[50%_20%] lg:object-[30%_35%]"
					fetchPriority="high"
				/>
			</picture>
			{/* Dark scrims in the near-black ink (there is no neutral black ramp token yet): the text floor over the bottom third on a phone; a
			    side feather into the dark on a wide screen. */}
			<div
				aria-hidden="true"
				className="absolute inset-0 -z-10 bg-linear-to-b from-ink-on-bright/40 via-transparent via-18% to-ink-on-bright/85 to-72% lg:bg-linear-to-r lg:from-ink-on-bright lg:from-38% lg:via-ink-on-bright/70 lg:via-48% lg:to-ink-on-bright/10"
			/>
			<div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col px-xl lg:flex-row lg:items-end lg:px-[7vw] lg:pb-[12vh]">
				<FloatingCards className="mt-auto mb-xxl self-center lg:order-2 lg:mb-[6vh] lg:ml-auto lg:self-end" />
				<div className="flex flex-col pb-[max(var(--spacing-xxl),env(safe-area-inset-bottom))] lg:w-[29rem] lg:pb-0">
					<div className="flex items-center gap-sm">
						<BeetMarkTile side={28} tone="logo" />
						<Signature height={28} weight={3.4} draw className="text-ink-on-solid" />
					</div>
					<h1 className={cn(HERO_TITLE, "mt-lg text-ink-on-solid")}>
						<span className="block">Your agent plans,</span>{" "}
						<span className="block">
							you{" "}
							<Handwritten
								text="cook"
								draw
								delay={500}
								xHeight={26}
								className="ml-[0.12em] text-logo"
							/>
						</span>
					</h1>
					<p className="sr-only">{CARDS_DESCRIPTION}</p>
					<div className="mt-xxl flex flex-col gap-xs">
						<PrimaryButton onClick={onStart}>Plan my meals</PrimaryButton>
						<SecondaryButton onClick={onSkip} disabled={skipping} className="text-ink-on-solid/80">
							Skip for now
						</SecondaryButton>
					</div>
				</div>
			</div>
		</main>
	)
}
