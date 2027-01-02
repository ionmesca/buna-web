// What stands right under tonight's dinner in the list, where the evenings aren't beside it: Cook, or before the
// first dinner here the shopping list.
import { cn } from "@/design-system/cn"
import { listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { buttonVariants } from "@/design-system/primitives/button"
import { useInHand } from "@/lib/cook-in-hand"
import { useReadyToCook } from "../data"
import { cookHref } from "../links"
import type { PlanMeal } from "../rows"
import { PlanLink, usePlanHost } from "./context"
import { ShopFirst, ToTheList } from "./ShopFirst"

const BUTTON = "min-h-14.5 gap-sm rounded-capsule desktop:min-h-11 desktop:px-xl"

/** A dinner in hand has none: its pill leads back, on this page as on any other. */
export function CookTonight({ rows }: { rows: PlanMeal[] }) {
	const { eveningBeside } = usePlanHost()
	const dinner = rows.find((row) => row.mealType === "dinner" && row.status === "planned")
	const inHand = useInHand(dinner ?? {})
	const href = dinner && !eveningBeside && !inHand ? cookHref(dinner) : undefined
	useReadyToCook(href ? dinner : undefined)
	if (!href) return null
	return (
		<div {...listItem("#cook")} className="px-xl pt-sm desktop:px-lg desktop:pb-sm">
			<ShopFirst waits={!dinner?.clashes}>
				{(lines) => (
					<div className="flex gap-sm">
						{lines ? (
							<ToTheList lines={lines} className={cn(BUTTON, "flex-1 desktop:flex-none")} />
						) : null}
						<PlanLink
							href={href}
							className={cn(
								buttonVariants({ variant: lines ? "ordinary" : "affirmative" }),
								BUTTON,
								lines ? "px-xl" : "flex-1 desktop:flex-none",
							)}
						>
							<Icon name="play" active />
							Cook
						</PlanLink>
					</div>
				)}
			</ShopFirst>
		</div>
	)
}
