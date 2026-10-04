// Delete account (native AccountScreen › delete): what goes, what happens to a shared household,
// DELETE typed to arm the button, then the action's own confirm. Once erased, the session ends.
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Input } from "@/design-system/primitives/input"
import { SIGN_OUT } from "./shell-actions"

export function DeleteAccount() {
	const [typed, setTyped] = useState("")
	const remove = useRunAction("delete_account")
	const signOut = useRunAction(SIGN_OUT)
	const fieldId = useId()
	const armed = typed === "DELETE"
	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (!armed) return
		const result = await remove.run({ confirmation: "DELETE" })
		if (result.ok) await signOut.run({})
	}
	return (
		<form onSubmit={submit} className="flex flex-col gap-lg px-lg">
			<p className="text-body text-label-primary text-pretty">
				This permanently erases your account and everything in it: recipes, meals, shopping,
				household context, and connected apps. It can't be undone.
			</p>
			<p className="text-subtitle text-label-secondary text-pretty">
				If you're the sole owner of a household with others in it, we hand it to the
				longest-standing member.
			</p>
			<div className="flex flex-col gap-xs">
				<label htmlFor={fieldId} className="text-subtitle-strong text-label-secondary">
					Type DELETE to confirm
				</label>
				<Input
					id={fieldId}
					value={typed}
					placeholder="DELETE"
					autoComplete="off"
					autoCapitalize="characters"
					spellCheck={false}
					onChange={(event) => setTyped(event.target.value)}
				/>
			</div>
			<Button
				type="submit"
				variant="row"
				disabled={!armed || remove.pending}
				className="min-h-13 justify-start gap-md rounded-card bg-card text-error-ink shadow-hairline"
			>
				<Icon name="delete" size="md" />
				<span className="flex-1">{remove.pending ? "Deleting…" : "Delete account & all data"}</span>
			</Button>
		</form>
	)
}
