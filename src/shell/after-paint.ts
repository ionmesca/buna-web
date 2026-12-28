// The shell parts that load after first paint (deferred.tsx): closed overlays at first paint.
// AppShell preloads the ones its frame can open once the page is idle; `when` loads one sooner.
// Whoever opens one passes `onLoadError={couldNotOpen(close)}` (LoadTrouble.tsx): a part a person
// is waiting for that cannot load closes and says so, with Reload.
import { loadCookInHand } from "@/domains/cook"
import { loadHouseholdFaces } from "@/domains/settings"
import { deferred } from "./deferred"
import { PaletteEarly } from "./PaletteEarly"
import { PlusDesktopPlaceholder } from "./PlusTrigger"

/** Until it loads, a hidden field holds the focus and the typing (PaletteEarly). */
export const CommandPalette = deferred(
	() => import("./CommandPalette"),
	(module) => module.CommandPalette,
	PaletteEarly,
)
export const ShortcutsSheet = deferred(
	() => import("./ShortcutsSheet"),
	(module) => module.ShortcutsSheet,
)
/** Only where Buna has no assistant (AppShell preloads it there). */
export const PlanAheadSheet = deferred(
	() => import("./PlanAheadSheet"),
	(module) => module.PlanAheadSheet,
)
export const PlusMobile = deferred(
	() => import("./PlusMobile"),
	(module) => module.PlusMobile,
)
/** Until it is first opened, the sidebar shows the same + button (a tap loads and opens it). */
export const PlusDesktop = deferred(
	() => import("./PlusDesktop"),
	(module) => module.PlusDesktop,
	PlusDesktopPlaceholder,
	{ holdUntilWanted: true },
)

/** The sidebar's household name and the phone's picture of you open it. */
export const HouseholdMenu = deferred(
	() => import("./HouseholdMenu"),
	(module) => module.HouseholdMenu,
)
export const HouseholdFaces = deferred(loadHouseholdFaces, (module) => module.HouseholdFaces)

/** The pill of a cook that was put down for a moment. */
export const CookInHand = deferred(loadCookInHand, (module) => module.CookInHand)

/** The names of icon-only buttons, for a pointer or the keyboard: desktop frame only. */
export const NameTips = deferred(
	() => import("@/design-system/components/NameTips"),
	(module) => module.NameTips,
)

/** What each frame can open, preloaded when idle. */
export const AFTER_PAINT = {
	desktop: [PlusDesktop, HouseholdMenu, HouseholdFaces, CommandPalette, ShortcutsSheet, NameTips],
	mobile: [PlusMobile, HouseholdMenu, CommandPalette],
} as const
