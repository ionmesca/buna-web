// The one B mark (native BunaNative/Components/BeetMark.swift, the 2026-10-03 "Light touch"
// drawing with its optical pass): one continuous stroke in the canonical 29 × 33 box, stroke 3,
// round caps and joins.
export const BEET_MARK = {
	path:
		"M2.45 20.7 C1.1932 10.6528 6.1358 1.2659 14.5043 1.7045 C17.244 1.8481 18.8227 4.8807 17.3689 7.2073 " +
		"C14.9842 11.0235 11.7618 12.8686 8.792 15.8384 C13.5983 14.4602 16.7 12.7 20.2 12.7 " +
		"C22.3182 12.7 23.9362 14.5911 23.6085 16.6838 C22.4481 24.0934 16.5 31.3858 8.6 31.3858 " +
		"C5.7711 31.3858 3.9609 28.373 5.2889 25.8753 C7.871 21.0191 15.5459 19.0309 26.4388 17.5",
	width: 29,
	height: 33,
	stroke: 3,
} as const

/**
 * The clear-space rule for the mark inside any filled container (owner, 2026-10-03): the ink,
 * stroke included, is 56% of the side tall, its area centroid on the vertical centre line at 49%
 * of the height. For the stroked 29 × 33 mark that is a box 0.5652 × the side tall whose centre
 * sits 0.0257 × side right of and 0.0137 × side above the container's centre (measured from the
 * native outline; BeetMark.browser.test.tsx measures the pixels).
 */
export const BEET_MARK_CONTAINER = {
	boxHeight: 0.5652,
	centreX: 0.5257,
	centreY: 0.4863,
	/** Corner radius as a fraction of the side: native BrandChip, 16 on 64. */
	radius: 0.25,
} as const
