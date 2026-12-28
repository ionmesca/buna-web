// "Create manual token" (Advanced): a name and an access level, then the token once. The screen
// never shows the value (its first and last characters only); Copy puts it on the clipboard, and
// closing forgets it. Only for tools that cannot open a browser. The token is for the household the
// form names, fixed when it opened, never "whichever is current" at submit.
// On a self-hosted Buna the same form makes the key for the person's own agent (`setup`): named after
// the agent, with full access unless they say otherwise, and Copy takes the agent's whole setup.
import { useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { InputDrawer, InputDrawerField } from "@/design-system/components/InputDrawer"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { DrawerSection } from "@/design-system/primitives/drawer"
import { toNextStep } from "@/lib/focus-kept"
import { type KeySetup, maskToken } from "../agent-setup"
import { copyText } from "./copy"
import { ROW_BUTTON } from "./parts"

const ACCESS = [
	{
		value: "readonly",
		label: "Can only see",
		detail: "For dashboards and displays.",
	},
	{ value: "full", label: "Can see and change", detail: "Everything in the household." },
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
						className="press-row flex cursor-pointer items-center justify-between gap-md px-lg py-row-gap outline-offset-[-2px] first:rounded-t-card last:rounded-b-card has-focus-visible:outline-2 has-focus-visible:outline-focus-ring"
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
	/** The agent the key is for, and this Buna's agent address. */
	setup?: KeySetup & { url: string }
	open: boolean
	onOpenChange(open: boolean): void
}

/** Held until it has left, so the token never gives way to the form on the way out; the token goes
 *  with the dialog. */
export function TokenDialog({ household, setup, open, onOpenChange }: TokenDialogProps) {
	return (
		<HoldOpen value={open && { household, setup }}>
			{(shown) => <OpenTokenDialog {...shown} onOpenChange={onOpenChange} />}
		</HoldOpen>
	)
}

/** The agent's setup with the key in it: masked on the screen, whole on the clipboard. Not a component: the
 *  drawer the form was in goes on, and with it the button that opened it. */
function keyCreated({
	setup,
	token,
	masked,
	onCopy,
	onOpenChange,
}: {
	setup: KeySetup & { url: string }
	token: string
	masked: boolean
	onCopy(): void
	onOpenChange(open: boolean): void
}) {
	return (
		<InputDrawer
			onOpenChange={onOpenChange}
			title="Key created"
			description={`${setup.how} The key is in it, and is shown only once.`}
			fields={
				<code className="block px-lg py-md font-mono text-subtitle text-label-primary whitespace-pre-wrap select-text [overflow-wrap:anywhere]">
					{setup.text(setup.url, masked ? maskToken(token) : token)}
				</code>
			}
			action="Copy"
			ready
			onSubmit={onCopy}
			more={
				<Button variant="quiet" size="block" onClick={() => onOpenChange(false)}>
					Done
				</Button>
			}
		/>
	)
}

function OpenTokenDialog({ household, setup, onOpenChange }: Omit<TokenDialogProps, "open">) {
	const { run, pending } = useRunAction("create_token")
	// The row it was opened from went with the panel.
	useEffect(() => toNextStep, [])
	const [token, setToken] = useState<string | null>(null)
	const [label, setLabel] = useState(setup?.name ?? "")
	const [access, setAccess] = useState<Access>(setup ? "full" : "readonly")
	// A clipboard that refuses leaves only the screen to copy from, so then it shows the key too.
	const [masked, setMasked] = useState(true)
	const create = async () => {
		const result = await run({ householdId: household.id, label: label.trim(), access })
		if (result.ok) setToken((result.data as { token: string }).token)
	}
	if (token && setup) {
		const copy = async () => setMasked(await copyText(setup.text(setup.url, token)))
		return keyCreated({ setup, token, masked, onCopy: () => void copy(), onOpenChange })
	}
	if (token)
		return (
			<InputDrawer
				onOpenChange={onOpenChange}
				title="Manual token created"
				description="Copy it now. It's shown only once."
				fields={
					<div className="flex items-center gap-sm py-sm pr-sm pl-lg">
						<code className="min-w-0 flex-1 truncate font-mono text-subtitle text-label-primary">
							{maskToken(token)}
						</code>
						<Button
							variant="quiet"
							size="sm"
							className={ROW_BUTTON}
							onClick={() => void copyText(token)}
						>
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
			title={setup ? "Create key" : "Create manual token"}
			description={
				setup
					? `For ${household.name}.`
					: `For ${household.name}, in tools that can't open a browser.`
			}
			fields={
				<InputDrawerField
					label="Name"
					value={label}
					onValueChange={setLabel}
					maxLength={60}
					placeholder="Kitchen tablet"
				/>
			}
			action={setup ? "Create key" : "Create token"}
			ready={!pending && label.trim() !== ""}
			onSubmit={() => void create()}
		>
			<AccessChoice value={access} onChange={setAccess} />
			{setup ? null : (
				<p className="px-lg text-footnote text-label-secondary text-pretty">
					Manual tokens expire. Store yours in a keychain or environment variable.
				</p>
			)}
		</InputDrawer>
	)
}
