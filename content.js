document.addEventListener("mouseup", async (event) => {
  const text = window.getSelection().toString().trim();

  if (!/^[a-zA-Z]+$/.test(text)) return;

  const res = await chrome.runtime.sendMessage({ word: text });
  if (!res) return;

  showPopup(event.pageX, event.pageY, text, res);
});

function showPopup(x, y, word, data) {
  removePopup();

  const div = document.createElement("div");
  div.id = "yb-dict-popup";

  div.innerHTML = `
    <div class="word">${word}</div>
    <div class="phonetic">${data.phonetic || ""}</div>
    <div class="meaning">
      ${data.pos ? `<span class="pos">${data.pos}</span> ` : ""}
      ${data.meaning}
    </div>
  `;

  div.style.left = x + 10 + "px";
  div.style.top = y + 10 + "px";

  document.body.appendChild(div);

  document.addEventListener("mousedown", removePopup, { once: true });
}

function removePopup() {
  const el = document.getElementById("yb-dict-popup");
  if (el) el.remove();
}