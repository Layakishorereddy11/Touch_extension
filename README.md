# LinkedIn Touch Highlighter

Marks LinkedIn profiles you've already visited or clicked ("touched") across company and people sections. Runs only on linkedin.com.

## Install

1. Open Chrome and go to `chrome://extensions/`.
2. Toggle on Developer mode (top right).
3. Click "Load unpacked" and select this folder: `Touch_extension`.

## How it works

- Any LinkedIn profile you visit (URL contains `/in/…`) is stored locally.
- Profile links on list pages (company people pages, search results, etc.) are highlighted and receive a "Touched" badge if you've seen them before.
- Data is stored in extension storage (`chrome.storage.local`).

## Options page

- View count of touched profiles
- Export/Import your touched list as JSON
- Clear all data

Open via the extension's options in `chrome://extensions/`.

## Notes

- Only runs on `https://www.linkedin.com/*`.
- No data leaves your browser. 