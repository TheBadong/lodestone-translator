"use strict";

function getItemName(heading) {
  const copy = heading?.cloneNode(true);
  copy?.querySelectorAll(".sys_hq_element").forEach((element) => element.remove());
  return copy?.textContent.trim();
}
