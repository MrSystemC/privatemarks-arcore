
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
let stream = null;
let watchId = null;
let currentPosition = null;
let marker = null;

function show(id, data) {
  const el = $(id);
  el.classList.remove('hidden');
  el.textContent = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
}

function hide(id) {
  $(id).classList.add('hidden');
}

async function request(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch { body = text; }
  if (!res.ok) throw new Error(typeof body === 'string' ? body : JSON.stringify(body, null, 2));
  return body;
}

function markerClass(type) {
  if (type === 'CHEST') return 'chest';
  if (type === 'ARROW') return 'arrow';
  if (type === 'TEXT') return 'text-pin';
  if (type === 'SERVICE_POINT') return 'service-point';
  return 'red-dot';
}

function setOverlayPosition(screenX, screenY) {
  const safeX = Math.min(0.95, Math.max(0.05, Number(screenX ?? 0.5)));
  const safeY = Math.min(0.92, Math.max(0.08, Number(screenY ?? 0.5)));
  $('viewerOverlay').style.left = `${safeX * 100}%`;
  $('viewerOverlay').style.top = `${safeY * 100}%`;
}

function toRadians(value) { return value * Math.PI / 180; }

function distanceMeters(aLat, aLon, bLat, bLon) {
  const earthRadius = 6371000;
  const dLat = toRadians(bLat - aLat);
  const dLon = toRadians(bLon - aLon);
  const lat1 = toRadians(aLat);
  const lat2 = toRadians(bLat);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function updateDistance() {
  if (!marker || marker.latitude == null || marker.longitude == null || !currentPosition) return;
  const distance = distanceMeters(
    currentPosition.coords.latitude,
    currentPosition.coords.longitude,
    Number(marker.latitude),
    Number(marker.longitude)
  );
  $('viewerDistanceBox').classList.remove('hidden');
  $('viewerDistanceBox').textContent = `До GPS-точки метки: ${Math.round(distance)} м. Точность GPS телефона: примерно ${Math.round(currentPosition.coords.accuracy)} м.`;
}

function startGpsWatch() {
  if (!navigator.geolocation || watchId !== null) return;
  watchId = navigator.geolocation.watchPosition(
    (pos) => { currentPosition = pos; updateDistance(); },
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

function renderMarker(nextMarker) {
  marker = nextMarker;
  $('viewerMarker').className = `ar-marker ${markerClass(marker.markerType)}`;
  $('viewerMarker').textContent = marker.markerType === 'TEXT' ? 'TXT' : '';
  $('viewerTitle').textContent = marker.title || 'Метка';
  $('viewerDescription').textContent = marker.description || 'Описание не указано';
  $('viewerCodeText').textContent = `Код: ${marker.shareCode}`;
  setOverlayPosition(marker.screenX ?? 0.5, marker.screenY ?? 0.5);
  $('viewerOverlay').classList.remove('hidden');
  updateDistance();
}

async function resolveMarker() {
  const code = $('viewerCode').value.trim().toUpperCase();
  if (!code) throw new Error('Введи код доступа.');
  const data = await request(`/markers/by-code/${encodeURIComponent(code)}`);
  renderMarker(data.marker);
  show('viewerBox', data);
}

$('viewerResolveBtn').onclick = async () => {
  try { await resolveMarker(); }
  catch (e) { show('viewerBox', `Ошибка поиска: ${e.message}`); }
};

$('viewerCameraBtn').onclick = async () => {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Браузер не поддерживает getUserMedia.');
    }
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    $('viewerVideo').srcObject = stream;
    $('viewerCameraStage').classList.add('active');
    $('viewerPlaceholder').classList.add('hidden');
    startGpsWatch();
    if ($('viewerCode').value.trim()) await resolveMarker();
    show('viewerBox', 'Камера открыта. Если код найден, метка показана поверх изображения.');
  } catch (e) {
    show('viewerBox', `Ошибка камеры: ${e.message}`);
  }
};

$('viewerFoundBtn').onclick = async () => {
  try {
    if (!marker) throw new Error('Сначала найди метку по коду.');
    const data = await request(`/markers/${marker.id}/resolve-log`, {
      method: 'POST',
      body: JSON.stringify({
        latitude: currentPosition?.coords?.latitude,
        longitude: currentPosition?.coords?.longitude,
        success: true
      })
    });
    show('viewerBox', data);
  } catch (e) { show('viewerBox', `Ошибка фиксации: ${e.message}`); }
};

$('viewerStopBtn').onclick = () => {
  if (stream) {
    for (const track of stream.getTracks()) track.stop();
    stream = null;
  }
  $('viewerVideo').srcObject = null;
  $('viewerCameraStage').classList.remove('active');
  $('viewerPlaceholder').classList.remove('hidden');
  $('viewerOverlay').classList.add('hidden');
  stopGpsWatch();
  hide('viewerDistanceBox');
  show('viewerBox', 'Камера закрыта.');
};

const params = new URLSearchParams(location.search);
const codeFromUrl = params.get('code') || params.get('shareCode');
if (codeFromUrl) {
  $('viewerCode').value = codeFromUrl.toUpperCase();
  resolveMarker().catch((e) => show('viewerBox', `Ошибка автопоиска: ${e.message}`));
}

const installBtn = document.getElementById('installPwaBtn');
if (installBtn) installBtn.onclick = installPwa;
