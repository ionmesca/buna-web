// The evening's table: a fork, the dish, a knife. A household's own photo stands without them, for a photo
// between a fork and a knife is neither. Empty, there is a clean plate.
// Another evening is served anew (`served`): the dish comes up and the cutlery closes in on it, once.
import "./table.css"
import { cn } from "@/design-system/cn"
import type { Evening } from "../evenings"
import { DishPicture, Plate, useDishPictures } from "./DishPicture"

/** One height for the pair; each keeps its own width (the pictures are 88 and 61 by 560). */
const CUTLERY = "h-auto shrink-0 drop-shadow-[0_6px_8px_rgb(0_0_0/.14)]"

export function TableSetting({ evening, served }: { evening?: Evening; served?: boolean }) {
	const { framed, ...picture } = useDishPictures(evening?.meal)
	return (
		<div
			data-served={served || undefined}
			className="table-setting mx-auto flex w-full max-w-110 items-center justify-center gap-[4%]"
		>
			{framed ? null : (
				<img src="/art/table/fork.webp" alt="" className={cn(CUTLERY, "fork w-[8.8%]")} />
			)}
			<span className={cn("dish shrink-0", framed ? "w-[92%]" : "w-[62%]")}>
				{evening?.meal ? <DishPicture {...picture} className="w-full" /> : <Plate />}
			</span>
			{framed ? null : (
				<img src="/art/table/knife.webp" alt="" className={cn(CUTLERY, "knife w-[6.1%]")} />
			)}
		</div>
	)
}
