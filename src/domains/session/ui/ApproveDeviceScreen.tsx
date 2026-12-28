// A tool in a terminal asks to use this person's Buna (`/device?code=`, RFC 8628): they type or check
// the code it shows, choose the household and how much it may do, and it finishes signing in there.
import { type ComponentProps, type FormEvent, useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type Approver, chosenHousehold, useApprover, useDeviceRequest } from "../approval-data"
import { signInThen } from "../rules"
import { AuthLoadFailed, AuthNotice, AuthPage } from "./AuthPage"
import { BusyButton, Field, FormAlert } from "./fields"
import { HouseholdPicker } from "./HouseholdPicker"
import { Splash } from "./Splash"

const INLINE = { failureShown: "inline" } as const
const TITLE = "Approve device access"
const CODE_LENGTH = 6

const ACCESS = [
	{
		value: "full",
		label: "Full access",
		detail: "Can read and update planning, shopping, pantry, and recipes.",
	},
	{
		value: "readonly",
		label: "Read-only",
		detail: "Can inspect calendar, shopping, and household data but cannot write.",
	},
] as const
type Access = (typeof ACCESS)[number]["value"]

const plainCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, "")

export interface ApproveDeviceScreenProps {
	/** The code from the link the tool printed. */
	code?: string
	go(to: string): void
}

export function ApproveDeviceScreen({ code, go }: ApproveDeviceScreenProps) {
	const approver = useApprover()
	const signedOut = approver.status === "signedOut"
	useEffect(() => {
		if (signedOut) go(signInThen(code ? `/device?code=${encodeURIComponent(code)}` : "/device"))
	}, [signedOut, code, go])

	if (approver.status === "failed")
		return <AuthLoadFailed title={TITLE} message={approver.message} retry={approver.retry} />
	if (approver.status !== "ready") return <Splash label="Signing you in" />
	return <DeviceForm code={code} approver={approver} />
}

function AccessChoice({ value, onChange }: { value: Access; onChange(access: Access): void }) {
	return (
		<fieldset className="flex flex-col gap-1.5">
			<legend className="mb-1.5 text-subtitle-strong text-label-primary">Access level</legend>
			{ACCESS.map((option) => (
				<label
					key={option.value}
					className="flex cursor-pointer items-center justify-between gap-md rounded-row px-md py-sm shadow-hairline has-focus-visible:outline-2 has-focus-visible:outline-focus-ring"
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
						<span className="text-footnote text-label-secondary">{option.detail}</span>
					</span>
					<Icon name="check" className="invisible text-selection-mark peer-checked:visible" />
				</label>
			))}
		</fieldset>
	)
}

type Answer = { household: string } | "denied"

function Answered({ answer, label }: { answer: Answer; label: string }) {
	if (answer === "denied")
		return (
			<AuthNotice
				title="Device denied"
				lede="This sign-in request was denied. You can close this window."
			/>
		)
	return (
		<AuthNotice
			title="Device approved"
			lede={`${label} can now access ${answer.household}. Return to your terminal to finish sign-in.`}
		/>
	)
}

/** The person's answer, and what became of it. */
function useAnswer(userCode: string) {
	const approve = useRunAction("approve_device")
	const deny = useRunAction("deny_device")
	const [alert, setAlert] = useState<string | null>(null)
	const [answered, setAnswered] = useState<Answer | null>(null)
	return {
		alert,
		answered,
		approving: approve.pending,
		denying: deny.pending,
		async approve(input: { householdId: string; tokenLabel: string; tokenClass: Access }) {
			setAlert(null)
			const result = await approve.run({ userCode, ...input }, INLINE)
			if (!result.ok) return setAlert(result.message)
			setAnswered({ household: (result.data as { householdName: string }).householdName })
		},
		async deny() {
			setAlert(null)
			const result = await deny.run({ userCode }, INLINE)
			if (!result.ok) return setAlert(result.message)
			setAnswered("denied")
		},
	}
}

function Household(props: ComponentProps<typeof HouseholdPicker>) {
	return (
		<div className="flex flex-col gap-1.5">
			<span className="text-subtitle-strong text-label-primary">Household</span>
			<HouseholdPicker {...props} />
		</div>
	)
}

/** The tool behind a typed code, once the code is whole. */
function useTool(typed: string) {
	const userCode = plainCode(typed)
	const whole = userCode.length === CODE_LENGTH
	const request = useDeviceRequest(whole ? userCode : null)
	const tool = request.status === "ready" ? request.data : null
	const unknown = whole && request.status === "ready" && tool?.status !== "pending"
	return { userCode, whole, unknown, tool }
}

function DeviceForm({
	code,
	approver,
}: {
	code: string | undefined
	approver: Extract<Approver, { status: "ready" }>
}) {
	const [typed, setTyped] = useState(code ?? "")
	const [label, setLabel] = useState("Buna CLI")
	const [access, setAccess] = useState<Access>("full")
	const [chosen, setChosen] = useState<string | null>(null)
	const { userCode, whole, unknown, tool } = useTool(typed)
	const household = chosenHousehold(approver.households, chosen)
	const answer = useAnswer(userCode)
	const busy = answer.approving || answer.denying

	if (answer.answered) return <Answered answer={answer.answered} label={label.trim()} />

	const ready = whole && !unknown && household !== undefined && label.trim() !== ""
	const submit = (event: FormEvent) => {
		event.preventDefault()
		if (!ready || busy) return
		void answer.approve({
			householdId: household.householdId,
			tokenLabel: label.trim(),
			tokenClass: access,
		})
	}
	return (
		<AuthPage title={TITLE} lede={tool ? `Request from ${tool.clientId}` : undefined}>
			<form onSubmit={submit} className="flex flex-col gap-lg">
				{answer.alert ? <FormAlert>{answer.alert}</FormAlert> : null}
				<Field
					label="User code"
					hint="Enter the code shown in your terminal."
					error={
						unknown && !busy ? "That code isn't right, or it has run out. Check it." : undefined
					}
					value={typed}
					placeholder="ABC123"
					autoFocus={!code}
					autoComplete="off"
					autoCapitalize="characters"
					spellCheck={false}
					disabled={busy}
					onChange={(event) => setTyped(event.target.value.toUpperCase())}
				/>
				<Household households={approver.households} household={household} onChange={setChosen} />
				<Field
					label="Token label"
					hint="This is what you'll see later in Connected apps."
					value={label}
					placeholder="Buna CLI"
					disabled={busy}
					onChange={(event) => setLabel(event.target.value)}
				/>
				<AccessChoice value={access} onChange={setAccess} />
				<div className="flex flex-col gap-sm">
					<BusyButton
						type="submit"
						busy={answer.approving}
						disabled={!ready || busy}
						label="Approve device"
						busyLabel="Approving…"
					/>
					<Button
						className="w-full"
						disabled={!whole || unknown || busy}
						onClick={() => void answer.deny()}
					>
						{answer.denying ? "Denying…" : "Deny"}
					</Button>
				</div>
			</form>
		</AuthPage>
	)
}
