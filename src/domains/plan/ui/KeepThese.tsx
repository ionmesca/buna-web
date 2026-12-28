// Under the last evening an agent suggested something for: one press keeps it all. Each can still be kept, changed
// or removed by itself.
import { useRef } from "react"
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { Button } from "@/design-system/primitives/button"
import type { Day } from "@/lib/days"
import type { PlanMeal } from "../rows"
import { keepable } from "../rules"
import { useAsking } from "./ask/asking"
import { usePlanHost } from "./context"
import { READING } from "./layout"

/** The evening it stands under; none for a single suggestion, which its own row and evening keep. */
export function keepAfter(rows: PlanMeal[]): Day | undefined {
	const meals = keepable(rows)
	return meals.length > 1 ? meals.at(-1)?.date : undefined
}

export function KeepThese({ rows }: { rows: PlanMeal[] }) {
	const host = usePlanHost()
	const { cooks } = useAsking()
	const keeping = useRef(false)
	const keep = async () => {
		if (keeping.current) return
		keeping.current = true
		const slotIds = keepable(rows).map((meal) => meal.slotId)
		await host.run("set_slot_status", { slotIds, action: "accept" })
		keeping.current = false
	}
	return (
		<div {...listItem("#keep")} className={cn("px-xl pt-sm desktop:px-lg desktop:pb-sm", READING)}>
			<Button
				variant={cooks || host.eveningBeside ? "ordinary" : "affirmative"}
				onClick={() => void keep()}
				className="min-h-14.5 w-full desktop:min-h-11 desktop:w-auto desktop:px-xl"
			>
				Keep these
			</Button>
		</div>
	)
}
