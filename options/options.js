(function () {
  const STORAGE_KEY = "le_touched_profiles";

  const countEl = document.getElementById("count");
  const exportBtn = document.getElementById("exportBtn");
  const importInput = document.getElementById("importInput");
  const clearCacheBtn = document.getElementById("clearCacheBtn");
  const clearBtn = document.getElementById("clearBtn");

  async function loadTouched() {
    const { [STORAGE_KEY]: data } = await chrome.storage.local.get(STORAGE_KEY);
    return data && typeof data === "object" ? data : {};
  }

  async function saveTouched(touched) {
    await chrome.storage.local.set({ [STORAGE_KEY]: touched });
  }

  async function refreshCount() {
    const touched = await loadTouched();
    countEl.textContent = Object.keys(touched).length.toString();
  }

  function download(filename, text) {
    const element = document.createElement('a');
    element.setAttribute('href', 'data:application/json;charset=utf-8,' + encodeURIComponent(text));
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  }

  exportBtn.addEventListener('click', async () => {
    const touched = await loadTouched();
    const json = JSON.stringify(touched, null, 2);
    download('linkedin-touched-profiles.json', json);
  });

  importInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object') throw new Error('Invalid JSON');
      await saveTouched(data);
      await refreshCount();
      alert('Import successful');
    } catch (err) {
      console.error(err);
      alert('Failed to import: ' + (err && err.message ? err.message : 'Unknown error'));
    } finally {
      importInput.value = '';
    }
  });

  clearCacheBtn.addEventListener('click', async () => {
    try {
      const tabs = await chrome.tabs.query({ url: 'https://www.linkedin.com/*' });
      await Promise.all(
        tabs.map(tab =>
          tab.id ? chrome.tabs.sendMessage(tab.id, { type: 'invalidateCache' }).catch(() => {}) : Promise.resolve()
        )
      );
      alert('Cache invalidated in open LinkedIn tabs.');
    } catch (err) {
      console.error(err);
      alert('Failed to clear cache. Ensure a LinkedIn tab is open.');
    }
  });

  clearBtn.addEventListener('click', async () => {
    const confirmed = confirm('Are you sure you want to clear all touched profiles?');
    if (!confirmed) return;
    await saveTouched({});
    await refreshCount();
  });

  refreshCount();
})(); 