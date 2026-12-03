# Nodus console

The private web console for the Nodus Origination Engine. Three screens run the day: **Today**, **Pipeline** and
**Engine**. Everything else (Leads desk, Mandates, Priorities, Contacts, Deals, Outreach log, Daily report, Signals,
Sources, Spend, Import, Search) sits under More. Review (`#/review`) still works but is not in the nav.

- **Demand carousel** (Today, top, 3 Dec 2026): one big colour-coded card per buyer requirement (`live_board` heat: hot coral = Dec/Jan, warm amber = Q1, teal = later/sites, grey = quiet), calls today first, then hot → quiet, newest in first. Each card: buyer, size in big type, hardware and term, when needed, best match and its status (amber dashed = no match yet), whose move. Filter chips per colour; arrows or swipe. Below: On you (next 3), then everything else folded: Matches/supply/capacity, All demand as a list, and the Inbox (send deck, LinkedIn, replies, plan).
- **Demand on the desk** (Today, top; nav label "Demand", 3 Dec 2026): every buyer requirement from `live_board` (section requirement), newest in first, grouped Today / Yesterday / This week / Older / Passed by `received`, with channel, node count, the suppliers it is matched with (`board_matches` via `party_id`) and whose move it is. Capacity strip above, On you below, then Matches / Supply / Capital tabs. Live deals moved to their own page **Live deals** (`#/live`, with the Operator sweep button); the old On the desk section is gone from Today.
- **Live board** (top of Today, 3 Dec 2026): one consolidated list from CRM, Gmail, Slack and Granola in `live_board` (section deal / requirement / capital / supply, bucket, ball = Kuran / Them / Waiting, due, protected). "On you" lists what waits on Kuran, soonest first; tabs show Live deals, Requirements, Capital asks and Supply to place; Done sets `active = false`. Rows are rewritten by the sweep, not by the page. Rules in `src/lib/liveBoard.ts` (unit-tested).
- **Book** (`#/book`, second in the nav): every offtaker, operator and broker in play (`board_parties`: side, state live / in contact / prospect / cold, needs or has, NodusX listings, gate, last touch, next step, whose ball), plus **Matches** (`board_matches`: buyer ⟷ supplier, need, offer, fit, status idea → offered → intro → contract → won, gap, next step). Matches is also the first tab of the Live board, under a capacity strip (nodes buyers need vs nodes we can place, Dec–Feb and Q1). Rows are rewritten by the sweep.
- **Today** (`#/`, the home screen): the brief's headline and the sending line: "Emails go out from your Gmail when you
  press Send." There are no scheduled sends. Below the Send deck: **Older approved (pre-27 Oct style)** (Review or
  Park all; never sent automatically) and **Sent & replies** (the `activity` action of `nodus-apollo`: replied first with
  Reply in Gmail and Move to deal, then bounced, then in sequence). **Focus session**: the brief's `do_now`, three at most, one button
  each (a Gmail link shows "Open draft in Gmail"); items with no link share one "Hand these to Claude" chat, the only
  Claude hand-off on the screen. **Replies owed**: `daily_briefs.body.replies` (`who`, `company`, `summary`,
  `gmail_draft_url`) with "Open draft in Gmail", plus replies logged in `outreach` that the brief does not mention
  ("Find in Gmail"). **Approve**: the one-at-a-time deck, emails only, research card folded under "Why this person".
  **LinkedIn**: a DM shows only when the research note says CONNECTED or the contact's notes say "LinkedIn connected";
  everyone else is a count with their connection notes (text after "If not connected, send this note first:") one tap
  away, with Copy, Open profile and Request sent. DMs, comments and connection notes each have a Sort menu (newest first by default; also oldest, freshest post, best fit, lane, name, company; `src/lib/liSort.ts`, unit-tested), remembered per browser, and every row shows lane, fit and the day it was drafted. **Signed mandates**: one line each (rank, paperwork, next step, overdue
  flag), opening to the full card without Claude buttons. Rules in `src/lib/today.ts` (unit-tested).
- **Pipeline** (`#/pipeline`): open deals and warm contacts (Replied, Meeting, Qualified, NCNDA) in one list, stalled
  first (deal `next_date` today or past; contact `next_follow_up` past or empty), most overdue first. Each row: who,
  what's next, how late, **Draft the nudge** (one Claude chat that writes a Gmail draft in the existing thread) and
  **Close as dead** (deal to "Closed – lost", contact to "Nurture", with Undo).
- **Engine**: one tab bar across Map (`#/map`), Best next (`#/engine?best=1`), Matches (`#/engine`) and List
  (`#/opportunities`). The opportunity sequencer is unchanged.
- **Leads desk** (`#/leads`, under More): the full mandate cards with New leads and Best in your network, and
  Background BD. This is where leads are approved in bulk and handed to Claude for outbound.
- Claude links never ask for a paste: an instruction too long for a link is cut at a line end with a note telling
  Claude to look up the rest (`src/lib/claude.ts`). Calm mode is on by default on Today and Pipeline.
- **X to dismiss**: every card and row on Today (On the desk, Send email deck, Older approved, Sent & replies,
  LinkedIn, Replies owed, Today's plan, Priorities and lead lanes), Review, Pipeline and the Outreach log has a quiet X
  (top right). It hides the item at once and shows **Undo** for 8 seconds. An email still waiting to go (draft or
  approved) is also skipped through `outreach_decide`, so it is never sent and the counts drop; Undo puts it back. For
  everything else (sent emails, replies, deals, contacts, plan items, mandates) X only records a row in
  `console_dismissals` (kind + ref); deal stages and contact data never change. Plan items are dismissed for that day
  only. Leads desk leads keep their own Dismiss. Rules in `src/lib/dismiss.ts` (unit-tested).
- **Dismissed** (`#/dismissed`, under More): everything cleared with X, newest first, with Restore on each and
  Restore all (a skipped email comes back as it was).
- **Newest first**: every email list (the Send deck on Today, Review, Older approved and the Outreach log) shows the
  newest draft first (`created_at` descending). Review keeps one email per company (lower-fit second contacts go to
  the back) and the mandate chips, which bring one mandate forward. LinkedIn lists keep their own Sort menu.
- **Parked drafts** (`outreach.status = 'parked'`) never appear in Review, counts, badges or LinkedIn lists. Outreach
  has a collapsed "Parked (n)" list with **Bring back**, which sets the draft back to `draft`.
- **Enrich & draft** (opportunity page, Engine panel, Matches): asks for decision makers through `enrich_request` (the
  same path as Enrich) and opens Claude to enrich with Apollo and draft first touches for approval.
- **Review** (`#/review`, `#/review?priority=<id>`, `#/review?old=1` for the older approved queue): the deck on its
  own, newest draft first. Email: Send (from Gmail, now), Hold (parked with a reason: second contact at same firm, live
  account, later, other), Edit, Skip, Later, X (dismiss); mandate chips with counts; one email per company (the higher-fit draft first; Send holds the
  others). LinkedIn: Copy & open LinkedIn, then Mark sent (Kuran sends LinkedIn himself). Keys on desktop: S send,
  H hold, E edit, K skip, C copy, L later. Hold has Undo.
- **NodusX requests** (`#/nodusx?q=requests`): the record of every NodusX request (website "Request for NX-…", emails to
  nodusx@, RFQs that quote a lot), open first, with a status (new, replied, call booked, screening, options sent, NDA,
  won, closed), the Gmail thread and the next step, kept in `board_listings.spec.req`. **Reply** writes the fitting reply
  (options for a named lot, questions for a thin request, "we'll screen" for a full one), always with the booking link;
  Copy or Open in Gmail. **Add a request from email** logs an email request (`source = nodusx-request`, status `private`).
  Each request is screened: category (direct buyer, referrer, reseller, supply), legitimacy and urgency (low to high) and a screening note; the list sorts open first, then by priority (legitimacy counts double, a direct buyer gets a point). Requests are kept out of the screening queues. Rules in `src/lib/nodusxRequests.ts` (unit-tested).
- **Priorities** (`#/priorities`): edit, reorder, pause, mark done, add. Writes go straight to `priorities` (RLS).
- The old cockpit is the **Daily report** at `#/today` (approvals point to Today). Map and Engine leave critical power out by default; the line toggle brings it back
  (`?lines=all` on Map, `?line=all` on Engine).

- **Engine** (`#/engine`): mandates and needs on the left, opportunities on the right, one line per proposed match
  (thicker and brighter = higher score). Pick a line for the score breakdown (including what your rejections took off)
  and shortlist, reject with a reason, or send to CRM from there. `#/matches` is the same data as a list.
- **Map** (`#/map`): every opportunity on a globe, coloured by line, sized by MW, glowing if found in the last 7 days,
  with filters for line, side, region, gate and minimum MW, and a highlight of the countries live mandates look in.
  Places come from the opportunity's country and region with no outside geocoding: US state where the region names
  one, UK council or county for common UK places, otherwise the country (`src/lib/geo.ts`). The outlines are bundled
  (Natural Earth via `world-atlas`, US states via `us-atlas`); street detail fades in from CARTO's dark basemap when you
  zoom in.
- The design follows nodus.partners: tokens in `src/styles.css`, shared pieces in `src/components/ui.tsx` and
  `src/components/Brand.tsx` (the NODUS mark). Fonts (Space Grotesk, JetBrains Mono) are bundled from npm. Press `/` or
  Ctrl/Cmd-K anywhere to search. It is also the Nodus CRM (merged from the old Nodus HQ):
Today opens with drafts to approve, LinkedIn messages to send yourself, actions and deals due, then a weekly scoreboard (this week against last, UK Monday to Sunday, from the `scoreboard` database function). Rejecting a match needs a reason from a short list (`match_reject`), which the engine learns from. Outreach decisions go
through the `outreach_decide` database function; deal stages follow the gates (Protected needs NCNDA and fee signed;
Verified also needs principal, KYC and proof). `#/import` is a one-off import of the old HQ export via `crm_import`. It is a static web page (HTML, CSS and JavaScript only) published
on GitHub Pages. There is no server of our own: the page runs in your browser and talks straight to the
Nodus database on Supabase.

## What is (and is not) in this repository

- **No data.** Every opportunity, match and signal stays in the Supabase database. The page fetches it
  only after you sign in, and only into your own browser.
- **No secrets.** `src/config.ts` holds the Supabase address and the *publishable* key. Supabase designs
  publishable keys to be public: on their own they can read and change nothing.
- **The database protects itself** (migration `0006_console_security`): Row Level Security lets only
  approved email addresses read, and every change (shortlist, reject, reopen, send to CRM, move a step
  on, save a mandate, ask for decision makers, approve credits, add a person to the CRM) goes through a checked database function that applies the Nodus rules and writes the
  audit log. When the database refuses something, the console shows its message as written.
- Search engines are asked not to list it: a `noindex` tag on the page (this is the one that counts on a
  `github.io/nodus-console/` sub-path) plus a `robots.txt`, which takes effect if the site gets its own domain. The address can still be
  opened by anyone who has it, but they will only see the sign-in page.

## One-time setup

1. **GitHub Pages:** in this repository go to *Settings → Pages → Build and deployment* and set
   **Source** to **GitHub Actions**. Every push to `main` then builds and publishes the site
   (see `.github/workflows/pages.yml`). The address will be `https://<github-user>.github.io/nodus-console/`.
2. **Supabase sign-in user:** in the Supabase dashboard go to *Authentication → Users → Add user →
   Create new user*, enter `kuran@nodus.partners` and a strong password, and tick *Auto Confirm User*.
   (Only emails listed in the database's `app_users` table are approved; that one is already there.
   Anyone else who signs in sees “This account isn't approved for the Nodus console.”)
3. **Supabase address settings:** in *Authentication → URL Configuration* set **Site URL** to the Pages
   address from step 1, and add the same address to **Redirect URLs**.
4. Optional but sensible: in *Authentication → Sign In / Providers* switch off **Allow new users to sign
   up**, so only the accounts you create can sign in.

## Sending (Gmail) and prospecting (Apollo)

- **Send** calls the `nodus-send` Edge Function, which sends from Kuran's Gmail (the info@nodus.equipment Google
  Workspace mailbox) through the Gmail API. **Capital goes from kuran@nodus.partners** (a verified "Send mail as" alias);
  **everything else goes from info@nodus.equipment**. When the row has a Gmail draft, that draft is the one sent, so
  edits made in Gmail count. The row is marked sent with `| gmail:<id> | from:<address>` in its note.
- Checks before every send: draft or approved email with an address; not do-not-contact or already in conversation;
  one company at a time for first touches (no other email to that domain in 90 days); the daily cap (secret
  `SEND_DAILY_CAP`, default 50, from UK midnight); the From address is verified in Gmail. Send all waits 4 seconds
  between emails and stops on any problem that would stop them all.
- Secrets (Supabase → Edge Functions → Secrets): `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`; the refresh token is saved by Connect Gmail (`nodus-gmail-callback`) in `gmail_connection`
  (Google OAuth client on the nodus.equipment Workspace, internal app, scopes `gmail.modify` and
  `gmail.settings.basic`). Setup steps: `docs/gmail-setup.md`.
- **Apollo** (`nodus-apollo`) is for finding and enriching people only (Find, Enrich, credits, activity). Its `send`
  action is no longer called by the console.

## For developers

```bash
npm ci
npm run dev       # local preview at http://localhost:5173
npm test          # unit tests for dates, numbers, filters, mandate form and gate rules
npm run build     # type-check and build into dist/
npm run smoke     # optional: browser check of the built site against fake Supabase answers
                  # (needs Playwright and Chromium installed locally). Add a folder to keep screenshots:
                  # npm run smoke -- /tmp/shots. SMOKE_SHOTS_ONLY=1 runs just the desktop and phone screenshot pass.
```

Addresses use `#/` (for example `…/nodus-console/#/opportunities`) because GitHub Pages cannot send
every address to the same page. Times are shown in UK time.
