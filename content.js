// Mail Focus: in Gmail's split view, hides the inbox list while an email is open.
//
// Gmail's class names are generated and change, so the panes are found by
// shape: the list pane is the one holding the conversation rows, the reader
// pane the one holding the open email's subject, and both hang off the same
// parent, side by side.

(() => {
  const ROWS = 'tr.zA, table[role="grid"] tr[role="row"]';
  const SUBJECT = 'h2[data-thread-perm-id], h2.hP';
  const MARK = 'data-mail-focus';
  const FILL = 'data-mail-focus-fill';   // reader gets its width from --mail-focus-width
  const LEFT = 'data-mail-focus-left';   // reader is pulled to the parent's left edge

  let wanted = false;       // the setting: hide the list whenever an email is open
  let panes = null;         // { parent, list, reader } while a split view with an open email is on screen
  let scheduled = false;

  async function toggle() {
    try {
      await chrome.storage.local.set({ listHidden: !wanted });
    } catch (err) {
      console.error('Mail Focus: could not switch', err);
    }
  }

  // The handle on the email's left edge.
  const handle = document.createElement('button');
  handle.id = 'mail-focus-handle';
  handle.type = 'button';
  handle.hidden = true;
  handle.addEventListener('click', toggle);

  // The button in Gmail's toolbar, after the "More" menu.
  const button = document.createElement('div');
  button.id = 'mail-focus-button';
  button.setAttribute('role', 'button');
  button.tabIndex = 0;
  // Built node by node: Gmail refuses HTML strings (Trusted Types).
  const svg = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const icon = svg('svg', { viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true' });
  icon.append(
    svg('rect', { x: 2.75, y: 3.75, width: 14.5, height: 12.5, rx: 2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }),
    svg('rect', { class: 'mail-focus-list', x: 2.75, y: 3.75, width: 5.5, height: 12.5, rx: 2, fill: 'currentColor' }),
    svg('line', { x1: 8.25, y1: 4, x2: 8.25, y2: 16, stroke: 'currentColor', 'stroke-width': 1.5 }),
  );
  button.append(icon);
  button.addEventListener('click', toggle);
  button.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  });

  function placeButton() {
    const toolbar = [...document.querySelectorAll('[gh="mtb"]')].find(onScreen);
    const first = toolbar && toolbar.querySelector('[role="button"]:not(#mail-focus-button)');
    const row = first && first.parentElement && first.parentElement.parentElement;
    if (row && button.parentElement !== row) row.append(button);
    const label = wanted ? 'Show the inbox list' : 'Hide the inbox list';
    if (button.getAttribute('aria-label') !== label) {
      button.setAttribute('aria-label', label);
      button.setAttribute('data-tooltip', label);
      button.setAttribute('aria-pressed', String(wanted));
    }
  }

  const onScreen = (el) => el.getClientRects().length > 0;

  function childHolding(parent, el) {
    let node = el;
    while (node && node.parentElement !== parent) node = node.parentElement;
    return node;
  }

  function findPanes() {
    const subject = [...document.querySelectorAll(SUBJECT)].find(onScreen);
    if (!subject) return null;

    // While the list is hidden by us its rows aren't on screen, so the pane
    // found earlier stays good for as long as it's still in the page.
    if (panes && panes.list.isConnected && panes.reader.isConnected &&
        panes.reader.contains(subject) && panes.list.querySelector(ROWS)) {
      return panes;
    }

    for (const row of document.querySelectorAll(ROWS)) {
      if (!onScreen(row)) continue;
      let parent = row.parentElement;
      while (parent && !parent.contains(subject)) parent = parent.parentElement;
      if (!parent) continue;
      const list = childHolding(parent, row);
      const reader = childHolding(parent, subject);
      if (!list || !reader || list === reader) continue;
      // Side by side only: a list above the email (horizontal split) is left alone.
      const a = list.getBoundingClientRect();
      const b = reader.getBoundingClientRect();
      if (a.right <= b.left + 4 && a.width > 80) return { parent, list, reader };
      return null;
    }
    return null;
  }

  function clearMarks() {
    for (const el of document.querySelectorAll(`[${MARK}]`)) {
      el.removeAttribute(MARK);
      el.removeAttribute(FILL);
      el.removeAttribute(LEFT);
    }
  }

  function mark(found) {
    found.list.setAttribute(MARK, 'list');
    found.reader.setAttribute(MARK, 'reader');
    // The thin drag bar between the panes, if there is one.
    for (let el = found.list.nextElementSibling; el && el !== found.reader; el = el.nextElementSibling) {
      el.setAttribute(MARK, 'divider');
    }
  }

  // If the stylesheet alone didn't let the reader fill its parent (Gmail sizes
  // the panes itself), give it the width outright. Gmail's own inline styles
  // are never touched, so everything falls back into place afterwards.
  function fillReader() {
    const { parent, reader } = panes;
    reader.removeAttribute(FILL);
    reader.removeAttribute(LEFT);
    const room = parent.clientWidth;
    const box = reader.getBoundingClientRect();
    const start = parent.getBoundingClientRect().left;
    if (box.left - start > 2 && getComputedStyle(reader).position === 'absolute') {
      reader.setAttribute(LEFT, '');
    }
    if (room - reader.getBoundingClientRect().width > 2) {
      document.documentElement.style.setProperty('--mail-focus-width', `${room}px`);
      reader.setAttribute(FILL, '');
    }
  }

  function placeHandle() {
    if (!panes) {
      handle.hidden = true;
      return;
    }
    if (!handle.isConnected) document.body.append(handle);
    const box = panes.reader.getBoundingClientRect();
    const hiding = document.documentElement.classList.contains('mail-focus-on');
    handle.hidden = false;
    handle.textContent = hiding ? '›' : '‹';
    handle.title = hiding ? 'Show the inbox list (Alt+Shift+L)' : 'Hide the inbox list (Alt+Shift+L)';
    handle.setAttribute('aria-label', handle.title);
    handle.style.left = `${Math.max(0, box.left - (hiding ? 0 : 10))}px`;
    handle.style.top = `${box.top + Math.max(0, (Math.min(box.bottom, innerHeight) - box.top) / 2 - 28)}px`;
  }

  function update() {
    scheduled = false;
    const found = findPanes();
    if (found !== panes) {
      clearMarks();
      panes = found;
      if (panes) mark(panes);
    }
    const root = document.documentElement;
    const hide = wanted && !!panes;
    const changed = root.classList.contains('mail-focus-on') !== hide;
    root.classList.toggle('mail-focus-on', hide);
    if (panes) {
      if (hide) {
        fillReader();
      } else {
        panes.reader.removeAttribute(FILL);
        panes.reader.removeAttribute(LEFT);
      }
    }
    placeHandle();
    placeButton();
    // Let Gmail lay the email out again for its new width.
    if (changed) window.dispatchEvent(new Event('resize'));
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  async function start() {
    try {
      const { listHidden = false } = await chrome.storage.local.get('listHidden');
      wanted = listHidden;
    } catch (err) {
      console.error('Mail Focus: could not read the setting', err);
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.listHidden) {
        wanted = !!changes.listHidden.newValue;
        schedule();
      }
    });
    // Our own changes to the panes and the handle don't count, or every pass
    // would call for the next one.
    const ours = (el) => el === handle || el === button || el === document.documentElement ||
      (el.nodeType === 1 && el.hasAttribute(MARK));
    new MutationObserver((records) => {
      if (records.some((r) => !ours(r.target))) schedule();
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
    window.addEventListener('resize', schedule);
    schedule();
  }

  start();
})();
