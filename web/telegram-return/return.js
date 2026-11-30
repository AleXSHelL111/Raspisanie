'use strict';

const endpoint = 'https://script.google.com/macros/s/AKfycbwnRxjo9g6W1shjOAQX9FAPcG81kS18Y0xEwoKCKrj6KFQ59noCPPY5CwahH1x45vroXQ/exec';
const statusElement = document.getElementById('status');
const messages = new Map([
  ['ready', 'Telegram подтвердил вход. Вернитесь в КГМУ и нажмите «Продолжить».'],
  ['processing', 'Подтверждение обрабатывается. Вернитесь в КГМУ и нажмите «Продолжить».'],
  ['expired', 'Срок входа истёк. Вернитесь в КГМУ и начните снова.'],
  ['failed', 'Не удалось подтвердить вход. Вернитесь в КГМУ и попробуйте снова.'],
]);

async function finishTelegramReturn() {
  const params = new URLSearchParams(location.search);
  if (location.search || location.hash) history.replaceState(null, '', location.pathname);
  const state = params.get('state');
  if (!/^tg_(?:(?:app|web)_)?[a-f0-9]{32}$/.test(state || '')) {
    statusElement.textContent = messages.get('expired');
    return;
  }
  const returnParams = new URLSearchParams({ state });
  if (state.startsWith('tg_web_')) {
    if (params.has('code')) returnParams.set('code', params.get('code'));
    if (params.has('error')) returnParams.set('error', '1');
    location.replace('/#telegram-return?' + returnParams);
    return;
  }

  const request = new AbortController();
  const timer = setTimeout(() => request.abort(), 25000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'telegramCallback', state, code: params.get('code'), error: params.has('error') }),
      signal: request.signal,
    });
    if (!response.ok) throw new Error('Invalid response');
    const result = await response.json();
    if (!result.ok || !messages.has(result.status)) throw new Error('Invalid status');
    if (state.startsWith('tg_app_')) {
      const website = new URL('/', location.origin).href;
      if (/Android/i.test(navigator.userAgent)) {
        const appLink = 'intent://' + location.host + '/telegram-return/?' + returnParams +
          '#Intent;scheme=https;package=com.alexshell.raspisanie;S.browser_fallback_url=' + encodeURIComponent(website) + ';end';
        setTimeout(() => { if (!document.hidden) location.replace(website); }, 1200);
        location.replace(appLink);
      } else location.replace(website);
      return;
    }
    statusElement.textContent = messages.get(result.status);
  } catch {
    statusElement.textContent = 'Не удалось проверить ответ сервера. Вернитесь в КГМУ и нажмите «Продолжить». Если подтверждение не появилось, начните вход заново.';
  } finally {
    clearTimeout(timer);
  }
}

finishTelegramReturn();
