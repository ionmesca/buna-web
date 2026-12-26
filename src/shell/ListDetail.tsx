// A list and what is open beside it (ADR 0014): the detail is a card of its own at the right of the
// page's card, so each scrolls by itself. It slides in from the window's edge and the list makes room;
// in a narrow window it covers the list, which waits behind it, scroll and all. The screen's route
// decides what the detail is. How they move is beside-motion.ts.
import {
	Component,
	createRef,
	Fragment,
	type KeyboardEvent,
	type ReactNode,
	type RefObject,
	useCallback,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
import { createPortal } from "react-dom"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { arrive, leave, makeRoom, type Standing, standing } from "./beside-motion"
import { useTable } from "./cards"

interface RoomProps {
	page: HTMLElement | null
	/** What is open beside the list, by the key of its row or card. */
	at?: string
	onClose?(): void
	children: ReactNode
}

const inDetail = (target: EventTarget) =>
	target instanceof Element && target.closest("[data-slot=detail]") !== null

/** The list, which makes room as the detail comes and goes. A class, because only
 *  `getSnapshotBeforeUpdate` sees where everything stood before React moves it. */
class Room extends Component<RoomProps> {
	#list = createRef<HTMLDivElement>()

	override getSnapshotBeforeUpdate(before: RoomProps): Standing | null {
		const { page, at } = this.props
		if (Boolean(before.at) === Boolean(at) || !page || !this.#list.current) return null
		return standing(page, this.#list.current)
	}

	override componentDidUpdate(before: RoomProps, _: unknown, stood: Standing | null) {
		if (stood) makeRoom(stood, { opens: Boolean(this.props.at), at: this.props.at ?? before.at })
	}

	/** Escape closes the detail, unless something open over the page took it (its events come here too). */
	#onKeyDown = (event: KeyboardEvent) => {
		const { at, onClose } = this.props
		if (event.key !== "Escape" || event.defaultPrevented || !at) return
		if (event.currentTarget.contains(event.target as Node) || inDetail(event.target)) onClose?.()
	}

	override render() {
		return (
			// biome-ignore lint/a11y/noStaticElementInteractions: it only hears Escape pass by
			<div ref={this.#list} className="contents" onKeyDown={this.#onKeyDown}>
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

/** While a card stands beside the page, its place says so (`data-open`, shell.css); not while its room
 *  is kept hidden. Focus goes with it: into the card where it covers the page or nothing has the focus
 *  (Safari gives a pressed link none, and Escape would reach nobody), and back to where it was when the
 *  card goes with the focus in it. */
function useStands(card: RefObject<HTMLElement | null>, stands: boolean) {
	useLayoutEffect(() => {
		const node = card.current
		const place = node?.parentElement
		if (!stands || !node || !place) return
		const before = document.activeElement
		place.dataset.open = ""
		const covers = getComputedStyle(node).position === "absolute"
		if (covers || !before || before === document.body) node.focus({ preventScroll: true })
		return () => {
			delete place.dataset.open
			const now = document.activeElement
			const lost = !now || now === document.body || node.contains(now)
			if (lost && before instanceof HTMLElement && before.isConnected)
				before.focus({ preventScroll: true })
		}
	}, [card, stands])
}

interface DetailProps {
	at: string
	leaving: boolean
	onThePage: { current: boolean }
	gone(): void
	children: ReactNode
}

function Detail({ at, leaving, onThePage, gone, children }: DetailProps) {
	const card = useRef<HTMLElement>(null)
	const [first] = useState(at)
	useStands(card, !leaving)
	useLayoutEffect(() => {
		const node = card.current
		if (!node) return
		if (!onThePage.current) return leaving ? gone() : undefined
		return leaving ? leave(node, gone) : arrive(node)
	}, [leaving, onThePage, gone])
	return (
		<section
			ref={card}
			data-slot="detail"
			data-leaving={leaving || undefined}
			inert={leaving}
			tabIndex={-1}
			className="table-card detail-card outline-none"
		>
			{/* Another recipe is another page in the same card: it starts at its top. */}
			<Fragment key={at}>
				<div
					data-next={at !== first || undefined}
					className="flex min-w-0 flex-1 flex-col overflow-y-auto rounded-[inherit]"
				>
					{children}
				</div>
				<ScrollBar className="top-(--header-height)" />
			</Fragment>
		</section>
	)
}

export interface ListDetailProps {
	detail?: ReactNode
	/** The open recipe, by the key of its row or card; only with a `detail`. */
	at?: string
	/** Escape, from the list or the detail. */
	onClose?(): void
	children: ReactNode
}

export function ListDetail({ detail, at, onClose, children }: ListDetailProps) {
	const { page, beside } = useTable()
	const onThePage = useOnThePage()
	const open = detail && at ? { detail, at } : null
	// What was open stays drawn until it has slid away.
	const [last, setLast] = useState(open)
	if (open && (last?.at !== open.at || last.detail !== open.detail)) setLast(open)
	const gone = useCallback(() => setLast(null), [])
	const shown = open ?? last
	return (
		<Room page={page} at={open?.at} onClose={onClose}>
			{children}
			{beside && shown
				? createPortal(
						<Detail at={shown.at} leaving={!open} onThePage={onThePage} gone={gone}>
							{shown.detail}
						</Detail>,
						beside,
					)
				: null}
		</Room>
	)
}
