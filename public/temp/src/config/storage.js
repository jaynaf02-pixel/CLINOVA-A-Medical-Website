import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

export const MEDICAL_RECORDS_DIR = resolve(process.cwd(), "storage", "medical-records");
export async function ensureStorageDirectories() {
  await mkdir(MEDICAL_RECORDS_DIR, { recursive: true });
}
