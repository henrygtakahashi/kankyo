# 07: Make Kankyō installable by others and the repository public again

**What to build:** the repository is private until someone else can clone Kankyō and run it on their own homelab. This ticket makes that possible without weakening the security model (ADR-0001, ADR-0004, ADR-0010, ADR-0013, ADR-0016), checks that the repository holds nothing personal, and ends with the owner making it public again. It takes over the spec's former candidate "Installability for other people".

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] Where a prebuilt image is published, if anywhere, is decided with the owner and recorded in an ADR (a registry is a third party for whoever pulls from it; building on the homelab stays possible)
- [ ] An example `compose.yaml` with Caddy (internal CA, `remote_ip` allowlist, fixed addresses, Caddy without `NET_RAW`) that a newcomer can copy, with every homelab-specific value as a clearly marked placeholder
- [ ] A step-by-step guide (or setup script) from an empty Debian server to a signed-in Board, including Caddy's root CA on each device and, optionally, node_exporter for Host
- [ ] A path for people who already run another reverse proxy: what it must do (TLS, forwarded headers, the allowlist) for Kankyō's checks to hold
- [ ] Followed once from scratch on a clean machine or VM, by the guide alone; every gap found is fixed in the guide
- [ ] The whole history (every commit, including `.scratch/`, `docs/`, fixtures and commit messages) is scanned for personal or homelab data, as in the publication ticket P01; findings are reported to the owner before anything is rewritten
- [ ] The README says how to install, and what Kankyō does and doesn't protect against
- [ ] The owner makes the repository public (an account setting: the owner does it, or explicitly asks for it)
