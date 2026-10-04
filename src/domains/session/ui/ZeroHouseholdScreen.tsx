// No household (native HouseholdGuard's ZeroHouseholdView): the account outlived its household.
// "Start a fresh household" makes a new one; "Delete this account" opens the account settings,
// where deleting is confirmed. Copy is native's, verbatim.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import { useLinkedAuth } from "../data"
import { AuthPage } from "./AuthPage"
import { BusyButton, FormAlert } from "./fields"

/** These forms show a failure in place, so the runner does not toast it too (POL F5). */
const INLINE = { failureShown: "inline" } as const

export const ACCOUNT_SETTINGS = "/settings/account"

export function ZeroHouseholdScreen({ go }: { go(to: string): void }) {
	useLinkedAuth()
	const { run, pending } = useRunAction("start_fresh_household")
	const [alert, setAlert] = useState<string | null>(null)

	const startFresh = async () => {
		if (pending) return
		setAlert(null)
		const result = await run({}, INLINE)
		if (!result.ok) setAlert(result.message)
	}

	return (
		<AuthPage
			title="This account has no household"
			lede="Your household was deleted, so there's nothing to show. Start a fresh kitchen to keep using Buna, or delete this account too."
			drawMark
		>
			<div className="flex flex-col gap-md">
				{alert ? <FormAlert>{alert}</FormAlert> : null}
				<BusyButton
					busy={pending}
					label="Start a fresh household"
					busyLabel="Starting…"
					onClick={startFresh}
				/>
				<Button
					variant="destructive"
					className="w-full"
					disabled={pending}
					onClick={() => go(ACCOUNT_SETTINGS)}
				>
					Delete this account
				</Button>
			</div>
		</AuthPage>
	)
}
