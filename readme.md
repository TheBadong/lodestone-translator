# Lodestone Translator

A Firefox extension that displays the French item name below the English name
on the Lodestone, and the English name below the French name. It supports the
English (UK), English (US), and French item detail pages.
Click either item name to copy it without the high-quality icon. A brief
message confirms a successful copy; errors remain visible.

## Install temporarily in Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Select **Load Temporary Add-on**, then choose `manifest.json` from this folder.
3. Visit a Lodestone item detail page, for example
   https://fr.finalfantasyxiv.com/lodestone/playguide/db/item/cf6f923c9ee/.

Temporary add-ons are removed when Firefox closes. Reload the add-on in
`about:debugging` after changing its files.

The extension requests the corresponding item page from the other language's
Lodestone site, without sending cookies. If the request fails or the item
heading is unavailable, an error is logged to the browser console.
Clipboard access is used only when you click an item name.

## Tests

Run `node --test` with a recent version of Node.js. No dependencies are needed.
