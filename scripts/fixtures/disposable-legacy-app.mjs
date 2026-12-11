import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import net from "node:net";
import pg from "pg";
const exec = promisify(execFile);
export async function disposableLegacyApp({ build = false, accountEnvironment = false } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "dinotcg-sharing-"));
  const freePort = async () => {
    const server = net.createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const port = address.port;
    await new Promise((resolve) => server.close(resolve));
    return port;
  };
  const dbPort = await freePort(),
    appPort = await freePort();
  const data = path.join(directory, "pg");
  const databaseURL = `postgres://dino_sharing_test@127.0.0.1:${dbPort}/postgres`;
  const baseURL = `http://127.0.0.1:${appPort}/dino-tcg`;
  const env = {
    ...process.env,
    DATABASE_URL: databaseURL,
    AUTH_SECRET: "disposable-sharing-secret-at-least-32-bytes",
    ACCOUNT_APP_URL: accountEnvironment ? baseURL : "",
    ACCOUNT_REGISTRATION_OPEN: accountEnvironment ? "true" : "false",
    RESEND_API_KEY: accountEnvironment ? "re_must_never_be_used" : "",
    ACCOUNT_EMAIL_FROM: accountEnvironment ? "fixture@example.test" : "",
    RESEND_BASE_URL: "http://127.0.0.1:1",
    BACKUP_DIR: path.join(directory, "backups"),
  };
  let started = false,
    app,
    database;
  const close = async () => {
    if (app && app.exitCode === null) {
      app.kill("SIGTERM");
      await new Promise((resolve) => app.once("exit", resolve));
    }
    if (database) { await database.end(); database = undefined; }
    if (started) { await exec("pg_ctl", ["-D", data, "stop", "-m", "fast"]); started = false; }
  };
  try {
    await exec("initdb", [
      "-D",
      data,
      "-A",
      "trust",
      "-U",
      "dino_sharing_test",
      "--encoding=UTF8",
      "--no-locale",
    ]);
    await exec("pg_ctl", [
      "-D",
      data,
      "-l",
      path.join(directory, "postgres.log"),
      "-o",
      `-k ${directory} -h 127.0.0.1 -p ${dbPort} -c max_connections=12`,
      "start",
    ]);
    started = true;
    await exec(
      process.execPath,
      ["node_modules/drizzle-kit/bin.cjs", "push", "--force"],
      { env, maxBuffer: 4 * 1024 * 1024 },
    );
    database = new pg.Pool({ connectionString: databaseURL, max: 1 });
    if (build) {
      const result = await exec(
        process.execPath,
        ["node_modules/next/dist/bin/next", "build", "--webpack"],
        { env, maxBuffer: 8 * 1024 * 1024 },
      );
      await appendFile(
        path.join(directory, "build.log"),
        result.stdout + result.stderr,
      );
    }
    app = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(appPort),
      ],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    app.stdout.on("data", (chunk) => {
      void appendFile(path.join(directory, "app.log"), chunk);
    });
    app.stderr.on("data", (chunk) => {
      void appendFile(path.join(directory, "app.log"), chunk);
    });
    const deadline = Date.now() + 30000;
    for (;;) {
      if (app.exitCode !== null)
        throw new Error(
          "Disposable application startup failed. Inspect " + directory,
        );
      try {
        const response = await fetch(baseURL + "/auth/login");
        if (response.ok) break;
      } catch {}
      if (Date.now() > deadline)
        throw new Error(
          "Disposable application startup timed out. Inspect " + directory,
        );
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return { directory, database, baseURL, close, env };
  } catch (error) {
    await close();
    throw error;
  }
}
