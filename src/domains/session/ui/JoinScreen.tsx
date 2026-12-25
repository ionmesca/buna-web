// Join a household from an invite link (`/join?token=`). The invite's household and inviter come
// first (native HouseholdScreen's offer: "{inviter} invited you", Join). Signed in: Join accepts it.
// Signed out on a self-hosted Buna: name, email and password make the account and join this
// household only. Elsewhere, or with an account already: sign in, then come back to the invite.
import { type ReactNode, useState } from "react"
import { useRunAction } from "@/actions"
import { useSession } from "@/backend"
import { Button } from "@/design-system/primitives/button"
import { type InviteDetails, useInstance, useInvite, useLinkedAuth } from "../data"
import { closedInvite, SIGN_IN_PATH } from "../rules"
import { AuthLoadFailed, AuthNotice, AuthPage } from "./AuthPage"
import { AppAnchor, BusyButton, FormAlert } from "./fields"
import { SocialSignIn } from "./SocialSignIn"
import { Splash } from "./Splash"
import { SignUpForm } from "./sign-up-form"

/** These forms show a failure in place, so the runner does not toast it too (POL F5). */
const INLINE = { failureShown: "inline" } as const

export interface JoinScreenProps {
	/** The invite token from the link. */
	token?: string
	go(to: string): void
}

const HOME = "/"
const signInThen = (to: string) => `${SIGN_IN_PATH}?next=${encodeURIComponent(to)}`

/**
 * Whether this page showed the invite while it was open. The invite reads as used the moment this
 * very page has joined, and that is no reason to say it can't be used on the way into the app.
 */
function useWasOpen(invite: InviteDetails | null): boolean {
	const [open, setOpen] = useState<string>()
	if (invite?.status === "pending" && open !== invite.token) setOpen(invite.token)
	return invite !== null && open === invite.token
}

export function JoinScreen({ token, go }: JoinScreenProps) {
	useLinkedAuth()
	const [socialPending, setSocialPending] = useState(false)
	const session = useSession()
	const instance = useInstance()
	const invite = useInvite(token?.trim() || undefined)
	const wasOpen = useWasOpen(invite.status === "ready" ? invite.data : null)

	if (!token?.trim())
		return (
			<AuthNotice
				title="Join a household"
				lede="Open the invite link you were sent. The code at its end is what lets you join."
			/>
		)
	if (invite.status === "loading" || session.status === "loading") return <Splash />
	if (invite.status === "error")
		return (
			<AuthLoadFailed
				title="Join a household"
				message={invite.error.message}
				retry={invite.retry}
			/>
		)
	if (!invite.data)
		return (
			<AuthNotice
				title="This invite link doesn't work"
				lede="It may be copied wrong. Ask whoever invited you for a new one."
				art="wiltedBasil"
			/>
		)

	const here = `/join?token=${encodeURIComponent(token.trim())}`
	const details = invite.data
	const joinedHere = wasOpen && details.status === "accepted"
	const closed = joinedHere ? null : closedInvite(details.status)
	const lede = `${details.inviterName} invited you. Members share the plan and the shopping list.`
	const signInLink = (
		<AppAnchor to={signInThen(here)} go={go} className="self-start">
			Sign in
		</AppAnchor>
	)

	if (closed)
		return (
			<AuthPage title={`Join ${details.householdName}`} art="wiltedBasil">
				<FormAlert action={closedExit(closed.signIn, session.status === "signedIn", go)}>
					{closed.message}
				</FormAlert>
			</AuthPage>
		)
	if (session.status === "signedIn")
		return (
			<AuthPage title={`Join ${details.householdName}`} lede={lede} photo="table-for-four">
				<AcceptInvite details={details} email={session.user.email} go={go} />
			</AuthPage>
		)

	const hosted = instance.status === "ready" && instance.data.edition === "cloud"
	const passwordJoin = instance.status === "ready" && instance.data.edition === "self_host"
	return (
		<AuthPage title={`Join ${details.householdName}`} lede={lede} photo="table-for-four">
			{passwordJoin ? (
				<PasswordJoin details={details} here={here} go={go} signInLink={signInLink} />
			) : (
				<div className="flex flex-col gap-lg">
					{hosted ? <SocialSignIn next={here} onPendingChange={setSocialPending} /> : null}
					<Button
						variant={hosted ? "quiet" : "affirmative"}
						disabled={socialPending}
						className="w-full"
						onClick={() => go(signInThen(here))}
					>
						Sign in to join
					</Button>
				</div>
			)}
		</AuthPage>
	)
}

/**
 * The way out of an invite that can't be used: into the app when signed in, else sign in (and then
 * the app, never this invite again).
 */
function closedExit(signIn: boolean | undefined, signedIn: boolean, go: (to: string) => void) {
	if (signedIn)
		return (
			<AppAnchor to={HOME} go={go} className="self-start">
				Open Buna
			</AppAnchor>
		)
	if (!signIn) return undefined
	return (
		<AppAnchor to={SIGN_IN_PATH} go={go} className="self-start">
			Sign in
		</AppAnchor>
	)
}

/** Signed out on a self-hosted Buna: name, email and password make the account and join. */
function PasswordJoin({
	details,
	here,
	go,
	signInLink,
}: {
	details: InviteDetails
	here: string
	go(to: string): void
	signInLink: ReactNode
}) {
	return (
		<SignUpForm
			kind="invite"
			action="join_household"
			extra={{ inviteToken: details.token }}
			initialEmail={details.inviteeEmail ?? ""}
			submitLabel="Join"
			pendingLabel="Joining…"
			onDone={(result) => {
				const data = result.data as { signedIn?: boolean } | undefined
				go(data?.signedIn ? HOME : signInThen(HOME))
			}}
			signInLink={signInLink}
		>
			<p className="text-center text-pretty text-footnote text-label-secondary">
				Already have an account here?{" "}
				<AppAnchor to={signInThen(here)} go={go}>
					Sign in
				</AppAnchor>
			</p>
		</SignUpForm>
	)
}

/** Signed in: Join accepts the invite; "Use another account" signs out so someone else can. */
function AcceptInvite({
	details,
	email,
	go,
}: {
	details: InviteDetails
	email: string
	go(to: string): void
}) {
	const accept = useRunAction("accept_invite")
	const signOut = useRunAction("sign_out")
	const [alert, setAlert] = useState<string | null>(null)

	const join = async () => {
		if (accept.pending) return
		setAlert(null)
		const result = await accept.run({ token: details.token }, INLINE)
		if (result.ok) go(HOME)
		else setAlert(result.message)
	}

	return (
		<div className="flex flex-col gap-lg">
			{alert ? <FormAlert>{alert}</FormAlert> : null}
			<BusyButton
				busy={accept.pending}
				label="Join"
				busyLabel="Joining…"
				aria-label={accept.pending ? undefined : `Join ${details.householdName}`}
				onClick={join}
			/>
			<p className="text-center text-pretty text-footnote text-label-secondary">
				Signed in as {email}.{" "}
				<button
					type="button"
					disabled={signOut.pending}
					onClick={() => void signOut.run({})}
					className="rounded-xs font-semibold text-label-primary underline decoration-separator underline-offset-4"
				>
					Use another account
				</button>
			</p>
		</div>
	)
}
