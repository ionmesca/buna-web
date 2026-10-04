// Result cards (native AgentResultCard for recommendations and proposals; agentCards snapshot): an
// eyebrow for the state ("I'd suggest", "On the plan", "Not using this"), the dish, why, and a
// "Use" row only when the backend offered an accept door. Tapping the card opens the recipe's Read
// page in the app; it never navigates by itself.
import { useState } from "react"
import { linkFor, useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import type { ChatResult } from "../rules"
import { useOpenInApp } from "./ChatLink"
import { ENTER } from "./motion"

const EYEBROW: Record<ChatResult["state"], string | undefined> = {
	recommended: "I'd suggest",
	proposed: "I'd suggest",
	accepted: "On the plan",
	rejected: "Not using this",
	other: undefined,
}

function Mark({ state }: { state: ChatResult["state"] }) {
	if (state === "accepted")
		return (
			<span className="grid size-6 shrink-0 place-items-center rounded-full bg-status-success text-ink-on-solid">
				<Icon name="check" size="xs" label="On the plan" />
			</span>
		)
	if (state === "rejected")
		return <Icon name="skipped" size="md" className="shrink-0 text-label-secondary" />
	return null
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
	/** Absent for a past sitting: no Use. */
	onAccept?: (result: ChatResult) => Promise<unknown>
}) {
	const to = useTarget(result)
	const open = useOpenInApp()
	const [accepting, setAccepting] = useState(false)
	const eyebrow = EYEBROW[result.state]
	const detail = [result.subtitle, result.reason].filter(Boolean).join(" · ")
	const body = (
		<>
			<Thumb src={result.imageUrl} alt="" size={56} radius="chip" dish={result.title} />
			<span className="flex min-w-0 flex-1 flex-col text-left">
				{eyebrow ? (
					<span className="text-subtitle-strong text-label-secondary">{eyebrow}</span>
				) : null}
				<span className="truncate text-row-title text-label-primary">{result.title}</span>
				{detail ? (
					<span className="line-clamp-2 text-subtitle text-label-secondary">{detail}</span>
				) : null}
			</span>
			<Mark state={result.state} />
		</>
	)
	return (
		<div className={cn("overflow-hidden rounded-card bg-card shadow-hairline", ENTER)}>
			{to ? (
				<button
					type="button"
					onClick={() => open(to)}
					className="flex w-full cursor-pointer items-center gap-md p-sm pe-md transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover"
				>
					{body}
					<Icon
						name="recipe"
						size="md"
						className="shrink-0 text-label-secondary"
						label="Open recipe"
					/>
				</button>
			) : (
				<div className="flex items-center gap-md p-sm pe-md">{body}</div>
			)}
			{onAccept && result.accept && result.state !== "accepted" ? (
				<button
					type="button"
					disabled={accepting}
					aria-label={`${result.accept.label}: add ${result.title} to the plan`}
					onClick={() => {
						setAccepting(true)
						void onAccept(result).finally(() => setAccepting(false))
					}}
					className={cn(
						"flex min-h-(--touch-target) w-full items-center justify-between border-t-(length:--hairline) border-divider px-lg",
						"text-row-title text-success-ink enabled:cursor-pointer enabled:hover:bg-fill-hover disabled:opacity-60",
					)}
				>
					<span>{accepting ? "Adding…" : result.accept.label}</span>
					<Icon name="check" size="md" />
				</button>
			) : null}
		</div>
	)
}

export function Results({
	results,
	onAccept,
}: {
	results: ChatResult[]
	onAccept?: (result: ChatResult) => Promise<unknown>
}) {
	return (
		<div className="flex flex-col gap-sm">
			{results.map((result) => (
				<ResultCard key={result.id} result={result} onAccept={onAccept} />
			))}
		</div>
	)
}
