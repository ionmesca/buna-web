// What leads the Plan's list. Above Upcoming and History alike: the receipt just opened from Chat,
// as a strip with Undo (Chat's useReceiptStrip; native ThisWeekView planContent: the list's first
// row, owner ruling 2026-08-16). On Upcoming only: the instance owner's "Set up this Buna" while
// setup is unfinished and not hidden on this device (the household's SetupCard decides; web
// prototype selfhost.js setupCard('plan')).
import { cn } from "@/design-system/cn"
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { useReceiptStrip } from "@/domains/chat"
import { SetupCard } from "@/domains/household"
import { READING } from "./layout"

export function PlanLead({
	setup,
}: {
	/** "line": the page asks for a dinner, and that comes first. Left out: no setup here. */
	setup?: "line" | "card" | undefined
}) {
	const strip = useReceiptStrip("plan")
	return (
		<>
			{strip ? (
				<div className={cn("px-xl pb-sm desktop:px-lg desktop:pt-sm", READING)}>
					<ReceiptStrip key={strip.id} {...strip} />
				</div>
			) : null}
			{setup ? (
				<div data-plan-setup="" className={cn("px-xl desktop:px-lg desktop:*:mt-sm", READING)}>
					<SetupCard placement="plan" line={setup === "line"} className="mb-md" />
				</div>
			) : null}
		</>
	)
}
