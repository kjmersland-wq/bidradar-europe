(function () {
  try {
    var p = localStorage.getItem("theme") || "light";
    var d = p === "dark" || (p === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = d ? "dark" : "light";
  } catch (e) { document.documentElement.dataset.theme = "light"; }
})();
