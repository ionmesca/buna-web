// What the guests do on the sign-in page the moment something happens there: they look at the letter
// being typed, stretch a neck for it, shake their heads at a refusal, hop when pressed. Decoration
// only: nothing waits for it, and nothing here reads what is typed further than where its end stands.
// All that follows from the page's state (dishes, closed eyes, the snail) is CSS, in table.css.
import { prefersReducedMotion } from "@/design-system/motion"

const HOP: Keyframe[] = [
	{ transform: "none" },
	{ transform: "scale(1.06, 0.93)", offset: 0.16 },
	{ transform: "translateY(-15%) rotate(-5deg) scale(0.97, 1.04)", offset: 0.48 },
	{ transform: "scale(1.05, 0.95)", offset: 0.82 },
	{ transform: "none" },
]
const NOD: Keyframe[] = [
	{ transform: "none" },
	{ transform: "scale(0.975, 1.045)", offset: 0.4 },
	{ transform: "none" },
]
const NO: Keyframe[] = [0, -6, 6, -5, 4, 0].map((turn) => ({ transform: `rotate(${turn}deg)` }))

const guestsOf = (stage: HTMLElement) =>
	Array.from(stage.querySelectorAll<HTMLElement>("[data-guest]"))

function move(
	guest: HTMLElement | undefined,
	frames: Keyframe[],
	timing: KeyframeAnimationOptions,
) {
	if (prefersReducedMotion()) return
	guest?.querySelector("[data-body]")?.animate?.(frames, { easing: "ease-in-out", ...timing })
}

/** A wrong address, a wrong code: everyone but the snail says no. */
export function refuse(stage: HTMLElement): void {
	guestsOf(stage)
		.slice(0, -1)
		.forEach((guest, index) => {
			move(guest, NO, { duration: 560, delay: index * 28 })
		})
}

/** Everyone looks at a point on the page, each from where they sit. */
function look(stage: HTMLElement, x: number, y: number, far: number): void {
	if (prefersReducedMotion()) return
	const seats = guestsOf(stage).map((guest) => ({ guest, box: guest.getBoundingClientRect() }))
	for (const { guest, box } of seats) {
		const dx = x - box.left - box.width * 0.35
		const dy = y - box.top - box.height * 0.4
		const away = Math.hypot(dx, dy) || 1
		const turn = (far * Math.min(1, away / 90)) / away
		guest.style.setProperty("--look-x", `${dx * turn}%`)
		guest.style.setProperty("--look-y", `${dy * turn}%`)
	}
}

let ruler: CanvasRenderingContext2D | null = null

/** Where the last letter in a field stands. */
function endOf(field: HTMLInputElement): { x: number; y: number } {
	const box = field.getBoundingClientRect()
	const style = getComputedStyle(field)
	const start = Number.parseFloat(style.paddingLeft)
	ruler ??= document.createElement("canvas").getContext("2d")
	if (ruler) ruler.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
	const letters = field.type === "email" ? (ruler?.measureText(field.value).width ?? 0) : 0
	return {
		x: box.left + Math.min(start + letters, box.width - start),
		y: box.top + box.height / 2,
	}
}

const emailField = (target: EventTarget | null) =>
	target instanceof HTMLInputElement && target.type === "email" ? target : null

/** Listens on the page for as long as the table is there. Returns the way to stop. */
export function followPage(page: HTMLElement, stage: HTMLElement): () => void {
	const stop = new AbortController()
	const on = { signal: stop.signal }
	let typing = false
	let last = -1
	const watch = (field: HTMLInputElement) => {
		const end = endOf(field)
		look(stage, end.x, end.y, 40)
	}
	page.addEventListener(
		"focusin",
		({ target }) => {
			const field = emailField(target)
			typing = field !== null
			stage.toggleAttribute("data-leaning", typing)
			if (field) watch(field)
		},
		on,
	)
	page.addEventListener(
		"focusout",
		() => {
			typing = false
			stage.removeAttribute("data-leaning")
		},
		on,
	)
	page.addEventListener(
		"input",
		({ target }) => {
			const field = emailField(target)
			if (!field) return
			watch(field)
			// A different neck for every letter.
			last = (last + 1 + Math.floor(Math.random() * 4)) % 5
			move(guestsOf(stage)[last], NOD, { duration: 230 })
		},
		on,
	)
	page.addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType === "mouse" && !typing) look(stage, event.clientX, event.clientY, 34)
		},
		on,
	)
	stage.addEventListener(
		"click",
		({ target }) => {
			const guest = target instanceof Element ? target.closest<HTMLElement>("[data-guest]") : null
			if (guest) move(guest, HOP, { duration: 500, easing: "ease-out" })
		},
		on,
	)
	return () => stop.abort()
}
