// The sidebar's setup pill (shell slot `SetupPill`): the instance owner of a self-hosted Buna sees
// how far setup has got until every row is done; it opens Settings › Setup. Laid out like the
// sidebar's own rows (the ring in their icon's box), so its label lines up with theirs.
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { useSetupProgress } from "../progress"
import { SectionLink } from "./SectionLink"

export function SetupPill() {
	const progress = useSetupProgress()
	if (!progress || progress.done === progress.total) return null
	const { done, total } = progress
	return (
		<SectionLink
			section="setup"
			className="flex h-(--nav-item-height) items-center gap-sm rounded-chip px-sm text-row-title text-label-primary transition-[background-color] duration-(--dur-hover) ease-out [@media(hover:hover)]:hover:bg-fill-hover active:bg-muted active:duration-0"
		>
			<ProgressRing done={done} total={total} scale="steps" fit="icon" />
			<span className="min-w-0 flex-1 truncate">Set up this Buna</span>
			<span className="tabular text-subtitle text-label-secondary">
				{done} of {total}
			</span>
		</SectionLink>
	)
}
