import assert from "node:assert/strict";
import test from "node:test";
import { receiveLink, recipientFromLink } from "../lib/recipient.ts";

test("receive links contain the stable wallet ID and no changeable address", () => {
  const url = new URL(receiveLink("http://127.0.0.1:53450", "wallet-1"));
  assert.equal(url.searchParams.get("account"), "wallet-1");
  assert.deepEqual([...url.searchParams.keys()], ["account"]);
});
test("opening new and old payment links preserves the complete recipient selector", () => {
  const origin = "http://127.0.0.1:53450";
  for (const path of [
    "/send?account=wallet-1",
    "/send?sendTo=U-user",
    "/send?branchName=%E6%9C%AC%E5%BA%97&accountNumber=1234567",
  ])
    assert.equal(recipientFromLink(path, origin), origin + path);
  assert.equal(recipientFromLink("/send?amount=10", origin), "");
  assert.equal(recipientFromLink("/send", origin), "");
});
