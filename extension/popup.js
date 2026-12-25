(async () => {
  const open = document.querySelector('#open');
  document.querySelector('#journal').onclick = () => chrome.tabs.create({url:chrome.runtime.getURL('journal.html')});
  const help = document.querySelector('#help');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const status = await chrome.tabs.sendMessage(tab.id, { type: 'shiju:status' });
    if (!status?.ready) throw new Error('not ready');
    document.querySelector('#counts').textContent = '当前对话 ' + status.count + ' 条 · 全部 ' + status.total + ' 条';
    open.onclick = async () => {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'shiju:open' });
        window.close();
      } catch { help.textContent = '请先刷新 ChatGPT 页面后再试。'; }
    };
  } catch {
    help.textContent = '请在 ChatGPT 网页版的对话中选中文字。如果已经打开了对话，请先刷新网页。';
    open.textContent = '前往 ChatGPT 网页版';
    open.onclick = () => chrome.tabs.create({ url: 'https://chatgpt.com/' });
  }
  open.disabled = false;
})();
