// The name, email and password form the claim and join pages share. One attempt id per form, kept
// across retries, so a resubmit of the same attempt never makes a second account. Fields are checked
// with the backend's limits before anything is sent; a refusal lands beside the field it names, or
// over the whole form with "Sign in" when signing in is the way forward.
import { type FormEvent, type ReactNode, useRef, useState } from "react"
import { type ActionResult, useRunAction } from "@/actions"
import {
	checkSignUp,
	MIN_PASSWORD,
	placeRefusal,
	type Refusal,
	type SignUp,
	type SignUpField,
} from "../form-rules"
import { BusyButton, Field, FormAlert, focusSoon, PasswordField } from "./fields"

/** These forms show a failure in place, so the runner does not toast it too (POL F5). */
const INLINE = { failureShown: "inline" } as const

type Done = Extract<ActionResult, { ok: true }>

export interface SignUpFormProps {
	kind: "claim" | "invite"
	action: "claim_owner" | "join_household"
	/** The action's input besides name, email, password and attemptId (the token). */
	extra: Record<string, string>
	submitLabel: string
	pendingLabel: string
	initialEmail?: string
	onDone(result: Done): void
	/** Called as a checked form is sent, and when its answer comes back. */
	onAttempt?(): void
	onSettled?(ok: boolean): void
	/** Renders "Sign in" beside a refusal that offers it. */
	signInLink: ReactNode
	children?: ReactNode
}

type Errors = Partial<Record<SignUpField, string>>

/** The form's state and a submit that checks, runs the action and places any refusal. */
function useSignUp(props: SignUpFormProps) {
	const { run, pending } = useRunAction(props.action)
	const [attemptId] = useState(() => crypto.randomUUID())
	const [values, setValues] = useState<SignUp>({
		name: "",
		email: props.initialEmail ?? "",
		password: "",
	})
	const [errors, setErrors] = useState<Errors>({})
	const [alert, setAlert] = useState<Refusal | null>(null)
	const form = useRef<HTMLFormElement>(null)

	const edit = (field: SignUpField) => (event: { target: { value: string } }) => {
		setValues((current) => ({ ...current, [field]: event.target.value }))
		setErrors((current) => ({ ...current, [field]: undefined }))
	}

	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (pending) return
		const checked = checkSignUp(values)
		setAlert(null)
		if (!checked.ok) {
			setErrors(checked.errors)
			return focusSoon(form)
		}
		setErrors({})
		props.onAttempt?.()
		const result = await run({ ...props.extra, ...checked.value, attemptId }, INLINE)
		props.onSettled?.(result.ok)
		if (result.ok) return props.onDone(result)
		const placed = placeRefusal(props.kind, result.code, result.message)
		if (placed.field && !placed.signIn) {
			setErrors({ [placed.field]: placed.message })
			focusSoon(form)
		} else setAlert(placed)
	}
	return { form, values, edit, errors, alert, pending, submit }
}

export function SignUpForm(props: SignUpFormProps) {
	const { form, values, edit, errors, alert, pending, submit } = useSignUp(props)
	return (
		<form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-lg">
			{alert ? (
				<FormAlert action={alert.signIn ? props.signInLink : undefined}>{alert.message}</FormAlert>
			) : null}
			<Field
				label="Your name"
				name="name"
				autoComplete="name"
				value={values.name}
				onChange={edit("name")}
				error={errors.name}
			/>
			<Field
				label="Email"
				name="email"
				type="email"
				inputMode="email"
				autoComplete="email"
				autoCapitalize="none"
				spellCheck={false}
				value={values.email}
				onChange={edit("email")}
				error={errors.email}
			/>
			<PasswordField
				label="Password"
				name="password"
				autoComplete="new-password"
				value={values.password}
				onChange={edit("password")}
				error={errors.password}
				hint={`At least ${MIN_PASSWORD} characters`}
			/>
			<BusyButton
				type="submit"
				busy={pending}
				label={props.submitLabel}
				busyLabel={props.pendingLabel}
				className="mt-xs"
			/>
			{props.children}
		</form>
	)
}
