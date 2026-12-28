// What an agent does here, in one breath: somebody says it, three dinners roll in. Decorative.
import { cn } from "@/design-system/cn"
import { Avatar } from "@/design-system/components/Avatar"
import curry from "./assets/film-curry.webp"
import pizza from "./assets/film-pizza.webp"
import tacos from "./assets/film-tacos.webp"

const DINNERS = [
	{ day: "Monday", dish: curry },
	{ day: "Tuesday", dish: tacos },
	{ day: "Wednesday", dish: pizza },
]

/** Somebody talking: their face, and what they say in a bubble. */
export function Says({ long = false, children }: { long?: boolean; children: string }) {
	return (
		<div className="flex items-start gap-md">
			<Avatar
				name=""
				picture="face-1"
				size="var(--face)"
				className="ob-pop [--face:56px] split:[--face:84px]"
			/>
			<p
				className={cn(
					"ob-rise min-w-0 rounded-panel rounded-bl-chip bg-card px-lg py-md text-body text-label-primary [--at:250] split:px-xl",
					long ? "wrap-anywhere" : "split:text-section",
				)}
			>
				{children}
			</p>
		</div>
	)
}

export function Film() {
	return (
		<div
			aria-hidden="true"
			className="ob-film flex flex-col justify-between gap-lg overflow-hidden rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl"
		>
			<Says>Plan our dinners. Noah can't have shellfish</Says>
			<ul className="grid grid-cols-3">
				{DINNERS.map(({ day, dish }, index) => (
					<li
						key={day}
						style={{ "--i": index } as React.CSSProperties}
						className="flex flex-col items-center gap-xs text-subtitle-strong text-label-secondary split:text-body"
					>
						<img
							src={dish}
							alt=""
							width={300}
							height={300}
							className="ob-roll aspect-square w-full max-w-40 object-contain drop-shadow-[0_4px_6px_rgb(0_0_0/.14)] [--at:1100]"
						/>
						<span className="ob-rise max-w-full truncate [--at:1700]">{day}</span>
					</li>
				))}
			</ul>
		</div>
	)
}
