/*
 * Sends the site's forms to /api/forms. Listens on <body> so it runs before the
 * page builder's own handler on document, which would post to Webflow.
 */
(function () {
  function show(form, state) {
    var wrap = form.parentElement;
    var done = wrap.querySelector(".w-form-done");
    var fail = wrap.querySelector(".w-form-fail");
    if (done) done.style.display = state === "done" ? "block" : "none";
    if (fail) fail.style.display = state === "fail" ? "block" : "none";
    if (state === "done") form.style.display = "none";
  }

  function collect(form) {
    var fields = {};
    Array.from(form.elements).forEach(function (el) {
      var name = el.getAttribute("data-name") || el.name;
      if (!name || el.type === "submit" || el.name === "website") return;
      if (el.type === "checkbox") fields[name] = String(el.checked);
      else if (el.type !== "radio" || el.checked) fields[name] = el.value;
    });
    return fields;
  }

  document.querySelectorAll(".w-form form[data-name]").forEach(function (form) {
    var trap = document.createElement("input");
    trap.name = "website";
    trap.tabIndex = -1;
    trap.autocomplete = "off";
    trap.setAttribute("aria-hidden", "true");
    trap.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;opacity:0";
    form.appendChild(trap);
  });

  document.body.addEventListener("submit", function (event) {
    var form = event.target.closest(".w-form form[data-name]");
    if (!form || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();

    var button = form.querySelector('[type="submit"]');
    var label = button && button.value;
    if (button) {
      button.disabled = true;
      button.value = button.getAttribute("data-wait") || label;
    }
    fetch("/api/forms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        form: form.getAttribute("data-name"),
        page: location.pathname,
        fields: collect(form),
        website: form.elements.website ? form.elements.website.value : "",
      }),
    })
      .then(function (response) {
        if (!response.ok) throw new Error("Form failed: " + response.status);
        show(form, "done");
        var next = form.getAttribute("data-redirect");
        if (next) location.href = next;
      })
      .catch(function () {
        show(form, "fail");
      })
      .finally(function () {
        if (button) {
          button.disabled = false;
          button.value = label;
        }
      });
  });
})();
