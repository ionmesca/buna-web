// What this person bought and may still withdraw from, a row each, at the end of Plan. The backend
// decides how long a purchase stays here; nothing to withdraw from, no group.
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import { PACK_MESSAGES } from "../limits"
import { boughtOn, PLAN_NAMES, type PlanStatus } from "../plan"
import { Group, ROW_BUTTON, Row } from "./parts"

type Purchase = PlanStatus["withdrawable"][number]

const NAMES = { plus: PLAN_NAMES.cloud_plus, pack: `Pack of ${PACK_MESSAGES} messages` }

function PurchaseRow({ purchase, householdId }: { purchase: Purchase; householdId: string }) {
	const { run, pending } = useRunAction("withdraw_from_purchase")
	const name = NAMES[purchase.kind]
	const bought = boughtOn(purchase.purchasedAt)
	return (
		<Row
			wraps
			title={name}
			detail={bought}
			trailing={
				<Button
					variant="ordinary"
					size="sm"
					className={ROW_BUTTON}
					disabled={pending}
					aria-label={`Withdraw from contract, ${name}, ${bought}`}
					onClick={() => void run({ householdId, kind: purchase.kind, purchaseId: purchase.id })}
				>
					Withdraw from contract
				</Button>
			}
		/>
	)
}

export function Purchases({ status: { householdId, withdrawable } }: { status: PlanStatus }) {
	if (!householdId || withdrawable.length === 0) return null
	return (
		<Group label="Purchases">
			{withdrawable.map((purchase) => (
				<PurchaseRow key={purchase.id} purchase={purchase} householdId={householdId} />
			))}
		</Group>
	)
}
