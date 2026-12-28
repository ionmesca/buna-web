// Sign in with a code by email (Better Auth email OTP): an email, then the six digits from the mail.
// The code signs in as soon as the sixth digit lands, so there is no button for it (Enter works too). A
// new code can be asked for after 30 seconds; the backend's own limits answer anything faster. The answer
// never says whether an account exists.
import { useEffect, useId } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Field, FormAlert } from "./fields"
import { LastUsedHint, lastUsedBadge } from "./SocialSignIn"
import { type CodeEvents, type CodeForm, useCodeForm } from "./use-code-form"

function EmailStep({
	f,
	disabled,
	lastUsed,
}: {
	f: CodeForm
	disabled: boolean
	lastUsed: boolean
}) {
	const hint = useId()
	return (
		<>
			<Field
				label="Email"
				name="email"
				disabled={disabled}
				type="email"
				inputMode="email"
				autoComplete="email"
				autoCapitalize="none"
				spellCheck={false}
				value={f.email}
				onChange={f.editEmail}
				error={f.error}
			/>
			<Button
				type="submit"
				className="w-full gap-sm"
				disabled={disabled || f.busy}
				aria-busy={f.sending || undefined}
				aria-describedby={lastUsed ? hint : undefined}
			>
				<Icon name="email" />
				{f.sending ? "Sending a code…" : "Email me a code"}
				{lastUsed ? lastUsedBadge : null}
			</Button>
			{lastUsed ? <LastUsedHint id={hint} /> : null}
		</>
	)
}

function CodeEntry({ f, disabled }: { f: CodeForm; disabled: boolean }) {
	return (
		<>
			<p className="text-pretty text-subtitle text-label-secondary">
				We sent a code to <span className="text-label-primary">{f.email.trim()}</span>. It works for
				10 minutes.
			</p>
			<Field
				// The step is about this field: it has the focus as soon as it is there.
				autoFocus
				label="Code"
				name="code"
				disabled={disabled}
				inputMode="numeric"
				autoComplete="one-time-code"
				pattern="[0-9]*"
				readOnly={f.verifying}
				aria-busy={f.verifying || undefined}
				value={f.code}
				onChange={f.editCode}
				error={f.error}
				className="si-code text-center text-title tabular-nums tracking-[0.4em] indent-[0.4em]"
			/>
			<div className="relative">
				<p
					role="status"
					className="pointer-events-none absolute inset-0 grid place-items-center text-subtitle text-label-secondary"
				>
					{f.verifying ? "Signing in…" : null}
				</p>
				<div className={cn("-mx-md flex flex-wrap justify-between", f.verifying && "invisible")}>
					<Button
						type="button"
						variant="quiet"
						size="sm"
						className="min-h-11"
						disabled={f.busy}
						onClick={f.startOver}
					>
						Use another email
					</Button>
					<Button
						type="button"
						variant="quiet"
						size="sm"
						className="min-h-11"
						disabled={f.busy || !f.canResend}
						onClick={f.resend}
					>
						Send a new code
					</Button>
				</div>
			</div>
		</>
	)
}

export function EmailCodeSignIn({
	disabled = false,
	arrived = false,
	lastUsed = false,
	onPendingChange,
	...events
}: CodeEvents & {
	disabled?: boolean
	/** Signed in, and on the way to the next page. */
	arrived?: boolean
	lastUsed?: boolean
	onPendingChange?(pending: boolean): void
}) {
	const f = useCodeForm({ disabled, arrived, ...events })
	useEffect(() => onPendingChange?.(f.busy), [f.busy, onPendingChange])
	// Taken off the page and put back, it begins with the email again, and so does the page around it.
	const { onStepChange, onDigits } = events
	useEffect(
		() => () => {
			onStepChange?.("email")
			onDigits?.(0)
		},
		[onStepChange, onDigits],
	)
	return (
		<form ref={f.form} noValidate onSubmit={f.submit} className="flex flex-col gap-md">
			{f.alert ? <FormAlert>{f.alert}</FormAlert> : null}
			{f.step === "email" ? (
				<EmailStep f={f} disabled={disabled} lastUsed={lastUsed} />
			) : (
				<CodeEntry f={f} disabled={disabled} />
			)}
		</form>
	)
}
