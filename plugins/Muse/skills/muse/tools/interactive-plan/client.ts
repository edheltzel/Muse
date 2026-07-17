const baseClientScript = `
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
      if (results) results.textContent = visibleCount + (visibleCount === 1 ? " example" : " examples") + " · " + visibleTypes.size + " unique of canonical " + canonicalCount;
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
    const dark = theme === "dark";
    const palette = dark
      ? {
          primary: "#333a46",
          text: "#f1f3f5",
          border: "#6f7d8d",
          line: "#66b9c9",
          secondary: "#5a4125",
          tertiary: "#252b34",
        }
      : {
          primary: "#eef2f5",
          text: "#252b33",
          border: "#8d99a6",
          line: "#278195",
          secondary: "#f3dfbd",
          tertiary: "#ffffff",
        };
    return {
      theme: "base",
      securityLevel: "strict",
      startOnLoad: false,
      themeVariables: {
        fontFamily: "Fragment Mono, ui-monospace, monospace",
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
})();`;

export const staticPlanClientScript = baseClientScript;

export const interactivePlanInteractionScript = `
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

  // Open-time layout-audit gate (U9). Holds a curtain over the page while rendered geometry is
  // checked for severe failures - never a scroll-size heuristic, only double-sampled rendered
  // rects, so a transient animation frame can't trip it. Always fails OPEN: a bounded timeout
  // and the "Show anyway" button both lift the curtain unconditionally. Deliberately placed
  // first, right after the fetch helpers it needs and before every other feature below - if a
  // later block ever throws synchronously, the curtain's only two exits (the timeout and the
  // button) must already be wired, or the reviewer would be trapped behind a curtain that can
  // never lift. The whole block is also wrapped so a throw here can never take down anything
  // that follows - the same lesson the EventSource setup below already learned.
  try {
    const layoutCurtain = document.querySelector("[data-layout-curtain]");
    if (layoutCurtain) {
      const curtainMessage = layoutCurtain.querySelector("[data-curtain-message]");
      const showAnywayButton = layoutCurtain.querySelector("[data-curtain-show-anyway]");
      const auditConfig = Object.assign({ settleMs: 150, sampleGapMs: 120, failOpenMs: 4000 }, window.__museLayoutAuditConfig || {});
      const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

      let auditState = "pending";
      let curtainLifted = false;
      let reported = false;

      // Cleared the moment the audit reaches any terminal state (clean or failed) so this
      // timer never lingers as a live background wake for seconds after the page (or, in
      // tests, the whole window) has moved on - only "still pending at the deadline" should
      // ever actually leave it to fire.
      const clearFailOpenTimer = () => {
        if (typeof window.clearTimeout === "function") window.clearTimeout(failOpenTimer);
      };

      const liftCurtain = () => {
        if (curtainLifted) return;
        curtainLifted = true;
        layoutCurtain.hidden = true;
        clearFailOpenTimer();
      };

      showAnywayButton?.addEventListener("click", () => liftCurtain());

      const failOpenTimer = window.setTimeout(() => {
        if (auditState === "pending") liftCurtain();
      }, auditConfig.failOpenMs);

      // Pure classifiers (LA-1..LA-4). Mirrors layout-audit.ts's classify* functions exactly -
      // kept in lockstep manually, the same pattern the anchor re-resolution below uses, since
      // this script is inlined standalone with no bundler step to import that module.
      const OFFSCREEN_MIN_PX = 24;
      const TEXT_ESCAPE_MIN_PX = 24;
      const CLIP_MIN_PX = 4;
      const CORRELATION_MIN_PX = 24;
      const OCCLUSION_RATIO_THRESHOLD = 0.85;
      const VISUALLY_HIDDEN_MAX = 2;
      const hasArea = (rect) => rect.width > 0 && rect.height > 0;
      const looksVisuallyHidden = (rect) => rect.width <= VISUALLY_HIDDEN_MAX && rect.height <= VISUALLY_HIDDEN_MAX;

      const classifyClippedControl = (candidate) => {
        if (candidate.intentional || !hasArea(candidate.rect) || looksVisuallyHidden(candidate.rect)) return null;
        const pushedOffLeft = -candidate.rect.right;
        if (pushedOffLeft > OFFSCREEN_MIN_PX) {
          return { kind: "clipped-control", selector: candidate.selector, axis: "x", overflowPx: Math.round(pushedOffLeft), severity: "error" };
        }
        if (candidate.ancestorClips && (candidate.ancestorClipPx || 0) > CLIP_MIN_PX) {
          return { kind: "clipped-control", selector: candidate.selector, axis: candidate.ancestorClipAxis || "x", overflowPx: Math.round(candidate.ancestorClipPx || 0), severity: "error" };
        }
        return null;
      };
      const classifyEscapedText = (candidate) => {
        if (candidate.intentional || !hasArea(candidate.rect) || looksVisuallyHidden(candidate.rect)) return null;
        if (-candidate.rect.left > TEXT_ESCAPE_MIN_PX) {
          return { kind: "text-off-viewport", selector: candidate.selector, axis: "x", overflowPx: Math.round(-candidate.rect.left), severity: "error" };
        }
        return null;
      };
      const classifyHorizontalOverflow = (sample) => {
        const overflowPx = sample.scrollWidth - sample.viewport.width;
        const threshold = Math.max(24, sample.viewport.width * 0.05);
        if (overflowPx <= threshold) return null;
        const correlated = [...sample.controls, ...sample.texts].some((candidate) => {
          if (candidate.intentional || !hasArea(candidate.rect)) return false;
          return candidate.rect.right > sample.viewport.width + CORRELATION_MIN_PX || candidate.rect.left < -CORRELATION_MIN_PX;
        });
        if (!correlated) return null;
        return { kind: "horizontal-overflow", selector: "body", axis: "x", overflowPx: Math.round(overflowPx), severity: "error" };
      };
      const intersectionArea = (a, b) => {
        const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        return width * height;
      };
      const classifyOcclusion = (candidate) => {
        if (candidate.intentional || !candidate.siblingOpaque || !hasArea(candidate.textRect)) return null;
        const area = candidate.textRect.width * candidate.textRect.height;
        const covered = intersectionArea(candidate.textRect, candidate.siblingRect) / area;
        if (covered < OCCLUSION_RATIO_THRESHOLD) return null;
        return { kind: "text-occluded", selector: candidate.selector, axis: "y", overflowPx: Math.round(covered * 100), severity: "error" };
      };
      const classifyLayoutFindings = (sample) => {
        const findings = [];
        sample.controls.forEach((control) => {
          const finding = classifyClippedControl(control);
          if (finding) findings.push(finding);
        });
        sample.texts.forEach((text) => {
          const finding = classifyEscapedText(text);
          if (finding) findings.push(finding);
        });
        const overflow = classifyHorizontalOverflow(sample);
        if (overflow) findings.push(overflow);
        sample.occlusions.forEach((occlusion) => {
          const finding = classifyOcclusion(occlusion);
          if (finding) findings.push(finding);
        });
        return findings;
      };
      const layoutFindingKey = (finding) => finding.kind + ":" + finding.selector + ":" + finding.axis;
      const intersectLayoutFindings = (a, b) => {
        const keysB = new Set(b.map(layoutFindingKey));
        return a.filter((finding) => keysB.has(layoutFindingKey(finding)));
      };
      const describeLayoutFinding = (finding, viewport) => finding.kind + " at " + finding.selector + " — " + finding.axis + "-axis, ~" + finding.overflowPx + "px overflow (viewport " + viewport.width + "px wide).";

      // Rendered-geometry collection. Only exercised in a real browser - happy-dom does no real
      // layout, so tests instead inject a synthetic sample via window.__museLayoutAuditConfig.collectSample.
      const toRect = (domRect) => ({ top: domRect.top, left: domRect.left, right: domRect.right, bottom: domRect.bottom, width: domRect.width, height: domRect.height });
      const describeElementSelector = (el) => {
        if (el.id) return "#" + el.id;
        const block = el.closest("[data-block-id]");
        const blockId = block ? block.getAttribute("data-block-id") : null;
        const tag = el.tagName.toLowerCase();
        return blockId ? tag + " in " + blockId : tag;
      };
      const computedStyleOf = (el) => {
        try {
          return window.getComputedStyle(el);
        } catch {
          return null;
        }
      };
      const isIntentionalElement = (el, rect) => {
        if (el.getAttribute("aria-hidden") === "true") return true;
        const classAttr = (el.getAttribute("class") || "").toLowerCase();
        if (/(^|\s)(sr-only|visually-hidden|visuallyhidden|screen-reader-only)(\s|$)/.test(classAttr)) return true;
        if (rect.width <= VISUALLY_HIDDEN_MAX && rect.height <= VISUALLY_HIDDEN_MAX) return true;
        const style = computedStyleOf(el);
        if (!style) return false;
        if (style.textOverflow === "ellipsis") return true;
        const lineClamp = style.getPropertyValue("-webkit-line-clamp") || style.getPropertyValue("line-clamp");
        if (lineClamp && lineClamp !== "none") return true;
        if (style.clipPath && style.clipPath !== "none") return true;
        const mask = style.getPropertyValue("mask-image") || style.getPropertyValue("-webkit-mask-image");
        if (mask && mask !== "none") return true;
        return false;
      };
      const isInsideIntentionalScroller = (el) => {
        let node = el.parentElement;
        while (node && node !== document.body) {
          const style = computedStyleOf(node);
          if (style && (style.overflowX === "auto" || style.overflowX === "scroll")) return true;
          node = node.parentElement;
        }
        return false;
      };
      const findClippingAncestor = (el, rect) => {
        let node = el.parentElement;
        while (node && node !== document.documentElement) {
          const style = computedStyleOf(node);
          if (style) {
            const clipsX = style.overflowX === "hidden" || style.overflowX === "clip";
            const clipsY = style.overflowY === "hidden" || style.overflowY === "clip";
            if (clipsX || clipsY) {
              const ancestorRect = node.getBoundingClientRect();
              if (clipsX && (rect.left < ancestorRect.left - 1 || rect.right > ancestorRect.right + 1)) {
                return { axis: "x", px: Math.max(ancestorRect.left - rect.left, rect.right - ancestorRect.right, 0) };
              }
              if (clipsY && (rect.top < ancestorRect.top - 1 || rect.bottom > ancestorRect.bottom + 1)) {
                return { axis: "y", px: Math.max(ancestorRect.top - rect.top, rect.bottom - ancestorRect.bottom, 0) };
              }
            }
          }
          node = node.parentElement;
        }
        return null;
      };

      const collectRealSample = () => {
        const viewport = { width: window.innerWidth || document.documentElement.clientWidth || 0, height: window.innerHeight || document.documentElement.clientHeight || 0 };

        const controls = [];
        document.querySelectorAll("main.ve-ip-main button, main.ve-ip-main a[href], main.ve-ip-main input, main.ve-ip-main select, main.ve-ip-main textarea, .ve-ip-chat button, .ve-ip-chat input, .ve-ip-chat textarea, .ve-ip-chrome button, .ve-ip-nav a").forEach((el) => {
          if (el.closest("[data-layout-curtain]")) return;
          const rect = toRect(el.getBoundingClientRect());
          const clip = findClippingAncestor(el, rect);
          controls.push({
            selector: describeElementSelector(el),
            rect,
            ancestorClips: Boolean(clip),
            ancestorClipAxis: clip ? clip.axis : undefined,
            ancestorClipPx: clip ? clip.px : undefined,
            intentional: isIntentionalElement(el, rect) || isInsideIntentionalScroller(el),
          });
        });

        // Text-bearing content, restricted to the plan's own rendered blocks - this naturally
        // excludes Muse's own floating chrome (chat drawer, annotate composer/affordance, the
        // curtain itself), which live outside <main> and are never audit evidence.
        const textEntries = [];
        document.querySelectorAll("main.ve-ip-main p, main.ve-ip-main li, main.ve-ip-main h1, main.ve-ip-main h2, main.ve-ip-main h3, main.ve-ip-main td, main.ve-ip-main blockquote").forEach((el) => {
          if (!el.textContent || !el.textContent.trim()) return;
          const rect = toRect(el.getBoundingClientRect());
          textEntries.push({ el, selector: describeElementSelector(el), rect, intentional: isIntentionalElement(el, rect) || isInsideIntentionalScroller(el) });
        });

        const occlusions = [];
        document.querySelectorAll("main.ve-ip-main *").forEach((overlay) => {
          const style = computedStyleOf(overlay);
          if (!style || (style.position !== "absolute" && style.position !== "fixed")) return;
          const overlayRect = toRect(overlay.getBoundingClientRect());
          const backgroundColor = style.backgroundColor || "";
          const opaque = backgroundColor !== "" && backgroundColor !== "transparent" && !/rgba\([^)]*,\s*0\s*\)/.test(backgroundColor);
          textEntries.forEach((text) => {
            if (overlay.contains(text.el) || text.el.contains(overlay)) return;
            occlusions.push({ selector: text.selector, textRect: text.rect, siblingRect: overlayRect, siblingOpaque: opaque, intentional: text.intentional });
          });
        });

        return {
          viewport,
          scrollWidth: document.documentElement.scrollWidth || 0,
          controls,
          texts: textEntries.map(({ el, ...rest }) => rest),
          occlusions,
        };
      };

      const collectSample = () => {
        const override = window.__museLayoutAuditConfig && window.__museLayoutAuditConfig.collectSample;
        return typeof override === "function" ? override() : collectRealSample();
      };

      const showIssueBanner = (findings) => {
        if (curtainMessage) {
          curtainMessage.textContent = findings.length === 1
            ? "A layout issue was detected and reported to the agent."
            : findings.length + " layout issues were detected and reported to the agent.";
        }
        layoutCurtain.dataset.curtainState = "failed";
      };

      const reportFindings = async (findings, viewport) => {
        if (reported || findings.length === 0) return;
        reported = true;
        const body = "Layout audit found a severe rendering issue on open:\\n"
          + findings.map((finding) => describeLayoutFinding(finding, viewport)).join("\\n");
        try {
          await postJson("/api/feedback", { body });
        } catch {
          // Best-effort; the held curtain plus banner is the primary signal to a human reviewer.
        }
      };

      const runAudit = async () => {
        try {
          const fontsReady = (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function")
            ? document.fonts.ready
            : Promise.resolve();
          await fontsReady.catch(() => {});
          await wait(auditConfig.settleMs);
          const sampleA = collectSample();
          const findingsA = classifyLayoutFindings(sampleA);
          await wait(auditConfig.sampleGapMs);
          const sampleB = collectSample();
          const findingsB = classifyLayoutFindings(sampleB);
          const proven = intersectLayoutFindings(findingsA, findingsB);
          if (proven.length === 0) {
            auditState = "clean";
            liftCurtain();
            return;
          }
          auditState = "failed";
          clearFailOpenTimer();
          showIssueBanner(proven);
          await reportFindings(proven, sampleB.viewport);
        } catch {
          // Never let the audit throw and take down the rest of this script; the fail-open
          // timeout above still lifts the curtain if this never resolves.
        }
      };

      window.__museLayoutAudit = { runAudit };
      runAudit();
    }
  } catch {
    // Synchronous setup failed (e.g. an unexpected DOM shape); fail open rather than trap the
    // reviewer behind a curtain that will now never lift.
    const layoutCurtain = document.querySelector("[data-layout-curtain]");
    if (layoutCurtain) layoutCurtain.hidden = true;
  }

  const blockTextFor = (blockId) => {
    const block = document.querySelector('[data-block-id="' + CSS.escape(blockId) + '"]');
    const body = block?.querySelector(".ve-ip-body") || block;
    return body?.textContent ?? "";
  };

  // Text-selection anchoring engine (AF-1). Captures the current DOM Selection into an
  // Anchor-shaped { blockId, quote, startOffset } so a later annotation UI (not built here) can
  // record it. The offset is the selection's start position within the enclosing block's text
  // content (see blockTextFor), matching how resolveAnchor (anchoring.ts) re-resolves it later.
  const captureSelectionAnchor = (selection = window.getSelection()) => {
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    const quote = selection.toString();
    if (!quote.trim()) return null;
    const range = selection.getRangeAt(0);
    const anchorNode = range.startContainer.nodeType === window.Node.ELEMENT_NODE
      ? range.startContainer
      : range.startContainer.parentElement;
    const blockEl = anchorNode?.closest("[data-block-id]");
    if (!blockEl) return null;
    const blockId = blockEl.getAttribute("data-block-id");
    const bodyEl = blockEl.querySelector(".ve-ip-body") || blockEl;
    const preRange = document.createRange();
    preRange.selectNodeContents(bodyEl);
    preRange.setEnd(range.startContainer, range.startOffset);
    return { blockId, quote, startOffset: preRange.toString().length };
  };

  // Whole-element anchoring (hover-to-select, U-annotate-hover). Captures a meaningful text
  // element (a heading, paragraph, list item, etc.) as an Anchor-shaped
  // { blockId, quote, startOffset }, mirroring captureSelectionAnchor above but for an entire
  // element instead of a Selection. The quote is whitespace-collapsed and trimmed since an
  // element's textContent can carry incidental newlines/indentation the block's own rendered
  // text won't share verbatim; startOffset falls back to 0 when that normalized quote isn't a
  // literal substring of the block's text (resolveAnchor in anchoring.ts still renders it, just
  // downgraded to "moved"/"orphaned" on next resolution).
  //
  // When el IS the whole block section (the whole-block hover fallback, U-annotate-coverage),
  // el.textContent would be the entire block - every row of a table, every KPI in a dashboard -
  // which makes a useless, giant quote. Use the block's own title (its <h2>, which the renderer
  // always places as the section's own direct child) instead, or its type label if the block has
  // no title, so the quote stays short and identifies the block the same way blockLabelFor
  // (further below) identifies a block for the copy-as-prompt feature.
  const captureElementAnchor = (el) => {
    if (!(el instanceof HTMLElement)) return null;
    const blockEl = el.closest("[data-block-id]");
    if (!blockEl) return null;
    const blockId = blockEl.getAttribute("data-block-id");
    const quoteSource = el === blockEl
      ? (blockEl.querySelector("h2")?.textContent || blockEl.querySelector(".ve-ip-label")?.textContent || "")
      : el.textContent;
    const quote = (quoteSource || "").replace(/\\s+/g, " ").trim();
    if (!quote) return null;
    const text = blockTextFor(blockId);
    const startOffset = text.indexOf(quote);
    return { blockId, quote, startOffset: startOffset === -1 ? 0 : startOffset };
  };

  window.__museAnchoring = { blockTextFor, captureSelectionAnchor, captureElementAnchor };

  // Shared /api/events dispatcher (U4). Opens one EventSource for the session's presence,
  // review-update, and agent-reply events and fans each named SSE event out to whatever
  // listeners register interest via onSessionEvent, so a later feature (e.g. a presence
  // indicator) can subscribe without touching this connection setup.
  const sessionEventHandlers = new Map();
  const onSessionEvent = (type, handler) => {
    if (!sessionEventHandlers.has(type)) sessionEventHandlers.set(type, new Set());
    sessionEventHandlers.get(type).add(handler);
  };
  if (typeof EventSource !== "undefined") {
    try {
      const sessionEvents = new EventSource("/api/events");
      const dispatchSessionEvent = (event) => {
        let data;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }
        const handlers = sessionEventHandlers.get(event.type);
        if (handlers) handlers.forEach((handler) => handler(data));
      };
      ["presence", "review-update", "agent-reply"].forEach((type) => sessionEvents.addEventListener(type, dispatchSessionEvent));
      window.__museSessionEvents = { on: onSessionEvent, source: sessionEvents };
    } catch {
      // No valid page origin to open a live connection against (e.g. an isolated test
      // document); the drawer still works, it just won't receive live agent replies.
    }
  }

  // Chat drawer (U4). A collapsible panel over the live transcript: loads chat history on
  // start, appends outgoing messages optimistically, and renders incoming agent-reply SSE
  // events live. Not gated on review authority - chat is an ongoing loop, not sealed into
  // the approval digest.
  const chatRoot = document.querySelector("[data-chat-drawer]");
  if (chatRoot) {
    const chatToggle = chatRoot.querySelector("[data-chat-toggle]");
    const chatClose = chatRoot.querySelector("[data-chat-close]");
    const chatPanel = chatRoot.querySelector("[data-chat-panel]");
    const chatMessages = chatRoot.querySelector("[data-chat-messages]");
    const chatComposer = chatRoot.querySelector("[data-chat-composer]");
    const chatInput = chatRoot.querySelector("[data-chat-input]");
    const chatSend = chatRoot.querySelector("[data-chat-send]");
    const chatBadge = chatRoot.querySelector("[data-chat-unread]");
    const chatPresence = chatRoot.querySelector("[data-chat-presence]");
    const chatPresenceLabel = chatRoot.querySelector("[data-chat-presence-label]");
    const chatHint = chatRoot.querySelector("[data-chat-hint]");
    const CHAT_OPEN_KEY = "ve-ip-chat-open";
    const CHAT_SCROLL_KEY = "ve-ip-chat-scroll";
    let unreadCount = 0;

    // Presence indicator + send-gating (U5). Defaults to "waiting" (no agent connected) until
    // the first /api/events "presence" frame arrives, matching live-sessions.ts's initial state.
    // "working" disables the composer so a reply can't be sent mid-turn; "listening"/"waiting"
    // re-enable it. The no-agent hint is presence-driven, not send-state-driven, since sending
    // while waiting is still allowed (it just queues until an agent connects).
    const PRESENCE_LABELS = { listening: "Agent listening", working: "Agent working", waiting: "No agent connected" };
    const applyPresence = (presence) => {
      const known = presence in PRESENCE_LABELS ? presence : "waiting";
      if (chatPresence) chatPresence.dataset.presenceState = known;
      if (chatPresenceLabel) chatPresenceLabel.textContent = PRESENCE_LABELS[known];
      const working = known === "working";
      if (chatSend) chatSend.disabled = working;
      if (chatInput) chatInput.disabled = working;
      if (chatHint) chatHint.hidden = known !== "waiting";
    };
    applyPresence("waiting");
    onSessionEvent("presence", (event) => applyPresence(event.presence));

    const setUnreadCount = (count) => {
      unreadCount = count;
      if (!chatBadge) return;
      chatBadge.hidden = unreadCount === 0;
      chatBadge.textContent = String(unreadCount);
    };

    const setChatOpen = (open) => {
      if (!chatPanel || !chatToggle) return;
      chatPanel.hidden = !open;
      chatToggle.setAttribute("aria-expanded", String(open));
      try {
        localStorage.setItem(CHAT_OPEN_KEY, String(open));
      } catch {}
      if (!open || !chatMessages) return;
      setUnreadCount(0);
      const savedScroll = (() => {
        try {
          return localStorage.getItem(CHAT_SCROLL_KEY);
        } catch {
          return null;
        }
      })();
      chatMessages.scrollTop = savedScroll !== null ? Number(savedScroll) : chatMessages.scrollHeight;
    };

    chatMessages?.addEventListener("scroll", () => {
      try {
        localStorage.setItem(CHAT_SCROLL_KEY, String(chatMessages.scrollTop));
      } catch {}
    });
    chatToggle?.addEventListener("click", () => setChatOpen(Boolean(chatPanel?.hidden)));
    chatClose?.addEventListener("click", () => setChatOpen(false));

    const formatChatTime = (value) => {
      const date = new Date(value);
      return Number.isNaN(date.valueOf()) ? "" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    const renderChatEmptyState = () => {
      if (!chatMessages || chatMessages.children.length > 0) return;
      const empty = document.createElement("p");
      empty.className = "ve-ip-chat-empty";
      empty.dataset.chatEmpty = "";
      empty.textContent = "No messages yet. Say hello.";
      chatMessages.append(empty);
    };

    const appendChatMessageEl = (message) => {
      if (!chatMessages) return;
      chatMessages.querySelector("[data-chat-empty]")?.remove();
      const item = document.createElement("div");
      item.className = "ve-ip-chat-message ve-ip-chat-message--" + message.role;
      item.dataset.chatMessageId = message.id;
      const body = document.createElement("p");
      body.textContent = message.body;
      const time = document.createElement("time");
      time.textContent = formatChatTime(message.at);
      item.append(body, time);
      chatMessages.append(item);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    };

    const hydrateChat = async () => {
      try {
        const { value: transcript } = await getJson("/api/chat");
        transcript.forEach(appendChatMessageEl);
      } catch {
        // Transcript failed to load; the drawer just starts empty and stays usable.
      } finally {
        renderChatEmptyState();
      }
    };

    chatComposer?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (chatSend?.disabled) return;
      const body = chatInput?.value.trim();
      if (!body || !chatInput) return;
      chatInput.value = "";
      const optimistic = { id: "local-" + crypto.randomUUID(), role: "user", body, at: new Date().toISOString() };
      appendChatMessageEl(optimistic);
      try {
        await postJson("/api/chat", { body });
      } catch {
        chatMessages?.querySelector('[data-chat-message-id="' + optimistic.id + '"]')?.classList.add("ve-ip-chat-message--failed");
      }
    });

    onSessionEvent("agent-reply", (event) => {
      appendChatMessageEl({ id: event.id, role: "agent", body: event.body, at: event.at });
      if (chatPanel?.hidden) setUnreadCount(unreadCount + 1);
    });

    setChatOpen((() => {
      try {
        return localStorage.getItem(CHAT_OPEN_KEY) === "true";
      } catch {
        return false;
      }
    })());
    hydrateChat();
  }

  // Copy-everything-as-a-prompt escape hatch (U8). Serializes the accumulated review feedback
  // (open, undelivered anchored comments) and the chat transcript into one paste-ready prompt a
  // human can hand an agent manually - the fallback for when presence is "waiting" (U5) and no
  // agent is connected. Reads fresh via GET at click time, never at load, so it never perturbs
  // startup fetch counts.
  const planTitleFor = () => document.title.trim() || "this plan";

  const blockLabelFor = (blockId) => {
    const heading = document.querySelector('[data-block-id="' + CSS.escape(blockId) + '"] h2');
    return heading?.textContent?.trim() || blockId;
  };

  const composeAgentPrompt = async () => {
    const [feedback, transcript] = await Promise.all([
      getJson("/api/feedback").then((result) => result.value).catch(() => []),
      getJson("/api/chat").then((result) => result.value).catch(() => []),
    ]);
    const openFeedback = feedback.filter((item) => item.status === "open");
    const lines = ["Review feedback for " + planTitleFor() + ": apply the following changes."];
    if (openFeedback.length > 0) {
      lines.push("", "## Feedback");
      openFeedback.forEach((item) => {
        lines.push("");
        if (item.anchor?.quote) {
          lines.push("### " + blockLabelFor(item.anchor.blockId));
          lines.push("> " + item.anchor.quote);
          lines.push("");
        }
        lines.push(item.body);
      });
    }
    if (transcript.length > 0) {
      lines.push("", "## Conversation so far");
      transcript.forEach((message) => {
        lines.push((message.role === "user" ? "**You:** " : "**Agent:** ") + message.body);
      });
    }
    if (openFeedback.length === 0 && transcript.length === 0) {
      lines.push("", "No open feedback or chat messages yet.");
    }
    return lines.join("\\n");
  };

  const copyTextToClipboard = async (text) => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to the legacy fallback below (e.g. an insecure context).
      }
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  };

  const copyPromptHint = document.querySelector("[data-copy-prompt-hint]");
  const applyCopyPromptEmphasis = (presence) => {
    if (copyPromptHint) copyPromptHint.hidden = presence !== "waiting";
  };
  applyCopyPromptEmphasis("waiting");
  onSessionEvent("presence", (event) => applyCopyPromptEmphasis(event.presence));

  // Confirmation glyph for the hint control (U8 fix 3): swapped in for the copy icon on a
  // successful copy, then reverted after COPY_PROMPT_HINT_CONFIRM_MS so the calm confirmation
  // doesn't linger.
  const COPY_PROMPT_HINT_CHECK_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  const COPY_PROMPT_HINT_CONFIRM_MS = 1600;

  document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const trigger = target.closest("[data-copy-prompt], [data-copy-prompt-hint]");
    if (!trigger) return;
    // The chrome control (data-copy-prompt) is a plain text button; the drawer hint control
    // (data-copy-prompt-hint) has an icon + label span (U8 fix 3) - swap only the label text and
    // icon so the confirmation never clobbers that structure.
    const hintIcon = trigger.querySelector("[data-copy-prompt-hint-icon]");
    const hintLabel = trigger.querySelector("[data-copy-prompt-hint-label]");
    const originalText = trigger.textContent;
    const originalIcon = hintIcon ? hintIcon.innerHTML : null;
    const originalLabel = hintLabel ? hintLabel.textContent : null;
    let copied = false;
    try {
      const prompt = await composeAgentPrompt();
      copied = await copyTextToClipboard(prompt);
    } catch {
      copied = false;
    }
    if (hintLabel) {
      hintLabel.textContent = copied ? "Copied" : "Copy failed";
      if (copied && hintIcon) hintIcon.innerHTML = COPY_PROMPT_HINT_CHECK_ICON;
    } else {
      trigger.textContent = copied ? "Copied" : "Copy failed";
    }
    window.setTimeout(() => {
      if (hintLabel) {
        hintLabel.textContent = originalLabel;
        if (hintIcon) hintIcon.innerHTML = originalIcon;
      } else {
        trigger.textContent = originalText;
      }
    }, COPY_PROMPT_HINT_CONFIRM_MS);
  });

  // Annotate/explore mode toggle + anchored feedback (U6). Defaults to "explore" so the page
  // stays fully usable; a selection inside a [data-block-id] block only surfaces the "Comment to
  // agent" affordance in "annotate" mode. Feedback is an instruction to the agent, never a
  // document edit - submitting only ever posts to /api/feedback (addFeedback keeps it out of the
  // approval digest), it never touches plan source.
  const modeToggle = document.querySelector("[data-mode-toggle]");
  if (modeToggle) {
    const modeToggleLabel = document.querySelector("[data-mode-toggle-label]");
    let annotateMode = false;
    let affordanceEl;
    let composerEl;
    let pendingAnchor = null;
    // Reassigned once the Mermaid sketch-over feature (U12) finishes initializing below; kept as
    // a no-op placeholder here so setAnnotateMode(false) below can call it immediately without a
    // temporal-dead-zone reference error, regardless of definition order.
    let onSketchAnnotateModeChange = () => {};
    // Hover-to-select element annotation (see the pointerover/pointermove wiring further below).
    // Declared here, ahead of setAnnotateMode, for the same temporal-dead-zone reason as
    // onSketchAnnotateModeChange above: setAnnotateMode(false) runs immediately below and must
    // be able to call clearHoverOutline right away.
    let hoverEl = null;
    const HOVER_OUTLINE_CLASS = "ve-ip-annotate-hover-target";
    const clearHoverOutline = () => {
      if (hoverEl) hoverEl.classList.remove(HOVER_OUTLINE_CLASS);
      hoverEl = null;
    };

    const hideAffordance = () => {
      if (affordanceEl) affordanceEl.hidden = true;
      pendingAnchor = null;
    };
    const hideComposer = () => {
      if (composerEl) composerEl.hidden = true;
    };

    // Target lock (U-annotate-lock). Once a hover- or click-picked target is locked, it stays put
    // - moving the pointer toward the affordance/composer never changes or drops it - so a
    // reviewer can reliably comment on what they picked. unlockTarget is the single exit: it
    // clears the lock, the outline, the affordance, and the composer together so every unlock
    // trigger (submit, cancel, Escape, outside click, leaving annotate mode) resets to the same
    // clean state.
    let locked = false;
    const unlockTarget = () => {
      locked = false;
      clearHoverOutline();
      hideAffordance();
      hideComposer();
    };

    const setAnnotateMode = (on) => {
      annotateMode = on;
      document.body.dataset.annotateMode = on ? "annotate" : "explore";
      modeToggle.setAttribute("aria-pressed", String(on));
      if (modeToggleLabel) modeToggleLabel.textContent = on ? "on" : "off";
      if (!on) {
        unlockTarget();
        window.getSelection()?.removeAllRanges();
      }
      onSketchAnnotateModeChange();
    };
    setAnnotateMode(false);

    modeToggle.addEventListener("click", () => setAnnotateMode(!annotateMode));
    document.addEventListener("keydown", (event) => {
      if ((event.key === "i" || event.key === "I") && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        setAnnotateMode(!annotateMode);
      }
    });

    const positionNear = (el, rect) => {
      // The affordance and composer are position:fixed, so getBoundingClientRect's
      // viewport coordinates are used directly. Adding scrollX/scrollY would double-count
      // the scroll offset and strand the element far below the selection it belongs to.
      const top = Math.max(8, rect.top - el.offsetHeight - 10);
      const maxLeft = document.documentElement.clientWidth - el.offsetWidth - 8;
      const left = Math.min(Math.max(8, rect.left), Math.max(8, maxLeft));
      el.style.top = top + "px";
      el.style.left = left + "px";
    };

    const ensureAffordance = () => {
      if (affordanceEl) return affordanceEl;
      affordanceEl = document.createElement("button");
      affordanceEl.type = "button";
      affordanceEl.className = "ve-ip-annotate-affordance";
      affordanceEl.dataset.feedbackAffordance = "";
      affordanceEl.textContent = "Comment to agent";
      affordanceEl.hidden = true;
      document.body.append(affordanceEl);
      affordanceEl.addEventListener("mousedown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (pendingAnchor) {
          locked = true;
          openComposer(pendingAnchor);
        }
      });
      return affordanceEl;
    };

    const updateAffordance = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        hideAffordance();
        return;
      }
      const anchor = window.__museAnchoring.captureSelectionAnchor(selection);
      if (!anchor) {
        hideAffordance();
        return;
      }
      // A real text selection always wins over a hover-outlined element (see the hover wiring
      // below): clear any hover outline so the two paths never show conflicting affordances.
      clearHoverOutline();
      pendingAnchor = anchor;
      const el = ensureAffordance();
      el.hidden = false;
      positionNear(el, selection.getRangeAt(0).getBoundingClientRect());
    };

    document.addEventListener("selectionchange", () => {
      if (!annotateMode || locked) return;
      updateAffordance();
    });

    // Hover-to-select element annotation. In annotate mode, hovering a meaningful text element
    // inside a block (a heading, paragraph, list item, table cell, etc.) outlines it and shows
    // the "Comment to agent" affordance anchored to that whole element, so a reviewer can
    // annotate a title or paragraph without dragging a text selection. A real text selection
    // always takes precedence: this handler bails out whenever one exists (updateAffordance
    // above already owns showing/positioning the affordance for it, and clears any hover outline
    // the moment it captures a selection anchor). Hovering the affordance/composer themselves is
    // never treated as "leaving" a qualifying element, so the affordance doesn't flicker while
    // the reviewer moves the pointer toward it. Wrapped in try/catch so a hover handler can never
    // throw and abort the rest of this inline script.
    const HOVERABLE_SELECTOR = "h1,h2,h3,h4,h5,h6,p,li,blockquote,td,th,dt,dd,figcaption,caption";
    const hasActiveSelection = () => {
      const selection = window.getSelection();
      return Boolean(selection && !selection.isCollapsed && selection.rangeCount > 0);
    };
    // Whole-block fallback coverage (U-annotate-coverage): most block content (a title <h2>,
    // a StatusDashboard KPI <div>, a Callout's own body wrapper) isn't a fine HOVERABLE_SELECTOR
    // match. Rather than showing nothing, fall back to the enclosing block section itself so
    // every block is annotatable - hovering/clicking anywhere inside a [data-block-id] block
    // always resolves to *something*: the finest qualifying element, or the whole block.
    const resolveAnnotateTarget = (target) => {
      const fine = target.closest(HOVERABLE_SELECTOR);
      if (fine && fine.closest("[data-block-id]")) return fine;
      return target.closest("[data-block-id]");
    };
    const handleAnnotateHover = (event) => {
      try {
        if (!annotateMode || locked) return;
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        if (affordanceEl && affordanceEl.contains(target)) return;
        if (composerEl && composerEl.contains(target)) return;
        if (hasActiveSelection()) return;
        const candidate = resolveAnnotateTarget(target);
        if (!candidate) {
          clearHoverOutline();
          hideAffordance();
          return;
        }
        if (candidate === hoverEl) return;
        clearHoverOutline();
        hoverEl = candidate;
        candidate.classList.add(HOVER_OUTLINE_CLASS);
        pendingAnchor = window.__museAnchoring.captureElementAnchor(candidate);
        if (!pendingAnchor) return;
        const el = ensureAffordance();
        el.hidden = false;
        positionNear(el, candidate.getBoundingClientRect());
      } catch {
        // Never let a hover handler throw and abort the rest of this inline script.
      }
    };
    document.addEventListener("pointerover", handleAnnotateHover);
    document.addEventListener("pointermove", handleAnnotateHover);

    // Click-to-lock (U-annotate-lock). A click on a currently qualifying target (the same fine-
    // element-or-whole-block resolution the hover handler uses) locks onto it and opens the
    // composer directly, so a reviewer can also pick a target by tapping/clicking it rather than
    // only via the affordance. Native interactive controls (buttons, form fields, labels - e.g.
    // the Mermaid sketch toggle, checklist checkboxes, approval buttons) are excluded so their
    // normal click behavior is never hijacked; this exclusion holds regardless of hover state,
    // since several of those controls are exercised in tests via a direct click with no preceding
    // hover event. A qualifying click still calls preventDefault so a link or heading annotates
    // instead of navigating. Wrapped in try/catch so this can never abort the rest of the script.
    const ANNOTATE_CLICK_EXCLUDED_SELECTOR = "button, input, select, textarea, label";
    document.addEventListener("click", (event) => {
      try {
        if (!annotateMode || locked) return;
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        if (affordanceEl && affordanceEl.contains(target)) return;
        if (composerEl && composerEl.contains(target)) return;
        if (target.closest(ANNOTATE_CLICK_EXCLUDED_SELECTOR)) return;
        if (hasActiveSelection()) return;
        const candidate = resolveAnnotateTarget(target);
        if (!candidate) return;
        const anchor = window.__museAnchoring.captureElementAnchor(candidate);
        if (!anchor) return;
        event.preventDefault();
        clearHoverOutline();
        hoverEl = candidate;
        candidate.classList.add(HOVER_OUTLINE_CLASS);
        pendingAnchor = anchor;
        locked = true;
        const el = ensureAffordance();
        el.hidden = false;
        positionNear(el, candidate.getBoundingClientRect());
        openComposer(anchor);
      } catch {
        // Never let a click handler throw and abort the rest of this inline script.
      }
    });

    document.addEventListener("keydown", (event) => {
      try {
        if (event.key !== "Escape") return;
        if (!annotateMode) return;
        if (!locked && (!composerEl || composerEl.hidden)) return;
        event.preventDefault();
        unlockTarget();
      } catch {
        // Never let a keydown handler throw and abort the rest of this inline script.
      }
    });

    // Anchor re-resolution mirrors resolveAnchor (anchoring.ts) - kept in lockstep manually since
    // this client script is inlined standalone with no bundler step to import the shared module.
    const ANCHOR_OFFSET_TOLERANCE = 40;
    const resolveFeedbackAnchor = (anchor) => {
      const quote = anchor.quote;
      if (typeof quote !== "string" || quote.trim().length === 0) return { ...anchor, status: "orphaned" };
      const text = blockTextFor(anchor.blockId);
      const firstIndex = text.indexOf(quote);
      if (firstIndex === -1) return { ...anchor, status: "orphaned" };
      let bestIndex = firstIndex;
      let bestDistance = Math.abs(firstIndex - anchor.startOffset);
      for (let index = text.indexOf(quote, firstIndex + 1); index !== -1; index = text.indexOf(quote, index + 1)) {
        const distance = Math.abs(index - anchor.startOffset);
        if (distance < bestDistance) {
          bestIndex = index;
          bestDistance = distance;
        }
      }
      return { ...anchor, startOffset: bestIndex, status: bestDistance <= ANCHOR_OFFSET_TOLERANCE ? "exact" : "moved" };
    };

    const feedbackListFor = (blockEl) => {
      let list = Array.from(blockEl.children).find((child) => child.hasAttribute("data-feedback-list"));
      if (!list) {
        list = document.createElement("div");
        list.className = "ve-ip-feedback-list";
        list.dataset.feedbackList = "";
        blockEl.append(list);
      }
      return list;
    };

    const renderFeedbackItem = (item) => {
      const blockId = item.anchor?.blockId;
      const blockEl = blockId && document.querySelector('[data-block-id="' + CSS.escape(blockId) + '"]');
      if (!blockEl) return;
      const list = feedbackListFor(blockEl);
      let el = list.querySelector('[data-feedback-id="' + CSS.escape(item.id) + '"]');
      if (!el) {
        el = document.createElement("div");
        el.className = "ve-ip-feedback-item";
        el.dataset.feedbackId = item.id;
        list.append(el);
      }
      const status = item.anchor?.status || "exact";
      el.dataset.anchorStatus = status;
      el.replaceChildren();
      if (item.anchor?.quote) {
        const quote = document.createElement("blockquote");
        quote.textContent = "“" + item.anchor.quote + "”";
        el.append(quote);
      }
      const body = document.createElement("p");
      body.textContent = item.body;
      el.append(body);
      if (status === "moved" || status === "orphaned") {
        const tag = document.createElement("span");
        tag.className = "ve-ip-feedback-tag";
        tag.textContent = status === "moved" ? "Moved" : "Unanchored";
        el.append(tag);
      }
    };

    const renderFeedbackList = (feedback) => {
      feedback.forEach((item) => renderFeedbackItem(item.anchor ? { ...item, anchor: resolveFeedbackAnchor(item.anchor) } : item));
    };

    const hydrateFeedback = async () => {
      try {
        const { value: feedback } = await getJson("/api/feedback");
        renderFeedbackList(feedback);
      } catch {
        // Feedback failed to load; annotate mode still works, and new comments still render
        // optimistically as they're submitted.
      }
    };

    onSessionEvent("review-update", () => { hydrateFeedback(); });

    const ensureComposer = () => {
      if (composerEl) return composerEl;
      composerEl = document.createElement("form");
      composerEl.className = "ve-ip-annotate-composer";
      composerEl.dataset.feedbackComposer = "";
      composerEl.hidden = true;
      composerEl.innerHTML = "<blockquote data-feedback-quote></blockquote>"
        + '<textarea data-feedback-input placeholder="Tell the agent what to do here…" rows="3"></textarea>'
        + '<div class="ve-ip-annotate-composer-actions">'
        + '<button type="button" data-feedback-cancel>Cancel</button>'
        + '<button type="submit" data-feedback-submit>Comment</button>'
        + "</div>";
      document.body.append(composerEl);
      composerEl.querySelector("[data-feedback-cancel]").addEventListener("click", () => unlockTarget());
      composerEl.addEventListener("submit", async (event) => {
        event.preventDefault();
        const input = composerEl.querySelector("[data-feedback-input]");
        const body = input.value.trim();
        const anchor = pendingAnchor;
        if (!body || !anchor) return;
        input.value = "";
        unlockTarget();
        window.getSelection()?.removeAllRanges();
        try {
          const created = await postJson("/api/feedback", { anchor, body });
          renderFeedbackItem(created);
        } catch {
          // Submission failed; the reviewer can reselect and try again. Feedback is best-effort
          // and never blocks the rest of the page.
        }
      });
      return composerEl;
    };

    function openComposer(anchor) {
      const el = ensureComposer();
      const quote = el.querySelector("[data-feedback-quote]");
      if (quote) quote.textContent = "“" + anchor.quote + "”";
      el.hidden = false;
      positionNear(el, affordanceEl.getBoundingClientRect());
      el.querySelector("[data-feedback-input]")?.focus();
      affordanceEl.hidden = true;
    }

    document.addEventListener("mousedown", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !composerEl || composerEl.hidden) return;
      if (!composerEl.contains(target)) unlockTarget();
    });

    hydrateFeedback();

    // Reduced-fidelity Mermaid sketch-over (U12). In annotate mode, each rendered diagram gets a
    // "Sketch" toggle in its zoom-controls bar that overlays a transparent <canvas> spanning its
    // viewport for freehand strokes, plus a small composer for a typed intent. Submitting posts a
    // whiteboard-sketch feedback item through the same /api/feedback endpoint the text-anchor
    // flow above uses (body-only, no anchor) - the human never edits the Mermaid source directly,
    // only the agent does, from this feedback. Alignment: the overlay exactly covers
    // .mermaid-viewport (the fixed on-screen window the reviewer is actually looking through), so
    // whatever they draw lines up with what they saw. Rather than continuously re-tracking
    // zoom/pan (which would also require rescaling already-drawn strokes), sketch mode takes the
    // simpler, robust option: a MutationObserver on .mermaid-canvas's style attribute - the single
    // place the base script's zoom/pan/reset ever writes the transform - exits sketch mode the
    // instant the diagram moves, so the overlay is never left showing misaligned strokes. The
    // reviewer just re-enters sketch after framing the diagram how they want it. Everything below
    // is wrapped in a try/catch: a throw here (unexpected diagram markup, missing canvas APIs)
    // must never abort the persistence/approval wiring that follows this block.
    try {
      const sketchState = new WeakMap();
      const diagramWraps = () => Array.from(document.querySelectorAll(".mermaid-wrap"));

      const exitSketch = (wrap) => {
        const state = sketchState.get(wrap);
        if (!state) return;
        state.observer?.disconnect();
        state.overlay?.remove();
        state.composer?.remove();
        sketchState.delete(wrap);
        const toggle = wrap.querySelector("[data-sketch-toggle]");
        if (toggle) toggle.setAttribute("aria-pressed", "false");
      };

      const enterSketch = (wrap) => {
        if (!annotateMode || sketchState.has(wrap)) return;
        const viewport = wrap.querySelector(".mermaid-viewport");
        const canvasEl = wrap.querySelector(".mermaid-canvas");
        const toggle = wrap.querySelector("[data-sketch-toggle]");
        if (!viewport || !canvasEl) return;

        let overlay = null;
        let ctx = null;
        try {
          overlay = document.createElement("canvas");
          overlay.className = "ve-ip-sketch-overlay";
          const rect = viewport.getBoundingClientRect();
          overlay.width = Math.max(1, Math.round(viewport.clientWidth || rect.width || 0));
          overlay.height = Math.max(1, Math.round(viewport.clientHeight || rect.height || 0));
          viewport.append(overlay);
          ctx = typeof overlay.getContext === "function" ? overlay.getContext("2d") : null;
        } catch {
          // Canvas APIs unavailable (e.g. a limited test DOM). The overlay stays a no-op sketch
          // pad - the composer below still lets a note-only submission through.
        }

        let drawing = false;
        let last = null;
        const strokeColor = document.documentElement.dataset.theme === "dark" ? "#f1f3f5" : "#252b33";
        const pointFor = (event) => {
          const overlayRect = overlay.getBoundingClientRect();
          return { x: event.clientX - overlayRect.left, y: event.clientY - overlayRect.top };
        };
        const onPointerDown = (event) => {
          event.stopPropagation();
          if (!ctx) return;
          drawing = true;
          last = pointFor(event);
          overlay.setPointerCapture?.(event.pointerId);
        };
        const onPointerMove = (event) => {
          event.stopPropagation();
          if (!drawing || !ctx) return;
          const point = pointFor(event);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2.5;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
          last = point;
        };
        const onPointerUp = (event) => {
          event.stopPropagation();
          drawing = false;
          last = null;
        };
        if (overlay) {
          overlay.addEventListener("pointerdown", onPointerDown);
          overlay.addEventListener("pointermove", onPointerMove);
          overlay.addEventListener("pointerup", onPointerUp);
          overlay.addEventListener("pointerleave", onPointerUp);
        }

        const composer = document.createElement("form");
        composer.className = "ve-ip-sketch-composer";
        composer.dataset.sketchComposer = "";
        composer.innerHTML = '<textarea data-sketch-input placeholder="What should this sketch tell the agent to change?" rows="2"></textarea>'
          + '<div class="ve-ip-sketch-composer-actions">'
          + '<button type="button" data-sketch-clear>Clear</button>'
          + '<button type="button" data-sketch-cancel>Cancel</button>'
          + '<button type="submit" data-sketch-submit>Send sketch</button>'
          + "</div>";
        viewport.append(composer);

        composer.querySelector("[data-sketch-clear]").addEventListener("click", () => {
          if (ctx) ctx.clearRect(0, 0, overlay.width, overlay.height);
        });
        composer.querySelector("[data-sketch-cancel]").addEventListener("click", () => exitSketch(wrap));
        composer.addEventListener("submit", async (event) => {
          event.preventDefault();
          const input = composer.querySelector("[data-sketch-input]");
          const intent = input.value.trim();
          if (!intent) return;
          const index = diagramWraps().indexOf(wrap);
          const blockId = wrap.getAttribute("data-diagram-id") || "";
          let snapshot = null;
          try {
            snapshot = overlay && typeof overlay.toDataURL === "function" ? overlay.toDataURL("image/png") : null;
          } catch {
            snapshot = null;
          }
          const maxSnapshotChars = 200000;
          const snapshotNote = !snapshot
            ? "(No sketch snapshot could be captured; act on the intent alone.)"
            : snapshot.length > maxSnapshotChars
              ? "(A sketch was drawn but the snapshot (" + snapshot.length + " chars) was too large to attach; act on the intent alone.)"
              : "Sketch snapshot (PNG data URL):\\n" + snapshot;
          const body = "Whiteboard sketch on diagram #" + index + (blockId ? " (block " + blockId + ")" : "") + ". "
            + "This is a freehand sketch over a rendered Mermaid diagram, not an edit to its source - "
            + "update the Mermaid diagram source to match the reviewer's intent.\\nIntent: " + intent + "\\n\\n" + snapshotNote;
          try {
            await postJson("/api/feedback", { body });
          } catch {
            // Best-effort like the text-anchor feedback path above; the reviewer can retry.
          } finally {
            exitSketch(wrap);
          }
        });

        let observer = null;
        try {
          observer = new window.MutationObserver(() => exitSketch(wrap));
          observer.observe(canvasEl, { attributes: true, attributeFilter: ["style"] });
        } catch {
          observer = null;
        }

        sketchState.set(wrap, { overlay, composer, observer });
        if (toggle) toggle.setAttribute("aria-pressed", "true");
      };

      diagramWraps().forEach((wrap) => {
        const controls = wrap.querySelector(".zoom-controls");
        if (!controls || controls.querySelector("[data-sketch-toggle]")) return;
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.dataset.sketchToggle = "";
        toggle.setAttribute("aria-pressed", "false");
        toggle.setAttribute("aria-label", "Sketch on this diagram");
        toggle.textContent = "Sketch";
        toggle.hidden = !annotateMode;
        controls.append(toggle);
        toggle.addEventListener("click", () => {
          if (sketchState.has(wrap)) exitSketch(wrap);
          else enterSketch(wrap);
        });
      });

      onSketchAnnotateModeChange = () => {
        diagramWraps().forEach((wrap) => {
          const toggle = wrap.querySelector("[data-sketch-toggle]");
          if (toggle) toggle.hidden = !annotateMode;
          if (!annotateMode) exitSketch(wrap);
        });
      };
      onSketchAnnotateModeChange();
    } catch {
      // Sketch affordance failed to initialize (e.g. unexpected diagram markup); annotate mode
      // and the text-anchor feedback flow above still work independently.
    }
  }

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
      body.textContent = comment.body + " — " + (comment.status === "open" ? "Blocking" : "Resolved");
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
    return formatStatus(state.status) + " · " + blockers + " unresolved blocking comment" + (blockers === 1 ? "" : "s");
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
    updateSyncNotice("loading", "Loading saved review…", "Review controls unlock after server state and comments load.", false);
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
    setFeedback(operation.key, "pending", "Saving…", undefined);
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
        write: () => {
          const commentInput = document.querySelector("[data-approval-comment]");
          const overallComment = commentInput ? commentInput.value.trim() : "";
          const payload = { reviewer: "local-reviewer" };
          if (overallComment) payload.overallComment = overallComment;
          return postJson("/api/approve", payload);
        },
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
})();`;

export const interactivePlanReviewScript = interactivePlanInteractionScript;
export const interactivePlanClientScript = baseClientScript + interactivePlanInteractionScript;
