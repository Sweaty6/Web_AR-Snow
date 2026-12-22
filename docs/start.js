'use strict';
const pageURL = new URL(location.href);
const lightMode = pageURL.searchParams.get('lite') === '1';
const modelRequest = new AbortController();
const loadingPanel = document.getElementById('loading');

function modelFailed(error) {
  if (loadingPanel.hidden || modelRequest.signal.aborted) return;
  console.error(error);
  modelRequest.abort();
  if (!lightMode) {
    pageURL.searchParams.set('lite', '1');
    location.replace(pageURL);
    return;
  }
  pageURL.searchParams.delete('lite');
  const retry = document.createElement('a');
  retry.href = pageURL;
  retry.className = 'primary';
  retry.textContent = 'Повторить загрузку';
  loadingPanel.replaceChildren('Не удалось загрузить 3D-модель.', retry);
}

// Cover script download, shader compilation and model transfer.
window.addEventListener('error', event => {
  if (event.target instanceof HTMLScriptElement || event.error) {
    modelFailed(event.error || 'Ошибка загрузки скрипта');
  }
}, true);
setTimeout(() => modelFailed('Истекло время загрузки модели'), 20000);
