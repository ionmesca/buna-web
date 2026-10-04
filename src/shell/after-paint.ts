// The shell parts that load after first paint (deferred.tsx): closed overlays at first paint.
// AppShell preloads the ones its frame can open once the page is idle; `when` loads one sooner.
import { deferred } from "./deferred"
import { PaletteEarly } from "./PaletteEarly"
import { PlusDesktopPlaceholder } from "./PlusSheet"

/** Until it loads, a hidden field holds the focus and the typing (PaletteEarly). */
export const CommandPalette = deferred(
	() => import("./CommandPalette").then((module) => module.CommandPalette),
	PaletteEarly,
)
export const ShortcutsSheet = deferred(() =>
	import("./ShortcutsSheet").then((module) => module.ShortcutsSheet),
)
export const AskSheet = deferred(() => import("./AskSheet").then((module) => module.AskSheet))
export const PlusMobile = deferred(() => import("./PlusMobile").then((module) => module.PlusMobile))
/** Until it is first opened, the sidebar shows the same + button (a tap loads and opens it). */
export const PlusDesktop = deferred(
	() => import("./PlusDesktop").then((module) => module.PlusDesktop),
	PlusDesktopPlaceholder,
	{ holdUntilWanted: true },
)

/** What each frame can open, preloaded when idle. */
export const AFTER_PAINT = {
	desktop: [PlusDesktop, CommandPalette, ShortcutsSheet],
	mobile: [AskSheet, PlusMobile, CommandPalette],
} as const
