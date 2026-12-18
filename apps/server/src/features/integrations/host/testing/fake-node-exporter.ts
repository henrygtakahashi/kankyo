/**
 * A fake node_exporter for Seam 1: a real localhost HTTP server answering `/metrics` behind basic
 * auth, as node_exporter does with its web config loaded. It records every request and can be
 * scripted to serve without asking for the password (no web config), to answer like something
 * else (an HTML page), or to hang. Its metrics are a small hand-written page in the text format;
 * the recorded fixture comes with the parser, in slice 2 ticket 04.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { HOST_USERNAME } from "../metrics.js";

export { HOST_USERNAME };

const METRICS = [
  "# HELP node_boot_time_seconds Node boot time, in unixtime.",
  "# TYPE node_boot_time_seconds gauge",
  "node_boot_time_seconds 1.7660e+09",
  "# HELP node_memory_MemTotal_bytes Memory information field MemTotal_bytes.",
  "# TYPE node_memory_MemTotal_bytes gauge",
  "node_memory_MemTotal_bytes 1.6e+10",
  "",
].join("\n");

const HTML = "<!doctype html><html><head><title>Welcome</title></head><body>It works.</body></html>";

/** A request as the fake received it. */
export interface ReceivedRequest {
  method: string;
  path: string;
  authorization: string | undefined;
}

export type FakeNodeExporterMode =
  /** Basic auth required, as with the web config loaded (the default). */
  | "protected"
  /** Serves metrics to anyone: the web config isn't loaded. */
  | "open"
  /** Something else answers at the URL: an HTML page, with or without credentials. */
  | "html"
  /** Accepts connections and never answers, as ufw dropping the packets looks. */
  | "hang";

export interface FakeNodeExporter {
  /** Base URL, such as http://127.0.0.1:41234. */
  url: string;
  /** The password its web config accepts for `kankyo`. */
  password: string;
  requests: ReceivedRequest[];
  setMode: (mode: FakeNodeExporterMode) => void;
  close: () => Promise<void>;
}

export async function startFakeNodeExporter(): Promise<FakeNodeExporter> {
  const password = "fake-node-exporter password";
  const expected = `Basic ${Buffer.from(`${HOST_USERNAME}:${password}`).toString("base64")}`;
  let mode: FakeNodeExporterMode = "protected";
  const requests: ReceivedRequest[] = [];
  const sockets = new Set<Socket>();

  const handle = (req: IncomingMessage, res: ServerResponse) => {
    requests.push({ method: req.method ?? "", path: req.url ?? "", authorization: req.headers.authorization });
    if (mode === "hang") return;
    if (mode === "html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(HTML);
      return;
    }
    if (req.url !== "/metrics") {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("404 page not found\n");
      return;
    }
    if (mode === "protected" && req.headers.authorization !== expected) {
      res.writeHead(401, { "content-type": "text/plain; charset=utf-8", "www-authenticate": "Basic" });
      res.end("Unauthorized\n");
      return;
    }
    res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
    res.end(METRICS);
  };

  const server = createServer(handle);
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    password,
    requests,
    setMode: (next) => {
      mode = next;
    },
    close: () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  };
}
