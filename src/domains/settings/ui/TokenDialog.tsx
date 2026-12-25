// "Create manual token" (Advanced): a name and an access level, then the token once. The screen
// never shows the value (its first and last characters only); Copy puts it on the clipboard, and
// closing forgets it. Only for tools that cannot open a browser. The token is for the household the
// form names, fixed when it opened, never "whichever is current" at submit.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { DrawerSection } from "@/design-system/primitives/drawer"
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

function AccessChoice({ value, onChange }: { value: Access; onChange(access: Access): void }) {
	return (
		<fieldset className="flex flex-col">
			<legend className="px-lg pb-sm text-group-label text-label-secondary">Access</legend>
			<DrawerSection>
				{ACCESS.map((option) => (
					<label
						key={option.value}
						className="flex cursor-pointer items-center justify-between gap-md px-lg py-row-gap outline-offset-[-2px] first:rounded-t-card last:rounded-b-card has-focus-visible:outline-2 has-focus-visible:outline-focus-ring [@media(hover:hover)]:hover:bg-fill-hover"
					>
						<input
							type="radio"
							name="access"
							value={option.value}
							checked={value === option.value}
							onChange={() => onChange(option.value)}
							className="peer sr-only"
						/>
						<span className="flex flex-col">
							<span className="text-row-title text-label-primary">{option.label}</span>
							<span className="text-subtitle text-label-secondary">{option.detail}</span>
						</span>
						<Icon name="check" className="invisible text-selection-mark peer-checked:visible" />
					</label>
				))}
			</DrawerSection>
		</fieldset>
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
	const { run, pending } = useRunAction("create_token")
	const [token, setToken] = useState<string | null>(null)
	const [label, setLabel] = useState("")
	const [access, setAccess] = useState<Access>("readonly")
	const create = async () => {
		const result = await run({ householdId: household.id, label: label.trim(), access })
		if (result.ok) setToken((result.data as { token: string }).token)
	}
	if (token)
		return (
			<InputDrawer
				onOpenChange={onOpenChange}
				title="Manual token created"
				description="Copy this now. The full token is shown only once. Rotate it before it expires."
				fields={
					<div className="flex items-center gap-sm py-sm pr-sm pl-lg">
						<code className="min-w-0 flex-1 truncate font-mono text-subtitle text-label-primary">
							{maskToken(token)}
						</code>
						<Button variant="quiet" size="sm" onClick={() => void copyText(token)}>
							<Icon name="copy" />
							Copy token
						</Button>
					</div>
				}
				action="Done"
				tone="ordinary"
				ready
				onSubmit={() => onOpenChange(false)}
			/>
		)
	return (
		<InputDrawer
			onOpenChange={onOpenChange}
			title="Create manual token"
			description={`For ${household.name}, in scripts and clients that cannot open the Buna approval page.`}
			fields={
				<InputDrawerField
					label="Name"
					value={label}
					onValueChange={setLabel}
					maxLength={60}
					placeholder="Kitchen tablet"
				/>
			}
			action="Create token"
			ready={!pending && label.trim() !== ""}
			onSubmit={() => void create()}
		>
			<AccessChoice value={access} onChange={setAccess} />
			<p className="px-lg text-footnote text-label-secondary text-pretty">
				Manual tokens expire. Store the token in a keychain or environment variable and rotate it
				before expiry.
			</p>
		</InputDrawer>
	)
}
