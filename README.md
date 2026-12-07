# Kankyō 環境

A self-hosted homelab dashboard that answers "is everything OK?", keeps showing the last known data (and how old it is) when an app goes down, and lets you act on your apps without opening their admin UIs. It talks only to your own apps: nothing ever leaves the homelab.

> **Status:** slice 1 is complete. It covers one App, Pi-hole, end to end. More Apps come in later slices (see [What's next](#whats-next)).

![The Board in the light theme](docs/screenshots/board-light.png)

<sub>Screenshots come from the design preview, with synthetic data. Only the DNS Widget (Pi-hole) ships in slice 1; Sync, Host, Containers and Music are mock-ups of Apps planned for later slices.</sub>

| Dark theme | Phone | Paused blocking |
| --- | --- | --- |
| ![The Board in the dark theme](docs/screenshots/board-dark.png) | ![The Board on a phone, stacked in one column](docs/screenshots/board-phone.png) | ![The Pi-hole Widget with blocking paused and 6:51 left](docs/screenshots/widget-paused.png) |

## What it does

- **One Board.** Each App's data is shown as a Widget on a 12-column grid. On a phone the Widgets stack into one column, in reading order.
- **Honest staleness.** When an Instance stops answering, its last Snapshot stays on screen with its age: "down · last data 4 min ago". checking… looks neutral, not like a failure.
- **Actions.** Pause Pi-hole's blocking for 5, 15 or 30 minutes, or resume it, from the Widget. Actions are off until you switch them on for each Instance. Every attempt is recorded in an Audit trail on the Activity page.
- **Pluggable Integrations.** Each Integration declares its Data points and Actions in code. Widgets refer to them by key, and a key that no longer exists turns into a removable placeholder, never an error.
- **One user.** Setup creates the owner with a one-time code printed in the server log. There's no sign-up, and "log out everywhere" is the recovery path for a lost device.
- **Light, dark and system themes**, with no flash of the wrong theme on load.

## Security and privacy principles

Each principle is recorded as an Architecture Decision Record in [`docs/adr/`](docs/adr/).

- **Zero third parties** (ADR-0001). No analytics, CDN, error tracker or cloud build. Fonts are bundled, and the image is built on your own machine. At build time only the pinned Node base image and the npm packages are fetched; at run time Kankyō talks to nothing but your own apps.
- **Pi-hole data is browsing history** (ADR-0002). Domains never appear in logs or notifications, and anything cached has a set retention period. Slice 1 reads only aggregate counts.
- **No secrets in logs** (ADR-0003). Passwords, Credentials, session ids and cookies never reach a log line or the browser, and tests check this on every route.
- **LAN and VPN only** (ADR-0004). Kankyō is never exposed to the internet: it is reached on the home LAN or through WireGuard, behind Caddy.
- **First run needs a setup code** (ADR-0005). The code is printed in the server log only.
- **Hardened sessions** (ADR-0006). Session cookies are `HttpOnly`, `Secure` and `SameSite=Strict`, and no token is kept in `localStorage`. Logins are rate-limited per client, and state-changing requests must come from Kankyō's own origin.
- **Credentials encrypted with a master key** (ADR-0007). The master key lives in its own folder, which is kept out of backups.
- **Least-privilege Credentials and audited Actions** (ADR-0008).
- **TLS pinning per Instance** (ADR-0009). A self-signed certificate is trusted only after you confirm its fingerprint, and a changed certificate stops reads until you review it.
- **Hardened container** (ADR-0010). It runs as a non-root user on a read-only root filesystem, with every capability dropped and no published port.
- **HTTPS through Caddy's internal CA** (ADR-0013). Every page is served with a strict Content Security Policy, and a real-browser test confirms the policy holds.

## Architecture

```mermaid
flowchart LR
  subgraph devices["Your devices"]
    pc["PC on the LAN"]
    mobile["Laptop or phone<br/>through WireGuard"]
  end
  subgraph homelab["Homelab"]
    caddy["Caddy<br/>tls internal<br/>remote_ip allowlist"]
    subgraph container["Kankyō container (non-root, read-only)"]
      server["Hono server<br/>auth · instances · polling<br/>board · actions · audit"]
      web["React web app<br/>(static, served by the server)"]
      db[("SQLite<br/>/data")]
      keys[("Master key<br/>/keys")]
    end
    pihole["Pi-hole API"]
  end
  pc -- HTTPS --> caddy
  mobile -- HTTPS --> caddy
  caddy -- "proxy network" --> server
  server --- web
  server --- db
  server --- keys
  server -- "polls every 15 s<br/>pinned TLS" --> pihole
```

- **One server.** It polls each Instance on its Integration's interval, keeps the latest Snapshot and the Status, and serves both the API and the built web app.
- **The browser talks only to Kankyō.** It never talks to Pi-hole directly, and never receives a Credential.
- **The code is organized by feature** (ADR-0015):
  - `apps/server/src/features/<feature>/` and `apps/web/src/features/<feature>/` hold each feature's code;
  - `packages/core` holds the Zod schemas and Capability declarations that both sides share, typed end to end through Hono RPC.

## Stack

- **Server:** Node.js 24, [Hono](https://hono.dev), SQLite through `node:sqlite`, [Zod](https://zod.dev).
- **Web:** [React](https://react.dev) 19, [Vite](https://vite.dev), [TanStack Router](https://tanstack.com/router), [Tailwind CSS](https://tailwindcss.com) v4, [shadcn/ui](https://ui.shadcn.com) on [Base UI](https://base-ui.com).
- **Tests:** [Vitest](https://vitest.dev), Testing Library, and real headless Firefox over WebDriver BiDi for the layout, theme and CSP checks.
- **Deployment:** one Docker (or Podman) container behind [Caddy](https://caddyserver.com).

## How to run

You need Node.js 24.7 or later. For the browser tests you also need Firefox.

```sh
npm ci
npm run dev
```

- Open http://localhost:3000. The first visit asks for the setup code, which is printed in the terminal.
- In development the database and the master key are created in `data/` and `keys/` at the repository root. Both are gitignored.
- The server listens on `127.0.0.1` only.

Other commands:

```sh
npm test              # unit, HTTP-level and real-browser tests
npm run lint          # run `npx tsc -b apps/server` first: linting the web app needs the server's built types
npm run typecheck
npm run build
npm run preview:board # the design preview, with synthetic data, at http://127.0.0.1:5173/preview/board.html
```

To run it on a homelab behind Caddy, see [`docs/deployment.md`](docs/deployment.md). It covers the settings, the first start, the checks to run and keeping the base image current.

## Slice 1 scope

Slice 1 is one vertical slice, built test-first and ticket by ticket. The tickets are in [`.scratch/slice-1-pihole/`](.scratch/slice-1-pihole/).

It covers:
- first run and login;
- the theme switch;
- session hardening;
- adding a Pi-hole Instance, with a connection test and certificate pinning;
- the default Widget with live Data points;
- the failure states, and placeholders for Capabilities that no longer exist;
- Pause and Resume with Audit entries;
- the hardened container and deployment;
- a UI critique and polish pass.

## What's next

- **More Integrations, in this order:** Syncthing, Docker (through a read-only socket proxy), Navidrome, and system metrics with Glances.
- **Health at a glance** across all Instances: one line answering "is everything OK?", plus the health in the tab title.
- **User-built Widgets:** pick which Data points and Actions go into a Widget, and place it on the grid.
- **After the MVP:**
  - an Android app;
  - an event timeline across all Apps.

## Built with these agent skills

Design and interaction work used these agent skill sets. They are listed in `skills-lock.json` but not included in this repository:

- [Impeccable](https://github.com/pbakaus/impeccable), by Paul Bakaus: design context, critique and polish.
- [emilkowalski/skills](https://github.com/emilkowalski/skills): motion and interaction details.
- [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills): React practices and web interface guidelines.
- [expo/skills](https://github.com/expo/skills): for the Android app planned after the MVP.

## License

[MIT](LICENSE) © 2026 Henry Takahashi
