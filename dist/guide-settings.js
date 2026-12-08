(() => {
  'use strict';
  if (location.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(location.hostname)) return;
  const $ = selector => document.querySelector(selector);
  const open = $('#guide-settings-open');
  const dialog = $('#guide-settings');
  const form = $('#guide-settings-form');
  const key = $('#guide-shared-key');
  const save = $('#guide-settings-save');
  const status = $('#guide-config-status');
  const shareLink = $('#guide-invite-link');
  open.hidden = false;

  async function settingsRequest(options) {
    const response = await fetch('/api/guide-settings', options);
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('请重新启动最新版预览服务，再打开共用设置。');
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '无法打开共用设置。');
    return result;
  }

  open.addEventListener('click', async () => {
    save.disabled = key.disabled = true;
    status.textContent = '正在读取共用设置…';
    $('#guide-invite').hidden = true;
    dialog.showModal();
    try {
      const data = await settingsRequest();
      save.disabled = key.disabled = data.environmentOverride;
      key.placeholder = data.configured ? '已配置，填写新密钥可更换' : '粘贴从 DeepSeek 获取的密钥';
      status.textContent = data.environmentOverride
        ? '当前使用启动环境中的密钥。'
        : data.configured ? '主机已配置共用密钥。' : '保存后，组员可使用同一把密钥。';
      shareLink.value = data.shareUrl;
      $('#guide-invite').hidden = !data.shareUrl;
    } catch (error) {
      status.textContent = error.message;
    }
  });
  $('#guide-settings-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { key.value = ''; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    save.disabled = key.disabled = true;
    const apiKey = key.value.trim();
    key.value = '';
    status.textContent = '正在保存…';
    try {
      await settingsRequest({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey })
      });
      key.placeholder = '已配置，填写新密钥可更换';
      status.textContent = '共用密钥已保存，可以直接提问。';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      save.disabled = key.disabled = false;
    }
  });
  $('#guide-invite-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareLink.value);
      status.textContent = '共享链接已复制。';
    } catch {
      shareLink.focus();
      shareLink.select();
      status.textContent = '共享链接已选中，可以按 Ctrl+C 复制。';
    }
  });
})();
