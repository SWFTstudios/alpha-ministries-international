import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAlert } from "../src/alerts.ts";

test("contact alerts use plain labels and reply to the sender", () => {
  const alert = buildAlert("General Contact Form", "/contact", { Name: "Ann", "Email 3": "ann@example.com", "Field 2": "Hi <b>there</b>" });
  assert.equal(alert.subject, "Contact message: Ann");
  assert.equal(alert.replyTo, "ann@example.com");
  assert.match(alert.text, /Message: Hi <b>there<\/b>/);
  assert.match(alert.html, /Hi &lt;b&gt;there&lt;\/b&gt;/);
});

test("names cannot add lines to the subject", () => {
  assert.equal(buildAlert("General Contact Form", "", { Name: "A\r\nBcc: x@example.com" }).subject, "Contact message: A Bcc: x@example.com");
});

test("unticked boxes and blanks are left out", () => {
  const { text } = buildAlert("Event Registration Form", "/event/x", { Name: "A", "June 12": "true", "June 13": "false", "Phone Number": "" });
  assert.match(text, /June 12: Yes/);
  assert.doesNotMatch(text, /June 13|Phone/);
});
