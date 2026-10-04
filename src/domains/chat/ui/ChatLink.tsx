// Every link Chat draws goes through backend/links.ts: app links open in the app (a heybuna.com
// recipe link opens the in-app Read page), other web links open outside with noopener, and anything
// else is plain text. Receipts and cards open their place only on tap (owner ruling: Chat never
// navigates by itself). On a phone the Ask sheet closes first, so the place is what you see.
import { useRouter } from "@tanstack/react-router"
import { createContext, type MouseEvent, type ReactNode, useCallback, useContext } from "react"
import { type AppLink, resolveHref, useBackend } from "@/backend"
import { cn } from "@/design-system/cn"

const BeforeOpen = createContext<(() => void) | null>(null)

/** Runs `onBeforeOpen` (the sheet's close) before any in-app link from inside opens. */
export function ChatLinkScope({
	onBeforeOpen,
	children,
}: {
	onBeforeOpen?: () => void
	children: ReactNode
}) {
	return <BeforeOpen.Provider value={onBeforeOpen ?? null}>{children}</BeforeOpen.Provider>
}

/** Opens an in-app path: through the router when there is one, else a plain page load. */
export function useOpenInApp(): (to: string) => void {
	const router = useRouter({ warn: false }) as ReturnType<typeof useRouter> | undefined
	const beforeOpen = useContext(BeforeOpen)
	return useCallback(
		(to: string) => {
			beforeOpen?.()
			if (router) router.history.push(to)
			else window.location.assign(to)
		},
		[router, beforeOpen],
	)
}

export function useResolve(): (href: string) => AppLink {
	const { appOrigins } = useBackend()
	return useCallback((href: string) => resolveHref(href, { appOrigins }), [appOrigins])
}

const LINK =
	"underline decoration-(--color-label-secondary) underline-offset-2 hover:decoration-current"

/** A link in a reply. */
export function ChatLink({ href, children }: { href: string; children: ReactNode }) {
	const resolve = useResolve()
	const open = useOpenInApp()
	const link = resolve(href)
	if (link.kind === "inert") return <>{children}</>
	if (link.kind === "external")
		return (
			<a href={link.href} target={link.target} rel={link.rel} className={LINK}>
				{children}
			</a>
		)
	const onClick = (event: MouseEvent) => {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
		event.preventDefault()
		open(link.to)
	}
	return (
		<a href={link.to} onClick={onClick} className={cn(LINK)}>
			{children}
		</a>
	)
}
