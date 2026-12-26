# StratoCrux legal launch and operations checklist

**This is an operator checklist, not a legal opinion. Complete it before presenting the legal centre as final or opening the community widely.**

## 1. Configure one contact inbox

Edit `legal/legal-config.js` and add one monitored `contactEmail` address. The same inbox receives Reports & Grievance form submissions and is the contact route for privacy requests, account concerns, content reports, rights-related complaints and legal correspondence.

Test the form-delivery provider's first-use activation and confirm that test reports arrive. Keep the inbox monitored and protected with multi-factor authentication. The public website does not currently display a founder name, operator name, postal address or governing city.

Do not use an Instagram DM as the only privacy or legal complaint route.

## 2. Review legal applicability with Indian counsel

The Hangar hosts third-party profiles, conversations, replies and polls. It may fall within the IT Act definition of an intermediary and potentially the social-media-intermediary definition. Counsel should confirm the classification, the exact set of Rule 3 duties, grievance workflow and whether any additional obligations apply. Do not assume the significant social media intermediary category applies; that category has separate user-count criteria.

The IT Rules version reviewed for this build is the MeitY text updated 10 February 2026. It includes a requirement to publish rules/privacy policy/user agreement; a grievance process; acknowledgement within 24 hours and general resolution within seven days; shorter specified content deadlines; and periodic user notices at least once every three months. Establish an actual monitored inbox, daily triage, escalation coverage and a quarterly notice process. The website text alone does not perform these actions.

Operationally, track urgent categories separately. The current Rules include a 36-hour timeline for specified removal complaints and a two-hour action requirement for certain complaints about intimate imagery, nudity or electronic impersonation. Verify the exact category and legal trigger with counsel. Keep a written register of complaints, timestamps, decisions, requests and actions.

## 3. India privacy-law transition

As at 26 December 2026, the DPDP Act 2023 and DPDP Rules 2025 have staggered commencement. The central processing, notice, consent, data-principal rights and child-data obligations are scheduled to commence on 13 May 2027 (18 months after 13 November 2025); certain other sections/rules commenced earlier. Recheck the latest Gazette notifications before 13 May 2027 and implement required processes before that date.

Until the relevant transition, check applicability of the Information Technology Act 2000 and SPDI Rules 2011, particularly because passwords are classified as sensitive personal data/information under those Rules. Confirm whether the operator is a covered body corporate and how the rules apply to Firebase processing.

From 13 May 2027, DPDP Rules 2025 Rule 6 is scheduled to require appropriate security safeguards, access controls, monitoring and review, suitable contractual provisions with processors, and retention of specified logs and personal data for at least one year for the security purposes described in that Rule. Rule 7 is scheduled to require notice to affected Data Principals without delay and an initial notice to the Data Protection Board without delay, followed by detailed information within 72 hours (unless a longer period is allowed). Build these into the incident and vendor-response process before the commencement date.

## 4. Age / minors

Public learning pages and publicly readable Hangar conversations are available to all ages. Hangar community accounts and all account-based participation features are currently limited to adults aged 18 or older. New account registration requires a one-time 18+ self-declaration; returning members are not asked to repeat it at every sign-in. A checkbox is not a reliable age-verification system or a substitute for verifiable parental/guardian consent if under-18 accounts are introduced. **Do not treat the registration declaration as controlling public-page visitors.** Public browsing remains available without an account, and hosting, CDN, security and anti-abuse systems may process visitor IP addresses, device/browser signals and request logs. Before 13 May 2027, obtain advice on how these visitor flows are treated under the DPDP framework and what notice, consent, minimisation or technical changes are required. Avoid behavioural tracking, profiling or child-directed marketing; do not knowingly solicit personal information from children.

## 5. Firebase and cloud operations

- Publish the included `aviation/firebase/firestore.rules` to the Firebase project. This version adds private account-consent records; Firestore does not deploy rules automatically just because the file is in GitHub.
- Review the Firebase project’s Firestore database region, Authentication settings, Google sign-in configuration, App Check / reCAPTCHA settings and Firebase/Google data-processing terms. Firebase Authentication is documented by Google as processing data in US data centres; Firestore and App Check may use global infrastructure. Do not claim that all data is stored in India.
- Turn on multi-factor authentication for every administrator account; use least privilege; protect API keys; keep Firestore rules restrictive; review security alerts and access logs.
- Decide an account deletion workflow. Current Firestore rules intentionally do not allow members to delete profiles, questions or answers directly. Requests therefore require a documented operator/admin workflow in Firebase. Remove or anonymise public content as appropriate and delete the associated Firebase Authentication user when approved, while preserving records that must lawfully be retained.
- Sign a data-processing agreement / review terms with relevant providers where available and applicable. Keep a list of subprocessors and data locations.

## 6. Incident response and retention

Create a written response plan for suspected account compromise, unauthorised Firestore disclosure, security incidents and data breaches. Define who investigates, how evidence is preserved, how access is contained, how provider support is contacted, and when users, CERT-In, the Data Protection Board or another authority must be notified under laws then in force. Do not rely on policy text instead of a response process.

The CERT-In Directions, where applicable, require specified cyber incidents to be reported within six hours and logs to be retained for 180 days in India. DPDP Rule 6, scheduled from 13 May 2027, adds a one-year retention requirement for certain security logs and personal data. Map each log type, the legal purpose, responsible provider, storage location, retention window and deletion method. Resolve any conflict or inability with counsel and the provider; do not silently delete logs required for security or legal compliance.

Set retention periods for account data, public posts, deleted accounts, reports, security logs, legal notices and backups. The current site has no automated retention or user self-service account deletion feature. Implement and test the manual workflow until automation exists.


## 6A. CERT-In cyber incident and log obligations

The CERT-In Directions dated 28 April 2022 apply to the entities named in the directions, including service providers, intermediaries and body corporates. Because The Hangar hosts user-generated content, obtain advice on whether the operator is covered as an intermediary and/or body corporate. If covered:

- Report cyber incidents listed in Annexure I to CERT-In within six hours of noticing them or being informed of them. This includes specified unauthorised access, website defacement, malware, phishing, data breach/data leak and cloud-system incidents.
- Designate and register an organisation Point of Contact with CERT-In and keep those details current.
- Enable logs on all ICT systems and maintain them securely for a rolling 180 days within Indian jurisdiction; synchronise system clocks with NTP sources traceable to NIC/NPL.
- Confirm which logs Cloudflare, Firebase Authentication, Firestore, App Check and other providers generate, their retention periods and their storage locations. Obtain written vendor confirmation where possible. Do not assume that provider logs automatically satisfy the operator's obligations.

**Potential launch blocker:** The current stack uses Cloudflare and Firebase services with distributed/global infrastructure, and the exact location, completeness and retention of each relevant ICT-system log have not been verified. Firebase Authentication's documented US processing location is also relevant to the separate international-processing disclosure, but it does not, by itself, prove whether the CERT-In log-location direction is or is not met. Obtain written confirmation from each provider, map the operator-controlled and provider-held logs, and obtain a legal and technical assessment of whether the current architecture can satisfy the India-location and 180-day requirements if the operator is covered. Do not assume the existing configuration is compliant. The public privacy notice explains the relevant logs and caveat; it does not make the underlying logging system compliant.

## 7. Quarterly user notice

If IT Rules intermediary duties apply, deliver the required simple user notice at least once every three months explaining that violations may lead to content removal, suspension/termination, and legal consequences. Record the date, channel and wording. A static policy page alone may not be sufficient evidence of recurring notice delivery.

## 8. Other products and regions

- No payment processor or newsletter is present in the reviewed source. Before launching payments, subscriptions, digital downloads or email marketing, add appropriate billing/refund, tax, consumer, cancellation and marketing-consent disclosures.
- No analytics or advertising tracker was found in the reviewed source. If analytics, ad pixels, embedded video or behavioural advertising are added, reassess cookie/consent and regional privacy obligations first.
- GDPR/UK GDPR and US state privacy laws apply based on their territorial and threshold tests, not simply because the site can be opened from anywhere. If you intentionally market to or monitor people in those locations, obtain a jurisdiction-specific assessment and implement the required representative, rights, cookie and notice mechanisms.
- Check rights ownership, trademark usage, third-party imagery/font/library licences and open-source notices for all new content.

## 9. Final pre-launch checklist

- [ ] Replace all required fields in `legal/legal-config.js`.
- [ ] Set up and test the single monitored contact inbox and the Reports & Grievance form.
- [ ] Name and brief the Grievance Officer; establish daily coverage and escalation for urgent complaints.
- [ ] Publish the updated Firestore security rules in Firebase Console.
- [ ] Test new email and Google sign-in flows, consent-record creation, and existing-user re-consent.
- [ ] When a policy materially changes, bump the matching version constant in `aviation/community/community.js` and the exact allowed version in `aviation/firebase/firestore.rules`, then test that old acceptances are required to re-accept.
- [ ] Test a privacy request, account deletion request, report and rights-related complaint end to end.
- [ ] Maintain the current policy: public learning and public Hangar reading are open to all ages; Hangar accounts/contribution require 18+. Assess public-page visitor logs separately: the one-time registration self-declaration does not control visitors who read pages without an account. Get advice on whether CDN/hosting/security logs could involve children's personal data under DPDP and whether additional controls are required before 13 May 2027.
- [ ] Review data locations and vendor terms.
- [ ] Obtain legal advice on CERT-In applicability; if covered, configure the 6-hour incident workflow, India-based 180-day ICT log retention, NTP synchronisation and a registered CERT-In Point of Contact.
- [ ] Before 13 May 2027, implement DPDP Rule 6/7 security-log, processor-contract and breach-notification processes (including 1-year specified log retention and the Board/user notices).
- [ ] Schedule quarterly user notices and annual/quarterly policy review.
- [ ] Have an Indian technology/privacy lawyer review the final owner details, platform classification, notices and enforceability.


## Reference links for operator review

- [MeitY: IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, updated 10 February 2026](https://www.meity.gov.in/documents/act-and-policies/information-technology-intermediary-guidelines-and-digital-media-ethics-code-rules-2021-it-rules-2021-IjM5QjMtQWa)
- [MeitY: DPDP Act commencement notification, 13 November 2025](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)
- [MeitY: DPDP Rules, 2025, and commencement schedule](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)
- [CERT-In: Directions under section 70B, 28 April 2022](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- [CERT-In: Directions portal and related FAQs](https://www.cert-in.org.in/Directions70B.jsp)
- [Google Firebase: Privacy and security](https://firebase.google.com/support/privacy)


## Public access and children (current product policy)

- Keep all public educational pages and publicly readable Hangar conversations accessible without an account; do not add a site-wide 18+ gate.
- Keep Hangar community accounts and all account-based participation features limited to adults aged 18+ until a legally reviewed parental/guardian consent and child-safety flow is implemented.
- Require the 18+ self-declaration only during new account creation (and one-time migration for legacy accounts missing an age declaration), not on every sign-in.
- Do not describe the self-declaration checkbox as age verification. It is an account-eligibility declaration only.
- Provide parents, guardians and young visitors a no-account route to report child-safety or privacy concerns through the published Reports & Grievance form.
- Before enabling under-18 accounts, assess DPDP Act section 9 and Rule 10, verifiable parental/guardian consent, child-well-being safeguards, account minimisation, profile visibility, moderation, withdrawal and deletion processes. Reassess before the scheduled 13 May 2027 commencement of the main DPDP processing and child-data provisions.
- Remember that public browsing can still generate technical data such as IP addresses, request logs, device/browser information and security signals through hosting, CDN and abuse-prevention providers. Review these flows even when visitors are not logged in.


## Reports & Grievance form delivery

- The form on `/legal/grievance.html` uses FormSubmit.co to deliver submissions by email. It remains disabled while `contactEmail` is blank.
- Add the one monitored inbox to `legal/legal-config.js` under `contactEmail`. This is the only email address field in the project’s legal configuration.
- After adding the address, deploy the site and submit one test report. FormSubmit will send an activation email to that inbox; open it and activate the endpoint before accepting public reports. Check spam/junk folders.
- The email address is referenced by client-side configuration and may be discoverable by automated scrapers. FormSubmit documents an optional opaque/random endpoint after activation; if desired, use that endpoint in a later hardening pass so the raw address is not exposed in the form action.
- FormSubmit says its current archive retains submissions for 30 days. Email copies then follow the receiving mailbox provider's retention and backup practices. Review the provider's privacy terms and cross-border processing implications before sending sensitive complaints.
- The form intentionally has no file upload. Do not encourage people to submit passwords, government ID numbers, intimate images or unnecessary sensitive personal information.
- Keep the existing in-product Hangar report control available as an additional route; verify its private Firestore reports collection and moderation workflow independently.
- A form submission is not automatically a statutory acknowledgement. Monitor the inbox at least daily and provide the shorter response/action required for urgent categories under applicable law.
