// An app or agent asks to use this person's Buna (`/authorize`, where ChatGPT, Claude and the others
// send people). Who asks is judged by where the answer goes (connecting-app.ts); the rows say what
// Allow would open, no more and no less (grant-rows.ts). Signed out: sign-in comes first and leads
// back to the same request. The app takes over again once the person has answered.
import { useEffect, useMemo, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { AUTH_COPY } from "@/backend"
import type { AppPreview } from "@/backend/schemas/approval"
import { Button } from "@/design-system/primitives/button"
import {
	type AppRequest,
	appRequestFrom,
	appRequestPath,
	checkable,
	isGarbled,
} from "../app-request"
import { type Approver, chosenHousehold, MISSING, useAppCheck, useApprover } from "../approval-data"
import { connectingApp } from "../connecting-app"
import { asksForNothing, isWrite, readOnly } from "../grant-rows"
import { signInThen } from "../rules"
import { AuthLoadFailed, AuthNotice } from "./AuthPage"
import { Grant, WhoAsks, Whose } from "./approve-app-parts"
import { FormAlert } from "./fields"
import { Splash } from "./Splash"

const INLINE = { failureShown: "inline" } as const
const UNCHECKED = "Buna couldn't check this app"

export interface ApproveAppScreenProps {
	/** The address's query, as the app wrote it. */
	search: Record<string, unknown>
	go(to: string): void
	/** Hands the person back to the app. */
	leave?(url: string): void
}

const toApp = (url: string) => window.location.assign(url)

export function ApproveAppScreen({ search, go, leave = toApp }: ApproveAppScreenProps) {
	const request = useMemo(() => appRequestFrom(search), [search])
	const approver = useApprover()
	const { check, retry } = useAppCheck(request, approver.status === "ready")
	const switching = useRef(false)
	const garbled = isGarbled(search)
	const signedOut = !garbled && approver.status === "signedOut"
	useEffect(() => {
		if (signedOut) go(signInThen(appRequestPath(request), switching.current))
	}, [signedOut, request, go])

	if (garbled) return <Refused note={MISSING} />
	if (approver.status === "failed")
		return <AuthLoadFailed title={UNCHECKED} message={approver.message} retry={approver.retry} />
	if (approver.status !== "ready") return <Splash label="Signing you in" />
	if (check.status === "checking") return <Splash label="Checking this app" />
	if (check.status === "failed")
		return <AuthLoadFailed title={UNCHECKED} message={check.message} retry={retry} />
	if (check.status === "refused") return <Refused note={check.message} />
	return (
		<Approval
			app={check.app}
			request={request}
			approver={approver}
			leave={leave}
			onSwitching={(now) => {
				switching.current = now
			}}
		/>
	)
}

function Refused({ note }: { note: string }) {
	return (
		<AuthNotice
			title={UNCHECKED}
			lede="Go back to the app you came from and connect Buna again."
			note={note}
		/>
	)
}

/** What Allow would grant: all that was asked, or the same things only to look at. */
function grantedScopes(app: AppPreview, look: boolean) {
	if (app.requestedScopes.length === 0) return app.defaultScopes.filter((scope) => !isWrite(scope))
	return look ? readOnly(app.requestedScopes) : [...app.requestedScopes]
}

/** The person's answer, and where it takes them. */
function useAnswer(request: AppRequest, leave: (url: string) => void) {
	const allow = useRunAction("allow_app")
	const deny = useRunAction("deny_app")
	const [alert, setAlert] = useState<string | null>(null)
	const [left, setLeft] = useState(false)
	const send = async (run: typeof allow.run, input: Record<string, unknown>) => {
		setAlert(null)
		const args = checkable(request)
		const { state } = request
		const result = await run({ ...args, ...(state ? { state } : {}), ...input }, INLINE)
		// Nothing is lost by asking again: an answer that got through but wasn't heard just runs out.
		if (!result.ok)
			return setAlert(result.code === "connection_lost" ? AUTH_COPY.unreachable : result.message)
		const { redirectUrl } = result.data as { redirectUrl: string }
		setLeft(true)
		leave(redirectUrl)
	}
	return {
		alert,
		setAlert,
		left,
		busy: allow.pending || deny.pending,
		allow: (input: Record<string, unknown>) => send(allow.run, input),
		deny: () => send(deny.run, {}),
	}
}

function Approval({
	app,
	request,
	approver,
	leave,
	onSwitching,
}: {
	app: AppPreview
	request: AppRequest
	approver: Extract<Approver, { status: "ready" }>
	leave(url: string): void
	onSwitching(now: boolean): void
}) {
	const [look, setLook] = useState(app.requestedScopes.length === 0)
	const [chosen, setChosen] = useState<string | null>(null)
	const answer = useAnswer(request, leave)
	const signOut = useRunAction("sign_out")
	const household = chosenHousehold(approver.households, chosen)
	const asking = connectingApp(app)
	const scopes = grantedScopes(app, look)
	const nothing = asksForNothing(scopes)
	const busy = answer.busy || signOut.pending

	if (answer.left) return <AuthNotice title={`Back to ${asking.name ?? asking.place}`} />

	const switchAccount = async () => {
		answer.setAlert(null)
		onSwitching(true)
		const result = await signOut.run({}, INLINE)
		if (result.ok) return
		onSwitching(false)
		answer.setAlert(result.message)
	}
	const allow = () =>
		household &&
		answer.allow({
			householdId: household.householdId,
			tokenClass: look ? "readonly" : "full",
			// An app that named nothing gets Buna's own reads, and those are the backend's to name:
			// sent back as a choice, it refuses them as more than the app asked for.
			selectedScopes: asksForNothing(app.requestedScopes) ? [] : scopes,
		})
	return (
		<main className="grid min-h-dvh place-items-center bg-background px-lg py-xl text-body text-label-primary">
			<div className="w-full max-w-[448px] rounded-panel bg-card px-7 pt-8 pb-6 text-center [box-shadow:var(--shadow-hairline),var(--shadow-card-lift)]">
				<WhoAsks app={asking} />
				<Grant scopes={scopes} nothing={nothing} />
				<Whose
					approver={approver}
					household={household}
					busy={busy}
					onHousehold={setChosen}
					onSwitch={() => void switchAccount()}
				/>
				{answer.alert ? (
					<div className="mt-md text-left">
						<FormAlert>{answer.alert}</FormAlert>
					</div>
				) : null}
				<div className="mt-lg grid gap-sm">
					<Button variant="affirmative" disabled={nothing || busy} onClick={() => void allow()}>
						Allow
					</Button>
					<Button disabled={busy} onClick={() => void answer.deny()}>
						Not now
					</Button>
					{app.requestedScopes.some(isWrite) ? (
						<Button variant="quiet" disabled={busy} onClick={() => setLook((now) => !now)}>
							{look ? "Let it change things too" : "Only let it look"}
						</Button>
					) : null}
				</div>
			</div>
		</main>
	)
}
