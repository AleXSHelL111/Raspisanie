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
  const code = params.get('code');
  if (code && code.length <= 4096) returnParams.set('code', code);
  if (params.has('error')) returnParams.set('error', '1');
  if (state.startsWith('tg_web_')) {
    location.replace('/#telegram-return?' + returnParams);
    return;
  }
  const website = new URL('/', location.origin).href;
  const androidReturn = state.startsWith('tg_app_') && /Android/i.test(navigator.userAgent);
  const returnLinks = document.getElementById('returnLinks');
  if (androidReturn && returnLinks) {
    document.getElementById('returnToApp').href = 'intent://' + location.host + '/telegram-return/?' + returnParams +
      '#Intent;scheme=https;package=com.alexshell.raspisanie;S.browser_fallback_url=' + encodeURIComponent(website) + ';end';
    returnLinks.hidden = false;
    statusElement.textContent = 'Вернитесь в КГМУ, чтобы завершить вход.';
  }

  const request = new AbortController();
  const timer = setTimeout(() => request.abort(), 12000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'telegramCallback', state, code: returnParams.get('code'), error: params.has('error') }),
      signal: request.signal,
    });
    if (!response.ok) throw new Error('Invalid response');
    const result = await response.json();
    if (!result.ok || !messages.has(result.status)) throw new Error('Invalid status');
    if (state.startsWith('tg_app_')) {
      if (!androidReturn) location.replace(website);
      return;
    }
    statusElement.textContent = messages.get(result.status);
  } catch {
    if (!androidReturn) statusElement.textContent = 'Не удалось проверить ответ сервера. Вернитесь в КГМУ и попробуйте снова.';
  } finally {
    clearTimeout(timer);
  }
}

finishTelegramReturn();
