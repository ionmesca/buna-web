// Withdrawing from a purchase: the button EU law asks for wherever something is sold to a person
// (Directive 2023/2673), here for every buyer. The dialog is the second press the law wants, so its
// button says "Confirm withdrawal", and it names the address the confirmation goes to.
import { defineAction } from "@/actions"
import { signedInEmail, withConfirmCopy } from "./confirm-copy"
import { withdrawInput } from "./inputs"

export const withdrawFromPurchase = withConfirmCopy(
	defineAction({
		name: "withdraw_from_purchase",
		title: "Withdraw from a purchase",
		description:
			"Use when the person changes their mind about Cloud Plus or a messages pack they just bought. The full price goes back the way they paid, and what they bought ends at once.",
		phase: "orient",
		input: withdrawInput,
		effect: "write",
		risk: "destructive-write",
		confirm: "dialog",
		idempotent: "natural",
		agent: false,
		load: () => import("../handlers/withdraw"),
	}),
	(input, screen) => {
		const plus = input.kind === "plus"
		const email = signedInEmail(screen)
		return {
			title: plus ? "Withdraw from Cloud Plus?" : "Withdraw from the pack?",
			description: `You get the full price back, and ${
				plus ? "your household goes back to Cloud Free" : "the pack's messages leave your balance"
			}.${email ? ` The confirmation goes to ${email}.` : ""}`,
			confirmLabel: "Confirm withdrawal",
			tone: "destructive",
		}
	},
)
