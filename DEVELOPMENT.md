# Local bank frontend

Run `npm ci` once, then `npm run dev:local`. Open http://127.0.0.1:53450/login.

The local runner binds Next.js to `127.0.0.1:53450`, uses KokoAuth at `http://127.0.0.1:53440`, and proxies `/api/*` to the local bank backend at `http://127.0.0.1:53451`. Start Auth and the backend separately; see the backend repository's DEVELOPMENT.md for the complete setup.

For other environments, set `NEXT_PUBLIC_AUTH_ORIGIN` for login and login settings, and `BACKEND_ORIGIN` for the server-side API proxy. The legacy `NEXT_PUBLIC_API_URL` proxy setting still works. `npm run dev` retains its existing port 3001; `npm run dev:local` selects the isolated setup.

## Bank interface

The home, receive, passbook, settings and three-step transfer screens share `BankLayout` and `BankUI.module.css`. One recipient field accepts receive links, branch/number pairs, wallet IDs, KokoAuth IDs (`koko_<UUID>` or legacy bare UUIDs) and existing Resonite IDs, then displays the resolved account name, branch and number. Visiting a receive link only fills the transfer form; it never submits a transaction.

The December 2026 design pass used [unslop by Damir Sokolovsky](https://github.com/heydamir/unslop) (CC BY 4.0), with read-only critiques from Claude CLI and agy CLI. The direction is a restrained community passbook: one header, neutral surfaces, compact ledger rows, and the existing elephant for the brand and point unit. Duplicate action cards, tinted icon containers, the large watermark and redundant explanatory copy were removed. Spacing, color, icons, copy, typography, layout, details, visuals and motion were reviewed in that order. Noto Sans JP is served locally through `@fontsource/noto-sans-jp`; no remote font service is required.

Verification commands:

```sh
node --test test/*.test.mjs
npx tsc --noEmit
npm run build
```

The focused tests cover exact decimal display, balance validation, unsafe numeric conversions and mixed ledger ordering. Browser checks cover the real empty development wallet, copying receive information, 320px/390px layouts, and entry/confirmation/completion/error states. Transfer success and failure were tested with tab-scoped intercepted API responses; no real transaction was submitted and no wallet balance was changed. There is no database migration in this UI change.

## Multiple accounts

The account selector now loads `/accounts` and reads the selected wallet through `/accounts/:id`. The selected ID is stored per owner in local storage; legacy integrations continue to use the main wallet. The settings screen changes only that wallet's independent `accountName`. Branch names and account numbers are set at creation; both update APIs reject these fields. Management displays the branch, number and wallet ID in matching non-editable copy boxes. Account creation always starts with zero balance. The receive screen also shows the selected wallet ID with a copy button.

New receive links contain a stable wallet ID and remain valid after account-name changes. Legacy `sendTo` and branch/number links still work. KokoAuth IDs resolve to the owner's main account. The recipient lookup is debounced and cancelled when the field changes; unresolved or invalid input cannot proceed to confirmation. The confirmation screen pins the resolved recipient ID and the selected sender ID: changing the sender resets confirmation. Amounts are sent as exact decimal strings. The backend owns validation, uniqueness and transfer authorization.

This feature requires the backend's additive multiple-account migration; recipient auto-detection needs no further migration. Run `node --test test/*.test.mjs`, `npx tsc --noEmit` and `npm run build` for frontend checks.
