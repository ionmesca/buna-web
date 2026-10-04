# Session pages: one frame, a text password toggle, a claim form that keeps its answer

- Date: 2026-10-04 (S1)
- Context: Native has one signed-out page (SignInView: centred 64 px brand chip, "Buna", "Your
  kitchen, planned."). The web prototype's claim card is left-aligned with a 44 px logo and an eye
  icon for show/hide. The icon catalogue has no eye glyph. On a fresh install the claim page reads a
  live `selfHost:instanceStatus`, which flips to "claimed" the moment any tab claims, including
  this one, before its own sign-in has finished.
- Decision:
  1. Sign-in, claim, join and no-household share one frame (`ui/AuthPage.tsx`): native's centred
     chip, title and lede. Below 640 px it sits on the page background, as native does. From 640 px
     it becomes the prototype's 400 px card (panel radius, hairline, top light). The claim copy is
     the prototype's, with "after it was made" instead of "after the setup script printed it".
  2. Show/hide password is a text button ("Show"/"Hide", named "Show password"/"Hide password",
     `aria-pressed`) inside the field, not an eye icon. A new glyph would mean a catalogue change.
  3. While this form's own claim is in flight or has landed, the form stays on screen whatever the
     live status does, so its success can navigate on. A form that was refused, or never sent,
     gives way to the claimed page once the install is claimed: "This Buna was just claimed" if it
     was unclaimed when the page opened, "This Buna is already claimed" otherwise, with Sign in.
     The losing tab of a race (refused with "claimed" or "someone is claiming right now") ends on
     "This Buna was just claimed".
  4. A refusal that names a field shows under that field. One that offers "Sign in" goes over the
     whole form with a Sign in link. The form is checked with the backend's limits before sending
     (8 to 128 character password, shown as the hint "At least 8 characters").
  5. Session navigation replaces history (gate redirects, sign-in to `next`, claim to onboarding,
     join to Plan), so Back never returns to a page that would redirect again.
  6. An invite that can no longer be used (used, expired, withdrawn) never sends anyone back to
     itself: signed in, it offers "Open Buna"; signed out and used, "Sign in" goes to plain
     /sign-in, so signing in lands in the app, not on the same notice.
- Consequence: Every signed-out page reads as one family. The two-tab race gives the losing tab
  the "just claimed" page whether it had sent or not, and whichever refusal it heard first. If an
  eye glyph joins the catalogue, item 2 is a one-line swap in `ui/fields.tsx`.
