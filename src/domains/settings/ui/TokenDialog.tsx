// "Create manual token" (Advanced): a name and an access level, then the token once. The screen
// never shows the value (its first and last characters only); Copy puts it on the clipboard, and
// closing forgets it. Only for tools that cannot open a browser. The token is for the household the
// form names, fixed when it opened, never "whichever is current" at submit.
import { type FormEvent, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/design-system/primitives/dialog"
import { Input } from "@/design-system/primitives/input"
import { maskToken } from "../agent-setup"
import { copyText } from "./copy"

const ACCESS = [
	{
		value: "readonly",
		label: "Read-only",
		detail: "GET requests only. Ideal for dashboards and displays.",
	},
	{ value: "full", label: "Full access", detail: "Read and write across the selected household." },
] as const

type Access = (typeof ACCESS)[number]["value"]

/** The household a token opens, as the form names it. */
export type TokenHousehold = { id: string; name: string }

function CreateForm({
	household,
	onCreated,
}: {
	household: TokenHousehold
	onCreated(token: string): void
}) {
	const { run, pending } = useRunAction("create_token")
	const [label, setLabel] = useState("")
	const [access, setAccess] = useState<Access>("readonly")
	const nameId = useId()
	const submit = async (event: FormEvent) => {
		event.preventDefault()
		const result = await run({ householdId: household.id, label: label.trim(), access })
		if (result.ok) onCreated((result.data as { token: string }).token)
	}
	return (
		<form onSubmit={submit} className="flex flex-col gap-lg">
			<p className="text-subtitle-strong text-label-primary">{`For ${household.name}`}</p>
			<div className="flex flex-col gap-xs">
				<label htmlFor={nameId} className="text-subtitle-strong text-label-secondary">
					Name
				</label>
				<Input
					id={nameId}
					value={label}
					maxLength={60}
					placeholder="Kitchen tablet"
					autoComplete="off"
					onChange={(event) => setLabel(event.target.value)}
				/>
				<p className="text-footnote text-label-secondary">
					Use the app or agent name you'll recognize later.
				</p>
			</div>
			<fieldset className="flex flex-col gap-xs">
				<legend className="pb-xs text-subtitle-strong text-label-secondary">Access</legend>
				{ACCESS.map((option) => (
					<label
						key={option.value}
						className="flex cursor-pointer items-start gap-md rounded-row bg-card p-md shadow-hairline has-checked:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)]"
					>
						<input
							type="radio"
							name="access"
							value={option.value}
							checked={access === option.value}
							onChange={() => setAccess(option.value)}
							className="mt-1 size-4 accent-(--color-action-affirmative)"
						/>
						<span className="flex flex-col">
							<span className="text-body text-label-primary">{option.label}</span>
							<span className="text-subtitle text-label-secondary">{option.detail}</span>
						</span>
					</label>
				))}
			</fieldset>
			<p className="text-footnote text-label-secondary text-pretty">
				Manual tokens expire. Store the token in a keychain or environment variable and rotate it
				before expiry.
			</p>
			<DialogFooter>
				<Button type="submit" variant="affirmative" disabled={pending || label.trim() === ""}>
					Create token
				</Button>
			</DialogFooter>
		</form>
	)
}

function Created({ token, onDone }: { token: string; onDone(): void }) {
	return (
		<div className="flex flex-col gap-lg">
			<div className="flex items-center gap-sm rounded-row bg-muted py-xs pr-xs pl-md">
				<code className="min-w-0 flex-1 truncate py-sm font-mono text-subtitle text-label-primary">
					{maskToken(token)}
				</code>
				<Button variant="quiet" size="sm" onClick={() => void copyText(token)}>
					<Icon name="copy" />
					Copy token
				</Button>
			</div>
			<DialogFooter>
				<Button variant="ordinary" onClick={onDone}>
					Done
				</Button>
			</DialogFooter>
		</div>
	)
}

interface TokenDialogProps {
	household: TokenHousehold
	open: boolean
	onOpenChange(open: boolean): void
}

/** Held until it has left, so the token never gives way to the form on the way out; the token goes
 *  with the dialog. */
export function TokenDialog({ household, open, onOpenChange }: TokenDialogProps) {
	return (
		<HoldOpen value={open && household}>
			{(shown) => <OpenTokenDialog household={shown} onOpenChange={onOpenChange} />}
		</HoldOpen>
	)
}

function OpenTokenDialog({ household, onOpenChange }: Omit<TokenDialogProps, "open">) {
	const [token, setToken] = useState<string | null>(null)
	return (
		<Dialog open onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{token ? "Manual token created" : "Create manual token"}</DialogTitle>
					<DialogDescription>
						{token
							? "Copy this now. The full token is shown only once. Rotate it before it expires."
							: "For scripts and clients that cannot open the Buna approval page."}
					</DialogDescription>
				</DialogHeader>
				{token ? (
					<Created token={token} onDone={() => onOpenChange(false)} />
				) : (
					<CreateForm household={household} onCreated={setToken} />
				)}
			</DialogContent>
		</Dialog>
	)
}
