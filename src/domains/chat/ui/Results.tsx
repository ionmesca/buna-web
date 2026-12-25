// Result cards (native AgentResultCard for recommendations and proposals; agentCards snapshot): an
// eyebrow for the decision ("I'd suggest", "On the plan", "Imported"), the dish, why, and a
// "Use" row only when the backend offered an accept door. Tapping the card opens the recipe's Read
// page in the app; it never navigates by itself.
import { useState } from "react"
import { linkFor, useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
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
					aria-label={`${applying ? "Applying…" : offer}: add ${result.title} to the plan`}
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

export function ResultCard({
	result,
	onAccept,
}: {
	result: ChatResult
	/** Absent for a past sitting: no Use. Resolves false when it did not go through. */
	onAccept?: (result: ChatResult) => Promise<boolean>
}) {
	const to = useTarget(result)
	const open = useOpenInApp()
	// Once offered, the act stays to fold away.
	const [offered, setOffered] = useState(false)
	if (result.accept && !offered) setOffered(true)
	const eyebrow = eyebrowOf(result)
	const detail = resultDetail(result)
	const row = "flex w-full items-center gap-row-gap p-1.5 pe-2.5"
	const body = (
		<>
			<Thumb src={result.imageUrl} alt="" size={56} radius="chip" dish={result.title} />
			<span className="flex min-w-0 flex-1 flex-col text-left">
				<Swap state={eyebrow} className="text-group-label text-label-secondary">
					{eyebrow}
				</Swap>
				<span className="truncate text-row-title text-label-primary">{result.title}</span>
				{detail ? (
					<span className="truncate text-subtitle text-label-secondary">{detail}</span>
				) : null}
			</span>
			<Mark result={result} />
		</>
	)
	return (
		<div className={cn("card-surface overflow-hidden rounded-row", useEntrance())}>
			{to ? (
				<button type="button" onClick={() => open(to)} className={cn("press-row", row)}>
					{body}
					<span className="sr-only">Open recipe</span>
				</button>
			) : (
				<div className={row}>{body}</div>
			)}
			{onAccept && offered ? <Accept result={result} onAccept={onAccept} /> : null}
		</div>
	)
}

export function Results({
	results,
	onAccept,
}: {
	results: ChatResult[]
	onAccept?: (result: ChatResult) => Promise<boolean>
}) {
	return (
		// The receipts' cap (Receipts.tsx): the Ask panel's width, so Use stays near its suggestion.
		<div className="flex max-w-(--ask-panel-width) flex-col gap-sm">
			{results.map((result) => (
				<ResultCard key={result.id} result={result} onAccept={onAccept} />
			))}
		</div>
	)
}
