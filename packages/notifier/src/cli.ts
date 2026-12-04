import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import {
  DEFAULT_NOTIFIER_HOST,
  DEFAULT_NOTIFIER_PORT
} from "@attentive-kit/protocol";
import { startNotifier } from "./server.js";

interface NotifierCliArgs {
  host?: string;
  port?: number;
  help: boolean;
  version: boolean;
}

export interface NotifierCliSignalTarget {
  once(event: "SIGINT" | "SIGTERM", listener: () => void): unknown;
  off(event: "SIGINT" | "SIGTERM", listener: () => void): unknown;
}

export interface NotifierCliDependencies {
  startNotifierImpl?: typeof startNotifier;
  signalTarget?: NotifierCliSignalTarget;
  version?: string;
}

export async function runNotifierCli(
  argv: readonly string[] = process.argv.slice(2),
  io: Pick<typeof console, "log" | "error"> = console,
  env: NodeJS.ProcessEnv = process.env,
  dependencies: NotifierCliDependencies = {}
): Promise<number> {
  try {
    const args = parseArgs(argv);
    if (args.help) {
      io.log(notifierHelp());
      return 0;
    }
    if (args.version) {
      io.log(dependencies.version ?? readPackageVersion());
      return 0;
    }

    const host = args.host ?? env.ATTENTIVE_NOTIFIER_HOST ?? DEFAULT_NOTIFIER_HOST;
    const port = args.port ?? parsePort(env.ATTENTIVE_NOTIFIER_PORT) ?? DEFAULT_NOTIFIER_PORT;
    const startServer = dependencies.startNotifierImpl ?? startNotifier;
    const server = await startServer({ host, port });

    installGracefulShutdown(server, dependencies.signalTarget ?? process, io);

    const address = server.address();
    const displayAddress = typeof address === "object" && address !== null
      ? `${address.address}:${address.port}`
      : `${host}:${port}`;
    io.log(`Attentive notifier listening on ${displayAddress}`);
    return 0;
  } catch (error: unknown) {
    io.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

function installGracefulShutdown(
  server: Server,
  signalTarget: NotifierCliSignalTarget,
  io: Pick<typeof console, "error">
): void {
  let shuttingDown = false;
  const cleanup = () => {
    signalTarget.off("SIGINT", onSignal);
    signalTarget.off("SIGTERM", onSignal);
  };
  const onSignal = () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    cleanup();
    server.close((error) => {
      if (error) {
        io.error(error.message);
      }
    });
    server.closeIdleConnections?.();
  };

  signalTarget.once("SIGINT", onSignal);
  signalTarget.once("SIGTERM", onSignal);
  server.once("close", cleanup);
}

function parseArgs(argv: readonly string[]): NotifierCliArgs {
  const result: NotifierCliArgs = { help: false, version: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--") {
      continue;
    }
    if (token === "--help" || token === "-h") {
      result.help = true;
      continue;
    }
    if (token === "--version" || token === "-v") {
      result.version = true;
      continue;
    }

    const [name, inlineValue] = token.split("=", 2);
    if (name !== "--host" && name !== "--port") {
      throw new Error(`unknown option: ${token}`);
    }
    const value = inlineValue ?? argv[++index];
    if (!value || (inlineValue === undefined && value.startsWith("--"))) {
      throw new Error(`${name} requires a value`);
    }
    if (name === "--host") {
      result.host = value;
    } else {
      const port = parsePort(value);
      if (port === undefined) {
        throw new Error("--port must be an integer between 0 and 65535");
      }
      result.port = port;
    }
  }
  return result;
}

function parsePort(value: string | undefined): number | undefined {
  if (value === undefined || !/^\d+$/.test(value)) {
    return undefined;
  }
  const port = Number(value);
  return port >= 0 && port <= 65535 ? port : undefined;
}

function readPackageVersion(): string {
  try {
    const manifestPath = new URL("../package.json", import.meta.url);
    const parsed = JSON.parse(readFileSync(manifestPath, "utf8")) as { version?: unknown };
    return typeof parsed.version === "string" ? parsed.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function notifierHelp(): string {
  return `Usage: attentive-notifier [options]

Starts the Windows notification HTTP service.

Options:
  --host <address>  Listen address (default: ${DEFAULT_NOTIFIER_HOST})
  --port <port>     Listen port (default: ${DEFAULT_NOTIFIER_PORT})
  -v, --version     Show version
  -h, --help        Show this help`;
}
