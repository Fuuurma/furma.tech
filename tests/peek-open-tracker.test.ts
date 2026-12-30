import { test } from "node:test";
import assert from "node:assert/strict";
import { claimPeekOpen } from "../src/lib/peek-open-guard.ts";

test("first claim for a product is recorded", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
  assert.equal(claimPeekOpen(storage, "tic-tac-toe"), true);
});

test("second claim for the same product in the same tab is refused", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
  assert.equal(claimPeekOpen(storage, "tic-tac-toe"), true);
  assert.equal(claimPeekOpen(storage, "tic-tac-toe"), false);
});

test("different products claim independently in the same tab", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
  assert.equal(claimPeekOpen(storage, "tic-tac-toe"), true);
  assert.equal(claimPeekOpen(storage, "qart"), true);
  assert.equal(claimPeekOpen(storage, "tic-tac-toe"), false);
});

test("null storage records the open", () => {
  assert.equal(claimPeekOpen(null, "tic-tac-toe"), true);
});

test("throwing storage records the open without throwing", () => {
  const storage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  assert.equal(claimPeekOpen(storage, "tic-tac-toe"), true);
});
