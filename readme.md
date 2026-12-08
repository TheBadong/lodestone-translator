# Lodestone Translator

A Firefox and Chrome extension that displays the French item name below the English name
on the Lodestone, and the English name below the French name. It supports the
English (UK), English (US), and French item detail pages.
Click either item name to copy it without the high-quality icon. A brief
message confirms a successful copy; errors remain visible.

## Install for development

The extension requires Firefox 140 or newer, or Chrome 121 or newer.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Select **Load Temporary Add-on**, then choose `manifest.json` from this folder.
3. Visit a Lodestone item detail page, for example
   https://fr.finalfantasyxiv.com/lodestone/playguide/db/item/cf6f923c9ee/.

Temporary add-ons are removed when Firefox closes.

### Chrome

1. Open `chrome://extensions` and enable **Developer mode**.
2. Select **Load unpacked** and choose this folder.
3. Visit a Lodestone item detail page.

Reload the extension after changing its files, then refresh the item page.

## Privacy

The extension requests the corresponding item page from the other language's
Lodestone site, without sending cookies. This request reveals the current item
ID to that Lodestone site. No data is sent to a separate extension service.
If the request fails or the item heading is unavailable, an error is logged to
the browser console.
Clipboard access is used only when you click an item name.

## Build

Run `python3 scripts/build.py` to create browser-specific ZIPs in `dist/`.
Each archive contains a manifest at its root. The Chrome ZIP can be submitted
to the Chrome Web Store or unpacked and loaded as above. The Firefox ZIP can
be submitted to Mozilla for signing; an unsigned build can only be loaded
temporarily in standard Firefox.

Run `node --test` and `python3 -m unittest discover -s test -p 'test_*.py'`
to check the extension and packaging.

## Publish a GitHub release

Publishing is manual and requires Python 3, Git, and an authenticated `gh`
with access to the repository. Set the version in `manifest.json`, commit
the changes, and create and push a matching tag such as `v1.0.0`. With that
tag on the current commit and a clean working tree, run:

```sh
./scripts/release.sh v1.0.0
```

The script verifies the local and GitHub tags point to the current commit,
builds both ZIPs, and uploads them to one GitHub release with generated notes.
It does not sign the Firefox extension or publish either browser-store listing.
