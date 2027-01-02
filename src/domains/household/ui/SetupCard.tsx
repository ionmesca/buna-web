// "Set up this Buna": the instance owner's checklist (self-host only, ADR 0011: status only, keys
// are set on the server). On Plan it sits at the top until every row is done, and can be hidden on
// this device; on a phone it folds to its progress and the next step, so tonight stays above the
// fold (a tap unfolds it). In Settings › Setup the page's own title and intro say what it is and
// how far it has got, so the card is the rows alone, whole, every row showing what was done once
// all are.
import { useId, useState } from "react"
import { useRunAction } from "@/actions"
import { useAssistant } from "@/backend"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { SkeletonCard, SkeletonGate } from "@/design-system/components/Skeleton"
import { showToast } from "@/design-system/components/Toast"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useSetupStatus } from "../data"
import { useSetupDevice } from "../device"
import { setupChecklist } from "../rules"
import { SetupChecklist } from "./SetupChecklist"

const CARD = "card-surface"

function HideButton() {
	const { run } = useRunAction("hide_setup_card")
	const hide = async () => {
		const result = await run({ hidden: true })
		if (result.ok)
			showToast({
				message: "Setup is in Settings, under This Buna.",
				actionLabel: "Show",
				onAction: () => void run({ hidden: false }),
			})
	}
	return (
		<IconButton
			aria-label="Hide setup"
			icon="close"
			register="content"
			size="desktop"
			className="size-(--touch-target) desktop:size-(--icon-button)"
			onClick={hide}
		/>
	)
}

export interface SetupCardProps {
	/** plan: hideable, gone once done. settings: always there, done rows and all. */
	placement?: "plan" | "settings"
	/** On a Plan that has something else to ask: its header alone, on any width, until it is unfolded. */
	line?: boolean
	className?: string
}

export function SetupCard({ placement = "plan", line = false, className }: SetupCardProps) {
	const setup = useSetupStatus()
	const device = useSetupDevice()
	const assistant = useAssistant()
	const [unfolded, setUnfolded] = useState(false)
	const listId = useId()
	const inSettings = placement === "settings"
	if (setup.status === "error")
		return inSettings ? (
			<div role="alert" className={cn(CARD, "flex flex-col items-start gap-md p-lg", className)}>
				<p className="text-body text-label-primary">{setup.error.message}</p>
				<Button onClick={setup.retry}>
					<Icon name="retry" />
					Retry
				</Button>
			</div>
		) : null
	if (setup.status === "loading")
		return inSettings ? (
			<SkeletonGate loading skeleton={<SkeletonCard />} className={className}>
				{null}
			</SkeletonGate>
		) : null
	const status = setup.data
	if (!status) return null
	const items = setupChecklist(status, { emailSkipped: device.emailSkipped, assistant })
	const done = items.filter((item) => item.done).length
	const allDone = done === items.length
	if (allDone && !inSettings) return null
	if (!inSettings && device.planCardHidden) return null
	if (inSettings)
		return (
			<div className={cn(CARD, "overflow-hidden [&_li:first-child]:border-t-0", className)}>
				<SetupChecklist items={items} emailSkipped={device.emailSkipped} />
			</div>
		)
	const titleId = `setup-title-${placement}`
	return (
		<section aria-labelledby={titleId} className={cn(CARD, "overflow-hidden", className)}>
			{/* The ring sits in the rows' check column, so the header's text lines up with theirs. */}
			<div className="flex items-center gap-md py-sm pr-sm pl-lg">
				<ProgressRing
					done={done}
					total={items.length}
					scale="steps"
					fit="icon"
					className="size-(--icon-md)"
				/>
				<div className="flex min-w-0 flex-1 flex-col">
					<h2 id={titleId} className="text-row-title text-label-primary">
						Set up this Buna
					</h2>
					<p className="text-subtitle text-label-secondary">
						{done} of {items.length} done
					</p>
				</div>
				<IconButton
					aria-label="Show every step"
					aria-expanded={unfolded}
					aria-controls={listId}
					icon={unfolded ? "chevronUp" : "chevronDown"}
					register="content"
					className={cn(
						"size-(--touch-target)",
						line ? "desktop:size-(--icon-button)" : "desktop:hidden",
					)}
					onClick={() => setUnfolded(!unfolded)}
				/>
				<HideButton />
			</div>
			<div id={listId} hidden={line && !unfolded}>
				<SetupChecklist items={items} emailSkipped={device.emailSkipped} folded={!unfolded} />
			</div>
		</section>
	)
}
