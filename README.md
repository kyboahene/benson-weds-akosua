# Yaw & Akosua Wedding — Guest Platform

**TanStack Start + Convex.** One wedding: Dr. Yaw Obeng Benson & Dr. Akosua Nyanta Yeboah,
Sunday, January 10, 2027, 2:00 PM, Labone S.D.A Church. Colours: navy, gold, white.

Guests scan a QR poster at the entrance, fill a short form telling us who they are here for,
and the wedding programme PDF downloads to their phone automatically. Helpers can register
guests who cannot scan, log gifts, and the team can text guests by group with Arkesel SMS.

## Features

| Area | What it does |
| --- | --- |
| Public landing (`/`) | Couple, date, venue, invitation image, RSVP contacts from the invitation |
| QR check-in (`/checkin?e=<token>`) | Name, phone, email, "here for" (bride/groom/couple/families/friend/other), relationship, party size → then **auto-downloads the programme PDF** |
| Dashboard (`/login`, `/dashboard`) | Live stats, guests by side/source, gifts + cash total, programme downloads, recent guests |
| Guests | Search/filter by side, source, group. Manual registration form (helpers), edit, admin delete. QR scans appear instantly (Convex reactivity) |
| Gifts | Record cash/item/other gifts, link donor to a guest, cash totals |
| Groups | e.g. Bride's Family, VIPs, Choir & Ushers — used for SMS targeting |
| SMS (Arkesel) | Compose to all / a group / selected guests, `{name}` personalisation, per-recipient status, campaign history. **Mock mode** (no SMS sent) until the Arkesel API key is set |
| QR Poster | Printable poster + PNG download encoding `/checkin?e=<token>` |
| Settings (admin) | Names/date/venue/welcome text, open/close registration, **upload programme PDF** to Convex storage, regenerate QR token |
| Team users (admin) | Create admin, organizer and registrar accounts, reset PINs, deactivate accounts |

Roles and what each can open:

| | Registrar | Organizer | Admin |
|---|---|---|---|
| Overview, Guest list, QR code | yes | yes | yes |
| Gifts | record; edit only their own | yes | yes |
| Groups, Vendors, Tasks | no | yes | yes |
| SMS messages, Budget | no | no | yes |
| Settings, Team users | no | no | yes |
| Delete anything | no | no | yes |

Registrars edit only the guests and gifts they added. Menus hide whatever a role cannot open, and
every Convex function re-checks the session token and role server-side.

Sign-in: **admins** use email + password (min. 8 characters). **Registrars and organizers** use their
phone number + a 6-digit PIN, generated when the account is made and texted to them (also shown once
to the admin). Five wrong tries lock the account for 15 minutes; an admin can issue a new PIN, which
unlocks it. Credentials are hashed with PBKDF2; sessions last 7 days.

## Setup (one time)

Node 22 is required (the machine's default node is v16):

```bash
export PATH="$HOME/.nvm/versions/node/v22.21.1/bin:$PATH"
npm install
npx convex dev        # log in / create a Convex project; writes VITE_CONVEX_URL to .env.local
npx convex run seed:seed
npm run dev           # http://localhost:3000
```

`npx convex dev` also regenerates `convex/_generated/*` — the checked-in files there are
hand-written stubs (types in `.d.ts`, runtime in `api.js`) so the app typechecks and builds
before a deployment exists. After codegen you can delete the `as any` casts marked
"stub-phase" in `src/routes/dashboard/*`.

### First admin login

- Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (min 8 characters) in the Convex environment,
  then run the seed. It creates that admin only if there are no users yet.
- Remove both variables afterwards. Add more people under **Team Users**, or change a password
  with `auth:changePassword` from the Console/`npx convex run`.

### Arkesel SMS (optional, costs per SMS)

Set these in the Convex environment (server-side, never in `.env.local`):

```bash
npx convex env set ARKESEL_API_KEY <api-key>        # sms.arkesel.com → SMS API
npx convex env set ARKESEL_SENDER_ID <sender-id>    # max 11 characters, registered with Arkesel
# test without delivery or billing (messages show in Arkesel's SMS history only):
npx convex env set ARKESEL_SANDBOX true
```

Uses `POST https://sms.arkesel.com/api/v2/sms/send`. Without a key, campaigns record every
recipient as `MOCK` and nothing is sent. With `ARKESEL_SANDBOX=true`, Arkesel accepts the
request but delivers nothing; those recipients are also recorded as `MOCK`. Ghana numbers are
normalised (`0244…`/`+233…` → `233…`). Campaigns are capped at 500 recipients.
One-off messages (gift thank-you, registration confirmation) go through `internal.sms.sendOne`.

## Wedding-day runbook

1. Dashboard → **Settings & Programme**: check names/date/venue, turn registration **on**, upload the programme PDF.
2. Dashboard → **QR Poster**: print (A4) and place at the entrance + registration desk.
3. Create **HELPER** accounts for ushers/registrars (Team Users) — they use *Guests → Register manually* for anyone who can't scan, and *Gifts* to log gifts.
4. After the wedding: **Messages** to send thank-yous (all guests, or a group), and export gift/guest lists from the dashboard tables.

## Development

```bash
npm run dev        # TanStack Start dev server (port 3000)
npx convex dev     # watch Convex functions/schema (separate terminal)
npx tsc --noEmit   # typecheck (clean at time of writing)
npm run build      # production build (client + SSR)
```

## Project layout

```
convex/            schema, auth, guests, gifts, groups, settings, messages + sms (Arkesel), seed
src/routes/        index (landing), checkin, login, dashboard/* (overview, guests, gifts,
                   groups, messages, qr, settings, users)
src/lib/app.tsx    Convex client + auth context + labels
public/couple.jpg      couple photo behind the welcome hero (placeholder stock
                       photo — replace this file with the couple's real photo)
public/invitation.jpg  invitation artwork (login page side panel)
```

## Notes / follow-ups

- SMS is one-way broadcast (no replies handling). Arkesel delivery reports are not tracked yet.
- The public `settings:getSettings` query exposes the QR token (needed to render posters);
  treat printed posters as the access control — regenerating the token invalidates old ones.
- No email sending; guests get the programme via instant download (plus a "download again" button).
- Deploy: any Node host for TanStack Start (Nitro) + a Convex production deployment
  (`npx convex deploy`), set `VITE_CONVEX_URL` to the prod deployment at build time.
