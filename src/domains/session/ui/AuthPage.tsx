// The frame every session page shares (sign-in, claim, join, no household): the B mark chip, a
// title, a lede, then the page's own body. On a phone it sits straight on the page background, like
// native's sign-in gate; from 640 px it is a card centred in the upper third (web prototype claim).
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { BeetMarkTile } from "@/design-system/components/BeetMark"
import { Button } from "@/design-system/primitives/button"
import { FormAlert } from "./fields"

export interface AuthPageProps {
	title: string
	lede?: ReactNode
	/** Draw the B mark on once (a brand moment: the first page a person sees). */
	drawMark?: boolean
	children?: ReactNode
	className?: string
}

/** The sign-in chip: 64 px brand square with the B mark by the clear-space rule (native BrandChip). */
export function BrandChip({ draw = false }: { draw?: boolean }) {
	return <BeetMarkTile side={64} tone="brand" draw={draw} />
}

export function AuthPage({ title, lede, drawMark = false, children, className }: AuthPageProps) {
	return (
		<main className="flex min-h-dvh flex-col items-center bg-background px-lg pt-[max(48px,10vh)] pb-10 sm:px-lg">
			<div
				className={cn(
					"flex w-full max-w-[400px] flex-col",
					"sm:rounded-panel sm:bg-card sm:px-7 sm:pt-7 sm:pb-6",
					"sm:[box-shadow:var(--shadow-hairline),var(--shadow-top-light)]",
					className,
				)}
			>
				<header className="mb-xl flex flex-col items-center gap-md text-center">
					<BrandChip draw={drawMark} />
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
	action,
}: {
	title: string
	lede?: string
	action?: { label: string; run(): void }
}) {
	return (
		<AuthPage title={title} lede={lede}>
			{action ? (
				<Button variant="affirmative" className="w-full" onClick={action.run}>
					{action.label}
				</Button>
			) : null}
		</AuthPage>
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
			<FormAlert
				action={
					<Button variant="ordinary" size="sm" className="self-start" onClick={retry}>
						Try again
					</Button>
				}
			>
				{message}
			</FormAlert>
		</AuthPage>
	)
}
