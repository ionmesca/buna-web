// A tool in a terminal asks to use this person's Buna (`/device?code=`, RFC 8628): they type or check
// the code it shows, choose the household and how much it may do, and it finishes signing in there.
import { type ComponentProps, useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import { type Approver, chosenHousehold, useApprover, useDeviceRequest } from "../approval-data"
import { claimedName } from "../connecting-app"
import { signInThen } from "../rules"
import { type Access, AccessChoice } from "./AccessChoice"
import { AuthLoadFailed, AuthNotice, AuthPage, TryAgain } from "./AuthPage"
import { BusyButton, Field, FormAlert } from "./fields"
import { HouseholdPicker } from "./HouseholdPicker"
import { Splash } from "./Splash"

const INLINE = { failureShown: "inline" } as const
const TITLE = "Approve device access"
const CODE_LENGTH = 6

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

function Household({
	account,
	...picker
}: ComponentProps<typeof HouseholdPicker> & { account: string }) {
	return (
		<div className="flex flex-col gap-1.5">
			<span className="text-subtitle-strong text-label-primary">Household</span>
			<HouseholdPicker {...picker} />
			<span className="wrap-anywhere text-footnote text-label-secondary">{account}</span>
		</div>
	)
}

/** The tool behind a typed code, once the code is whole. */
function useTool(typed: string) {
	const userCode = plainCode(typed)
	const whole = userCode.length === CODE_LENGTH
	const request = useDeviceRequest(whole ? userCode : null)
	const tool = request.status === "ready" ? request.data : null
	const waiting = tool?.status === "pending"
	const wrong =
		!whole || request.status !== "ready" || waiting
			? undefined
			: tool?.status === "approved" || tool?.status === "denied"
				? "That code has already been answered."
				: "That code isn't right, or it has run out. Check it."
	const failed = request.status === "error" ? request : null
	return { userCode, waiting, wrong, tool, failed }
}

/** Pressed, never submitted: Enter after the code would let the tool in before the person has read what for. */
function Answers({
	ready,
	waiting,
	approve,
	answer,
}: {
	ready: boolean
	waiting: boolean
	approve(): void
	answer: ReturnType<typeof useAnswer>
}) {
	const busy = answer.approving || answer.denying
	return (
		<div className="flex flex-col gap-sm">
			<BusyButton
				type="button"
				onClick={approve}
				busy={answer.approving}
				disabled={!ready || busy}
				label="Approve device"
				busyLabel="Approving…"
			/>
			<Button className="w-full" disabled={!waiting || busy} onClick={() => void answer.deny()}>
				{answer.denying ? "Denying…" : "Deny"}
			</Button>
		</div>
	)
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
	const { userCode, waiting, wrong, tool, failed } = useTool(typed)
	const household = chosenHousehold(approver.households, chosen)
	const answer = useAnswer(userCode)
	const busy = answer.approving || answer.denying

	if (answer.answered) return <Answered answer={answer.answered} label={label.trim()} />

	const ready = waiting && household !== undefined && label.trim() !== ""
	const approve = () =>
		ready &&
		answer.approve({
			householdId: household.householdId,
			tokenLabel: label.trim(),
			tokenClass: access,
		})
	return (
		<AuthPage
			title={TITLE}
			lede={
				waiting
					? `Request from ${claimedName(tool?.clientId ?? "")}. Only allow it if you started this yourself.`
					: undefined
			}
		>
			<div className="flex flex-col gap-lg">
				{answer.alert ? <FormAlert>{answer.alert}</FormAlert> : null}
				{failed ? (
					<FormAlert action={<TryAgain run={failed.retry} />}>{failed.error.message}</FormAlert>
				) : null}
				<Field
					label="User code"
					hint="Enter the code shown in your terminal."
					error={busy ? undefined : wrong}
					value={typed}
					placeholder="ABC123"
					autoFocus={!code}
					autoComplete="off"
					autoCapitalize="characters"
					spellCheck={false}
					disabled={busy}
					onChange={(event) => setTyped(event.target.value.toUpperCase())}
				/>
				<Household
					account={approver.account.email ?? approver.account.name ?? ""}
					households={approver.households}
					household={household}
					onChange={setChosen}
				/>
				<Field
					label="Token label"
					hint="This is what you'll see later in Settings, under Agents."
					value={label}
					placeholder="Buna CLI"
					disabled={busy}
					onChange={(event) => setLabel(event.target.value)}
				/>
				<AccessChoice value={access} onChange={setAccess} />
				<Answers ready={ready} waiting={waiting} approve={() => void approve()} answer={answer} />
			</div>
		</AuthPage>
	)
}
