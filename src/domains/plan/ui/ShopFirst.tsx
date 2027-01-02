// Before a household's first dinner here the shopping comes first: while nobody has ticked anything on the list,
// the green button under tonight's dinner leads there, and Cook stands quiet beside it. From the first shop, or the
// first dinner cooked, Cook is the green one.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { buttonVariants } from "@/design-system/primitives/button"
import { useAsking } from "./ask/asking"
import { PlanLink, usePlanHost } from "./context"

/** Tells how many lines wait on a list that comes first; 0 when Cook does. */
export function ShopFirst({
	waits,
	children,
}: {
	/** There is a dinner to shop for. */
	waits: boolean
	children(lines: number): ReactNode
}) {
	const { FreshList } = usePlanHost()
	const { cooked } = useAsking()
	const first = waits && !cooked
	// Always the same tree: what stands in it keeps the focus when the one gives way to the other.
	return FreshList ? <FreshList>{(lines) => children(first ? lines : 0)}</FreshList> : children(0)
}

export function ToTheList({ lines, className }: { lines: number; className: string }) {
	return (
		<PlanLink
			href="/shopping"
			className={cn(buttonVariants({ variant: "affirmative" }), className, "gap-sm")}
		>
			<Icon name="shopping" />
			<span>
				Shopping list <span className="tabular">{lines}</span>
			</span>
		</PlanLink>
	)
}
