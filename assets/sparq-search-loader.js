(() => {
  const assets = document.getElementById("Sparq-Assets");
  if (!assets) return;

  const searchInput = 'input[name="q"]';
  const searchOpener = '[aria-controls="Search-Drawer"]';
  const intentEvents = ["pointerdown", "focusin", "input"];

  function loadSparq() {
    for (const event of intentEvents) {
      document.removeEventListener(event, onSearchIntent, true);
    }

    const loadedScripts = [];
    for (const source of assets.content.children) {
      if (source.tagName === "LINK") {
        document.head.append(source.cloneNode());
        continue;
      }

      // Recreate template scripts with ordered execution so the config is ready before the module mounts.
      const script = document.createElement("script");
      script.src = source.getAttribute("src");
      if (source.type) script.type = source.type;
      script.async = false;
      loadedScripts.push(new Promise((resolve) => {
        script.addEventListener("load", () => resolve(true), { once: true });
        script.addEventListener("error", () => resolve(false), { once: true });
      }));
      document.head.append(script);
    }

    Promise.all(loadedScripts).then((loaded) => {
      const input = document.activeElement;
      if (loaded.every(Boolean) && input?.matches(searchInput) && input.value.trim()) {
        // Preserve the query entered while Sparq was still downloading, including paste and mobile input.
        input.dispatchEvent(new Event("input"));
      }
    });
  }

  function onSearchIntent({ target }) {
    if (target instanceof Element && target.closest(`${searchInput}, ${searchOpener}`)) {
      loadSparq();
    }
  }

  if (document.querySelector("[data-sparq-results]") || document.activeElement?.matches(searchInput)) {
    loadSparq();
  } else {
    for (const event of intentEvents) {
      document.addEventListener(event, onSearchIntent, true);
    }
  }
})();
