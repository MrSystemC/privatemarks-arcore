
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  const btn = document.getElementById('installPwaBtn');
  if (btn) btn.classList.remove('hidden');
});

async function installPwa() {
  if (!deferredInstallPrompt) {
    alert('Если кнопка установки не появилась, открой меню браузера и выбери "Установить приложение" или "Добавить на главный экран".');
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
}

const $ = (id) => document.getElementById(id);
let token = localStorage.getItem('pm_token') || '';
let lastResolvedMarkerId = '';
let lastResolvedMarker = null;
let cameraStream = null;
let watchId = null;
let currentPosition = null;
let placingMode = false;
let lastShareUrl = '';

function buildViewerUrl(code, baseUrl = window.location.origin) {
  return `${baseUrl.replace(/\/$/, '')}/viewer?code=${encodeURIComponent(code)}`;
}

async function renderShareLinks(code) {
  const shareBox = $('shareBox');
  const viewerUrl = buildViewerUrl(code);
  lastShareUrl = viewerUrl;
  $('viewerUrl').value = viewerUrl;
  shareBox.classList.remove('hidden');

  try {
    const info = await request('/network-info');
    const lines = [];
    lines.push('Ссылка на этом устройстве:');
    lines.push(viewerUrl);
    if (info.lanViewerUrls && info.lanViewerUrls.length) {
      lines.push('');
      lines.push('Возможные ссылки для второго устройства в той же Wi-Fi сети:');
      for (const url of info.lanViewerUrls) lines.push(buildViewerUrl(code, url.replace(/\/viewer$/, '')));
      lines.push('');
      lines.push('Если камера на втором устройстве не открывается по HTTP, нужен HTTPS-туннель или нативное Android-приложение.');
    }
    show('networkBox', lines.join('\n'));
  } catch (e) {
    show('networkBox', `Не удалось получить LAN-адреса: ${e.message}`);
  }
}


function show(id, data) {
  const el = $(id);
  el.classList.remove('hidden');
  el.textContent = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
}

function hide(id) {
  $(id).classList.add('hidden');
}

function setToken(nextToken) {
  token = nextToken;
  localStorage.setItem('pm_token', token);
  $('tokenView').textContent = token || 'нет';
}

async function request(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  if (token) headers.authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch { body = text; }
  if (!res.ok) throw new Error(typeof body === 'string' ? body : JSON.stringify(body, null, 2));
  return body;
}

function numberOrUndefined(value) {
  if (value === undefined || value === null || String(value).trim() === '') return undefined;
  const n = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n)) throw new Error(`Некорректное число: ${value}`);
  return n;
}

function markerClass(type) {
  if (type === 'CHEST') return 'chest';
  if (type === 'ARROW') return 'arrow';
  if (type === 'TEXT') return 'text-pin';
  if (type === 'SERVICE_POINT') return 'service-point';
  return 'red-dot';
}

function markerShortName(type) {
  if (type === 'CHEST') return 'Сундучок';
  if (type === 'ARROW') return 'Стрелка';
  if (type === 'TEXT') return 'Текст';
  if (type === 'SERVICE_POINT') return 'Сервис';
  return 'Точка';
}

function setOverlayPosition(screenX, screenY) {
  const safeX = Math.min(0.95, Math.max(0.05, Number(screenX ?? 0.5)));
  const safeY = Math.min(0.92, Math.max(0.08, Number(screenY ?? 0.5)));
  const overlay = $('arOverlay');
  overlay.style.left = `${safeX * 100}%`;
  overlay.style.top = `${safeY * 100}%`;
}

function setPinFields(screenX, screenY) {
  const safeX = Math.min(0.95, Math.max(0.05, Number(screenX ?? 0.5)));
  const safeY = Math.min(0.92, Math.max(0.08, Number(screenY ?? 0.5)));
  $('screenX').value = safeX.toFixed(4);
  $('screenY').value = safeY.toFixed(4);
  setOverlayPosition(safeX, safeY);
}

function renderMarkerOverlay(marker) {
  lastResolvedMarker = marker;
  const overlay = $('arOverlay');
  const markerEl = $('arMarker');

  markerEl.className = `ar-marker ${markerClass(marker.markerType)}`;
  markerEl.textContent = marker.markerType === 'TEXT' ? 'TXT' : marker.markerType === 'CHEST' ? '' : '';

  $('arTitle').textContent = marker.title || markerShortName(marker.markerType);
  $('arDescription').textContent = marker.description || 'Описание не указано';
  $('arCode').textContent = `Код: ${marker.shareCode}`;

  setOverlayPosition(marker.screenX ?? $('screenX').value ?? 0.5, marker.screenY ?? $('screenY').value ?? 0.5);
  overlay.classList.remove('hidden');
  updateDistanceView();
}

function toRadians(value) {
  return value * Math.PI / 180;
}

function distanceMeters(aLat, aLon, bLat, bLon) {
  const earthRadius = 6371000;
  const dLat = toRadians(bLat - aLat);
  const dLon = toRadians(bLon - aLon);
  const lat1 = toRadians(aLat);
  const lat2 = toRadians(bLat);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function updateDistanceView() {
  if (!lastResolvedMarker || lastResolvedMarker.latitude == null || lastResolvedMarker.longitude == null || !currentPosition) {
    return;
  }

  const distance = distanceMeters(
    currentPosition.coords.latitude,
    currentPosition.coords.longitude,
    Number(lastResolvedMarker.latitude),
    Number(lastResolvedMarker.longitude)
  );

  const accuracy = currentPosition.coords.accuracy;
  $('distanceBox').classList.remove('hidden');
  $('distanceBox').textContent = `До GPS-точки метки: ${Math.round(distance)} м. Точность GPS телефона: примерно ${Math.round(accuracy)} м.`;
}

function startGpsWatch() {
  if (!navigator.geolocation || watchId !== null) return;
  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      currentPosition = pos;
      updateDistanceView();
    },
    () => {},
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 }
  );
}

function stopGpsWatch() {
  if (watchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
}

$('healthBtn').onclick = async () => {
  try { show('createdBox', await request('/health')); }
  catch (e) { show('createdBox', `Ошибка: ${e.message}`); }
};

$('loginBtn').onclick = async () => {
  try {
    const data = await request('/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ email: $('email').value.trim(), name: $('name').value.trim() })
    });
    setToken(data.token);
    show('createdBox', data);
  } catch (e) { show('createdBox', `Ошибка входа: ${e.message}`); }
};

$('geoBtn').onclick = () => {
  if (!navigator.geolocation) return show('createdBox', 'Геолокация не поддерживается этим браузером.');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      currentPosition = pos;
      $('latitude').value = String(pos.coords.latitude);
      $('longitude').value = String(pos.coords.longitude);
      show('createdBox', { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy });
    },
    (err) => show('createdBox', `Ошибка GPS: ${err.message}`),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
};

$('createBtn').onclick = async () => {
  try {
    const body = {
      title: $('title').value.trim(),
      description: $('description').value.trim(),
      anchorProvider: 'LOCAL_TEST',
      cloudAnchorId: `local-test-${Date.now()}`,
      markerType: $('markerType').value,
      latitude: numberOrUndefined($('latitude').value),
      longitude: numberOrUndefined($('longitude').value),
      screenX: numberOrUndefined($('screenX').value),
      screenY: numberOrUndefined($('screenY').value)
    };
    if (body.latitude === undefined) delete body.latitude;
    if (body.longitude === undefined) delete body.longitude;
    if (body.screenX === undefined) delete body.screenX;
    if (body.screenY === undefined) delete body.screenY;
    const data = await request('/markers', { method: 'POST', body: JSON.stringify(body) });
    $('shareCode').value = data.shareCode;
    lastResolvedMarkerId = data.marker.id;
    renderMarkerOverlay(data.marker);
    await renderShareLinks(data.shareCode);
    show('createdBox', data);
  } catch (e) { show('createdBox', `Ошибка создания: ${e.message}`); }
};

$('resolveBtn').onclick = async () => {
  try {
    const code = $('shareCode').value.trim().toUpperCase();
    const data = await request(`/markers/by-code/${encodeURIComponent(code)}`);
    lastResolvedMarkerId = data.marker.id;
    renderMarkerOverlay(data.marker);
    show('resolvedBox', data);
  } catch (e) { show('resolvedBox', `Ошибка поиска: ${e.message}`); }
};

$('logBtn').onclick = async () => {
  try {
    if (!lastResolvedMarkerId) throw new Error('Сначала найди метку по коду.');
    const data = await request(`/markers/${lastResolvedMarkerId}/resolve-log`, {
      method: 'POST',
      body: JSON.stringify({
        latitude: numberOrUndefined($('latitude').value),
        longitude: numberOrUndefined($('longitude').value),
        success: $('resolveSuccess').value === 'true'
      })
    });
    show('resolvedBox', data);
  } catch (e) { show('resolvedBox', `Ошибка log: ${e.message}`); }
};

$('copyViewerUrlBtn').onclick = async () => {
  try {
    if (!lastShareUrl) throw new Error('Сначала создай метку.');
    await navigator.clipboard.writeText(lastShareUrl);
    show('networkBox', `Ссылка скопирована:\n${lastShareUrl}`);
  } catch (e) {
    show('networkBox', `Не удалось скопировать автоматически. Скопируй вручную:\n${lastShareUrl || e.message}`);
  }
};

$('openViewerBtn').onclick = () => {
  if (!lastShareUrl) return show('networkBox', 'Сначала создай метку.');
  window.open(lastShareUrl, '_blank');
};

$('listBtn').onclick = async () => {
  try { show('listBox', await request('/markers/me')); }
  catch (e) { show('listBox', `Ошибка списка: ${e.message}`); }
};

$('centerPinBtn').onclick = () => {
  setPinFields(0.5, 0.5);
  $('arOverlay').classList.remove('hidden');
  show('createdBox', 'Позиция метки установлена в центр экрана: X=0.5, Y=0.5');
};

$('cameraBtn').onclick = async () => {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Браузер не поддерживает getUserMedia.');
    }

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });

    $('cameraVideo').srcObject = cameraStream;
    $('cameraStage').classList.add('active');
    $('cameraPlaceholder').classList.add('hidden');
    startGpsWatch();
    show('cameraBox', 'Камера открыта. Нажми "Режим размещения" и коснись нужной точки либо введи код и нажми "Найти код и показать".');
  } catch (e) {
    show('cameraBox', `Ошибка камеры: ${e.message}`);
  }
};

$('cameraPlaceBtn').onclick = () => {
  placingMode = !placingMode;
  $('cameraPlaceBtn').textContent = placingMode ? 'Размещение включено' : 'Режим размещения';
  $('tapHint').classList.toggle('hidden', !placingMode);
  show('cameraBox', placingMode ? 'Режим размещения включен. Коснись нужной точки на видео.' : 'Режим размещения выключен.');
};

$('cameraStage').addEventListener('click', (event) => {
  if (!placingMode) return;
  const rect = $('cameraStage').getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  setPinFields(x, y);
  $('arOverlay').classList.remove('hidden');
  $('arTitle').textContent = $('title').value.trim() || 'Новая метка';
  $('arDescription').textContent = $('description').value.trim() || 'Описание не указано';
  $('arCode').textContent = 'Код появится после создания';
  $('arMarker').className = `ar-marker ${markerClass($('markerType').value)}`;
  $('arMarker').textContent = $('markerType').value === 'TEXT' ? 'TXT' : '';
  show('cameraBox', `Позиция сохранена: X=${$('screenX').value}, Y=${$('screenY').value}. Теперь нажми "Создать метку".`);
});

$('cameraResolveBtn').onclick = async () => {
  try {
    const code = $('shareCode').value.trim().toUpperCase();
    if (!code) throw new Error('Введи код доступа.');
    const data = await request(`/markers/by-code/${encodeURIComponent(code)}`);
    lastResolvedMarkerId = data.marker.id;
    renderMarkerOverlay(data.marker);
    show('cameraBox', data);
  } catch (e) { show('cameraBox', `Ошибка поиска для камеры: ${e.message}`); }
};

$('cameraLogBtn').onclick = async () => {
  try {
    if (!lastResolvedMarkerId) throw new Error('Сначала найди метку по коду.');
    const lat = currentPosition?.coords?.latitude ?? numberOrUndefined($('latitude').value);
    const lon = currentPosition?.coords?.longitude ?? numberOrUndefined($('longitude').value);
    const data = await request(`/markers/${lastResolvedMarkerId}/resolve-log`, {
      method: 'POST',
      body: JSON.stringify({ latitude: lat, longitude: lon, success: true })
    });
    show('cameraBox', data);
  } catch (e) { show('cameraBox', `Ошибка отметки найденной метки: ${e.message}`); }
};

$('cameraStopBtn').onclick = () => {
  if (cameraStream) {
    for (const track of cameraStream.getTracks()) track.stop();
    cameraStream = null;
  }
  $('cameraVideo').srcObject = null;
  $('cameraStage').classList.remove('active');
  $('cameraPlaceholder').classList.remove('hidden');
  $('arOverlay').classList.add('hidden');
  $('tapHint').classList.add('hidden');
  placingMode = false;
  $('cameraPlaceBtn').textContent = 'Режим размещения';
  stopGpsWatch();
  hide('distanceBox');
  show('cameraBox', 'Камера закрыта.');
};

setToken(token);

setPinFields(numberOrUndefined($('screenX').value) ?? 0.5, numberOrUndefined($('screenY').value) ?? 0.5);

const installBtn = document.getElementById('installPwaBtn');
if (installBtn) installBtn.onclick = installPwa;
