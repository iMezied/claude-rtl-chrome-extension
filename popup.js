const STORAGE_KEY = "claudeRtlEnabled";
const toggle = document.getElementById("toggle");
const status = document.getElementById("status");

function render(enabled) {
  toggle.checked = enabled;
  status.textContent = enabled
    ? "Active on claude.ai tabs."
    : "Disabled — Claude renders normally.";
}

chrome.storage.sync.get({ [STORAGE_KEY]: true }, (result) => {
  render(result[STORAGE_KEY] !== false);
});

toggle.addEventListener("change", () => {
  const next = toggle.checked;
  chrome.storage.sync.set({ [STORAGE_KEY]: next }, () => {
    render(next);
  });
});
