"use strict";

const extensionApi = globalThis.browser ?? globalThis.chrome;

extensionApi.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "get-alternate-item-name") {
    return undefined;
  }

  getAlternateItemPage(message).then(
    (html) => sendResponse({ ok: true, html }),
    (error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
  );
  return true;
});

async function getAlternateItemPage({ itemId, language }) {
  if (typeof itemId !== "string" || !/^[a-z0-9]+$/i.test(itemId) ||
      (language !== "en" && language !== "fr")) {
    throw new Error("Invalid alternate item request");
  }

  const host = language === "en" ? "eu" : "fr";
  const url = `https://${host}.finalfantasyxiv.com/lodestone/playguide/db/item/${itemId}/`;
  const response = await fetch(url, { credentials: "omit", redirect: "error" });
  if (!response.ok) {
    throw new Error(`Lodestone request failed: HTTP ${response.status}`);
  }

  return response.text();
}
