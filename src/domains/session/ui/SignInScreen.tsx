// Sign in: Buna's name, "Your kitchen, planned", a table of guests waiting for dinner, and the ways
// in this Buna offers (signInOptions:get, drawn at once from this browser's last answer). Hosted:
// Google, Apple, then a code by email; the password form, which only the App Review account uses,
// opens from `?password=1` instead of the code. Self-hosted: email and password. The way this
// browser used last says "Last used", and Google One Tap offers itself where it can, signing a
// returning Google user straight back in unless they signed out here. A signed-in person is sent on
// to `next` (sanitised: only a path on this app). Design notes:
// docs/decisions/2026-11-23-s1-web-sign-in.md, and for the table 2026-12-28-sign-in-table.md.
import { useCallback, useEffect, useReducer, useState } from "react"
import { useRunAction } from "@/actions"
import { AUTH_COPY, useSession } from "@/backend"
import { useInstance, useLinkedAuth } from "../data"
import { forgetSignOut, rememberSignInMethod, returningWithGoogle } from "../last-used"
import { safeNext } from "../rules"
import { type SignInOptions, useSignInOptions } from "../sign-in-options"
import { type AtPassword, FormAlert } from "./fields"
import { DISHES } from "./guests"
import { SignInPage } from "./SignInPage"
import type { TableMood } from "./SignInTable"
import { useGoogleOneTap } from "./useGoogleOneTap"
import { useStarted, WaysIn } from "./WaysIn"

export interface SignInScreenProps {
	/** Where to go once signed in (any value; only a path on this app is followed). */
	next?: string
	authError?: boolean
	/** Hosted: the password form in place of the code (`?password=1`). */
	withPassword?: boolean
	/** The person came here to leave the account they were in. */
	switchAccount?: boolean
	go(to: string): void
}

/** One Tap's sign-in, with its refusal shown on the page (Google's prompt has closed by then). */
function useOneTap(options: SignInOptions | null, enabled: boolean) {
	const { run, pending } = useRunAction("sign_in_google_one_tap")
	const [alert, setAlert] = useState<string | null>(null)
	const onCredential = useCallback(
		async (idToken: string) => {
			setAlert(null)
			const result = await run({ idToken }, { failureShown: "inline" })
			if (result.ok) rememberSignInMethod("google")
			else setAlert(result.message)
		},
		[run],
	)
	const [autoSelect] = useState(returningWithGoogle)
	useGoogleOneTap({ clientId: options?.googleOneTapClientId, enabled, autoSelect, onCredential })
	return { pending, alert }
}

const EYES = { hidden: "shut", shown: "peek" } as const

/** What the table hears of the form. `coming`: someone is on their way in, so dinner is served. */
function useTable(coming: boolean, mailed: boolean) {
	const [digits, onDigits] = useState(0)
	const [refusals, onRefused] = useReducer((count: number) => count + 1, 0)
	const [at, onAtPassword] = useState<AtPassword>(null)
	const mood: TableMood = {
		served: coming ? DISHES.length : digits,
		mailed,
		refusals,
		eyes: at ? EYES[at] : "open",
	}
	return { mood, hears: { onDigits, onRefused, onAtPassword } }
}

export function SignInScreen({
	next,
	authError,
	withPassword = false,
	switchAccount = false,
	go,
}: SignInScreenProps) {
	useLinkedAuth()
	const session = useSession()
	const instance = useInstance()
	const { options, selfHost } = useSignInOptions(instance)
	const target = safeNext(next)
	const started = useStarted()
	const verifying = session.status === "loading" && session.socialReturn === "verifying"
	const unfinished = session.status === "signedOut" && session.socialReturn === "failed"
	const arrived = session.status === "signedIn"
	const chosen = started.social || started.code || started.password || started.step === "code"
	const oneTap = useOneTap(options, session.status === "signedOut" && !chosen)
	const { mood, hears } = useTable(
		started.social || started.password || oneTap.pending || verifying || arrived,
		started.step === "code",
	)
	useEffect(() => {
		if (session.status !== "signedIn") return
		forgetSignOut()
		go(target)
	}, [session.status, go, target])

	// Refused includes somebody who changed their mind at Google or Apple, so it has a code of its own.
	const broke = unfinished ? "code-auth_unfinished" : authError ? "code-auth_refused" : null
	useEffect(() => {
		if (broke) globalThis.bunaTrouble?.("said", null, broke)
	}, [broke])

	const alert = unfinished ? AUTH_COPY.unfinished : authError ? AUTH_COPY.generic : oneTap.alert
	return (
		<SignInPage
			lede={
				target.startsWith("/authorize") ? "New here? Signing in creates your household." : undefined
			}
			titled={started.step === "email"}
			mood={mood}
		>
			{alert ? (
				<div className="mb-lg">
					<FormAlert>{alert}</FormAlert>
				</div>
			) : null}
			{options === null && !selfHost ? (
				<div role="status" className="min-h-48">
					<span className="sr-only">Loading ways to sign in</span>
				</div>
			) : (
				<WaysIn
					options={options}
					selfHost={selfHost}
					withPassword={withPassword}
					unclaimed={
						instance.status === "ready" &&
						instance.data.edition === "self_host" &&
						!instance.data.claimed
					}
					next={target}
					switchAccount={switchAccount}
					started={started}
					oneTap={oneTap.pending}
					verifying={verifying}
					arrived={arrived}
					hears={hears}
				/>
			)}
		</SignInPage>
	)
}
