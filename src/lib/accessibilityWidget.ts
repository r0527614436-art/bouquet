/**
 * The TabNav accessibility widget is injected by a third-party script as
 * elements directly under <body>: its floating button, and (after first use)
 * its settings panel. Modal layers (Radix dialogs, SitePopup) hide and disable
 * everything outside themselves, which would leave the widget visible but dead.
 * These helpers keep it reachable while a modal is open.
 * Keep the element list in sync with the matching rule in src/index.css.
 */
const WIDGET_ELEMENTS = ['button-expand-panel-element', 'container-element', '#accessibility-menu-tabs'];
export const ACCESSIBILITY_WIDGET_SELECTOR = WIDGET_ELEMENTS.join(', ');

/** True when an outside-interaction event of a modal layer came from the widget. */
export const isAccessibilityWidgetEvent = (event: Event): boolean => {
  const target = event.target;
  return target instanceof Element && Boolean(target.closest(ACCESSIBILITY_WIDGET_SELECTOR));
};

/** Undo the `aria-hidden` modal layers put on the widget, for as long as the page lives. */
export const keepAccessibilityWidgetAvailable = (): void => {
  if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') return;
  const watched = new WeakSet<Element>();

  const watch = (host: Element) => {
    if (watched.has(host)) return;
    watched.add(host);
    const reveal = () => {
      if (host.hasAttribute('aria-hidden')) host.removeAttribute('aria-hidden');
    };
    reveal();
    new MutationObserver(reveal).observe(host, { attributes: true, attributeFilter: ['aria-hidden'] });
  };

  const scan = () => document.querySelectorAll(WIDGET_ELEMENTS.map((element) => `body > ${element}`).join(', ')).forEach(watch);
  scan();
  // The widget script is deferred and builds its panel on first use, so its elements appear late.
  new MutationObserver(scan).observe(document.body, { childList: true });
};
