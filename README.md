# Kankyō 環境

A dashboard for a self-hosted homelab. It shows whether your services are working, and lets you act on them without opening each admin page. For example, you can pause Pi-hole for five minutes from the dashboard.

It runs on your own server and talks only to your own services. No cloud, no analytics, no outside requests.

> **Status:** the first version supports one service, Pi-hole. More are planned (see [Roadmap](#roadmap)).

<img src="docs/screenshots/board-dark.png" alt="Kankyō's dashboard in dark mode, with a card for Pi-hole and cards for other services">

<p><sub>Screenshots use fake data. Only the Pi-hole card works today. The other cards show services planned for later.</sub></p>

<p align="center">
  <img src="docs/screenshots/board-phone-dark.png" width="266" alt="The dashboard on a phone">
  <img src="docs/screenshots/widget-paused-dark.png" width="486" alt="The Pi-hole card with blocking paused, 6:51 left">
</p>

## Features

- **A card for each service**, with its main numbers. On a phone, the cards stack in one column.
- **Last known data when something breaks.** If Pi-hole stops responding, its card keeps the last numbers and shows how old they are: "down · last data 4 min ago".
- **Actions.** Pause Pi-hole's blocking for 5, 15 or 30 minutes, or turn it back on. Actions are off by default and are switched on per service.
- **Activity log.** Every action is recorded: what was done, when, from which device, and whether it worked.
- **One user.** The first login needs a one-time code printed in the server log. There is no sign-up page.
- **Light and dark mode**, following the device by default.

## Security and privacy

- **No third parties.** No analytics, CDN, error tracking or external fonts. The container image is built on your own machine.
- **Service passwords stay on the server.** They are encrypted in the database and never sent to the browser. The encryption key is stored separately, outside backups.
- **Not on the internet.** Kankyō is reached only from your home network or a VPN, over HTTPS through Caddy. Its container opens no port.
- **Safe logins.** Session cookies can't be read by scripts or sent by other sites. Repeated wrong passwords block that device for a while.
- **Strict Content Security Policy** on every page, checked in a real browser by the tests.
- **Browsing history stays private.** Pi-hole knows which sites your devices visit. Kankyō reads only totals and never stores or logs site names.
- **Self-signed certificates are approved once.** If a service's certificate changes later, Kankyō stops reading it until you check.
- **Locked-down container**: no root user, read-only filesystem.

Each decision and the reason behind it is in [`docs/adr/`](docs/adr/).

## How it works

```mermaid
flowchart LR
  browser["Browser<br/>(home network or VPN)"] -- HTTPS --> caddy["Caddy"]
  caddy --> kankyo["Kankyō<br/>server + web app"]
  kankyo --- db[("SQLite")]
  kankyo -- "every 15 s" --> pihole["Pi-hole"]
```

The browser talks only to Kankyō. Kankyō checks Pi-hole every 15 seconds, keeps the latest result in SQLite, and sends actions to Pi-hole when you ask.

## Stack

- **Server:** Node.js 24, [Hono](https://hono.dev), SQLite, [Zod](https://zod.dev)
- **Web:** [React](https://react.dev) 19, [Vite](https://vite.dev), [TanStack Router](https://tanstack.com/router), [Tailwind CSS](https://tailwindcss.com) v4, [shadcn/ui](https://ui.shadcn.com) on [Base UI](https://base-ui.com)
- **Tests:** [Vitest](https://vitest.dev), Testing Library, and headless Firefox for layout, theme and security checks
- **Deployment:** one Docker or Podman container behind [Caddy](https://caddyserver.com)

## Run it locally

Requires Node.js 24.7 or later, and Firefox for the browser tests.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The setup code for the first login is printed in the terminal. The database and encryption key are created in `data/` and `keys/`, which git ignores.

```sh
npm test               # all tests
npm run typecheck
npm run build
npm run preview:board  # design preview with fake data
```

To lint, build the server types first: `npx tsc -b apps/server && npm run lint`.

To run it on a home server, see [`docs/deployment.md`](docs/deployment.md).

## Roadmap

- More services: Syncthing, Docker, Navidrome and system stats.
- One line that answers "is everything OK?" across all services.
- Choosing what each card shows and where it sits.
- Later: an Android app and a timeline of events.

## License

[MIT](LICENSE) © 2026 Henry Takahashi
