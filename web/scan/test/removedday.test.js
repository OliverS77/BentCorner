// legal 10.12. (via lead): the copy's dates under Settings › Data – English „9 Jan 2027“, German „09.01.2027“
import { test } from "node:test";
import assert from "node:assert/strict";
globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
const { setLang } = await import("../i18n.js");
const { day } = await import("../pages/removed-ui.js");

test("the copy's date in the language of the moment", () => {
  const at = new Date(2027, 0, 9, 12).getTime();
  setLang("en"); assert.equal(day(at), "9 Jan 2027");
  setLang("de"); assert.equal(day(at), "09.01.2027");
  setLang("en");
});
