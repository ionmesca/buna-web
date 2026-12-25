# Callout

**Purpose.** A note in the page's flow that something just went right, or that a choice is waiting: a
title, a line or two, the caller's actions, small print, and sometimes a still-life photo on top. It never
floats and never times out; a passing word is a Toast or an [AckBar](ack-bar.md).

**Props/data.** `tone: "plain" | "success"`, `title`, `titleId?`, children (the line or two), `actions?`,
`footnote?`, `picture?: PhotoBandName`, `role?: "status"`, `className?`.

**Tones.** Plain: a `card` with hairline and top light, for a choice ("That's all 10 messages for
December"). Success: `success-surface` with a `success-ink` title, for a result ("You're on Cloud Plus").

**Actions.** Buttons and links take `calloutAction(tone)`: the ordinary fill on a card, a card chip with
a hairline on the green, so the button reads on its ground. The way out ("Not now") takes
`calloutDismiss`. Long labels wrap; on a phone the actions stack, each the card's width.

**Picture.** Only for a moment worth one (Cloud Plus just bought: `pavlova`). The [photo
band](photo-band.md) runs edge to edge with the card's top corners, and what rises above the photo
stands out over the card's top edge; the callout keeps that much room above itself.

**Accessibility.** `role="status"` when it reports a result as it appears; otherwise a region named by its
title (`titleId`). The picture is decorative.

**Path.** `src/design-system/components/Callout.tsx`.
