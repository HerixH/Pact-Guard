import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";

const port = Number(process.env.PORT || 8080);
const nextPort = port + 1;

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited ${code}`));
    });
  });
}

function waitForPort(targetPort, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tryConnect = () => {
      const socket = net.connect({ host: "127.0.0.1", port: targetPort }, () => {
        socket.end();
        resolve();
      });
      socket.on("error", () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Next did not listen on ${targetPort}`));
          return;
        }
        setTimeout(tryConnect, 100);
      });
    };
    tryConnect();
  });
}

let ready = false;
const waiting = [];

function proxy(req, res) {
  const upstream = http.request(
    {
      hostname: "127.0.0.1",
      port: nextPort,
      path: req.url,
      method: req.method,
      headers: req.headers,
    },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    res.end("PactGuard is starting.");
  });
  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  if (!ready) {
    waiting.push({ req, res });
    return;
  }
  proxy(req, res);
});

server.listen(port, "0.0.0.0", async () => {
  console.log(`Listening on 0.0.0.0:${port}`);
  try {
    await run("./node_modules/.bin/prisma", ["migrate", "deploy"]);
    const next = spawn(
      "./node_modules/.bin/next",
      ["start", "-H", "127.0.0.1", "-p", String(nextPort)],
      { stdio: "inherit" },
    );
    next.on("error", (error) => {
      console.error(error);
      process.exit(1);
    });
    next.on("exit", (code) => process.exit(code ?? 1));
    await waitForPort(nextPort);
    ready = true;
    for (const item of waiting.splice(0)) proxy(item.req, item.res);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
});
