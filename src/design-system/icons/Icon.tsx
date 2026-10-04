// The one icon API (owner ruling: Phosphor Regular, Fill when active). Native names, native glyphs,
// native optical scale. The box is about 1.3 × the paired text size, so by default it follows the
// font size it sits in (`1.3em`); pass a size token for chrome and heroes.
//
// The first chunk carries only the art the app frame draws (first-paint.gen.ts). The catalogue is
// requested as soon as this module runs, so it arrives alongside the first screen's own chunk; an
// icon drawn before then holds its box empty and fills in when it lands (no layout shift).
import { type CSSProperties, useSyncExternalStore } from "react"
import { cn } from "../cn"
import type { IconArt, IconName } from "./catalogue.gen"
import { FIRST_PAINT_ICONS } from "./first-paint.gen"

export type { IconName }

let catalogue: Readonly<Record<IconName, IconArt>> | null = null
const listeners = new Set<() => void>()
let loading: Promise<void> | null = null
let failures = 0
let failedUrl: string | null = null
/** The catalogue module. Chromium remembers a failed module fetch for the page's life, so a retry
 *  asks for the URL the failure named with a query added (the catalogue imports nothing, so a
 *  second copy is harmless); Safari, whose failure names no URL, fetches again (nothing preloads
 *  the module itself: vite.config.ts). */
function importCatalogue(): Promise<typeof import("./catalogue.gen")> {
	if (!failedUrl) return import("./catalogue.gen")
	return import(/* @vite-ignore */ `${failedUrl}?retry=${failures}`)
}
/** Loads the catalogue once; a failed load (offline, a flaky network) is asked for again on a
 *  backoff (2 s, 4 s, 8 s, then every 16 s) and whenever another icon mounts meanwhile. */
function loadCatalogue(): Promise<void> {
	loading ??= importCatalogue().then(
		(module) => {
			catalogue = module.ICONS
			for (const listener of [...listeners]) listener()
		},
		(error: unknown) => {
			loading = null
			failedUrl ??= String(error).match(/https?:\/\/\S+?\.js/)?.[0] ?? null
			setTimeout(
				() => void loadCatalogue().catch(() => undefined),
				2000 * 2 ** Math.min(failures++, 3),
			)
			throw error
		},
	)
	return loading
}
loadCatalogue().catch(() => undefined)
const subscribe = (listener: () => void) => {
	listeners.add(listener)
	if (!catalogue) loadCatalogue().catch(() => undefined)
	return () => listeners.delete(listener)
}

/** Resolves once every icon can draw (stories and tests that inspect the art wait for it). */
export function iconsReady(): Promise<void> {
	return loadCatalogue()
}

function artOf(name: IconName, all: typeof catalogue): IconArt | undefined {
	return FIRST_PAINT_ICONS[name] ?? all?.[name]
}

export const ICON_SIZE = {
	xs: "var(--icon-xs)",
	sm: "var(--icon-sm)",
	md: "var(--icon-md)",
	lg: "var(--icon-lg)",
	chrome: "var(--icon-chrome)",
	hero: "var(--icon-hero)",
	text: "1.3em",
} as const

export interface IconProps {
	name: IconName
	/** Selected or active state: the Fill glyph when the icon has one, else Regular. */
	active?: boolean
	size?: keyof typeof ICON_SIZE
	/** Accessible name. Omit for decorative icons beside a visible label (they are hidden). */
	label?: string
	className?: string
}

/** viewBox that applies the manifest's optical scale inside the box (never a CSS transform). */
function viewBox(scale = 1): string {
	const side = 256 / scale
	const origin = (256 - side) / 2
	return `${origin} ${origin} ${side} ${side}`
}

export function Icon({ name, active = false, size = "text", label, className }: IconProps) {
	const all = useSyncExternalStore(subscribe, () => catalogue)
	const art = artOf(name, all)
	const paths = (active && art?.fill) || art?.regular || []
	const box = ICON_SIZE[size]
	const style: CSSProperties = { width: box, height: box }
	return (
		<svg
			viewBox={viewBox(art?.scale)}
			fill="currentColor"
			className={cn("inline-block shrink-0", className)}
			style={style}
			data-icon={name}
			data-active={active && art?.fill ? "" : undefined}
			role={label ? "img" : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			{paths.map((d) => (
				<path key={d} d={d} />
			))}
		</svg>
	)
}

/** The manifest's accessible fallback name for an icon (icon-only buttons still set aria-label);
 *  the name itself until the catalogue has loaded. */
export function iconLabel(name: IconName): string {
	return artOf(name, catalogue)?.label ?? name
}
