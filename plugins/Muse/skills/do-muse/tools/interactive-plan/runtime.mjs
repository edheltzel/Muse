// @bun
import{mkdir as cf,readFile as lf,writeFile as ve}from"fs/promises";import{join as ga}from"path";import{copyFile as ad,cp as rd,mkdir as ed,readFile as Mi}from"fs/promises";import{join as us}from"path";var ri=Object.freeze([{filename:"space-grotesk-latin-500-normal.woff2",family:"Space Grotesk",weight:500,sha256:"1b1a8131d9edf975d9decee81e2f2bf504812f7a4f498e5500f28a613e22e64c",sha384:"Bg6xtBETlk4OH8G9p8JpunITXrv/s8tntKNJ32QbeDSgfNktSk6PphJamfR70b6a"},{filename:"space-grotesk-latin-600-normal.woff2",family:"Space Grotesk",weight:600,sha256:"685bbbf69fa616df1ef81847c85fc76be097ddfb3468ff2257be54511ab3130f",sha384:"UglM4y3uagIx+6rBW+5RRW5QEstMHpJATYPvjywetDYAySJDZkmPFZMMbhamYkPe"},{filename:"barlow-condensed-latin-400-normal.woff2",family:"Barlow Condensed",weight:400,sha256:"7fff1bb22e5773f0d1a55d3093068b6dac4539e8bb3ac23fb9f0a729df2c7bb4",sha384:"+sVjctU0J+mE/zRMCCrDKycD/c18b7mXUlPiMz9VprmzTUi1xwRDnAVhwzDI5e4k"},{filename:"barlow-condensed-latin-500-normal.woff2",family:"Barlow Condensed",weight:500,sha256:"460f141ec8f6c9a1516bfd2bd9fe71656246d7a9d04a0955faf53158d8970c4c",sha384:"iVQMJ2wPzlVYAg3U3zOHcVY+OxYs/X/HaFWAFou8YCkD7CSeOyHm41QKEr4FwtOf"}]),dd="11.16.0",Na=`https://cdn.jsdelivr.net/npm/mermaid@${dd}/dist/mermaid.min.js`;var Sa="T/0lMUdJpd2S1ZHtRiofG3htU3xPCrFVeAQ1UUE2TJwlEJSV5NUwn30kP28n238E",Rs=us(import.meta.dir,"assets"),md="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";async function $a(s){return(await Promise.all(ri.map(async(i)=>{let a=s?`data:font/woff2;base64,${(await Mi(us(Rs,i.filename))).toString("base64")}`:`/assets/${i.filename}`;return`@font-face { font-family: "${i.family}"; font-style: normal; font-display: swap; font-weight: ${i.weight}; src: url("${a}") format("woff2"); unicode-range: ${md}; }`}))).join(`
`)}async function Ea(){let s=JSON.parse(await Mi(us(Rs,"notices","manifest.json"),"utf8")),i=new Set(ri.map((e)=>e.filename)),a=new Map;for(let e of s.assets){if(!i.has(e.asset))continue;let d=`${e.package}\x00${e.version}\x00${e.notice}`,m=a.get(d);if(m)m.assets.push(e.asset);else a.set(d,{package:e.package,version:e.version,assets:[e.asset],notice:e.notice});i.delete(e.asset)}if(i.size>0)throw Error(`Missing font notice metadata for: ${[...i].join(", ")}`);return Promise.all([...a.values()].map(async({notice:e,...d})=>({...d,text:await Mi(us(Rs,e),"utf8")})))}async function Ia(s){let i=us(s,"assets");await ed(i,{recursive:!0}),await Promise.all([...ri.map((a)=>ad(us(Rs,a.filename),us(i,a.filename))),rd(us(Rs,"notices"),us(i,"notices"),{recursive:!0})])}function Da(s){return ri.some((i)=>i.filename===s)}var ka=`
(() => {
  const root = document.documentElement;
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const themeToggleLabel = document.querySelector("[data-theme-toggle-label]");

  const setTheme = (theme) => {
    root.dataset.theme = theme;
    themeToggle?.setAttribute("aria-pressed", String(theme === "dark"));
    if (themeToggleLabel) themeToggleLabel.textContent = theme === "dark" ? "Dark" : "Light";
    try {
      localStorage.setItem("ve-ip-theme", theme);
    } catch {}
  };

  const storedTheme = (() => {
    try {
      return localStorage.getItem("ve-ip-theme");
    } catch {
      return null;
    }
  })();
  setTheme(storedTheme || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  themeToggle?.addEventListener("click", () => {
    setTheme(root.dataset.theme === "dark" ? "light" : "dark");
    renderMermaid();
  });

  const explorer = document.querySelector("[data-component-explorer]");
  if (explorer) {
    const search = explorer.querySelector("[data-component-search]");
    const filters = Array.from(explorer.querySelectorAll("[data-component-filter]"));
    const results = explorer.querySelector("[data-component-results]");
    const blocks = Array.from(document.querySelectorAll(".ve-ip-block[data-component-category]"));
    const canonicalCount = Number(explorer.getAttribute("data-component-canonical-count")) || 0;
    let activeCategory = "";

    const applyComponentFilters = () => {
      const query = search?.value.trim().toLowerCase() || "";
      let visibleCount = 0;
      const visibleTypes = new Set();
      blocks.forEach((block) => {
        const category = block.getAttribute("data-component-category") || "";
        const searchableText = (block.getAttribute("data-component-search-text") || "").toLowerCase();
        const visible = (!activeCategory || category === activeCategory) && (!query || searchableText.includes(query));
        block.hidden = !visible;
        const navLink = Array.from(document.querySelectorAll(".ve-ip-nav a")).find((link) => link.getAttribute("href") === "#" + block.id);
        if (navLink) navLink.hidden = !visible;
        if (visible) {
          visibleCount += 1;
          visibleTypes.add(block.getAttribute("data-block-type") || "");
        }
      });
      if (results) results.textContent = visibleCount + (visibleCount === 1 ? " example" : " examples") + " \xB7 " + visibleTypes.size + " unique of canonical " + canonicalCount;
    };

    search?.addEventListener("input", applyComponentFilters);
    filters.forEach((button) => {
      button.addEventListener("click", () => {
        activeCategory = button.getAttribute("data-component-filter") || "";
        filters.forEach((candidate) => candidate.setAttribute("aria-pressed", String(candidate === button)));
        applyComponentFilters();
      });
    });
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      if (event.key !== "/" || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      event.preventDefault();
      search?.focus();
    });
    applyComponentFilters();
  }

  document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const copyButton = target.closest("[data-copy-mdx]");
    if (!copyButton) return;
    const source = copyButton.closest(".ve-ip-source")?.querySelector("[data-mdx-source]")?.textContent || "";
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source);
      copyButton.textContent = "Copied";
      copyButton.setAttribute("data-copy-state", "copied");
      window.setTimeout(() => {
        copyButton.textContent = "Copy MDX";
        copyButton.removeAttribute("data-copy-state");
      }, 1600);
    } catch {
      copyButton.textContent = "Copy failed";
    }
  });

  const mermaidTheme = (theme) => {
    const palettes = {
      light: {
        primary: "#f0f3f4",
        text: "#1e2029",
        border: "#8a69f7",
        line: "#0ad6ff",
        secondary: "#fb5bb6",
        tertiary: "#e2e6e8",
      },
      "light-alt": {
        primary: "#FDE8E2",
        text: "#111827",
        border: "#111827",
        line: "#111827",
        secondary: "#FDE8E2",
        tertiary: "#FFFFFF",
      },
      dark: {
        primary: "#212337",
        text: "#ebfafa",
        border: "#37f499",
        line: "#04d1f9",
        secondary: "#a48cf2",
        tertiary: "#323449",
      },
      darker: {
        primary: "#171928",
        text: "#d8e6e6",
        border: "#2dcc82",
        line: "#0396b3",
        secondary: "#8b75d9",
        tertiary: "#252738",
      },
    };
    const palette = palettes[theme] || palettes.light;
    return {
      theme: "base",
      securityLevel: "strict",
      startOnLoad: false,
      themeVariables: {
        fontFamily: "Barlow Condensed, ui-sans-serif, system-ui, sans-serif",
        primaryColor: palette.primary,
        primaryTextColor: palette.text,
        primaryBorderColor: palette.border,
        lineColor: palette.line,
        secondaryColor: palette.secondary,
        tertiaryColor: palette.tertiary,
        edgeLabelBackground: palette.tertiary,
      },
    };
  };

  let mermaidRenderVersion = 0;
  let renderedMermaidTheme = null;
  let mermaidRenderQueue = null;
  const renderMermaid = () => {
    const version = ++mermaidRenderVersion;
    const theme = root.dataset.theme === "dark" ? "dark" : "light";
    const run = async () => {
      if (version !== mermaidRenderVersion || theme === renderedMermaidTheme) return;
      const mermaid = window.mermaid;
      if (!mermaid) {
        document.querySelectorAll(".mermaid-wrap").forEach((wrap) => {
          wrap.setAttribute("data-render-state", "missing-runtime");
        });
        return;
      }

      mermaid.initialize(mermaidTheme(theme));
      const wraps = Array.from(document.querySelectorAll(".mermaid-wrap"));
      for (const wrap of wraps) {
        if (version !== mermaidRenderVersion) return;
        const source = wrap.querySelector(".mermaid-source")?.textContent?.trim();
        const canvas = wrap.querySelector(".mermaid-canvas");
        if (!source || !canvas) continue;
        try {
          const id = wrap.getAttribute("data-mermaid-render-id");
          if (!id) continue;
          const rendered = await mermaid.render(id, source);
          if (version !== mermaidRenderVersion) return;
          canvas.innerHTML = rendered.svg;
          wrap.setAttribute("data-render-state", "rendered");
        } catch (error) {
          if (version !== mermaidRenderVersion) return;
          const message = document.createElement("pre");
          message.className = "mermaid-error";
          message.textContent = String(error?.message || error);
          canvas.replaceChildren(message);
          wrap.setAttribute("data-render-state", "error");
        }
      }
      renderedMermaidTheme = theme;
    };

    mermaidRenderQueue = mermaidRenderQueue ? mermaidRenderQueue.then(run, run) : run();
    return mermaidRenderQueue;
  };

  const diagramState = new WeakMap();
  const stateFor = (wrap) => {
    if (!diagramState.has(wrap)) diagramState.set(wrap, { scale: 1, x: 0, y: 0 });
    return diagramState.get(wrap);
  };
  const applyTransform = (wrap) => {
    const state = stateFor(wrap);
    const canvas = wrap.querySelector(".mermaid-canvas");
    if (canvas) canvas.style.transform = "translate(" + state.x + "px, " + state.y + "px) scale(" + state.scale + ")";
    const reset = wrap.querySelector('[data-zoom="reset"]');
    if (reset) reset.textContent = Math.round(state.scale * 100) + "%";
  };
  const zoom = (wrap, factor) => {
    const state = stateFor(wrap);
    state.scale = Math.min(2.6, Math.max(0.5, state.scale * factor));
    applyTransform(wrap);
  };

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const wrap = target.closest(".mermaid-wrap");
    if (!wrap) return;
    if (target.closest('[data-zoom="out"]')) zoom(wrap, 0.88);
    if (target.closest('[data-zoom="in"]')) zoom(wrap, 1.14);
    if (target.closest('[data-zoom="reset"]')) {
      diagramState.set(wrap, { scale: 1, x: 0, y: 0 });
      applyTransform(wrap);
    }
    if (target.closest("[data-expand]")) {
      const renderedSvg = wrap.querySelector(".mermaid-canvas svg")?.outerHTML;
      let content = renderedSvg;
      if (!content) {
        const source = wrap.querySelector(".mermaid-source")?.textContent || "";
        content = "<pre style='white-space:pre-wrap;color:#f1f3f5'>" + source.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") + "</pre>";
      }
      const popup = window.open("", "_blank");
      popup?.document.write("<!doctype html><title>Muse diagram</title><body style='margin:0;background:#101418;display:grid;place-items:center;min-height:100vh;padding:32px'>" + content + "</body>");
      popup?.document.close();
    }
  });

  document.querySelectorAll(".mermaid-wrap").forEach((wrap) => {
    const viewport = wrap.querySelector(".mermaid-viewport");
    if (!viewport) return;
    let drag = null;
    viewport.addEventListener("keydown", (event) => {
      const target = event.target;
      if (
        event.altKey
        || event.ctrlKey
        || event.metaKey
        || event.shiftKey
        || (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)))
      ) return;
      const state = stateFor(wrap);
      switch (event.key) {
        case "ArrowLeft":
          state.x += 40;
          break;
        case "ArrowRight":
          state.x -= 40;
          break;
        case "ArrowUp":
          state.y += 40;
          break;
        case "ArrowDown":
          state.y -= 40;
          break;
        default:
          return;
      }
      event.preventDefault();
      applyTransform(wrap);
    });
    viewport.addEventListener("wheel", (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoom(wrap, event.deltaY > 0 ? 0.9 : 1.1);
    }, { passive: false });
    viewport.addEventListener("pointerdown", (event) => {
      drag = { x: event.clientX, y: event.clientY, start: { ...stateFor(wrap) } };
      viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const state = stateFor(wrap);
      state.x = drag.start.x + event.clientX - drag.x;
      state.y = drag.start.y + event.clientY - drag.y;
      applyTransform(wrap);
    });
    viewport.addEventListener("pointerup", () => { drag = null; });
    applyTransform(wrap);
  });

  renderMermaid();
})();`;var Ga=`
(() => {
  const root = document.documentElement;
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const themeToggleLabel = document.querySelector("[data-theme-toggle-label]");

  const setTheme = (theme) => {
    root.dataset.theme = theme;
    themeToggle?.setAttribute("aria-pressed", String(theme === "dark"));
    if (themeToggleLabel) themeToggleLabel.textContent = theme === "dark" ? "Dark" : "Light";
    try {
      localStorage.setItem("ve-ip-theme", theme);
    } catch {}
  };

  const storedTheme = (() => {
    try {
      return localStorage.getItem("ve-ip-theme");
    } catch {
      return null;
    }
  })();
  setTheme(storedTheme || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  themeToggle?.addEventListener("click", () => {
    setTheme(root.dataset.theme === "dark" ? "light" : "dark");
    renderMermaid();
  });

  const explorer = document.querySelector("[data-component-explorer]");
  if (explorer) {
    const search = explorer.querySelector("[data-component-search]");
    const filters = Array.from(explorer.querySelectorAll("[data-component-filter]"));
    const results = explorer.querySelector("[data-component-results]");
    const blocks = Array.from(document.querySelectorAll(".ve-ip-block[data-component-category]"));
    const canonicalCount = Number(explorer.getAttribute("data-component-canonical-count")) || 0;
    let activeCategory = "";

    const applyComponentFilters = () => {
      const query = search?.value.trim().toLowerCase() || "";
      let visibleCount = 0;
      const visibleTypes = new Set();
      blocks.forEach((block) => {
        const category = block.getAttribute("data-component-category") || "";
        const searchableText = (block.getAttribute("data-component-search-text") || "").toLowerCase();
        const visible = (!activeCategory || category === activeCategory) && (!query || searchableText.includes(query));
        block.hidden = !visible;
        const navLink = Array.from(document.querySelectorAll(".ve-ip-nav a")).find((link) => link.getAttribute("href") === "#" + block.id);
        if (navLink) navLink.hidden = !visible;
        if (visible) {
          visibleCount += 1;
          visibleTypes.add(block.getAttribute("data-block-type") || "");
        }
      });
      if (results) results.textContent = visibleCount + (visibleCount === 1 ? " example" : " examples") + " \xB7 " + visibleTypes.size + " unique of canonical " + canonicalCount;
    };

    search?.addEventListener("input", applyComponentFilters);
    filters.forEach((button) => {
      button.addEventListener("click", () => {
        activeCategory = button.getAttribute("data-component-filter") || "";
        filters.forEach((candidate) => candidate.setAttribute("aria-pressed", String(candidate === button)));
        applyComponentFilters();
      });
    });
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      if (event.key !== "/" || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      event.preventDefault();
      search?.focus();
    });
    applyComponentFilters();
  }

  document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const copyButton = target.closest("[data-copy-mdx]");
    if (!copyButton) return;
    const source = copyButton.closest(".ve-ip-source")?.querySelector("[data-mdx-source]")?.textContent || "";
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source);
      copyButton.textContent = "Copied";
      copyButton.setAttribute("data-copy-state", "copied");
      window.setTimeout(() => {
        copyButton.textContent = "Copy MDX";
        copyButton.removeAttribute("data-copy-state");
      }, 1600);
    } catch {
      copyButton.textContent = "Copy failed";
    }
  });

  const mermaidTheme = (theme) => {
    const palettes = {
      light: {
        primary: "#f0f3f4",
        text: "#1e2029",
        border: "#8a69f7",
        line: "#0ad6ff",
        secondary: "#fb5bb6",
        tertiary: "#e2e6e8",
      },
      "light-alt": {
        primary: "#FDE8E2",
        text: "#111827",
        border: "#111827",
        line: "#111827",
        secondary: "#FDE8E2",
        tertiary: "#FFFFFF",
      },
      dark: {
        primary: "#212337",
        text: "#ebfafa",
        border: "#37f499",
        line: "#04d1f9",
        secondary: "#a48cf2",
        tertiary: "#323449",
      },
      darker: {
        primary: "#171928",
        text: "#d8e6e6",
        border: "#2dcc82",
        line: "#0396b3",
        secondary: "#8b75d9",
        tertiary: "#252738",
      },
    };
    const palette = palettes[theme] || palettes.light;
    return {
      theme: "base",
      securityLevel: "strict",
      startOnLoad: false,
      themeVariables: {
        fontFamily: "Barlow Condensed, ui-sans-serif, system-ui, sans-serif",
        primaryColor: palette.primary,
        primaryTextColor: palette.text,
        primaryBorderColor: palette.border,
        lineColor: palette.line,
        secondaryColor: palette.secondary,
        tertiaryColor: palette.tertiary,
        edgeLabelBackground: palette.tertiary,
      },
    };
  };

  let mermaidRenderVersion = 0;
  let renderedMermaidTheme = null;
  let mermaidRenderQueue = null;
  const renderMermaid = () => {
    const version = ++mermaidRenderVersion;
    const theme = root.dataset.theme === "dark" ? "dark" : "light";
    const run = async () => {
      if (version !== mermaidRenderVersion || theme === renderedMermaidTheme) return;
      const mermaid = window.mermaid;
      if (!mermaid) {
        document.querySelectorAll(".mermaid-wrap").forEach((wrap) => {
          wrap.setAttribute("data-render-state", "missing-runtime");
        });
        return;
      }

      mermaid.initialize(mermaidTheme(theme));
      const wraps = Array.from(document.querySelectorAll(".mermaid-wrap"));
      for (const wrap of wraps) {
        if (version !== mermaidRenderVersion) return;
        const source = wrap.querySelector(".mermaid-source")?.textContent?.trim();
        const canvas = wrap.querySelector(".mermaid-canvas");
        if (!source || !canvas) continue;
        try {
          const id = wrap.getAttribute("data-mermaid-render-id");
          if (!id) continue;
          const rendered = await mermaid.render(id, source);
          if (version !== mermaidRenderVersion) return;
          canvas.innerHTML = rendered.svg;
          wrap.setAttribute("data-render-state", "rendered");
        } catch (error) {
          if (version !== mermaidRenderVersion) return;
          const message = document.createElement("pre");
          message.className = "mermaid-error";
          message.textContent = String(error?.message || error);
          canvas.replaceChildren(message);
          wrap.setAttribute("data-render-state", "error");
        }
      }
      renderedMermaidTheme = theme;
    };

    mermaidRenderQueue = mermaidRenderQueue ? mermaidRenderQueue.then(run, run) : run();
    return mermaidRenderQueue;
  };

  const diagramState = new WeakMap();
  const stateFor = (wrap) => {
    if (!diagramState.has(wrap)) diagramState.set(wrap, { scale: 1, x: 0, y: 0 });
    return diagramState.get(wrap);
  };
  const applyTransform = (wrap) => {
    const state = stateFor(wrap);
    const canvas = wrap.querySelector(".mermaid-canvas");
    if (canvas) canvas.style.transform = "translate(" + state.x + "px, " + state.y + "px) scale(" + state.scale + ")";
    const reset = wrap.querySelector('[data-zoom="reset"]');
    if (reset) reset.textContent = Math.round(state.scale * 100) + "%";
  };
  const zoom = (wrap, factor) => {
    const state = stateFor(wrap);
    state.scale = Math.min(2.6, Math.max(0.5, state.scale * factor));
    applyTransform(wrap);
  };

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const wrap = target.closest(".mermaid-wrap");
    if (!wrap) return;
    if (target.closest('[data-zoom="out"]')) zoom(wrap, 0.88);
    if (target.closest('[data-zoom="in"]')) zoom(wrap, 1.14);
    if (target.closest('[data-zoom="reset"]')) {
      diagramState.set(wrap, { scale: 1, x: 0, y: 0 });
      applyTransform(wrap);
    }
    if (target.closest("[data-expand]")) {
      const renderedSvg = wrap.querySelector(".mermaid-canvas svg")?.outerHTML;
      let content = renderedSvg;
      if (!content) {
        const source = wrap.querySelector(".mermaid-source")?.textContent || "";
        content = "<pre style='white-space:pre-wrap;color:#f1f3f5'>" + source.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") + "</pre>";
      }
      const popup = window.open("", "_blank");
      popup?.document.write("<!doctype html><title>Muse diagram</title><body style='margin:0;background:#101418;display:grid;place-items:center;min-height:100vh;padding:32px'>" + content + "</body>");
      popup?.document.close();
    }
  });

  document.querySelectorAll(".mermaid-wrap").forEach((wrap) => {
    const viewport = wrap.querySelector(".mermaid-viewport");
    if (!viewport) return;
    let drag = null;
    viewport.addEventListener("keydown", (event) => {
      const target = event.target;
      if (
        event.altKey
        || event.ctrlKey
        || event.metaKey
        || event.shiftKey
        || (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)))
      ) return;
      const state = stateFor(wrap);
      switch (event.key) {
        case "ArrowLeft":
          state.x += 40;
          break;
        case "ArrowRight":
          state.x -= 40;
          break;
        case "ArrowUp":
          state.y += 40;
          break;
        case "ArrowDown":
          state.y -= 40;
          break;
        default:
          return;
      }
      event.preventDefault();
      applyTransform(wrap);
    });
    viewport.addEventListener("wheel", (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoom(wrap, event.deltaY > 0 ? 0.9 : 1.1);
    }, { passive: false });
    viewport.addEventListener("pointerdown", (event) => {
      drag = { x: event.clientX, y: event.clientY, start: { ...stateFor(wrap) } };
      viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const state = stateFor(wrap);
      state.x = drag.start.x + event.clientX - drag.x;
      state.y = drag.start.y + event.clientY - drag.y;
      applyTransform(wrap);
    });
    viewport.addEventListener("pointerup", () => { drag = null; });
    applyTransform(wrap);
  });

  renderMermaid();
})();`+`
(() => {
  const getJson = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(await response.text());
    return {
      value: await response.json(),
      generation: response.headers.get("x-muse-review-generation"),
    };
  };
  const postJson = async (url, body, idempotencyKey) => {
    const headers = { "Content-Type": "application/json" };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  };

  let committedState;
  let committedComments = [];
  let hydrationPromise;
  const operationStates = new Map();
  let persistenceQueue = Promise.resolve();

  const messageFor = (error) => error instanceof Error ? error.message : String(error);
  const feedbackFor = (key) => document.querySelector('[data-persistence-key="' + CSS.escape(key) + '"]');
  const renderFeedback = (key, feedback = feedbackFor(key)) => {
    if (!feedback) return;
    const operation = operationStates.get(key);
    feedback.dataset.persistenceState = operation?.status || "saved";
    const text = feedback.querySelector("[data-persistence-message]");
    if (text) text.textContent = operation?.message || "Saved";
    const button = feedback.querySelector("[data-persistence-retry]");
    if (button) button.hidden = !operation?.retry;
  };
  const setFeedback = (key, state, message, retry) => {
    if (state === "saved") operationStates.delete(key);
    else operationStates.set(key, { status: state, message, retry });
    renderFeedback(key);
  };
  const formatStatus = (status) => String(status || "draft")
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? value : date.toLocaleString();
  };

  const showApprovalReceipt = (state, handoff) => {
    const receipt = document.querySelector("[data-approval-receipt]");
    if (!receipt) return;
    if (state.status !== "approved") {
      receipt.hidden = true;
      return;
    }
    receipt.hidden = false;
    const summary = receipt.querySelector("[data-approval-receipt-summary]");
    if (summary) {
      summary.textContent = "Approved by " + state.reviewer + " on " + formatDate(state.approvedAt) + ".";
    }
    const technical = receipt.querySelector("[data-approval-technical-json]");
    if (technical) {
      technical.textContent = JSON.stringify(handoff || {
        status: state.status,
        reviewer: state.reviewer,
        approvedAt: state.approvedAt,
        approvalDigest: state.approvalDigest,
      }, null, 2);
    }
  };

  const refreshApprovalReadiness = () => {
    const output = document.querySelector("[data-approval-readiness]");
    const approve = document.querySelector("[data-approve-plan]");
    if (!output || !approve || !committedState) return;
    const requiredQuestions = Array.from(document.querySelectorAll('[data-plan-questions] [data-readiness-policy="required"] input[name]'));
    const missingQuestions = requiredQuestions.filter((input) => {
      const answer = committedState.answers[input.name];
      return Array.isArray(answer)
        ? !answer.some((item) => item.trim().length > 0)
        : typeof answer !== "string" || answer.trim().length === 0;
    });
    const requiredChecks = Array.from(document.querySelectorAll('[data-plan-checklist] [data-readiness-policy="required"] [data-checklist-id]'));
    const missingChecks = requiredChecks.filter((input) => committedState.checklist[input.dataset.checklistId] !== true);
    const missing = missingQuestions.length + missingChecks.length;
    const blockers = committedState.unresolvedCommentIds.length;
    let pending = 0;
    let failed = 0;
    for (const operation of operationStates.values()) {
      if (operation.status === "pending") pending += 1;
      if (operation.status === "failed") failed += 1;
    }
    const approved = committedState.status === "approved";
    const ready = !approved && missing === 0 && blockers === 0 && pending === 0 && failed === 0;
    output.dataset.ready = String(ready);
    if (approved) {
      output.textContent = "Approved. Mark the plan for revision or change a saved value before approving again.";
    } else if (ready) {
      output.textContent = "Ready to approve: all " + (requiredQuestions.length + requiredChecks.length) + " required values are saved and no blocking comments remain.";
    } else {
      const reasons = [];
      if (missing) reasons.push(missing + " required value" + (missing === 1 ? "" : "s") + " missing");
      if (blockers) reasons.push(blockers + " unresolved blocking comment" + (blockers === 1 ? "" : "s"));
      if (pending) reasons.push(pending + " save" + (pending === 1 ? "" : "s") + " pending");
      if (failed) reasons.push(failed + " failed operation" + (failed === 1 ? "" : "s") + " awaiting retry");
      output.textContent = "Not ready: " + reasons.join("; ") + ".";
    }
    approve.disabled = document.body.dataset.reviewAuthority !== "ready" || !ready;
  };

  const syncControlAvailability = () => {
    const authoritative = document.body.dataset.reviewAuthority === "ready";
    document.querySelectorAll("[data-review-control]").forEach((control) => {
      const operation = operationStates.get(control.dataset.operationKey);
      control.disabled = !authoritative || operation?.status === "pending";
    });
    refreshApprovalReadiness();
  };

  const renderComments = (comments) => {
    const container = document.querySelector("[data-review-comments]");
    if (!container) return;
    container.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = "Review comments";
    container.append(heading);
    if (comments.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "No review comments.";
      container.append(empty);
      return;
    }
    const list = document.createElement("ul");
    const template = document.querySelector("[data-persistence-template]");
    for (const comment of comments) {
      const item = document.createElement("li");
      const body = document.createElement("span");
      body.textContent = comment.body + " \u2014 " + (comment.status === "open" ? "Blocking" : "Resolved");
      item.append(body);
      if (comment.status === "open") {
        const key = "resolve:" + comment.id;
        const resolve = document.createElement("button");
        resolve.type = "button";
        resolve.dataset.resolveComment = comment.id;
        resolve.dataset.operationKey = key;
        resolve.dataset.reviewControl = "";
        resolve.textContent = "Resolve";
        item.append(" ", resolve);
        const feedback = template?.content.firstElementChild?.cloneNode(true);
        if (feedback instanceof HTMLElement) {
          feedback.dataset.persistenceKey = key;
          item.append(" ", feedback);
          renderFeedback(key, feedback);
        }
      }
      list.append(item);
    }
    container.append(list);
  };

  const formatSyncDetail = (state) => {
    const blockers = state.unresolvedCommentIds.length;
    return formatStatus(state.status) + " \xB7 " + blockers + " unresolved blocking comment" + (blockers === 1 ? "" : "s");
  };

  const applyServerTruth = (state, comments, handoff) => {
    const commentsChanged = comments !== committedComments;
    committedState = state;
    committedComments = comments;
    document.body.dataset.reviewStatus = state.status;
    document.querySelectorAll("[data-plan-questions] input[name]").forEach((input) => {
      const answer = state.answers[input.name];
      input.value = Array.isArray(answer) ? answer.join(", ") : answer || "";
    });
    document.querySelectorAll("[data-checklist-id]").forEach((input) => {
      input.checked = state.checklist[input.dataset.checklistId] === true;
    });
    const status = document.querySelector("[data-review-status-label]");
    if (status) status.textContent = formatStatus(state.status);
    const reviewer = document.querySelector("[data-review-reviewer]");
    if (reviewer) {
      reviewer.hidden = !state.reviewer;
      const value = reviewer.querySelector("strong");
      if (value) value.textContent = state.reviewer || "";
    }
    const approvedAt = document.querySelector("[data-review-approved-at]");
    if (approvedAt) {
      approvedAt.hidden = !state.approvedAt;
      const value = approvedAt.querySelector("strong");
      if (value) value.textContent = formatDate(state.approvedAt);
    }
    const syncDetail = document.querySelector("[data-review-sync-detail]");
    if (syncDetail) syncDetail.textContent = formatSyncDetail(state);
    if (commentsChanged) renderComments(comments);
    showApprovalReceipt(state, handoff);
    syncControlAvailability();
  };

  const fetchServerTruth = async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const [state, comments] = await Promise.all([
        getJson("/plan-state.json"),
        getJson("/comments.json"),
      ]);
      if (state.generation && state.generation === comments.generation) {
        return { state: state.value, comments: comments.value };
      }
    }
    throw new Error("Review state and comments changed while loading. Retry.");
  };

  const applyCoherentServerTruth = async () => {
    const truth = await fetchServerTruth();
    applyServerTruth(truth.state, truth.comments);
  };

  const updateSyncNotice = (state, title, detail, retry) => {
    document.body.dataset.reviewAuthority = state;
    const sync = document.querySelector("[data-review-sync]");
    if (sync) {
      const heading = sync.querySelector("[data-review-sync-title]");
      const description = sync.querySelector("[data-review-sync-detail]");
      const button = sync.querySelector("[data-review-retry]");
      if (heading) heading.textContent = title;
      if (description) description.textContent = detail;
      if (button) button.hidden = !retry;
    }
    syncControlAvailability();
  };

  const hydrateReviewState = async () => {
    if (hydrationPromise) return hydrationPromise;
    updateSyncNotice("loading", "Loading saved review\u2026", "Review controls unlock after server state and comments load.", false);
    hydrationPromise = (async () => {
      try {
        const truth = await fetchServerTruth();
        applyServerTruth(truth.state, truth.comments);
        operationStates.clear();
        document.querySelectorAll("[data-persistence-key]").forEach((feedback) => {
          renderFeedback(feedback.dataset.persistenceKey, feedback);
        });
        updateSyncNotice(
          "ready",
          "Review synced",
          formatSyncDetail(truth.state),
          false,
        );
      } catch (error) {
        updateSyncNotice("failed", "Review state unavailable", messageFor(error), true);
      }
    })().finally(() => {
      hydrationPromise = undefined;
    });
    return hydrationPromise;
  };

  const reconcileServerTruth = async () => {
    try {
      const truth = await fetchServerTruth();
      applyServerTruth(truth.state, truth.comments);
      return true;
    } catch {
      if (committedState) applyServerTruth(committedState, committedComments);
      return false;
    }
  };

  const runPersistenceOperation = (operation) => {
    if (operationStates.get(operation.key)?.status === "pending") return persistenceQueue;
    setFeedback(operation.key, "pending", "Saving\u2026", undefined);
    syncControlAvailability();
    const execution = persistenceQueue.then(async () => {
      try {
        const result = await operation.write();
        await operation.apply(result);
        setFeedback(operation.key, "saved", "Saved", undefined);
      } catch (error) {
        const reconciled = await reconcileServerTruth();
        if (reconciled && operation.matchesCommitted()) {
          setFeedback(operation.key, "saved", "Saved", undefined);
        } else {
          const retry = () => runPersistenceOperation(operation);
          setFeedback(operation.key, "failed", "Save failed; saved value restored. " + messageFor(error), retry);
        }
      } finally {
        syncControlAvailability();
      }
    });
    persistenceQueue = execution;
    return execution;
  };

  const ownedTabset = (tab) => {
    const tablist = tab.parentElement;
    const group = tablist?.parentElement;
    if (!tablist?.matches('[role="tablist"]') || !group?.matches(".ve-ip-tabs")) return null;
    const tabs = Array.from(tablist.children).filter((item) => item.matches('[role="tab"][data-tab-target]'));
    const panels = Array.from(group.children).filter((item) => item.matches('[role="tabpanel"]'));
    return tabs.includes(tab) ? { group, panels, tablist, tabs } : null;
  };
  const activateTab = (tab, moveFocus = false) => {
    const owner = ownedTabset(tab);
    const id = tab.getAttribute("data-tab-target");
    const matchingPanels = owner?.panels.filter((panel) => panel.id === id) || [];
    const matchingTabs = owner?.tabs.filter((button) => button.getAttribute("data-tab-target") === id) || [];
    if (!owner || !id || matchingPanels.length !== 1 || matchingTabs.length !== 1) return false;
    owner.panels.forEach((panel) => { panel.hidden = panel.id !== id; });
    owner.tabs.forEach((button) => {
      const active = button === tab;
      button.setAttribute("aria-selected", String(active));
      button.setAttribute("tabindex", active ? "0" : "-1");
    });
    if (moveFocus) tab.focus();
    return true;
  };
  const pointerFocus = new WeakMap();

  document.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const tab = target.closest('[role="tab"][data-tab-target]');
    if (tab && document.activeElement instanceof HTMLElement) {
      pointerFocus.set(tab, document.activeElement);
    }
  });

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLElement)
      || !target.matches('[role="tab"][data-tab-target]')
      || event.altKey
      || event.ctrlKey
      || event.metaKey
      || event.shiftKey
    ) return;
    const owner = ownedTabset(target);
    if (!owner) return;
    const currentIndex = owner.tabs.indexOf(target);
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % owner.tabs.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + owner.tabs.length) % owner.tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = owner.tabs.length - 1;
    if (nextIndex === undefined || !activateTab(owner.tabs[nextIndex], true)) return;
    event.preventDefault();
  });

  document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const tab = target.closest('[role="tab"][data-tab-target]');
    if (tab) {
      const activated = activateTab(tab);
      const previousFocus = pointerFocus.get(tab);
      pointerFocus.delete(tab);
      if (!activated && previousFocus instanceof HTMLElement) previousFocus.focus();
    }

    const hydrationRetry = target.closest("[data-review-retry]");
    if (hydrationRetry) {
      await hydrateReviewState();
      return;
    }

    const persistenceRetry = target.closest("[data-persistence-retry]");
    if (persistenceRetry) {
      const feedback = persistenceRetry.closest("[data-persistence-key]");
      const retry = feedback && operationStates.get(feedback.dataset.persistenceKey)?.retry;
      if (retry) await retry();
      return;
    }

    const commentAnchor = target.closest("[data-comment-anchor]");
    if (commentAnchor) {
      const blockId = commentAnchor.getAttribute("data-comment-anchor");
      const body = prompt("Comment for this section:");
      if (blockId && body?.trim()) {
        const id = "c-" + crypto.randomUUID();
        const operation = {
          key: "comment:" + blockId,
          write: () => postJson("/api/comments", { id, blockId, anchor: blockId, body }, id),
          apply: async () => {
            const truth = await fetchServerTruth();
            applyServerTruth(truth.state, truth.comments);
          },
          matchesCommitted: () => committedComments.some((comment) => comment.id === id),
        };
        await runPersistenceOperation(operation);
      }
      return;
    }

    const resolve = target.closest("[data-resolve-comment]");
    if (resolve) {
      const id = resolve.dataset.resolveComment;
      const operation = {
        key: "resolve:" + id,
        write: () => postJson("/api/comments", { resolveId: id }),
        apply: async () => {
          const truth = await fetchServerTruth();
          applyServerTruth(truth.state, truth.comments);
        },
        matchesCommitted: () => committedComments.some((comment) => comment.id === id && comment.status === "resolved"),
      };
      await runPersistenceOperation(operation);
      return;
    }

    const revision = target.closest("[data-needs-revision]");
    if (revision) {
      const operation = {
        key: "revision",
        write: () => postJson("/api/state", { status: "needs_revision" }),
        apply: applyCoherentServerTruth,
        matchesCommitted: () => committedState?.status === "needs_revision",
      };
      await runPersistenceOperation(operation);
      return;
    }

    const approve = target.closest("[data-approve-plan]");
    if (approve) {
      const priorDigest = committedState?.approvalDigest;
      const operation = {
        key: "approval",
        write: () => postJson("/api/approve", { reviewer: "local-reviewer" }),
        apply: async (handoff) => {
          const truth = await fetchServerTruth();
          applyServerTruth(truth.state, truth.comments, handoff);
        },
        matchesCommitted: () => committedState?.status === "approved"
          && committedState.reviewer === "local-reviewer"
          && committedState.approvalDigest !== priorDigest,
      };
      await runPersistenceOperation(operation);
    }
  });

  document.addEventListener("change", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || document.body.dataset.reviewAuthority !== "ready") return;
    if (target.dataset.checklistId) {
      const id = target.dataset.checklistId;
      const checked = target.checked;
      const operation = {
        key: "checklist:" + id,
        write: () => postJson("/api/state", { checklist: { [id]: checked } }),
        apply: applyCoherentServerTruth,
        matchesCommitted: () => committedState?.checklist[id] === checked,
      };
      await runPersistenceOperation(operation);
      return;
    }
    if (target.name && target.closest("[data-plan-questions]")) {
      const id = target.name;
      const answer = target.value;
      const operation = {
        key: "answer:" + id,
        write: () => postJson("/api/state", { answers: { [id]: answer } }),
        apply: applyCoherentServerTruth,
        matchesCommitted: () => committedState?.answers[id] === answer,
      };
      await runPersistenceOperation(operation);
    }
  });

  hydrateReviewState();
})();`;var Ls=["PlanSummary","StatusDashboard","DecisionMatrix","ArchitectureDiagram","ImplementationTimeline","RiskRegister","FileMap","FileTree","AnnotatedCode","DiffTabs","ApiSurface","DataModel","Wireframe","BeforeAfter","StateGallery","ApprovalGate","QuestionForm","Checklist","CommentAnchor","Callout","Tabs","Table"],di=Object.freeze({PlanSummary:{category:"Overview",summary:"Lead with scope, status, and the outcome narrative."},StatusDashboard:{category:"Overview",summary:"Show compact status indicators and review metrics."},DecisionMatrix:{category:"Planning",summary:"Compare decisions, rationale, and acceptance state."},ArchitectureDiagram:{category:"Diagram",summary:"Render Mermaid architecture with zoom and pan controls."},ImplementationTimeline:{category:"Planning",summary:"Present an ordered implementation or rollout sequence."},RiskRegister:{category:"Planning",summary:"Pair delivery risks with mitigations and severity."},FileMap:{category:"Evidence",summary:"List source files involved in the proposed change."},FileTree:{category:"Evidence",summary:"Show a compact project or generated-artifact hierarchy."},AnnotatedCode:{category:"Evidence",summary:"Display a focused code excerpt with file context."},DiffTabs:{category:"Evidence",summary:"Review file-specific changes in tabbed diff panels."},ApiSurface:{category:"Contracts",summary:"Document endpoints, methods, and responsibilities."},DataModel:{category:"Contracts",summary:"Describe fields, types, and persistence semantics."},Wireframe:{category:"Product UI",summary:"Embed a constrained HTML fragment for a proposed interface."},BeforeAfter:{category:"Product UI",summary:"Contrast the current state with the proposed outcome."},StateGallery:{category:"Product UI",summary:"Compare meaningful interface or workflow states."},ApprovalGate:{category:"Review",summary:"Capture approval or revision decisions at handoff."},QuestionForm:{category:"Review",summary:"Collect unresolved reviewer decisions through the local bridge."},Checklist:{category:"Review",summary:"Track explicit completion and verification criteria."},CommentAnchor:{category:"Review",summary:"Provide a stable target for contextual review comments."},Callout:{category:"Review",summary:"Highlight guidance, decisions, warnings, or risks."},Tabs:{category:"Evidence",summary:"Organize related reference content into compact panels."},Table:{category:"Contracts",summary:"Render general structured data with semantic table markup."}}),hs=Object.freeze(Object.fromEntries(Ls.map((s)=>[s,!0]))),pa=Object.freeze({ArchitectureDiagram:!0,FileMap:!0,FileTree:!0,AnnotatedCode:!0,DiffTabs:!0,ApiSurface:!0,DataModel:!0,Wireframe:!0,StateGallery:!0,Tabs:!0,Table:!0});function zs(s,i){let a="";for(let e=i;e<s.length;e+=1){let d=s[e];if(a){if(d===a&&s[e-1]!=="\\")a=""}else if(d==='"'||d==="'")a=d;else if(d===">")return e}return-1}var ei=(s)=>(i)=>Bs(i.body).map((a,e)=>`${i.id}-${s}-${e}`),_a={ArchitectureDiagram:{instructions:(s)=>[`${s.id}-instructions`],renderRoot:(s)=>[`ve-mermaid-${s.id}`]},DiffTabs:{tabs:ei("tab"),panels:ei("panel")},Tabs:{tabs:ei("tab"),panels:ei("panel")}};function _(s,i){if(i==="title")return[`${s.id}-title`];return _a[s.type]?.[i]?.(s)??[]}function Ta(s){let i=_a[s.type],a=i?Object.values(i).flatMap((e)=>e(s)):[];if(s.type!=="CommentAnchor")a.unshift(..._(s,"title"));return a}function k(s){return s.split(/\r?\n/).map((i)=>i.trim()).filter(Boolean)}function es(s){return s.split("|").map((i)=>i.trim())}function Bs(s){return s.split(/^---\s*$/m).map((i)=>i.trim())}function Q(s){return String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;")}function Xs(s){return Q(s).replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/\n\n/g,"</p><p>")}function Si(s){return Q(s.props.title??s.props.label??s.type)}function P(s,i,a){let e=Q(_(s,"title")[0]);return`<section class="ve-ip-block ${i}" id="${Q(s.id)}" data-block-id="${Q(s.id)}" data-block-type="${Q(s.type)}" aria-labelledby="${e}"><div class="ve-ip-label">${Q(s.type)}</div><h2 id="${e}">${Si(s)}</h2><div class="ve-ip-body">${a??`<p>${Xs(s.body)}</p>`}</div></section>`}function ud(s){let i=Object.entries(s.props).map(([e,d])=>{if(typeof d==="boolean")return d?e:`${e}={false}`;if(typeof d==="number")return`${e}={${d}}`;return`${e}=${JSON.stringify(d)}`}).join(" "),a=`<${s.type}${i?` ${i}`:""}`;return s.body?`${a}>
${s.body}
</${s.type}>`:`${a} />`}function fd(s,i){let a=s.type,e=di[a],d=ud(s),m=`${a} ${e.category} ${e.summary}`,c=`<div class="ve-ip-component-meta"><span>${Q(e.category)}</span><p>${Q(e.summary)}</p></div><details class="ve-ip-source"><summary>MDX source</summary><div class="ve-ip-source-toolbar"><button type="button" data-copy-mdx>Copy MDX</button></div><pre><code data-mdx-source>${Q(d)}</code></pre></details>`,f=i.replace("<section ",`<section data-component-category="${Q(e.category)}" data-component-search-text="${Q(m)}" `),t=f.lastIndexOf("</section>");return t===-1?f:`${f.slice(0,t)}${c}${f.slice(t)}`}function vd(s){let i=Q(s.props.status??"Draft");return P(s,"ve-ip-hero",`<div class="ve-ip-summary"><p>${Xs(s.body)}</p><span class="ve-ip-pill">${i}</span></div>`)}function cd(s){let i=k(s.body).map((a)=>{let[e=a,d="",m=""]=es(a);return`<tr><td>${Q(e)}</td><td>${Q(d)}</td><td><span class="ve-ip-pill">${Q(m)}</span></td></tr>`}).join("");return P(s,"ve-ip-card",`<table><thead><tr><th>Decision</th><th>Rationale</th><th>Status</th></tr></thead><tbody>${i}</tbody></table>`)}function ld(s){let i=Q(_(s,"instructions")[0]),a=Q(_(s,"renderRoot")[0]);return P(s,"ve-ip-card ve-ip-diagram",`<div class="diagram-shell"><div class="diagram-shell__hint" id="${i}">Use arrow keys to pan. Hold Ctrl or Command while scrolling to zoom, drag to pan, or expand for full size.</div><div class="mermaid-wrap" data-diagram-id="${Q(s.id)}" data-mermaid-render-id="${a}"><div class="zoom-controls"><button type="button" data-zoom="out" aria-label="Zoom out">\u2212</button><button type="button" data-zoom="reset" aria-label="Reset zoom and position">100%</button><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-expand aria-label="Expand diagram">\u26F6</button></div><div class="mermaid-viewport" tabindex="0" role="region" aria-label="${Si(s)} interactive diagram" aria-describedby="${i}"><pre class="mermaid-source">${Q(s.body)}</pre><div class="mermaid-canvas" aria-label="${Si(s)} diagram"></div></div></div></div>`)}function td(s){let i=k(s.body).map((a,e)=>`<li><span>${e+1}</span><p>${Xs(a)}</p></li>`).join("");return P(s,"ve-ip-card",`<ol class="ve-ip-timeline">${i}</ol>`)}function gd(s){let i=k(s.body).map((a)=>{let[e=a,d="",m="medium"]=es(a);return`<tr><td>${Q(e)}</td><td>${Q(d)}</td><td><span class="ve-ip-pill ve-ip-pill--${Q(m.toLowerCase())}">${Q(m)}</span></td></tr>`}).join("");return P(s,"ve-ip-card",`<table><thead><tr><th>Risk</th><th>Mitigation</th><th>Severity</th></tr></thead><tbody>${i}</tbody></table>`)}function Aa(s){let i=k(s.body).map((a)=>`<li><code>${Q(a)}</code></li>`).join("");return P(s,"ve-ip-card",`<ul class="ve-ip-file-tree">${i}</ul>`)}function bd(s){return P(s,"ve-ip-code-card",`<div class="code-file"><div class="code-file__header">${Q(s.props.file??s.props.title??"code")}</div><pre class="code-block code-block--scroll"><code>${Q(s.body)}</code></pre></div>`)}function sr(s,i){let a=Bs(s.body),e=_(s,"panels"),d=_(s,"tabs"),m=a.map((g,y)=>{let x=g.match(/^[^\r\n]*/)?.[0]??"",b=`${s.type==="DiffTabs"?"Diff":"Panel"} ${y+1}`;return{chunk:g,label:x.replace(/^file:\s*/,"")||b,panelId:e[y],tabId:d[y]}});if(i.staticMode){let g=m.map(({chunk:y,label:x})=>`<section class="ve-ip-static-tab-panel"><h3>${Q(x)}</h3><pre class="code-block code-block--scroll"><code>${Q(y)}</code></pre></section>`).join("");return P(s,"ve-ip-card",`<div class="ve-ip-tabs ve-ip-tabs--static">${g}</div>`)}let c=m.map(({label:g,panelId:y,tabId:x},b)=>`<button type="button" role="tab" id="${Q(x)}" aria-controls="${Q(y)}" aria-selected="${b===0}" tabindex="${b===0?0:-1}" data-tab-target="${Q(y)}">${Q(g)}</button>`).join(""),f=m.map(({chunk:g,panelId:y,tabId:x},b)=>`<div role="tabpanel" id="${Q(y)}" aria-labelledby="${Q(x)}" tabindex="0"${b===0?"":" hidden"}><pre class="code-block code-block--scroll"><code>${Q(g)}</code></pre></div>`).join(""),t=`${String(s.props.label??s.props.title??s.type)} tabs (${s.id})`;return P(s,"ve-ip-card",`<div class="ve-ip-tabs"><div class="ve-ip-tab-list" role="tablist" aria-label="${Q(t)}">${c}</div>${f}</div>`)}function ar(s){let i=s==="required"?"required":"advisory";return{value:i,html:`<span class="ve-ip-readiness-policy ve-ip-readiness-policy--${i}">${i==="required"?"Required":"Advisory"}</span>`}}function Vs(s){return`<span class="ve-ip-persistence" data-persistence-key="${Q(s)}" data-persistence-state="loading" aria-live="polite"><span data-persistence-message>Loading\u2026</span><button type="button" data-persistence-retry hidden>Retry</button></span>`}function Ps(s,i){return s.staticMode?"disabled":`data-operation-key="${Q(i)}" data-review-control disabled`}function wd(s,i){let a=k(s.body).map((e)=>{let[d=e,m=e,c="freeform",f]=es(e),t=ar(f),g=i.staticMode?"":Vs(`answer:${d}`);return`<div class="ve-ip-field"><label class="ve-ip-question" data-question-id="${Q(d)}" data-readiness-policy="${t.value}"><span class="ve-ip-field-heading"><span>${Q(m)}</span>${t.html}</span><input name="${Q(d)}" data-question-mode="${Q(c)}" ${Ps(i,`answer:${d}`)} /></label>${g}</div>`}).join("");return P(s,"ve-ip-card ve-ip-interactive",`<p class="ve-ip-readiness-copy">Required values gate approval; advisory values are saved but never block it.</p><form data-plan-questions>${a}</form>`)}function xd(s,i){let a=k(s.body).map((e,d)=>{let[m=`item-${d+1}`,c=e,f]=es(e),t=ar(f),g=i.staticMode?"":Vs(`checklist:${m}`);return`<div class="ve-ip-check-row"><label class="ve-ip-check" data-readiness-policy="${t.value}"><input type="checkbox" data-checklist-id="${Q(m)}" ${Ps(i,`checklist:${m}`)} /> <span>${Q(c)}</span>${t.html}</label>${g}</div>`}).join("");return P(s,"ve-ip-card ve-ip-interactive",`<p class="ve-ip-readiness-copy">Required values gate approval; advisory values are saved but never block it.</p><div data-plan-checklist>${a}</div>`)}function yd(s,i){let a=i.staticMode?'<p class="ve-ip-muted">Static export: copy this page with the generated handoff packet. Agent-readable approval persistence requires the local bridge.</p>':"",e=i.staticMode?"":'<div class="ve-ip-review-metadata" data-review-metadata><span>Status <strong data-review-status-label>Loading\u2026</strong></span><span data-review-reviewer hidden>Reviewer <strong></strong></span><span data-review-approved-at hidden>Approved <strong></strong></span></div><p class="ve-ip-approval-readiness" data-approval-readiness>Loading approval readiness\u2026</p><div class="ve-ip-review-comments" data-review-comments><h3>Review comments</h3><p>Loading comments\u2026</p></div>',d=i.staticMode?"":`${Vs("approval")}${Vs("revision")}<template data-persistence-template>${Vs("")}</template>`,m=i.staticMode?"":'<section class="ve-ip-approval-receipt" data-approval-receipt hidden><h3>Approval recorded</h3><p data-approval-receipt-summary></p><p>Generated artifacts:</p><ul><li><a href="/agent-handoff.json">agent-handoff.json</a></li><li><a href="/agent-handoff.md">agent-handoff.md</a></li></ul><details data-approval-technical><summary>Technical details</summary><pre data-approval-technical-json></pre></details></section>';return P(s,"ve-ip-card ve-ip-approval",`<p>${Xs(s.body||"Approve this plan once the scope and open questions are settled.")}</p>${e}<div class="ve-ip-actions"><button type="button" data-approve-plan ${Ps(i,"approval")}>Approve plan</button><button type="button" data-needs-revision ${Ps(i,"revision")}>Needs revision</button></div>${d}${a}${m}`)}function ir(s){return P(s,"ve-ip-card",`<div class="ve-ip-wireframe" data-surface="${Q(s.props.surface??"browser")}">${s.body}</div>`)}function hd(s){let[i="",a=""]=s.body.split(/^---\s*$/m);return P(s,"ve-ip-card",`<div class="ve-ip-before-after"><div><h3>Before</h3><p>${Xs(i.trim())}</p></div><div><h3>After</h3><p>${Xs((a??"").trim())}</p></div></div>`)}function od(s){let i=k(s.body).map((a)=>{let[e=a,d="",m=""]=es(a);return`<div class="ve-ip-kpi"><strong>${Q(d)}</strong><span>${Q(e)}</span><small>${Q(m)}</small></div>`}).join("");return P(s,"ve-ip-card",`<div class="ve-ip-dashboard">${i}</div>`)}function Ni(s){let i=k(s.body).map(es),a=i.shift();if(!a)return P(s,"ve-ip-card","<table><tbody></tbody></table>");i.forEach((m,c)=>{if(m.length!==a.length)throw Error(`${s.type} '${s.id}' row ${c+2} has ${m.length} columns; expected ${a.length}`)});let e=`<thead><tr>${a.map((m)=>`<th scope="col">${Q(m)}</th>`).join("")}</tr></thead>`,d=i.map((m)=>`<tr>${m.map((c)=>`<td>${Q(c)}</td>`).join("")}</tr>`).join("");return P(s,"ve-ip-card",`<table>${e}<tbody>${d}</tbody></table>`)}var Hd={PlanSummary:vd,StatusDashboard:od,DecisionMatrix:cd,ArchitectureDiagram:ld,ImplementationTimeline:td,RiskRegister:gd,FileMap:Aa,FileTree:Aa,AnnotatedCode:bd,DiffTabs:sr,ApiSurface:Ni,DataModel:Ni,Wireframe:ir,BeforeAfter:hd,StateGallery:ir,ApprovalGate:yd,QuestionForm:wd,Checklist:xd,CommentAnchor:(s,i)=>i.componentExplorer?P(s,"ve-ip-card",`<p class="ve-ip-muted">Invisible in generated plans; visible here so humans can inspect and copy its MDX contract.</p><span class="ve-ip-comment-anchor" data-comment-anchor="${Q(s.id)}"></span>`):i.staticMode?`<button type="button" id="${Q(s.id)}" class="ve-ip-comment-anchor" data-comment-anchor="${Q(s.id)}" disabled>Add comment</button>`:`<span class="ve-ip-comment-control"><button type="button" id="${Q(s.id)}" class="ve-ip-comment-anchor" data-comment-anchor="${Q(s.id)}" ${Ps(i,`comment:${s.id}`)}>Add comment</button>${Vs(`comment:${s.id}`)}</span>`,Callout:(s)=>P(s,`ve-ip-callout ve-ip-callout--${Q(s.props.tone??"note")}`),Tabs:sr,Table:Ni};function Fd(s,i){let a=Hd[s.type];if(!a)throw Error(`No renderer registered for ${s.type}`);let e=a(s,i);return i.componentExplorer?fd(s,e):e}function $i(s,i){return s.map((a)=>Fd(a,i)).join(`
`)}import{access as Qd,readFile as zd}from"fs/promises";import{homedir as Vd}from"os";import{join as Ei}from"path";var Xd=Ei(import.meta.dir,"../../../../DESIGN.md"),Yd=/^#(?:[0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;async function Zd(s={}){let i=s.cwd??process.cwd(),a=s.home??Vd(),e=[Ei(i,"DESIGN.md"),Ei(a,".agents","DESIGN.md"),Xd];for(let d of e)try{return await Qd(d),d}catch{}throw Error("DESIGN.md not found: project, ~/.agents/DESIGN.md, and the Muse-shipped default are all missing")}function Jd(s){let i=s.match(/^---\r?\n([\s\S]*?)\r?\n---/);if(!i)throw Error("DESIGN.md is missing YAML frontmatter");let a={},e=!1;for(let m of i[1].split(/\r?\n/)){if(/^colors:\s*$/.test(m)){e=!0;continue}if(!e)continue;if(/^\S/.test(m))break;let c=m.match(/^\s+([\w-]+):\s*["']?(#[0-9A-Fa-f]+)["']?\s*$/);if(c)a[c[1]]=c[2]}let d=a.primary;if(!d)throw Error("DESIGN.md colors.primary is required");if(!Yd.test(d))throw Error("DESIGN.md colors.primary must be a hex color");return{...a,primary:d}}async function rr(s={}){return Jd(await zd(await Zd(s),"utf8"))}import{readFile as ue}from"fs/promises";import{basename as ae,isAbsolute as re,join as va,relative as df,resolve as ee}from"path";var Wd=new Set([65534,65535,131070,131071,196606,196607,262142,262143,327678,327679,393214,393215,458750,458751,524286,524287,589822,589823,655358,655359,720894,720895,786430,786431,851966,851967,917502,917503,983038,983039,1048574,1048575,1114110,1114111]),j="\uFFFD",u;(function(s){s[s.EOF=-1]="EOF",s[s.NULL=0]="NULL",s[s.TABULATION=9]="TABULATION",s[s.CARRIAGE_RETURN=13]="CARRIAGE_RETURN",s[s.LINE_FEED=10]="LINE_FEED",s[s.FORM_FEED=12]="FORM_FEED",s[s.SPACE=32]="SPACE",s[s.EXCLAMATION_MARK=33]="EXCLAMATION_MARK",s[s.QUOTATION_MARK=34]="QUOTATION_MARK",s[s.AMPERSAND=38]="AMPERSAND",s[s.APOSTROPHE=39]="APOSTROPHE",s[s.HYPHEN_MINUS=45]="HYPHEN_MINUS",s[s.SOLIDUS=47]="SOLIDUS",s[s.DIGIT_0=48]="DIGIT_0",s[s.DIGIT_9=57]="DIGIT_9",s[s.SEMICOLON=59]="SEMICOLON",s[s.LESS_THAN_SIGN=60]="LESS_THAN_SIGN",s[s.EQUALS_SIGN=61]="EQUALS_SIGN",s[s.GREATER_THAN_SIGN=62]="GREATER_THAN_SIGN",s[s.QUESTION_MARK=63]="QUESTION_MARK",s[s.LATIN_CAPITAL_A=65]="LATIN_CAPITAL_A",s[s.LATIN_CAPITAL_Z=90]="LATIN_CAPITAL_Z",s[s.RIGHT_SQUARE_BRACKET=93]="RIGHT_SQUARE_BRACKET",s[s.GRAVE_ACCENT=96]="GRAVE_ACCENT",s[s.LATIN_SMALL_A=97]="LATIN_SMALL_A",s[s.LATIN_SMALL_Z=122]="LATIN_SMALL_Z"})(u||(u={}));var $={DASH_DASH:"--",CDATA_START:"[CDATA[",DOCTYPE:"doctype",SCRIPT:"script",PUBLIC:"public",SYSTEM:"system"};function mi(s){return s>=55296&&s<=57343}function er(s){return s>=56320&&s<=57343}function dr(s,i){return(s-55296)*1024+9216+i}function ui(s){return s!==32&&s!==10&&s!==13&&s!==9&&s!==12&&s>=1&&s<=31||s>=127&&s<=159}function fi(s){return s>=64976&&s<=65007||Wd.has(s)}var h;(function(s){s.controlCharacterInInputStream="control-character-in-input-stream",s.noncharacterInInputStream="noncharacter-in-input-stream",s.surrogateInInputStream="surrogate-in-input-stream",s.nonVoidHtmlElementStartTagWithTrailingSolidus="non-void-html-element-start-tag-with-trailing-solidus",s.endTagWithAttributes="end-tag-with-attributes",s.endTagWithTrailingSolidus="end-tag-with-trailing-solidus",s.unexpectedSolidusInTag="unexpected-solidus-in-tag",s.unexpectedNullCharacter="unexpected-null-character",s.unexpectedQuestionMarkInsteadOfTagName="unexpected-question-mark-instead-of-tag-name",s.invalidFirstCharacterOfTagName="invalid-first-character-of-tag-name",s.unexpectedEqualsSignBeforeAttributeName="unexpected-equals-sign-before-attribute-name",s.missingEndTagName="missing-end-tag-name",s.unexpectedCharacterInAttributeName="unexpected-character-in-attribute-name",s.unknownNamedCharacterReference="unknown-named-character-reference",s.missingSemicolonAfterCharacterReference="missing-semicolon-after-character-reference",s.unexpectedCharacterAfterDoctypeSystemIdentifier="unexpected-character-after-doctype-system-identifier",s.unexpectedCharacterInUnquotedAttributeValue="unexpected-character-in-unquoted-attribute-value",s.eofBeforeTagName="eof-before-tag-name",s.eofInTag="eof-in-tag",s.missingAttributeValue="missing-attribute-value",s.missingWhitespaceBetweenAttributes="missing-whitespace-between-attributes",s.missingWhitespaceAfterDoctypePublicKeyword="missing-whitespace-after-doctype-public-keyword",s.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers="missing-whitespace-between-doctype-public-and-system-identifiers",s.missingWhitespaceAfterDoctypeSystemKeyword="missing-whitespace-after-doctype-system-keyword",s.missingQuoteBeforeDoctypePublicIdentifier="missing-quote-before-doctype-public-identifier",s.missingQuoteBeforeDoctypeSystemIdentifier="missing-quote-before-doctype-system-identifier",s.missingDoctypePublicIdentifier="missing-doctype-public-identifier",s.missingDoctypeSystemIdentifier="missing-doctype-system-identifier",s.abruptDoctypePublicIdentifier="abrupt-doctype-public-identifier",s.abruptDoctypeSystemIdentifier="abrupt-doctype-system-identifier",s.cdataInHtmlContent="cdata-in-html-content",s.incorrectlyOpenedComment="incorrectly-opened-comment",s.eofInScriptHtmlCommentLikeText="eof-in-script-html-comment-like-text",s.eofInDoctype="eof-in-doctype",s.nestedComment="nested-comment",s.abruptClosingOfEmptyComment="abrupt-closing-of-empty-comment",s.eofInComment="eof-in-comment",s.incorrectlyClosedComment="incorrectly-closed-comment",s.eofInCdata="eof-in-cdata",s.absenceOfDigitsInNumericCharacterReference="absence-of-digits-in-numeric-character-reference",s.nullCharacterReference="null-character-reference",s.surrogateCharacterReference="surrogate-character-reference",s.characterReferenceOutsideUnicodeRange="character-reference-outside-unicode-range",s.controlCharacterReference="control-character-reference",s.noncharacterCharacterReference="noncharacter-character-reference",s.missingWhitespaceBeforeDoctypeName="missing-whitespace-before-doctype-name",s.missingDoctypeName="missing-doctype-name",s.invalidCharacterSequenceAfterDoctypeName="invalid-character-sequence-after-doctype-name",s.duplicateAttribute="duplicate-attribute",s.nonConformingDoctype="non-conforming-doctype",s.missingDoctype="missing-doctype",s.misplacedDoctype="misplaced-doctype",s.endTagWithoutMatchingOpenElement="end-tag-without-matching-open-element",s.closingOfElementWithOpenChildElements="closing-of-element-with-open-child-elements",s.disallowedContentInNoscriptInHead="disallowed-content-in-noscript-in-head",s.openElementsLeftAfterEof="open-elements-left-after-eof",s.abandonedHeadElementChild="abandoned-head-element-child",s.misplacedStartTagForHeadElement="misplaced-start-tag-for-head-element",s.nestedNoscriptInHead="nested-noscript-in-head",s.eofInElementThatCanContainOnlyText="eof-in-element-that-can-contain-only-text"})(h||(h={}));var jd=65536;class Ii{constructor(s){this.handler=s,this.html="",this.pos=-1,this.lastGapPos=-2,this.gapStack=[],this.skipNextNewLine=!1,this.lastChunkWritten=!1,this.endOfChunkHit=!1,this.bufferWaterline=jd,this.isEol=!1,this.lineStartPos=0,this.droppedBufferSize=0,this.line=1,this.lastErrOffset=-1}get col(){return this.pos-this.lineStartPos+Number(this.lastGapPos!==this.pos)}get offset(){return this.droppedBufferSize+this.pos}getError(s,i){let{line:a,col:e,offset:d}=this,m=e+i,c=d+i;return{code:s,startLine:a,endLine:a,startCol:m,endCol:m,startOffset:c,endOffset:c}}_err(s){if(this.handler.onParseError&&this.lastErrOffset!==this.offset)this.lastErrOffset=this.offset,this.handler.onParseError(this.getError(s,0))}_addGap(){this.gapStack.push(this.lastGapPos),this.lastGapPos=this.pos}_processSurrogate(s){if(this.pos!==this.html.length-1){let i=this.html.charCodeAt(this.pos+1);if(er(i))return this.pos++,this._addGap(),dr(s,i)}else if(!this.lastChunkWritten)return this.endOfChunkHit=!0,u.EOF;return this._err(h.surrogateInInputStream),s}willDropParsedChunk(){return this.pos>this.bufferWaterline}dropParsedChunk(){if(this.willDropParsedChunk())this.html=this.html.substring(this.pos),this.lineStartPos-=this.pos,this.droppedBufferSize+=this.pos,this.pos=0,this.lastGapPos=-2,this.gapStack.length=0}write(s,i){if(this.html.length>0)this.html+=s;else this.html=s;this.endOfChunkHit=!1,this.lastChunkWritten=i}insertHtmlAtCurrentPos(s){this.html=this.html.substring(0,this.pos+1)+s+this.html.substring(this.pos+1),this.endOfChunkHit=!1}startsWith(s,i){if(this.pos+s.length>this.html.length)return this.endOfChunkHit=!this.lastChunkWritten,!1;if(i)return this.html.startsWith(s,this.pos);for(let a=0;a<s.length;a++)if((this.html.charCodeAt(this.pos+a)|32)!==s.charCodeAt(a))return!1;return!0}peek(s){let i=this.pos+s;if(i>=this.html.length)return this.endOfChunkHit=!this.lastChunkWritten,u.EOF;let a=this.html.charCodeAt(i);return a===u.CARRIAGE_RETURN?u.LINE_FEED:a}advance(){if(this.pos++,this.isEol)this.isEol=!1,this.line++,this.lineStartPos=this.pos;if(this.pos>=this.html.length)return this.endOfChunkHit=!this.lastChunkWritten,u.EOF;let s=this.html.charCodeAt(this.pos);if(s===u.CARRIAGE_RETURN)return this.isEol=!0,this.skipNextNewLine=!0,u.LINE_FEED;if(s===u.LINE_FEED){if(this.isEol=!0,this.skipNextNewLine)return this.line--,this.skipNextNewLine=!1,this._addGap(),this.advance()}if(this.skipNextNewLine=!1,mi(s))s=this._processSurrogate(s);if(!(this.handler.onParseError===null||s>31&&s<127||s===u.LINE_FEED||s===u.CARRIAGE_RETURN||s>159&&s<64976))this._checkForProblematicCharacters(s);return s}_checkForProblematicCharacters(s){if(ui(s))this._err(h.controlCharacterInInputStream);else if(fi(s))this._err(h.noncharacterInInputStream)}retreat(s){this.pos-=s;while(this.pos<this.lastGapPos)this.lastGapPos=this.gapStack.pop(),this.pos--;this.isEol=!1}}var Z;(function(s){s[s.CHARACTER=0]="CHARACTER",s[s.NULL_CHARACTER=1]="NULL_CHARACTER",s[s.WHITESPACE_CHARACTER=2]="WHITESPACE_CHARACTER",s[s.START_TAG=3]="START_TAG",s[s.END_TAG=4]="END_TAG",s[s.COMMENT=5]="COMMENT",s[s.DOCTYPE=6]="DOCTYPE",s[s.EOF=7]="EOF",s[s.HIBERNATION=8]="HIBERNATION"})(Z||(Z={}));function vi(s,i){for(let a=s.attrs.length-1;a>=0;a--)if(s.attrs[a].name===i)return s.attrs[a].value;return null}var Ud=new Map([[0,65533],[128,8364],[130,8218],[131,402],[132,8222],[133,8230],[134,8224],[135,8225],[136,710],[137,8240],[138,352],[139,8249],[140,338],[142,381],[145,8216],[146,8217],[147,8220],[148,8221],[149,8226],[150,8211],[151,8212],[152,732],[153,8482],[154,353],[155,8250],[156,339],[158,382],[159,376]]);function mr(s){if(s>=55296&&s<=57343||s>1114111)return 65533;return Ud.get(s)??s}function ur(s){let i=atob(s),a=i.length&-2,e=new Uint16Array(a/2);for(let d=0,m=0;d<a;d+=2){let c=i.charCodeAt(d),f=i.charCodeAt(d+1);e[m++]=c|f<<8}return e}var Di=ur("QR08ALkAAgH6AYsDNQR2BO0EPgXZBQEGLAbdBxMISQrvCmQLfQurDKQNLw4fD4YPpA+6D/IPAAAAAAAAAAAAAAAAKhBMEY8TmxUWF2EYLBkxGuAa3RsJHDscWR8YIC8jSCSIJcMl6ie3Ku8rEC0CLjoupS7kLgAIRU1hYmNmZ2xtbm9wcnN0dVQAWgBeAGUAaQBzAHcAfgCBAIQAhwCSAJoAoACsALMAbABpAGcAO4DGAMZAUAA7gCYAJkBjAHUAdABlADuAwQDBQHIiZXZlAAJhAAFpeW0AcgByAGMAO4DCAMJAEGRyAADgNdgE3XIAYQB2AGUAO4DAAMBA8CFoYZFj4SFjcgBhZAAAoFMqAAFncIsAjgBvAG4ABGFmAADgNdg43fAlbHlGdW5jdGlvbgCgYSBpAG4AZwA7gMUAxUAAAWNzpACoAHIAAOA12Jzc6SFnbgCgVCJpAGwAZABlADuAwwDDQG0AbAA7gMQAxEAABGFjZWZvcnN1xQDYANoA7QDxAPYA+QD8AAABY3LJAM8AayNzbGFzaAAAoBYidgHTANUAAKDnKmUAZAAAoAYjeQARZIABY3J0AOAA5QDrAGEidXNlAACgNSLuI291bGxpcwCgLCFhAJJjcgAA4DXYBd1wAGYAAOA12Dnd5SF2ZdhiYwDyAOoAbSJwZXEAAKBOIgAHSE9hY2RlZmhpbG9yc3UXARoBHwE6AVIBVQFiAWQBZgGCAakB6QHtAfIBYwB5ACdkUABZADuAqQCpQIABY3B5ACUBKAE1AfUhdGUGYWmg0iJ0KGFsRGlmZmVyZW50aWFsRAAAoEUhbCJleXMAAKAtIQACYWVpb0EBRAFKAU0B8iFvbgxhZABpAGwAO4DHAMdAcgBjAAhhbiJpbnQAAKAwIm8AdAAKYQABZG5ZAV0BaSJsbGEAuGB0I2VyRG90ALdg8gA5AWkAp2NyImNsZQAAAkRNUFRwAXQBeQF9AW8AdAAAoJkiaSJudXMAAKCWIuwhdXMAoJUiaSJtZXMAAKCXIm8AAAFjc4cBlAFrKndpc2VDb250b3VySW50ZWdyYWwAAKAyImUjQ3VybHkAAAFEUZwBpAFvJXVibGVRdW90ZQAAoB0gdSJvdGUAAKAZIAACbG5wdbABtgHNAdgBbwBuAGWgNyIAoHQqgAFnaXQAvAHBAcUB8iJ1ZW50AKBhIm4AdAAAoC8i7yV1ckludGVncmFsAKAuIgABZnLRAdMBAKACIe8iZHVjdACgECJuLnRlckNsb2Nrd2lzZUNvbnRvdXJJbnRlZ3JhbAAAoDMi7yFzcwCgLypjAHIAAOA12J7ccABDoNMiYQBwAACgTSKABURKU1phY2VmaW9zAAsCEgIVAhgCGwIsAjQCOQI9AnMCfwNvoEUh9CJyYWhkAKARKWMAeQACZGMAeQAFZGMAeQAPZIABZ3JzACECJQIoAuchZXIAoCEgcgAAoKEhaAB2AACg5CoAAWF5MAIzAvIhb24OYRRkbAB0oAciYQCUY3IAAOA12AfdAAFhZkECawIAAWNtRQJnAvIjaXRpY2FsAAJBREdUUAJUAl8CYwJjInV0ZQC0YG8AdAFZAloC2WJiJGxlQWN1dGUA3WJyImF2ZQBgYGkibGRlANxi7yFuZACgxCJmJWVyZW50aWFsRAAAoEYhcAR9AgAAAAAAAIECjgIAABoDZgAA4DXYO91EoagAhQKJAm8AdAAAoNwgcSJ1YWwAAKBQIuIhbGUAA0NETFJVVpkCqAK1Au8C/wIRA28AbgB0AG8AdQByAEkAbgB0AGUAZwByAGEA7ADEAW8AdAKvAgAAAACwAqhgbiNBcnJvdwAAoNMhAAFlb7kC0AJmAHQAgAFBUlQAwQLGAs0CciJyb3cAAKDQIekkZ2h0QXJyb3cAoNQhZQDlACsCbgBnAAABTFLWAugC5SFmdAABQVLcAuECciJyb3cAAKD4J+kkZ2h0QXJyb3cAoPon6SRnaHRBcnJvdwCg+SdpImdodAAAAUFU9gL7AnIicm93AACg0iFlAGUAAKCoInAAQQIGAwAAAAALA3Iicm93AACg0SFvJHduQXJyb3cAAKDVIWUlcnRpY2FsQmFyAACgJSJuAAADQUJMUlRhJAM2AzoDWgNxA3oDciJyb3cAAKGTIUJVLAMwA2EAcgAAoBMpcCNBcnJvdwAAoPUhciJldmUAEWPlIWZ00gJDAwAASwMAAFIDaSVnaHRWZWN0b3IAAKBQKWUkZVZlY3RvcgAAoF4p5SJjdG9yQqC9IWEAcgAAoFYpaSJnaHQA1AFiAwAAaQNlJGVWZWN0b3IAAKBfKeUiY3RvckKgwSFhAHIAAKBXKWUAZQBBoKQiciJyb3cAAKCnIXIAcgBvAPcAtAIAAWN0gwOHA3IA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YwAAoN8i4SFycnCgtiEAoD0pgKIqImJjZG9zACsVMBU6FT4VQRVyImNhcAAAoEgqAAFhdTQVNxVwAACgRipwAACgSipvAHQAAKCNInIAAKBFKgDgKiIA/gACYWxydksVURVuFXMVcgByAG2gtyEAoDwpeQCAAWV2dwBYFWUVaRVxAHACXxUAAAAAYxVyAGUA4wAXFXUA4wAZFWUAZQAAoM4iZSJkZ2UAAKDPImUAbgA7gKQApEBlI2Fycm93AAABbHJ7FX8V5SFmdACgtiFpImdodAAAoLchZQDkAG0VAAFjaYsVkRVvAG4AaQBuAPQAkwFuAHQAAKAxImwiY3R5AACgLSOACUFIYWJjZGVmaGlqbG9yc3R1d3oAuBW7Fb8V1RXgFegV+RUKFhUWHxZUFlcWZRbFFtsW7xb7FgUXChdyAPIAtAJhAHIAAKBlKQACZ2xyc8YVyhXOFdAV5yFlcgCgICDlIXRoAKA4IfIA9QxoAHagECAAoKMiawHZFd4VYSJyb3cAAKAPKWEA4wBfAgABYXnkFecV8iFvbg9hNGQAoUYhYW/tFfQVAAFnciEC8RVyAACgyiF0InNlcQAAoHcqgAFnbG0A/xUCFgUWO4CwALBAdABhALRjcCJ0eXYAAKCxKQABaXIOFhIW8yFodACgfykA4DXYId1hAHIAAAFschsWHRYAoMMhAKDCIYACYWVnc3YAKBauAjYWOhY+Fm0AAKHEIm9zLhY0Fm4AZABzoMQi9SFpdACgZiZhIm1tYQDdY2kAbgAAoPIiAKH3AGlvQxZRFmQAZQAAgfcAO29KFksW90BuI3RpbWVzAACgxyJuAPgAUBZjAHkAUmRjAG8CXhYAAAAAYhZyAG4AAKAeI28AcAAAoA0jgAJscHR1dwBuFnEWdRaSFp4W7CFhciRgZgAA4DXYVd0AotkCZW1wc30WhBaJFo0WcQBkoFAibwB0AACgUSJpIm51cwAAoDgi7CF1cwCgFCLxInVhcmUAoKEiYgBsAGUAYgBhAHIAdwBlAGQAZwDlANcAbgCAAWFkaAClFqoWtBZyAHIAbwD3APUMbwB3AG4AYQByAHIAbwB3APMA8xVhI3Jwb29uAAABbHK8FsAWZQBmAPQAHBZpAGcAaAD0AB4WYgHJFs8WawBhAHIAbwD3AJILbwLUFgAAAADYFnIAbgAAoB8jbwBwAACgDCOAAWNvdADhFukW7BYAAXJ55RboFgDgNdi53FVkbAAAoPYp8iFvaxFhAAFkcvMW9xZvAHQAAKDxImkA5qC/JVsSAAFhaP8WAhdyAPIANQNhAPIA1wvhIm5nbGUAoKYpAAFjaQ4XEBd5AF9k5yJyYXJyAKD/JwAJRGFjZGVmZ2xtbm9wcXJzdHV4MRc4F0YXWxcyBF4XaRd5F40XrBe0F78X2RcVGCEYLRg1GEAYAAFEbzUXgRZvAPQA+BUAAWNzPBdCF3UAdABlADuA6QDpQPQhZXIAoG4qAAJhaW95TRdQF1YXWhfyIW9uG2FyAGOgViI7gOoA6kDsIW9uAKBVIk1kbwB0ABdhAAFEcmIXZhdvAHQAAKBSIgDgNdgi3XKhmipuF3QXYQB2AGUAO4DoAOhAZKCWKm8AdAAAoJgqgKGZKmlscwCAF4UXhxfuInRlcnMAoOcjAKATIWSglSpvAHQAAKCXKoABYXBzAJMXlheiF2MAcgATYXQAeQBzogUinxcAAAAAoRdlAHQAAKAFInAAMaADIDMBqRerFwCgBCAAoAUgAAFnc7AXsRdLYXAAAKACIAABZ3C4F7sXbwBuABlhZgAA4DXYVt2AAWFscwDFF8sXzxdyAHOg1SJsAACg4yl1AHMAAKBxKmkAAKG1A2x21RfYF28AbgC1Y/VjAAJjc3V24BfoF/0XEBgAAWlv5BdWF3IAYwAAoFYiaQLuFwAAAADwF+0ADQThIW50AAFnbPUX+Rd0AHIAAKCWKuUhc3MAoJUqgAFhZWkAAxgGGAoYbABzAD1gcwB0AACgXyJ2AESgYSJEAACgeCrwImFyc2wAoOUpAAFEYRkYHRhvAHQAAKBTInIAcgAAoHEpgAFjZGkAJxgqGO0XcgAAoC8hbwD0AIwCAAFhaDEYMhi3YzuA8ADwQAABbXI5GD0YbAA7gOsA60BvAACgrCCAAWNpcABGGEgYSxhsACFgcwD0ACwEAAFlb08YVxhjAHQAYQB0AGkAbwDuABoEbgBlAG4AdABpAGEAbADlADME4Ql1GAAAgRgAAIMYiBgAAAAAoRilGAAAqhgAALsYvhjRGAAA1xgnGWwAbABpAG4AZwBkAG8AdABzAGUA8QBlF3kARGRtImFsZQAAoEAmgAFpbHIAjRiRGJ0Y7CFpZwCgA/tpApcYAAAAAJoYZwAAoAD7aQBnAACgBPsA4DXYI93sIWlnAKAB++whaWcA4GYAagCAAWFsdACvGLIYthh0AACgbSZpAGcAAKAC+24AcwAAoLElbwBmAJJh8AHCGAAAxhhmAADgNdhX3QABYWvJGMwYbADsAGsEdqDUIgCg2SphI3J0aW50AACgDSoAAWFv2hgiGQABY3PeGB8ZsQPnGP0YBRkSGRUZAAAdGbID7xjyGPQY9xj5GAAA+xg7gL0AvUAAoFMhO4C8ALxAAKBVIQCgWSEAoFshswEBGQAAAxkAoFQhAKBWIbQCCxkOGQAAAAAQGTuAvgC+QACgVyEAoFwhNQAAoFghtgEZGQAAGxkAoFohAKBdITgAAKBeIWwAAKBEIHcAbgAAoCIjYwByAADgNdi73IAIRWFiY2RlZmdpamxub3JzdHYARhlKGVoZXhlmGWkZkhmWGZkZnRmgGa0ZxhnLGc8Z4BkjGmygZyIAoIwqgAFjbXAAUBlTGVgZ9SF0ZfVhbQBhAOSgswM6FgCghipyImV2ZQAfYQABaXliGWUZcgBjAB1hM2RvAHQAIWGAoWUibHFzAMYEcBl6GfGhZSLOBAAAdhlsAGEAbgD0AN8EgKF+KmNkbACBGYQZjBljAACgqSpvAHQAb6CAKmyggioAoIQqZeDbIgD+cwAAoJQqcgAA4DXYJN3noGsirATtIWVsAKA3IWMAeQBTZIChdyJFYWoApxmpGasZAKCSKgCgpSoAoKQqAAJFYWVztBm2Gb0ZwhkAoGkicABwoIoq8iFveACgiipxoIgq8aCIKrUZaQBtAACg5yJwAGYAAOA12FjdYQB2AOUAYwIAAWNp0xnWGXIAAKAKIW0AAKFzImVs3BneGQCgjioAoJAqAIM+ADtjZGxxco0E6xn0GfgZ/BkBGgABY2nvGfEZAKCnKnIAAKB6Km8AdAAAoNci0CFhcgCglSl1ImVzdAAAoHwqgAJhZGVscwAKGvQZFhrVBCAa8AEPGgAAFBpwAHIAbwD4AFkZcgAAoHgpcQAAAWxxxAQbGmwAZQBzAPMASRlpAO0A5AQAAWVuJxouGnIjdG5lcXEAAOBpIgD+xQAsGgAFQWFiY2Vma29zeUAaQxpmGmoabRqDGocalhrCGtMacgDyAMwCAAJpbG1yShpOGlAaVBpyAHMA8ABxD2YAvWBpAGwA9AASBQABZHJYGlsaYwB5AEpkAKGUIWN3YBpkGmkAcgAAoEgpAKCtIWEAcgAAoA8h6SFyYyVhgAFhbHIAcxp7Gn8a8iF0c3WgZSZpAHQAAKBlJuwhaXAAoCYg4yFvbgCguSJyAADgNdgl3XMAAAFld4wakRphInJvdwAAoCUpYSJyb3cAAKAmKYACYW1vcHIAnxqjGqcauhq+GnIAcgAAoP8h9CFodACgOyJrAAABbHKsGrMaZSRmdGFycm93AACgqSHpJGdodGFycm93AKCqIWYAAOA12Fnd4iFhcgCgFSCAAWNsdADIGswa0BpyAADgNdi93GEAcwDoAGka8iFvaydhAAFicNca2xr1IWxsAKBDIOghZW4AoBAg4Qr2GgAA/RoAAAgbExsaGwAAIRs7GwAAAAA+G2IbmRuVG6sbAACyG80b0htjAHUAdABlADuA7QDtQAChYyBpeQEbBhtyAGMAO4DuAO5AOGQAAWN4CxsNG3kANWRjAGwAO4ChAKFAAAFmcssCFhsA4DXYJt1yAGEAdgBlADuA7ADsQIChSCFpbm8AJxsyGzYbAAFpbisbLxtuAHQAAKAMKnQAAKAtIuYhaW4AoNwpdABhAACgKSHsIWlnM2GAAWFvcABDG1sbXhuAAWNndABJG0sbWRtyACthgAFlbHAAcQVRG1UbaQBuAOUAyAVhAHIA9AByBWgAMWFmAACgtyJlAGQAtWEAoggiY2ZvdGkbbRt1G3kb4SFyZQCgBSFpAG4AdKAeImkAZQAAoN0pZABvAPQAWxsAoisiY2VscIEbhRuPG5QbYQBsAACguiIAAWdyiRuNG2UAcgDzACMQ4wCCG2EicmhrAACgFyryIW9kAKA8KgACY2dwdJ8boRukG6gbeQBRZG8AbgAvYWYAAOA12FrdYQC5Y3UAZQBzAHQAO4C/AL9AAAFjabUbuRtyAADgNdi+3G4AAKIIIkVkc3bCG8QbyBvQAwCg+SJvAHQAAKD1Inag9CIAoPMiaaBiIOwhZGUpYesB1hsAANkbYwB5AFZkbAA7gO8A70AAA2NmbW9zdeYb7hvyG/Ub+hsFHAABaXnqG+0bcgBjADVhOWRyAADgNdgn3eEhdGg3YnAAZgAA4DXYW93jAf8bAAADHHIAAOA12L/c8iFjeVhk6yFjeVRkAARhY2ZnaGpvcxUcGhwiHCYcKhwtHDAcNRzwIXBhdqC6A/BjAAFleR4cIRzkIWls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ZmdobG1vcHJzdHV3CiwNLBEsHSwnLDEsQCxLLFIsYix6LIQsjyzLLOgs7Sz/LAotcgDyAAkDYQByAACgYykAAWNyFSwbLHUAdABlADuA+gD6QPIACQ1yAOMBIywAACUseQBeZHYAZQBtYQABaXkrLDAscgBjADuA+wD7QENkgAFhYmgANyw6LD0scgDyANEO7CFhY3FhYQDyAOAOAAFpckQsSCzzIWh0AKB+KQDgNdgy3XIAYQB2AGUAO4D5APlAYQFWLF8scgAAAWxyWixcLACgvyEAoL4hbABrAACggCUAAWN0Zix2LG8CbCwAAAAAcyxyAG4AZaAcI3IAAKAcI28AcAAAoA8jcgBpAACg+CUAAWFsfiyBLGMAcgBrYTuAqACoQAABZ3CILIssbwBuAHNhZgAA4DXYZt0AA2FkaGxzdZksniynLLgsuyzFLHIAcgBvAPcACQ1vAHcAbgBhAHIAcgBvAPcA2A5hI3Jwb29uAAABbHKvLLMsZQBmAPQAWyxpAGcAaAD0AF0sdQDzAKYOaQAAocUDaGzBLMIs0mNvAG4AxWPwI2Fycm93cwCgyCGAAWNpdADRLOEs5CxvAtcsAAAAAN4scgBuAGWgHSNyAACgHSNvAHAAAKAOI24AZwBvYXIAaQAAoPklYwByAADgNdjK3IABZGlyAPMs9yz6LG8AdAAAoPAi7CFkZWlhaQBmoLUlAKC0JQABYW0DLQYtcgDyAMosbAA7gPwA/EDhIm5nbGUAoKcpgAdBQkRhY2RlZmxub3Byc3oAJy0qLTAtNC2bLZ0toS2/LcMtxy3TLdgt3C3gLfwtcgDyABADYQByAHag6CoAoOkqYQBzAOgA/gIAAW5yOC08LechcnQAoJwpgANla25wcnN0AJkpSC1NLVQtXi1iLYItYQBwAHAA4QAaHG8AdABoAGkAbgDnAKEXgAFoaXIAoSmzJFotbwBwAPQAdCVooJUh7wD4JgABaXVmLWotZwBtAOEAuygAAWJwbi14LXMjZXRuZXEAceCKIgD+AODLKgD+cyNldG5lcQBx4IsiAP4A4MwqAP4AAWhyhi2KLWUAdADhABIraSNhbmdsZQAAAWxyki2WLeUhZnQAoLIiaSJnaHQAAKCzInkAMmThIXNoAKCiIoABZWxyAKcttC24LWKiKCKuLQAAAACyLWEAcgAAoLsicQAAoFoi7CFpcACg7iIAAWJ0vC1eD2EA8gBfD3IAAOA12DPddAByAOkAlS1zAHUAAAFicM0t0C0A4IIi0iAA4IMi0iBwAGYAAOA12GfdcgBvAPAAWQt0AHIA6QCaLQABY3XkLegtcgAA4DXYy9wAAWJw7C30LW4AAAFFZXUt8S0A4IoiAP5uAAABRWV/LfktAOCLIgD+6SJnemFnAKCaKYADY2Vmb3BycwANLhAuJS4pLiMuLi40LukhcmN1YQABZGkULiEuAAFiZxguHC5hAHIAAKBfKmUAcaAnIgCgWSLlIXJwAKAYIXIAAOA12DTdcABmAADgNdho3WWgQCJhAHQA6ABqD2MAcgAA4DXYzNzjCuQRUC4AAFQuAABYLmIuAAAAAGMubS5wLnQuAAAAAIguki4AAJouJxIqEnQAcgDpAB0ScgAA4DXYNd0AAUFhWy5eLnIA8gDnAnIA8gCTB75jAAFBYWYuaS5yAPIA4AJyAPIAjAdhAPAAeh5pAHMAAKD7IoABZHB0APgReS6DLgABZmx9LoAuAOA12GnddQDzAP8RaQBtAOUABBIAAUFhiy6OLnIA8gDuAnIA8gCaBwABY3GVLgoScgAA4DXYzdwAAXB0nS6hLmwAdQDzACUScgDpACASAARhY2VmaW9zdbEuvC7ELsguzC7PLtQu2S5jAAABdXm2LrsudABlADuA/QD9QE9kAAFpecAuwy5yAGMAd2FLZG4AO4ClAKVAcgAA4DXYNt1jAHkAV2RwAGYAAOA12GrdYwByAADgNdjO3AABY23dLt8ueQBOZGwAO4D/AP9AAAVhY2RlZmhpb3N38y73Lv8uAi8MLxAvEy8YLx0vIi9jInV0ZQB6YQABYXn7Lv4u8iFvbn5hN2RvAHQAfGEAAWV0Bi8KL3QAcgDmAB8QYQC2Y3IAAOA12DfdYwB5ADZk5yJyYXJyAKDdIXAAZgAA4DXYa91jAHIAAOA12M/cAAFqbiYvKC8AoA0gagAAoAwg");var M;(function(s){s[s.VALUE_LENGTH=49152]="VALUE_LENGTH",s[s.FLAG13=8192]="FLAG13",s[s.BRANCH_LENGTH=8064]="BRANCH_LENGTH",s[s.JUMP_TABLE=127]="JUMP_TABLE"})(M||(M={}));var U;(function(s){s[s.NUM=35]="NUM",s[s.SEMI=59]="SEMI",s[s.EQUALS=61]="EQUALS",s[s.ZERO=48]="ZERO",s[s.NINE=57]="NINE",s[s.LOWER_A=97]="LOWER_A",s[s.LOWER_F=102]="LOWER_F",s[s.LOWER_X=120]="LOWER_X",s[s.LOWER_Z=122]="LOWER_Z",s[s.UPPER_A=65]="UPPER_A",s[s.UPPER_F=70]="UPPER_F",s[s.UPPER_Z=90]="UPPER_Z"})(U||(U={}));var fr=32;function ki(s){return s>=U.ZERO&&s<=U.NINE}function Rd(s){return s>=U.UPPER_A&&s<=U.UPPER_F||s>=U.LOWER_A&&s<=U.LOWER_F}function Ld(s){return s>=U.UPPER_A&&s<=U.UPPER_Z||s>=U.LOWER_A&&s<=U.LOWER_Z||ki(s)}function Bd(s){return s===U.EQUALS||Ld(s)}var n;(function(s){s[s.EntityStart=0]="EntityStart",s[s.NumericStart=1]="NumericStart",s[s.NumericDecimal=2]="NumericDecimal",s[s.NumericHex=3]="NumericHex",s[s.NamedEntity=4]="NamedEntity"})(n||(n={}));var ds;(function(s){s[s.Legacy=0]="Legacy",s[s.Strict=1]="Strict",s[s.Attribute=2]="Attribute"})(ds||(ds={}));class Gi{decodeTree;emitCodePoint;errors;constructor(s,i,a){this.decodeTree=s,this.emitCodePoint=i,this.errors=a}state=n.EntityStart;consumed=1;result=0;treeIndex=0;excess=1;decodeMode=ds.Strict;runConsumed=0;startEntity(s){this.decodeMode=s,this.state=n.EntityStart,this.result=0,this.treeIndex=0,this.excess=1,this.consumed=1,this.runConsumed=0}write(s,i){switch(this.state){case n.EntityStart:{if(s.charCodeAt(i)===U.NUM)return this.state=n.NumericStart,this.consumed+=1,this.stateNumericStart(s,i+1);return this.state=n.NamedEntity,this.stateNamedEntity(s,i)}case n.NumericStart:return this.stateNumericStart(s,i);case n.NumericDecimal:return this.stateNumericDecimal(s,i);case n.NumericHex:return this.stateNumericHex(s,i);case n.NamedEntity:return this.stateNamedEntity(s,i)}}stateNumericStart(s,i){if(i>=s.length)return-1;if((s.charCodeAt(i)|fr)===U.LOWER_X)return this.state=n.NumericHex,this.consumed+=1,this.stateNumericHex(s,i+1);return this.state=n.NumericDecimal,this.stateNumericDecimal(s,i)}stateNumericHex(s,i){while(i<s.length){let a=s.charCodeAt(i);if(ki(a)||Rd(a)){let e=a<=U.NINE?a-U.ZERO:(a|fr)-U.LOWER_A+10;this.result=this.result*16+e,this.consumed++,i++}else return this.emitNumericEntity(a,3)}return-1}stateNumericDecimal(s,i){while(i<s.length){let a=s.charCodeAt(i);if(ki(a))this.result=this.result*10+(a-U.ZERO),this.consumed++,i++;else return this.emitNumericEntity(a,2)}return-1}emitNumericEntity(s,i){if(this.consumed<=i)return this.errors?.absenceOfDigitsInNumericCharacterReference(this.consumed),0;if(s===U.SEMI)this.consumed+=1;else if(this.decodeMode===ds.Strict)return 0;if(this.emitCodePoint(mr(this.result),this.consumed),this.errors){if(s!==U.SEMI)this.errors.missingSemicolonAfterCharacterReference();this.errors.validateNumericCharacterReference(this.result)}return this.consumed}stateNamedEntity(s,i){let{decodeTree:a}=this,e=a[this.treeIndex],d=(e&M.VALUE_LENGTH)>>14;while(i<s.length){if(d===0&&(e&M.FLAG13)!==0){let c=(e&M.BRANCH_LENGTH)>>7;if(this.runConsumed===0){let f=e&M.JUMP_TABLE;if(s.charCodeAt(i)!==f)return this.result===0?0:this.emitNotTerminatedNamedEntity();i++,this.excess++,this.runConsumed++}while(this.runConsumed<c){if(i>=s.length)return-1;let f=this.runConsumed-1,t=a[this.treeIndex+1+(f>>1)],g=f%2===0?t&255:t>>8&255;if(s.charCodeAt(i)!==g)return this.runConsumed=0,this.result===0?0:this.emitNotTerminatedNamedEntity();i++,this.excess++,this.runConsumed++}this.runConsumed=0,this.treeIndex+=1+(c>>1),e=a[this.treeIndex],d=(e&M.VALUE_LENGTH)>>14}if(i>=s.length)break;let m=s.charCodeAt(i);if(m===U.SEMI&&d!==0&&(e&M.FLAG13)!==0)return this.emitNamedEntityData(this.treeIndex,d,this.consumed+this.excess);if(this.treeIndex=Pd(a,e,this.treeIndex+Math.max(1,d),m),this.treeIndex<0)return this.result===0||this.decodeMode===ds.Attribute&&(d===0||Bd(m))?0:this.emitNotTerminatedNamedEntity();if(e=a[this.treeIndex],d=(e&M.VALUE_LENGTH)>>14,d!==0){if(m===U.SEMI)return this.emitNamedEntityData(this.treeIndex,d,this.consumed+this.excess);if(this.decodeMode!==ds.Strict&&(e&M.FLAG13)===0)this.result=this.treeIndex,this.consumed+=this.excess,this.excess=0}i++,this.excess++}return-1}emitNotTerminatedNamedEntity(){let{result:s,decodeTree:i}=this,a=(i[s]&M.VALUE_LENGTH)>>14;return this.emitNamedEntityData(s,a,this.consumed),this.errors?.missingSemicolonAfterCharacterReference(),this.consumed}emitNamedEntityData(s,i,a){let{decodeTree:e}=this;if(this.emitCodePoint(i===1?e[s]&~(M.VALUE_LENGTH|M.FLAG13):e[s+1],a),i===3)this.emitCodePoint(e[s+2],a);return a}end(){switch(this.state){case n.NamedEntity:return this.result!==0&&(this.decodeMode!==ds.Attribute||this.result===this.treeIndex)?this.emitNotTerminatedNamedEntity():0;case n.NumericDecimal:return this.emitNumericEntity(0,2);case n.NumericHex:return this.emitNumericEntity(0,3);case n.NumericStart:return this.errors?.absenceOfDigitsInNumericCharacterReference(this.consumed),0;case n.EntityStart:return 0}}}function Pd(s,i,a,e){let d=(i&M.BRANCH_LENGTH)>>7,m=i&M.JUMP_TABLE;if(d===0)return m!==0&&e===m?a:-1;if(m){let g=e-m;return g<0||g>=d?-1:s[a+g]-1}let c=d+1>>1,f=0,t=d-1;while(f<=t){let g=f+t>>>1,y=g>>1,b=s[a+y]>>(g&1)*8&255;if(b<e)f=g+1;else if(b>e)t=g-1;else return s[a+c+g]}return-1}var o;(function(s){s.HTML="http://www.w3.org/1999/xhtml",s.MATHML="http://www.w3.org/1998/Math/MathML",s.SVG="http://www.w3.org/2000/svg",s.XLINK="http://www.w3.org/1999/xlink",s.XML="http://www.w3.org/XML/1998/namespace",s.XMLNS="http://www.w3.org/2000/xmlns/"})(o||(o={}));var fs;(function(s){s.TYPE="type",s.ACTION="action",s.ENCODING="encoding",s.PROMPT="prompt",s.NAME="name",s.COLOR="color",s.FACE="face",s.SIZE="size"})(fs||(fs={}));var E;(function(s){s.NO_QUIRKS="no-quirks",s.QUIRKS="quirks",s.LIMITED_QUIRKS="limited-quirks"})(E||(E={}));var w;(function(s){s.A="a",s.ADDRESS="address",s.ANNOTATION_XML="annotation-xml",s.APPLET="applet",s.AREA="area",s.ARTICLE="article",s.ASIDE="aside",s.B="b",s.BASE="base",s.BASEFONT="basefont",s.BGSOUND="bgsound",s.BIG="big",s.BLOCKQUOTE="blockquote",s.BODY="body",s.BR="br",s.BUTTON="button",s.CAPTION="caption",s.CENTER="center",s.CODE="code",s.COL="col",s.COLGROUP="colgroup",s.DD="dd",s.DESC="desc",s.DETAILS="details",s.DIALOG="dialog",s.DIR="dir",s.DIV="div",s.DL="dl",s.DT="dt",s.EM="em",s.EMBED="embed",s.FIELDSET="fieldset",s.FIGCAPTION="figcaption",s.FIGURE="figure",s.FONT="font",s.FOOTER="footer",s.FOREIGN_OBJECT="foreignObject",s.FORM="form",s.FRAME="frame",s.FRAMESET="frameset",s.H1="h1",s.H2="h2",s.H3="h3",s.H4="h4",s.H5="h5",s.H6="h6",s.HEAD="head",s.HEADER="header",s.HGROUP="hgroup",s.HR="hr",s.HTML="html",s.I="i",s.IMG="img",s.IMAGE="image",s.INPUT="input",s.IFRAME="iframe",s.KEYGEN="keygen",s.LABEL="label",s.LI="li",s.LINK="link",s.LISTING="listing",s.MAIN="main",s.MALIGNMARK="malignmark",s.MARQUEE="marquee",s.MATH="math",s.MENU="menu",s.META="meta",s.MGLYPH="mglyph",s.MI="mi",s.MO="mo",s.MN="mn",s.MS="ms",s.MTEXT="mtext",s.NAV="nav",s.NOBR="nobr",s.NOFRAMES="noframes",s.NOEMBED="noembed",s.NOSCRIPT="noscript",s.OBJECT="object",s.OL="ol",s.OPTGROUP="optgroup",s.OPTION="option",s.P="p",s.PARAM="param",s.PLAINTEXT="plaintext",s.PRE="pre",s.RB="rb",s.RP="rp",s.RT="rt",s.RTC="rtc",s.RUBY="ruby",s.S="s",s.SCRIPT="script",s.SEARCH="search",s.SECTION="section",s.SELECT="select",s.SOURCE="source",s.SMALL="small",s.SPAN="span",s.STRIKE="strike",s.STRONG="strong",s.STYLE="style",s.SUB="sub",s.SUMMARY="summary",s.SUP="sup",s.TABLE="table",s.TBODY="tbody",s.TEMPLATE="template",s.TEXTAREA="textarea",s.TFOOT="tfoot",s.TD="td",s.TH="th",s.THEAD="thead",s.TITLE="title",s.TR="tr",s.TRACK="track",s.TT="tt",s.U="u",s.UL="ul",s.SVG="svg",s.VAR="var",s.WBR="wbr",s.XMP="xmp"})(w||(w={}));var r;(function(s){s[s.UNKNOWN=0]="UNKNOWN",s[s.A=1]="A",s[s.ADDRESS=2]="ADDRESS",s[s.ANNOTATION_XML=3]="ANNOTATION_XML",s[s.APPLET=4]="APPLET",s[s.AREA=5]="AREA",s[s.ARTICLE=6]="ARTICLE",s[s.ASIDE=7]="ASIDE",s[s.B=8]="B",s[s.BASE=9]="BASE",s[s.BASEFONT=10]="BASEFONT",s[s.BGSOUND=11]="BGSOUND",s[s.BIG=12]="BIG",s[s.BLOCKQUOTE=13]="BLOCKQUOTE",s[s.BODY=14]="BODY",s[s.BR=15]="BR",s[s.BUTTON=16]="BUTTON",s[s.CAPTION=17]="CAPTION",s[s.CENTER=18]="CENTER",s[s.CODE=19]="CODE",s[s.COL=20]="COL",s[s.COLGROUP=21]="COLGROUP",s[s.DD=22]="DD",s[s.DESC=23]="DESC",s[s.DETAILS=24]="DETAILS",s[s.DIALOG=25]="DIALOG",s[s.DIR=26]="DIR",s[s.DIV=27]="DIV",s[s.DL=28]="DL",s[s.DT=29]="DT",s[s.EM=30]="EM",s[s.EMBED=31]="EMBED",s[s.FIELDSET=32]="FIELDSET",s[s.FIGCAPTION=33]="FIGCAPTION",s[s.FIGURE=34]="FIGURE",s[s.FONT=35]="FONT",s[s.FOOTER=36]="FOOTER",s[s.FOREIGN_OBJECT=37]="FOREIGN_OBJECT",s[s.FORM=38]="FORM",s[s.FRAME=39]="FRAME",s[s.FRAMESET=40]="FRAMESET",s[s.H1=41]="H1",s[s.H2=42]="H2",s[s.H3=43]="H3",s[s.H4=44]="H4",s[s.H5=45]="H5",s[s.H6=46]="H6",s[s.HEAD=47]="HEAD",s[s.HEADER=48]="HEADER",s[s.HGROUP=49]="HGROUP",s[s.HR=50]="HR",s[s.HTML=51]="HTML",s[s.I=52]="I",s[s.IMG=53]="IMG",s[s.IMAGE=54]="IMAGE",s[s.INPUT=55]="INPUT",s[s.IFRAME=56]="IFRAME",s[s.KEYGEN=57]="KEYGEN",s[s.LABEL=58]="LABEL",s[s.LI=59]="LI",s[s.LINK=60]="LINK",s[s.LISTING=61]="LISTING",s[s.MAIN=62]="MAIN",s[s.MALIGNMARK=63]="MALIGNMARK",s[s.MARQUEE=64]="MARQUEE",s[s.MATH=65]="MATH",s[s.MENU=66]="MENU",s[s.META=67]="META",s[s.MGLYPH=68]="MGLYPH",s[s.MI=69]="MI",s[s.MO=70]="MO",s[s.MN=71]="MN",s[s.MS=72]="MS",s[s.MTEXT=73]="MTEXT",s[s.NAV=74]="NAV",s[s.NOBR=75]="NOBR",s[s.NOFRAMES=76]="NOFRAMES",s[s.NOEMBED=77]="NOEMBED",s[s.NOSCRIPT=78]="NOSCRIPT",s[s.OBJECT=79]="OBJECT",s[s.OL=80]="OL",s[s.OPTGROUP=81]="OPTGROUP",s[s.OPTION=82]="OPTION",s[s.P=83]="P",s[s.PARAM=84]="PARAM",s[s.PLAINTEXT=85]="PLAINTEXT",s[s.PRE=86]="PRE",s[s.RB=87]="RB",s[s.RP=88]="RP",s[s.RT=89]="RT",s[s.RTC=90]="RTC",s[s.RUBY=91]="RUBY",s[s.S=92]="S",s[s.SCRIPT=93]="SCRIPT",s[s.SEARCH=94]="SEARCH",s[s.SECTION=95]="SECTION",s[s.SELECT=96]="SELECT",s[s.SOURCE=97]="SOURCE",s[s.SMALL=98]="SMALL",s[s.SPAN=99]="SPAN",s[s.STRIKE=100]="STRIKE",s[s.STRONG=101]="STRONG",s[s.STYLE=102]="STYLE",s[s.SUB=103]="SUB",s[s.SUMMARY=104]="SUMMARY",s[s.SUP=105]="SUP",s[s.TABLE=106]="TABLE",s[s.TBODY=107]="TBODY",s[s.TEMPLATE=108]="TEMPLATE",s[s.TEXTAREA=109]="TEXTAREA",s[s.TFOOT=110]="TFOOT",s[s.TD=111]="TD",s[s.TH=112]="TH",s[s.THEAD=113]="THEAD",s[s.TITLE=114]="TITLE",s[s.TR=115]="TR",s[s.TRACK=116]="TRACK",s[s.TT=117]="TT",s[s.U=118]="U",s[s.UL=119]="UL",s[s.SVG=120]="SVG",s[s.VAR=121]="VAR",s[s.WBR=122]="WBR",s[s.XMP=123]="XMP"})(r||(r={}));var nd=new Map([[w.A,r.A],[w.ADDRESS,r.ADDRESS],[w.ANNOTATION_XML,r.ANNOTATION_XML],[w.APPLET,r.APPLET],[w.AREA,r.AREA],[w.ARTICLE,r.ARTICLE],[w.ASIDE,r.ASIDE],[w.B,r.B],[w.BASE,r.BASE],[w.BASEFONT,r.BASEFONT],[w.BGSOUND,r.BGSOUND],[w.BIG,r.BIG],[w.BLOCKQUOTE,r.BLOCKQUOTE],[w.BODY,r.BODY],[w.BR,r.BR],[w.BUTTON,r.BUTTON],[w.CAPTION,r.CAPTION],[w.CENTER,r.CENTER],[w.CODE,r.CODE],[w.COL,r.COL],[w.COLGROUP,r.COLGROUP],[w.DD,r.DD],[w.DESC,r.DESC],[w.DETAILS,r.DETAILS],[w.DIALOG,r.DIALOG],[w.DIR,r.DIR],[w.DIV,r.DIV],[w.DL,r.DL],[w.DT,r.DT],[w.EM,r.EM],[w.EMBED,r.EMBED],[w.FIELDSET,r.FIELDSET],[w.FIGCAPTION,r.FIGCAPTION],[w.FIGURE,r.FIGURE],[w.FONT,r.FONT],[w.FOOTER,r.FOOTER],[w.FOREIGN_OBJECT,r.FOREIGN_OBJECT],[w.FORM,r.FORM],[w.FRAME,r.FRAME],[w.FRAMESET,r.FRAMESET],[w.H1,r.H1],[w.H2,r.H2],[w.H3,r.H3],[w.H4,r.H4],[w.H5,r.H5],[w.H6,r.H6],[w.HEAD,r.HEAD],[w.HEADER,r.HEADER],[w.HGROUP,r.HGROUP],[w.HR,r.HR],[w.HTML,r.HTML],[w.I,r.I],[w.IMG,r.IMG],[w.IMAGE,r.IMAGE],[w.INPUT,r.INPUT],[w.IFRAME,r.IFRAME],[w.KEYGEN,r.KEYGEN],[w.LABEL,r.LABEL],[w.LI,r.LI],[w.LINK,r.LINK],[w.LISTING,r.LISTING],[w.MAIN,r.MAIN],[w.MALIGNMARK,r.MALIGNMARK],[w.MARQUEE,r.MARQUEE],[w.MATH,r.MATH],[w.MENU,r.MENU],[w.META,r.META],[w.MGLYPH,r.MGLYPH],[w.MI,r.MI],[w.MO,r.MO],[w.MN,r.MN],[w.MS,r.MS],[w.MTEXT,r.MTEXT],[w.NAV,r.NAV],[w.NOBR,r.NOBR],[w.NOFRAMES,r.NOFRAMES],[w.NOEMBED,r.NOEMBED],[w.NOSCRIPT,r.NOSCRIPT],[w.OBJECT,r.OBJECT],[w.OL,r.OL],[w.OPTGROUP,r.OPTGROUP],[w.OPTION,r.OPTION],[w.P,r.P],[w.PARAM,r.PARAM],[w.PLAINTEXT,r.PLAINTEXT],[w.PRE,r.PRE],[w.RB,r.RB],[w.RP,r.RP],[w.RT,r.RT],[w.RTC,r.RTC],[w.RUBY,r.RUBY],[w.S,r.S],[w.SCRIPT,r.SCRIPT],[w.SEARCH,r.SEARCH],[w.SECTION,r.SECTION],[w.SELECT,r.SELECT],[w.SOURCE,r.SOURCE],[w.SMALL,r.SMALL],[w.SPAN,r.SPAN],[w.STRIKE,r.STRIKE],[w.STRONG,r.STRONG],[w.STYLE,r.STYLE],[w.SUB,r.SUB],[w.SUMMARY,r.SUMMARY],[w.SUP,r.SUP],[w.TABLE,r.TABLE],[w.TBODY,r.TBODY],[w.TEMPLATE,r.TEMPLATE],[w.TEXTAREA,r.TEXTAREA],[w.TFOOT,r.TFOOT],[w.TD,r.TD],[w.TH,r.TH],[w.THEAD,r.THEAD],[w.TITLE,r.TITLE],[w.TR,r.TR],[w.TRACK,r.TRACK],[w.TT,r.TT],[w.U,r.U],[w.UL,r.UL],[w.SVG,r.SVG],[w.VAR,r.VAR],[w.WBR,r.WBR],[w.XMP,r.XMP]]);function os(s){var i;return(i=nd.get(s))!==null&&i!==void 0?i:r.UNKNOWN}var H=r,vr={[o.HTML]:new Set([H.ADDRESS,H.APPLET,H.AREA,H.ARTICLE,H.ASIDE,H.BASE,H.BASEFONT,H.BGSOUND,H.BLOCKQUOTE,H.BODY,H.BR,H.BUTTON,H.CAPTION,H.CENTER,H.COL,H.COLGROUP,H.DD,H.DETAILS,H.DIR,H.DIV,H.DL,H.DT,H.EMBED,H.FIELDSET,H.FIGCAPTION,H.FIGURE,H.FOOTER,H.FORM,H.FRAME,H.FRAMESET,H.H1,H.H2,H.H3,H.H4,H.H5,H.H6,H.HEAD,H.HEADER,H.HGROUP,H.HR,H.HTML,H.IFRAME,H.IMG,H.INPUT,H.LI,H.LINK,H.LISTING,H.MAIN,H.MARQUEE,H.MENU,H.META,H.NAV,H.NOEMBED,H.NOFRAMES,H.NOSCRIPT,H.OBJECT,H.OL,H.P,H.PARAM,H.PLAINTEXT,H.PRE,H.SCRIPT,H.SECTION,H.SELECT,H.SOURCE,H.STYLE,H.SUMMARY,H.TABLE,H.TBODY,H.TD,H.TEMPLATE,H.TEXTAREA,H.TFOOT,H.TH,H.THEAD,H.TITLE,H.TR,H.TRACK,H.UL,H.WBR,H.XMP]),[o.MATHML]:new Set([H.MI,H.MO,H.MN,H.MS,H.MTEXT,H.ANNOTATION_XML]),[o.SVG]:new Set([H.TITLE,H.FOREIGN_OBJECT,H.DESC]),[o.XLINK]:new Set,[o.XML]:new Set,[o.XMLNS]:new Set},ns=new Set([H.H1,H.H2,H.H3,H.H4,H.H5,H.H6]),Uv=new Set([w.STYLE,w.SCRIPT,w.XMP,w.IFRAME,w.NOEMBED,w.NOFRAMES,w.PLAINTEXT]);var v;(function(s){s[s.DATA=0]="DATA",s[s.RCDATA=1]="RCDATA",s[s.RAWTEXT=2]="RAWTEXT",s[s.SCRIPT_DATA=3]="SCRIPT_DATA",s[s.PLAINTEXT=4]="PLAINTEXT",s[s.TAG_OPEN=5]="TAG_OPEN",s[s.END_TAG_OPEN=6]="END_TAG_OPEN",s[s.TAG_NAME=7]="TAG_NAME",s[s.RCDATA_LESS_THAN_SIGN=8]="RCDATA_LESS_THAN_SIGN",s[s.RCDATA_END_TAG_OPEN=9]="RCDATA_END_TAG_OPEN",s[s.RCDATA_END_TAG_NAME=10]="RCDATA_END_TAG_NAME",s[s.RAWTEXT_LESS_THAN_SIGN=11]="RAWTEXT_LESS_THAN_SIGN",s[s.RAWTEXT_END_TAG_OPEN=12]="RAWTEXT_END_TAG_OPEN",s[s.RAWTEXT_END_TAG_NAME=13]="RAWTEXT_END_TAG_NAME",s[s.SCRIPT_DATA_LESS_THAN_SIGN=14]="SCRIPT_DATA_LESS_THAN_SIGN",s[s.SCRIPT_DATA_END_TAG_OPEN=15]="SCRIPT_DATA_END_TAG_OPEN",s[s.SCRIPT_DATA_END_TAG_NAME=16]="SCRIPT_DATA_END_TAG_NAME",s[s.SCRIPT_DATA_ESCAPE_START=17]="SCRIPT_DATA_ESCAPE_START",s[s.SCRIPT_DATA_ESCAPE_START_DASH=18]="SCRIPT_DATA_ESCAPE_START_DASH",s[s.SCRIPT_DATA_ESCAPED=19]="SCRIPT_DATA_ESCAPED",s[s.SCRIPT_DATA_ESCAPED_DASH=20]="SCRIPT_DATA_ESCAPED_DASH",s[s.SCRIPT_DATA_ESCAPED_DASH_DASH=21]="SCRIPT_DATA_ESCAPED_DASH_DASH",s[s.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN=22]="SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN",s[s.SCRIPT_DATA_ESCAPED_END_TAG_OPEN=23]="SCRIPT_DATA_ESCAPED_END_TAG_OPEN",s[s.SCRIPT_DATA_ESCAPED_END_TAG_NAME=24]="SCRIPT_DATA_ESCAPED_END_TAG_NAME",s[s.SCRIPT_DATA_DOUBLE_ESCAPE_START=25]="SCRIPT_DATA_DOUBLE_ESCAPE_START",s[s.SCRIPT_DATA_DOUBLE_ESCAPED=26]="SCRIPT_DATA_DOUBLE_ESCAPED",s[s.SCRIPT_DATA_DOUBLE_ESCAPED_DASH=27]="SCRIPT_DATA_DOUBLE_ESCAPED_DASH",s[s.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH=28]="SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH",s[s.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN=29]="SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN",s[s.SCRIPT_DATA_DOUBLE_ESCAPE_END=30]="SCRIPT_DATA_DOUBLE_ESCAPE_END",s[s.BEFORE_ATTRIBUTE_NAME=31]="BEFORE_ATTRIBUTE_NAME",s[s.ATTRIBUTE_NAME=32]="ATTRIBUTE_NAME",s[s.AFTER_ATTRIBUTE_NAME=33]="AFTER_ATTRIBUTE_NAME",s[s.BEFORE_ATTRIBUTE_VALUE=34]="BEFORE_ATTRIBUTE_VALUE",s[s.ATTRIBUTE_VALUE_DOUBLE_QUOTED=35]="ATTRIBUTE_VALUE_DOUBLE_QUOTED",s[s.ATTRIBUTE_VALUE_SINGLE_QUOTED=36]="ATTRIBUTE_VALUE_SINGLE_QUOTED",s[s.ATTRIBUTE_VALUE_UNQUOTED=37]="ATTRIBUTE_VALUE_UNQUOTED",s[s.AFTER_ATTRIBUTE_VALUE_QUOTED=38]="AFTER_ATTRIBUTE_VALUE_QUOTED",s[s.SELF_CLOSING_START_TAG=39]="SELF_CLOSING_START_TAG",s[s.BOGUS_COMMENT=40]="BOGUS_COMMENT",s[s.MARKUP_DECLARATION_OPEN=41]="MARKUP_DECLARATION_OPEN",s[s.COMMENT_START=42]="COMMENT_START",s[s.COMMENT_START_DASH=43]="COMMENT_START_DASH",s[s.COMMENT=44]="COMMENT",s[s.COMMENT_LESS_THAN_SIGN=45]="COMMENT_LESS_THAN_SIGN",s[s.COMMENT_LESS_THAN_SIGN_BANG=46]="COMMENT_LESS_THAN_SIGN_BANG",s[s.COMMENT_LESS_THAN_SIGN_BANG_DASH=47]="COMMENT_LESS_THAN_SIGN_BANG_DASH",s[s.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH=48]="COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH",s[s.COMMENT_END_DASH=49]="COMMENT_END_DASH",s[s.COMMENT_END=50]="COMMENT_END",s[s.COMMENT_END_BANG=51]="COMMENT_END_BANG",s[s.DOCTYPE=52]="DOCTYPE",s[s.BEFORE_DOCTYPE_NAME=53]="BEFORE_DOCTYPE_NAME",s[s.DOCTYPE_NAME=54]="DOCTYPE_NAME",s[s.AFTER_DOCTYPE_NAME=55]="AFTER_DOCTYPE_NAME",s[s.AFTER_DOCTYPE_PUBLIC_KEYWORD=56]="AFTER_DOCTYPE_PUBLIC_KEYWORD",s[s.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER=57]="BEFORE_DOCTYPE_PUBLIC_IDENTIFIER",s[s.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED=58]="DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED",s[s.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED=59]="DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED",s[s.AFTER_DOCTYPE_PUBLIC_IDENTIFIER=60]="AFTER_DOCTYPE_PUBLIC_IDENTIFIER",s[s.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS=61]="BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS",s[s.AFTER_DOCTYPE_SYSTEM_KEYWORD=62]="AFTER_DOCTYPE_SYSTEM_KEYWORD",s[s.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER=63]="BEFORE_DOCTYPE_SYSTEM_IDENTIFIER",s[s.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED=64]="DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED",s[s.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED=65]="DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED",s[s.AFTER_DOCTYPE_SYSTEM_IDENTIFIER=66]="AFTER_DOCTYPE_SYSTEM_IDENTIFIER",s[s.BOGUS_DOCTYPE=67]="BOGUS_DOCTYPE",s[s.CDATA_SECTION=68]="CDATA_SECTION",s[s.CDATA_SECTION_BRACKET=69]="CDATA_SECTION_BRACKET",s[s.CDATA_SECTION_END=70]="CDATA_SECTION_END",s[s.CHARACTER_REFERENCE=71]="CHARACTER_REFERENCE",s[s.AMBIGUOUS_AMPERSAND=72]="AMBIGUOUS_AMPERSAND"})(v||(v={}));var N={DATA:v.DATA,RCDATA:v.RCDATA,RAWTEXT:v.RAWTEXT,SCRIPT_DATA:v.SCRIPT_DATA,PLAINTEXT:v.PLAINTEXT,CDATA_SECTION:v.CDATA_SECTION};function Od(s){return s>=u.DIGIT_0&&s<=u.DIGIT_9}function Cs(s){return s>=u.LATIN_CAPITAL_A&&s<=u.LATIN_CAPITAL_Z}function Md(s){return s>=u.LATIN_SMALL_A&&s<=u.LATIN_SMALL_Z}function bs(s){return Md(s)||Cs(s)}function cr(s){return bs(s)||Od(s)}function ci(s){return s+32}function tr(s){return s===u.SPACE||s===u.LINE_FEED||s===u.TABULATION||s===u.FORM_FEED}function lr(s){return tr(s)||s===u.SOLIDUS||s===u.GREATER_THAN_SIGN}function Nd(s){if(s===u.NULL)return h.nullCharacterReference;else if(s>1114111)return h.characterReferenceOutsideUnicodeRange;else if(mi(s))return h.surrogateCharacterReference;else if(fi(s))return h.noncharacterCharacterReference;else if(ui(s)||s===u.CARRIAGE_RETURN)return h.controlCharacterReference;return null}class li{constructor(s,i){this.options=s,this.handler=i,this.paused=!1,this.inLoop=!1,this.inForeignNode=!1,this.lastStartTagName="",this.active=!1,this.state=v.DATA,this.returnState=v.DATA,this.entityStartPos=0,this.consumedAfterSnapshot=-1,this.currentCharacterToken=null,this.currentToken=null,this.currentAttr={name:"",value:""},this.preprocessor=new Ii(i),this.currentLocation=this.getCurrentLocation(-1),this.entityDecoder=new Gi(Di,(a,e)=>{this.preprocessor.pos=this.entityStartPos+e-1,this._flushCodePointConsumedAsCharacterReference(a)},i.onParseError?{missingSemicolonAfterCharacterReference:()=>{this._err(h.missingSemicolonAfterCharacterReference,1)},absenceOfDigitsInNumericCharacterReference:(a)=>{this._err(h.absenceOfDigitsInNumericCharacterReference,this.entityStartPos-this.preprocessor.pos+a)},validateNumericCharacterReference:(a)=>{let e=Nd(a);if(e)this._err(e,1)}}:void 0)}_err(s,i=0){var a,e;(e=(a=this.handler).onParseError)===null||e===void 0||e.call(a,this.preprocessor.getError(s,i))}getCurrentLocation(s){if(!this.options.sourceCodeLocationInfo)return null;return{startLine:this.preprocessor.line,startCol:this.preprocessor.col-s,startOffset:this.preprocessor.offset-s,endLine:-1,endCol:-1,endOffset:-1}}_runParsingLoop(){if(this.inLoop)return;this.inLoop=!0;while(this.active&&!this.paused){this.consumedAfterSnapshot=0;let s=this._consume();if(!this._ensureHibernation())this._callState(s)}this.inLoop=!1}pause(){this.paused=!0}resume(s){if(!this.paused)throw Error("Parser was already resumed");if(this.paused=!1,this.inLoop)return;if(this._runParsingLoop(),!this.paused)s===null||s===void 0||s()}write(s,i,a){if(this.active=!0,this.preprocessor.write(s,i),this._runParsingLoop(),!this.paused)a===null||a===void 0||a()}insertHtmlAtCurrentPos(s){this.active=!0,this.preprocessor.insertHtmlAtCurrentPos(s),this._runParsingLoop()}_ensureHibernation(){if(this.preprocessor.endOfChunkHit)return this.preprocessor.retreat(this.consumedAfterSnapshot),this.consumedAfterSnapshot=0,this.active=!1,!0;return!1}_consume(){return this.consumedAfterSnapshot++,this.preprocessor.advance()}_advanceBy(s){this.consumedAfterSnapshot+=s;for(let i=0;i<s;i++)this.preprocessor.advance()}_consumeSequenceIfMatch(s,i){if(this.preprocessor.startsWith(s,i))return this._advanceBy(s.length-1),!0;return!1}_createStartTagToken(){this.currentToken={type:Z.START_TAG,tagName:"",tagID:r.UNKNOWN,selfClosing:!1,ackSelfClosing:!1,attrs:[],location:this.getCurrentLocation(1)}}_createEndTagToken(){this.currentToken={type:Z.END_TAG,tagName:"",tagID:r.UNKNOWN,selfClosing:!1,ackSelfClosing:!1,attrs:[],location:this.getCurrentLocation(2)}}_createCommentToken(s){this.currentToken={type:Z.COMMENT,data:"",location:this.getCurrentLocation(s)}}_createDoctypeToken(s){this.currentToken={type:Z.DOCTYPE,name:s,forceQuirks:!1,publicId:null,systemId:null,location:this.currentLocation}}_createCharacterToken(s,i){this.currentCharacterToken={type:s,chars:i,location:this.currentLocation}}_createAttr(s){this.currentAttr={name:s,value:""},this.currentLocation=this.getCurrentLocation(0)}_leaveAttrName(){var s,i;let a=this.currentToken;if(vi(a,this.currentAttr.name)===null){if(a.attrs.push(this.currentAttr),a.location&&this.currentLocation){let e=(s=(i=a.location).attrs)!==null&&s!==void 0?s:i.attrs=Object.create(null);e[this.currentAttr.name]=this.currentLocation,this._leaveAttrValue()}}else this._err(h.duplicateAttribute)}_leaveAttrValue(){if(this.currentLocation)this.currentLocation.endLine=this.preprocessor.line,this.currentLocation.endCol=this.preprocessor.col,this.currentLocation.endOffset=this.preprocessor.offset}prepareToken(s){if(this._emitCurrentCharacterToken(s.location),this.currentToken=null,s.location)s.location.endLine=this.preprocessor.line,s.location.endCol=this.preprocessor.col+1,s.location.endOffset=this.preprocessor.offset+1;this.currentLocation=this.getCurrentLocation(-1)}emitCurrentTagToken(){let s=this.currentToken;if(this.prepareToken(s),s.tagID=os(s.tagName),s.type===Z.START_TAG)this.lastStartTagName=s.tagName,this.handler.onStartTag(s);else{if(s.attrs.length>0)this._err(h.endTagWithAttributes);if(s.selfClosing)this._err(h.endTagWithTrailingSolidus);this.handler.onEndTag(s)}this.preprocessor.dropParsedChunk()}emitCurrentComment(s){this.prepareToken(s),this.handler.onComment(s),this.preprocessor.dropParsedChunk()}emitCurrentDoctype(s){this.prepareToken(s),this.handler.onDoctype(s),this.preprocessor.dropParsedChunk()}_emitCurrentCharacterToken(s){if(this.currentCharacterToken){if(s&&this.currentCharacterToken.location)this.currentCharacterToken.location.endLine=s.startLine,this.currentCharacterToken.location.endCol=s.startCol,this.currentCharacterToken.location.endOffset=s.startOffset;switch(this.currentCharacterToken.type){case Z.CHARACTER:{this.handler.onCharacter(this.currentCharacterToken);break}case Z.NULL_CHARACTER:{this.handler.onNullCharacter(this.currentCharacterToken);break}case Z.WHITESPACE_CHARACTER:{this.handler.onWhitespaceCharacter(this.currentCharacterToken);break}}this.currentCharacterToken=null}}_emitEOFToken(){let s=this.getCurrentLocation(0);if(s)s.endLine=s.startLine,s.endCol=s.startCol,s.endOffset=s.startOffset;this._emitCurrentCharacterToken(s),this.handler.onEof({type:Z.EOF,location:s}),this.active=!1}_appendCharToCurrentCharacterToken(s,i){if(this.currentCharacterToken)if(this.currentCharacterToken.type===s){this.currentCharacterToken.chars+=i;return}else this.currentLocation=this.getCurrentLocation(0),this._emitCurrentCharacterToken(this.currentLocation),this.preprocessor.dropParsedChunk();this._createCharacterToken(s,i)}_emitCodePoint(s){let i=tr(s)?Z.WHITESPACE_CHARACTER:s===u.NULL?Z.NULL_CHARACTER:Z.CHARACTER;this._appendCharToCurrentCharacterToken(i,s<65536?String.fromCharCode(s):String.fromCodePoint(s))}_emitChars(s){this._appendCharToCurrentCharacterToken(Z.CHARACTER,s)}_startCharacterReference(){this.returnState=this.state,this.state=v.CHARACTER_REFERENCE,this.entityStartPos=this.preprocessor.pos,this.entityDecoder.startEntity(this._isCharacterReferenceInAttribute()?ds.Attribute:ds.Legacy)}_isCharacterReferenceInAttribute(){return this.returnState===v.ATTRIBUTE_VALUE_DOUBLE_QUOTED||this.returnState===v.ATTRIBUTE_VALUE_SINGLE_QUOTED||this.returnState===v.ATTRIBUTE_VALUE_UNQUOTED}_flushCodePointConsumedAsCharacterReference(s){if(this._isCharacterReferenceInAttribute())this.currentAttr.value+=String.fromCodePoint(s);else this._emitCodePoint(s)}_callState(s){switch(this.state){case v.DATA:{this._stateData(s);break}case v.RCDATA:{this._stateRcdata(s);break}case v.RAWTEXT:{this._stateRawtext(s);break}case v.SCRIPT_DATA:{this._stateScriptData(s);break}case v.PLAINTEXT:{this._statePlaintext(s);break}case v.TAG_OPEN:{this._stateTagOpen(s);break}case v.END_TAG_OPEN:{this._stateEndTagOpen(s);break}case v.TAG_NAME:{this._stateTagName(s);break}case v.RCDATA_LESS_THAN_SIGN:{this._stateRcdataLessThanSign(s);break}case v.RCDATA_END_TAG_OPEN:{this._stateRcdataEndTagOpen(s);break}case v.RCDATA_END_TAG_NAME:{this._stateRcdataEndTagName(s);break}case v.RAWTEXT_LESS_THAN_SIGN:{this._stateRawtextLessThanSign(s);break}case v.RAWTEXT_END_TAG_OPEN:{this._stateRawtextEndTagOpen(s);break}case v.RAWTEXT_END_TAG_NAME:{this._stateRawtextEndTagName(s);break}case v.SCRIPT_DATA_LESS_THAN_SIGN:{this._stateScriptDataLessThanSign(s);break}case v.SCRIPT_DATA_END_TAG_OPEN:{this._stateScriptDataEndTagOpen(s);break}case v.SCRIPT_DATA_END_TAG_NAME:{this._stateScriptDataEndTagName(s);break}case v.SCRIPT_DATA_ESCAPE_START:{this._stateScriptDataEscapeStart(s);break}case v.SCRIPT_DATA_ESCAPE_START_DASH:{this._stateScriptDataEscapeStartDash(s);break}case v.SCRIPT_DATA_ESCAPED:{this._stateScriptDataEscaped(s);break}case v.SCRIPT_DATA_ESCAPED_DASH:{this._stateScriptDataEscapedDash(s);break}case v.SCRIPT_DATA_ESCAPED_DASH_DASH:{this._stateScriptDataEscapedDashDash(s);break}case v.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN:{this._stateScriptDataEscapedLessThanSign(s);break}case v.SCRIPT_DATA_ESCAPED_END_TAG_OPEN:{this._stateScriptDataEscapedEndTagOpen(s);break}case v.SCRIPT_DATA_ESCAPED_END_TAG_NAME:{this._stateScriptDataEscapedEndTagName(s);break}case v.SCRIPT_DATA_DOUBLE_ESCAPE_START:{this._stateScriptDataDoubleEscapeStart(s);break}case v.SCRIPT_DATA_DOUBLE_ESCAPED:{this._stateScriptDataDoubleEscaped(s);break}case v.SCRIPT_DATA_DOUBLE_ESCAPED_DASH:{this._stateScriptDataDoubleEscapedDash(s);break}case v.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH:{this._stateScriptDataDoubleEscapedDashDash(s);break}case v.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN:{this._stateScriptDataDoubleEscapedLessThanSign(s);break}case v.SCRIPT_DATA_DOUBLE_ESCAPE_END:{this._stateScriptDataDoubleEscapeEnd(s);break}case v.BEFORE_ATTRIBUTE_NAME:{this._stateBeforeAttributeName(s);break}case v.ATTRIBUTE_NAME:{this._stateAttributeName(s);break}case v.AFTER_ATTRIBUTE_NAME:{this._stateAfterAttributeName(s);break}case v.BEFORE_ATTRIBUTE_VALUE:{this._stateBeforeAttributeValue(s);break}case v.ATTRIBUTE_VALUE_DOUBLE_QUOTED:{this._stateAttributeValueDoubleQuoted(s);break}case v.ATTRIBUTE_VALUE_SINGLE_QUOTED:{this._stateAttributeValueSingleQuoted(s);break}case v.ATTRIBUTE_VALUE_UNQUOTED:{this._stateAttributeValueUnquoted(s);break}case v.AFTER_ATTRIBUTE_VALUE_QUOTED:{this._stateAfterAttributeValueQuoted(s);break}case v.SELF_CLOSING_START_TAG:{this._stateSelfClosingStartTag(s);break}case v.BOGUS_COMMENT:{this._stateBogusComment(s);break}case v.MARKUP_DECLARATION_OPEN:{this._stateMarkupDeclarationOpen(s);break}case v.COMMENT_START:{this._stateCommentStart(s);break}case v.COMMENT_START_DASH:{this._stateCommentStartDash(s);break}case v.COMMENT:{this._stateComment(s);break}case v.COMMENT_LESS_THAN_SIGN:{this._stateCommentLessThanSign(s);break}case v.COMMENT_LESS_THAN_SIGN_BANG:{this._stateCommentLessThanSignBang(s);break}case v.COMMENT_LESS_THAN_SIGN_BANG_DASH:{this._stateCommentLessThanSignBangDash(s);break}case v.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH:{this._stateCommentLessThanSignBangDashDash(s);break}case v.COMMENT_END_DASH:{this._stateCommentEndDash(s);break}case v.COMMENT_END:{this._stateCommentEnd(s);break}case v.COMMENT_END_BANG:{this._stateCommentEndBang(s);break}case v.DOCTYPE:{this._stateDoctype(s);break}case v.BEFORE_DOCTYPE_NAME:{this._stateBeforeDoctypeName(s);break}case v.DOCTYPE_NAME:{this._stateDoctypeName(s);break}case v.AFTER_DOCTYPE_NAME:{this._stateAfterDoctypeName(s);break}case v.AFTER_DOCTYPE_PUBLIC_KEYWORD:{this._stateAfterDoctypePublicKeyword(s);break}case v.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER:{this._stateBeforeDoctypePublicIdentifier(s);break}case v.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED:{this._stateDoctypePublicIdentifierDoubleQuoted(s);break}case v.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED:{this._stateDoctypePublicIdentifierSingleQuoted(s);break}case v.AFTER_DOCTYPE_PUBLIC_IDENTIFIER:{this._stateAfterDoctypePublicIdentifier(s);break}case v.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS:{this._stateBetweenDoctypePublicAndSystemIdentifiers(s);break}case v.AFTER_DOCTYPE_SYSTEM_KEYWORD:{this._stateAfterDoctypeSystemKeyword(s);break}case v.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER:{this._stateBeforeDoctypeSystemIdentifier(s);break}case v.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED:{this._stateDoctypeSystemIdentifierDoubleQuoted(s);break}case v.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED:{this._stateDoctypeSystemIdentifierSingleQuoted(s);break}case v.AFTER_DOCTYPE_SYSTEM_IDENTIFIER:{this._stateAfterDoctypeSystemIdentifier(s);break}case v.BOGUS_DOCTYPE:{this._stateBogusDoctype(s);break}case v.CDATA_SECTION:{this._stateCdataSection(s);break}case v.CDATA_SECTION_BRACKET:{this._stateCdataSectionBracket(s);break}case v.CDATA_SECTION_END:{this._stateCdataSectionEnd(s);break}case v.CHARACTER_REFERENCE:{this._stateCharacterReference();break}case v.AMBIGUOUS_AMPERSAND:{this._stateAmbiguousAmpersand(s);break}default:throw Error("Unknown state")}}_stateData(s){switch(s){case u.LESS_THAN_SIGN:{this.state=v.TAG_OPEN;break}case u.AMPERSAND:{this._startCharacterReference();break}case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitCodePoint(s);break}case u.EOF:{this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateRcdata(s){switch(s){case u.AMPERSAND:{this._startCharacterReference();break}case u.LESS_THAN_SIGN:{this.state=v.RCDATA_LESS_THAN_SIGN;break}case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitChars(j);break}case u.EOF:{this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateRawtext(s){switch(s){case u.LESS_THAN_SIGN:{this.state=v.RAWTEXT_LESS_THAN_SIGN;break}case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitChars(j);break}case u.EOF:{this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateScriptData(s){switch(s){case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_LESS_THAN_SIGN;break}case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitChars(j);break}case u.EOF:{this._emitEOFToken();break}default:this._emitCodePoint(s)}}_statePlaintext(s){switch(s){case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitChars(j);break}case u.EOF:{this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateTagOpen(s){if(bs(s))this._createStartTagToken(),this.state=v.TAG_NAME,this._stateTagName(s);else switch(s){case u.EXCLAMATION_MARK:{this.state=v.MARKUP_DECLARATION_OPEN;break}case u.SOLIDUS:{this.state=v.END_TAG_OPEN;break}case u.QUESTION_MARK:{this._err(h.unexpectedQuestionMarkInsteadOfTagName),this._createCommentToken(1),this.state=v.BOGUS_COMMENT,this._stateBogusComment(s);break}case u.EOF:{this._err(h.eofBeforeTagName),this._emitChars("<"),this._emitEOFToken();break}default:this._err(h.invalidFirstCharacterOfTagName),this._emitChars("<"),this.state=v.DATA,this._stateData(s)}}_stateEndTagOpen(s){if(bs(s))this._createEndTagToken(),this.state=v.TAG_NAME,this._stateTagName(s);else switch(s){case u.GREATER_THAN_SIGN:{this._err(h.missingEndTagName),this.state=v.DATA;break}case u.EOF:{this._err(h.eofBeforeTagName),this._emitChars("</"),this._emitEOFToken();break}default:this._err(h.invalidFirstCharacterOfTagName),this._createCommentToken(2),this.state=v.BOGUS_COMMENT,this._stateBogusComment(s)}}_stateTagName(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this.state=v.BEFORE_ATTRIBUTE_NAME;break}case u.SOLIDUS:{this.state=v.SELF_CLOSING_START_TAG;break}case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentTagToken();break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.tagName+=j;break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:i.tagName+=String.fromCodePoint(Cs(s)?ci(s):s)}}_stateRcdataLessThanSign(s){if(s===u.SOLIDUS)this.state=v.RCDATA_END_TAG_OPEN;else this._emitChars("<"),this.state=v.RCDATA,this._stateRcdata(s)}_stateRcdataEndTagOpen(s){if(bs(s))this.state=v.RCDATA_END_TAG_NAME,this._stateRcdataEndTagName(s);else this._emitChars("</"),this.state=v.RCDATA,this._stateRcdata(s)}handleSpecialEndTag(s){if(!this.preprocessor.startsWith(this.lastStartTagName,!1))return!this._ensureHibernation();this._createEndTagToken();let i=this.currentToken;switch(i.tagName=this.lastStartTagName,this.preprocessor.peek(this.lastStartTagName.length)){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:return this._advanceBy(this.lastStartTagName.length),this.state=v.BEFORE_ATTRIBUTE_NAME,!1;case u.SOLIDUS:return this._advanceBy(this.lastStartTagName.length),this.state=v.SELF_CLOSING_START_TAG,!1;case u.GREATER_THAN_SIGN:return this._advanceBy(this.lastStartTagName.length),this.emitCurrentTagToken(),this.state=v.DATA,!1;default:return!this._ensureHibernation()}}_stateRcdataEndTagName(s){if(this.handleSpecialEndTag(s))this._emitChars("</"),this.state=v.RCDATA,this._stateRcdata(s)}_stateRawtextLessThanSign(s){if(s===u.SOLIDUS)this.state=v.RAWTEXT_END_TAG_OPEN;else this._emitChars("<"),this.state=v.RAWTEXT,this._stateRawtext(s)}_stateRawtextEndTagOpen(s){if(bs(s))this.state=v.RAWTEXT_END_TAG_NAME,this._stateRawtextEndTagName(s);else this._emitChars("</"),this.state=v.RAWTEXT,this._stateRawtext(s)}_stateRawtextEndTagName(s){if(this.handleSpecialEndTag(s))this._emitChars("</"),this.state=v.RAWTEXT,this._stateRawtext(s)}_stateScriptDataLessThanSign(s){switch(s){case u.SOLIDUS:{this.state=v.SCRIPT_DATA_END_TAG_OPEN;break}case u.EXCLAMATION_MARK:{this.state=v.SCRIPT_DATA_ESCAPE_START,this._emitChars("<!");break}default:this._emitChars("<"),this.state=v.SCRIPT_DATA,this._stateScriptData(s)}}_stateScriptDataEndTagOpen(s){if(bs(s))this.state=v.SCRIPT_DATA_END_TAG_NAME,this._stateScriptDataEndTagName(s);else this._emitChars("</"),this.state=v.SCRIPT_DATA,this._stateScriptData(s)}_stateScriptDataEndTagName(s){if(this.handleSpecialEndTag(s))this._emitChars("</"),this.state=v.SCRIPT_DATA,this._stateScriptData(s)}_stateScriptDataEscapeStart(s){if(s===u.HYPHEN_MINUS)this.state=v.SCRIPT_DATA_ESCAPE_START_DASH,this._emitChars("-");else this.state=v.SCRIPT_DATA,this._stateScriptData(s)}_stateScriptDataEscapeStartDash(s){if(s===u.HYPHEN_MINUS)this.state=v.SCRIPT_DATA_ESCAPED_DASH_DASH,this._emitChars("-");else this.state=v.SCRIPT_DATA,this._stateScriptData(s)}_stateScriptDataEscaped(s){switch(s){case u.HYPHEN_MINUS:{this.state=v.SCRIPT_DATA_ESCAPED_DASH,this._emitChars("-");break}case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;break}case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitChars(j);break}case u.EOF:{this._err(h.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateScriptDataEscapedDash(s){switch(s){case u.HYPHEN_MINUS:{this.state=v.SCRIPT_DATA_ESCAPED_DASH_DASH,this._emitChars("-");break}case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.state=v.SCRIPT_DATA_ESCAPED,this._emitChars(j);break}case u.EOF:{this._err(h.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break}default:this.state=v.SCRIPT_DATA_ESCAPED,this._emitCodePoint(s)}}_stateScriptDataEscapedDashDash(s){switch(s){case u.HYPHEN_MINUS:{this._emitChars("-");break}case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;break}case u.GREATER_THAN_SIGN:{this.state=v.SCRIPT_DATA,this._emitChars(">");break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.state=v.SCRIPT_DATA_ESCAPED,this._emitChars(j);break}case u.EOF:{this._err(h.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break}default:this.state=v.SCRIPT_DATA_ESCAPED,this._emitCodePoint(s)}}_stateScriptDataEscapedLessThanSign(s){if(s===u.SOLIDUS)this.state=v.SCRIPT_DATA_ESCAPED_END_TAG_OPEN;else if(bs(s))this._emitChars("<"),this.state=v.SCRIPT_DATA_DOUBLE_ESCAPE_START,this._stateScriptDataDoubleEscapeStart(s);else this._emitChars("<"),this.state=v.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(s)}_stateScriptDataEscapedEndTagOpen(s){if(bs(s))this.state=v.SCRIPT_DATA_ESCAPED_END_TAG_NAME,this._stateScriptDataEscapedEndTagName(s);else this._emitChars("</"),this.state=v.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(s)}_stateScriptDataEscapedEndTagName(s){if(this.handleSpecialEndTag(s))this._emitChars("</"),this.state=v.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(s)}_stateScriptDataDoubleEscapeStart(s){if(this.preprocessor.startsWith($.SCRIPT,!1)&&lr(this.preprocessor.peek($.SCRIPT.length))){this._emitCodePoint(s);for(let i=0;i<$.SCRIPT.length;i++)this._emitCodePoint(this._consume());this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED}else if(!this._ensureHibernation())this.state=v.SCRIPT_DATA_ESCAPED,this._stateScriptDataEscaped(s)}_stateScriptDataDoubleEscaped(s){switch(s){case u.HYPHEN_MINUS:{this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED_DASH,this._emitChars("-");break}case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN,this._emitChars("<");break}case u.NULL:{this._err(h.unexpectedNullCharacter),this._emitChars(j);break}case u.EOF:{this._err(h.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateScriptDataDoubleEscapedDash(s){switch(s){case u.HYPHEN_MINUS:{this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH,this._emitChars("-");break}case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN,this._emitChars("<");break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitChars(j);break}case u.EOF:{this._err(h.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break}default:this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitCodePoint(s)}}_stateScriptDataDoubleEscapedDashDash(s){switch(s){case u.HYPHEN_MINUS:{this._emitChars("-");break}case u.LESS_THAN_SIGN:{this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN,this._emitChars("<");break}case u.GREATER_THAN_SIGN:{this.state=v.SCRIPT_DATA,this._emitChars(">");break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitChars(j);break}case u.EOF:{this._err(h.eofInScriptHtmlCommentLikeText),this._emitEOFToken();break}default:this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED,this._emitCodePoint(s)}}_stateScriptDataDoubleEscapedLessThanSign(s){if(s===u.SOLIDUS)this.state=v.SCRIPT_DATA_DOUBLE_ESCAPE_END,this._emitChars("/");else this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED,this._stateScriptDataDoubleEscaped(s)}_stateScriptDataDoubleEscapeEnd(s){if(this.preprocessor.startsWith($.SCRIPT,!1)&&lr(this.preprocessor.peek($.SCRIPT.length))){this._emitCodePoint(s);for(let i=0;i<$.SCRIPT.length;i++)this._emitCodePoint(this._consume());this.state=v.SCRIPT_DATA_ESCAPED}else if(!this._ensureHibernation())this.state=v.SCRIPT_DATA_DOUBLE_ESCAPED,this._stateScriptDataDoubleEscaped(s)}_stateBeforeAttributeName(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.SOLIDUS:case u.GREATER_THAN_SIGN:case u.EOF:{this.state=v.AFTER_ATTRIBUTE_NAME,this._stateAfterAttributeName(s);break}case u.EQUALS_SIGN:{this._err(h.unexpectedEqualsSignBeforeAttributeName),this._createAttr("="),this.state=v.ATTRIBUTE_NAME;break}default:this._createAttr(""),this.state=v.ATTRIBUTE_NAME,this._stateAttributeName(s)}}_stateAttributeName(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:case u.SOLIDUS:case u.GREATER_THAN_SIGN:case u.EOF:{this._leaveAttrName(),this.state=v.AFTER_ATTRIBUTE_NAME,this._stateAfterAttributeName(s);break}case u.EQUALS_SIGN:{this._leaveAttrName(),this.state=v.BEFORE_ATTRIBUTE_VALUE;break}case u.QUOTATION_MARK:case u.APOSTROPHE:case u.LESS_THAN_SIGN:{this._err(h.unexpectedCharacterInAttributeName),this.currentAttr.name+=String.fromCodePoint(s);break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.currentAttr.name+=j;break}default:this.currentAttr.name+=String.fromCodePoint(Cs(s)?ci(s):s)}}_stateAfterAttributeName(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.SOLIDUS:{this.state=v.SELF_CLOSING_START_TAG;break}case u.EQUALS_SIGN:{this.state=v.BEFORE_ATTRIBUTE_VALUE;break}case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentTagToken();break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:this._createAttr(""),this.state=v.ATTRIBUTE_NAME,this._stateAttributeName(s)}}_stateBeforeAttributeValue(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.QUOTATION_MARK:{this.state=v.ATTRIBUTE_VALUE_DOUBLE_QUOTED;break}case u.APOSTROPHE:{this.state=v.ATTRIBUTE_VALUE_SINGLE_QUOTED;break}case u.GREATER_THAN_SIGN:{this._err(h.missingAttributeValue),this.state=v.DATA,this.emitCurrentTagToken();break}default:this.state=v.ATTRIBUTE_VALUE_UNQUOTED,this._stateAttributeValueUnquoted(s)}}_stateAttributeValueDoubleQuoted(s){switch(s){case u.QUOTATION_MARK:{this.state=v.AFTER_ATTRIBUTE_VALUE_QUOTED;break}case u.AMPERSAND:{this._startCharacterReference();break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.currentAttr.value+=j;break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:this.currentAttr.value+=String.fromCodePoint(s)}}_stateAttributeValueSingleQuoted(s){switch(s){case u.APOSTROPHE:{this.state=v.AFTER_ATTRIBUTE_VALUE_QUOTED;break}case u.AMPERSAND:{this._startCharacterReference();break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.currentAttr.value+=j;break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:this.currentAttr.value+=String.fromCodePoint(s)}}_stateAttributeValueUnquoted(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this._leaveAttrValue(),this.state=v.BEFORE_ATTRIBUTE_NAME;break}case u.AMPERSAND:{this._startCharacterReference();break}case u.GREATER_THAN_SIGN:{this._leaveAttrValue(),this.state=v.DATA,this.emitCurrentTagToken();break}case u.NULL:{this._err(h.unexpectedNullCharacter),this.currentAttr.value+=j;break}case u.QUOTATION_MARK:case u.APOSTROPHE:case u.LESS_THAN_SIGN:case u.EQUALS_SIGN:case u.GRAVE_ACCENT:{this._err(h.unexpectedCharacterInUnquotedAttributeValue),this.currentAttr.value+=String.fromCodePoint(s);break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:this.currentAttr.value+=String.fromCodePoint(s)}}_stateAfterAttributeValueQuoted(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this._leaveAttrValue(),this.state=v.BEFORE_ATTRIBUTE_NAME;break}case u.SOLIDUS:{this._leaveAttrValue(),this.state=v.SELF_CLOSING_START_TAG;break}case u.GREATER_THAN_SIGN:{this._leaveAttrValue(),this.state=v.DATA,this.emitCurrentTagToken();break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:this._err(h.missingWhitespaceBetweenAttributes),this.state=v.BEFORE_ATTRIBUTE_NAME,this._stateBeforeAttributeName(s)}}_stateSelfClosingStartTag(s){switch(s){case u.GREATER_THAN_SIGN:{let i=this.currentToken;i.selfClosing=!0,this.state=v.DATA,this.emitCurrentTagToken();break}case u.EOF:{this._err(h.eofInTag),this._emitEOFToken();break}default:this._err(h.unexpectedSolidusInTag),this.state=v.BEFORE_ATTRIBUTE_NAME,this._stateBeforeAttributeName(s)}}_stateBogusComment(s){let i=this.currentToken;switch(s){case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentComment(i);break}case u.EOF:{this.emitCurrentComment(i),this._emitEOFToken();break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.data+=j;break}default:i.data+=String.fromCodePoint(s)}}_stateMarkupDeclarationOpen(s){if(this._consumeSequenceIfMatch($.DASH_DASH,!0))this._createCommentToken($.DASH_DASH.length+1),this.state=v.COMMENT_START;else if(this._consumeSequenceIfMatch($.DOCTYPE,!1))this.currentLocation=this.getCurrentLocation($.DOCTYPE.length+1),this.state=v.DOCTYPE;else if(this._consumeSequenceIfMatch($.CDATA_START,!0))if(this.inForeignNode)this.state=v.CDATA_SECTION;else this._err(h.cdataInHtmlContent),this._createCommentToken($.CDATA_START.length+1),this.currentToken.data="[CDATA[",this.state=v.BOGUS_COMMENT;else if(!this._ensureHibernation())this._err(h.incorrectlyOpenedComment),this._createCommentToken(2),this.state=v.BOGUS_COMMENT,this._stateBogusComment(s)}_stateCommentStart(s){switch(s){case u.HYPHEN_MINUS:{this.state=v.COMMENT_START_DASH;break}case u.GREATER_THAN_SIGN:{this._err(h.abruptClosingOfEmptyComment),this.state=v.DATA;let i=this.currentToken;this.emitCurrentComment(i);break}default:this.state=v.COMMENT,this._stateComment(s)}}_stateCommentStartDash(s){let i=this.currentToken;switch(s){case u.HYPHEN_MINUS:{this.state=v.COMMENT_END;break}case u.GREATER_THAN_SIGN:{this._err(h.abruptClosingOfEmptyComment),this.state=v.DATA,this.emitCurrentComment(i);break}case u.EOF:{this._err(h.eofInComment),this.emitCurrentComment(i),this._emitEOFToken();break}default:i.data+="-",this.state=v.COMMENT,this._stateComment(s)}}_stateComment(s){let i=this.currentToken;switch(s){case u.HYPHEN_MINUS:{this.state=v.COMMENT_END_DASH;break}case u.LESS_THAN_SIGN:{i.data+="<",this.state=v.COMMENT_LESS_THAN_SIGN;break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.data+=j;break}case u.EOF:{this._err(h.eofInComment),this.emitCurrentComment(i),this._emitEOFToken();break}default:i.data+=String.fromCodePoint(s)}}_stateCommentLessThanSign(s){let i=this.currentToken;switch(s){case u.EXCLAMATION_MARK:{i.data+="!",this.state=v.COMMENT_LESS_THAN_SIGN_BANG;break}case u.LESS_THAN_SIGN:{i.data+="<";break}default:this.state=v.COMMENT,this._stateComment(s)}}_stateCommentLessThanSignBang(s){if(s===u.HYPHEN_MINUS)this.state=v.COMMENT_LESS_THAN_SIGN_BANG_DASH;else this.state=v.COMMENT,this._stateComment(s)}_stateCommentLessThanSignBangDash(s){if(s===u.HYPHEN_MINUS)this.state=v.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH;else this.state=v.COMMENT_END_DASH,this._stateCommentEndDash(s)}_stateCommentLessThanSignBangDashDash(s){if(s!==u.GREATER_THAN_SIGN&&s!==u.EOF)this._err(h.nestedComment);this.state=v.COMMENT_END,this._stateCommentEnd(s)}_stateCommentEndDash(s){let i=this.currentToken;switch(s){case u.HYPHEN_MINUS:{this.state=v.COMMENT_END;break}case u.EOF:{this._err(h.eofInComment),this.emitCurrentComment(i),this._emitEOFToken();break}default:i.data+="-",this.state=v.COMMENT,this._stateComment(s)}}_stateCommentEnd(s){let i=this.currentToken;switch(s){case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentComment(i);break}case u.EXCLAMATION_MARK:{this.state=v.COMMENT_END_BANG;break}case u.HYPHEN_MINUS:{i.data+="-";break}case u.EOF:{this._err(h.eofInComment),this.emitCurrentComment(i),this._emitEOFToken();break}default:i.data+="--",this.state=v.COMMENT,this._stateComment(s)}}_stateCommentEndBang(s){let i=this.currentToken;switch(s){case u.HYPHEN_MINUS:{i.data+="--!",this.state=v.COMMENT_END_DASH;break}case u.GREATER_THAN_SIGN:{this._err(h.incorrectlyClosedComment),this.state=v.DATA,this.emitCurrentComment(i);break}case u.EOF:{this._err(h.eofInComment),this.emitCurrentComment(i),this._emitEOFToken();break}default:i.data+="--!",this.state=v.COMMENT,this._stateComment(s)}}_stateDoctype(s){switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this.state=v.BEFORE_DOCTYPE_NAME;break}case u.GREATER_THAN_SIGN:{this.state=v.BEFORE_DOCTYPE_NAME,this._stateBeforeDoctypeName(s);break}case u.EOF:{this._err(h.eofInDoctype),this._createDoctypeToken(null);let i=this.currentToken;i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingWhitespaceBeforeDoctypeName),this.state=v.BEFORE_DOCTYPE_NAME,this._stateBeforeDoctypeName(s)}}_stateBeforeDoctypeName(s){if(Cs(s))this._createDoctypeToken(String.fromCharCode(ci(s))),this.state=v.DOCTYPE_NAME;else switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.NULL:{this._err(h.unexpectedNullCharacter),this._createDoctypeToken(j),this.state=v.DOCTYPE_NAME;break}case u.GREATER_THAN_SIGN:{this._err(h.missingDoctypeName),this._createDoctypeToken(null);let i=this.currentToken;i.forceQuirks=!0,this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.EOF:{this._err(h.eofInDoctype),this._createDoctypeToken(null);let i=this.currentToken;i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._createDoctypeToken(String.fromCodePoint(s)),this.state=v.DOCTYPE_NAME}}_stateDoctypeName(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this.state=v.AFTER_DOCTYPE_NAME;break}case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.name+=j;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:i.name+=String.fromCodePoint(Cs(s)?ci(s):s)}}_stateAfterDoctypeName(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:if(this._consumeSequenceIfMatch($.PUBLIC,!1))this.state=v.AFTER_DOCTYPE_PUBLIC_KEYWORD;else if(this._consumeSequenceIfMatch($.SYSTEM,!1))this.state=v.AFTER_DOCTYPE_SYSTEM_KEYWORD;else if(!this._ensureHibernation())this._err(h.invalidCharacterSequenceAfterDoctypeName),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateAfterDoctypePublicKeyword(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this.state=v.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER;break}case u.QUOTATION_MARK:{this._err(h.missingWhitespaceAfterDoctypePublicKeyword),i.publicId="",this.state=v.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED;break}case u.APOSTROPHE:{this._err(h.missingWhitespaceAfterDoctypePublicKeyword),i.publicId="",this.state=v.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED;break}case u.GREATER_THAN_SIGN:{this._err(h.missingDoctypePublicIdentifier),i.forceQuirks=!0,this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingQuoteBeforeDoctypePublicIdentifier),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateBeforeDoctypePublicIdentifier(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.QUOTATION_MARK:{i.publicId="",this.state=v.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED;break}case u.APOSTROPHE:{i.publicId="",this.state=v.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED;break}case u.GREATER_THAN_SIGN:{this._err(h.missingDoctypePublicIdentifier),i.forceQuirks=!0,this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingQuoteBeforeDoctypePublicIdentifier),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateDoctypePublicIdentifierDoubleQuoted(s){let i=this.currentToken;switch(s){case u.QUOTATION_MARK:{this.state=v.AFTER_DOCTYPE_PUBLIC_IDENTIFIER;break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.publicId+=j;break}case u.GREATER_THAN_SIGN:{this._err(h.abruptDoctypePublicIdentifier),i.forceQuirks=!0,this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:i.publicId+=String.fromCodePoint(s)}}_stateDoctypePublicIdentifierSingleQuoted(s){let i=this.currentToken;switch(s){case u.APOSTROPHE:{this.state=v.AFTER_DOCTYPE_PUBLIC_IDENTIFIER;break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.publicId+=j;break}case u.GREATER_THAN_SIGN:{this._err(h.abruptDoctypePublicIdentifier),i.forceQuirks=!0,this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:i.publicId+=String.fromCodePoint(s)}}_stateAfterDoctypePublicIdentifier(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this.state=v.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS;break}case u.GREATER_THAN_SIGN:{this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.QUOTATION_MARK:{this._err(h.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers),i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break}case u.APOSTROPHE:{this._err(h.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers),i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingQuoteBeforeDoctypeSystemIdentifier),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateBetweenDoctypePublicAndSystemIdentifiers(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.GREATER_THAN_SIGN:{this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.QUOTATION_MARK:{i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break}case u.APOSTROPHE:{i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingQuoteBeforeDoctypeSystemIdentifier),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateAfterDoctypeSystemKeyword(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:{this.state=v.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER;break}case u.QUOTATION_MARK:{this._err(h.missingWhitespaceAfterDoctypeSystemKeyword),i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break}case u.APOSTROPHE:{this._err(h.missingWhitespaceAfterDoctypeSystemKeyword),i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break}case u.GREATER_THAN_SIGN:{this._err(h.missingDoctypeSystemIdentifier),i.forceQuirks=!0,this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingQuoteBeforeDoctypeSystemIdentifier),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateBeforeDoctypeSystemIdentifier(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.QUOTATION_MARK:{i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;break}case u.APOSTROPHE:{i.systemId="",this.state=v.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;break}case u.GREATER_THAN_SIGN:{this._err(h.missingDoctypeSystemIdentifier),i.forceQuirks=!0,this.state=v.DATA,this.emitCurrentDoctype(i);break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.missingQuoteBeforeDoctypeSystemIdentifier),i.forceQuirks=!0,this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateDoctypeSystemIdentifierDoubleQuoted(s){let i=this.currentToken;switch(s){case u.QUOTATION_MARK:{this.state=v.AFTER_DOCTYPE_SYSTEM_IDENTIFIER;break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.systemId+=j;break}case u.GREATER_THAN_SIGN:{this._err(h.abruptDoctypeSystemIdentifier),i.forceQuirks=!0,this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:i.systemId+=String.fromCodePoint(s)}}_stateDoctypeSystemIdentifierSingleQuoted(s){let i=this.currentToken;switch(s){case u.APOSTROPHE:{this.state=v.AFTER_DOCTYPE_SYSTEM_IDENTIFIER;break}case u.NULL:{this._err(h.unexpectedNullCharacter),i.systemId+=j;break}case u.GREATER_THAN_SIGN:{this._err(h.abruptDoctypeSystemIdentifier),i.forceQuirks=!0,this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:i.systemId+=String.fromCodePoint(s)}}_stateAfterDoctypeSystemIdentifier(s){let i=this.currentToken;switch(s){case u.SPACE:case u.LINE_FEED:case u.TABULATION:case u.FORM_FEED:break;case u.GREATER_THAN_SIGN:{this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.EOF:{this._err(h.eofInDoctype),i.forceQuirks=!0,this.emitCurrentDoctype(i),this._emitEOFToken();break}default:this._err(h.unexpectedCharacterAfterDoctypeSystemIdentifier),this.state=v.BOGUS_DOCTYPE,this._stateBogusDoctype(s)}}_stateBogusDoctype(s){let i=this.currentToken;switch(s){case u.GREATER_THAN_SIGN:{this.emitCurrentDoctype(i),this.state=v.DATA;break}case u.NULL:{this._err(h.unexpectedNullCharacter);break}case u.EOF:{this.emitCurrentDoctype(i),this._emitEOFToken();break}default:}}_stateCdataSection(s){switch(s){case u.RIGHT_SQUARE_BRACKET:{this.state=v.CDATA_SECTION_BRACKET;break}case u.EOF:{this._err(h.eofInCdata),this._emitEOFToken();break}default:this._emitCodePoint(s)}}_stateCdataSectionBracket(s){if(s===u.RIGHT_SQUARE_BRACKET)this.state=v.CDATA_SECTION_END;else this._emitChars("]"),this.state=v.CDATA_SECTION,this._stateCdataSection(s)}_stateCdataSectionEnd(s){switch(s){case u.GREATER_THAN_SIGN:{this.state=v.DATA;break}case u.RIGHT_SQUARE_BRACKET:{this._emitChars("]");break}default:this._emitChars("]]"),this.state=v.CDATA_SECTION,this._stateCdataSection(s)}}_stateCharacterReference(){let s=this.entityDecoder.write(this.preprocessor.html,this.preprocessor.pos);if(s<0)if(this.preprocessor.lastChunkWritten)s=this.entityDecoder.end();else{this.active=!1,this.preprocessor.pos=this.preprocessor.html.length-1,this.consumedAfterSnapshot=0,this.preprocessor.endOfChunkHit=!0;return}if(s===0)this.preprocessor.pos=this.entityStartPos,this._flushCodePointConsumedAsCharacterReference(u.AMPERSAND),this.state=!this._isCharacterReferenceInAttribute()&&cr(this.preprocessor.peek(1))?v.AMBIGUOUS_AMPERSAND:this.returnState;else this.state=this.returnState}_stateAmbiguousAmpersand(s){if(cr(s))this._flushCodePointConsumedAsCharacterReference(s);else{if(s===u.SEMICOLON)this._err(h.unknownNamedCharacterReference);this.state=this.returnState,this._callState(s)}}}var xr=new Set([r.DD,r.DT,r.LI,r.OPTGROUP,r.OPTION,r.P,r.RB,r.RP,r.RT,r.RTC]),gr=new Set([...xr,r.CAPTION,r.COLGROUP,r.TBODY,r.TD,r.TFOOT,r.TH,r.THEAD,r.TR]),ti=new Set([r.APPLET,r.CAPTION,r.HTML,r.MARQUEE,r.OBJECT,r.TABLE,r.TD,r.TEMPLATE,r.TH]),Sd=new Set([...ti,r.OL,r.UL]),$d=new Set([...ti,r.BUTTON]),br=new Set([r.ANNOTATION_XML,r.MI,r.MN,r.MO,r.MS,r.MTEXT]),wr=new Set([r.DESC,r.FOREIGN_OBJECT,r.TITLE]),Ed=new Set([r.TR,r.TEMPLATE,r.HTML]),Id=new Set([r.TBODY,r.TFOOT,r.THEAD,r.TEMPLATE,r.HTML]),Dd=new Set([r.TABLE,r.TEMPLATE,r.HTML]),kd=new Set([r.TD,r.TH]);class pi{get currentTmplContentOrNode(){return this._isInTemplate()?this.treeAdapter.getTemplateContent(this.current):this.current}constructor(s,i,a){this.treeAdapter=i,this.handler=a,this.items=[],this.tagIDs=[],this.stackTop=-1,this.tmplCount=0,this.currentTagId=r.UNKNOWN,this.current=s}_indexOf(s){return this.items.lastIndexOf(s,this.stackTop)}_isInTemplate(){return this.currentTagId===r.TEMPLATE&&this.treeAdapter.getNamespaceURI(this.current)===o.HTML}_updateCurrentElement(){this.current=this.items[this.stackTop],this.currentTagId=this.tagIDs[this.stackTop]}push(s,i){if(this.stackTop++,this.items[this.stackTop]=s,this.current=s,this.tagIDs[this.stackTop]=i,this.currentTagId=i,this._isInTemplate())this.tmplCount++;this.handler.onItemPush(s,i,!0)}pop(){let s=this.current;if(this.tmplCount>0&&this._isInTemplate())this.tmplCount--;this.stackTop--,this._updateCurrentElement(),this.handler.onItemPop(s,!0)}replace(s,i){let a=this._indexOf(s);if(this.items[a]=i,a===this.stackTop)this.current=i}insertAfter(s,i,a){let e=this._indexOf(s)+1;if(this.items.splice(e,0,i),this.tagIDs.splice(e,0,a),this.stackTop++,e===this.stackTop)this._updateCurrentElement();if(this.current&&this.currentTagId!==void 0)this.handler.onItemPush(this.current,this.currentTagId,e===this.stackTop)}popUntilTagNamePopped(s){let i=this.stackTop+1;do i=this.tagIDs.lastIndexOf(s,i-1);while(i>0&&this.treeAdapter.getNamespaceURI(this.items[i])!==o.HTML);this.shortenToLength(Math.max(i,0))}shortenToLength(s){while(this.stackTop>=s){let i=this.current;if(this.tmplCount>0&&this._isInTemplate())this.tmplCount-=1;this.stackTop--,this._updateCurrentElement(),this.handler.onItemPop(i,this.stackTop<s)}}popUntilElementPopped(s){let i=this._indexOf(s);this.shortenToLength(Math.max(i,0))}popUntilPopped(s,i){let a=this._indexOfTagNames(s,i);this.shortenToLength(Math.max(a,0))}popUntilNumberedHeaderPopped(){this.popUntilPopped(ns,o.HTML)}popUntilTableCellPopped(){this.popUntilPopped(kd,o.HTML)}popAllUpToHtmlElement(){this.tmplCount=0,this.shortenToLength(1)}_indexOfTagNames(s,i){for(let a=this.stackTop;a>=0;a--)if(s.has(this.tagIDs[a])&&this.treeAdapter.getNamespaceURI(this.items[a])===i)return a;return-1}clearBackTo(s,i){let a=this._indexOfTagNames(s,i);this.shortenToLength(a+1)}clearBackToTableContext(){this.clearBackTo(Dd,o.HTML)}clearBackToTableBodyContext(){this.clearBackTo(Id,o.HTML)}clearBackToTableRowContext(){this.clearBackTo(Ed,o.HTML)}remove(s){let i=this._indexOf(s);if(i>=0)if(i===this.stackTop)this.pop();else this.items.splice(i,1),this.tagIDs.splice(i,1),this.stackTop--,this._updateCurrentElement(),this.handler.onItemPop(s,!1)}tryPeekProperlyNestedBodyElement(){return this.stackTop>=1&&this.tagIDs[1]===r.BODY?this.items[1]:null}contains(s){return this._indexOf(s)>-1}getCommonAncestor(s){let i=this._indexOf(s)-1;return i>=0?this.items[i]:null}isRootHtmlElementCurrent(){return this.stackTop===0&&this.tagIDs[0]===r.HTML}hasInDynamicScope(s,i){for(let a=this.stackTop;a>=0;a--){let e=this.tagIDs[a];switch(this.treeAdapter.getNamespaceURI(this.items[a])){case o.HTML:{if(e===s)return!0;if(i.has(e))return!1;break}case o.SVG:{if(wr.has(e))return!1;break}case o.MATHML:{if(br.has(e))return!1;break}}}return!0}hasInScope(s){return this.hasInDynamicScope(s,ti)}hasInListItemScope(s){return this.hasInDynamicScope(s,Sd)}hasInButtonScope(s){return this.hasInDynamicScope(s,$d)}hasNumberedHeaderInScope(){for(let s=this.stackTop;s>=0;s--){let i=this.tagIDs[s];switch(this.treeAdapter.getNamespaceURI(this.items[s])){case o.HTML:{if(ns.has(i))return!0;if(ti.has(i))return!1;break}case o.SVG:{if(wr.has(i))return!1;break}case o.MATHML:{if(br.has(i))return!1;break}}}return!0}hasInTableScope(s){for(let i=this.stackTop;i>=0;i--){if(this.treeAdapter.getNamespaceURI(this.items[i])!==o.HTML)continue;switch(this.tagIDs[i]){case s:return!0;case r.TABLE:case r.HTML:return!1}}return!0}hasTableBodyContextInTableScope(){for(let s=this.stackTop;s>=0;s--){if(this.treeAdapter.getNamespaceURI(this.items[s])!==o.HTML)continue;switch(this.tagIDs[s]){case r.TBODY:case r.THEAD:case r.TFOOT:return!0;case r.TABLE:case r.HTML:return!1}}return!0}hasInSelectScope(s){for(let i=this.stackTop;i>=0;i--){if(this.treeAdapter.getNamespaceURI(this.items[i])!==o.HTML)continue;switch(this.tagIDs[i]){case s:return!0;case r.OPTION:case r.OPTGROUP:break;default:return!1}}return!0}generateImpliedEndTags(){while(this.currentTagId!==void 0&&xr.has(this.currentTagId))this.pop()}generateImpliedEndTagsThoroughly(){while(this.currentTagId!==void 0&&gr.has(this.currentTagId))this.pop()}generateImpliedEndTagsWithExclusion(s){while(this.currentTagId!==void 0&&this.currentTagId!==s&&gr.has(this.currentTagId))this.pop()}}var ss;(function(s){s[s.Marker=0]="Marker",s[s.Element=1]="Element"})(ss||(ss={}));var yr={type:ss.Marker};class _i{constructor(s){this.treeAdapter=s,this.entries=[],this.bookmark=null}_getNoahArkConditionCandidates(s,i){let a=[],e=i.length,d=this.treeAdapter.getTagName(s),m=this.treeAdapter.getNamespaceURI(s);for(let c=0;c<this.entries.length;c++){let f=this.entries[c];if(f.type===ss.Marker)break;let{element:t}=f;if(this.treeAdapter.getTagName(t)===d&&this.treeAdapter.getNamespaceURI(t)===m){let g=this.treeAdapter.getAttrList(t);if(g.length===e)a.push({idx:c,attrs:g})}}return a}_ensureNoahArkCondition(s){if(this.entries.length<3)return;let i=this.treeAdapter.getAttrList(s),a=this._getNoahArkConditionCandidates(s,i);if(a.length<3)return;let e=new Map(i.map((m)=>[m.name,m.value])),d=0;for(let m=0;m<a.length;m++){let c=a[m];if(c.attrs.every((f)=>e.get(f.name)===f.value)){if(d+=1,d>=3)this.entries.splice(c.idx,1)}}}insertMarker(){this.entries.unshift(yr)}pushElement(s,i){this._ensureNoahArkCondition(s),this.entries.unshift({type:ss.Element,element:s,token:i})}insertElementAfterBookmark(s,i){let a=this.entries.indexOf(this.bookmark);this.entries.splice(a,0,{type:ss.Element,element:s,token:i})}removeEntry(s){let i=this.entries.indexOf(s);if(i!==-1)this.entries.splice(i,1)}clearToLastMarker(){let s=this.entries.indexOf(yr);if(s===-1)this.entries.length=0;else this.entries.splice(0,s+1)}getElementEntryInScopeWithTagName(s){let i=this.entries.find((a)=>a.type===ss.Marker||this.treeAdapter.getTagName(a.element)===s);return i&&i.type===ss.Element?i:null}getElementEntry(s){return this.entries.find((i)=>i.type===ss.Element&&i.element===s)}}var is={createDocument(){return{nodeName:"#document",mode:E.NO_QUIRKS,childNodes:[]}},createDocumentFragment(){return{nodeName:"#document-fragment",childNodes:[]}},createElement(s,i,a){return{nodeName:s,tagName:s,attrs:a,namespaceURI:i,childNodes:[],parentNode:null}},createCommentNode(s){return{nodeName:"#comment",data:s,parentNode:null}},createTextNode(s){return{nodeName:"#text",value:s,parentNode:null}},appendChild(s,i){s.childNodes.push(i),i.parentNode=s},insertBefore(s,i,a){let e=s.childNodes.indexOf(a);s.childNodes.splice(e,0,i),i.parentNode=s},setTemplateContent(s,i){s.content=i},getTemplateContent(s){return s.content},setDocumentType(s,i,a,e){let d=s.childNodes.find((m)=>m.nodeName==="#documentType");if(d)d.name=i,d.publicId=a,d.systemId=e;else{let m={nodeName:"#documentType",name:i,publicId:a,systemId:e,parentNode:null};is.appendChild(s,m)}},setDocumentMode(s,i){s.mode=i},getDocumentMode(s){return s.mode},detachNode(s){if(s.parentNode){let i=s.parentNode.childNodes.indexOf(s);s.parentNode.childNodes.splice(i,1),s.parentNode=null}},insertText(s,i){if(s.childNodes.length>0){let a=s.childNodes[s.childNodes.length-1];if(is.isTextNode(a)){a.value+=i;return}}is.appendChild(s,is.createTextNode(i))},insertTextBefore(s,i,a){let e=s.childNodes[s.childNodes.indexOf(a)-1];if(e&&is.isTextNode(e))e.value+=i;else is.insertBefore(s,is.createTextNode(i),a)},adoptAttributes(s,i){let a=new Set(s.attrs.map((e)=>e.name));for(let e=0;e<i.length;e++)if(!a.has(i[e].name))s.attrs.push(i[e])},getFirstChild(s){return s.childNodes[0]},getChildNodes(s){return s.childNodes},getParentNode(s){return s.parentNode},getAttrList(s){return s.attrs},getTagName(s){return s.tagName},getNamespaceURI(s){return s.namespaceURI},getTextNodeContent(s){return s.value},getCommentNodeContent(s){return s.data},getDocumentTypeNodeName(s){return s.name},getDocumentTypeNodePublicId(s){return s.publicId},getDocumentTypeNodeSystemId(s){return s.systemId},isTextNode(s){return s.nodeName==="#text"},isCommentNode(s){return s.nodeName==="#comment"},isDocumentTypeNode(s){return s.nodeName==="#documentType"},isElementNode(s){return Object.prototype.hasOwnProperty.call(s,"tagName")},setNodeSourceCodeLocation(s,i){s.sourceCodeLocation=i},getNodeSourceCodeLocation(s){return s.sourceCodeLocation},updateNodeSourceCodeLocation(s,i){s.sourceCodeLocation={...s.sourceCodeLocation,...i}}};var or="html",Gd="about:legacy-compat",pd="http://www.ibm.com/data/dtd/v11/ibmxhtml1-transitional.dtd",Hr=["+//silmaril//dtd html pro v0r11 19970101//","-//as//dtd html 3.0 aswedit + extensions//","-//advasoft ltd//dtd html 3.0 aswedit + extensions//","-//ietf//dtd html 2.0 level 1//","-//ietf//dtd html 2.0 level 2//","-//ietf//dtd html 2.0 strict level 1//","-//ietf//dtd html 2.0 strict level 2//","-//ietf//dtd html 2.0 strict//","-//ietf//dtd html 2.0//","-//ietf//dtd html 2.1e//","-//ietf//dtd html 3.0//","-//ietf//dtd html 3.2 final//","-//ietf//dtd html 3.2//","-//ietf//dtd html 3//","-//ietf//dtd html level 0//","-//ietf//dtd html level 1//","-//ietf//dtd html level 2//","-//ietf//dtd html level 3//","-//ietf//dtd html strict level 0//","-//ietf//dtd html strict level 1//","-//ietf//dtd html strict level 2//","-//ietf//dtd html strict level 3//","-//ietf//dtd html strict//","-//ietf//dtd html//","-//metrius//dtd metrius presentational//","-//microsoft//dtd internet explorer 2.0 html strict//","-//microsoft//dtd internet explorer 2.0 html//","-//microsoft//dtd internet explorer 2.0 tables//","-//microsoft//dtd internet explorer 3.0 html strict//","-//microsoft//dtd internet explorer 3.0 html//","-//microsoft//dtd internet explorer 3.0 tables//","-//netscape comm. corp.//dtd html//","-//netscape comm. corp.//dtd strict html//","-//o'reilly and associates//dtd html 2.0//","-//o'reilly and associates//dtd html extended 1.0//","-//o'reilly and associates//dtd html extended relaxed 1.0//","-//sq//dtd html 2.0 hotmetal + extensions//","-//softquad software//dtd hotmetal pro 6.0::19990601::extensions to html 4.0//","-//softquad//dtd hotmetal pro 4.0::19971010::extensions to html 4.0//","-//spyglass//dtd html 2.0 extended//","-//sun microsystems corp.//dtd hotjava html//","-//sun microsystems corp.//dtd hotjava strict html//","-//w3c//dtd html 3 1995-03-24//","-//w3c//dtd html 3.2 draft//","-//w3c//dtd html 3.2 final//","-//w3c//dtd html 3.2//","-//w3c//dtd html 3.2s draft//","-//w3c//dtd html 4.0 frameset//","-//w3c//dtd html 4.0 transitional//","-//w3c//dtd html experimental 19960712//","-//w3c//dtd html experimental 970421//","-//w3c//dtd w3 html//","-//w3o//dtd w3 html 3.0//","-//webtechs//dtd mozilla html 2.0//","-//webtechs//dtd mozilla html//"],_d=[...Hr,"-//w3c//dtd html 4.01 frameset//","-//w3c//dtd html 4.01 transitional//"],Td=new Set(["-//w3o//dtd w3 html strict 3.0//en//","-/w3c/dtd html 4.0 transitional/en","html"]),Fr=["-//w3c//dtd xhtml 1.0 frameset//","-//w3c//dtd xhtml 1.0 transitional//"],Ad=[...Fr,"-//w3c//dtd html 4.01 frameset//","-//w3c//dtd html 4.01 transitional//"];function hr(s,i){return i.some((a)=>s.startsWith(a))}function Qr(s){return s.name===or&&s.publicId===null&&(s.systemId===null||s.systemId===Gd)}function zr(s){if(s.name!==or)return E.QUIRKS;let{systemId:i}=s;if(i&&i.toLowerCase()===pd)return E.QUIRKS;let{publicId:a}=s;if(a!==null){if(a=a.toLowerCase(),Td.has(a))return E.QUIRKS;let e=i===null?_d:Hr;if(hr(a,e))return E.QUIRKS;if(e=i===null?Fr:Ad,hr(a,e))return E.LIMITED_QUIRKS}return E.NO_QUIRKS}var Vr={TEXT_HTML:"text/html",APPLICATION_XML:"application/xhtml+xml"},im="definitionurl",am="definitionURL",rm=new Map(["attributeName","attributeType","baseFrequency","baseProfile","calcMode","clipPathUnits","diffuseConstant","edgeMode","filterUnits","glyphRef","gradientTransform","gradientUnits","kernelMatrix","kernelUnitLength","keyPoints","keySplines","keyTimes","lengthAdjust","limitingConeAngle","markerHeight","markerUnits","markerWidth","maskContentUnits","maskUnits","numOctaves","pathLength","patternContentUnits","patternTransform","patternUnits","pointsAtX","pointsAtY","pointsAtZ","preserveAlpha","preserveAspectRatio","primitiveUnits","refX","refY","repeatCount","repeatDur","requiredExtensions","requiredFeatures","specularConstant","specularExponent","spreadMethod","startOffset","stdDeviation","stitchTiles","surfaceScale","systemLanguage","tableValues","targetX","targetY","textLength","viewBox","viewTarget","xChannelSelector","yChannelSelector","zoomAndPan"].map((s)=>[s.toLowerCase(),s])),em=new Map([["xlink:actuate",{prefix:"xlink",name:"actuate",namespace:o.XLINK}],["xlink:arcrole",{prefix:"xlink",name:"arcrole",namespace:o.XLINK}],["xlink:href",{prefix:"xlink",name:"href",namespace:o.XLINK}],["xlink:role",{prefix:"xlink",name:"role",namespace:o.XLINK}],["xlink:show",{prefix:"xlink",name:"show",namespace:o.XLINK}],["xlink:title",{prefix:"xlink",name:"title",namespace:o.XLINK}],["xlink:type",{prefix:"xlink",name:"type",namespace:o.XLINK}],["xml:lang",{prefix:"xml",name:"lang",namespace:o.XML}],["xml:space",{prefix:"xml",name:"space",namespace:o.XML}],["xmlns",{prefix:"",name:"xmlns",namespace:o.XMLNS}],["xmlns:xlink",{prefix:"xmlns",name:"xlink",namespace:o.XMLNS}]]),dm=new Map(["altGlyph","altGlyphDef","altGlyphItem","animateColor","animateMotion","animateTransform","clipPath","feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence","foreignObject","glyphRef","linearGradient","radialGradient","textPath"].map((s)=>[s.toLowerCase(),s])),mm=new Set([r.B,r.BIG,r.BLOCKQUOTE,r.BODY,r.BR,r.CENTER,r.CODE,r.DD,r.DIV,r.DL,r.DT,r.EM,r.EMBED,r.H1,r.H2,r.H3,r.H4,r.H5,r.H6,r.HEAD,r.HR,r.I,r.IMG,r.LI,r.LISTING,r.MENU,r.META,r.NOBR,r.OL,r.P,r.PRE,r.RUBY,r.S,r.SMALL,r.SPAN,r.STRONG,r.STRIKE,r.SUB,r.SUP,r.TABLE,r.TT,r.U,r.UL,r.VAR]);function Xr(s){let i=s.tagID;return i===r.FONT&&s.attrs.some(({name:e})=>e===fs.COLOR||e===fs.SIZE||e===fs.FACE)||mm.has(i)}function Ti(s){for(let i=0;i<s.attrs.length;i++)if(s.attrs[i].name===im){s.attrs[i].name=am;break}}function Ai(s){for(let i=0;i<s.attrs.length;i++){let a=rm.get(s.attrs[i].name);if(a!=null)s.attrs[i].name=a}}function gi(s){for(let i=0;i<s.attrs.length;i++){let a=em.get(s.attrs[i].name);if(a)s.attrs[i].prefix=a.prefix,s.attrs[i].name=a.name,s.attrs[i].namespace=a.namespace}}function Yr(s){let i=dm.get(s.tagName);if(i!=null)s.tagName=i,s.tagID=os(s.tagName)}function um(s,i){return i===o.MATHML&&(s===r.MI||s===r.MO||s===r.MN||s===r.MS||s===r.MTEXT)}function fm(s,i,a){if(i===o.MATHML&&s===r.ANNOTATION_XML){for(let e=0;e<a.length;e++)if(a[e].name===fs.ENCODING){let d=a[e].value.toLowerCase();return d===Vr.TEXT_HTML||d===Vr.APPLICATION_XML}}return i===o.SVG&&(s===r.FOREIGN_OBJECT||s===r.DESC||s===r.TITLE)}function Zr(s,i,a,e){return(!e||e===o.HTML)&&fm(s,i,a)||(!e||e===o.MATHML)&&um(s,i)}var vm="hidden",cm=8,lm=3,l;(function(s){s[s.INITIAL=0]="INITIAL",s[s.BEFORE_HTML=1]="BEFORE_HTML",s[s.BEFORE_HEAD=2]="BEFORE_HEAD",s[s.IN_HEAD=3]="IN_HEAD",s[s.IN_HEAD_NO_SCRIPT=4]="IN_HEAD_NO_SCRIPT",s[s.AFTER_HEAD=5]="AFTER_HEAD",s[s.IN_BODY=6]="IN_BODY",s[s.TEXT=7]="TEXT",s[s.IN_TABLE=8]="IN_TABLE",s[s.IN_TABLE_TEXT=9]="IN_TABLE_TEXT",s[s.IN_CAPTION=10]="IN_CAPTION",s[s.IN_COLUMN_GROUP=11]="IN_COLUMN_GROUP",s[s.IN_TABLE_BODY=12]="IN_TABLE_BODY",s[s.IN_ROW=13]="IN_ROW",s[s.IN_CELL=14]="IN_CELL",s[s.IN_SELECT=15]="IN_SELECT",s[s.IN_SELECT_IN_TABLE=16]="IN_SELECT_IN_TABLE",s[s.IN_TEMPLATE=17]="IN_TEMPLATE",s[s.AFTER_BODY=18]="AFTER_BODY",s[s.IN_FRAMESET=19]="IN_FRAMESET",s[s.AFTER_FRAMESET=20]="AFTER_FRAMESET",s[s.AFTER_AFTER_BODY=21]="AFTER_AFTER_BODY",s[s.AFTER_AFTER_FRAMESET=22]="AFTER_AFTER_FRAMESET"})(l||(l={}));var tm={startLine:-1,startCol:-1,startOffset:-1,endLine:-1,endCol:-1,endOffset:-1},Kr=new Set([r.TABLE,r.TBODY,r.TFOOT,r.THEAD,r.TR]),Wr={scriptingEnabled:!0,sourceCodeLocationInfo:!1,treeAdapter:is,onParseError:null};class ks{constructor(s,i,a=null,e=null){if(this.fragmentContext=a,this.scriptHandler=e,this.currentToken=null,this.stopped=!1,this.insertionMode=l.INITIAL,this.originalInsertionMode=l.INITIAL,this.headElement=null,this.formElement=null,this.currentNotInHTML=!1,this.tmplInsertionModeStack=[],this.pendingCharacterTokens=[],this.hasNonWhitespacePendingCharacterToken=!1,this.framesetOk=!0,this.skipNextNewLine=!1,this.fosterParentingEnabled=!1,this.options={...Wr,...s},this.treeAdapter=this.options.treeAdapter,this.onParseError=this.options.onParseError,this.onParseError)this.options.sourceCodeLocationInfo=!0;this.document=i!==null&&i!==void 0?i:this.treeAdapter.createDocument(),this.tokenizer=new li(this.options,this),this.activeFormattingElements=new _i(this.treeAdapter),this.fragmentContextID=a?os(this.treeAdapter.getTagName(a)):r.UNKNOWN,this._setContextModes(a!==null&&a!==void 0?a:this.document,this.fragmentContextID),this.openElements=new pi(this.document,this.treeAdapter,this)}static parse(s,i){let a=new this(i);return a.tokenizer.write(s,!0),a.document}static getFragmentParser(s,i){let a={...Wr,...i};s!==null&&s!==void 0||(s=a.treeAdapter.createElement(w.TEMPLATE,o.HTML,[]));let e=a.treeAdapter.createElement("documentmock",o.HTML,[]),d=new this(a,e,s);if(d.fragmentContextID===r.TEMPLATE)d.tmplInsertionModeStack.unshift(l.IN_TEMPLATE);return d._initTokenizerForFragmentParsing(),d._insertFakeRootElement(),d._resetInsertionMode(),d._findFormInFragmentContext(),d}getFragment(){let s=this.treeAdapter.getFirstChild(this.document),i=this.treeAdapter.createDocumentFragment();return this._adoptNodes(s,i),i}_err(s,i,a){var e;if(!this.onParseError)return;let d=(e=s.location)!==null&&e!==void 0?e:tm,m={code:i,startLine:d.startLine,startCol:d.startCol,startOffset:d.startOffset,endLine:a?d.startLine:d.endLine,endCol:a?d.startCol:d.endCol,endOffset:a?d.startOffset:d.endOffset};this.onParseError(m)}onItemPush(s,i,a){var e,d;if((d=(e=this.treeAdapter).onItemPush)===null||d===void 0||d.call(e,s),a&&this.openElements.stackTop>0)this._setContextModes(s,i)}onItemPop(s,i){var a,e;if(this.options.sourceCodeLocationInfo)this._setEndLocation(s,this.currentToken);if((e=(a=this.treeAdapter).onItemPop)===null||e===void 0||e.call(a,s,this.openElements.current),i){let d,m;if(this.openElements.stackTop===0&&this.fragmentContext)d=this.fragmentContext,m=this.fragmentContextID;else({current:d,currentTagId:m}=this.openElements);this._setContextModes(d,m)}}_setContextModes(s,i){let a=s===this.document||s&&this.treeAdapter.getNamespaceURI(s)===o.HTML;this.currentNotInHTML=!a,this.tokenizer.inForeignNode=!a&&s!==void 0&&i!==void 0&&!this._isIntegrationPoint(i,s)}_switchToTextParsing(s,i){this._insertElement(s,o.HTML),this.tokenizer.state=i,this.originalInsertionMode=this.insertionMode,this.insertionMode=l.TEXT}switchToPlaintextParsing(){this.insertionMode=l.TEXT,this.originalInsertionMode=l.IN_BODY,this.tokenizer.state=N.PLAINTEXT}_getAdjustedCurrentElement(){return this.openElements.stackTop===0&&this.fragmentContext?this.fragmentContext:this.openElements.current}_findFormInFragmentContext(){let s=this.fragmentContext;while(s){if(this.treeAdapter.getTagName(s)===w.FORM){this.formElement=s;break}s=this.treeAdapter.getParentNode(s)}}_initTokenizerForFragmentParsing(){if(!this.fragmentContext||this.treeAdapter.getNamespaceURI(this.fragmentContext)!==o.HTML)return;switch(this.fragmentContextID){case r.TITLE:case r.TEXTAREA:{this.tokenizer.state=N.RCDATA;break}case r.STYLE:case r.XMP:case r.IFRAME:case r.NOEMBED:case r.NOFRAMES:case r.NOSCRIPT:{this.tokenizer.state=N.RAWTEXT;break}case r.SCRIPT:{this.tokenizer.state=N.SCRIPT_DATA;break}case r.PLAINTEXT:{this.tokenizer.state=N.PLAINTEXT;break}default:}}_setDocumentType(s){let i=s.name||"",a=s.publicId||"",e=s.systemId||"";if(this.treeAdapter.setDocumentType(this.document,i,a,e),s.location){let m=this.treeAdapter.getChildNodes(this.document).find((c)=>this.treeAdapter.isDocumentTypeNode(c));if(m)this.treeAdapter.setNodeSourceCodeLocation(m,s.location)}}_attachElementToTree(s,i){if(this.options.sourceCodeLocationInfo){let a=i&&{...i,startTag:i};this.treeAdapter.setNodeSourceCodeLocation(s,a)}if(this._shouldFosterParentOnInsertion())this._fosterParentElement(s);else{let a=this.openElements.currentTmplContentOrNode;this.treeAdapter.appendChild(a!==null&&a!==void 0?a:this.document,s)}}_appendElement(s,i){let a=this.treeAdapter.createElement(s.tagName,i,s.attrs);this._attachElementToTree(a,s.location)}_insertElement(s,i){let a=this.treeAdapter.createElement(s.tagName,i,s.attrs);this._attachElementToTree(a,s.location),this.openElements.push(a,s.tagID)}_insertFakeElement(s,i){let a=this.treeAdapter.createElement(s,o.HTML,[]);this._attachElementToTree(a,null),this.openElements.push(a,i)}_insertTemplate(s){let i=this.treeAdapter.createElement(s.tagName,o.HTML,s.attrs),a=this.treeAdapter.createDocumentFragment();if(this.treeAdapter.setTemplateContent(i,a),this._attachElementToTree(i,s.location),this.openElements.push(i,s.tagID),this.options.sourceCodeLocationInfo)this.treeAdapter.setNodeSourceCodeLocation(a,null)}_insertFakeRootElement(){let s=this.treeAdapter.createElement(w.HTML,o.HTML,[]);if(this.options.sourceCodeLocationInfo)this.treeAdapter.setNodeSourceCodeLocation(s,null);this.treeAdapter.appendChild(this.openElements.current,s),this.openElements.push(s,r.HTML)}_appendCommentNode(s,i){let a=this.treeAdapter.createCommentNode(s.data);if(this.treeAdapter.appendChild(i,a),this.options.sourceCodeLocationInfo)this.treeAdapter.setNodeSourceCodeLocation(a,s.location)}_insertCharacters(s){let i,a;if(this._shouldFosterParentOnInsertion())if({parent:i,beforeElement:a}=this._findFosterParentingLocation(),a)this.treeAdapter.insertTextBefore(i,s.chars,a);else this.treeAdapter.insertText(i,s.chars);else i=this.openElements.currentTmplContentOrNode,this.treeAdapter.insertText(i,s.chars);if(!s.location)return;let e=this.treeAdapter.getChildNodes(i),d=a?e.lastIndexOf(a):e.length,m=e[d-1];if(this.treeAdapter.getNodeSourceCodeLocation(m)){let{endLine:f,endCol:t,endOffset:g}=s.location;this.treeAdapter.updateNodeSourceCodeLocation(m,{endLine:f,endCol:t,endOffset:g})}else if(this.options.sourceCodeLocationInfo)this.treeAdapter.setNodeSourceCodeLocation(m,s.location)}_adoptNodes(s,i){for(let a=this.treeAdapter.getFirstChild(s);a;a=this.treeAdapter.getFirstChild(s))this.treeAdapter.detachNode(a),this.treeAdapter.appendChild(i,a)}_setEndLocation(s,i){if(this.treeAdapter.getNodeSourceCodeLocation(s)&&i.location){let a=i.location,e=this.treeAdapter.getTagName(s),d=i.type===Z.END_TAG&&e===i.tagName?{endTag:{...a},endLine:a.endLine,endCol:a.endCol,endOffset:a.endOffset}:{endLine:a.startLine,endCol:a.startCol,endOffset:a.startOffset};this.treeAdapter.updateNodeSourceCodeLocation(s,d)}}shouldProcessStartTagTokenInForeignContent(s){if(!this.currentNotInHTML)return!1;let i,a;if(this.openElements.stackTop===0&&this.fragmentContext)i=this.fragmentContext,a=this.fragmentContextID;else({current:i,currentTagId:a}=this.openElements);if(s.tagID===r.SVG&&this.treeAdapter.getTagName(i)===w.ANNOTATION_XML&&this.treeAdapter.getNamespaceURI(i)===o.MATHML)return!1;return this.tokenizer.inForeignNode||(s.tagID===r.MGLYPH||s.tagID===r.MALIGNMARK)&&a!==void 0&&!this._isIntegrationPoint(a,i,o.HTML)}_processToken(s){switch(s.type){case Z.CHARACTER:{this.onCharacter(s);break}case Z.NULL_CHARACTER:{this.onNullCharacter(s);break}case Z.COMMENT:{this.onComment(s);break}case Z.DOCTYPE:{this.onDoctype(s);break}case Z.START_TAG:{this._processStartTag(s);break}case Z.END_TAG:{this.onEndTag(s);break}case Z.EOF:{this.onEof(s);break}case Z.WHITESPACE_CHARACTER:{this.onWhitespaceCharacter(s);break}}}_isIntegrationPoint(s,i,a){let e=this.treeAdapter.getNamespaceURI(i),d=this.treeAdapter.getAttrList(i);return Zr(s,e,d,a)}_reconstructActiveFormattingElements(){let s=this.activeFormattingElements.entries.length;if(s){let i=this.activeFormattingElements.entries.findIndex((e)=>e.type===ss.Marker||this.openElements.contains(e.element)),a=i===-1?s-1:i-1;for(let e=a;e>=0;e--){let d=this.activeFormattingElements.entries[e];this._insertElement(d.token,this.treeAdapter.getNamespaceURI(d.element)),d.element=this.openElements.current}}}_closeTableCell(){this.openElements.generateImpliedEndTags(),this.openElements.popUntilTableCellPopped(),this.activeFormattingElements.clearToLastMarker(),this.insertionMode=l.IN_ROW}_closePElement(){this.openElements.generateImpliedEndTagsWithExclusion(r.P),this.openElements.popUntilTagNamePopped(r.P)}_resetInsertionMode(){for(let s=this.openElements.stackTop;s>=0;s--)switch(s===0&&this.fragmentContext?this.fragmentContextID:this.openElements.tagIDs[s]){case r.TR:{this.insertionMode=l.IN_ROW;return}case r.TBODY:case r.THEAD:case r.TFOOT:{this.insertionMode=l.IN_TABLE_BODY;return}case r.CAPTION:{this.insertionMode=l.IN_CAPTION;return}case r.COLGROUP:{this.insertionMode=l.IN_COLUMN_GROUP;return}case r.TABLE:{this.insertionMode=l.IN_TABLE;return}case r.BODY:{this.insertionMode=l.IN_BODY;return}case r.FRAMESET:{this.insertionMode=l.IN_FRAMESET;return}case r.SELECT:{this._resetInsertionModeForSelect(s);return}case r.TEMPLATE:{this.insertionMode=this.tmplInsertionModeStack[0];return}case r.HTML:{this.insertionMode=this.headElement?l.AFTER_HEAD:l.BEFORE_HEAD;return}case r.TD:case r.TH:{if(s>0){this.insertionMode=l.IN_CELL;return}break}case r.HEAD:{if(s>0){this.insertionMode=l.IN_HEAD;return}break}}this.insertionMode=l.IN_BODY}_resetInsertionModeForSelect(s){if(s>0)for(let i=s-1;i>0;i--){let a=this.openElements.tagIDs[i];if(a===r.TEMPLATE)break;else if(a===r.TABLE){this.insertionMode=l.IN_SELECT_IN_TABLE;return}}this.insertionMode=l.IN_SELECT}_isElementCausesFosterParenting(s){return Kr.has(s)}_shouldFosterParentOnInsertion(){return this.fosterParentingEnabled&&this.openElements.currentTagId!==void 0&&this._isElementCausesFosterParenting(this.openElements.currentTagId)}_findFosterParentingLocation(){for(let s=this.openElements.stackTop;s>=0;s--){let i=this.openElements.items[s];switch(this.openElements.tagIDs[s]){case r.TEMPLATE:{if(this.treeAdapter.getNamespaceURI(i)===o.HTML)return{parent:this.treeAdapter.getTemplateContent(i),beforeElement:null};break}case r.TABLE:{let a=this.treeAdapter.getParentNode(i);if(a)return{parent:a,beforeElement:i};return{parent:this.openElements.items[s-1],beforeElement:null}}default:}}return{parent:this.openElements.items[0],beforeElement:null}}_fosterParentElement(s){let i=this._findFosterParentingLocation();if(i.beforeElement)this.treeAdapter.insertBefore(i.parent,s,i.beforeElement);else this.treeAdapter.appendChild(i.parent,s)}_isSpecialElement(s,i){let a=this.treeAdapter.getNamespaceURI(s);return vr[a].has(i)}onCharacter(s){if(this.skipNextNewLine=!1,this.tokenizer.inForeignNode){Nu(this,s);return}switch(this.insertionMode){case l.INITIAL:{Os(this,s);break}case l.BEFORE_HTML:{Ns(this,s);break}case l.BEFORE_HEAD:{Ss(this,s);break}case l.IN_HEAD:{$s(this,s);break}case l.IN_HEAD_NO_SCRIPT:{Es(this,s);break}case l.AFTER_HEAD:{Is(this,s);break}case l.IN_BODY:case l.IN_CAPTION:case l.IN_CELL:case l.IN_TEMPLATE:{Rr(this,s);break}case l.TEXT:case l.IN_SELECT:case l.IN_SELECT_IN_TABLE:{this._insertCharacters(s);break}case l.IN_TABLE:case l.IN_TABLE_BODY:case l.IN_ROW:{sa(this,s);break}case l.IN_TABLE_TEXT:{Or(this,s);break}case l.IN_COLUMN_GROUP:{wi(this,s);break}case l.AFTER_BODY:{xi(this,s);break}case l.AFTER_AFTER_BODY:{bi(this,s);break}default:}}onNullCharacter(s){if(this.skipNextNewLine=!1,this.tokenizer.inForeignNode){Mu(this,s);return}switch(this.insertionMode){case l.INITIAL:{Os(this,s);break}case l.BEFORE_HTML:{Ns(this,s);break}case l.BEFORE_HEAD:{Ss(this,s);break}case l.IN_HEAD:{$s(this,s);break}case l.IN_HEAD_NO_SCRIPT:{Es(this,s);break}case l.AFTER_HEAD:{Is(this,s);break}case l.TEXT:{this._insertCharacters(s);break}case l.IN_TABLE:case l.IN_TABLE_BODY:case l.IN_ROW:{sa(this,s);break}case l.IN_COLUMN_GROUP:{wi(this,s);break}case l.AFTER_BODY:{xi(this,s);break}case l.AFTER_AFTER_BODY:{bi(this,s);break}default:}}onComment(s){if(this.skipNextNewLine=!1,this.currentNotInHTML){ia(this,s);return}switch(this.insertionMode){case l.INITIAL:case l.BEFORE_HTML:case l.BEFORE_HEAD:case l.IN_HEAD:case l.IN_HEAD_NO_SCRIPT:case l.AFTER_HEAD:case l.IN_BODY:case l.IN_TABLE:case l.IN_CAPTION:case l.IN_COLUMN_GROUP:case l.IN_TABLE_BODY:case l.IN_ROW:case l.IN_CELL:case l.IN_SELECT:case l.IN_SELECT_IN_TABLE:case l.IN_TEMPLATE:case l.IN_FRAMESET:case l.AFTER_FRAMESET:{ia(this,s);break}case l.IN_TABLE_TEXT:{Ms(this,s);break}case l.AFTER_BODY:{om(this,s);break}case l.AFTER_AFTER_BODY:case l.AFTER_AFTER_FRAMESET:{Hm(this,s);break}default:}}onDoctype(s){switch(this.skipNextNewLine=!1,this.insertionMode){case l.INITIAL:{Fm(this,s);break}case l.BEFORE_HEAD:case l.IN_HEAD:case l.IN_HEAD_NO_SCRIPT:case l.AFTER_HEAD:{this._err(s,h.misplacedDoctype);break}case l.IN_TABLE_TEXT:{Ms(this,s);break}default:}}onStartTag(s){if(this.skipNextNewLine=!1,this.currentToken=s,this._processStartTag(s),s.selfClosing&&!s.ackSelfClosing)this._err(s,h.nonVoidHtmlElementStartTagWithTrailingSolidus)}_processStartTag(s){if(this.shouldProcessStartTagTokenInForeignContent(s))Su(this,s);else this._startTagOutsideForeignContent(s)}_startTagOutsideForeignContent(s){switch(this.insertionMode){case l.INITIAL:{Os(this,s);break}case l.BEFORE_HTML:{Qm(this,s);break}case l.BEFORE_HEAD:{Vm(this,s);break}case l.IN_HEAD:{as(this,s);break}case l.IN_HEAD_NO_SCRIPT:{Zm(this,s);break}case l.AFTER_HEAD:{Wm(this,s);break}case l.IN_BODY:{S(this,s);break}case l.IN_TABLE:{Ys(this,s);break}case l.IN_TABLE_TEXT:{Ms(this,s);break}case l.IN_CAPTION:{Xu(this,s);break}case l.IN_COLUMN_GROUP:{da(this,s);break}case l.IN_TABLE_BODY:{oi(this,s);break}case l.IN_ROW:{Hi(this,s);break}case l.IN_CELL:{Ju(this,s);break}case l.IN_SELECT:{Sr(this,s);break}case l.IN_SELECT_IN_TABLE:{qu(this,s);break}case l.IN_TEMPLATE:{Ku(this,s);break}case l.AFTER_BODY:{Ru(this,s);break}case l.IN_FRAMESET:{Lu(this,s);break}case l.AFTER_FRAMESET:{Pu(this,s);break}case l.AFTER_AFTER_BODY:{Cu(this,s);break}case l.AFTER_AFTER_FRAMESET:{Ou(this,s);break}default:}}onEndTag(s){if(this.skipNextNewLine=!1,this.currentToken=s,this.currentNotInHTML)$u(this,s);else this._endTagOutsideForeignContent(s)}_endTagOutsideForeignContent(s){switch(this.insertionMode){case l.INITIAL:{Os(this,s);break}case l.BEFORE_HTML:{zm(this,s);break}case l.BEFORE_HEAD:{Xm(this,s);break}case l.IN_HEAD:{Ym(this,s);break}case l.IN_HEAD_NO_SCRIPT:{Jm(this,s);break}case l.AFTER_HEAD:{qm(this,s);break}case l.IN_BODY:{hi(this,s);break}case l.TEXT:{wu(this,s);break}case l.IN_TABLE:{Ds(this,s);break}case l.IN_TABLE_TEXT:{Ms(this,s);break}case l.IN_CAPTION:{Yu(this,s);break}case l.IN_COLUMN_GROUP:{Zu(this,s);break}case l.IN_TABLE_BODY:{aa(this,s);break}case l.IN_ROW:{Nr(this,s);break}case l.IN_CELL:{Wu(this,s);break}case l.IN_SELECT:{$r(this,s);break}case l.IN_SELECT_IN_TABLE:{ju(this,s);break}case l.IN_TEMPLATE:{Uu(this,s);break}case l.AFTER_BODY:{Ir(this,s);break}case l.IN_FRAMESET:{Bu(this,s);break}case l.AFTER_FRAMESET:{nu(this,s);break}case l.AFTER_AFTER_BODY:{bi(this,s);break}default:}}onEof(s){switch(this.insertionMode){case l.INITIAL:{Os(this,s);break}case l.BEFORE_HTML:{Ns(this,s);break}case l.BEFORE_HEAD:{Ss(this,s);break}case l.IN_HEAD:{$s(this,s);break}case l.IN_HEAD_NO_SCRIPT:{Es(this,s);break}case l.AFTER_HEAD:{Is(this,s);break}case l.IN_BODY:case l.IN_TABLE:case l.IN_CAPTION:case l.IN_COLUMN_GROUP:case l.IN_TABLE_BODY:case l.IN_ROW:case l.IN_CELL:case l.IN_SELECT:case l.IN_SELECT_IN_TABLE:{nr(this,s);break}case l.TEXT:{xu(this,s);break}case l.IN_TABLE_TEXT:{Ms(this,s);break}case l.IN_TEMPLATE:{Er(this,s);break}case l.AFTER_BODY:case l.IN_FRAMESET:case l.AFTER_FRAMESET:case l.AFTER_AFTER_BODY:case l.AFTER_AFTER_FRAMESET:{ea(this,s);break}default:}}onWhitespaceCharacter(s){if(this.skipNextNewLine){if(this.skipNextNewLine=!1,s.chars.charCodeAt(0)===u.LINE_FEED){if(s.chars.length===1)return;s.chars=s.chars.substr(1)}}if(this.tokenizer.inForeignNode){this._insertCharacters(s);return}switch(this.insertionMode){case l.IN_HEAD:case l.IN_HEAD_NO_SCRIPT:case l.AFTER_HEAD:case l.TEXT:case l.IN_COLUMN_GROUP:case l.IN_SELECT:case l.IN_SELECT_IN_TABLE:case l.IN_FRAMESET:case l.AFTER_FRAMESET:{this._insertCharacters(s);break}case l.IN_BODY:case l.IN_CAPTION:case l.IN_CELL:case l.IN_TEMPLATE:case l.AFTER_BODY:case l.AFTER_AFTER_BODY:case l.AFTER_AFTER_FRAMESET:{Ur(this,s);break}case l.IN_TABLE:case l.IN_TABLE_BODY:case l.IN_ROW:{sa(this,s);break}case l.IN_TABLE_TEXT:{Cr(this,s);break}default:}}}function gm(s,i){let a=s.activeFormattingElements.getElementEntryInScopeWithTagName(i.tagName);if(a){if(!s.openElements.contains(a.element))s.activeFormattingElements.removeEntry(a),a=null;else if(!s.openElements.hasInScope(i.tagID))a=null}else Pr(s,i);return a}function bm(s,i){let a=null,e=s.openElements.stackTop;for(;e>=0;e--){let d=s.openElements.items[e];if(d===i.element)break;if(s._isSpecialElement(d,s.openElements.tagIDs[e]))a=d}if(!a)s.openElements.shortenToLength(Math.max(e,0)),s.activeFormattingElements.removeEntry(i);return a}function wm(s,i,a){let e=i,d=s.openElements.getCommonAncestor(i);for(let m=0,c=d;c!==a;m++,c=d){d=s.openElements.getCommonAncestor(c);let f=s.activeFormattingElements.getElementEntry(c),t=f&&m>=lm;if(!f||t){if(t)s.activeFormattingElements.removeEntry(f);s.openElements.remove(c)}else{if(c=xm(s,f),e===i)s.activeFormattingElements.bookmark=f;s.treeAdapter.detachNode(e),s.treeAdapter.appendChild(c,e),e=c}}return e}function xm(s,i){let a=s.treeAdapter.getNamespaceURI(i.element),e=s.treeAdapter.createElement(i.token.tagName,a,i.token.attrs);return s.openElements.replace(i.element,e),i.element=e,e}function ym(s,i,a){let e=s.treeAdapter.getTagName(i),d=os(e);if(s._isElementCausesFosterParenting(d))s._fosterParentElement(a);else{let m=s.treeAdapter.getNamespaceURI(i);if(d===r.TEMPLATE&&m===o.HTML)i=s.treeAdapter.getTemplateContent(i);s.treeAdapter.appendChild(i,a)}}function hm(s,i,a){let e=s.treeAdapter.getNamespaceURI(a.element),{token:d}=a,m=s.treeAdapter.createElement(d.tagName,e,d.attrs);s._adoptNodes(i,m),s.treeAdapter.appendChild(i,m),s.activeFormattingElements.insertElementAfterBookmark(m,d),s.activeFormattingElements.removeEntry(a),s.openElements.remove(a.element),s.openElements.insertAfter(i,m,d.tagID)}function ra(s,i){for(let a=0;a<cm;a++){let e=gm(s,i);if(!e)break;let d=bm(s,e);if(!d)break;s.activeFormattingElements.bookmark=e;let m=wm(s,d,e.element),c=s.openElements.getCommonAncestor(e.element);if(s.treeAdapter.detachNode(m),c)ym(s,c,m);hm(s,d,e)}}function ia(s,i){s._appendCommentNode(i,s.openElements.currentTmplContentOrNode)}function om(s,i){s._appendCommentNode(i,s.openElements.items[0])}function Hm(s,i){s._appendCommentNode(i,s.document)}function ea(s,i){if(s.stopped=!0,i.location){let a=s.fragmentContext?0:2;for(let e=s.openElements.stackTop;e>=a;e--)s._setEndLocation(s.openElements.items[e],i);if(!s.fragmentContext&&s.openElements.stackTop>=0){let e=s.openElements.items[0],d=s.treeAdapter.getNodeSourceCodeLocation(e);if(d&&!d.endTag){if(s._setEndLocation(e,i),s.openElements.stackTop>=1){let m=s.openElements.items[1],c=s.treeAdapter.getNodeSourceCodeLocation(m);if(c&&!c.endTag)s._setEndLocation(m,i)}}}}}function Fm(s,i){s._setDocumentType(i);let a=i.forceQuirks?E.QUIRKS:zr(i);if(!Qr(i))s._err(i,h.nonConformingDoctype);s.treeAdapter.setDocumentMode(s.document,a),s.insertionMode=l.BEFORE_HTML}function Os(s,i){s._err(i,h.missingDoctype,!0),s.treeAdapter.setDocumentMode(s.document,E.QUIRKS),s.insertionMode=l.BEFORE_HTML,s._processToken(i)}function Qm(s,i){if(i.tagID===r.HTML)s._insertElement(i,o.HTML),s.insertionMode=l.BEFORE_HEAD;else Ns(s,i)}function zm(s,i){let a=i.tagID;if(a===r.HTML||a===r.HEAD||a===r.BODY||a===r.BR)Ns(s,i)}function Ns(s,i){s._insertFakeRootElement(),s.insertionMode=l.BEFORE_HEAD,s._processToken(i)}function Vm(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.HEAD:{s._insertElement(i,o.HTML),s.headElement=s.openElements.current,s.insertionMode=l.IN_HEAD;break}default:Ss(s,i)}}function Xm(s,i){let a=i.tagID;if(a===r.HEAD||a===r.BODY||a===r.HTML||a===r.BR)Ss(s,i);else s._err(i,h.endTagWithoutMatchingOpenElement)}function Ss(s,i){s._insertFakeElement(w.HEAD,r.HEAD),s.headElement=s.openElements.current,s.insertionMode=l.IN_HEAD,s._processToken(i)}function as(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.BASE:case r.BASEFONT:case r.BGSOUND:case r.LINK:case r.META:{s._appendElement(i,o.HTML),i.ackSelfClosing=!0;break}case r.TITLE:{s._switchToTextParsing(i,N.RCDATA);break}case r.NOSCRIPT:{if(s.options.scriptingEnabled)s._switchToTextParsing(i,N.RAWTEXT);else s._insertElement(i,o.HTML),s.insertionMode=l.IN_HEAD_NO_SCRIPT;break}case r.NOFRAMES:case r.STYLE:{s._switchToTextParsing(i,N.RAWTEXT);break}case r.SCRIPT:{s._switchToTextParsing(i,N.SCRIPT_DATA);break}case r.TEMPLATE:{s._insertTemplate(i),s.activeFormattingElements.insertMarker(),s.framesetOk=!1,s.insertionMode=l.IN_TEMPLATE,s.tmplInsertionModeStack.unshift(l.IN_TEMPLATE);break}case r.HEAD:{s._err(i,h.misplacedStartTagForHeadElement);break}default:$s(s,i)}}function Ym(s,i){switch(i.tagID){case r.HEAD:{s.openElements.pop(),s.insertionMode=l.AFTER_HEAD;break}case r.BODY:case r.BR:case r.HTML:{$s(s,i);break}case r.TEMPLATE:{Hs(s,i);break}default:s._err(i,h.endTagWithoutMatchingOpenElement)}}function Hs(s,i){if(s.openElements.tmplCount>0){if(s.openElements.generateImpliedEndTagsThoroughly(),s.openElements.currentTagId!==r.TEMPLATE)s._err(i,h.closingOfElementWithOpenChildElements);s.openElements.popUntilTagNamePopped(r.TEMPLATE),s.activeFormattingElements.clearToLastMarker(),s.tmplInsertionModeStack.shift(),s._resetInsertionMode()}else s._err(i,h.endTagWithoutMatchingOpenElement)}function $s(s,i){s.openElements.pop(),s.insertionMode=l.AFTER_HEAD,s._processToken(i)}function Zm(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.BASEFONT:case r.BGSOUND:case r.HEAD:case r.LINK:case r.META:case r.NOFRAMES:case r.STYLE:{as(s,i);break}case r.NOSCRIPT:{s._err(i,h.nestedNoscriptInHead);break}default:Es(s,i)}}function Jm(s,i){switch(i.tagID){case r.NOSCRIPT:{s.openElements.pop(),s.insertionMode=l.IN_HEAD;break}case r.BR:{Es(s,i);break}default:s._err(i,h.endTagWithoutMatchingOpenElement)}}function Es(s,i){let a=i.type===Z.EOF?h.openElementsLeftAfterEof:h.disallowedContentInNoscriptInHead;s._err(i,a),s.openElements.pop(),s.insertionMode=l.IN_HEAD,s._processToken(i)}function Wm(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.BODY:{s._insertElement(i,o.HTML),s.framesetOk=!1,s.insertionMode=l.IN_BODY;break}case r.FRAMESET:{s._insertElement(i,o.HTML),s.insertionMode=l.IN_FRAMESET;break}case r.BASE:case r.BASEFONT:case r.BGSOUND:case r.LINK:case r.META:case r.NOFRAMES:case r.SCRIPT:case r.STYLE:case r.TEMPLATE:case r.TITLE:{s._err(i,h.abandonedHeadElementChild),s.openElements.push(s.headElement,r.HEAD),as(s,i),s.openElements.remove(s.headElement);break}case r.HEAD:{s._err(i,h.misplacedStartTagForHeadElement);break}default:Is(s,i)}}function qm(s,i){switch(i.tagID){case r.BODY:case r.HTML:case r.BR:{Is(s,i);break}case r.TEMPLATE:{Hs(s,i);break}default:s._err(i,h.endTagWithoutMatchingOpenElement)}}function Is(s,i){s._insertFakeElement(w.BODY,r.BODY),s.insertionMode=l.IN_BODY,yi(s,i)}function yi(s,i){switch(i.type){case Z.CHARACTER:{Rr(s,i);break}case Z.WHITESPACE_CHARACTER:{Ur(s,i);break}case Z.COMMENT:{ia(s,i);break}case Z.START_TAG:{S(s,i);break}case Z.END_TAG:{hi(s,i);break}case Z.EOF:{nr(s,i);break}default:}}function Ur(s,i){s._reconstructActiveFormattingElements(),s._insertCharacters(i)}function Rr(s,i){s._reconstructActiveFormattingElements(),s._insertCharacters(i),s.framesetOk=!1}function jm(s,i){if(s.openElements.tmplCount===0)s.treeAdapter.adoptAttributes(s.openElements.items[0],i.attrs)}function Km(s,i){let a=s.openElements.tryPeekProperlyNestedBodyElement();if(a&&s.openElements.tmplCount===0)s.framesetOk=!1,s.treeAdapter.adoptAttributes(a,i.attrs)}function Um(s,i){let a=s.openElements.tryPeekProperlyNestedBodyElement();if(s.framesetOk&&a)s.treeAdapter.detachNode(a),s.openElements.popAllUpToHtmlElement(),s._insertElement(i,o.HTML),s.insertionMode=l.IN_FRAMESET}function Rm(s,i){if(s.openElements.hasInButtonScope(r.P))s._closePElement();s._insertElement(i,o.HTML)}function Lm(s,i){if(s.openElements.hasInButtonScope(r.P))s._closePElement();if(s.openElements.currentTagId!==void 0&&ns.has(s.openElements.currentTagId))s.openElements.pop();s._insertElement(i,o.HTML)}function Bm(s,i){if(s.openElements.hasInButtonScope(r.P))s._closePElement();s._insertElement(i,o.HTML),s.skipNextNewLine=!0,s.framesetOk=!1}function Pm(s,i){let a=s.openElements.tmplCount>0;if(!s.formElement||a){if(s.openElements.hasInButtonScope(r.P))s._closePElement();if(s._insertElement(i,o.HTML),!a)s.formElement=s.openElements.current}}function nm(s,i){s.framesetOk=!1;let a=i.tagID;for(let e=s.openElements.stackTop;e>=0;e--){let d=s.openElements.tagIDs[e];if(a===r.LI&&d===r.LI||(a===r.DD||a===r.DT)&&(d===r.DD||d===r.DT)){s.openElements.generateImpliedEndTagsWithExclusion(d),s.openElements.popUntilTagNamePopped(d);break}if(d!==r.ADDRESS&&d!==r.DIV&&d!==r.P&&s._isSpecialElement(s.openElements.items[e],d))break}if(s.openElements.hasInButtonScope(r.P))s._closePElement();s._insertElement(i,o.HTML)}function Cm(s,i){if(s.openElements.hasInButtonScope(r.P))s._closePElement();s._insertElement(i,o.HTML),s.tokenizer.state=N.PLAINTEXT}function Om(s,i){if(s.openElements.hasInScope(r.BUTTON))s.openElements.generateImpliedEndTags(),s.openElements.popUntilTagNamePopped(r.BUTTON);s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML),s.framesetOk=!1}function Mm(s,i){let a=s.activeFormattingElements.getElementEntryInScopeWithTagName(w.A);if(a)ra(s,i),s.openElements.remove(a.element),s.activeFormattingElements.removeEntry(a);s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML),s.activeFormattingElements.pushElement(s.openElements.current,i)}function Nm(s,i){s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML),s.activeFormattingElements.pushElement(s.openElements.current,i)}function Sm(s,i){if(s._reconstructActiveFormattingElements(),s.openElements.hasInScope(r.NOBR))ra(s,i),s._reconstructActiveFormattingElements();s._insertElement(i,o.HTML),s.activeFormattingElements.pushElement(s.openElements.current,i)}function $m(s,i){s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML),s.activeFormattingElements.insertMarker(),s.framesetOk=!1}function Em(s,i){if(s.treeAdapter.getDocumentMode(s.document)!==E.QUIRKS&&s.openElements.hasInButtonScope(r.P))s._closePElement();s._insertElement(i,o.HTML),s.framesetOk=!1,s.insertionMode=l.IN_TABLE}function Lr(s,i){s._reconstructActiveFormattingElements(),s._appendElement(i,o.HTML),s.framesetOk=!1,i.ackSelfClosing=!0}function Br(s){let i=vi(s,fs.TYPE);return i!=null&&i.toLowerCase()===vm}function Im(s,i){if(s._reconstructActiveFormattingElements(),s._appendElement(i,o.HTML),!Br(i))s.framesetOk=!1;i.ackSelfClosing=!0}function Dm(s,i){s._appendElement(i,o.HTML),i.ackSelfClosing=!0}function km(s,i){if(s.openElements.hasInButtonScope(r.P))s._closePElement();s._appendElement(i,o.HTML),s.framesetOk=!1,i.ackSelfClosing=!0}function Gm(s,i){i.tagName=w.IMG,i.tagID=r.IMG,Lr(s,i)}function pm(s,i){s._insertElement(i,o.HTML),s.skipNextNewLine=!0,s.tokenizer.state=N.RCDATA,s.originalInsertionMode=s.insertionMode,s.framesetOk=!1,s.insertionMode=l.TEXT}function _m(s,i){if(s.openElements.hasInButtonScope(r.P))s._closePElement();s._reconstructActiveFormattingElements(),s.framesetOk=!1,s._switchToTextParsing(i,N.RAWTEXT)}function Tm(s,i){s.framesetOk=!1,s._switchToTextParsing(i,N.RAWTEXT)}function qr(s,i){s._switchToTextParsing(i,N.RAWTEXT)}function Am(s,i){s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML),s.framesetOk=!1,s.insertionMode=s.insertionMode===l.IN_TABLE||s.insertionMode===l.IN_CAPTION||s.insertionMode===l.IN_TABLE_BODY||s.insertionMode===l.IN_ROW||s.insertionMode===l.IN_CELL?l.IN_SELECT_IN_TABLE:l.IN_SELECT}function su(s,i){if(s.openElements.currentTagId===r.OPTION)s.openElements.pop();s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML)}function iu(s,i){if(s.openElements.hasInScope(r.RUBY))s.openElements.generateImpliedEndTags();s._insertElement(i,o.HTML)}function au(s,i){if(s.openElements.hasInScope(r.RUBY))s.openElements.generateImpliedEndTagsWithExclusion(r.RTC);s._insertElement(i,o.HTML)}function ru(s,i){if(s._reconstructActiveFormattingElements(),Ti(i),gi(i),i.selfClosing)s._appendElement(i,o.MATHML);else s._insertElement(i,o.MATHML);i.ackSelfClosing=!0}function eu(s,i){if(s._reconstructActiveFormattingElements(),Ai(i),gi(i),i.selfClosing)s._appendElement(i,o.SVG);else s._insertElement(i,o.SVG);i.ackSelfClosing=!0}function jr(s,i){s._reconstructActiveFormattingElements(),s._insertElement(i,o.HTML)}function S(s,i){switch(i.tagID){case r.I:case r.S:case r.B:case r.U:case r.EM:case r.TT:case r.BIG:case r.CODE:case r.FONT:case r.SMALL:case r.STRIKE:case r.STRONG:{Nm(s,i);break}case r.A:{Mm(s,i);break}case r.H1:case r.H2:case r.H3:case r.H4:case r.H5:case r.H6:{Lm(s,i);break}case r.P:case r.DL:case r.OL:case r.UL:case r.DIV:case r.DIR:case r.NAV:case r.MAIN:case r.MENU:case r.ASIDE:case r.CENTER:case r.FIGURE:case r.FOOTER:case r.HEADER:case r.HGROUP:case r.DIALOG:case r.DETAILS:case r.ADDRESS:case r.ARTICLE:case r.SEARCH:case r.SECTION:case r.SUMMARY:case r.FIELDSET:case r.BLOCKQUOTE:case r.FIGCAPTION:{Rm(s,i);break}case r.LI:case r.DD:case r.DT:{nm(s,i);break}case r.BR:case r.IMG:case r.WBR:case r.AREA:case r.EMBED:case r.KEYGEN:{Lr(s,i);break}case r.HR:{km(s,i);break}case r.RB:case r.RTC:{iu(s,i);break}case r.RT:case r.RP:{au(s,i);break}case r.PRE:case r.LISTING:{Bm(s,i);break}case r.XMP:{_m(s,i);break}case r.SVG:{eu(s,i);break}case r.HTML:{jm(s,i);break}case r.BASE:case r.LINK:case r.META:case r.STYLE:case r.TITLE:case r.SCRIPT:case r.BGSOUND:case r.BASEFONT:case r.TEMPLATE:{as(s,i);break}case r.BODY:{Km(s,i);break}case r.FORM:{Pm(s,i);break}case r.NOBR:{Sm(s,i);break}case r.MATH:{ru(s,i);break}case r.TABLE:{Em(s,i);break}case r.INPUT:{Im(s,i);break}case r.PARAM:case r.TRACK:case r.SOURCE:{Dm(s,i);break}case r.IMAGE:{Gm(s,i);break}case r.BUTTON:{Om(s,i);break}case r.APPLET:case r.OBJECT:case r.MARQUEE:{$m(s,i);break}case r.IFRAME:{Tm(s,i);break}case r.SELECT:{Am(s,i);break}case r.OPTION:case r.OPTGROUP:{su(s,i);break}case r.NOEMBED:case r.NOFRAMES:{qr(s,i);break}case r.FRAMESET:{Um(s,i);break}case r.TEXTAREA:{pm(s,i);break}case r.NOSCRIPT:{if(s.options.scriptingEnabled)qr(s,i);else jr(s,i);break}case r.PLAINTEXT:{Cm(s,i);break}case r.COL:case r.TH:case r.TD:case r.TR:case r.HEAD:case r.FRAME:case r.TBODY:case r.TFOOT:case r.THEAD:case r.CAPTION:case r.COLGROUP:break;default:jr(s,i)}}function du(s,i){if(s.openElements.hasInScope(r.BODY)){if(s.insertionMode=l.AFTER_BODY,s.options.sourceCodeLocationInfo){let a=s.openElements.tryPeekProperlyNestedBodyElement();if(a)s._setEndLocation(a,i)}}}function mu(s,i){if(s.openElements.hasInScope(r.BODY))s.insertionMode=l.AFTER_BODY,Ir(s,i)}function uu(s,i){let a=i.tagID;if(s.openElements.hasInScope(a))s.openElements.generateImpliedEndTags(),s.openElements.popUntilTagNamePopped(a)}function fu(s){let i=s.openElements.tmplCount>0,{formElement:a}=s;if(!i)s.formElement=null;if((a||i)&&s.openElements.hasInScope(r.FORM)){if(s.openElements.generateImpliedEndTags(),i)s.openElements.popUntilTagNamePopped(r.FORM);else if(a)s.openElements.remove(a)}}function vu(s){if(!s.openElements.hasInButtonScope(r.P))s._insertFakeElement(w.P,r.P);s._closePElement()}function cu(s){if(s.openElements.hasInListItemScope(r.LI))s.openElements.generateImpliedEndTagsWithExclusion(r.LI),s.openElements.popUntilTagNamePopped(r.LI)}function lu(s,i){let a=i.tagID;if(s.openElements.hasInScope(a))s.openElements.generateImpliedEndTagsWithExclusion(a),s.openElements.popUntilTagNamePopped(a)}function tu(s){if(s.openElements.hasNumberedHeaderInScope())s.openElements.generateImpliedEndTags(),s.openElements.popUntilNumberedHeaderPopped()}function gu(s,i){let a=i.tagID;if(s.openElements.hasInScope(a))s.openElements.generateImpliedEndTags(),s.openElements.popUntilTagNamePopped(a),s.activeFormattingElements.clearToLastMarker()}function bu(s){s._reconstructActiveFormattingElements(),s._insertFakeElement(w.BR,r.BR),s.openElements.pop(),s.framesetOk=!1}function Pr(s,i){let{tagName:a,tagID:e}=i;for(let d=s.openElements.stackTop;d>0;d--){let m=s.openElements.items[d],c=s.openElements.tagIDs[d];if(e===c&&(e!==r.UNKNOWN||s.treeAdapter.getTagName(m)===a)){if(s.openElements.generateImpliedEndTagsWithExclusion(e),s.openElements.stackTop>=d)s.openElements.shortenToLength(d);break}if(s._isSpecialElement(m,c))break}}function hi(s,i){switch(i.tagID){case r.A:case r.B:case r.I:case r.S:case r.U:case r.EM:case r.TT:case r.BIG:case r.CODE:case r.FONT:case r.NOBR:case r.SMALL:case r.STRIKE:case r.STRONG:{ra(s,i);break}case r.P:{vu(s);break}case r.DL:case r.UL:case r.OL:case r.DIR:case r.DIV:case r.NAV:case r.PRE:case r.MAIN:case r.MENU:case r.ASIDE:case r.BUTTON:case r.CENTER:case r.FIGURE:case r.FOOTER:case r.HEADER:case r.HGROUP:case r.DIALOG:case r.ADDRESS:case r.ARTICLE:case r.DETAILS:case r.SEARCH:case r.SECTION:case r.SUMMARY:case r.LISTING:case r.FIELDSET:case r.BLOCKQUOTE:case r.FIGCAPTION:{uu(s,i);break}case r.LI:{cu(s);break}case r.DD:case r.DT:{lu(s,i);break}case r.H1:case r.H2:case r.H3:case r.H4:case r.H5:case r.H6:{tu(s);break}case r.BR:{bu(s);break}case r.BODY:{du(s,i);break}case r.HTML:{mu(s,i);break}case r.FORM:{fu(s);break}case r.APPLET:case r.OBJECT:case r.MARQUEE:{gu(s,i);break}case r.TEMPLATE:{Hs(s,i);break}default:Pr(s,i)}}function nr(s,i){if(s.tmplInsertionModeStack.length>0)Er(s,i);else ea(s,i)}function wu(s,i){var a;if(i.tagID===r.SCRIPT)(a=s.scriptHandler)===null||a===void 0||a.call(s,s.openElements.current);s.openElements.pop(),s.insertionMode=s.originalInsertionMode}function xu(s,i){s._err(i,h.eofInElementThatCanContainOnlyText),s.openElements.pop(),s.insertionMode=s.originalInsertionMode,s.onEof(i)}function sa(s,i){if(s.openElements.currentTagId!==void 0&&Kr.has(s.openElements.currentTagId))switch(s.pendingCharacterTokens.length=0,s.hasNonWhitespacePendingCharacterToken=!1,s.originalInsertionMode=s.insertionMode,s.insertionMode=l.IN_TABLE_TEXT,i.type){case Z.CHARACTER:{Or(s,i);break}case Z.WHITESPACE_CHARACTER:{Cr(s,i);break}}else Gs(s,i)}function yu(s,i){s.openElements.clearBackToTableContext(),s.activeFormattingElements.insertMarker(),s._insertElement(i,o.HTML),s.insertionMode=l.IN_CAPTION}function hu(s,i){s.openElements.clearBackToTableContext(),s._insertElement(i,o.HTML),s.insertionMode=l.IN_COLUMN_GROUP}function ou(s,i){s.openElements.clearBackToTableContext(),s._insertFakeElement(w.COLGROUP,r.COLGROUP),s.insertionMode=l.IN_COLUMN_GROUP,da(s,i)}function Hu(s,i){s.openElements.clearBackToTableContext(),s._insertElement(i,o.HTML),s.insertionMode=l.IN_TABLE_BODY}function Fu(s,i){s.openElements.clearBackToTableContext(),s._insertFakeElement(w.TBODY,r.TBODY),s.insertionMode=l.IN_TABLE_BODY,oi(s,i)}function Qu(s,i){if(s.openElements.hasInTableScope(r.TABLE))s.openElements.popUntilTagNamePopped(r.TABLE),s._resetInsertionMode(),s._processStartTag(i)}function zu(s,i){if(Br(i))s._appendElement(i,o.HTML);else Gs(s,i);i.ackSelfClosing=!0}function Vu(s,i){if(!s.formElement&&s.openElements.tmplCount===0)s._insertElement(i,o.HTML),s.formElement=s.openElements.current,s.openElements.pop()}function Ys(s,i){switch(i.tagID){case r.TD:case r.TH:case r.TR:{Fu(s,i);break}case r.STYLE:case r.SCRIPT:case r.TEMPLATE:{as(s,i);break}case r.COL:{ou(s,i);break}case r.FORM:{Vu(s,i);break}case r.TABLE:{Qu(s,i);break}case r.TBODY:case r.TFOOT:case r.THEAD:{Hu(s,i);break}case r.INPUT:{zu(s,i);break}case r.CAPTION:{yu(s,i);break}case r.COLGROUP:{hu(s,i);break}default:Gs(s,i)}}function Ds(s,i){switch(i.tagID){case r.TABLE:{if(s.openElements.hasInTableScope(r.TABLE))s.openElements.popUntilTagNamePopped(r.TABLE),s._resetInsertionMode();break}case r.TEMPLATE:{Hs(s,i);break}case r.BODY:case r.CAPTION:case r.COL:case r.COLGROUP:case r.HTML:case r.TBODY:case r.TD:case r.TFOOT:case r.TH:case r.THEAD:case r.TR:break;default:Gs(s,i)}}function Gs(s,i){let a=s.fosterParentingEnabled;s.fosterParentingEnabled=!0,yi(s,i),s.fosterParentingEnabled=a}function Cr(s,i){s.pendingCharacterTokens.push(i)}function Or(s,i){s.pendingCharacterTokens.push(i),s.hasNonWhitespacePendingCharacterToken=!0}function Ms(s,i){let a=0;if(s.hasNonWhitespacePendingCharacterToken)for(;a<s.pendingCharacterTokens.length;a++)Gs(s,s.pendingCharacterTokens[a]);else for(;a<s.pendingCharacterTokens.length;a++)s._insertCharacters(s.pendingCharacterTokens[a]);s.insertionMode=s.originalInsertionMode,s._processToken(i)}var Mr=new Set([r.CAPTION,r.COL,r.COLGROUP,r.TBODY,r.TD,r.TFOOT,r.TH,r.THEAD,r.TR]);function Xu(s,i){let a=i.tagID;if(Mr.has(a)){if(s.openElements.hasInTableScope(r.CAPTION))s.openElements.generateImpliedEndTags(),s.openElements.popUntilTagNamePopped(r.CAPTION),s.activeFormattingElements.clearToLastMarker(),s.insertionMode=l.IN_TABLE,Ys(s,i)}else S(s,i)}function Yu(s,i){let a=i.tagID;switch(a){case r.CAPTION:case r.TABLE:{if(s.openElements.hasInTableScope(r.CAPTION)){if(s.openElements.generateImpliedEndTags(),s.openElements.popUntilTagNamePopped(r.CAPTION),s.activeFormattingElements.clearToLastMarker(),s.insertionMode=l.IN_TABLE,a===r.TABLE)Ds(s,i)}break}case r.BODY:case r.COL:case r.COLGROUP:case r.HTML:case r.TBODY:case r.TD:case r.TFOOT:case r.TH:case r.THEAD:case r.TR:break;default:hi(s,i)}}function da(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.COL:{s._appendElement(i,o.HTML),i.ackSelfClosing=!0;break}case r.TEMPLATE:{as(s,i);break}default:wi(s,i)}}function Zu(s,i){switch(i.tagID){case r.COLGROUP:{if(s.openElements.currentTagId===r.COLGROUP)s.openElements.pop(),s.insertionMode=l.IN_TABLE;break}case r.TEMPLATE:{Hs(s,i);break}case r.COL:break;default:wi(s,i)}}function wi(s,i){if(s.openElements.currentTagId===r.COLGROUP)s.openElements.pop(),s.insertionMode=l.IN_TABLE,s._processToken(i)}function oi(s,i){switch(i.tagID){case r.TR:{s.openElements.clearBackToTableBodyContext(),s._insertElement(i,o.HTML),s.insertionMode=l.IN_ROW;break}case r.TH:case r.TD:{s.openElements.clearBackToTableBodyContext(),s._insertFakeElement(w.TR,r.TR),s.insertionMode=l.IN_ROW,Hi(s,i);break}case r.CAPTION:case r.COL:case r.COLGROUP:case r.TBODY:case r.TFOOT:case r.THEAD:{if(s.openElements.hasTableBodyContextInTableScope())s.openElements.clearBackToTableBodyContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE,Ys(s,i);break}default:Ys(s,i)}}function aa(s,i){let a=i.tagID;switch(i.tagID){case r.TBODY:case r.TFOOT:case r.THEAD:{if(s.openElements.hasInTableScope(a))s.openElements.clearBackToTableBodyContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE;break}case r.TABLE:{if(s.openElements.hasTableBodyContextInTableScope())s.openElements.clearBackToTableBodyContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE,Ds(s,i);break}case r.BODY:case r.CAPTION:case r.COL:case r.COLGROUP:case r.HTML:case r.TD:case r.TH:case r.TR:break;default:Ds(s,i)}}function Hi(s,i){switch(i.tagID){case r.TH:case r.TD:{s.openElements.clearBackToTableRowContext(),s._insertElement(i,o.HTML),s.insertionMode=l.IN_CELL,s.activeFormattingElements.insertMarker();break}case r.CAPTION:case r.COL:case r.COLGROUP:case r.TBODY:case r.TFOOT:case r.THEAD:case r.TR:{if(s.openElements.hasInTableScope(r.TR))s.openElements.clearBackToTableRowContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE_BODY,oi(s,i);break}default:Ys(s,i)}}function Nr(s,i){switch(i.tagID){case r.TR:{if(s.openElements.hasInTableScope(r.TR))s.openElements.clearBackToTableRowContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE_BODY;break}case r.TABLE:{if(s.openElements.hasInTableScope(r.TR))s.openElements.clearBackToTableRowContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE_BODY,aa(s,i);break}case r.TBODY:case r.TFOOT:case r.THEAD:{if(s.openElements.hasInTableScope(i.tagID)||s.openElements.hasInTableScope(r.TR))s.openElements.clearBackToTableRowContext(),s.openElements.pop(),s.insertionMode=l.IN_TABLE_BODY,aa(s,i);break}case r.BODY:case r.CAPTION:case r.COL:case r.COLGROUP:case r.HTML:case r.TD:case r.TH:break;default:Ds(s,i)}}function Ju(s,i){let a=i.tagID;if(Mr.has(a)){if(s.openElements.hasInTableScope(r.TD)||s.openElements.hasInTableScope(r.TH))s._closeTableCell(),Hi(s,i)}else S(s,i)}function Wu(s,i){let a=i.tagID;switch(a){case r.TD:case r.TH:{if(s.openElements.hasInTableScope(a))s.openElements.generateImpliedEndTags(),s.openElements.popUntilTagNamePopped(a),s.activeFormattingElements.clearToLastMarker(),s.insertionMode=l.IN_ROW;break}case r.TABLE:case r.TBODY:case r.TFOOT:case r.THEAD:case r.TR:{if(s.openElements.hasInTableScope(a))s._closeTableCell(),Nr(s,i);break}case r.BODY:case r.CAPTION:case r.COL:case r.COLGROUP:case r.HTML:break;default:hi(s,i)}}function Sr(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.OPTION:{if(s.openElements.currentTagId===r.OPTION)s.openElements.pop();s._insertElement(i,o.HTML);break}case r.OPTGROUP:{if(s.openElements.currentTagId===r.OPTION)s.openElements.pop();if(s.openElements.currentTagId===r.OPTGROUP)s.openElements.pop();s._insertElement(i,o.HTML);break}case r.HR:{if(s.openElements.currentTagId===r.OPTION)s.openElements.pop();if(s.openElements.currentTagId===r.OPTGROUP)s.openElements.pop();s._appendElement(i,o.HTML),i.ackSelfClosing=!0;break}case r.INPUT:case r.KEYGEN:case r.TEXTAREA:case r.SELECT:{if(s.openElements.hasInSelectScope(r.SELECT)){if(s.openElements.popUntilTagNamePopped(r.SELECT),s._resetInsertionMode(),i.tagID!==r.SELECT)s._processStartTag(i)}break}case r.SCRIPT:case r.TEMPLATE:{as(s,i);break}default:}}function $r(s,i){switch(i.tagID){case r.OPTGROUP:{if(s.openElements.stackTop>0&&s.openElements.currentTagId===r.OPTION&&s.openElements.tagIDs[s.openElements.stackTop-1]===r.OPTGROUP)s.openElements.pop();if(s.openElements.currentTagId===r.OPTGROUP)s.openElements.pop();break}case r.OPTION:{if(s.openElements.currentTagId===r.OPTION)s.openElements.pop();break}case r.SELECT:{if(s.openElements.hasInSelectScope(r.SELECT))s.openElements.popUntilTagNamePopped(r.SELECT),s._resetInsertionMode();break}case r.TEMPLATE:{Hs(s,i);break}default:}}function qu(s,i){let a=i.tagID;if(a===r.CAPTION||a===r.TABLE||a===r.TBODY||a===r.TFOOT||a===r.THEAD||a===r.TR||a===r.TD||a===r.TH)s.openElements.popUntilTagNamePopped(r.SELECT),s._resetInsertionMode(),s._processStartTag(i);else Sr(s,i)}function ju(s,i){let a=i.tagID;if(a===r.CAPTION||a===r.TABLE||a===r.TBODY||a===r.TFOOT||a===r.THEAD||a===r.TR||a===r.TD||a===r.TH){if(s.openElements.hasInTableScope(a))s.openElements.popUntilTagNamePopped(r.SELECT),s._resetInsertionMode(),s.onEndTag(i)}else $r(s,i)}function Ku(s,i){switch(i.tagID){case r.BASE:case r.BASEFONT:case r.BGSOUND:case r.LINK:case r.META:case r.NOFRAMES:case r.SCRIPT:case r.STYLE:case r.TEMPLATE:case r.TITLE:{as(s,i);break}case r.CAPTION:case r.COLGROUP:case r.TBODY:case r.TFOOT:case r.THEAD:{s.tmplInsertionModeStack[0]=l.IN_TABLE,s.insertionMode=l.IN_TABLE,Ys(s,i);break}case r.COL:{s.tmplInsertionModeStack[0]=l.IN_COLUMN_GROUP,s.insertionMode=l.IN_COLUMN_GROUP,da(s,i);break}case r.TR:{s.tmplInsertionModeStack[0]=l.IN_TABLE_BODY,s.insertionMode=l.IN_TABLE_BODY,oi(s,i);break}case r.TD:case r.TH:{s.tmplInsertionModeStack[0]=l.IN_ROW,s.insertionMode=l.IN_ROW,Hi(s,i);break}default:s.tmplInsertionModeStack[0]=l.IN_BODY,s.insertionMode=l.IN_BODY,S(s,i)}}function Uu(s,i){if(i.tagID===r.TEMPLATE)Hs(s,i)}function Er(s,i){if(s.openElements.tmplCount>0)s.openElements.popUntilTagNamePopped(r.TEMPLATE),s.activeFormattingElements.clearToLastMarker(),s.tmplInsertionModeStack.shift(),s._resetInsertionMode(),s.onEof(i);else ea(s,i)}function Ru(s,i){if(i.tagID===r.HTML)S(s,i);else xi(s,i)}function Ir(s,i){var a;if(i.tagID===r.HTML){if(!s.fragmentContext)s.insertionMode=l.AFTER_AFTER_BODY;if(s.options.sourceCodeLocationInfo&&s.openElements.tagIDs[0]===r.HTML){s._setEndLocation(s.openElements.items[0],i);let e=s.openElements.items[1];if(e&&!((a=s.treeAdapter.getNodeSourceCodeLocation(e))===null||a===void 0?void 0:a.endTag))s._setEndLocation(e,i)}}else xi(s,i)}function xi(s,i){s.insertionMode=l.IN_BODY,yi(s,i)}function Lu(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.FRAMESET:{s._insertElement(i,o.HTML);break}case r.FRAME:{s._appendElement(i,o.HTML),i.ackSelfClosing=!0;break}case r.NOFRAMES:{as(s,i);break}default:}}function Bu(s,i){if(i.tagID===r.FRAMESET&&!s.openElements.isRootHtmlElementCurrent()){if(s.openElements.pop(),!s.fragmentContext&&s.openElements.currentTagId!==r.FRAMESET)s.insertionMode=l.AFTER_FRAMESET}}function Pu(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.NOFRAMES:{as(s,i);break}default:}}function nu(s,i){if(i.tagID===r.HTML)s.insertionMode=l.AFTER_AFTER_FRAMESET}function Cu(s,i){if(i.tagID===r.HTML)S(s,i);else bi(s,i)}function bi(s,i){s.insertionMode=l.IN_BODY,yi(s,i)}function Ou(s,i){switch(i.tagID){case r.HTML:{S(s,i);break}case r.NOFRAMES:{as(s,i);break}default:}}function Mu(s,i){i.chars=j,s._insertCharacters(i)}function Nu(s,i){s._insertCharacters(i),s.framesetOk=!1}function Dr(s){while(s.treeAdapter.getNamespaceURI(s.openElements.current)!==o.HTML&&s.openElements.currentTagId!==void 0&&!s._isIntegrationPoint(s.openElements.currentTagId,s.openElements.current))s.openElements.pop()}function Su(s,i){if(Xr(i))Dr(s),s._startTagOutsideForeignContent(i);else{let a=s._getAdjustedCurrentElement(),e=s.treeAdapter.getNamespaceURI(a);if(e===o.MATHML)Ti(i);else if(e===o.SVG)Yr(i),Ai(i);if(gi(i),i.selfClosing)s._appendElement(i,e);else s._insertElement(i,e);i.ackSelfClosing=!0}}function $u(s,i){if(i.tagID===r.P||i.tagID===r.BR){Dr(s),s._endTagOutsideForeignContent(i);return}for(let a=s.openElements.stackTop;a>0;a--){let e=s.openElements.items[a];if(s.treeAdapter.getNamespaceURI(e)===o.HTML){s._endTagOutsideForeignContent(i);break}let d=s.treeAdapter.getTagName(e);if(d.toLowerCase()===i.tagName){i.tagName=d,s.openElements.shortenToLength(a);break}}}var dc=new Set([w.AREA,w.BASE,w.BASEFONT,w.BGSOUND,w.BR,w.COL,w.EMBED,w.FRAME,w.HR,w.IMG,w.INPUT,w.KEYGEN,w.LINK,w.META,w.PARAM,w.SOURCE,w.TRACK,w.WBR]);function kr(s,i){return ks.parse(s,i)}function Fi(s,i,a){if(typeof s==="string")a=i,i=s,s=null;let e=ks.getFragmentParser(s,a);return e.tokenizer.write(i,!0),e.getFragment()}var Eu=new Set(["a","abbr","article","aside","b","blockquote","br","button","caption","cite","code","col","colgroup","dd","details","div","dl","dt","em","fieldset","figcaption","figure","footer","h1","h2","h3","h4","h5","h6","header","hr","i","img","input","kbd","label","legend","li","main","mark","meter","nav","ol","optgroup","option","p","pre","progress","s","samp","section","select","small","span","strong","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","u","ul"]),Iu=new Set(["class","dir","hidden","id","lang","role","style","tabindex","title"]),Du={a:["href","rel","target"],button:["disabled","name","type","value"],col:["span"],colgroup:["span"],details:["open"],fieldset:["disabled"],img:["alt","height","src","width"],input:["checked","disabled","max","min","name","placeholder","readonly","step","type","value"],label:["for"],meter:["high","low","max","min","optimum","value"],ol:["start","type"],optgroup:["disabled","label"],option:["disabled","selected","value"],progress:["max","value"],select:["disabled","multiple","name"],td:["colspan","headers","rowspan"],template:["shadowrootmode"],textarea:["cols","disabled","name","placeholder","readonly","rows"],th:["colspan","headers","rowspan","scope"],time:["datetime"]},ku=new Set(["button","checkbox","color","date","email","number","radio","range","reset","search","tel","text","time","url"]),Gu=new Set(["http","https","mailto","tel"]),pu=new Set(["http","https"]),_u=/^data:image\/(?:png|gif|jpeg|webp);base64,[a-z0-9+/=]*$/i,Tu=/url\(|image-set\(|@import|expression\(|behavior|-moz-binding|javascript:|\\|\/\*|<|>/i;function Au(s){return"tagName"in s}function sf(s,i,a){let e=a.replace(/[\u0000-\u0020\u007f-\u009f]/g,""),d=e.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();if(d===void 0)return;if(s==="img"&&d==="data"&&_u.test(e))return;if((s==="img"?pu:Gu).has(d))return;return`URL scheme '${d}:' in '${i}' on '${s}'`}function ma(s,i){if(Au(s)){let a=s.tagName;if(!Eu.has(a))i.add(`element '${a}' is not allowed`);else{let e=Du[a]??[];for(let{name:d,value:m}of s.attrs){let c=d.toLowerCase();if(c.startsWith("on"))i.add(`event handler attribute '${c}'`);else if(!Iu.has(c)&&!c.startsWith("aria-")&&!e.includes(c))i.add(`attribute '${c}' on '${a}' is not allowed`);else if(c==="href"||c==="src"){let f=sf(a,c,m);if(f)i.add(f)}else if(c==="style"&&Tu.test(m))i.add(`style attribute value '${m.slice(0,40)}' is not allowed`);else if(a==="input"&&c==="type"&&!ku.has(m.toLowerCase()))i.add(`input type '${m}' is not allowed`);else if(a==="template"&&c==="shadowrootmode"&&!["open","closed"].includes(m.toLowerCase()))i.add(`shadowrootmode '${m}' is not allowed`)}}if(a==="template")ma(s.content,i)}if("childNodes"in s)for(let a of s.childNodes)ma(a,i)}function Gr(s){let i=new Set;return ma(Fi(s),i),[...i]}var zi=["draft","in_review","needs_revision","approved"],pr=["status","approvedAt","reviewer","approvalDigest","answers","checklist","unresolvedCommentIds"];function ua(s){if(typeof s!=="string"||s.trim()!==s)return!1;let i=s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|([+-])(\d{2}):(\d{2}))$/);if(!i||!Number.isFinite(Date.parse(s)))return!1;let[,a,e,d,m,c,f,,t="00",g="00"]=i,y=Number(e);return y>=1&&y<=12&&Number(d)>=1&&Number(d)<=new Date(Date.UTC(Number(a),y,0)).getUTCDate()&&Number(m)<=23&&Number(c)<=59&&Number(f)<=59&&Number(t)<=23&&Number(g)<=59}function _r(){return{status:"draft",answers:{},checklist:{},unresolvedCommentIds:[]}}function Vi(s){if(!s||typeof s!=="object"||Array.isArray(s))return["ReviewState patch must be an object"];let i=s,a=[],e=pr;for(let d of Object.keys(i))if(!e.includes(d))a.push(`ReviewState patch contains unknown field '${d}'`);if("status"in i&&!zi.includes(i.status))a.push(`ReviewState patch status must be one of ${zi.join(", ")}`);if("approvedAt"in i&&!ua(i.approvedAt))a.push("ReviewState patch approvedAt must be a valid nonblank ISO timestamp");if("reviewer"in i&&(typeof i.reviewer!=="string"||i.reviewer.trim().length===0))a.push("ReviewState patch reviewer must be a nonblank string");if("answers"in i){if(!i.answers||typeof i.answers!=="object"||Array.isArray(i.answers))a.push("ReviewState patch answers must be an object");else for(let[d,m]of Object.entries(i.answers))if(typeof m!=="string"&&!(Array.isArray(m)&&m.every((c)=>typeof c==="string")))a.push(`ReviewState patch answers['${d}'] must be a string or string array`)}if("checklist"in i){if(!i.checklist||typeof i.checklist!=="object"||Array.isArray(i.checklist))a.push("ReviewState patch checklist must be an object");else for(let[d,m]of Object.entries(i.checklist))if(typeof m!=="boolean")a.push(`ReviewState patch checklist['${d}'] must be boolean`)}if("unresolvedCommentIds"in i&&(!Array.isArray(i.unresolvedCommentIds)||!i.unresolvedCommentIds.every((d)=>typeof d==="string")))a.push("ReviewState patch unresolvedCommentIds must be a string array");return a}function ps(s){if(!s||typeof s!=="object"||Array.isArray(s))return["AgentHandoff must be an object"];let i=s,a=[],e=["status","planSlug","planPath","approvedAt","approvedScope","decisions","answers","implementationEntry","verification","openRisks","approvalDigest"];for(let m of Object.keys(i))if(!e.includes(m))a.push(`AgentHandoff contains unknown field '${m}'`);if(i.status!=="approved")a.push("AgentHandoff.status must be approved");for(let m of["planSlug","planPath","implementationEntry"])if(typeof i[m]!=="string"||i[m].trim().length===0)a.push(`AgentHandoff.${m} must be a nonblank string`);if(!ua(i.approvedAt))a.push("AgentHandoff.approvedAt must be a valid nonblank ISO timestamp");if(typeof i.approvalDigest!=="string"||!/^[0-9a-f]{64}$/.test(i.approvalDigest))a.push("AgentHandoff.approvalDigest must be a canonical SHA-256 digest");for(let m of["approvedScope","decisions","verification","openRisks"]){let c=i[m];if(!Array.isArray(c)||!c.every((f)=>typeof f==="string"))a.push(`AgentHandoff.${m} must be a string array`)}let d=i.answers;if(!d||typeof d!=="object"||Array.isArray(d))a.push("AgentHandoff.answers must be an object");else for(let[m,c]of Object.entries(d))if(typeof c!=="string"&&!(Array.isArray(c)&&c.every((f)=>typeof f==="string")))a.push(`AgentHandoff.answers['${m}'] must be a string or string array`);return a}function Zs(s){if(!s||typeof s!=="object"||Array.isArray(s))return["ReviewState must be an object"];let i=s,a=[];for(let d of Object.keys(i))if(!pr.includes(d))a.push(`ReviewState contains unknown field '${d}'`);if(!zi.includes(i.status))a.push(`ReviewState.status must be one of ${zi.join(", ")}`);if(!i.answers||typeof i.answers!=="object"||Array.isArray(i.answers))a.push("ReviewState.answers must be an object");else for(let[d,m]of Object.entries(i.answers))if(typeof m!=="string"&&!(Array.isArray(m)&&m.every((c)=>typeof c==="string")))a.push(`ReviewState.answers['${d}'] must be a string or string array`);if(!i.checklist||typeof i.checklist!=="object"||Array.isArray(i.checklist))a.push("ReviewState.checklist must be an object");else for(let[d,m]of Object.entries(i.checklist))if(typeof m!=="boolean")a.push(`ReviewState.checklist['${d}'] must be boolean`);let e=i.unresolvedCommentIds;if(!Array.isArray(e)||!e.every((d)=>typeof d==="string"&&d.trim().length>0)||new Set(e).size!==e.length)a.push("ReviewState.unresolvedCommentIds must be a unique nonblank string array");if(i.status==="approved"){if(!ua(i.approvedAt))a.push("Approved ReviewState.approvedAt must be a valid nonblank ISO timestamp");if(typeof i.reviewer!=="string"||i.reviewer.trim().length===0)a.push("Approved ReviewState.reviewer must be a nonblank string");if(typeof i.approvalDigest!=="string"||!/^[0-9a-f]{64}$/.test(i.approvalDigest))a.push("Approved ReviewState.approvalDigest must be a canonical SHA-256 digest");if(Array.isArray(e)&&e.length>0)a.push("Approved ReviewState cannot contain unresolved comments")}else if(i.approvedAt!==void 0||i.reviewer!==void 0||i.approvalDigest!==void 0)a.push("Nonapproved ReviewState cannot retain approval metadata");return a}function fa(s,i){let a=[];for(let e of s)for(let d of k(e.body)){let m=es(d);if(e.type==="QuestionForm"&&m[3]==="required"){let c=i.answers[m[0]];if(!(typeof c==="string"?c.trim().length>0:Array.isArray(c)&&c.some((t)=>t.trim().length>0)))a.push(`Required question '${m[0]}' must be answered`)}if(e.type==="Checklist"&&m[2]==="required"&&i.checklist[m[0]]!==!0)a.push(`Required checklist item '${m[0]}' must be checked`)}return a}var Qi=/^[A-Za-z][A-Za-z0-9_-]*$/,af=Object.freeze({iframe:!0,noembed:!0,noframes:!0,plaintext:!0,script:!0,style:!0,textarea:!0,title:!0,xmp:!0});function rf(s){return"tagName"in s}function Tr(s,i){let a=i?kr(s,{sourceCodeLocationInfo:!0}):Fi(s,{sourceCodeLocationInfo:!0}),e=[{ids:[],name:i?"document":"fragment"}],d=0,m=0,c=(f,t)=>{if(rf(f)){let g=f.tagName==="template"?f.attrs.find(({name:x})=>x==="shadowrootmode")?.value.toLowerCase():void 0,y=g==="open"||g==="closed";if(!y){let x=f.attrs.find(({name:b})=>b==="id");if(x){let b=f.sourceCodeLocation?.attrs?.id;t.ids.push({hasValue:b?s.slice(b.startOffset,b.endOffset).includes("="):!0,value:x.value})}}if(f.tagName==="template"){let x=y?`shadow root ${++m}`:`template ${++d}`,b={ids:[],name:x};e.push(b),c(f.content,b);return}}if("childNodes"in f)for(let g of f.childNodes)c(g,t)};return c(a,e[0]),e}function ef(s){for(let i=0;i<s.length;){let a=s.indexOf("<",i);if(a===-1)return;if(s.startsWith("<!--",a)){let t=s.indexOf("-->",a+4);if(t===-1)return"comment";i=t+3;continue}let e=s.slice(a).match(/^<([A-Za-z][A-Za-z0-9-]*)\b/);if(!e){i=a+1;continue}let d=zs(s,a+e[0].length);if(d===-1)return e[1].toLowerCase();let m=e[1].toLowerCase();if(i=d+1,!af[m])continue;if(m==="plaintext")return m;let c=s.slice(i).search(new RegExp(`</${m}(?=[\\t\\n\\f\\r />])`,"i"));if(c===-1)return m;let f=zs(s,i+c+m.length+2);if(f===-1)return m;i=f+1}return}function Ar(s,i=[]){let a=Tr(s,!0),e=[];for(let m of a){let c=new Set,f=m.name==="document"?"Rendered HTML":`Rendered HTML scope '${m.name}'`;for(let t of m.ids){if(!t.hasValue||!t.value){e.push(`${f} contains empty id`);continue}if(!Qi.test(t.value))e.push(`${f} contains unsafe id '${t.value}'`);if(c.has(t.value))e.push(`${f} contains duplicate id '${t.value}'`);c.add(t.value)}}let d=a[0].ids.map(({value:m})=>m);for(let m of new Set(i)){let c=d.filter((f)=>f===m).length;if(c!==1)e.push(`Expected rendered HTML id '${m}' to materialize exactly once; found ${c}`)}return e}function se(s,i=[]){let a=[],e=new Set,d=new Set(i),m=new Set;for(let f of s){if(!hs[f.type])a.push(`Unknown MDX component '${f.type}'${f.id?` at block '${f.id}'`:""}`);if(!f.id||typeof f.id!=="string")a.push(`MDX component '${f.type}' is missing required id`);else{if(!Qi.test(f.id))a.push(`MDX component '${f.type}' has unsafe id '${f.id}'; use a letter followed by letters, numbers, underscores, or hyphens`);if(d.has(f.id))a.push(`MDX component id '${f.id}' collides with renderer-owned id '${f.id}'`),a.push(`Duplicate MDX component id '${f.id}'`);if(e.has(f.id))a.push(`Duplicate MDX component id '${f.id}'`);else e.add(f.id)}if((f.type==="Wireframe"||f.type==="StateGallery")&&/<\/?(?:html|head|body|script)\b/i.test(f.body))a.push(`${f.type} '${f.id}' must be an HTML fragment without html/head/body/script tags`);if(f.type==="Wireframe"||f.type==="StateGallery")for(let t of Gr(f.body))a.push(`${f.type} '${f.id}' contains ${t}; raw HTML bodies allow only inert markup`);if(f.type==="QuestionForm"||f.type==="Checklist")for(let t of k(f.body)){let g=es(t),y=f.type==="QuestionForm"?[3,4]:[2,3];if(!y.includes(g.length)){a.push(`${f.type} '${f.id}' has invalid field count ${g.length}; expected ${y.join(" or ")}`);continue}if((f.type==="QuestionForm"?g.slice(0,3):g.slice(0,2)).some((z)=>z.length===0)){a.push(`${f.type} '${f.id}' has a blank required field`);continue}let b=g[0];if(m.has(b))a.push(`Duplicate readiness item id '${b}'`);else m.add(b);let F=f.type==="QuestionForm"?3:2,V=g[F];if(f.type==="QuestionForm"&&g.length===3&&(g[2]==="required"||g[2]==="advisory"))a.push(`QuestionForm '${f.id}' has readiness policy '${g[2]}' in the mode field`);else if(V!==void 0&&V!=="required"&&V!=="advisory")a.push(`${f.type} '${f.id}' has invalid readiness policy '${V}'`)}}let c=new Set([...e,...d]);for(let f of s){let t=Ta(f);if(f.type==="Tabs"||f.type==="DiffTabs"){Bs(f.body).forEach((g,y)=>{if(!g)a.push(`${f.type} '${f.id}' contains an empty panel at position ${y+1}`)});for(let g of t){if(e.has(g))a.push(`Generated HTML id '${g}' for ${f.type} '${f.id}' collides with an authored block id`);else if(d.has(g))a.push(`Generated HTML id '${g}' for ${f.type} '${f.id}' collides with a renderer-owned id`);else if(c.has(g))a.push(`Generated HTML id '${g}' for ${f.type} '${f.id}' collides with another emitted id`);if(c.has(g))a.push(`Duplicate rendered id '${g}'`);c.add(g)}}else for(let g of t){if(c.has(g))a.push(`Duplicate rendered id '${g}'`);c.add(g)}}for(let f of s){if(f.type!=="Wireframe"&&f.type!=="StateGallery")continue;let t=ef(f.body);if(t){a.push(`${f.type} '${f.id}' contains unterminated ${t}`);continue}let[g,...y]=Tr(f.body,!1);for(let x of g.ids){if(!x.hasValue){a.push(`${f.type} '${f.id}' contains an id attribute without a value`);continue}if(!x.value){a.push(`${f.type} '${f.id}' contains an empty id attribute`);continue}if(!Qi.test(x.value))a.push(`${f.type} descendant has unsafe id '${x.value}' in '${f.id}'`);if(c.has(x.value))a.push(`${f.type} descendant id '${x.value}' in '${f.id}' collides with another emitted id`);c.add(x.value)}for(let x of y){let b=new Set;for(let F of x.ids){if(!F.hasValue||!F.value){a.push(`${f.type} '${f.id}' ${x.name} contains empty id`);continue}if(!Qi.test(F.value))a.push(`${f.type} '${f.id}' ${x.name} contains unsafe id '${F.value}'`);if(b.has(F.value))a.push(`${f.type} '${f.id}' ${x.name} contains duplicate id '${F.value}'`);b.add(F.value)}}}return a}function ie(s){let i=Zs(s);if(s.status!=="approved")i.push("AgentHandoff cannot be generated unless ReviewState.status is approved");if(s.unresolvedCommentIds.length>0)i.push("AgentHandoff cannot be generated while unresolved blocking comments remain");return i}function mf(s){if(!s.startsWith(`---
`))return{frontmatter:{},body:s};let i=s.indexOf(`
---`,4);if(i===-1)return{frontmatter:{},body:s};let a=s.slice(4,i).trim(),e={};for(let d of a.split(/\r?\n/)){let m=d.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);if(m)e[m[1]]=m[2].replace(/^["']|["']$/g,"")}return{frontmatter:e,body:s.slice(i+5).replace(/^\n/,"")}}function ca(s){let i={},a=/([A-Za-z_:][A-Za-z0-9_:.-]*)(?:=("[^"]*"|'[^']*'|\{[^}]*\}|[^\s>]+))?/g;for(let e of s.matchAll(a)){let d=e[1];if(!e[2]){i[d]=d==="id"?"":!0;continue}let m=e[2].trim();if(m.startsWith('"')&&m.endsWith('"')||m.startsWith("'")&&m.endsWith("'"))m=m.slice(1,-1);else if(m.startsWith("{")&&m.endsWith("}"))m=m.slice(1,-1).trim().replace(/^["']|["']$/g,"");if(/^-?\d+(?:\.\d+)?$/.test(m))i[d]=Number(m);else if(m==="true"||m==="false")i[d]=m==="true";else i[d]=m}return i}function uf(s,i,a){let e=[],d=new Set,m=(t,g)=>{if(g!==-1&&!d.has(t))d.add(t),e.push({start:t,end:g})},c=new RegExp(`^[\\t ]*</${a}\\s*>[\\t ]*\\r?$`,"gm");c.lastIndex=i;for(let t=c.exec(s);t;t=c.exec(s)){let g=t.index+t[0].indexOf("<");m(g,s.indexOf(">",g))}let f=`</${a}`;for(let t=s.indexOf(f,i);t!==-1;t=s.indexOf(f,t+f.length)){if(!/[\s>]/.test(s[t+f.length]??""))continue;m(t,zs(s,t+f.length))}return e.sort((t,g)=>t.start-g.start||t.end-g.end)}function ff(s){function i(a,e,d){for(;a<s.length;){if(e&&pa[e.type]){let z=uf(s,a,e.type);if(!z.length){let W=s.slice(a).match(/^[\t ]*<\/([A-Z][A-Za-z0-9]*)\s*>[\t ]*$/m);if(W&&hs[W[1]])throw Error(`Malformed MDX component source: closing '${W[1]}' does not match open '${e.type}'`);throw Error(`Malformed MDX component source: unclosed '${e.type}'`)}let X;for(let W of z){if(s.slice(W.start+e.type.length+2,W.end).trim()){X=Error(`Malformed MDX component source: malformed closing '${e.type}'`);continue}let B=ca(e.attrs),q={id:typeof B.id==="string"?B.id:"",type:e.type,props:B,body:s.slice(e.bodyStart,W.start).trim()};try{return i(W.end+1,void 0,[...d,q])}catch(ms){X=ms}}throw X}let m=s.indexOf("<",a);if(m===-1)break;let c=s.slice(m),f=c.match(/^<(\/?)([A-Z][A-Za-z0-9]*)(?=[\s/>])/);if(!f){let z=c.match(/^<(\/?)([A-Z][A-Za-z0-9]*)/);if(z&&hs[z[2]]){let X=z[2],W=c[z[0].length];if(W!=="."&&W!==":"){let I=W===void 0?`incomplete tag '<${z[1]}${X}'`:`illegal continuation '${W}' after supported component name '${X}'`;throw Error(`Malformed MDX component source: ${I}`)}}a=m+1;continue}let t=f[1]==="/",g=f[2],y=Boolean(hs[g]),x=zs(s,m+f[0].length);if(x===-1)throw Error(`Malformed MDX component source: incomplete tag '<${t?"/":""}${g}'`);let b=s.slice(m+f[0].length,x),F=/\/\s*$/.test(b);if(a=x+1,e&&hs[e.type]&&!y)continue;if(t){if(b.trim())throw Error(`Malformed MDX component source: malformed closing '${g}'`);if(!e)throw Error(`Malformed MDX component source: unexpected closing '${g}'`);if(e.type!==g)throw Error(`Malformed MDX component source: closing '${g}' does not match open '${e.type}'`);let z=ca(e.attrs);d.push({id:typeof z.id==="string"?z.id:"",type:g,props:z,body:s.slice(e.bodyStart,m).trim()}),e=void 0;continue}if(e){if(y)throw Error(`Malformed MDX component source: nested '${g}' inside '${e.type}' is not supported`);continue}let V=F?b.replace(/\/\s*$/,""):b;if(F){let z=ca(V);d.push({id:typeof z.id==="string"?z.id:"",type:g,props:z,body:""})}else e={attrs:V,bodyStart:x+1,type:g}}if(e)throw Error(`Malformed MDX component source: unclosed '${e.type}'`);return d}return i(0,void 0,[])}function de(s){let{frontmatter:i,body:a}=mf(s),e=ff(a);if(e.length===0)e.push({id:String(i.slug??"markdown-body"),type:"Callout",props:{id:String(i.slug??"markdown-body"),tone:"note",title:i.title??"Plan"},body:a.trim()});return{frontmatter:i,blocks:e,raw:s}}function _s(s){return typeof s==="string"&&s.trim().length>0&&!/[\u0000-\u001f\u007f]/.test(s)}function la(s,i){if(re(i)||/^[A-Za-z]:[\\/]/.test(i)||i.startsWith("\\\\")||i.includes("\x00")||i.replaceAll("\\","/").split("/").includes(".."))return!1;let a=ee(s),e=ee(a,i),d=df(a,e);return d.length>0&&!d.startsWith(`..${process.platform==="win32"?"\\":"/"}`)&&!re(d)}function vf(s,i,a){let e={kind:i.frontmatter.kind??"plan",slug:i.frontmatter.slug??ae(s),title:i.frontmatter.title??i.frontmatter.slug??ae(s),createdAt:i.frontmatter.createdAt??"1970-01-01T00:00:00.000Z",source:[],entry:"plan.mdx",dist:"dist",localOnly:!0},d={};if(a!==void 0){let f=JSON.parse(a);if(!f||typeof f!=="object"||Array.isArray(f))throw Error("Visual plan manifest must be an object");d=f;let t={kind:!0,slug:!0,title:!0,createdAt:!0,source:!0,entry:!0,dist:!0,localOnly:!0},g=Object.keys(d).filter((y)=>!t[y]);if(g.length)throw Error(`Visual plan manifest contains unknown field '${g[0]}'`)}let m={...e,...d},c=[];if(m.kind!=="plan"&&m.kind!=="recap"&&m.kind!=="styleguide")c.push("kind must be plan, recap, or styleguide");if(!_s(m.slug))c.push("slug must be a nonblank single-line string");if(!_s(m.title))c.push("title must be a nonblank single-line string");if(!_s(m.createdAt)||!Number.isFinite(Date.parse(m.createdAt))||new Date(m.createdAt).toISOString()!==m.createdAt)c.push("createdAt must be a canonical ISO timestamp");if(!Array.isArray(m.source)||m.source.some((f)=>!_s(f)||!la(s,f)))c.push("source must be an array of nonblank single-line relative paths confined beneath the plan root");if(m.entry!=="plan.mdx"||!la(s,m.entry))c.push("entry must identify the loaded plan.mdx beneath the plan root");if(!_s(m.dist)||!la(s,m.dist))c.push("dist must be a nonblank relative path confined beneath the plan root");if(m.localOnly!==!0)c.push("localOnly must be true");if(c.length)throw Error(`Invalid visual plan manifest:
${c.join(`
`)}`);return m}function ta(s,i){let a=de(i.plan),e=i.canvas===void 0?void 0:de(i.canvas),d=vf(s,a,i.manifest),m=se([...a.blocks,...e?.blocks??[]],e?["canvas"]:[]);if(m.length)throw Error(`Invalid plan source:
${m.join(`
`)}`);return{rootDir:s,manifest:d,plan:a,canvas:e}}async function me(s){try{return await ue(s,"utf8")}catch(i){if(typeof i==="object"&&i!==null&&"code"in i&&i.code==="ENOENT")return;throw i}}async function fe(s){let[i,a,e]=await Promise.all([ue(va(s,"plan.mdx"),"utf8"),me(va(s,"canvas.mdx")),me(va(s,"visual-explainer.json"))]);return ta(s,{plan:i,canvas:a,manifest:e})}var tf=`<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{{TITLE}}</title>
<style>{{FONTS}}</style>
<style>{{STYLE}}</style>
</head>
<body data-review-status="draft" data-review-authority="{{REVIEW_AUTHORITY}}">
  <aside class="ve-ip-nav"><strong>{{KIND}}</strong>{{NAV}}</aside>
  <div class="ve-ip-chrome" aria-label="Display settings"><span>Theme</span><button type="button" class="ve-ip-theme-toggle" data-theme-toggle aria-pressed="false"><span data-theme-toggle-label>Light</span></button></div>
  <main class="ve-ip-main">
    <header class="ve-ip-page-header"><p class="ve-ip-kicker">Muse interactive {{KIND}}</p><h1>{{TITLE}}</h1><p>{{SUBTITLE}}</p></header>
    {{EXPLORER}}
    {{REVIEW_SYNC}}
    {{CONTENT}}
  </main>
<script src="{{MERMAID_URL}}" integrity="sha384-{{MERMAID_SRI}}" crossorigin="anonymous"></script>
<script type="module">{{CLIENT}}</script>
</body>
</html>`,gf=`
:root {
  color-scheme: light;
  --bg: #f0f3f4;
  --bg-radial: color-mix(in srgb, #8a69f7 18%, transparent);
  --surface: #d5d9db;
  --surface-elevated: #e2e6e8;
  --surface-recessed: #c9cbcd;
  --border: #e2e6e8;
  --border-strong: #c9cbcd;
  --text: #1e2029;
  --text-dim: #5b73dc;
  --accent: #fb5bb6;
  --accent-soft: #e2e6e8;
  --primary: {{PRIMARY}};
  --cyan: #0ad6ff;
  --ok: #38ff9f;
  --warn: #ffaf4d;
  --danger: #fb5b66;
  --accent-sage: var(--ok);
  --accent-teal: var(--cyan);
  --accent-gold: var(--warn);
  --shadow-soft: 0 8px 24px color-mix(in srgb, #1e2029 8%, transparent);
  --font-headline: "Space Grotesk", ui-sans-serif, system-ui, "Segoe UI", sans-serif;
  --font-body: "Barlow Condensed", ui-sans-serif, system-ui, "Segoe UI", sans-serif;
  --font-mono: ui-monospace, "SF Mono", Consolas, monospace;
}
:root[data-theme="light-alt"] {
  color-scheme: light;
  --bg: #FFFFFF;
  --bg-radial: color-mix(in srgb, #FDE8E2 55%, transparent);
  --surface: #FFFFFF;
  --surface-elevated: #FDE8E2;
  --surface-recessed: #FDE8E2;
  --border: #DBDEE5;
  --border-strong: #DBDEE5;
  --text: #111827;
  --text-dim: #111827;
  --accent: #FDE8E2;
  --accent-soft: #FDE8E2;
  --primary: #FDE8E2;
  --cyan: #111827;
  --ok: #111827;
  --warn: #111827;
  --danger: #fb5b66;
  --shadow-soft: 0 8px 24px color-mix(in srgb, #111827 6%, transparent);
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #212337;
  --bg-radial: color-mix(in srgb, #37f499 16%, transparent);
  --surface: #454759;
  --surface-elevated: #323449;
  --surface-recessed: #323449;
  --border: #323449;
  --border-strong: #5b5c66;
  --text: #ebfafa;
  --text-dim: #7081d0;
  --accent: #f265b5;
  --accent-soft: #323449;
  --primary: #a48cf2;
  --cyan: #04d1f9;
  --ok: #37f499;
  --warn: #f1fc79;
  --danger: #f16c75;
  --shadow-soft: 0 10px 28px color-mix(in srgb, #000 22%, transparent);
}
:root[data-theme="darker"] {
  color-scheme: dark;
  --bg: #171928;
  --bg-radial: color-mix(in srgb, #2dcc82 14%, transparent);
  --surface: #353746;
  --surface-elevated: #252738;
  --surface-recessed: #252738;
  --border: #252738;
  --border-strong: #474852;
  --text: #d8e6e6;
  --text-dim: #506299;
  --accent: #d154a1;
  --accent-soft: #252738;
  --primary: #8b75d9;
  --cyan: #0396b3;
  --ok: #2dcc82;
  --warn: #d4a666;
  --danger: #cc5860;
  --shadow-soft: 0 10px 28px color-mix(in srgb, #000 28%, transparent);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  min-height: 100vh;
  background:
    radial-gradient(circle at 18% -10%, var(--bg-radial), transparent 34rem),
    linear-gradient(135deg, var(--bg), var(--surface-recessed));
  color: var(--text);
  font-family: var(--font-body);
  line-height: 1.6;
}
button, input { font: inherit; }
code, pre, .code-file__header { font-family: var(--font-mono); }
.ve-ip-label, .ve-ip-kicker, .ve-ip-nav { font-family: var(--font-body); }
h1, h2, .ve-ip-page-header h1, .ve-ip-explorer h2 { font-family: var(--font-headline); }
.ve-ip-nav {
  position: fixed;
  inset: 1rem auto 1rem 1rem;
  width: min(15rem, calc(100vw - 2rem));
  padding: 1rem;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: color-mix(in oklch, var(--surface) 88%, transparent);
  box-shadow: var(--shadow-soft);
  backdrop-filter: blur(18px);
  display: flex;
  flex-direction: column;
  gap: .45rem;
  z-index: 5;
  overflow-y: auto;
  scrollbar-gutter: stable;
}
.ve-ip-nav strong {
  color: var(--accent);
  font-size: .78rem;
  letter-spacing: .03em;
  text-transform: uppercase;
}
.ve-ip-nav a {
  color: var(--text-dim);
  text-decoration: none;
  padding: .35rem .45rem;
  border-radius: 10px;
}
.ve-ip-nav a:hover { color: var(--text); background: var(--surface-elevated); }
.ve-ip-chrome {
  position: fixed;
  right: 1rem;
  top: 1rem;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: .55rem;
  padding: .45rem .55rem .45rem .75rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: color-mix(in oklch, var(--surface) 90%, transparent);
  box-shadow: var(--shadow-soft);
  color: var(--text-dim);
  font-size: .86rem;
}
.ve-ip-theme-toggle, .ve-ip-actions button, .ve-ip-persistence button, .ve-ip-review-sync button, .zoom-controls button {
  border: 1px solid var(--border-strong);
  color: var(--text);
  background: var(--surface-elevated);
  border-radius: 999px;
  cursor: pointer;
}
.ve-ip-theme-toggle { padding: .35rem .75rem; }
.ve-ip-review-sync {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .5rem 1rem;
  margin: 0 0 1rem;
  padding: .85rem 1rem;
  border: 1px solid var(--border);
  border-left: 4px solid var(--accent-teal);
  border-radius: 14px;
  background: var(--surface);
  box-shadow: var(--shadow-soft);
}
.ve-ip-review-sync strong { color: var(--text); }
.ve-ip-review-sync span { flex: 1 1 22rem; color: var(--text-dim); }
.ve-ip-review-sync button, .ve-ip-persistence button { padding: .3rem .65rem; }
[data-review-authority="failed"] .ve-ip-review-sync { border-left-color: var(--danger); }
[data-review-control]:disabled { cursor: not-allowed; opacity: .55; }
.ve-ip-main {
  width: min(74rem, calc(100vw - 2rem));
  margin: 0 auto;
  padding: 4.5rem 0 5rem 15.5rem;
}
.ve-ip-page-header {
  min-height: 38vh;
  display: grid;
  align-content: end;
  padding: 3rem 0 4rem;
}
.ve-ip-kicker, .ve-ip-label {
  color: var(--accent);
  font-size: .78rem;
  letter-spacing: .05em;
  text-transform: uppercase;
}
.ve-ip-page-header h1 {
  max-width: 12ch;
  margin: .4rem 0 .7rem;
  font-size: clamp(3.25rem, 10vw, 5.8rem);
  line-height: .93;
  letter-spacing: -.035em;
  text-wrap: balance;
}
.ve-ip-page-header p:last-child {
  max-width: 58ch;
  margin: 0;
  color: var(--text-dim);
  font-size: clamp(1.05rem, 2vw, 1.3rem);
}
.ve-ip-explorer {
  margin-bottom: 1.2rem;
  border: 1px solid var(--border-strong);
  border-radius: 16px;
  padding: 1.2rem;
  background: var(--surface);
}
.ve-ip-explorer-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(16rem, .55fr);
  gap: 1.5rem;
  align-items: end;
}
.ve-ip-explorer .ve-ip-label { padding: 0; }
.ve-ip-explorer h2 {
  margin: .25rem 0 .4rem;
  font-size: 2rem;
  letter-spacing: -.025em;
  text-wrap: balance;
}
.ve-ip-explorer-intro p:last-child {
  max-width: 62ch;
  margin: 0;
  color: var(--text-dim);
}
.ve-ip-search {
  display: grid;
  gap: .35rem;
  color: var(--text-dim);
  font-family: var(--font-mono);
  font-size: .78rem;
}
.ve-ip-search input {
  width: 100%;
  min-height: 2.8rem;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: .65rem .8rem;
  color: var(--text);
  background: var(--surface-elevated);
}
.ve-ip-search input:focus-visible,
.ve-ip-filter-row button:focus-visible,
.ve-ip-source button:focus-visible {
  outline: 3px solid color-mix(in oklch, var(--accent-teal) 45%, transparent);
  outline-offset: 2px;
}
.ve-ip-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: .45rem;
  margin-top: 1rem;
}
.ve-ip-filter-row button,
.ve-ip-source button {
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  padding: .38rem .7rem;
  color: var(--text-dim);
  background: transparent;
  cursor: pointer;
}
.ve-ip-filter-row button[aria-pressed="true"] {
  color: var(--surface);
  background: var(--text);
}
.ve-ip-results {
  margin: .85rem 0 0;
  color: var(--text-dim);
  font-family: var(--font-mono);
  font-size: .78rem;
}
.ve-ip-block {
  margin: 0 0 1.2rem;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  overflow: hidden;
}
.ve-ip-block > h2 {
  margin: .2rem 0 0;
  padding: 0 1.15rem;
  font-size: clamp(1.5rem, 3vw, 2.2rem);
  letter-spacing: -.025em;
  text-wrap: balance;
}
.ve-ip-label { display: block; padding: 1rem 1.15rem 0; }
.ve-ip-body { padding: 1rem 1.15rem 1.15rem; }
.ve-ip-hero {
  background: linear-gradient(145deg, var(--surface-elevated), var(--surface));
  box-shadow: var(--shadow-soft);
}
.ve-ip-hero .ve-ip-body { padding: 1.25rem; }
.ve-ip-summary {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
}
.ve-ip-summary p {
  max-width: 62ch;
  margin: 0;
  color: var(--text-dim);
  font-size: 1.08rem;
}
.ve-ip-pill {
  display: inline-flex;
  align-items: center;
  width: max-content;
  border-radius: 999px;
  padding: .22rem .55rem;
  background: var(--accent-soft);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: .74rem;
}
.ve-ip-pill--high, .ve-ip-pill--critical { background: color-mix(in oklch, var(--danger) 20%, transparent); }
.ve-ip-pill--medium { background: color-mix(in oklch, var(--warn) 24%, transparent); }
.ve-ip-pill--low { background: color-mix(in oklch, var(--ok) 20%, transparent); }
table {
  width: 100%;
  border-collapse: collapse;
  overflow: hidden;
}
th, td {
  padding: .75rem .8rem;
  border-bottom: 1px solid var(--border);
  text-align: left;
  vertical-align: top;
}
th {
  color: var(--text-dim);
  font-family: var(--font-mono);
  font-size: .78rem;
  font-weight: 400;
}
tr:last-child td { border-bottom: 0; }
.ve-ip-dashboard {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: .75rem;
}
.ve-ip-kpi {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: .9rem;
  background: var(--surface-elevated);
}
.ve-ip-kpi strong { display: block; font-size: 1.75rem; letter-spacing: -.03em; }
.ve-ip-kpi span, .ve-ip-kpi small, .ve-ip-muted { color: var(--text-dim); }
.ve-ip-timeline {
  counter-reset: timeline;
  display: grid;
  gap: .75rem;
  padding: 0;
  margin: 0;
  list-style: none;
}
.ve-ip-timeline li {
  display: grid;
  grid-template-columns: 2.2rem 1fr;
  gap: .75rem;
  align-items: start;
}
.ve-ip-timeline li > span {
  display: grid;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 999px;
  background: var(--accent-soft);
  font-family: var(--font-mono);
}
.ve-ip-file-tree {
  display: grid;
  gap: .4rem;
  padding: 0;
  margin: 0;
  list-style: none;
}
.ve-ip-file-tree code, code {
  border-radius: 8px;
  background: var(--surface-recessed);
  padding: .14rem .32rem;
}
.code-file {
  border: 1px solid var(--border);
  border-radius: 14px;
  overflow: hidden;
  background: var(--surface-recessed);
}
.code-file__header {
  padding: .65rem .8rem;
  border-bottom: 1px solid var(--border);
  color: var(--text-dim);
}
.code-block {
  margin: 0;
  padding: 1rem;
  overflow: auto;
  white-space: pre-wrap;
}
.ve-ip-tabs [role="tablist"] {
  display: flex;
  gap: .45rem;
  flex-wrap: wrap;
  margin-bottom: .75rem;
}
.ve-ip-tabs [role="tab"] {
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: .42rem .7rem;
  color: var(--text-dim);
  background: var(--surface-elevated);
  cursor: pointer;
}
.ve-ip-tabs [aria-selected="true"] {
  color: var(--text);
  border-color: var(--accent);
}
.diagram-shell {
  display: grid;
  gap: .7rem;
}
.diagram-shell__hint {
  color: var(--text-dim);
  font-size: .9rem;
}
.mermaid-wrap {
  border: 1px solid var(--border);
  border-radius: 14px;
  overflow: hidden;
  background: var(--surface-recessed);
}
.zoom-controls {
  display: flex;
  justify-content: flex-end;
  gap: .35rem;
  padding: .55rem;
  border-bottom: 1px solid var(--border);
}
.zoom-controls button { min-width: 2.1rem; padding: .32rem .55rem; }
.mermaid-viewport {
  min-height: 24rem;
  overflow: hidden;
  display: grid;
  place-items: center;
  cursor: grab;
  touch-action: none;
}
.mermaid-canvas {
  transform-origin: center center;
  transition: transform .18s ease-out;
  min-width: min(48rem, 100%);
}
.mermaid-canvas svg {
  max-width: 100%;
  height: auto;
}
.mermaid-source {
  margin: 0;
  padding: 1rem;
  color: var(--text-dim);
  white-space: pre-wrap;
}
.mermaid-wrap[data-render-state="rendered"] .mermaid-source { display: none; }
.mermaid-error {
  color: var(--danger);
  white-space: pre-wrap;
}
.ve-ip-question, .ve-ip-check {
  display: grid;
  gap: .4rem;
  margin-bottom: .75rem;
}
.ve-ip-field-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: .75rem;
}
.ve-ip-readiness-policy {
  flex: none;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  padding: .16rem .48rem;
  color: var(--text-dim);
  font-family: var(--font-mono);
  font-size: .7rem;
}
.ve-ip-readiness-policy--required {
  border-color: var(--accent);
  color: var(--text);
}
.ve-ip-question input {
  width: 100%;
  min-height: 2.75rem;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: .65rem .8rem;
  color: var(--text);
  background: var(--surface-elevated);
}
.ve-ip-check {
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
}
.ve-ip-check input { width: 1.15rem; height: 1.15rem; accent-color: var(--accent-sage); }
.ve-ip-field, .ve-ip-check-row { margin-bottom: .85rem; }
.ve-ip-field .ve-ip-question, .ve-ip-check-row .ve-ip-check { margin-bottom: .3rem; }
.ve-ip-readiness-copy {
  margin: 0 0 1rem;
  color: var(--text-dim);
  font-size: .88rem;
}
.ve-ip-persistence {
  display: inline-flex;
  align-items: center;
  gap: .45rem;
  min-height: 1.5rem;
  color: var(--text-dim);
  font-family: var(--font-mono);
  font-size: .72rem;
}
.ve-ip-persistence[data-persistence-state="pending"] { color: var(--accent-teal); }
.ve-ip-persistence[data-persistence-state="saved"] { color: var(--accent-sage); }
.ve-ip-persistence[data-persistence-state="failed"] { color: var(--danger); }
.ve-ip-comment-control { display: inline-flex; flex-wrap: wrap; align-items: center; gap: .65rem; }
.ve-ip-review-metadata {
  display: flex;
  flex-wrap: wrap;
  gap: .45rem 1rem;
  color: var(--text-dim);
  font-family: var(--font-mono);
  font-size: .78rem;
}
.ve-ip-approval-readiness {
  margin: .85rem 0;
  padding: .7rem .8rem;
  border-left: 3px solid var(--accent-gold);
  background: var(--surface-recessed);
}
.ve-ip-approval-readiness[data-ready="true"] { border-left-color: var(--accent-sage); }
.ve-ip-review-comments {
  margin-top: 1rem;
  padding-top: .85rem;
  border-top: 1px solid var(--border);
}
.ve-ip-review-comments h3 { margin-top: 0; }
.ve-ip-review-comments ul { padding-left: 1.2rem; }
.ve-ip-review-comments li { margin-bottom: .65rem; }
.ve-ip-approval-receipt {
  margin-top: 1rem;
  padding: 1rem;
  border: 1px solid var(--accent-sage);
  border-radius: 14px;
  background: color-mix(in oklch, var(--accent-sage) 9%, var(--surface));
}
.ve-ip-approval-receipt h3 { margin-top: 0; }
.ve-ip-approval-receipt pre {
  padding: .75rem;
  background: var(--surface-recessed);
  white-space: pre-wrap;
  overflow: auto;
}
.ve-ip-actions {
  display: flex;
  flex-wrap: wrap;
  gap: .65rem;
  margin-top: 1rem;
}
.ve-ip-actions button {
  padding: .65rem .9rem;
}
.ve-ip-actions button:first-child {
  background: var(--text);
  color: var(--surface);
}
.ve-ip-before-after {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: .8rem;
}
.ve-ip-before-after > div, .ve-ip-callout {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 1rem;
  background: var(--surface-elevated);
}
.ve-ip-callout--risk { background: color-mix(in oklch, var(--danger) 10%, var(--surface)); }
.ve-ip-callout--warning { background: color-mix(in oklch, var(--warn) 14%, var(--surface)); }
.ve-ip-callout--decision { background: color-mix(in oklch, var(--accent-teal) 12%, var(--surface)); }
.ve-ip-wireframe {
  border: 1px solid var(--border);
  border-radius: 14px;
  min-height: 18rem;
  overflow: hidden;
  contain: paint;
  background: var(--surface-recessed);
}
.wf-muted { color: var(--text-dim); }
.primary {
  border: 0;
  border-radius: 999px;
  padding: .7rem 1rem;
  background: var(--text);
  color: var(--surface);
}
.ve-ip-component-meta {
  display: grid;
  grid-template-columns: minmax(7rem, .25fr) 1fr;
  gap: 1rem;
  align-items: baseline;
  border-top: 1px solid var(--border);
  padding: .85rem 1.15rem;
  color: var(--text-dim);
}
.ve-ip-component-meta span {
  color: var(--accent-teal);
  font-family: var(--font-mono);
  font-size: .76rem;
}
.ve-ip-component-meta p { margin: 0; }
.ve-ip-source { border-top: 1px solid var(--border); }
.ve-ip-source summary {
  padding: .8rem 1.15rem;
  color: var(--text-dim);
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: .78rem;
}
.ve-ip-source-toolbar {
  display: flex;
  justify-content: end;
  padding: 0 1.15rem .65rem;
}
.ve-ip-source pre {
  margin: 0;
  border-radius: 0;
  max-height: 24rem;
}
.ve-ip-source button[data-copy-state="copied"] {
  color: var(--surface);
  background: var(--accent-sage);
}
.ve-ip-third-party-notices > summary {
  padding: 1rem 1.15rem;
  color: var(--text-dim);
  cursor: pointer;
  font-family: var(--font-mono);
}
.ve-ip-third-party-notices[open] > summary { border-bottom: 1px solid var(--border); }
.ve-ip-third-party-notices__body { padding: 1rem 1.15rem 1.15rem; }
.ve-ip-third-party-notices article + article {
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--border);
}
.ve-ip-third-party-notices h3 { margin-bottom: .4rem; }
.ve-ip-third-party-notices article > p { margin: .35rem 0; }
.ve-ip-third-party-notices pre { max-height: 24rem; border-radius: 14px; background: var(--surface-recessed); }
.ve-ip-block[hidden] { display: none; }
@media (max-width: 860px) {
  .ve-ip-nav {
    position: sticky;
    top: 0;
    inset: auto;
    width: auto;
    margin: .75rem;
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .ve-ip-nav a { flex: 0 0 auto; white-space: nowrap; }
  .ve-ip-main {
    width: min(100% - 1.5rem, 74rem);
    padding: 1rem 0 4rem;
  }
  .ve-ip-chrome {
    position: static;
    display: flex;
    width: max-content;
    margin: .75rem .75rem 0 auto;
  }
  .ve-ip-page-header { min-height: 24rem; }
  .ve-ip-explorer-intro { grid-template-columns: 1fr; }
  .ve-ip-component-meta { grid-template-columns: 1fr; gap: .25rem; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .mermaid-canvas { transition: none; }
}
`;async function le(){try{return await lf("plugins/Muse/skills/do-muse/templates/interactive-plan-shell.html","utf8")}catch{return tf}}function bf(s){if(s.manifest.kind!=="styleguide")return"";let a=['<button type="button" data-component-filter="" aria-pressed="true">All</button>',...Array.from(new Set(Ls.map((c)=>di[c].category))).map((c)=>`<button type="button" data-component-filter="${Q(c)}" aria-pressed="false">${Q(c)}</button>`)].join(""),e=s.plan.blocks.length,d=new Set(s.plan.blocks.map((c)=>c.type)).size,m=`${e} ${e===1?"example":"examples"} \xB7 ${d} unique of canonical ${Ls.length}`;return`<section class="ve-ip-explorer" data-component-explorer data-component-example-count="${e}" data-component-count="${d}" data-component-canonical-count="${Ls.length}" aria-labelledby="component-explorer-title"><div class="ve-ip-explorer-intro"><div><p class="ve-ip-label">Component reference</p><h2 id="component-explorer-title">Catalog</h2><p>Browse ${m}. Search by component name or purpose, filter by family, inspect the rendered result, then copy the exact MDX source.</p></div><label class="ve-ip-search"><span>Search components</span><input type="search" data-component-search placeholder="Try \u201Cdiagram\u201D, \u201Crisk\u201D, or \u201Creview\u201D" autocomplete="off" /></label></div><div class="ve-ip-filter-row" role="group" aria-label="Component families">${a}</div><p class="ve-ip-results" data-component-results aria-live="polite">${m}</p></section>`}function wf(s){return s.plan.blocks.map((i)=>{let a=s.manifest.kind==="styleguide"?i.type:i.props.title??i.type;return`<a href="#${Q(i.id)}">${Q(a)}</a>`}).join("")}async function xf(){return`<details class="ve-ip-block ve-ip-card ve-ip-third-party-notices"><summary>Third-party font notices</summary><div class="ve-ip-third-party-notices__body"><p>Copyright notices and SIL Open Font License 1.1 terms for fonts embedded in this portable file.</p>${(await Ea()).map((a)=>{let e=a.assets.map((d)=>`<li><code>${Q(d)}</code></li>`).join("");return`<article><h3>${Q(a.package)} ${Q(a.version)}</h3><p>Embedded assets:</p><ul>${e}</ul><pre class="code-block">${Q(a.text)}</pre></article>`}).join("")}</div></details>`}async function ce(s,i=!1,a,e){let d=a??await le(),m=await rr(e),c=gf.replaceAll("{{PRIMARY}}",m.primary),f=s.manifest.kind==="styleguide",t=[$i(s.plan.blocks,{staticMode:i,componentExplorer:f}),s.canvas?`<section class="ve-ip-block ve-ip-card" id="canvas"><div class="ve-ip-label">Canvas</div><h2>Canvas</h2>${$i(s.canvas.blocks,{staticMode:i,componentExplorer:!1})}</section>`:"",i?await xf():""].join(`
`),g=await $a(i),y=i?"":'<section class="ve-ip-review-sync" data-review-sync aria-live="polite"><strong data-review-sync-title>Loading saved review\u2026</strong><span data-review-sync-detail>Review controls unlock after server state and comments load.</span><button type="button" data-review-retry hidden>Retry</button></section>',x=d.replaceAll("{{TITLE}}",Q(s.manifest.title)).replaceAll("{{KIND}}",Q(s.manifest.kind)).replaceAll("{{SUBTITLE}}",f?"A human-facing reference for every renderer-owned MDX component.":i?"Static export. Interactive persistence requires the local review bridge.":"Local interactive review surface.").replaceAll("{{REVIEW_AUTHORITY}}",i?"static":"loading").replaceAll("{{EXPLORER}}",bf(s)).replaceAll("{{REVIEW_SYNC}}",y).replaceAll("{{NAV}}",wf(s)).replaceAll("{{CONTENT}}",t).replaceAll("{{FONTS}}",g).replaceAll("{{STYLE}}",c).replaceAll("{{MERMAID_URL}}",Na).replaceAll("{{MERMAID_SRI}}",Sa).replaceAll("{{CLIENT}}",i?ka:Ga),b=[...s.plan.blocks,...s.canvas?.blocks??[]],F=f?new Set(s.plan.blocks):void 0,V=b.map(({id:X})=>X);if(s.canvas)V.push("canvas");for(let X of b){if(X.type!=="CommentAnchor"||F?.has(X))V.push(..._(X,"title"));if(V.push(..._(X,"instructions")),i)continue;V.push(..._(X,"tabs"),..._(X,"panels"))}let z=Ar(x,V);if(z.length)throw Error(`Invalid rendered HTML:
${z.join(`
`)}`);return x}async function Xi(s,i){let a=await fe(s),e=ga(s,a.manifest.dist);await cf(e,{recursive:!0}),await Ia(e);let d=ga(e,"index.html"),m=ga(e,"static-export.html"),c=await le();return await ve(d,await ce(a,!1,c,i)),await ve(m,await ce(a,!0,c,i)),{indexPath:d,staticExportPath:m}}import{readFile as De,realpath as Af}from"fs/promises";import{join as ke}from"path";import{createHash as Mf,randomUUID as cs}from"crypto";import{constants as G,realpathSync as Nf}from"fs";import{link as Sf,lstat as J,mkdir as Xa,open as Bi,readdir as As,readlink as Ya,realpath as Fs,rename as ls,rm as T,symlink as Pi,writeFile as We}from"fs/promises";import{basename as $f,join as Y,resolve as qs}from"path";import{isDeepStrictEqual as ji}from"util";import{join as te}from"path";var yf=/[\\\u0000-\u001f\u007f-\u00a0<>&#*_`\[\]()!|]/g;function vs(s){return String(s??"").replace(yf,(i)=>`\\u${i.charCodeAt(0).toString(16).padStart(4,"0")}`)}function hf(s){let i={};for(let a of s.plan.blocks){let e=k(a.body);if(e.length)(i[a.type]??=[]).push(...e)}return i}function ba(s,i){let a=ie(i);if(a.length)throw Error(a.join(`
`));let e=hf(s);return{status:"approved",planSlug:s.manifest.slug,planPath:te(s.rootDir,s.manifest.entry),approvedAt:i.approvedAt??new Date().toISOString(),approvedScope:e.ImplementationTimeline??[],decisions:e.DecisionMatrix??[],answers:i.answers,implementationEntry:te(s.rootDir,s.manifest.entry),approvalDigest:i.approvalDigest,verification:e.Checklist??[],openRisks:e.RiskRegister??[]}}function ge(s){let i=[...s.matchAll(/^Canonical-Handoff: ([A-Za-z0-9_-]+)$/gm)];if(i.length!==1)throw Error("Agent handoff Markdown must contain exactly one canonical payload");let a=JSON.parse(Buffer.from(i[0][1],"base64url").toString("utf8")),e=ps(a);if(e.length)throw Error(e.join(`
`));return a}function wa(s){let i=(d)=>d.length?d.map((m)=>`- ${vs(m)}`).join(`
`):"- None recorded",a=Object.entries(s.answers).length?Object.entries(s.answers).sort(([d],[m])=>d.localeCompare(m)).map(([d,m])=>`- ${vs(d)} = ${vs(JSON.stringify(m))}`).join(`
`):"- None recorded",e=Buffer.from(JSON.stringify(s),"utf8").toString("base64url");return`# Agent Handoff: ${vs(s.planSlug)}

Status: ${vs(s.status)}
Approved: ${vs(s.approvedAt)}
Plan: ${vs(s.planPath)}
Implementation-Entry: ${vs(s.implementationEntry)}
Approval-Digest: ${vs(s.approvalDigest)}
Canonical-Handoff: ${e}

## Approved Scope

${i(s.approvedScope)}

## Decisions

${i(s.decisions)}

## Answers

${a}

## Verification

${i(s.verification)}

## Open Risks

${i(s.openRisks)}
`}import{constants as ws}from"fs";import{lstat as Js,open as Fe,readFile as of,realpath as Hf}from"fs/promises";import{resolve as Yi}from"path";import{dlopen as ya,FFIType as R,ptr as be,read as Ff}from"bun:ffi";var ha=".muse-review.lock",Qf=2,zf=4,Vf=8,Zi=500,Xf=3221225472,Yf=3,Zf=4,Jf=128,Wf=2097152,qf=3,jf=32,Kf=33,Uf=0xffffffffffffffffn,Rf,we={flock:{args:[R.i32,R.i32],returns:R.i32}};function xe(s,i){if(s===null)throw Error(`${i} returned a null errno pointer`);return Ff.i32(s)}function xa(s,i){if(i==="darwin"){let e=ya(s,{...we,__error:{args:[],returns:R.ptr}});return{flock:(d,m)=>e.symbols.flock(d,m),errno:()=>xe(e.symbols.__error(),"__error")}}let a=ya(s,{...we,__errno_location:{args:[],returns:R.ptr}});return{flock:(e,d)=>a.symbols.flock(e,d),errno:()=>xe(a.symbols.__errno_location(),"__errno_location")}}function Lf(s,i){return(i==="darwin"?{5:"EIO",9:"EBADF",35:"EWOULDBLOCK",45:"ENOTSUP",77:"ENOLCK",102:"EOPNOTSUPP"}:{5:"EIO",9:"EBADF",11:"EWOULDBLOCK",37:"ENOLCK",38:"ENOSYS",95:"EOPNOTSUPP"})[s]??`ERRNO_${s}`}function ye(s,i,a,e){let d=Lf(a,e),m=Object.assign(Error(`${d}: flock ${i} failed for ${s}`),{code:d,errno:a,syscall:"flock",path:s});return Error(`Could not ${i} review lock at ${s}: ${d} (${a})`,{cause:m})}function he(s,i,a,e,d){if(s(a,Qf|zf)!==0){let m=i();if(m===(d==="darwin"?35:11))return;throw ye(e,"acquire",m,d)}return{release(){if(s(a,Vf)!==0)throw ye(e,"release",i(),d)}}}function Bf(s){let i=new Uint16Array(s.length+1);for(let a=0;a<s.length;a+=1)i[a]=s.charCodeAt(a);return i}async function Pf(){if(process.platform==="win32"){let e=ya("kernel32.dll",{CreateFileW:{args:[R.ptr,R.u32,R.u32,R.ptr,R.u32,R.u32,R.u64],returns:R.u64},LockFileEx:{args:[R.u64,R.u32,R.u32,R.u32,R.u32,R.ptr],returns:R.i32},CloseHandle:{args:[R.u64],returns:R.i32},GetLastError:{args:[],returns:R.u32}});return{kind:"windows",async tryLock(d){let m=Yi(d.path,ha),c=Bf(m),f=e.symbols.CreateFileW(be(c),Xf,Yf,null,Zf,Jf|Wf,0n);if(f===Uf){let y=e.symbols.GetLastError();if(y===jf)return;throw Error(`CreateFileW failed for the review lock with Windows error ${y}`)}let t;try{if(t=await Js(m,{bigint:!0}),!t.isFile()||t.isSymbolicLink())throw Error(`Review lock path must be a regular non-symlink file at ${m}`)}catch(y){throw e.symbols.CloseHandle(f),y}let g=new Uint8Array(32);for(let y=0;y<Zi;y+=1){if(e.symbols.LockFileEx(f,qf,0,4294967295,4294967295,be(g))!==0){try{let b=await Js(m,{bigint:!0});if(!b.isFile()||b.isSymbolicLink()||b.dev!==t.dev||b.ino!==t.ino||b.size!==t.size||b.mtimeNs!==t.mtimeNs||b.ctimeNs!==t.ctimeNs)throw Error(`Review lock path generation changed during Windows acquisition at ${m}`)}catch(b){throw e.symbols.CloseHandle(f),b}return{release(){e.symbols.CloseHandle(f)}}}let x=e.symbols.GetLastError();if(x!==Kf)throw e.symbols.CloseHandle(f),Error(`LockFileEx failed for the review lock with Windows error ${x}`);if(y+1===Zi)throw e.symbols.CloseHandle(f),Error(`Timed out waiting for Windows review lock at ${m}`);await Bun.sleep(10)}throw e.symbols.CloseHandle(f),Error(`Timed out waiting for Windows review lock at ${m}`)}}}if(process.platform!=="darwin"&&process.platform!=="linux")throw Error(`Review locking is unsupported on ${process.platform}`);let s=process.platform,i;if(s==="darwin")i=xa("/usr/lib/libSystem.B.dylib",s);else{let e=process.arch==="x64"?"x86_64":process.arch==="arm64"?"aarch64":process.arch,d=["libc.so.6","libc.so",`ld-musl-${e}.so.1`,`/lib/ld-musl-${e}.so.1`];for(let m of d)try{i=xa(m,s);break}catch{}if(!i){let m="";try{m=await of("/proc/self/maps","utf8")}catch{throw Error("Could not resolve Linux libc for review locking")}let f=(m.match(/\/\S*(?:libc\.so(?:\.\d+)*|ld-musl-[^\s/]+\.so\.1)/g)??[]).find((t)=>!t.includes("libcap")&&!t.includes("libcrypto"));if(!f)throw Error("Could not resolve the loaded Linux libc for review locking");i=xa(f,s)}}if(!i)throw Error("Could not initialize Unix libc review locking");let a=i;return{kind:"unix",async tryLock(e){return he(a.flock,a.errno,e.handle.fd,e.path,s)},async tryLegacyLock(e){return he(a.flock,a.errno,e.handle.fd,e.path,s)}}}async function nf(s){let i=await Hf(s),a=await Fe(i,ws.O_RDONLY|ws.O_DIRECTORY|ws.O_NOFOLLOW|ws.O_NONBLOCK);try{let[e,d]=await Promise.all([a.stat({bigint:!0}),Js(i,{bigint:!0})]);if(!e.isDirectory()||!d.isDirectory()||d.isSymbolicLink()||e.dev!==d.dev||e.ino!==d.ino)throw Error(`Plan root is not bound to its opened generation at ${i}`);return{path:i,handle:a,descriptor:e}}catch(e){throw await a.close(),e}}async function oe(s){let[i,a]=await Promise.all([s.handle.stat({bigint:!0}),Js(s.path,{bigint:!0})]);if(!i.isDirectory()||!a.isDirectory()||a.isSymbolicLink()||i.dev!==s.descriptor.dev||i.ino!==s.descriptor.ino||a.dev!==i.dev||a.ino!==i.ino)throw Error(`Plan root generation changed at ${s.path}`)}async function Cf(s){let i=Yi(s.path,ha),a=await Fe(i,ws.O_RDWR|ws.O_CREAT|ws.O_NOFOLLOW|ws.O_NONBLOCK,384);try{let[e,d]=await Promise.all([a.stat({bigint:!0}),Js(i,{bigint:!0})]);if(!e.isFile()||!d.isFile()||d.isSymbolicLink()||e.dev!==d.dev||e.ino!==d.ino)throw Error(`Review lock path is not bound to its opened file at ${i}`);return{path:i,handle:a,descriptor:e}}catch(e){throw await a.close(),e}}async function Of(s){let[i,a]=await Promise.all([s.handle.stat({bigint:!0}),Js(s.path,{bigint:!0})]);if(!i.isFile()||!a.isFile()||a.isSymbolicLink()||i.dev!==s.descriptor.dev||i.ino!==s.descriptor.ino||a.dev!==i.dev||a.ino!==i.ino)throw Error(`Review lock path generation changed at ${s.path}`)}async function He(s,i,a,e){let d=[];try{a?.release()}catch(m){d.push(m)}try{await e?.handle.close()}catch(m){d.push(m)}try{s.release()}catch(m){d.push(m)}try{await i.handle.close()}catch(m){d.push(m)}return d}async function oa(s){let i=await(Rf??=Pf());for(let a=0;a<Zi;a+=1){let e=await nf(s),d;try{d=await i.tryLock(e)}catch(f){throw await e.handle.close(),f}if(d===void 0){await e.handle.close(),await Bun.sleep(10);continue}let m,c;try{if(i.kind==="unix"){m=await Cf(e);for(let y=0;y<Zi;y+=1){if(await oe(e),c=await i.tryLegacyLock(m),c!==void 0)break;await Bun.sleep(10)}if(!c)throw Error(`Timed out waiting for legacy review lock at ${Yi(e.path,ha)}`)}let f=!1,t=async()=>{if(f)throw Error(`Review lock was already released for ${e.path}`);await oe(e)},g=async()=>{if(await t(),m)await Of(m)};return await g(),{assertOwned:g,assertCanonicalOwned:t,async release(){if(f)return;f=!0;let y=await He(d,e,c,m);if(y.length)throw AggregateError(y,`Review lock release failed for ${e.path}`)}}}catch(f){let t=await He(d,e,c,m);if(t.length)throw AggregateError([f,...t],`Review lock acquisition cleanup failed for ${e.path}`);throw f}}throw Error(`Timed out waiting for review lock for ${Yi(s)}`)}var Ki=".muse-review",p="current",qe="initialized",Qs=["plan-state.json","comments.json","agent-handoff.json","agent-handoff.md"],Ef=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,je=64;class ni extends Error{constructor(){super(`Review wait limit exceeded; at most ${je} waiters are supported`);this.name="ReviewWaiterLimitError"}}class Fa extends Error{constructor(){super("Review wait aborted");this.name="ReviewWaitAbortedError"}}var Wi=new Map,Ts=new Map;function Ji(s){try{s?.()}catch{}}function If(s,i){let a={planDir:s,generation:i};for(let d of Wi.get(s)??[])try{d(a)}catch{}let e=Ts.get(s);if(!e)return;Ts.delete(s);for(let d of e)d.resolve(i)}function Ke(s,i){let a=Nf(s),e=Wi.get(a)??new Set;return e.add(i),Wi.set(a,e),()=>{if(e.delete(i),e.size===0)Wi.delete(a)}}async function Ue(s,i,a={}){let e=await Fs(s),d=Ts.get(e)??new Set;if(d.size>=je)throw new ni;let m=!1,c=!1,f,t=(x)=>{if(d.delete(x),d.size===0)Ts.delete(e);if(f)a.signal?.removeEventListener("abort",f)},g,y=new Promise((x,b)=>{g={resolve:x,reject:b}});if(f=()=>{if(t(g),g.reject(new Fa),m&&!c)c=!0,Ji(a.onCancelled)},a.signal?.aborted)throw f(),new Fa;a.signal?.addEventListener("abort",f,{once:!0}),d.add(g),Ts.set(e,d);try{let x=await ii(e);if(x.generation!==i)return t(g),x;return m=!0,Ji(a.onParked),await y,t(g),c=!0,Ji(a.onDelivered),await ii(e)}catch(x){if(t(g),m&&!c)c=!0,Ji(a.onCancelled);throw x}}class ts extends Error{failure;constructor(s,i){super(i);this.failure=s;this.name="ReviewOperationError"}}class Za extends Error{published;restorable;constructor(s,i,a){super("Published review snapshot failed canonical postcommit verification",{cause:a});this.published=s;this.restorable=i;this.name="SnapshotCommitVerificationError"}}function L(s,i){return s.dev===i.dev&&s.ino===i.ino&&s.size===i.size&&s.mtimeNs===i.mtimeNs&&s.ctimeNs===i.ctimeNs}function Ws(s,i){return s.dev===i.dev&&s.ino===i.ino}async function A(s){let i=await Bi(s,G.O_RDONLY|G.O_DIRECTORY|G.O_NOFOLLOW|G.O_NONBLOCK);try{let[a,e]=await Promise.all([i.stat({bigint:!0}),J(s,{bigint:!0})]);if(!a.isDirectory()||!e.isDirectory()||e.isSymbolicLink()||a.dev!==e.dev||a.ino!==e.ino)throw Error(`Directory path is not bound to its opened generation at ${s}`);return{path:s,handle:i,stats:a}}catch(a){throw await i.close(),a}}async function K(s){let[i,a]=await Promise.all([s.handle.stat({bigint:!0}),J(s.path,{bigint:!0})]);if(i.dev!==s.stats.dev||i.ino!==s.stats.ino||a.dev!==s.stats.dev||a.ino!==s.stats.ino)throw Error(`Directory path generation changed at ${s.path}`)}async function Ja(s,i){if(i>BigInt(Number.MAX_SAFE_INTEGER))throw Error("Plan authority file is too large to read safely");let a=Buffer.alloc(Number(i)),e=0;while(e<a.length){let d=await s.read(a,e,a.length-e,e);if(d.bytesRead===0)throw Error("Plan authority file ended while being read");e+=d.bytesRead}return a}async function Ha(s,i){let a;try{a=await Bi(s,G.O_RDONLY|G.O_NOFOLLOW|G.O_NONBLOCK)}catch(e){if(!i&&typeof e==="object"&&e!==null&&"code"in e&&e.code==="ENOENT")return{path:s,exists:!1};throw e}try{let[e,d]=await Promise.all([a.stat({bigint:!0}),J(s,{bigint:!0})]);if(!e.isFile()||!d.isFile()||d.isSymbolicLink()||e.dev!==d.dev||e.ino!==d.ino)throw Error(`Plan authority path is not bound to its opened file at ${s}`);let m=await Ja(a,e.size),[c,f]=await Promise.all([a.stat({bigint:!0}),J(s,{bigint:!0})]);if(!L(e,c)||!L(e,f))throw Error(`Plan authority changed while being captured at ${s}`);return{path:s,exists:!0,bytes:m,handle:a,stats:e}}catch(e){throw await a.close(),e}}async function Re(s){let i=await J(s,{bigint:!0});if(!i.isDirectory()||i.isSymbolicLink())throw Error(`Plan root must be a non-symlink directory at ${s}`);let a=await Promise.allSettled([Ha(Y(s,"plan.mdx"),!0),Ha(Y(s,"canvas.mdx"),!1),Ha(Y(s,"visual-explainer.json"),!1)]),e=a.find((m)=>m.status==="rejected");if(e)throw await Promise.allSettled(a.filter((m)=>m.status==="fulfilled").map((m)=>m.value.handle?.close())),e.reason;let d=a.map((m)=>m.value);try{let m=await J(s,{bigint:!0});if(!L(i,m))throw Error(`Plan root changed while authority was captured at ${s}`);let[c,f,t]=d;return{root:i,files:d,plan:ta(s,{plan:c.bytes.toString("utf8"),canvas:f.bytes?.toString("utf8"),manifest:t.bytes?.toString("utf8")})}}catch(m){throw await Promise.allSettled(d.map((c)=>c.handle?.close())),m}}async function Wa(s,i){let a=await J(s,{bigint:!0});if(i.root.dev!==a.dev||i.root.ino!==a.ino)throw Error(`Plan root generation changed at ${s}`);for(let e of i.files){if(!e.exists){if(await Pe(e.path))throw Error(`Plan source appeared during approval at ${e.path}`);continue}let[d,m,c]=await Promise.all([e.handle.stat({bigint:!0}),J(e.path,{bigint:!0}),Ja(e.handle,e.stats.size)]);if(!L(e.stats,d)||!L(e.stats,m)||!c.equals(e.bytes))throw Error(`Plan source changed during approval at ${e.path}`)}}async function Le(s){if(s)await Promise.allSettled(s.files.map((i)=>i.handle?.close()))}async function rs(s,i){let a=Y(s,Ki);if(i)try{await Xa(a)}catch(c){if(!(typeof c==="object"&&c!==null&&("code"in c)&&c.code==="EEXIST"))throw c}let e=await J(a);if(!e.isDirectory()||e.isSymbolicLink())throw Error(`Review store must be a plan-local non-symlink directory at ${a}`);let[d,m]=await Promise.all([Fs(s),Fs(a)]);if(m!==qs(d,Ki))throw Error(`Review store escapes the plan directory at ${a}`);return a}async function Ci(s,i){let a=await rs(s,i),e=Y(a,"bundles");if(i)try{await Xa(e)}catch(f){if(!(typeof f==="object"&&f!==null&&("code"in f)&&f.code==="EEXIST"))throw f}let d=await J(e);if(!d.isDirectory()||d.isSymbolicLink())throw Error(`Review bundles root must be a plan-local non-symlink directory at ${e}`);let[m,c]=await Promise.all([Fs(a),Fs(e)]);if(c!==qs(m,"bundles"))throw Error(`Review bundles root escapes the review store at ${e}`);return e}async function js(s,i){let a=await rs(s,!1),e=await Ci(s,!1),d=await J(i,{bigint:!0});if(!d.isSymbolicLink())throw Error(`Current review pointer is not a symlink at ${i}`);let m=await Ya(i),c=m.replaceAll("\\","/"),f=c.match(/^bundles\/([0-9a-f-]+)$/);if(!f||!Ef.test(f[1]))throw Error(`Invalid current review bundle target '${m}'`);let t=Y(e,f[1]),[g,y]=await Promise.all([J(t,{bigint:!0}),J(i,{bigint:!0})]);if(!L(d,y))throw Error(`Current review pointer generation changed at ${i}`);if(!g.isDirectory()||g.isSymbolicLink()||qs(a,c)!==qs(t))throw Error(`Current review bundle is not a regular directory at ${t}`);return{id:f[1],path:t,directory:g,pointer:d}}async function Ui(s){let i=await rs(s,!1);return js(s,Y(i,p))}async function Be(s){let i;try{i=await rs(s,!1)}catch(a){if(typeof a==="object"&&a!==null&&"code"in a&&a.code==="ENOENT")return;throw a}try{await J(Y(i,p))}catch(a){if(typeof a==="object"&&a!==null&&"code"in a&&a.code==="ENOENT")return;throw a}return Ui(s)}async function Pe(s){try{return await J(s),!0}catch(i){if(typeof i==="object"&&i!==null&&"code"in i&&i.code==="ENOENT")return!1;throw i}}function Qe(s){return typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s}function ne(s){if(s===void 0)return[];let i=JSON.parse(s);if(!Array.isArray(i))throw Error("Comments must be an array");let a={id:!0,blockId:!0,anchor:!0,body:!0,status:!0,createdAt:!0,resolvedAt:!0},e=new Set;for(let d of i){if(!d||typeof d!=="object"||Array.isArray(d))throw Error("Each comment must be an object");let m=d,c=Object.keys(m).find((t)=>!a[t]);if(c)throw Error(`Comment contains unknown field '${c}'`);let f=m.status==="resolved";if(typeof m.id!=="string"||m.id.trim().length===0||e.has(m.id)||typeof m.blockId!=="string"||m.blockId.trim().length===0||typeof m.body!=="string"||m.body.trim().length===0||!Qe(m.createdAt)||m.status!=="open"&&!f||m.anchor!==void 0&&(typeof m.anchor!=="string"||m.anchor.trim().length===0)||f&&(!Qe(m.resolvedAt)||Date.parse(m.resolvedAt)<Date.parse(m.createdAt))||!f&&m.resolvedAt!==void 0)throw Error("Comments must have unique nonblank ids, valid timestamps, and coherent open/resolved fields");e.add(m.id)}return i}function Ce(s,i){return[...s.plan.blocks,...s.canvas?.blocks??[]].some((a)=>a.id===i)}function qa(s,i){let a=i.find((e)=>!Ce(s,e.blockId));if(a)throw Error(`Persisted comment '${a.id}' references unknown blockId '${a.blockId}'`)}async function ys(s,i,a){let e=await Oe(s,a);return qa(i.plan,e.comments),e}function Qa(s){if(Array.isArray(s))return s.map(Qa);if(!s||typeof s!=="object")return s;return Object.fromEntries(Object.entries(s).sort(([i],[a])=>i.localeCompare(a)).map(([i,a])=>[i,Qa(a)]))}function si(s,i,a){let{approvalDigest:e,...d}=i,m=Qa({sources:Object.fromEntries(s.files.map((c)=>[$f(c.path),c.exists?{exists:!0,bytes:c.bytes.toString("base64")}:{exists:!1}])),state:d,comments:a});return Mf("sha256").update(JSON.stringify(m)).digest("hex")}function ja(s,i){if(i.state.status!=="approved"||i.handoffJson===void 0||i.handoffMarkdown===void 0||i.state.approvalDigest!==si(s,i.state,i.comments))throw Error("No coherent approved handoff is published");let a=JSON.parse(i.handoffJson),e=ba(s.plan,i.state);if(ps(a).length>0||!ji(a,e)||i.handoffMarkdown!==wa(e)||!ji(ge(i.handoffMarkdown),e))throw Error("No coherent approved handoff is published")}async function Df(s,i){let a=Y(s,i),e;try{e=await Bi(a,G.O_RDONLY|G.O_NOFOLLOW|G.O_NONBLOCK)}catch(c){if(typeof c==="object"&&c!==null&&"code"in c&&c.code==="ELOOP")throw Error(`Review bundle member '${i}' must be a regular non-symlink file`);throw c}let[d,m]=await Promise.all([e.stat({bigint:!0}),J(a,{bigint:!0})]);if(!d.isFile()||!m.isFile()||m.isSymbolicLink()||d.dev!==m.dev||d.ino!==m.ino)throw await e.close(),Error(`Review bundle member '${i}' must be a stable regular non-symlink file`);return{file:i,path:a,handle:e,before:d}}async function Oe(s,i){let a=await J(s,{bigint:!0});if(i&&!L(i,a))throw Error(`Review bundle path generation changed before it was read at ${s}`);let e=(await As(s)).sort();for(let x of e)if(!Qs.includes(x))throw Error(`Review bundle contains unexpected member '${x}' at ${s}`);for(let x of["plan-state.json","comments.json"])if(!e.includes(x))throw Error(`Review bundle is missing ${x} at ${s}`);if(["agent-handoff.json","agent-handoff.md"].filter((x)=>e.includes(x)).length===1)throw Error(`Review bundle must contain a coherent handoff pair at ${s}`);let m={},c=[];try{for(let x of e)c.push(await Df(s,x));for(let x of c)m[x.file]=await x.handle.readFile("utf8");for(let x of c){let[b,F]=await Promise.all([x.handle.stat({bigint:!0}),J(x.path,{bigint:!0})]);if(!L(b,x.before)||!L(F,x.before))throw Error(`Review bundle member '${x.file}' changed or was rebound while it was being read at ${s}`)}}finally{await Promise.allSettled(c.map((x)=>x.handle.close()))}let[f,t]=await Promise.all([As(s).then((x)=>x.sort()),J(s,{bigint:!0})]);if(!ji(f,e)||!L(t,a)||i!==void 0&&!L(t,i))throw Error(`Review bundle changed or was rebound while it was being read at ${s}`);let g=JSON.parse(m["plan-state.json"]),y=Zs(g);if(y.length)throw Error(y.join(`
`));return{state:g,comments:ne(m["comments.json"]),handoffJson:m["agent-handoff.json"],handoffMarkdown:m["agent-handoff.md"]}}async function ze(s,i){qa(i.plan,s.comments);let a=i.plan,e=s.comments.filter((y)=>y.status==="open").map((y)=>y.id),d={...s.state,unresolvedCommentIds:e},{handoffJson:m,handoffMarkdown:c}=s,f=!1,t=e.length===0&&fa([...a.plan.blocks,...a.canvas?.blocks??[]],d).length===0,g=d.status!=="approved"||d.approvalDigest===si(i,d,s.comments);if(d.status==="approved"&&t&&g)try{ja(i,{...s,state:d}),f=!0}catch{f=!1}if(d.status==="approved"&&(!t||!g||!f)){let{approvedAt:y,reviewer:x,approvalDigest:b,...F}=d;d={...F,status:"needs_revision"}}if(d.status!=="approved")m=void 0,c=void 0;return{state:d,comments:s.comments,handoffJson:m,handoffMarkdown:c}}function kf(s,i){if(i==="plan-state.json")return`${JSON.stringify(s.state,null,2)}
`;if(i==="comments.json")return`${JSON.stringify(s.comments,null,2)}
`;if(i==="agent-handoff.json")return s.handoffJson;return s.handoffMarkdown}async function Ri(s,i,a,e){let d=`${i}.${cs()}.invalid`;await K(s),await e(),await ls(i,d);let m=await O(d),c,f;try{c=await js(qs(s.path,".."),d)}catch(t){f=t}if(m.stats&&Ws(m.stats,a.pointer)){if(f!==void 0)throw AggregateError([f],"Moved expected review pointer could not be verified");if(!c||c.id!==a.id||!L(c.directory,a.directory))throw Error("Moved expected review pointer resolved a different publication");return!0}try{if(m.kind!=="symlink")throw Error(`Moved review pointer is not a symlink at ${d}`);await K(s),await e(),await Pi(m.target,i);let t=await js(qs(s.path,".."),i);if(c&&(t.id!==c.id||!L(t.directory,c.directory)))throw Error("Restored review successor does not resolve the moved publication");let g={path:i,kind:"symlink",target:m.target,stats:t.pointer};await e(),await Promise.all([Va(g),Ka(m)]),await T(d,{force:!0})}catch(t){throw AggregateError([...f===void 0?[]:[f],t],c?"Distinct review successor could not be restored after conditional quarantine":"Moved review pointer could not be verified and restoration was incomplete")}if(f!==void 0)throw f;return!1}async function xs(s,i,a,e,d,m=!1){let c=await rs(s,!0),f=await Ci(s,!0),[t,g]=await Promise.all([A(c),A(f)]),y=cs(),x=Y(f,`${y}.staging`),b=Y(f,y),F=Y(c,`current.${y}.pointer`),V=!1,z,X,W=async()=>{await Promise.allSettled([z?.handle.close(),g.handle.close(),t.handle.close()])},I=async()=>{let D=!0;try{if(await Promise.all([K(t),K(g)]),V){let gs=await J(b,{bigint:!0});D=gs.dev===z.stats.dev&&gs.ino===z.stats.ino}}catch{D=!1}if(D)await a(),await Promise.allSettled([T(x,{recursive:!0,force:!0}),T(F,{force:!0}),...V?[T(b,{recursive:!0,force:!0})]:[]])};try{await K(g),await a(),await Xa(x),z=await A(x);for(let D of Qs){let gs=kf(i,D);if(gs!==void 0)await K(z),await a(),await We(Y(x,D),gs,{flag:"wx"})}await K(z),await K(g),await a(),await ls(x,b),V=!0,X=await J(b,{bigint:!0}),await K(t),await a(),await Pi(`bundles/${y}`,F),await d?.(),await K(t)}catch(D){throw await I(),await W(),D}if(!X)throw await W(),Error("Published review bundle generation was not captured");let B=await js(s,F),q={id:y,path:b,directory:X,pointer:B.pointer};if(B.id!==q.id||!L(B.directory,q.directory))throw await I(),await W(),Error("Prepared current pointer does not resolve the published review generation");await Promise.allSettled([z?.handle.close(),g.handle.close()]),await a(),await ls(F,Y(c,p)),e?.(q);let ms=!1,Ma=!1;try{await K(t),ms=!0;let D=await Ui(s);if(Ma=!0,D.id!==q.id||!L(D.directory,q.directory)||!Ws(D.pointer,q.pointer))throw Error("Canonical current pointer does not resolve the published review generation")}catch(D){let gs=ms&&m&&!Ma;if(ms&&!gs)await Ri(t,Y(c,p),q,a);throw new Za(q,gs,D)}finally{await t.handle.close().catch(()=>{return})}return q}async function za(s,i,a,e,d){let m=await rs(s,!1),c=await A(m),f=Y(m,`current.${cs()}.rollback`),t,g=!1;try{let y=await Ui(s);if(y.id!==e.id||!L(y.directory,e.directory)||!Ws(y.pointer,e.pointer))throw Error("Published approval generation changed before rollback");await Pi(`bundles/${i.id}`,f),await K(a),await K(c),t=await J(f,{bigint:!0});let x=await J(Y(m,p),{bigint:!0});if(!Ws(x,e.pointer))throw Error("Published approval pointer generation changed before rollback");await d(),await ls(f,Y(m,p)),g=!0,await K(c);let b=await Ui(s);if(b.id!==i.id||!L(b.directory,i.directory)||!Ws(b.pointer,t))throw Error("Canonical current pointer does not resolve the restored prior generation")}catch(y){let x=[];try{if(g&&t)await Ri(c,Y(m,p),{...i,pointer:t},d);else await K(c),await Ri(c,Y(m,p),e,d)}catch(b){x.push(b)}if(!g)try{await T(f,{force:!0})}catch(b){x.push(b)}if(await Promise.allSettled([a.handle.close(),c.handle.close()]),x.length)throw AggregateError([y,...x],"Prior review publication rollback failed and cleanup was incomplete");throw y}await Promise.allSettled([a.handle.close(),c.handle.close()])}async function Gf(s,i,a,e){let d=await rs(s,!1),m=Y(d,`current.${cs()}.invalid`);if(await e(),await ls(Y(d,p),m),(await js(s,m)).id!==i.id)throw Error("Current approval generation changed while being invalidated");let f=await xs(s,a,e);try{await e(),await T(m,{force:!0})}catch(t){console.warn(`Invalidation committed; deferred pointer cleanup: ${t instanceof Error?t.message:String(t)}`)}return f}async function pf(s){let i=await rs(s,!1),a=(await As(i)).filter((e)=>e.startsWith("current.")&&e.endsWith(".invalid"));if(a.length===0)return;if(a.length!==1)throw Error("Review store has multiple invalidated approval generations");return js(s,Y(i,a[0]))}class C extends Error{}async function O(s){let i;try{i=await J(s,{bigint:!0})}catch(e){if(typeof e==="object"&&e!==null&&"code"in e&&e.code==="ENOENT")return{path:s,kind:"missing"};throw e}if(i.isSymbolicLink()){let e=await Ya(s),d=await J(s,{bigint:!0});if(!L(i,d))throw new C(`Legacy path changed while captured at ${s}`);return{path:s,kind:"symlink",target:e,stats:i}}if(!i.isFile())throw Error(`Unsupported compatibility path at ${s}`);let a=await Bi(s,G.O_RDONLY|G.O_NOFOLLOW|G.O_NONBLOCK);try{let e=await a.stat({bigint:!0});if(e.dev!==i.dev||e.ino!==i.ino)throw new C(`Legacy path was rebound while captured at ${s}`);let d=await Ja(a,e.size),[m,c]=await Promise.all([a.stat({bigint:!0}),J(s,{bigint:!0})]);if(!L(e,m)||!L(e,c))throw new C(`Legacy path changed while captured at ${s}`);return{path:s,kind:"file",content:d,stats:e}}finally{await a.close()}}async function Me(s){return Promise.all(Qs.map((i)=>O(Y(s,i))))}async function Va(s){let i=await O(s.path);if(!(i.kind===s.kind&&(i.kind==="missing"||L(i.stats,s.stats)&&(i.kind==="file"?i.content.equals(s.content):i.target===s.target))))throw new C(`Legacy path generation changed at ${s.path}`)}function Ne(s){let i=(m)=>{let c=s[Qs.indexOf(m)];if(c.kind==="symlink")throw Error(`Legacy review path must not be a symlink at ${c.path}`);return c.content?.toString("utf8")},a=i("plan-state.json"),e=a===void 0?_r():JSON.parse(a),d=Zs(e).filter((m)=>m!=="Approved ReviewState.approvalDigest must be a canonical SHA-256 digest");if(d.length)throw Error(d.join(`
`));return{state:e,comments:ne(i("comments.json")),handoffJson:i("agent-handoff.json"),handoffMarkdown:i("agent-handoff.md")}}function Ks(s,i){return s.kind===i.kind&&s.kind!=="missing"&&s.stats.dev===i.stats.dev&&s.stats.ino===i.stats.ino&&(s.kind==="file"?s.content.equals(i.content):s.target===i.target)}function Ve(s,i){if(s.stats!==void 0)return Ks(s,i);return s.kind==="symlink"&&i.kind==="symlink"&&s.target===i.target}async function Ka(s){let i=await O(s.path);if(!(s.kind==="missing"?i.kind==="missing":Ks(s,i)))throw new C(`Legacy path generation changed at ${s.path}`)}async function Li(s,i,a){let e=await O(i);if(!Ks(s,e))throw new C(`Quarantined compatibility generation changed at ${s.path}`);await a(),await Sf(i,s.path),await Ka(s),await a(),await T(i,{force:!0})}async function qi(s,i){let a=`${s.original.path}.${cs()}.rollback`;await i();let e=await O(s.original.path);if(!s.created||!Ve(s.installed,e))throw new C(`Compatibility path changed before rollback at ${s.original.path}`);if(s.quarantine){let m=await O(s.quarantine);if(!Ks(s.original,m))throw new C(`Quarantined compatibility generation changed at ${s.original.path}`)}else if(s.original.kind!=="missing")throw Error(`Compatibility rollback is missing quarantine authority at ${s.original.path}`);await i(),await ls(s.original.path,a);let d=await O(a);if(!Ve(s.installed,d))throw new C(`Compatibility path changed during rollback at ${s.original.path}`);try{if((await O(s.original.path)).kind!=="missing")throw new C(`External compatibility successor appeared during rollback at ${s.original.path}`);if(s.quarantine)await Li(s.original,s.quarantine,i);else await Ka(s.original)}catch(m){let c=[m];try{if((await O(s.original.path)).kind==="missing")await Li({...d,path:s.original.path},a,i)}catch(f){c.push(f)}throw AggregateError(c,`Compatibility rollback retained ambiguous generations at ${s.original.path}`)}await i(),await T(a,{force:!0})}async function _f(s,i,a){let e=await A(s),d=[];try{for(let m=0;m<Qs.length;m+=1){let c=Qs[m],f=i[m],t=Y(s,c),g=Y(Ki,p,c),y;if(await K(e),await Va(f),f.kind!=="missing"){y=Y(s,`.${c}.${cs()}.legacy`),await a(),await ls(t,y);let b=await O(y);if(!Ks(f,b)){let F=new C(`Legacy path changed during conditional migration at ${t}`);try{await Li({...b,path:t},y,a)}catch(V){throw AggregateError([F,V],`Conditional compatibility migration rollback failed at ${t}`)}throw F}}let x={original:f,installed:{path:t,kind:"symlink",target:g},quarantine:y,created:!1};d.push(x);try{await K(e),await a(),await Pi(g,t),x.created=!0;let b=await J(t,{bigint:!0});if(!b.isSymbolicLink())throw Error(`Installed compatibility path is not a symlink at ${t}`);x.installed={...x.installed,stats:b},await Va(x.installed)}catch(b){let F=[];if(!x.created){if(d.pop()!==x)throw Error(`Compatibility replacement bookkeeping changed at ${t}`)}if(!x.created&&y){let V=!1;try{let z=await O(t),X=await O(y);if(!Ks(f,X))throw new C(`Quarantined compatibility generation changed at ${t}`);if(z.kind!=="missing")throw V=!0,await a(),await T(y,{force:!0}),new C(`Compatibility destination changed during migration at ${t}`);await Li(f,y,a)}catch(z){if(V)throw z;F.push(z)}}if(F.length)throw AggregateError([b,...F],`Compatibility installation failed and rollback was incomplete at ${t}`);if(b instanceof C)throw b;if(typeof b==="object"&&b!==null&&"code"in b&&b.code==="EEXIST")throw new C(`Compatibility destination changed during migration at ${t}`);throw b}}return d}catch(m){let c=[];for(let f of d.reverse())try{await K(e),await qi(f,a)}catch(t){c.push(t)}if(c.length)throw AggregateError([m,...c],"Compatibility setup failed and rollback was incomplete");throw m}finally{await e.handle.close()}}async function Xe(s){for(let i of Qs)try{if(await Ya(Y(s,i))!==Y(Ki,p,i))return!1}catch(a){if(typeof a==="object"&&a!==null&&"code"in a&&(a.code==="ENOENT"||a.code==="EINVAL"))return!1;throw a}return!0}async function Ye(s,i,a){let e=await A(s);try{await K(e),await a(),await We(i,`v1
`,{flag:"wx"})}finally{await e.handle.close()}}async function Tf(s,i,a,e,d=!0){await e();let m=await rs(s,!0);await Ci(s,!0);let c=Y(m,qe);if(await Pe(c)){if(!await Xe(s))throw Error("Initialized review store has missing or replaced compatibility paths");let g=i===void 0,y=i??await pf(s);if(!y)throw Error("Initialized review store is missing its current bundle");if(!d)return y;let x=await Oe(y.path,y.directory),b=await ze(x,a);if(g&&b.state.status==="approved"){let{approvedAt:F,reviewer:V,approvalDigest:z,...X}=b.state;b={state:{...X,status:"needs_revision"},comments:b.comments}}if(ji(b,x))return y;if(g)return xs(s,b,e);return x.state.status==="approved"&&b.state.status!=="approved"?Gf(s,y,b,e):xs(s,b,e)}if(i&&await Xe(s))return await Ye(m,c,e),i;let t;for(let g=0;g<10;g+=1){let y=await Me(s),x=Y(m,p),b=await O(x),F=await xs(s,await ze(Ne(y),a),e),V=await O(x),z=[];try{z=await _f(s,y,e),await Ye(m,c,e);for(let X of z)if(X.quarantine)await e(),await T(X.quarantine,{force:!0});t=F;break}catch(X){let W=[],I=await O(c);if(I.kind!=="missing")try{await qi({original:{path:c,kind:"missing"},installed:I,created:!0},e)}catch(B){W.push(B)}for(let B of z.reverse())try{await qi(B,e)}catch(q){W.push(q)}try{await qi({original:b,installed:V,created:!0},e)}catch(B){W.push(B)}if(W.length)throw AggregateError([X,...W],"Review-store initialization failed and rollback was incomplete");if(!(X instanceof C))throw X}}if(!t)throw Error("Legacy review state kept changing during migration");return await Ua(s,t,e),t}async function Ua(s,i,a){await a();let e=await rs(s,!1),d=await Ci(s,!1),[m,c]=await Promise.all([A(e),A(d)]);try{let f=await As(d);for(let g of f.filter((y)=>y.endsWith(".staging")||y!==i.id)){await K(c);let y=Y(d,g),x;try{x=await A(y)}catch(F){if(typeof F==="object"&&F!==null&&"code"in F&&F.code==="ENOENT")continue;throw F}let b=Y(d,`.cleanup-${cs()}`);try{await K(x),await K(c),await a(),await ls(y,b);let F=await J(b,{bigint:!0});if(F.dev!==x.stats.dev||F.ino!==x.stats.ino){console.warn(`Retained rebound review bundle cleanup candidate at ${b}`);continue}let V=await x.handle.stat({bigint:!0});if(V.dev!==F.dev||V.ino!==F.ino){console.warn(`Retained changed review bundle cleanup candidate at ${b}`);continue}await a(),await T(b,{recursive:!0})}finally{await x.handle.close()}}let t=await As(e);for(let g of t.filter((y)=>y.startsWith("current.")&&(y.endsWith(".pointer")||y.endsWith(".invalid")||y.endsWith(".rollback"))||y.startsWith(`${qe}.`)&&y.endsWith(".tmp"))){await K(m);let y=Y(e,g),x=await J(y,{bigint:!0}),b=Y(e,`.cleanup-${cs()}`);await a(),await ls(y,b);let F=await J(b,{bigint:!0});if(x.dev!==F.dev||x.ino!==F.ino){console.warn(`Retained rebound temporary review-store path at ${b}`);continue}await a(),await T(b)}}finally{await Promise.allSettled([m.handle.close(),c.handle.close()])}}async function Ze(s,i,a,e,d){await d();let m;try{m=await rs(s,!1)}catch(t){if(typeof t==="object"&&t!==null&&"code"in t&&t.code==="ENOENT")return;throw t}let c=Y(m,p),f=await O(c);if(f.kind==="missing"||!f.stats||!Ws(f.stats,e.pointer))return;try{await K(a)}catch(t){let g=await A(m);try{if(!await Ri(g,c,e,d))throw Error("Committed review pointer changed before failed transaction recovery")}catch(y){throw AggregateError([t,y],"Prior review generation was unavailable and the failed transaction could not be conditionally quarantined")}finally{await g.handle.close().catch(()=>{return})}throw AggregateError([t],"Prior review generation was unavailable; the failed transaction was quarantined without approved authority")}await za(s,i,a,e,d)}async function ai(s,i,a={}){s=await Fs(s);let e=await oa(s),d,m;try{await e.assertOwned();let c=await Be(s);d=await Re(s);let f=!1;if(c){let b=await ys(c.path,d,c.directory);await a.preflight?.(b,d),f=!0}else{let b=await Me(s);if(!b.some((F)=>F.kind==="symlink")){let F=Ne(b);qa(d.plan,F.comments),await a.preflight?.(F,d),f=!0}}await e.assertOwned();let t=await Tf(s,c,d,e.assertOwned,a.normalize);if(!f&&a.preflight){let b=await ys(t.path,d,t.directory);await a.preflight(b,d)}if(a.cleanup!==!1)await Ua(s,t,e.assertOwned);if(a.mutating)m=await A(t.path);let g,y=(b)=>{if(g)throw Error("A review transaction cannot publish more than one current generation");g=b},x;try{x=await i(t,d,e.assertOwned,s,y)}catch(b){if(g&&m)try{await Ze(s,t,m,g,e.assertCanonicalOwned)}catch(F){throw AggregateError([b,F],"Review transaction failed after publication and recovery was incomplete")}throw b}if(a.mutating)try{await e.assertOwned()}catch(b){if(g&&m)try{await Ze(s,t,m,g,e.assertCanonicalOwned)}catch(F){throw AggregateError([b,F],"Review transaction lost ownership after publication and recovery was incomplete")}throw b}if(g)If(s,g.id);return x}finally{await m?.handle.close().catch(()=>{return}),await Le(d),await e.release()}}async function ii(s){return ai(s,async(i,a,e,d)=>{let m=await ys(i.path,a,i.directory);if(m.state.status==="approved"&&m.state.approvalDigest!==si(a,m.state,m.comments))throw Error("Approved review identity changed while it was being read");if(m.state.status==="approved")await e(),await Wa(d,a);return{...m,generation:i.id}})}async function Ra(s,i){s=await Fs(s);let a=await oa(s),e;try{await a.assertOwned();let d=await Be(s);if(!d)throw new ts("not_found","No coherent approved handoff is published");e=await Re(s);let m=await ys(d.path,e,d.directory);try{ja(e,m)}catch{throw new ts("not_found","No coherent approved handoff is published")}return await a.assertOwned(),await Wa(s,e),i==="agent-handoff.json"?m.handoffJson:m.handoffMarkdown}finally{await Le(e),await a.release()}}function Oi(s,i,a){return{...s,...i,answers:{...s.answers,...i.answers??{}},checklist:{...s.checklist,...i.checklist??{}},unresolvedCommentIds:a.filter((e)=>e.status==="open").map((e)=>e.id)}}async function Se(s,i){if(i&&typeof i==="object"&&!Array.isArray(i)){let d=i;if(d.status==="approved"||"approvedAt"in d||"reviewer"in d||"approvalDigest"in d)throw Error("Approval status and metadata can only be set through /api/approve")}let a=Vi(i);if(a.length)throw Error(a.join(`
`));let e=i;return ai(s,async(d,m,c,f,t)=>{let g=await ys(d.path,m,d.directory),y=Oi(g.state,e,g.comments),x=g.handoffJson,b=g.handoffMarkdown;if(g.state.status==="approved"&&(e.status!==void 0||e.answers!==void 0||e.checklist!==void 0)){let{approvedAt:V,reviewer:z,approvalDigest:X,...W}=y;y={...W,status:"needs_revision"},x=void 0,b=void 0}let F=Zs(y);if(F.length)throw Error(F.join(`
`));return await xs(f,{...g,state:y,handoffJson:x,handoffMarkdown:b},c,t),y},{mutating:!0})}async function $e(s,i){if(typeof i.blockId!=="string"||i.blockId.trim().length===0)throw Error("Comment blockId must be nonblank");if(typeof i.body!=="string"||i.body.trim().length===0)throw Error("Comment body must be nonblank");if(i.anchor!==void 0&&(typeof i.anchor!=="string"||i.anchor.trim().length===0))throw Error("Comment anchor must be nonblank when present");let a=(e)=>{if(!Ce(e.plan,i.blockId))throw new ts("unprocessable",`Unknown comment blockId '${i.blockId}'`)};return ai(s,async(e,d,m,c,f)=>{a(d);let t=await ys(e.path,d,e.directory),g=i.id??`c-${cs()}`;if(g.trim().length===0)throw Error("Comment id must be nonblank");let y=t.comments.find((X)=>X.id===g);if(y){if(y.blockId===i.blockId&&y.anchor===i.anchor&&y.body===i.body)return y;throw new ts("conflict",`Comment id '${g}' is already bound to a different payload`)}let x={id:g,blockId:i.blockId,anchor:i.anchor,body:i.body,status:"open",createdAt:new Date().toISOString()},b=[...t.comments,x],F=Oi(t.state,{},b),V=t.handoffJson,z=t.handoffMarkdown;if(t.state.status==="approved"){let{approvedAt:X,reviewer:W,approvalDigest:I,...B}=F;F={...B,status:"needs_revision"},V=void 0,z=void 0}return await xs(c,{...t,state:F,comments:b,handoffJson:V,handoffMarkdown:z},m,f),x},{mutating:!0,preflight:(e,d)=>a(d)})}async function Ee(s,i){let a=(e)=>{if(e.comments.filter((m)=>m.id===i).length!==1)throw new ts("not_found",`Unknown or ambiguous comment id '${i}'`)};return ai(s,async(e,d,m,c,f)=>{let t=await ys(e.path,d,e.directory);if(a(t),t.comments.find((x)=>x.id===i).status==="resolved")return t.comments;let g=t.comments.map((x)=>x.id===i?{...x,status:"resolved",resolvedAt:new Date().toISOString()}:x),y=Oi(t.state,{},g);return await xs(c,{...t,state:y,comments:g},m,f),g},{mutating:!0,preflight:a})}function Je(s,i){let a=[...s.plan.blocks,...s.canvas?.blocks??[]],e=[...i.comments.some((d)=>d.status==="open")?["AgentHandoff cannot be generated while unresolved blocking comments remain"]:[],...fa(a,i.state)];if(e.length)throw new ts("unprocessable",e.join(`
`))}async function Ie(s,i="local-reviewer"){if(i.trim().length===0)throw Error("Approval reviewer must be nonblank");return ai(s,async(a,e,d,m,c)=>{let f=e.plan,t=await ys(a.path,e,a.directory);Je(f,t);let g=new Date().toISOString(),y=Oi(t.state,{status:"approved",approvedAt:g,reviewer:i,approvalDigest:void 0},t.comments),x={...y,approvalDigest:si(e,y,t.comments)},b=Zs(x);if(b.length)throw Error(b.join(`
`));let F=ba(f,x),V=ps(F);if(V.length)throw Error(V.join(`
`));let z=`${JSON.stringify(F,null,2)}
`,X=wa(F);ja(e,{state:x,comments:t.comments,handoffJson:z,handoffMarkdown:X});let W=async()=>{if(await d(),await Wa(m,e),x.approvalDigest!==si(e,x,t.comments))throw Error("Plan source or review state changed during approval")},I=await A(a.path),B;try{B=await xs(m,{state:x,comments:t.comments,handoffJson:z,handoffMarkdown:X},d,c,W,!0)}catch(q){if(q instanceof Za&&q.restorable)try{await za(m,a,I,q.published,d)}catch(ms){throw AggregateError([q,ms],"Approval publication verification failed and prior authority could not be restored")}else await I.handle.close().catch(()=>{return});throw q}try{await W()}catch(q){try{await za(m,a,I,B,d)}catch(ms){throw AggregateError([q,ms],"Approval identity failed and prior authority could not be restored")}throw q}await I.handle.close().catch(()=>{return});try{await Ua(m,B,d)}catch(q){console.warn(`Approval committed; deferred review-store cleanup: ${q instanceof Error?q.message:String(q)}`)}return F},{mutating:!0,normalize:!1,cleanup:!1,preflight:(a,e)=>Je(e.plan,a)})}var Ge=new Map;function Us(s){let i=Ge.get(s);if(i)return i;let a={presence:"waiting",waiterCount:0,connections:new Set};return Ge.set(s,a),a}function sv(s,i,a){for(let e of Us(s).connections)e.send(i,a)}function Pa(s,i){let a=Us(s);if(a.presence===i)return;a.presence=i,sv(s,"presence",{presence:i})}function iv(s){let i=Us(s);i.waiterCount+=1,Pa(s,"listening")}function av(s){let i=Us(s);if(i.waiterCount=Math.max(0,i.waiterCount-1),i.waiterCount===0)Pa(s,"working")}function rv(s){let i=Us(s);if(i.waiterCount=Math.max(0,i.waiterCount-1),i.waiterCount===0)Pa(s,"waiting")}function ev(s,i){return new TextEncoder().encode(`event: ${s}
data: ${JSON.stringify(i)}

`)}function dv(s,i,a,e){let d,m=new ReadableStream({start(c){let f=!1,t,g=Us(s),y={send:(b,F)=>{if(!f)c.enqueue(ev(b,F))},close:()=>{if(f)return;f=!0,t?.(),i.removeEventListener("abort",x),a.removeEventListener("abort",x),g.connections.delete(y);try{c.close()}catch{}}},x=()=>y.close();d=y.close,e(y.close),g.connections.add(y),i.addEventListener("abort",x,{once:!0}),a.addEventListener("abort",x,{once:!0}),y.send("presence",{presence:g.presence});try{t=Ke(s,({generation:b})=>{y.send("review-update",{generation:b})})}catch{y.close()}},cancel(){d?.()}});return new Response(m,{headers:{"cache-control":"no-cache, no-store",connection:"keep-alive","content-type":"text/event-stream; charset=utf-8"}})}async function La(s){try{return await s.json()}catch{throw new Response("Invalid JSON",{status:400})}}function pe(s){if(!s||typeof s!=="object"||Array.isArray(s))throw new Response("JSON body must be an object",{status:400});return s}var _e=new Set(["localhost","127.0.0.1","[::1]"]);function Te(s){if(s.port)return Number(s.port);return s.protocol==="https:"?443:80}function mv(s,i){let a=s.headers.get("host"),e;if(a)try{e=new URL(`http://${a}`)}catch{}if(!e||e.username||e.password||!_e.has(e.hostname)||Te(e)!==i)throw new Response("Foreign host",{status:403})}function uv(s,i,a){let e=s.headers.get("origin");if(e===null)throw new Response("Missing mutation origin",{status:403});let d;try{d=new URL(e)}catch{}let m=_e.has(i.hostname);if(!d||e==="null"||d.origin!==i.origin||!m||Te(i)!==a)throw new Response("Foreign mutation origin",{status:403});if(s.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase()!=="application/json")throw new Response("Mutating API requests require application/json",{status:415})}function fv(s,i){let a=Object.keys(s);if("resolveId"in s){if(a.length!==1||typeof s.resolveId!=="string"||s.resolveId.trim().length===0)throw new Response("Comment resolution body must be exactly { resolveId: nonblank string }",{status:400});return{mode:"resolve",resolveId:s.resolveId}}let e=s.id??i??void 0;if(a.some((d)=>d!=="id"&&d!=="blockId"&&d!=="anchor"&&d!=="body")||e!==void 0&&(typeof e!=="string"||e.trim().length===0)||i!==null&&(i.trim().length===0||e!==i)||typeof s.blockId!=="string"||s.blockId.trim().length===0||typeof s.body!=="string"||s.body.trim().length===0||s.anchor!==void 0&&(typeof s.anchor!=="string"||s.anchor.trim().length===0))throw new Response("Comment body must contain matching optional id/idempotency-key plus nonblank blockId, body, and optional anchor",{status:400});return{mode:"add",id:e,blockId:s.blockId,anchor:s.anchor,body:s.body}}async function Ba(s,i=0,a){s=await Af(s),await Xi(s),a?.throwIfAborted();let e=new AbortController,d=new Set,m=Bun.serve({hostname:"127.0.0.1",port:i,async fetch(y){let x=new URL(y.url);try{if(mv(y,m.port??i),x.pathname.startsWith("/assets/")){let b=x.pathname.slice(8);if(!Da(b))return new Response("Not found",{status:404});return new Response(await De(ke(s,"dist","assets",b)),{headers:{"cache-control":"public, max-age=31536000, immutable","content-type":"font/woff2"}})}if(x.pathname==="/"||x.pathname==="/index.html"||x.pathname==="/static-export.html"){let b=x.pathname==="/static-export.html"?"static-export.html":"index.html";return new Response(await De(ke(s,"dist",b),"utf8"),{headers:{"content-type":"text/html; charset=utf-8"}})}if(x.pathname==="/plan-state.json"){let b=await ii(s);return Response.json(b.state,{headers:{"x-muse-review-generation":b.generation}})}if(x.pathname==="/comments.json"){let b=await ii(s);return Response.json(b.comments,{headers:{"x-muse-review-generation":b.generation}})}if(x.pathname==="/agent-handoff.json")return new Response(await Ra(s,"agent-handoff.json"),{headers:{"content-type":"application/json; charset=utf-8"}});if(x.pathname==="/agent-handoff.md")return new Response(await Ra(s,"agent-handoff.md"),{headers:{"content-type":"text/markdown; charset=utf-8"}});if(x.pathname==="/api/events"&&y.method==="GET")return dv(s,y.signal,e.signal,(b)=>d.add(b));if(x.pathname==="/api/wait"&&y.method==="GET"){let b=x.searchParams.get("since")??"";try{let F=await Ue(s,b,{signal:AbortSignal.any([y.signal,e.signal]),onParked:()=>iv(s),onDelivered:()=>av(s),onCancelled:()=>rv(s)});return Response.json({generation:F.generation,state:F.state,comments:F.comments},{headers:{"x-muse-review-generation":F.generation}})}catch(F){if(F instanceof ni)return new Response(F.message,{status:503});if(y.signal.aborted||e.signal.aborted)return new Response(null,{status:204});throw F}}if(x.pathname.startsWith("/api/")&&y.method==="POST")uv(y,x,m.port??i);if(x.pathname==="/api/state"&&y.method==="POST"){let b=await La(y);if(b&&typeof b==="object"&&!Array.isArray(b)){let V=b;if(V.status==="approved"||"approvedAt"in V||"reviewer"in V||"approvalDigest"in V)throw new Response("Approval status and metadata can only be set through /api/approve",{status:409})}let F=Vi(b);if(F.length)throw new Response(F.join(`
`),{status:400});return Response.json(await Se(s,b))}if(x.pathname==="/api/comments"&&y.method==="POST"){let b=fv(pe(await La(y)),y.headers.get("idempotency-key"));if(b.mode==="resolve")return Response.json(await Ee(s,b.resolveId));return Response.json(await $e(s,{id:b.id,blockId:b.blockId,anchor:b.anchor,body:b.body}))}if(x.pathname==="/api/approve"&&y.method==="POST"){let b=pe(await La(y)),F=Object.keys(b),V=b.reviewer;if(F.some((z)=>z!=="reviewer")||F.length>1||V!==void 0&&(typeof V!=="string"||V.trim().length===0))return new Response("Approval body must be exactly {} or { reviewer: nonblank string }",{status:400});return Response.json(await Ie(s,V))}return new Response("Not found",{status:404})}catch(b){if(b instanceof Response)return b;if(b instanceof ts){let F=b.failure==="not_found"?404:b.failure==="conflict"?409:422;return new Response(b.message,{status:F})}return new Response(b instanceof Error?b.message:String(b),{status:500})}}}),c=m.stop.bind(m),f=!1,t=(y=!0)=>{if(!f){f=!0,e.abort();for(let x of d)x();d.clear()}return c(y)};m.stop=t;let g=()=>t(!0);if(a?.addEventListener("abort",g,{once:!0}),a?.aborted)g(),a.throwIfAborted();return m}async function Ae(s,i,a){if(i===void 0||i===0)return Ba(s,0,a);try{return await Ba(s,i,a)}catch(e){if(e.code!=="EADDRINUSE")throw e;return console.warn(`Port ${i} is busy; picking a free port instead.`),Ba(s,0,a)}}function sd(s){return`http://127.0.0.1:${s.port}/`}function na(){throw Error("Usage: bun runtime.mjs <render|serve> <plan-dir> [port]")}var[Ca,Oa,id]=process.argv.slice(2);if(!Ca||!Oa)na();if(Ca==="render"){let s=await Xi(Oa);console.log(`Rendered ${s.indexPath}`),console.log(`Static ${s.staticExportPath}`)}else if(Ca==="serve"){let s=id===void 0?void 0:Number(id);if(s!==void 0&&(!Number.isInteger(s)||s<0||s>65535))na();let i=await Ae(Oa,s);console.log(`Muse plan review: ${sd(i)}`)}else na();
