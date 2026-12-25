(function () {
  "use strict";
  var KEY = "stratocrux-theme";
  var valid = function (value) { return value === "dark" ? "dark" : "light"; };
  var initial = "light";
  try { initial = valid(window.localStorage.getItem(KEY) || "light"); } catch (_) {}
  document.documentElement.setAttribute("data-theme", initial);

  function updateBrandImages(theme) {
    document.querySelectorAll("img[src]").forEach(function (img) {
      var current = img.getAttribute("src");
      if (!current) return;
      if (!img.dataset.themeLightSrc) {
        var light = current.replace(/-dark(?=\.svg$)/, "");
        var file = light.split("/").pop();
        if (["stratocrux-symbol.svg", "stratocrux-aviation.svg", "stratocrux-data.svg", "stratocrux-wordmark.svg"].indexOf(file) === -1) return;
        img.dataset.themeLightSrc = light;
        img.dataset.themeDarkSrc = light.replace(/\.svg$/, "-dark.svg");
      }
      img.setAttribute("src", theme === "dark" ? img.dataset.themeDarkSrc : img.dataset.themeLightSrc);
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
