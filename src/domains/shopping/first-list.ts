// The first list on this device says in words that it can be shared. From its first tick on, the icon in the
// header does. Storage can be missing or refuse writes (a private window): it then holds for this visit.
import { useEffect, useState } from "react"

const KEY = "buna.shopping.begun"

/** Something on a list was ticked on this device once. */
export function begun(): boolean {
	try {
		return window.localStorage.getItem(KEY) !== null
	} catch {
		return false
	}
}

export function useFirstList(ticked: boolean): boolean {
	const [first, setFirst] = useState(() => !begun())
	useEffect(() => {
		if (!ticked || !first) return
		setFirst(false)
		try {
			window.localStorage.setItem(KEY, "1")
		} catch {
			// It says so again on the next visit.
		}
	}, [ticked, first])
	return first
}
