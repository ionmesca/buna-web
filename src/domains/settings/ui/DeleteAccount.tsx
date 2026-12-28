// Delete account (native AccountScreen › delete): what goes, what happens to a shared household,
// DELETE typed to arm the button, then the action's own confirm. Once erased, the session ends.
import { useNavigate } from "@tanstack/react-router"
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Group } from "./parts"
import { SIGN_OUT } from "./shell-actions"

export function DeleteAccount() {
	const field = useId()
	const [typed, setTyped] = useState("")
	const remove = useRunAction("delete_account")
	const signOut = useRunAction(SIGN_OUT)
	const navigate = useNavigate()
	const armed = typed.trim().toUpperCase() === "DELETE"
	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (!armed || remove.pending) return
		const result = await remove.run({ confirmation: "DELETE" })
		if (!result.ok) return
		await signOut.run({})
		// Without the way back here that the gate adds, or the next person to sign in would open this.
		void navigate({ to: "/sign-in", replace: true })
	}
	return (
		<form onSubmit={submit} className="flex flex-col gap-xl">
			<div className="flex flex-col gap-md px-lg">
				<p className="text-body text-label-primary text-pretty">
					This permanently erases your account and everything in it: recipes, meals, shopping,
					household context, and connected apps. It can't be undone.
				</p>
				<p className="text-subtitle text-label-secondary text-pretty">
					If you're the sole owner of a household with others in it, we hand it to the
					longest-standing member.
				</p>
			</div>
			<div className="flex flex-col">
				<label htmlFor={field} className="px-lg pb-sm text-group-label text-label-secondary">
					Type DELETE to confirm
				</label>
				<Group>
					{/* The quiet inner line of a field, drawn on the card that holds it (InputDrawer). */}
					<input
						id={field}
						value={typed}
						placeholder="DELETE"
						autoComplete="off"
						autoCapitalize="characters"
						spellCheck={false}
						disabled={remove.pending}
						onChange={(event) => setTyped(event.target.value)}
						className="min-h-13 w-full rounded-card bg-transparent px-lg text-body text-label-primary outline-hidden placeholder:text-placeholder focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)]"
					/>
				</Group>
			</div>
			<Group>
				<Button
					type="submit"
					variant="row"
					disabled={!armed || remove.pending}
					className={cn(
						"min-h-13 justify-start gap-md text-body",
						armed ? "text-error-ink" : "text-label-secondary",
					)}
				>
					<Icon name="delete" size="md" />
					<span className="flex-1">{remove.pending ? "Deleting…" : "Delete account"}</span>
				</Button>
			</Group>
		</form>
	)
}
