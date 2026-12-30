import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeArticleContent } from "./articles";

describe("sanitizeArticleContent", () => {
  it("preserves supported article formatting and alignment", () => {
    const sanitized = sanitizeArticleContent(
      '<h2 style="text-align:center;color:red">Match report</h2><ol><li>First<ul><li>Nested</li></ul></li></ol><blockquote><p>Quote</p></blockquote><table><tbody><tr><td>Score</td></tr></tbody></table>',
    );

    assert.match(sanitized, /<h2 style="text-align:center">Match report<\/h2>/);
    assert.match(sanitized, /<ol>/);
    assert.match(sanitized, /<ul>/);
    assert.match(sanitized, /<blockquote>/);
    assert.match(sanitized, /<table>/);
  });

  it("removes scriptable markup, unsafe links, event handlers and unsupported styles", () => {
    const sanitized = sanitizeArticleContent(
      '<p onclick="run()">Safe <span style="font-family:fantasy">text</span></p><script>alert(1)</script><a href="javascript:alert(1)">bad link</a><img src="x" onerror="run()">',
    );

    assert.match(sanitized, /Safe text/);
    assert.doesNotMatch(sanitized, /<script|<img|onclick|onerror|javascript:|font-family/i);
  });
});
