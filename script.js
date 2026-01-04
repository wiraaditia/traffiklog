// State Configuration
let marker, map, chart, geofenceCircle;
let trafficLog = []; // Reset data ke 0
let refreshTimer = 60;
let isAppRunning = false;
let updateInterval;

// 1. Initialize Map
function initMap() {
    map = L.map('map', {
        zoomControl: false,
        fadeAnimation: false
    }).setView([-8.7161, 115.2181], 17);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    marker = L.marker([-8.7161, 115.2181], { draggable: true }).addTo(map);

    geofenceCircle = L.circle([-8.7161, 115.2181], {
        radius: 20,
        color: '#00f2fe',
        fillColor: '#00f2fe',
        fillOpacity: 0.1,
        weight: 2,
        dashArray: '5, 10'
    }).addTo(map);

    marker.on('drag', (e) => {
        geofenceCircle.setLatLng(e.target.getLatLng());
    });

    marker.on('dragend', () => {
        if (isAppRunning) {
            fetchTrafficData();
            resetTimer();
        }
    });

    setTimeout(() => { map.invalidateSize(); }, 500);
}

// Sinkronisasi API
async function syncAPI() {
    const apiKey = document.getElementById('apiKey').value;
    const statusEl = document.getElementById('apiStatus');

    if (!apiKey) {
        alert("Silakan masukkan TomTom API Key.");
        return;
    }

    statusEl.innerHTML = '<span class="live-dot" style="background: var(--accent-yellow)"></span>System: Synchronizing...';

    try {
        const pos = marker.getLatLng();
        const response = await fetch(`https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?key=${apiKey}&point=${pos.lat},${pos.lng}`);

        if (response.ok) {
            statusEl.innerHTML = '<span class="live-dot" style="background: var(--accent-green)"></span>System: API Synchronized ✨';
            document.getElementById('apiBar').style.display = 'none';
            document.getElementById('runContainer').style.display = 'flex';
        } else {
            throw new Error("Invalid Key");
        }
    } catch (e) {
        statusEl.innerHTML = '<span class="live-dot" style="background: var(--accent-red)"></span>System: Sync Failed';
        alert("API Key tidak valid atau limit habis.");
    }
}

// Menjalankan Aplikasi
function startApplication() {
    isAppRunning = true;
    document.getElementById('runContainer').style.display = 'none';
    document.getElementById('apiStatus').innerHTML = '<span class="live-dot"></span>System: Running Real-time...';

    fetchTrafficData();
    startTimer();
}

// Event Listeners Initialization
document.addEventListener('DOMContentLoaded', () => {
    try {
        initMap();
        initChart();

        // Bind buttons
        const sidebarToggle = document.getElementById('sidebarToggle');
        const searchBtn = document.getElementById('searchBtn');
        const syncBtn = document.getElementById('syncBtn');
        const runBtn = document.getElementById('runBtn');

        if (sidebarToggle) sidebarToggle.addEventListener('click', toggleSidebar);
        if (searchBtn) searchBtn.addEventListener('click', searchLocation);
        if (syncBtn) syncBtn.addEventListener('click', syncAPI);
        if (runBtn) runBtn.addEventListener('click', startApplication);

        // Input keypress listeners
        const locationSearch = document.getElementById('locationSearch');
        const apiKeyInput = document.getElementById('apiKey');

        if (locationSearch) {
            locationSearch.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') searchLocation();
            });
        }

        if (apiKeyInput) {
            apiKeyInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') syncAPI();
            });
        }

        console.log("System: Traffic Data Logger Initialized.");
    } catch (e) {
        console.error("Initialization Error:", e);
        document.getElementById('apiStatus').innerHTML = '<span class="live-dot" style="background: var(--accent-red)"></span>System Error: Check Console';
    }
});

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');

    // Invalidate map size after transition
    setTimeout(() => {
        if (map) map.invalidateSize();
    }, 450);
}

// Global variable for toggle bottom if needed
function toggleBottomPanel() {
    const dashboard = document.getElementById('bottomDashboard');
    if (dashboard) {
        dashboard.classList.toggle('hidden');
        document.getElementById('toggleBottomBtn').classList.toggle('active');
        setTimeout(() => { if (map) map.invalidateSize(); }, 300);
    }
}

async function searchLocation() {
    const btn = document.getElementById('searchBtn');
    const query = document.getElementById('locationSearch').value;
    const apiKey = document.getElementById('apiKey').value;
    const key = apiKey || "P1V5Hh6S6uVAGpEAsG1zGE9kE5y1W5uQ";

    if (!query) return;

    btn.classList.add('loading');
    btn.innerText = '...';

    try {
        const response = await fetch(`https://api.tomtom.com/search/2/fuzzySearch/${encodeURIComponent(query)}.json?key=${key}&language=id-ID&limit=1`);

        if (!response.ok) throw new Error("CORS or Network Error");

        const data = await response.json();
        if (data.results && data.results.length > 0) {
            const result = data.results[0];
            const latlng = L.latLng(result.position.lat, result.position.lon);
            map.setView(latlng, 17);
            marker.setLatLng(latlng);
            geofenceCircle.setLatLng(latlng);
        } else {
            alert("Lokasi tidak ditemukan.");
        }
    } catch (e) {
        console.error("Search Error:", e);
        if (window.location.protocol === 'file:') {
            alert("Gagal mencari lokasi karena kebijakan keamanan browser (CORS).\n\nSOLUSI: Harap jalankan file ini menggunakan 'Live Server' di VS Code atau server lokal lainnya agar API TomTom tidak terblokir.");
        } else {
            alert("Gagal mencari lokasi. Pastikan koneksi internet aktif.");
        }
    } finally {
        btn.classList.remove('loading');
        btn.innerText = 'Cari';
    }
}

function initChart() {
    const ctx = document.getElementById('trafficTrendChart').getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(14, 165, 233, 0.6)');
    gradient.addColorStop(1, 'rgba(14, 165, 233, 0)');

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Volume',
                data: [],
                borderColor: '#38bdf8',
                backgroundColor: gradient,
                fill: true,
                tension: 0.4,
                borderWidth: 5,
                pointRadius: 6,
                pointBackgroundColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.08)' }, ticks: { color: '#fff' } },
                x: { grid: { display: false }, ticks: { color: '#fff' } }
            }
        }
    });
}

async function fetchTrafficData() {
    const apiKey = document.getElementById('apiKey').value;
    if (!apiKey) {
        console.warn("API Key missing, skipping fetch.");
        return;
    }
    const pos = marker.getLatLng();
    try {
        const response = await fetch(`https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?key=${apiKey}&point=${pos.lat},${pos.lng}`);
        if (!response.ok) throw new Error(`API Error: ${response.status}`);

        const data = await response.json();
        if (data && data.flowSegmentData) {
            const s = data.flowSegmentData;
            processTrafficData(s.currentSpeed, s.freeFlowSpeed);
        } else {
            console.error("Malformed API response:", data);
        }
    } catch (e) {
        console.error("Fetch Error:", e);
        const statusEl = document.getElementById('apiStatus');
        if (statusEl) {
            statusEl.innerHTML = `<span class="live-dot" style="background: var(--accent-red)"></span>System: Fetch Failed (Check Console)`;
        }
    }
}

function processTrafficData(curr, free) {
    if (curr === undefined || free === undefined) return;

    const index = Math.max(0, ((free - curr) / free) * 100);
    const vol = Math.round(12 * (1 + (index / 20)));

    const elCurr = document.getElementById('currSpeed');
    const elIndex = document.getElementById('congestionIndex');
    const elUnits = document.getElementById('estUnits');

    if (elCurr) elCurr.innerHTML = `${curr} <small>km/h</small>`;
    if (elIndex) elIndex.innerText = `${index.toFixed(1)}%`;
    if (elUnits) elUnits.innerText = vol;

    const statusEl = document.getElementById('trafficStatus');
    let c = 'var(--accent-green)', t = "LANCAR";
    if (index > 60) { c = 'var(--accent-red)'; t = "MACET"; }
    else if (index > 25) { c = 'var(--accent-yellow)'; t = "PADAT"; }

    if (statusEl) {
        statusEl.innerText = `Radius 20m: ${t}`;
        statusEl.style.color = c;
    }

    if (geofenceCircle) {
        geofenceCircle.setStyle({ color: c, fillColor: c });
    }

    addLog(curr, vol);
}

function addLog(speed, volume) {
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const status = volume > 25 ? 'Heavy' : (volume > 18 ? 'Moderate' : 'Light');

    trafficLog.push({ time: now.getTime(), label: timeStr, speed, volume, status });
    if (trafficLog.length > 5000) trafficLog.shift();

    updateAverages();
    renderTable();
    updateChart(timeStr, volume);
    document.getElementById('totalLogs').innerText = trafficLog.length;
}

function updateAverages() {
    const now = new Date().getTime();
    const calc = (ms) => {
        const filtered = trafficLog.filter(l => (now - l.time) <= ms);
        if (filtered.length === 0) return 0;
        return Math.round(filtered.reduce((a, b) => a + b.volume, 0) / filtered.length);
    };
    document.getElementById('avg1h').innerText = calc(3600000);
    document.getElementById('avg12h').innerText = calc(43200000);
    document.getElementById('avg24h').innerText = calc(86400000);
}

function renderTable() {
    document.getElementById('logTableBody').innerHTML = trafficLog.slice(-10).reverse().map(l => `
        <tr><td>${l.label}</td><td>${l.speed} km/h</td><td>${l.volume} unit</td><td><span class="tag tag-${l.status.toLowerCase()}">${l.status}</span></td></tr>
    `).join('');
}

function updateChart(time, volume) {
    chart.data.labels.push(time);
    chart.data.datasets[0].data.push(volume);
    if (chart.data.labels.length > 20) { chart.data.labels.shift(); chart.data.datasets[0].data.shift(); }
    chart.update('none');
}

function startTimer() {
    if (updateInterval) clearInterval(updateInterval);
    updateInterval = setInterval(() => {
        refreshTimer--;
        document.querySelector('#countdown span').innerText = `Refresh otomatis dalam ${refreshTimer} detik`;
        document.getElementById('progressBar').style.width = `${(refreshTimer / 60) * 100}%`;
        if (refreshTimer <= 0) { fetchTrafficData(); refreshTimer = 60; }
    }, 1000);
}

function exportLogs() {
    const blob = new Blob([JSON.stringify(trafficLog)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'traffic_logs.json'; a.click();
}


// End of Script
