// The frame the session pages share (claim, join, approve, no household; sign-in has SignInPage): the b
// on its square (an invite has its own picture there), a title, a lede, then the page's own body. On a
// phone it sits straight on the page background, like native's sign-in gate; from 640 px it is a card
// centred in the upper third (web prototype claim).
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { BunaTile } from "@/design-system/components/BunaMark"
import { StillLife, type StillLifeName } from "@/design-system/components/StillLife"
import { Button } from "@/design-system/primitives/button"
import { FormAlert } from "./fields"

export interface AuthPageProps {
	title: string
	lede?: ReactNode
	/** A picture of how things stand, in place of the b. */
	art?: StillLifeName
	children?: ReactNode
	className?: string
}

export function AuthPage({ title, lede, art, children, className }: AuthPageProps) {
	const mark = <BunaTile side={64} />
	return (
		<main
			className={cn(
				"flex min-h-dvh flex-col items-center bg-background px-lg pt-[max(48px,10vh)] pb-10 sm:px-lg",
			)}
		>
			<div
				className={cn(
					"flex w-full max-w-[400px] flex-col",
					"sm:rounded-panel sm:bg-card sm:px-7 sm:pt-7 sm:pb-6",
					"sm:[box-shadow:var(--shadow-hairline),var(--shadow-top-light)]",
					// A field is card-coloured, so on this card it takes the page's colour to stay a field.
					"sm:[&_[data-slot=input]]:bg-background",
					className,
				)}
			>
				<header className="mb-xl flex flex-col items-center gap-md text-center">
					{art ? <StillLife name={art} fallback={mark} /> : mark}
					<div className="flex flex-col gap-xs">
						<h1 className="text-balance text-title text-label-primary">{title}</h1>
						{lede ? <p className="text-pretty text-subtitle text-label-secondary">{lede}</p> : null}
					</div>
				</header>
				{children}
			</div>
		</main>
	)
}

/** A session page that only tells: a title, a lede, and at most one way forward. */
export function AuthNotice({
	title,
	lede,
	note,
	art,
	action,
}: {
	title: string
	lede?: string
	/** The reason in the backend's words, for whoever made what failed. */
	note?: string
	art?: StillLifeName
	action?: { label: string; run(): void }
}) {
	return (
		<AuthPage title={title} lede={lede} art={art}>
			{action ? (
				<Button variant="affirmative" className="w-full" onClick={action.run}>
					{action.label}
				</Button>
			) : null}
			{note ? <p className="text-center text-footnote text-label-secondary">{note}</p> : null}
		</AuthPage>
	)
}

export function TryAgain({ run }: { run(): void }) {
	return (
		<Button variant="ordinary" size="sm" className="self-start" onClick={run}>
			Try again
		</Button>
	)
}

/** A read the page needs failed: the backend's copy and Try again. */
export function AuthLoadFailed({
	title,
	message,
	retry,
}: {
	title: string
	message: string
	retry(): void
}) {
	return (
		<AuthPage title={title}>
			<FormAlert action={<TryAgain run={retry} />}>{message}</FormAlert>
		</AuthPage>
	)
}
