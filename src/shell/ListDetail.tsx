// A list and what is open beside it (ADR 0014): the detail is a card of its own at the right of the
// page's card, so each scrolls by itself. It slides in from the window's edge and the list makes room;
// in a narrow window it covers the list, which waits behind it, scroll and all. The screen's route
// decides what the detail is. How they move is beside-motion.ts.
import {
	Component,
	createRef,
	Fragment,
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
import { createPortal } from "react-dom"
import { lastEscape, useRunAction } from "@/actions"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { askOpenIn } from "./ask-state"
import { arrive, leave, makeRoom, type Standing, standing } from "./beside-motion"
import { useTable } from "./cards"
import { currentHref } from "./router-port"
import { useStepping } from "./stepping"

interface RoomProps {
	page: HTMLElement | null
	/** What is open beside the list, by the key of its row or card. */
	at?: string
	/** The row or card that is open, for the focus to go back to. */
	opener: RefObject<HTMLElement | null>
	children: ReactNode
}

const OPENED = "main [aria-current=true]:not([inert] *)"

/** What the open recipe was opened from: what was pressed in the card at rest, else its row or card. */
const openerOf = (pressed: HTMLElement | null) =>
	pressed?.isConnected && pressed.closest(".rest-card")
		? pressed
		: (document.querySelector<HTMLElement>(OPENED) ?? pressed)

/** The list, which makes room as the detail comes and goes. A class, because only
 *  `getSnapshotBeforeUpdate` sees where everything stood before React moves it. */
class Room extends Component<RoomProps> {
	#list = createRef<HTMLDivElement>()

	override getSnapshotBeforeUpdate(before: RoomProps): Standing | null {
		const { page, at, opener } = this.props
		// Looked up as the recipe goes: opened by a link, it stood there before its list did.
		if (before.at && !at) opener.current = openerOf(opener.current)
		if (!before.at && at) opener.current = document.activeElement as HTMLElement | null
		if (Boolean(before.at) === Boolean(at) || !page || !this.#list.current) return null
		return standing(page, this.#list.current)
	}

	override componentDidUpdate(before: RoomProps, _: unknown, stood: Standing | null) {
		if (stood) makeRoom(stood, { opens: Boolean(this.props.at), at: this.props.at ?? before.at })
	}

	override render() {
		return (
			<div ref={this.#list} className="contents">
				{this.props.children}
			</div>
		)
	}
}

/** Whether the screen has been on the page since the last frame: one that is only now shown (opened by
 *  a link, or kept and come back to) has its detail there, and nothing slides. */
function useOnThePage() {
	const on = useRef(false)
	useLayoutEffect(() => {
		on.current = true
		return () => {
			on.current = false
		}
	}, [])
	return on
}

/** The focus while a card stands beside the page. It goes into the card where the card covers the page, or
 *  the card at rest that it was in, where a key opened it, and where nothing has it (Safari gives a pressed link none); not where the
 *  arrows go through the list. When the card goes
 *  with the focus in it, or nobody has it, it goes back to the row or card that is open in it. */
function useFocusBeside(
	card: RefObject<HTMLElement | null>,
	{ at, opener, stands }: Pick<DetailProps, "at" | "opener"> & { stands: boolean },
) {
	const stepped = useStepping(card, stands)
	// biome-ignore lint/correctness/useExhaustiveDependencies: another recipe has another opener
	useLayoutEffect(() => {
		// The part that scrolls, so that the keys scroll it.
		const node = card.current?.querySelector<HTMLElement>("section")
		if (!stands || !node) return
		opener.current = openerOf(opener.current)
		const enter = () => {
			if (!node.isConnected) return
			const now = document.activeElement
			const covers = getComputedStyle(node.parentElement as Element).position === "absolute"
			const covered = now?.closest(covers ? ".page-card, .rest-card" : ".rest-card")
			const byKey = !stepped.current && now === opener.current && now?.matches(":focus-visible")
			stepped.current = false
			if (!now || now === document.body || covered || byKey) node.focus({ preventScroll: true })
		}
		// After the page has made room (Room): to focus is to lay the page out, and once is enough.
		queueMicrotask(enter)
		// A window made narrow with the card open: the page under it can't keep the focus.
		window.addEventListener("resize", enter)
		return () => window.removeEventListener("resize", enter)
	}, [card, at, stands])
	useNamed(card, at, opener)
	useLayoutEffect(() => {
		const node = card.current
		if (!stands || !node) return
		const leaves = () => {
			const now = document.activeElement
			const lost = !now || now === document.body || node.contains(now)
			if (lost && opener.current?.isConnected) opener.current.focus({ preventScroll: true })
		}
		return () => queueMicrotask(leaves)
	}, [card, stands, opener])
}

/** The card is called what the recipe in it is, from the moment that is known. */
function useNamed(
	card: RefObject<HTMLElement | null>,
	at: string,
	opener: RefObject<HTMLElement | null>,
) {
	// biome-ignore lint/correctness/useExhaustiveDependencies: another recipe has another name
	useLayoutEffect(() => {
		const node = card.current?.querySelector("section")
		if (!node) return
		const name = () => {
			const label = (node.querySelector("article") ?? opener.current)?.ariaLabel
			if (label) node.ariaLabel = label
			return Boolean(label)
		}
		if (name()) return
		const watch = new MutationObserver(() => name() && watch.disconnect())
		watch.observe(node, { childList: true, subtree: true })
		return () => watch.disconnect()
	}, [card, at, opener])
}

/** While a card stands beside the page, its place says so (`data-open`, shell.css); not while its room
 *  is kept hidden. */
function useStands(card: RefObject<HTMLElement | null>, stands: boolean) {
	useLayoutEffect(() => {
		const place = card.current?.parentElement
		if (!stands || !place) return
		place.dataset.open = ""
		return () => void delete place.dataset.open
	}, [card, stands])
}

/** Escape closes the card at the right, wherever the focus is: Ask first, where it stands over the
 *  recipe. */
function useEscape(open: boolean, onClose?: () => void) {
	const { run } = useRunAction("open_ask")
	useEffect(() => {
		if (!open) return
		return lastEscape(() => {
			if (askOpenIn(new URL(currentHref()).search)) void run({ open: false })
			else onClose?.()
		})
	}, [open, onClose, run])
}

interface DetailProps {
	at: string
	opener: RefObject<HTMLElement | null>
	leaving: boolean
	onThePage: { current: boolean }
	gone(): void
	children: ReactNode
}

function Detail({ at, opener, leaving, onThePage, gone, children }: DetailProps) {
	const card = useRef<HTMLDivElement>(null)
	const [first] = useState(at)
	const [swapped, setSwapped] = useState(false)
	if (at !== first && !swapped) setSwapped(true)
	useStands(card, !leaving)
	useFocusBeside(card, { at, opener, stands: !leaving })
	useLayoutEffect(() => {
		const node = card.current
		if (!node) return
		if (!onThePage.current) return leaving ? gone() : undefined
		return leaving ? leave(node, gone) : arrive(node)
	}, [leaving, onThePage, gone])
	return (
		<div
			ref={card}
			data-slot="detail"
			data-leaving={leaving || undefined}
			inert={leaving}
			className="table-card detail-card"
		>
			{/* Another recipe is another page in the same card: it starts at its top. */}
			<Fragment key={at}>
				<section
					data-next={swapped || undefined}
					tabIndex={-1}
					className="flex min-w-0 flex-1 flex-col overflow-y-auto rounded-[inherit] outline-none"
				>
					{children}
				</section>
				<ScrollBar className="top-(--header-height)" />
			</Fragment>
		</div>
	)
}

export interface ListDetailProps {
	detail?: ReactNode
	/** The open recipe, by the key of its row or card; only with a `detail`. */
	at?: string
	/** Escape. */
	onClose?(): void
	children: ReactNode
}

export function ListDetail({ detail, at, onClose, children }: ListDetailProps) {
	const { page, beside } = useTable()
	const onThePage = useOnThePage()
	const opener = useRef<HTMLElement>(null)
	const open = detail && at ? { detail, at } : null
	// What was open stays drawn until it has slid away.
	const [last, setLast] = useState(open)
	if (open && (last?.at !== open.at || last.detail !== open.detail)) setLast(open)
	const gone = useCallback(() => setLast(null), [])
	const shown = open ?? last
	useEscape(Boolean(open && beside), onClose)
	return (
		<Room page={page} at={open?.at} opener={opener}>
			{children}
			{beside && shown
				? createPortal(
						<Detail at={shown.at} opener={opener} leaving={!open} onThePage={onThePage} gone={gone}>
							{shown.detail}
						</Detail>,
						beside,
					)
				: null}
		</Room>
	)
}
