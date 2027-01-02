// The Plan room: Upcoming and History, the calendar over both, the filters, and the meal's sheet, the
// swap drawer and the add-meal sheet. Every addressable state is a search param
// (ADR 0006) owned by the route; this screen reads `search` and asks for changes with `onSearch`.
import { useToday } from "../data"
import { type FilterId, serializeFilters } from "../rules"
import { toggleCalendar } from "../search"
import { AskingProvider } from "./ask/asking"
import { PlanHostProvider } from "./context"
import { PlanFiltersOn } from "./PlanFilters"
import { PlanLead } from "./PlanLead"
import { PlanPlaceView } from "./PlanPlaceView"
import { PlanSheets } from "./PlanSheets"
import { PlanTabs, TabRow } from "./PlanTabs"
import { CalendarButton, PlanToolbar } from "./PlanToolbar"
import { usePlanOptions } from "./plan-options"
import { type PlanScreenProps, useScreenHost } from "./screen-host"
import { useDesktop, useGlow, useOpened, useScreenMeals } from "./screen-state"

/** Once it is known what the Plan says: the card doesn't fold or open by itself. */
function setupOn({ place, nothing, loaded }: ReturnType<typeof useScreenMeals>) {
	if (place !== "upcoming") return undefined
	return nothing ? "line" : loaded ? "card" : undefined
}

export function PlanScreen(props: PlanScreenProps) {
	const { search, onSearch, Frame } = props
	const today = useToday()
	const desktop = useDesktop()
	const meals = useScreenMeals(search, today)
	const { place, first } = meals
	const [opened, setOpened] = useOpened()
	const { glow, added, filled } = useGlow()
	const Beside = desktop ? props.Beside : undefined
	const host = useScreenHost(today, setOpened, { ...props, Beside })

	const onFilters = (next: FilterId[]) => onSearch({ filter: serializeFilters(next) })
	const filtering = { rows: meals.rows, value: meals.filters, onChange: onFilters }
	const options = usePlanOptions(filtering, host.askAgent)
	const onCalendar = () => onSearch(toggleCalendar(search))
	const tabs = <PlanTabs {...{ place, desktop, onSearch }} rows={meals.rows} />
	const bar = desktop ? (
		<>
			{tabs}
			<span className="grow" />
			<PlanToolbar {...{ place, onCalendar }} {...filtering} />
		</>
	) : (
		tabs
	)
	const inHeader = desktop && Frame
	const page = (
		<>
			<div className="flex flex-col">
				{inHeader || first ? null : (
					<TabRow applied={place === "history" ? null : <PlanFiltersOn {...filtering} />}>
						{bar}
					</TabRow>
				)}
				<PlanLead setup={setupOn(meals)} />
				<PlanPlaceView {...{ meals, glow, Beside }} clearFilters={() => onFilters([])} />
			</div>
			<PlanSheets
				{...{ search, onSearch, opened }}
				rows={meals.known}
				evenings={meals.nights}
				loaded={meals.loaded}
				closeOpened={() => setOpened(null)}
				onAdded={added}
			/>
		</>
	)
	const actions =
		desktop || first ? null : (
			<CalendarButton round on={place === "calendar"} onPress={onCalendar} />
		)
	return (
		<PlanHostProvider host={host}>
			<AskingProvider {...{ meals, today }} onFilled={filled}>
				{Frame ? (
					<Frame
						title="Plan"
						tabs={inHeader && !first ? bar : null}
						actions={actions}
						options={place === "history" ? undefined : options}
					>
						{page}
					</Frame>
				) : (
					page
				)}
			</AskingProvider>
		</PlanHostProvider>
	)
}
