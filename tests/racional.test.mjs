import { test } from "node:test";
import assert from "node:assert/strict";
import { Q } from "../js/racional.js";

test("lê decimais sem perder precisão", () => {
  assert.equal(Q.de("10.1052").mul("3").fixo(4), "30.3156");
  assert.equal(Q.de("0.1").add("0.2").eq("0.3"), true);
});

test("arredonda metade para longe do zero (regra C8)", () => {
  assert.equal(Q.de("2.345").fixo(2), "2.35");
  assert.equal(Q.de("-2.345").fixo(2), "-2.35");
  assert.equal(Q.de("2.344").fixo(2), "2.34");
  assert.equal(Q.de("-0.004").fixo(2), "0.00");
  assert.equal(Q.de("1").div("3").fixo(4), "0.3333");
});

test("recusa texto que não é número", () => {
  assert.equal(Q.ehNumero("1,5"), false);
  assert.equal(Q.ehNumero(""), false);
  assert.throws(() => Q.de("abc"));
  assert.throws(() => Q.de("1").div("0"));
});
