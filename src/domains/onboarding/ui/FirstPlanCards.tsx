// The first plan's cards (prototype v5 › plan): tonight as a hero with its photo (or its plate),
// the other days as rows. Each card is kept until left out; a planned card shows its check; a card
// the backend refused says "Couldn't add this one" with Retry, and the rest stay planned.

import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { RecommendationCard } from "../data"
import { type CardStatus, dayLabel } from "./plan-ui"

export interface FirstPlanCardsProps {
	cards: RecommendationCard[]
	status: (card: RecommendationCard) => CardStatus
	today: string
	onToggle: (card: RecommendationCard) => void
	onRetry: (card: RecommendationCard) => void
	retrying?: string | null
}

function CardControl({
	card,
	status,
	onToggle,
	onRetry,
	retrying,
}: {
	card: RecommendationCard
	status: CardStatus
	onToggle: () => void
	onRetry: () => void
	retrying: boolean
}) {
	if (status === "planned")
		return (
			<span className="flex items-center gap-xs text-subtitle-strong text-label-secondary">
				<Icon name="check" size="sm" className="text-status-success" />
				Planned
			</span>
		)
	if (status === "failed")
		return (
			<Button
				variant="ordinary"
				size="sm"
				className="pointer-coarse:min-h-(--touch-target)"
				onClick={onRetry}
				disabled={retrying}
			>
				Retry
			</Button>
		)
	const kept = status === "kept"
	return (
		<Button
			variant="quiet"
			size="sm"
			className="pointer-coarse:min-h-(--touch-target)"
			aria-pressed={!kept}
			aria-label={kept ? `Leave out ${card.title}` : `Keep ${card.title}`}
			onClick={onToggle}
		>
			{kept ? "Leave out" : "Keep"}
		</Button>
	)
}

function CardText({
	card,
	status,
	today,
}: {
	card: RecommendationCard
	status: CardStatus
	today: string
}) {
	const day = dayLabel(card.date, today)
	return (
		<span className="flex min-w-0 flex-1 flex-col">
			<span className="text-row-title text-label-primary">{card.title}</span>
			{status === "failed" ? (
				<span className="text-subtitle text-error-ink">Couldn’t add this one</span>
			) : status === "left_out" ? (
				<span className="text-subtitle text-label-secondary">Left out</span>
			) : day ? (
				<span className="text-subtitle text-label-secondary">{day}</span>
			) : null}
		</span>
	)
}

export function FirstPlanCards({
	cards,
	status,
	today,
	onToggle,
	onRetry,
	retrying,
}: FirstPlanCardsProps) {
	return (
		<ul aria-label="Suggested dinners" className="flex flex-col gap-md">
			{cards.map((card, index) => {
				const state = status(card)
				const control = (
					<CardControl
						card={card}
						status={state}
						onToggle={() => onToggle(card)}
						onRetry={() => onRetry(card)}
						retrying={retrying === card.id}
					/>
				)
				const dim = state === "left_out" && "opacity-60"
				if (index === 0)
					return (
						<li
							key={card.id}
							className={cn(
								"overflow-hidden rounded-card bg-card shadow-hairline transition-opacity duration-(--dur-color) ease-out",
								dim,
							)}
						>
							<Thumb
								src={card.imageUrl}
								alt=""
								dish={card.title}
								radius="chip"
								className="aspect-[16/10] h-auto w-full rounded-none"
							/>
							<div className="flex items-center gap-md px-lg py-md">
								<CardText card={card} status={state} today={today} />
								{control}
							</div>
						</li>
					)
				return (
					<li
						key={card.id}
						className={cn(
							"flex items-center gap-md transition-opacity duration-(--dur-color) ease-out",
							dim,
						)}
					>
						<Thumb src={card.imageUrl} alt="" dish={card.title} size={56} radius="row" />
						<CardText card={card} status={state} today={today} />
						{control}
					</li>
				)
			})}
		</ul>
	)
}
