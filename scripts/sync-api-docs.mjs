import { copyFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = resolve(process.argv[2] ?? resolve(root, "../zoubank-backend"));
const output = resolve(root, "public/docs");
await mkdir(output, { recursive: true });
for (const name of [
  "game-payments.openapi.yaml",
  "payment-authorizations.openapi.yaml",
  "bank-accounts.openapi.yaml",
  "bank-login.openapi.yaml",
  "account-access.openapi.yaml",
  "account-activity.openapi.yaml",
  "public-statistics.openapi.yaml",
]) {
  await copyFile(
    resolve(backend, "postman/specs", name),
    resolve(output, name),
  );
}
console.log("Copied the canonical bank API specifications to public/docs.");
