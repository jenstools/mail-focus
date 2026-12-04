<div align="center">

<img src="icons/icon-128.png" width="96" height="96" alt="Mail Focus icon">

# Mail Focus

**Hide the Gmail inbox list. Read the email.**

A Chrome extension for Gmail's split view: one click folds away the inbox list next to an open email, so the message gets the full width.

![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Version](https://img.shields.io/badge/version-1.0.0-0b57d0)
![Permissions](https://img.shields.io/badge/permissions-storage%20only-188038)
![Dependencies](https://img.shields.io/badge/dependencies-none-5f6368)

<img src="docs/before-after.svg" width="820" alt="Gmail's split view before and with Mail Focus: the inbox list is gone and the email fills the width">

</div>

## What it does

- **Hides the inbox list** while an email is open in Gmail's split view (reading pane on the right), along with the drag bar between the panes.
- **Gives the email the full width.** Gmail lays the message out again for the new space.
- **Remembers the setting.** With it on, every email you open gets the full width. The list comes back on its own when no email is open.
- **Stays out of the way.** No account, no network requests, nothing read from your mail. The only thing stored is whether the list is hidden.

## Three ways to switch

| | Where | How |
|---|---|---|
| 🔘 | **Gmail's toolbar** | The pane button right after the ⋮ menu. It turns blue while the list is hidden. |
| ⌨️ | **Keyboard** | <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>L</kbd>. Change it at `chrome://extensions/shortcuts`. |
| 🧩 | **Chrome's toolbar** | Click the Mail Focus icon. |

There is also a small `‹` handle on the left edge of the open email. Gmail's <kbd>j</kbd> / <kbd>k</kbd> keys still move to the next and previous conversation while the list is hidden.

## Install

1. Clone this repo, or download it as a ZIP and unpack it.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and pick the folder.
4. Reload your Gmail tab.

Gmail needs the reading pane on: **Settings → Inbox → Reading pane → Right of inbox**.

After changing the code, click the reload arrow on the extension's card and reload the Gmail tab.

## How it works

Gmail's class names are generated and change, so the panes are found by shape, not by name: the pane holding the conversation rows and the pane holding the open email's subject, side by side under one parent. A list above the email (horizontal split) is left alone.

| File | Job |
|---|---|
| `manifest.json` | Manifest V3; runs on `mail.google.com` only; `storage` is the one permission |
| `content.js` | Finds the panes, adds the toolbar button and the handle, follows the setting |
| `focus.css` | Hides the list and lets the email fill the room |
| `service-worker.js` | Flips the setting when the Chrome toolbar icon or the shortcut is used |
| `make-icons.py` | Redraws the icons (`python3 make-icons.py`) |

Two things about Gmail worth knowing before changing anything:

- Gmail lays an invisible layer over its whole toolbar. Anything added there has to be raised above it, or clicks never arrive.
- Gmail refuses HTML strings (Trusted Types), so the button's icon is built node by node.

If Gmail changes how rows or the subject are marked up, the two selectors at the top of `content.js` are the place to look.

## Test

`test/e2e.mjs` loads the extension in Chromium against `test/mock.html`, a stand-in for the split view in three layouts (flex, float, absolute), with a toolbar that swallows clicks the way Gmail's does. It needs [`playwright-core`](https://www.npmjs.com/package/playwright-core); point `PLAYWRIGHT_FROM` at any `package.json` that has it installed:

```sh
PLAYWRIGHT_FROM=/path/to/project/package.json node test/e2e.mjs
```

## Privacy

Mail Focus makes no network requests and collects nothing. It looks at the page's layout to find the two panes; it does not read senders, subjects or message text. The one value it stores, locally in Chrome, is whether the list is hidden.
