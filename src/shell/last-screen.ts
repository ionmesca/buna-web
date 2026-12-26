// The picture of the last screen (public/last-screen.js draws it before the app has loaded): when a
// room is pictured, what the picture leaves out, and how the app takes over from it.
// docs/decisions/2026-12-26-last-screen.md
import { type RefObject, useEffect, useRef } from "react"
import { memoryFor, useBackend } from "@/backend"
import { noteSeen } from "@/design-system/components/still-life-photos"
import { whenIdle } from "./deferred"
import { KEPT_IDS, type KeptId } from "./kept-ahead"
import { PAGE_SCROLLER } from "./scroll-place"

/** A room is pictured once nothing in it has changed for this long. */
export const STILL_MS = 1500
/** Once the app has drawn its page, what is still loading in it holds the picture at most this long. */
export const HANDOVER_CAP_MS = 1500
/** How far below the window the picture goes on: a phone's window grows as its address bar hides. */
const BELOW = 160
/** A page left scrolled comes back scrolled when it is reloaded, and the picture shows its top. */
const SCROLLED = "buna.scrolled"

const WAITING = "[aria-busy=true], [data-skeleton]"
const OVERLAY = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]"

const waits = (page: Element) =>
	[...page.querySelectorAll(WAITING)].some((part) => !part.closest("[inert]"))

const scrolledBy = () =>
	Math.max(window.scrollY, document.querySelector(PAGE_SCROLLER)?.scrollTop ?? 0)

const pinned = (element: Element) =>
	["sticky", "fixed"].includes(getComputedStyle(element).position)

/**
 * `live` as the top of the page shows it: without what is hidden (`inert`), what starts below
 * `limit` (in window coordinates; null cuts nothing), and what must be one of a kind in a page.
 */
function copyOf(live: Element, limit: number | null): Element | null {
	if (live.hasAttribute("inert")) return null
	let below = limit
	if (below !== null) {
		const box = live.getBoundingClientRect()
		if (box.height > 0 && box.top > below) {
			if (!pinned(live)) return null
			below = null // stands at its edge of the window, however far the page is scrolled
		}
	}
	const copy = live.cloneNode(false) as Element
	for (const child of live.childNodes) {
		const part = child instanceof Element ? copyOf(child, below) : child.cloneNode()
		if (part) copy.append(part)
	}
	// A drawing refers to its own parts by id.
	if (!live.closest("svg")) copy.removeAttribute("id")
	for (const name of ["name", "loading", "data-scrolled"]) copy.removeAttribute(name)
	return copy
}

/** The page as a picture, or null while it shows more than the room (a sheet, a skeleton). */
function takePicture() {
	const shell = document.querySelector("#root [data-shell]")
	const build = document.querySelector("script[type=module][src]")?.getAttribute("src")
	if (!shell || !build || window.location.search || document.querySelector(OVERLAY)) return null
	if (waits(shell)) return null
	const height = window.innerHeight + BELOW
	const { frame, density } = document.documentElement.dataset
	return {
		build,
		day: new Date().toDateString(),
		width: window.innerWidth,
		height,
		page: { frame, density },
		html: copyOf(shell, height - scrolledBy())?.outerHTML,
	}
}

/**
 * Keeps a picture of one kept room while it is shown: taken once it has been still for a moment, and
 * as the page is hidden. Left before a change could be pictured, the room loses its picture, so the
 * next open never starts from a screen the person had already changed.
 */
export function useLastScreen(id: KeptId, room: RefObject<HTMLElement | null>, shown: boolean) {
	const memory = memoryFor(useBackend())
	const stale = useRef(true)
	useEffect(() => {
		const node = room.current
		// Hidden, a room is not drawn again as its reads change (useStalePictures drops its picture).
		if (!shown || !node)
			return memory.onChange(() => {
				stale.current = true
			})
		let cancel = () => {}
		const take = () => {
			const picture = stale.current && takePicture()
			if (picture && memory.keepPicture(id, picture)) stale.current = false
		}
		const takeSoon = () => {
			cancel()
			const timer = setTimeout(() => {
				cancel = whenIdle(take)
			}, STILL_MS)
			cancel = () => clearTimeout(timer)
		}
		const changed = () => {
			stale.current = true
			takeSoon()
		}
		// The frame is in the picture too, and shows other rooms' counts.
		const stopListening = memory.onChange(changed)
		const changes = new MutationObserver(changed)
		changes.observe(node, {
			subtree: true,
			childList: true,
			characterData: true,
			attributeFilter: ["class", "src", "aria-checked", "aria-pressed"],
		})
		if (stale.current) takeSoon()
		const leaving = () => {
			if (document.visibilityState !== "hidden") return
			take()
			if (stale.current) memory.dropPicture(id)
			if (scrolledBy() > 0) sessionStorage.setItem(SCROLLED, "1")
			else sessionStorage.removeItem(SCROLLED)
		}
		document.addEventListener("visibilitychange", leaving)
		return () => {
			cancel()
			stopListening()
			changes.disconnect()
			document.removeEventListener("visibilitychange", leaving)
			if (stale.current) memory.dropPicture(id)
		}
	}, [id, room, memory, shown])
}

/** A live answer that differs from the remembered one makes every picture old, except that of the
 *  room it shows in, which is taken again as the room changes. */
export function useStalePictures(shown: KeptId | null) {
	const memory = memoryFor(useBackend())
	useEffect(
		() =>
			memory.onChange(() => {
				for (const id of KEPT_IDS) if (id !== shown) memory.dropPicture(id)
			}),
		[memory, shown],
	)
}

/** What a tap at this point presses, and what that says. */
function pressed(x: number, y: number) {
	const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("a, button")
	const name = target?.getAttribute("aria-label") ?? target?.textContent
	return target && { target, says: `${target.tagName} ${name}` }
}

/**
 * The app takes over from the picture: once it has drawn its page with nothing in it still loading
 * (or for HANDOVER_CAP_MS at most), the picture goes, in the same frame. What the app drew is what
 * was already on screen, so none of it arrives. A tap made on the picture is made again, if the same
 * thing is there.
 */
export function takeOverFromPicture() {
	const picture = document.getElementById("last-screen")
	const root = document.getElementById("root")
	if (!picture || !root) return
	for (const stillLife of picture.querySelectorAll<HTMLElement>("[data-still-life]"))
		noteSeen(stillLife.dataset.stillLife ?? "")
	let cap: ReturnType<typeof setTimeout> | undefined
	const takeOver = () => {
		drawing.disconnect()
		clearTimeout(cap)
		const [x, y] = (picture.dataset.tap ?? "").split(" ").map(Number)
		const tap = x !== undefined && y !== undefined ? { x, y } : null
		picture.inert = false // only what is not inert can be found under a point
		// A picture already gone (its time ran out) has nothing to say about what was under the tap.
		const wanted = tap && picture.isConnected && pressed(tap.x, tap.y)
		picture.remove()
		for (const animation of root.getAnimations({ subtree: true }))
			if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish()
		const there = tap && pressed(tap.x, tap.y)
		if (wanted && there?.says === wanted.says) there.target.click()
	}
	const drawing = new MutationObserver(() => {
		const page = root.querySelector(PAGE_SCROLLER) ?? root
		if (!page.textContent?.trim()) return
		if (waits(page)) cap ??= setTimeout(takeOver, HANDOVER_CAP_MS)
		else takeOver()
	})
	drawing.observe(root, { childList: true, subtree: true, attributeFilter: ["aria-busy"] })
}
