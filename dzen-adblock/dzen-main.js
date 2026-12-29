(() => {
  'use strict';
  if (window.__dzenCleanInstalled) return;
  Object.defineProperty(window, '__dzenCleanInstalled', { value: true, enumerable: false });

  // 1. Neutralize RSYA / RTB / AdvManager initialization without polluting for..in
  for (const prop of ['rtb', 'initAdvManager']) {
    try {
      if (!(prop in Object.prototype)) {
        Object.defineProperty(Object.prototype, prop, {
          configurable: true,
          enumerable: false,
          get() { return undefined; },
          set() {}
        });
      }
    } catch (_) {}
  }

  const hideEl = (el) => {
    if (!el || el.dataset?.dzenCleanHidden === '1') return;
    try {
      el.dataset.dzenCleanHidden = '1';
      el.style.setProperty('display', 'none', 'important');
      el.style.setProperty('height', '0', 'important');
      el.style.setProperty('min-height', '0', 'important');
      el.style.setProperty('margin', '0', 'important');
      el.style.setProperty('padding', '0', 'important');
    } catch (_) {}
  };

  const isEmptyNoContent = (el) => {
    if (!el) return false;
    if ((el.innerText || '').trim().length > 0) return false;
    if (el.querySelector('a[href], img[src], video[src]')) return false;
    return true;
  };

  const OBFUSCATED_AD_VALUES = new Set([
    'preloaded-swap',
    'story-advert-slot',
    'main-one-column-right-ad',
    'card-rtb',
    'card-rtb-ad',
    'promo-article-card-wrapper',
    'mascot-banner',
    'bottom-ad'
  ]);

  const OBFUSCATED_WRAPPER_VALUES = new Set([
    'meta-channel-pinner',
    'discrete-story-card',
    'preloaded-swap'
  ]);

  const hasAttrValueIn = (el, valSet) => {
    if (!el || !el.attributes) return false;
    for (let i = 0; i < el.attributes.length; i++) {
      const a = el.attributes[i];
      if (a.name === 'class' || a.name === 'style' || a.name === 'href' || a.name === 'src') continue;
      if (valSet.has(a.value)) return true;
    }
    return false;
  };

  // Collapse empty wrapper ancestors safely without touching main feed/page containers
  const collapseEmptyAncestors = (el, root, maxSteps, maxWidth, maxHeight) => {
    let cur = el.parentElement;
    for (let step = 0; step < maxSteps && cur && cur !== root; step++) {
      if (cur.tagName !== 'DIV') break;
      if (!isEmptyNoContent(cur)) break;
      const r = cur.getBoundingClientRect();
      if (maxWidth && r.width > maxWidth) break;
      if (maxHeight && r.height > maxHeight) break;
      hideEl(cur);
      cur = cur.parentElement;
    }
  };

  // 2. Sweep delayed anti-adblock («Дзен Про»), obfuscated empty skeletons, and labeled ad slots
  const sweep = () => {
    const root = document.body;
    if (!root) return;

    // A) Known structural selectors
    const known = root.querySelectorAll(
      '[data-ad-type], [data-testid="main-one-column-right-ad"], [data-testid="card-rtb"], ' +
      '[data-testid="promo-article-card-wrapper"], [data-testid="mascot-banner"], ' +
      'article#card-rtb, [class*="feed-one-column-right-panel__ad-"], [class*="auto-slide-ad__"], ' +
      '[class*="rightAdWrapper"], [class^="content--dzen-pro-"], [class*=" content--dzen-pro-"], ' +
      '[class^="content--dzen-pro-article-banner"], [class*="InfiniteStoryAdColumnItem"], ' +
      '[class*="-redesign-placeholder__"], [class*="-desktop-"][class*="-placeholder__"], ' +
      '[class^="dzen-desktop--horizontal-article-skeleton__"]'
    );
    for (const el of known) {
      const wrapper = el.closest(
        'article#card-rtb, article[data-testid="card-rtb"], div[class*="feed-one-column-right-panel__ad-"], ' +
        'div[class*="rightAdWrapper"], div[data-testid="mascot-banner"], div[class*="InfiniteStoryAdColumnItem"]'
      ) || el;
      hideEl(wrapper);
    }

    // A2) Unified article/news top banner placeholder (even when "placeholder" is obfuscated as "plauh5...")
    const topPlaceholders = root.querySelectorAll(
      'div[class^="content--unified-article-and-news-"], div[class*="-single-desktop-pla"]'
    );
    for (const el of topPlaceholders) {
      hideEl(el);
      collapseEmptyAncestors(el, root, 7, 0, 340);
    }

    // B) Obfuscated <article> ad stubs on dzen.ru feed (e.g. id="uh5CvZL1Ifac", data-allowed-click="true", NeedStub-)
    for (const art of root.querySelectorAll('article')) {
      if (art.dataset?.dzenCleanHidden === '1') continue;
      const cls = (typeof art.className === 'string') ? art.className : '';
      const aria = art.getAttribute('aria-label') || '';
      const isObfuscatedStub =
        /NeedStub-|--card-rtb__/.test(cls) ||
        /^u[A-Za-z0-9_-]{20,}$/.test(aria) ||
        !!art.querySelector(':scope > div[data-allowed-click], div[class*="horizontal-article-skeleton__"]') ||
        (isEmptyNoContent(art) && cls.includes('ugIu'));
      if (isObfuscatedStub) {
        hideEl(art);
        const itemWrap = art.parentElement;
        if (itemWrap && itemWrap.tagName === 'DIV' && itemWrap.children.length === 1) {
          const wCls = (typeof itemWrap.className === 'string') ? itemWrap.className : '';
          if (wCls.includes('feed-one-column-item__') || isEmptyNoContent(itemWrap)) {
            hideEl(itemWrap);
          }
        }
      }
    }

    // C) Attribute-name-agnostic scan for Dzen obfuscated testid values & PCODE/RSYA mount points
    for (const el of root.querySelectorAll('div')) {
      if (el.dataset?.dzenCleanHidden === '1') continue;
      const attrs = el.attributes;
      let matchedVal = null;
      let isPcodeMount = false;

      if (el.id && /(_R-V-|_R-E-|-R-A-|^lXqs-)/.test(el.id)) {
        isPcodeMount = true;
      }
      for (let i = 0; i < attrs.length; i++) {
        const a = attrs[i];
        const name = a.name;
        const v = a.value;
        if (name === 'class' || name === 'style' || name === 'id' || name === 'role') continue;
        // PCODE empty 10-hex-char marker attribute (e.g. data-a914699a0c="")
        if (v === '' && /^data-[0-9a-f]{10}$/.test(name)) {
          isPcodeMount = true;
        }
        if (OBFUSCATED_AD_VALUES.has(v) || v.endsWith('-desktop-placeholder') || v.endsWith('-redesign-placeholder')) {
          matchedVal = v;
          break;
        }
      }

      if (matchedVal) {
        hideEl(el);
        if (matchedVal === 'story-advert-slot') {
          // Collapse the entire 360x680 right-column card wrapper (meta-channel-pinner / discrete-story-card / outer 360px slot)
          collapseEmptyAncestors(el, root, 6, 440, 740);
        } else if (matchedVal.endsWith('-desktop-placeholder') || matchedVal.endsWith('-redesign-placeholder')) {
          collapseEmptyAncestors(el, root, 5, 0, 340);
        }
        continue;
      }

      if (isPcodeMount && isEmptyNoContent(el)) {
        hideEl(el);
        collapseEmptyAncestors(el, root, 5, 0, 700);
      }
    }

    // D) Fallback text-based sweep for randomized class names (e.g. delayed Dzen Pro banner & right-sidebar ads)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = (node.nodeValue || '').trim();
      if (!t || t.length > 45) continue;

      if (t === 'Рекламу можно отключить' || t === 'С подпиской рекламы не будет') {
        let box = node.parentElement;
        for (let i = 0; i < 7 && box && box !== root; i++) {
          const h = box.offsetHeight;
          const txt = box.textContent || '';
          if (h >= 40 && h <= 360 && txt.includes('Дзен Про') && txt.length < 300) {
            hideEl(box);
            break;
          }
          box = box.parentElement;
        }
      }

      if (/^Реклама(\s*\d+\+)?$/i.test(t)) {
        let cur = node.parentElement;
        for (let i = 0; i < 11 && cur && cur !== root; i++) {
          const cls = (typeof cur.className === 'string') ? cur.className : '';
          const tid = cur.getAttribute ? (cur.getAttribute('data-testid') || '') : '';
          if (
            cur.id === 'card-rtb' ||
            tid.includes('ad') ||
            tid === 'card-rtb' ||
            tid === 'mascot-banner' ||
            /rightAd|auto-slide-ad|right-panel__ad|MyTargetAdvert|news-mt-advert|--card-rtb__|Column-3P/i.test(cls)
          ) {
            if (/Column-3P/.test(cls)) {
              if (cur.firstElementChild) hideEl(cur.firstElementChild);
            } else {
              hideEl(cur);
            }
            break;
          }
          cur = cur.parentElement;
        }
      }
    }
  };

  let scheduled = false;
  const scheduleSweep = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      sweep();
    });
  };

  const startObserver = () => {
    sweep();
    const obs = new MutationObserver(scheduleSweep);
    obs.observe(document.documentElement, { childList: true, subtree: true });
    for (const ms of [800, 2000, 4000, 7000]) setTimeout(sweep, ms);
  };

  if (document.documentElement) {
    startObserver();
  } else {
    document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  }

  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn];
    if (typeof orig === 'function') {
      history[fn] = function (...args) {
        const ret = orig.apply(this, args);
        for (const ms of [200, 1000, 3000, 6000]) setTimeout(sweep, ms);
        return ret;
      };
    }
  }
})();
