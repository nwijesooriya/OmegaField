import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isImageAspectRatio, isImageFit } from "./image-display";

describe("image display settings", () => {
  it("accepts supported display ratios and fit modes", () => {
    assert.equal(isImageAspectRatio("16:9"), true);
    assert.equal(isImageAspectRatio("auto"), true);
    assert.equal(isImageFit("cover"), true);
    assert.equal(isImageFit("contain"), true);
  });

  it("rejects unsupported display settings", () => {
    assert.equal(isImageAspectRatio("5:7"), false);
    assert.equal(isImageFit("stretch"), false);
  });
});
