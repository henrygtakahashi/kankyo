# Hardened container and a read-only Docker socket proxy

The Kankyō container runs as a non-root user with a read-only filesystem (except `/data` and `/keys`) and no extra privileges. Docker is reached only through docker-socket-proxy, which is read-only in the MVP. A write endpoint (for example, restart) is enabled only when a matching Kankyō action exists. Dependencies are pinned in the lockfile and updates are reviewed before they're applied.
