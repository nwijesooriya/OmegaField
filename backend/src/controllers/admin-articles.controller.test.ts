import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ObjectId } from "mongodb";
import { parseCategoryIdFilter } from "./admin-articles.controller";

describe("parseCategoryIdFilter", () => {
  it("omits the unfiltered category value", () => {
    assert.equal(parseCategoryIdFilter("all"), undefined);
    assert.equal(parseCategoryIdFilter(undefined), undefined);
  });

  it("parses valid ids and rejects invalid category values", () => {
    const id = new ObjectId();
    assert.deepEqual(parseCategoryIdFilter(id.toHexString()), id);
    assert.equal(parseCategoryIdFilter("football"), null);
  });
});
