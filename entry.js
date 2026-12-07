'use strict';
(function () {
  const rawStatus = 'https://raw.githubusercontent.com/Futianlin/brainrvi-beta-entry/site/status.json';
  let generation = 0;
  let redirectTimer;
  let retryTimer;
  let retries = 0;
  function target(value) {
    if (!value || value.schema !== 'brainrvi.public-entry.v1' || value.state !== 'READY') return null;
    try {
      const url = new URL(value.url);
      if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash ||
          url.pathname !== '/' || !/^[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com$/.test(url.hostname)) return null;
      return url.href;
    } catch { return null; }
  }
  // Export only the data validator for offline checks. Loading this file in Node never contacts a service.
  if (typeof module !== 'undefined' && module.exports) { module.exports = { target }; return; }
  const message = document.getElementById('message');
  const detail = document.getElementById('detail');
  const open = document.getElementById('open');
  const spinner = document.querySelector('.spinner');
  async function check() {
    const mine = ++generation;
    clearTimeout(redirectTimer);
    clearTimeout(retryTimer);
    let waiting = false;
    open.hidden = true;
    open.removeAttribute('href');
    spinner.hidden = false;
    message.textContent = '正在查找可用的工作台…';
    try {
      const response = await fetch(rawStatus + '?fresh=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('status_unavailable');
      const value = await response.json();
      if (mine !== generation) return;
      const url = target(value);
      if (!url) {
        message.textContent = '服务正在恢复';
        detail.textContent = '主机或网络正在恢复，入口会自动重新检查；这不会启动任务或调用模型。';
        if (retries++ < 12) { waiting = true; retryTimer = setTimeout(check, 15000); }
        else detail.textContent = '恢复时间较长，请稍后点击“重新检查”。这不会启动任务或调用模型。';
        return;
      }
      open.href = url;
      open.hidden = false;
      message.textContent = '入口已就绪';
      detail.textContent = '正在进入 BrainRVI，也可以点击按钮打开。';
      if (!new URLSearchParams(location.search).has('status')) {
        redirectTimer = setTimeout(() => { if (mine === generation) location.replace(url); }, 800);
      }
    } catch {
      if (mine !== generation) return;
      message.textContent = '暂时无法取得入口';
      detail.textContent = '请检查网络后重试。正在运行的任务与账号数据由 BrainRVI 主机保存。';
    } finally { if (mine === generation) spinner.hidden = !waiting; }
  }
  document.getElementById('retry').addEventListener('click', () => { retries = 0; check(); });
  addEventListener('pagehide', () => { generation++; clearTimeout(redirectTimer); clearTimeout(retryTimer); });
  check();
}());
