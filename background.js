"use strict";

browser.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== "get-alternate-item-name") {
    return undefined;
  }

  return getAlternateItemName(message);
});

async function getAlternateItemName({ itemId, language }) {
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

  const html = await response.text();
  const page = new DOMParser().parseFromString(html, "text/html");
  const name = getItemName(page.querySelector("h2.db-view__item__text__name"));
  if (!name) {
    throw new Error("Lodestone item heading not found");
  }

  return name;
}
