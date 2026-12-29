import assert from "node:assert/strict";
import { test } from "node:test";
import { inline, plain, spoken } from "../src/lib/prose.ts";

test("one's own assistant links its sources and files, nobody else does", () => {
  const text = "See [the list](https://www.a.example/x_(1)) and **[Offer A.pdf](files/Offer%20A.pdf)**, https://b.example/y.";
  assert.deepEqual(inline(text, undefined, true), [
    { t: "text", v: "See " },
    { t: "link", v: "the list", href: "https://www.a.example/x_(1)", site: "a.example" },
    { t: "text", v: " and " },
    { t: "bold", parts: [{ t: "file", v: "Offer A.pdf", name: "Offer A.pdf" }] },
    { t: "text", v: ", " },
    { t: "link", v: "b.example", href: "https://b.example/y", site: "" },
    { t: "text", v: "." },
  ]);
  assert.equal(plain(text), "See the list (https://www.a.example/x_(1)) and Offer A.pdf, https://b.example/y.");
  assert.equal(plain(text, true), "See the list (https://www.a.example/x_(1)) and Offer A.pdf, https://b.example/y.");
  assert.deepEqual(spoken(`${text}\n\n| Who | Price |\n|---|---|\n| **Weber** | 20 € |`), ["See the list and Offer A.pdf,", "Who, Price", "Weber, 20 €"]);
  assert.deepEqual(inline("[x](javascript:alert(1)) [y](files/%)", undefined, true), [{ t: "text", v: "[x](javascript:alert(1)) " }, { t: "file", v: "y", name: "%" }]);
  assert.deepEqual(inline("[our app](https://app.example/a)", (a) => a.startsWith("https://app.example")), [{ t: "link", v: "our app", href: "https://app.example/a" }]);
});
