(() => {
  const cfg = window.STRATOCRUX_LEGAL || {};
  const fields = { operator: cfg.operatorName, brand: cfg.tradingName, address: cfg.postalAddress, privacyEmail: cfg.privacyEmail, grievanceName: cfg.grievanceOfficerName, grievanceEmail: cfg.grievanceEmail, copyrightEmail: cfg.copyrightEmail, city: cfg.governingCity };
  const isPlaceholder = value => !value || String(value).includes('[REQUIRED:');
  document.querySelectorAll('[data-legal-field]').forEach(node => {
    const key = node.getAttribute('data-legal-field');
    const value = fields[key];
    if (value) node.textContent = value;
    if (node.matches('a[data-legal-email]')) {
      if (!isPlaceholder(value)) node.href = `mailto:${value}`;
      else { node.removeAttribute('href'); node.setAttribute('aria-disabled', 'true'); }
    }
  });
  const required = ['operatorName','postalAddress','privacyEmail','grievanceOfficerName','grievanceEmail','copyrightEmail','governingCity'];
  const incomplete = required.filter(key => isPlaceholder(cfg[key]));
  document.querySelectorAll('[data-legal-setup-warning]').forEach(node => {
    if (incomplete.length) {
      node.hidden = false;
      node.querySelector('[data-legal-missing]')?.replaceChildren(document.createTextNode(incomplete.join(', ')));
    } else node.hidden = true;
  });
})();
