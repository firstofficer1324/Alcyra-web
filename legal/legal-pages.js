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
    if (status) { status.hidden = false; status.className = "form-status is-pending"; status.textContent = "Sending your report to the StratoCrux team…"; }

    const formData = new FormData(form);
    const storedPayload = {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      category: String(formData.get("category") || ""),
      target_url: String(formData.get("target_url") || ""),
      message: String(formData.get("message") || ""),
      confirmation: Boolean(form.querySelector('[name="confirmation"]')?.checked),
      _honey: String(formData.get("_honey") || "")
    };

    const [dashboardResult, emailResult] = await Promise.allSettled([
      fetch("/api/website-submission", {
        method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(storedPayload)
      }).then(async response => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error(result.error || "The dashboard inbox could not save this submission.");
        return result;
      }),
      fetch(form.dataset.endpoint, {
        method: "POST", headers: { Accept: "application/json" }, body: formData
      }).then(async response => {
        let result = {};
        try { result = await response.json(); } catch (_) {}
        const ok = response.ok && (result.success === true || result.success === "true" || result.status === "success");
        if (!ok) throw new Error(result.message || "Email delivery was not confirmed.");
        return result;
      })
    ]);

    const dashboardSaved = dashboardResult.status === "fulfilled";
    const emailSent = emailResult.status === "fulfilled";
    if (dashboardSaved || emailSent) {
      form.reset();
      if (status) {
        status.className = dashboardSaved && emailSent ? "form-status is-success" : "form-status is-pending";
        status.textContent = dashboardSaved && emailSent
          ? "Your report has been submitted. It is now in the StratoCrux admin inbox and an email notification has been sent."
          : dashboardSaved
            ? "Your report has been saved in the StratoCrux admin inbox. The email notification could not be confirmed, but your submission is received."
            : "Your email was sent, but the admin dashboard could not confirm storage. Please keep a copy of your message in case we need to follow up.";
      }
    } else {
      if (status) { status.className = "form-status is-error"; status.textContent = "We could not submit your report. Please try again later."; }
    }
    submit.disabled = false;
    submit.textContent = originalText;
  });
})();
