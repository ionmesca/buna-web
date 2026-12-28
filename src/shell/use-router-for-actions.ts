// The router's side of router-port.ts, bound while a signed-in or public page is up.
import { useRouter } from "@tanstack/react-router"
import { useEffect } from "react"
import { noteNavigationSource } from "./nav-motion"
import { placeOf, underCook } from "./rooms"
import { bindRouter, keepSettingsDoor, keptSettingsDoor } from "./router-port"
import { backThrough } from "./scroll-place"

/** What the shell's actions ask the router (router-port.ts): where it is (it moves at once; the
 *  address bar follows a microtask later), and the way back to the page Settings was opened from. */
export function useRouterForActions() {
	const router = useRouter()
	useEffect(() => {
		const { history } = router
		const back = backThrough(router)
		let door = keptSettingsDoor(history.location.state.__TSR_key)
		const note = () => {
			const { href, pathname, state } = history.location
			const { layer, room: at } = placeOf(pathname)
			if (layer === "frame" && at !== "settings") door = { href, index: state.__TSR_index }
			keepSettingsDoor(door, state.__TSR_key)
		}
		note()
		const unsubscribe = history.subscribe(note)
		bindRouter({
			href: () => new URL(history.location.href, window.location.origin).href,
			leaveSettings: () => {
				const steps = door ? history.location.state.__TSR_index - door.index : 0
				// The entry itself, so Back from there does not lead into Settings again.
				if (steps > 0) history.go(-steps)
				else history.replace(door?.href ?? "/plan")
			},
			backTo: (path) => {
				const goes = back(path)
				if (goes) noteNavigationSource("pointer")
				return goes
			},
			leaveCook: (source) => {
				const page = underCook(history.location.state.trail)
				if (!page || !back(page)) return false
				noteNavigationSource(source)
				return true
			},
		})
		return () => {
			unsubscribe()
			bindRouter(null)
		}
	}, [router])
}
