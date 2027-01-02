// Under the last evening an agent suggested something for: one press keeps it all. Each can still be kept, changed
// or removed by itself.
import { useRef } from "react"
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { Button } from "@/design-system/primitives/button"
import { MOST_SLOTS } from "../inputs"
import type { PlanMeal } from "../rows"
import { keepable } from "../rules"
import { useAsking } from "./ask/asking"
import { usePlanHost } from "./context"
import { READING } from "./layout"

export function KeepThese({ rows }: { rows: PlanMeal[] }) {
	const host = usePlanHost()
	const { next } = useAsking()
	const keeping = useRef(false)
	const keep = async () => {
		if (keeping.current) return
		keeping.current = true
		// With more than one go takes, the button stays for the rest.
		const slotIds = keepable(rows)
			.slice(0, MOST_SLOTS)
			.map((meal) => meal.slotId)
		await host.run("set_slot_status", { slotIds, action: "accept" })
		keeping.current = false
	}
	return (
		<div {...listItem("#keep")} className={cn("px-xl pt-sm desktop:px-lg desktop:pb-sm", READING)}>
			<Button
				variant={next === "keep" && !host.eveningBeside ? "affirmative" : "ordinary"}
				onClick={() => void keep()}
				className="min-h-14.5 w-full desktop:min-h-11 desktop:w-auto desktop:px-xl"
			>
				Keep these
			</Button>
		</div>
	)
}
