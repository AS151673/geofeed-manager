import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createProductionDatabase, createSeedDatabase } from "@/lib/seed";
import type { Database } from "@/lib/types";

const dataDirectory = path.join(process.cwd(), "data");
const databasePath = path.join(dataDirectory, "geofeed-db.json");
const lockPath = path.join(dataDirectory, "geofeed-db.lock");

let writeQueue: Promise<void> = Promise.resolve();

async function ensureDatabase(): Promise<void> {
  await mkdir(dataDirectory, { recursive: true });
  try {
    await readFile(databasePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    if (process.env.NODE_ENV === "production" && process.env.ATLASFEED_DEMO_DATA === "true") {
      throw new Error("ATLASFEED_DEMO_DATA cannot be enabled in production.");
    }
    const useDemoData = process.env.NODE_ENV !== "production";
    const initialDatabase = useDemoData ? createSeedDatabase() : createProductionDatabase();
    await writeFile(databasePath, JSON.stringify(initialDatabase, null, 2), "utf8");
  }
}

export async function readDatabase(): Promise<Database> {
  await ensureDatabase();
  return JSON.parse(await readFile(databasePath, "utf8")) as Database;
}

export async function updateDatabase<T>(
  updater: (database: Database) => T | Promise<T>,
): Promise<T> {
  let release: () => void = () => undefined;
  const previousWrite = writeQueue;
  writeQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previousWrite;
  let lockHandle: Awaited<ReturnType<typeof open>> | null = null;
  try {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      try {
        lockHandle = await open(lockPath, "wx");
        break;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        await new Promise((resolve) => setTimeout(resolve, 25 + attempt * 5));
      }
    }
    if (!lockHandle) throw new Error("The data store is busy. Try again.");

    const database = await readDatabase();
    const result = await updater(database);
    const temporaryPath = path.join(
      dataDirectory,
      `geofeed-db.${process.pid}.${randomUUID()}.tmp`,
    );
    await writeFile(temporaryPath, JSON.stringify(database, null, 2), "utf8");
    await rename(temporaryPath, databasePath);
    return result;
  } finally {
    if (lockHandle) {
      await lockHandle.close();
      await unlink(lockPath).catch(() => undefined);
    }
    release();
  }
}
