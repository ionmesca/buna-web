# Skeleton

**Purpose.** Loading is a skeleton of the shape that is coming, never a spinner. Native `RecipeGridSkeleton`
and `Shimmer`.

**Props/data.** `SkeletonBlock({ className })` (size and radius by class), `SkeletonText({ lines })`,
`SkeletonRow`, `SkeletonCard` (4:3 photo + 108 px title bar). `SkeletonGate({ loading, skeleton, children,
immediate?, className })` and the hook `useSkeletonGrace(loading, immediate?)`.

**States.** Gate: loading inside the 150 ms grace shows nothing; still loading, the skeleton fades in over
200 ms; data lands, the content fades in (opacity only). Data already present at mount renders at once.
`immediate` (a retry after a failure) skips the grace.

**Motion.** One sheen per block, the `shimmer` recipe photos also use: an `::after` gradient (white 18%, as native) moved by `transform`
(`animate-shimmer`, 1100 ms linear). Static under reduced motion.

**Accessibility.** Every skeleton is `aria-hidden`; the gate's wrapper carries `aria-busy` while loading.

**Path.** `src/design-system/components/Skeleton.tsx`.

**Web-transfer notes.** Show a skeleton only while the surface is really fetching; a genuinely empty
surface shows its empty state (native contract).
