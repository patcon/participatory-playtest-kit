# Demo shell

The frame around every feature's demo: it starts a session, pairs a phone with a desktop through an invite link, and lets either be the participant or the emcee.

## Sub-features

- `shell-list`: `/` shows a card for each of the nine demos: a drawing, its name and a description.
- `shell-solo`: a desktop alone gets the front, a phone frame and Demo Tools.
- `shell-pair`: a phone that opens the invite becomes the participant, and the desktop's frame the emcee.
- `shell-swap`: `[Swap roles]` trades the two, on every device.
- `shell-theme`: dark or light, shared by the whole session.

## How to get to it (user POV)

- Open `/` and choose a demo, or open `/<feature>`.
- Scan the QR code, or open the link printed under it, on a phone.

## Driving it with control.sh

Preconditions: the baseline, and `BASE` set to the URL `$C up` printed.

- **List.** `$C ab desktop open "$BASE/"; $C ab desktop snapshot -i`. Nine demo links, each named by its demo and then its description, the header's `Source on GitHub`, and the footer's links.
- **Invite.** `$C ab desktop set viewport 1440 1000; $C ab desktop open "$BASE/counter"; $C ab desktop wait --text "[Scan with your phone]"; invite=$($C ab desktop get text 'main p')`. A link with `inv=` and `by=desktop`.
- **Pair.** `$C ab phone set viewport 390 844; $C ab phone open "$invite&ff=phone"; $C ab phone wait '[data-testid=role-participate] [aria-label=Connected]'`. The desktop leaves the QR screen by itself for the front, with the emcee in its frame.
- **Tap.** `$C ab phone find role button click --name "+1"; $C ab desktop wait --text "1 taps"`.
- **Swap.** `$C ab desktop find role button click --name "[Swap roles]"; $C ab phone wait '[data-testid=role-emcee]'`. The desktop's frame has `data-role=participate`.
- **Theme.** `$C ab desktop find role button click --name "[Dark mode, every device]"; $C ab phone wait html.dark`.
- **Proof.** `$C proof desktop shell/paired; $C proof phone shell/paired-phone`.

## Gotchas

- `ff=phone` makes a desktop browser count as a phone. Without it the invite opens as a second desktop.
- Wait for `Connected` before `[Swap roles]`. A swap made while the page is still connecting can be undone.
- `$C demo` takes the alone path (`[I can't use a phone right now]`), so it doesn't cover pairing.
- `[QR]` is disabled once a phone is paired.
