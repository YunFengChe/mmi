(() => {
  const priceFormat = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });

  function setPrice(element, product) {
    if (typeof product.price !== "number") return;
    element.textContent = priceFormat.format(product.price / 100);
    if (product.compare_at_price > product.price) {
      const original = document.createElement("s");
      original.textContent = priceFormat.format(product.compare_at_price / 100);
      element.append(original);
    }
  }

  function watchImage(image, media) {
    function setState(available) {
      media.classList.toggle("is-image-ready", available);
      media.classList.toggle("is-image-missing", !available);
    }

    if (image.complete && image.currentSrc) {
      setState(image.naturalWidth > 0);
      return;
    }

    media.classList.remove("is-image-ready");
    image.addEventListener("load", () => setState(true), { once: true });
    image.addEventListener("error", () => setState(false), { once: true });
  }

  function addCardSpecs(card) {
    const specs = card.querySelector(".wh-product-specs");
    const tags = JSON.parse(card.dataset.productTags);
    const title = card.dataset.productTitle;
    const height = tags.find((tag) => /^\d{3}cm$/i.test(tag.trim()));
    const cup = tags.find((tag) => /^[a-z]+-cup$/i.test(tag.trim()));
    const material = title.match(/\b(hybrid\s+tpe|silicone|tpe)\b/i)?.[1];
    const bodyType = title.match(/\b(big booty|big boobs|tall\s*&?\s*slim|athletic|skinny|curvy|petite|slim|european)\b/i)?.[1];

    for (const value of new Set([height, material, cup, bodyType].filter(Boolean))) {
      const label = document.createElement("span");
      label.textContent = value;
      specs.append(label);
    }
  }

  function init() {
    const root = document.getElementById("mmi-warehouse-stock");
    if (!root || root.dataset.warehouseStockLoaded) return;
    root.dataset.warehouseStockLoaded = "true";

    const shopRoot = window.Shopify?.routes?.root || "/";
    const stockPath = "collections/in-stock-sex-dolls";
    const productCache = new Map();

    function getProduct(handle) {
      if (!productCache.has(handle)) {
        const url = `${shopRoot}products/${encodeURIComponent(handle)}.js`;
        const request = fetch(url, { headers: { Accept: "application/json" } }).then((response) => {
          if (!response.ok) throw new Error("Product unavailable");
          return response.json();
        });
        productCache.set(handle, request);
      }
      return productCache.get(handle);
    }

    async function loadWarehouse(container, region) {
      const url = new URL(`${shopRoot}${stockPath}/${region}-in-stock`, window.location.origin);
      url.searchParams.set("section_id", "warehouse-stock-cards");
      try {
        const response = await fetch(url, { headers: { Accept: "text/html" } });
        if (!response.ok) throw new Error("Warehouse collection unavailable");
        const html = new DOMParser().parseFromString(await response.text(), "text/html");
        const cards = html.querySelector(`[data-warehouse-cards="${region}"]`);
        if (!cards?.children.length) throw new Error("Missing warehouse product cards");

        for (const card of cards.querySelectorAll(".wh-product")) {
          addCardSpecs(card);
          const image = card.querySelector("img");
          if (image) watchImage(image, card.querySelector(".wh-product-media"));
        }

        container.replaceChildren(...cards.children);
      } catch (error) {
        const status = container.querySelector(".wh-products-status");
        if (status) status.textContent = "Products are temporarily unavailable. Please use the View All button below.";
        console.warn("Warehouse products could not be refreshed:", error);
      }
    }

    const warehouses = new Map();
    for (const region of ["us", "eu"]) {
      const container = root.querySelector(`#mmi-${region}-warehouse .wh-products`);
      if (container) warehouses.set(container, region);
    }

    if (warehouses.size && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          const region = warehouses.get(target);
          warehouses.delete(target);
          if (region) loadWarehouse(target, region);
        }
        if (!warehouses.size) observer.disconnect();
      }, { rootMargin: "200px 0px" });
      for (const container of warehouses.keys()) observer.observe(container);
    } else {
      for (const [container, region] of warehouses) loadWarehouse(container, region);
    }

    const heroImage = root.querySelector("#mmi-wh-hero-img");
    const heroArt = root.querySelector(".wh-hero-art");
    if (heroImage && heroArt) {
      getProduct("e-cup-159cm-tpe-sigafun-ada-sex-doll").then((product) => {
        const imageUrl = product.featured_image || product.images?.[0];
        if (!imageUrl) throw new Error("Hero image unavailable");
        heroImage.alt = product.title || heroImage.alt;
        watchImage(heroImage, heroArt);
        heroImage.src = imageUrl;
      }).catch(() => heroArt.classList.add("is-image-missing"));
    }

    for (const price of root.querySelectorAll("[data-table-price]")) {
      const handle = price.dataset.tablePrice;
      if (handle) getProduct(handle).then((product) => setPrice(price, product)).catch(() => {});
    }
  }

  init();
  document.addEventListener("shopify:section:load", init);
})();
