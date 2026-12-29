// The filter over the cipher: "Look as" says whose key it is, and it can be dragged to read the rest.
(() => {
  const cipher = document.querySelector(".js-cipher");
  const look = document.querySelector(".js-look");
  if (!cipher || !look) return;

  const filter = cipher.querySelector(".js-filter");
  const says = look.querySelector(".js-says");
  const buttons = [...look.querySelectorAll("button")];
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const clear = filter.textContent;
  const noise = cipher.querySelector(".cipher__red").textContent;
  const views = {
    agent: {
      text: noise,
      says: "The agent wrote the request. All it can read back is ciphertext.",
    },
    you: {
      text: clear.replace("for server", "for owners"),
      says: "You sealed the value. An owner’s key can open it again.",
    },
    server: { text: clear, says: "The server’s own key opens the file." },
  };

  const home = () => {
    cipher.style.removeProperty("--x");
    cipher.style.removeProperty("--y");
  };

  const show = (who) => {
    cipher.dataset.who = who;
    filter.textContent = views[who].text;
    says.textContent = views[who].says;
    cipher.classList.remove("is-closed");
  };

  let closing;
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      window.clearTimeout(closing);
      home();
      if (still.matches) {
        show(button.value);
        return;
      }
      cipher.classList.add("is-closed");
      closing = window.setTimeout(() => show(button.value), 200);
    });
  });

  const follow = (event) => {
    const box = cipher.getBoundingClientRect();
    cipher.style.setProperty("--x", `${event.clientX - box.left}px`);
    cipher.style.setProperty("--y", `${event.clientY - box.top}px`);
  };
  cipher.addEventListener("pointerdown", (event) => {
    cipher.classList.add("is-held");
    cipher.setPointerCapture(event.pointerId);
    if (event.pointerType === "mouse") follow(event); // a finger may only be scrolling the page past
  });
  cipher.addEventListener("pointermove", (event) => {
    if (cipher.classList.contains("is-held")) follow(event);
  });
  cipher.addEventListener("pointerup", (event) => {
    cipher.classList.remove("is-held");
    follow(event);
  });
  cipher.addEventListener("pointercancel", () => {
    cipher.classList.remove("is-held");
    home();
  });
  window.addEventListener("resize", home);

  look.hidden = false;
})();

// Theme switch: light and dark pin the scheme, auto follows the system.
(() => {
  const root = document.documentElement;
  const radios = document.querySelectorAll('input[name="theme"]');
  if (!radios.length) return;
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  const metaDefaults = [...metas].map((m) => m.getAttribute("media"));
  const pinMetas = (value) => {
    metas.forEach((m, i) => {
      if (value === "auto") m.setAttribute("media", metaDefaults[i]);
      else m.setAttribute("media", metaDefaults[i].includes(value) ? "all" : "not all");
    });
  };
  const current = root.dataset.theme || "auto";
  pinMetas(current);
  radios.forEach((r) => {
    r.checked = r.value === current;
    r.addEventListener("change", () => {
      if (!r.checked) return;
      const value = r.value;
      if (value === "auto") delete root.dataset.theme;
      else root.dataset.theme = value;
      try {
        if (value === "auto") localStorage.removeItem("agedrop-theme");
        else localStorage.setItem("agedrop-theme", value);
      } catch {
        /* storage blocked: the choice lasts for this page view */
      }
      pinMetas(value);
    });
  });
})();
