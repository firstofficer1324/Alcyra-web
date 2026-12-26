(function () {
  "use strict";
  var KEY = "stratocrux-theme";
  var valid = function (value) { return value === "dark" ? "dark" : "light"; };
  var initial = "light";
  try { initial = valid(window.localStorage.getItem(KEY) || "light"); } catch (_) {}
  document.documentElement.setAttribute("data-theme", initial);

  function updateBrandImages(theme) {
    document.querySelectorAll("img.brand-logo, img[data-theme-logo]").forEach(function (img) {
      var current = img.getAttribute("src") || "";
      if (!current) return;
      var light = img.getAttribute("data-theme-light-src") || current.replace(/-dark(?=\.svg$)/, "");
      var dark = img.getAttribute("data-theme-dark-src") || light.replace(/\.svg$/, "-dark.svg");
      img.setAttribute("src", theme === "dark" ? dark : light);
      img.setAttribute("data-active-theme-logo", theme);
    });
  }

  function applyTheme(theme, persist) {
    theme = valid(theme);
    document.documentElement.setAttribute("data-theme", theme);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      var dark = theme === "dark";
      button.setAttribute("aria-pressed", dark ? "true" : "false");
      button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      var icon = button.querySelector(".theme-toggle-icon");
      var label = button.querySelector(".theme-toggle-label");
      if (icon) icon.textContent = dark ? "☼" : "◐";
      if (label) label.textContent = dark ? "Light mode" : "Dark mode";
    });
    updateBrandImages(theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0C1D33" : "#F7FAFC");
    if (persist) { try { window.localStorage.setItem(KEY, theme); } catch (_) {} }
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next, true);
      });
    });
    applyTheme(initial, false);
  });
})();
