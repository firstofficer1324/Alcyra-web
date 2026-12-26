(() => {
  const cfg = window.STRATOCRUX_LEGAL || {};
  const contactEmail = String(cfg.contactEmail || "").trim();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail);

  // Contact links fall back to the Reports & Grievance page until an inbox is configured.
  document.querySelectorAll("a[data-legal-email]").forEach(link => {
    if (validEmail) {
      link.href = `mailto:${contactEmail}`;
      link.textContent = contactEmail;
      link.removeAttribute("aria-disabled");
    } else {
      link.href = link.dataset.fallbackHref || "/legal/grievance.html";
      link.textContent = link.dataset.fallbackLabel || "Reports & Grievance form";
    }
  });

  const form = document.querySelector("[data-grievance-form]");
  if (!form) return;

  const notice = document.querySelector("[data-form-setup-notice]");
  const submit = form.querySelector('button[type="submit"]');
  const status = document.querySelector("[data-form-status]");

  if (validEmail) {
    form.dataset.endpoint = `https://formsubmit.co/ajax/${contactEmail}`;
    form.querySelectorAll("input, select, textarea, button").forEach(el => { el.disabled = false; });
    if (notice) notice.hidden = true;
    if (submit) submit.textContent = "SUBMIT REPORT";
  } else {
    form.querySelectorAll("input, select, textarea, button").forEach(el => { el.disabled = true; });
    if (notice) notice.hidden = false;
    if (submit) submit.textContent = "FORM TEMPORARILY UNAVAILABLE";
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!validEmail || !form.reportValidity()) return;
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = "Sending…";
    if (status) { status.hidden = false; status.className = "form-status is-pending"; status.textContent = "Sending your report…"; }
    try {
      const response = await fetch(form.dataset.endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form)
      });
      let result = {};
      try { result = await response.json(); } catch (_) {}
      const ok = response.ok && (result.success === true || result.success === "true" || result.status === "success");
      if (!ok) throw new Error(result.message || "The form service did not confirm receipt. Please try again later.");
      form.reset();
      if (status) { status.className = "form-status is-success"; status.textContent = "Your report has been submitted. If this is an urgent safety or legal matter, do not assume that this form creates an immediate response."; }
    } catch (error) {
      if (status) { status.className = "form-status is-error"; status.textContent = error.message || "We could not submit your report. Please try again later."; }
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });
})();
