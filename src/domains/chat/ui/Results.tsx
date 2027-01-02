// Result cards: the dish, why, an eyebrow for the decision ("I'd suggest", "On the plan", "Imported"), and a
// "Use" row only when the backend offered an accept door. Tapping the card opens the recipe's Read
// page in the app; it never navigates by itself.
import { useState } from "react"
import { linkFor, useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { DaySticker } from "@/design-system/components/DaySticker"
import { RoundDish } from "@/design-system/components/RoundDish"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { weekdayName, weekdayOf } from "@/lib/days"
import { resultDetail } from "../card-detail"
import { type ChatResult, familyOfKind } from "../rules"
import { useOpenInApp } from "./ChatLink"
import { Swap, useEntrance } from "./motion"

/**
 * The decision the card reports (native AgentResultCard.eyebrow). An accepted import went to the
 * Library, not the plan, so it says "Imported".
 */
export function eyebrowOf(result: Pick<ChatResult, "kind" | "state">): string {
	switch (result.state) {
		case "recommended":
			return "I'd suggest"
		case "proposed":
			return "Suggested"
		case "rejected":
			return "Not using this"
		case "accepted":
			return result.kind === "recipe_import" ? "Imported" : "On the plan"
		default:
			return "Suggestion"
	}
}

const ACCEPTED = { icon: "done", tint: "text-status-success", active: true } as const
const REJECTED = { icon: "skipped", tint: "text-label-secondary", active: false } as const
/** Plan's own mark for a dish still waiting on the person (StatusMark there). */
const WAITING = { icon: "circleDashed", tint: "text-status-attention", active: false } as const
const TO_READ = { icon: "recipe", tint: "text-label-secondary", active: false } as const

function markOf(result: ChatResult) {
	if (result.state === "accepted") return ACCEPTED
	if (result.state === "rejected") return REJECTED
	return result.accept || familyOfKind(result.kind) === "slot" ? WAITING : TO_READ
}

function Mark({ result }: { result: ChatResult }) {
	const mark = markOf(result)
	return (
		<Swap state={mark.icon} className={cn("grid size-7 shrink-0 place-items-center", mark.tint)}>
			<Icon name={mark.icon} active={mark.active} size={mark === TO_READ ? "lg" : "chrome"} />
		</Swap>
	)
}

/** The one act a suggestion offers. It folds away once the answer is in, so nothing below jumps. */
function Accept({
	result,
	onAccept,
}: {
	result: ChatResult
	onAccept: (result: ChatResult) => Promise<boolean>
}) {
	const [applying, setApplying] = useState(false)
	// Kept while it folds: the backend takes the offer away the moment it is used.
	const [offer] = useState(result.accept?.label)
	const open = result.accept !== undefined && result.state !== "accepted"
	const day = result.date && weekdayName(weekdayOf(result.date))
	return (
		<div
			className={cn(
				"grid transition-[grid-template-rows,opacity,visibility] duration-(--dur-snappy-expand) ease-snappy motion-reduce:transition-[opacity]",
				open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr] opacity-0",
			)}
		>
			<div className="overflow-hidden">
				<button
					type="button"
					disabled={applying || !open}
					aria-label={`${applying ? "Applying…" : offer}: add ${result.title} to the plan${day ? `, ${day}` : ""}`}
					onClick={() => {
						setApplying(true)
						// It says so until the card itself changes; a refusal offers it again.
						void onAccept(result).then((ok) => ok || setApplying(false))
					}}
					className={cn(
						"press-row flex min-h-(--touch-target) w-full items-center justify-between border-t-(length:--hairline) border-divider ps-md pe-2.5 text-subtitle-strong pointer-fine:min-h-9",
						applying ? "text-label-secondary" : "text-affirmative-ink",
					)}
				>
					<Swap state={applying ? "applying" : "offer"}>{applying ? "Applying…" : offer}</Swap>
					<Swap state={applying ? "applying" : "offer"} className="grid size-7 place-items-center">
						<Icon name={applying ? "more" : "check"} size="sm" />
					</Swap>
				</button>
			</div>
		</div>
	)
}

function useTarget(result: ChatResult): string | undefined {
	const { appOrigins } = useBackend()
	const link = linkFor(
		{ recipeId: result.recipeId, recipeSlug: result.recipeSlug, appUrl: result.appUrl },
		{ appOrigins },
	)
	return link.kind === "internal" ? link.to : undefined
}

export interface ResultCardProps {
	result: ChatResult
	/** Absent for a past sitting: no Use. Resolves false when it did not go through. */
	onAccept?: (result: ChatResult) => Promise<boolean>
	/** One of several to choose from: its picture first, its words under it. */
	tall?: boolean
}

const ROW = "flex w-full items-center gap-row-gap p-1.5 pe-2.5"
const TALL = "flex w-full flex-1 flex-col items-center gap-sm px-md pt-lg pb-md text-center"

export function ResultCard({ result, onAccept, tall = false }: ResultCardProps) {
	const to = useTarget(result)
	const open = useOpenInApp()
	// Once offered, the act stays to fold away.
	const [offered, setOffered] = useState(false)
	if (result.accept && !offered) setOffered(true)
	const eyebrow = eyebrowOf(result)
	// Side by side each has its day on a sticker, and says why it.
	const detail = tall && result.reason ? result.reason : resultDetail(result)
	const layout = tall ? TALL : ROW
	// Among several it is clear that they are suggested: only what became of one is said.
	const became = !tall || result.state === "accepted" || result.state === "rejected"
	const body = (
		<>
			{tall ? (
				<span className="relative">
					<RoundDish picture={{ imageUrl: result.imageUrl }} className="size-24" />
					{result.date ? (
						<DaySticker
							weekday={weekdayOf(result.date)}
							state="suggested"
							className="absolute -top-1 -left-1 w-10"
						/>
					) : null}
				</span>
			) : (
				<Thumb src={result.imageUrl} alt="" size={56} radius="chip" />
			)}
			<span className={cn("flex min-w-0 flex-col", tall ? "w-full gap-xxs" : "flex-1 text-left")}>
				{became ? (
					<Swap
						state={eyebrow}
						className={cn("text-group-label text-label-secondary", tall && "order-last")}
					>
						{eyebrow}
					</Swap>
				) : null}
				<span
					className={cn(
						"text-label-primary [overflow-wrap:anywhere]",
						tall ? "line-clamp-2 text-balance text-subtitle-strong" : "truncate text-row-title",
					)}
				>
					{result.title}
				</span>
				{detail ? (
					<span
						className={cn(
							"text-label-secondary",
							tall ? "line-clamp-3 text-caption text-pretty" : "truncate text-subtitle",
						)}
					>
						{detail}
					</span>
				) : null}
			</span>
			{tall ? null : <Mark result={result} />}
		</>
	)
	return (
		<div
			className={cn(
				"card-surface flex h-full flex-col overflow-hidden",
				tall ? "rounded-card" : "rounded-row",
				useEntrance(),
			)}
		>
			{to ? (
				<button type="button" onClick={() => open(to)} className={cn("press-row", layout)}>
					{body}
					<span className="sr-only">View recipe</span>
				</button>
			) : (
				<div className={layout}>{body}</div>
			)}
			{onAccept && offered ? <Accept result={result} onAccept={onAccept} /> : null}
		</div>
	)
}

/** One is a row; several stand beside each other, to choose from, and go on past the edge of a phone. */
export function Results({
	results,
	onAccept,
}: {
	results: ChatResult[]
	onAccept?: ResultCardProps["onAccept"]
}) {
	const [only] = results
	if (only && results.length === 1)
		return (
			// The receipts' cap (Receipts.tsx): the Ask panel's width, so Use stays near its suggestion.
			<div className="max-w-(--ask-panel-width)">
				<ResultCard result={only} onAccept={onAccept} />
			</div>
		)
	return (
		<ul
			aria-label="Suggestions"
			className="no-scrollbar relative -mx-xl flex snap-x scroll-px-xl gap-sm overflow-x-auto px-xl py-xs desktop:flex-wrap desktop:-mx-lg desktop:scroll-px-lg desktop:px-lg"
		>
			{results.map((result) => (
				<li key={result.id} className="w-40 shrink-0 snap-start">
					<ResultCard result={result} onAccept={onAccept} tall />
				</li>
			))}
		</ul>
	)
}
