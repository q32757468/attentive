import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runNotifierCli } from "../src/cli.js";
import { startNotifier } from "../src/server.js";

describe("notifier CLI", () => {
  it("shows help without starting the server", async () => {
    const logs: string[] = [];
    const errors: string[] = [];
    let started = false;

    const exitCode = await runNotifierCli(["--help"], {
      log: (message) => logs.push(message),
      error: (message) => errors.push(message)
    }, {}, {
      startNotifierImpl: async () => {
        started = true;
        throw new Error("should not start");
      }
    });

    assert.equal(exitCode, 0);
    assert.equal(started, false);
    assert.deepEqual(errors, []);
    assert.match(logs[0], /^Usage: attentive-notifier \[options\]/);
  });

  it("prints package version for --version and -v", async () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8")
    ) as { version: string };

    for (const flag of ["--version", "-v"]) {
      const logs: string[] = [];
      const exitCode = await runNotifierCli([flag], {
        log: (message) => logs.push(message),
        error: () => undefined
      }, {}, {
        startNotifierImpl: async () => {
          throw new Error("should not start");
        }
      });

      assert.equal(exitCode, 0);
      assert.deepEqual(logs, [manifest.version]);
    }
  });

  it("applies CLI options over environment variables and defaults", async () => {
    const calls: Array<{ host?: string; port?: number }> = [];
    const fakeServer = createFakeServer({ address: "127.0.0.1", port: 9123 });
    const signalTarget = new EventEmitter();

    const logs: string[] = [];
    const exitCode = await runNotifierCli(
      ["--host=127.0.0.1", "--port", "9123"],
      { log: (message) => logs.push(message), error: () => undefined },
      { ATTENTIVE_NOTIFIER_HOST: "10.0.0.1", ATTENTIVE_NOTIFIER_PORT: "7777" },
      {
        startNotifierImpl: async (options) => {
          calls.push({ host: options?.host, port: options?.port });
          return fakeServer as unknown as Server;
        },
        signalTarget
      }
    );

    assert.equal(exitCode, 0);
    assert.deepEqual(calls, [{ host: "127.0.0.1", port: 9123 }]);
    assert.deepEqual(logs, ["Attentive notifier listening on 127.0.0.1:9123"]);
    fakeServer.emit("close");
    assert.equal(signalTarget.listenerCount("SIGINT"), 0);
    assert.equal(signalTarget.listenerCount("SIGTERM"), 0);
  });

  it("falls back to environment variables and defaults when flags are omitted", async () => {
    const calls: Array<{ host?: string; port?: number }> = [];
    const fakeServer = createFakeServer({ address: "0.0.0.0", port: 8765 });
    const signalTarget = new EventEmitter();

    const exitCode = await runNotifierCli(
      [],
      { log: () => undefined, error: () => undefined },
      { ATTENTIVE_NOTIFIER_HOST: "192.168.1.5", ATTENTIVE_NOTIFIER_PORT: "invalid" },
      {
        startNotifierImpl: async (options) => {
          calls.push({ host: options?.host, port: options?.port });
          return fakeServer as unknown as Server;
        },
        signalTarget
      }
    );

    assert.equal(exitCode, 0);
    assert.deepEqual(calls, [{ host: "192.168.1.5", port: 8765 }]);
    fakeServer.emit("close");
  });

  it("rejects invalid CLI options and missing option values", async () => {
    const cases: Array<[string[], RegExp]> = [
      [["--unknown"], /unknown option: --unknown/],
      [["--host"], /--host requires a value/],
      [["--host", "--port", "8765"], /--host requires a value/],
      [["--port", "70000"], /--port must be an integer between 0 and 65535/],
      [["--port", "abc"], /--port must be an integer between 0 and 65535/]
    ];

    for (const [argv, pattern] of cases) {
      const errors: string[] = [];
      const exitCode = await runNotifierCli(argv, {
        log: () => undefined,
        error: (message) => errors.push(message)
      });

      assert.equal(exitCode, 1);
      assert.equal(errors.length, 1);
      assert.match(errors[0], pattern);
    }
  });

  it("closes the HTTP server cleanly when receiving SIGINT", async () => {
    let startedServer: Server | undefined;
    const signalTarget = new EventEmitter();
    const logs: string[] = [];

    const exitCode = await runNotifierCli(
      ["--host", "127.0.0.1", "--port", "0"],
      { log: (message) => logs.push(message), error: () => undefined },
      {},
      {
        startNotifierImpl: async (options) => {
          startedServer = await startNotifier({
            ...options,
            dispatcher: () => undefined,
            logger: { info() {}, error() {} }
          });
          return startedServer;
        },
        signalTarget
      }
    );

    assert.equal(exitCode, 0);
    assert.ok(startedServer);
    assert.match(logs[0], /^Attentive notifier listening on 127\.0\.0\.1:\d+$/);
    assert.equal(signalTarget.listenerCount("SIGINT"), 1);
    assert.equal(signalTarget.listenerCount("SIGTERM"), 1);

    const closed = new Promise<void>((resolve) => {
      startedServer?.once("close", () => resolve());
    });
    signalTarget.emit("SIGINT");
    await closed;

    assert.equal(signalTarget.listenerCount("SIGINT"), 0);
    assert.equal(signalTarget.listenerCount("SIGTERM"), 0);
  });
});

function createFakeServer(address: { address: string; port: number }) {
  const emitter = new EventEmitter();
  return Object.assign(emitter, {
    address: () => address,
    close(callback?: (error?: Error) => void) {
      callback?.();
      return emitter;
    },
    closeIdleConnections() {}
  });
}
