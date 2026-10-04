// What leads the Plan's list, above Upcoming and History alike (native ThisWeekView planContent):
// the receipt just opened from Chat, as a strip with Undo (Chat's useReceiptStrip; native: the
// list's first row, owner ruling 2026-08-16).
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { useReceiptStrip } from "@/domains/chat"

export function PlanLead() {
	const strip = useReceiptStrip("plan")
	if (!strip) return null
	return (
		<div className="px-xl pb-sm min-[700px]:px-lg">
			<ReceiptStrip key={strip.id} {...strip} />
		</div>
	)
}
