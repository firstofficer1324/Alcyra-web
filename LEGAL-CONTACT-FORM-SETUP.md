# StratoCrux Reports & Grievance Form Setup

## The only contact setting

Open `legal/legal-config.js` and add the one monitored inbox:

```js
window.STRATOCRUX_LEGAL = {
  contactEmail: "your-monitored-inbox@example.com"
};
```

This is the only email setting used by the Legal Centre. It powers the Reports & Grievance form and the direct contact links in the Privacy Policy and Terms. No founder name, operator name, postal address or governing city is requested by the website configuration.

Use an inbox that is checked regularly, has multi-factor authentication enabled, and is accessible to whoever is responsible for reviewing complaints. Do not use an inbox that nobody monitors.

## Activate form delivery

The form uses FormSubmit.co to send reports to the configured inbox. It does not need a custom domain or a separate backend.

1. Add `contactEmail` in `legal/legal-config.js`.
2. Deploy the updated website. The form will become enabled automatically.
3. Submit a test report from `/legal/grievance.html`.
4. FormSubmit sends an activation message to the configured inbox on first use. Open that message and activate the endpoint. Check spam/junk if it does not arrive.
5. Submit a second test report and confirm it arrives in the inbox with the reply email and category.

Until the contact inbox is set and FormSubmit activation is complete, the form is unavailable and visitors are shown a neutral notice.

## Privacy and operational cautions

- FormSubmit is an external form-delivery provider. The form data is sent to it so it can deliver the submission by email. Its privacy terms are linked from the Privacy Policy.
- FormSubmit's current documentation says it retains form submissions in its submission archive for 30 days. The receiving mailbox and its backups have their own retention rules.
- The address is used in the client-side form configuration and can be discovered from the website source. FormSubmit documents an opaque endpoint option after activation; consider switching to that if the raw email begins receiving spam.
- Do not encourage users to send passwords, government identity numbers, intimate images, financial details or unnecessary sensitive information through this form. The form intentionally has no file upload.
- The form is not an emergency service. Keep a responsible person checking the inbox and act within any statutory time limits that apply.
- Test the form periodically, including after changes to the contact address or form provider.

## Legal disclosure note

The website does not request or display a founder's personal name, operator name, postal address or governing city. This is a presentation/configuration choice, not confirmation that those details are never legally required. Because The Hangar hosts user-generated content, obtain advice on whether StratoCrux is an intermediary subject to a requirement to publish a designated Grievance Officer's name and contact details. The officer, if required, can be a responsible person other than the founder. A contact email alone may not satisfy that statutory disclosure.
