// The sign-in page's frame: Buna's name, the title and the form straight on the page, and the table with
// its guests, beside the form on a wide screen and under it on a phone. The other session pages keep
// AuthPage's card.
import { type ReactNode, useRef } from "react"
import { cn } from "@/design-system/cn"
import { BunaName } from "@/design-system/components/BunaMark"
import { SignInTable, type TableMood } from "./SignInTable"

export function SignInPage({
	lede,
	titled = true,
	mood,
	children,
}: {
	lede?: string
	/** Off once the way in is chosen and only the code is left: the title gives the table its room. */
	titled?: boolean
	mood: TableMood
	children: ReactNode
}) {
	const page = useRef<HTMLElement>(null)
	return (
		<main ref={page} className="si-page bg-background">
			<BunaName className="si-name" />
			<div className="si-form">
				<header
					className={cn(
						titled
							? "mb-xl flex flex-col gap-sm text-center split:mb-7 split:gap-md split:text-left"
							: "sr-only",
					)}
				>
					<h1 className="si-title text-balance font-bold text-label-primary">
						Your kitchen, planned
					</h1>
					{lede ? <p className="text-pretty text-body text-label-secondary">{lede}</p> : null}
				</header>
				{children}
			</div>
			<SignInTable page={page} {...mood} />
		</main>
	)
}
