"use strict";

(() => {
  const match = location.pathname.match(/^\/lodestone\/playguide\/db\/item\/([a-z0-9]+)\/?$/i);
  if (!match) {
    return;
  }

  const heading = document.querySelector("h2.db-view__item__text__name");
  if (!heading || document.getElementById("lodestone-translator-original")) {
    return;
  }

  const isFrenchPage = location.hostname === "fr.finalfantasyxiv.com";
  const language = isFrenchPage ? "en" : "fr";
  const extensionApi = globalThis.browser ?? globalThis.chrome;
  const originalName = getItemName(heading);
  if (!originalName) {
    console.error("Lodestone Translator: item heading is empty");
    return;
  }

  const originalButton = document.createElement("button");
  originalButton.id = "lodestone-translator-original";
  originalButton.append(...heading.childNodes);
  const originalStatus = document.createElement("span");
  setupCopy(originalButton, originalStatus, originalName);
  heading.replaceChildren(originalButton, originalStatus);

  extensionApi.runtime.sendMessage({
    type: "get-alternate-item-name",
    itemId: match[1],
    language
  }).then((response) => {
    if (!response || !response.ok) {
      throw new Error(response?.error || "Invalid alternate item response");
    }
    if (typeof response.html !== "string") {
      throw new Error("Invalid alternate item response");
    }
    const page = new DOMParser().parseFromString(response.html, "text/html");
    const name = getItemName(page.querySelector("h2.db-view__item__text__name"));
    if (!name) {
      throw new Error("Lodestone item heading not found");
    }
    if (!heading.isConnected || document.getElementById("lodestone-translator-name")) {
      return;
    }

    const alternateName = document.createElement("p");
    alternateName.id = "lodestone-translator-name";
    alternateName.className = "lodestone-translator-name";

    const flag = document.createElement("span");
    flag.setAttribute("aria-hidden", "true");
    flag.textContent = language === "en" ? "🇬🇧" : "🇫🇷";
    alternateName.append(flag, document.createTextNode(" "));

    const copyButton = document.createElement("button");
    copyButton.lang = language;
    copyButton.textContent = name;
    alternateName.append(copyButton);

    const status = document.createElement("span");
    setupCopy(copyButton, status, name);
    alternateName.append(status);
    heading.after(alternateName);
  }).catch((error) => {
    console.error("Lodestone Translator: could not load alternate item name", error);
  });

  function setupCopy(copyButton, status, name) {
    copyButton.type = "button";
    copyButton.className = "lodestone-translator-copy";
    copyButton.title = isFrenchPage ? "Copier le nom" : "Copy name";
    status.className = "lodestone-translator-status";
    status.setAttribute("role", "status");

    let statusTimer;
    let copyAttempt = 0;
    copyButton.addEventListener("click", async () => {
      const attempt = ++copyAttempt;
      clearTimeout(statusTimer);
      status.textContent = "";
      try {
        await navigator.clipboard.writeText(name);
        if (attempt === copyAttempt) {
          status.textContent = isFrenchPage ? "Copié !" : "Copied!";
          statusTimer = setTimeout(() => { status.textContent = ""; }, 2000);
        }
      } catch (error) {
        if (attempt === copyAttempt) {
          status.textContent = isFrenchPage ? "Échec de la copie." : "Copy failed.";
        }
        console.error("Lodestone Translator: could not copy item name", error);
      }
    });
  }
})();
