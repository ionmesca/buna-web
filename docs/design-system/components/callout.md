# Callout

**Purpose.** A note in the page's flow that something just went right, or that a choice is waiting: a
title, a line or two, the caller's actions and small print. It never
floats and never times out; a passing word is a Toast or an [AckBar](ack-bar.md).

**Props/data.** `tone: "plain" | "success"`, `title`, `titleId?`, children (the line or two), `actions?`,
`footnote?`, `role?: "status"`, `className?`.

**Tones.** Plain: a `card` with hairline and top light, for a choice ("That's all 10 messages for
December"). Success: `success-surface` with a `success-ink` title, for a result ("You're on Cloud Plus").

**Actions.** Buttons and links take `calloutAction(tone)`: the ordinary fill on a card, a card chip with
a hairline on the green, so the button reads on its ground. The way out ("Not now") takes
`calloutDismiss`. Long labels wrap; on a phone the actions stack, each the card's width.

**Accessibility.** `role="status"` when it reports a result as it appears; otherwise a region named by its
title (`titleId`).

**Path.** `src/design-system/components/Callout.tsx`.
