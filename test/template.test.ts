import assert from "node:assert/strict";
import { test } from "node:test";
import { compile, formatDate, markCurrent } from "../src/template.ts";

test("escapes text and leaves raw HTML alone", () => {
  assert.equal(compile("{{a}}|{{{a}}}")({ a: `<b>&"'` }), `&lt;b&gt;&amp;&quot;&#x27;|<b>&"'`);
});

test("loops see outer values and nested fields", () => {
  const render = compile("{{#each posts}}{{name}}:{{category.name}}:{{site}};{{/each}}");
  assert.equal(render({ site: "A", posts: [{ name: "x", category: { name: "c" } }, { name: "y" }] }), "x:c:A;y::A;");
});

test("blank fields and empty lists take the else branch", () => {
  const render = compile("{{#if list}}yes{{else}}no{{/if}}");
  assert.equal(render({ list: [] }), "no");
  assert.equal(render({ list: "" }), "no");
  assert.equal(render({ list: [1] }), "yes");
});

test("birthdays stay on their calendar day whatever the stored time", () => {
  for (const hour of ["00", "04", "05"]) assert.equal(formatDate(`2015-03-09T${hour}:00:00.000Z`), "March 9, 2015");
  assert.equal(formatDate(undefined), "");
  assert.equal(formatDate("nonsense"), "");
});

test("responsive image attributes only appear when variants exist", () => {
  const render = compile(`<img{{{srcset image "100vw"}}}/>`);
  assert.equal(render({ image: { srcset: "/a 500w" } }), '<img sizes="100vw" srcset="/a 500w"/>');
  assert.equal(render({ image: {} }), "<img/>");
});

test("marks links to the current page only", () => {
  const html = '<a href="/blog" class="x">b</a><a href="/blog/y" class="x">y</a>';
  assert.equal(markCurrent(html, "/blog"), '<a href="/blog" aria-current="page" class="x w--current">b</a><a href="/blog/y" class="x">y</a>');
});

test("rejects malformed templates", () => {
  assert.throws(() => compile("{{#if a}}x"));
  assert.throws(() => compile("{{> missing}}"));
});
