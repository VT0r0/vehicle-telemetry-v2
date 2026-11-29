(() => {
            'use strict';
            const $ = id => document.getElementById(id);
            let theme = 'light',
                running = true,
                live = false,
                token = '',
                tick = 0,
                history = [],
                values = {},
                latest = null,
                health = null,
                diag = null,
                busy = false,
                generation = 0;
            const specs = [
                ['vehicle_speed', 'Vehicle speed', 'km/h', 240],
                ['engine_rpm', 'Engine RPM', 'rpm', 8000],
                ['coolant_temperature', 'Coolant', '°C', 130],
                ['fuel_level', 'Fuel level', '%', 100],
                ['control_module_voltage', 'Module voltage', 'V', 16],
                ['engine_load', 'Engine load', '%', 100],
                ['throttle_position', 'Throttle', '%', 100],
                ['engine_fuel_rate', 'Fuel rate', 'L/h', 30]
            ];

            function el(tag, txt) {
                let e = document.createElement(tag);
                if (txt !== undefined) e.textContent = txt;
                return e
            }

            function kv(root, items) {
                root.replaceChildren();
                for (const [a, b] of items) {
                    let r = el('div');
                    r.className = 'kv';
                    r.append(el('span', a), el('strong', String(b)));
                    root.append(r)
                }
            }

            function reading(id) {
                let s = values[id];
                return s && s.quality === 'ok' && typeof s.value === 'number' && Number.isFinite(s.value) ? s.value : null
            }

            function fmt(n) {
                return n === null ? '—' : Number(n.toFixed(1)).toLocaleString('en-US')
            }

            function render() {
                $('metrics').replaceChildren();
                for (const [id, label, unit, max] of specs.slice(0, 4)) {
                    let n = reading(id),
                        c = el('div');
                    c.className = 'card';
                    let a = el('div', label);
                    a.className = 'muted';
                    let b = el('div', fmt(n) + ' ');
                    b.className = 'metric';
                    let u = el('span', unit);
                    u.className = 'unit';
                    b.append(u);
                    let tr = el('div');
                    tr.className = 'track';
                    let i = el('i');
                    i.style.width = (n === null ? 0 : Math.min(100, Math.max(0, n / max * 100))) + '%';
                    tr.append(i);
                    c.append(a, b, el('div', n === null ? 'Unavailable' : live ? 'Persisted sample' : 'Simulated sample'), tr);
                    $('metrics').append(c)
                }
                kv($('operating'), specs.slice(4).map(([id, l, u]) => [l, fmt(reading(id)) + ' ' + u]));
                $('readings').replaceChildren();
                for (const [id, l, u] of specs) {
                    let r = el('tr');
                    r.append(el('td', l), el('td', fmt(reading(id)) + ' ' + u), el('td', values[id]?.quality || 'unavailable'));
                    $('readings').append(r)
                }
                kv($('connectivity'), [['Data source', live ? 'Local API' : 'Simulator'], ['Adapter', live ? (latest?.adapter?.transport || 'Unknown') : 'Virtual ECU'], ['CAN bus', 'V2 planned'], ['Storage', live ? 'SQLite events' : 'Demo only']]);
                kv($('health'), [['Source', live ? 'Persisted event' : 'Simulation'], ['Latest health event', live ? (health?.collected_at || 'Unavailable') : 'Example gateway healthy'], ['CPU / RAM / disk', live ? 'See event below' : 'Not measured in demo']]);
                if (live && health) {
                    let pre = el('pre', JSON.stringify(health, null, 2));
                    pre.style.whiteSpace = 'pre-wrap';
                    $('health').append(pre)
                }
                $('faults').textContent = live ? (diag ? JSON.stringify(diag, null, 2) : 'No diagnostic snapshot in recent events') : 'Demo: no active faults reported. Example only.';
                $('stamp').textContent = latest?.collected_at || new Date().toISOString();
                let svg = $('chart');
                let points = history.slice(-32).map((v, i) => [40 + i * 500 / 31, 190 - Math.min(240, Math.max(0, v)) * 170 / 240]);
                let lines = [0, 60, 120, 180, 240].map(v => `<line class="gridline" x1="40" x2="540" y1="${190 - v * 170 / 240}" y2="${190 - v * 170 / 240}"/><text x="5" y="${194 - v * 170 / 240}">${v}</text>`).join('');
                let path = points.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
                svg.innerHTML = lines + (points.length ? `<path class="fill" d="${path} L${points.at(-1)[0]} 190 L40 190 Z"/><path class="series" d="${path}"/>` : '') + '<text x="40" y="212">Mais cedo</text><text x="505" y="212">Última</text>';
            }

            function demoSample() {
                tick++;
                let nums = [Math.round(76 + 13 * Math.sin(tick / 5)), Math.round(1850 + 310 * Math.sin(tick / 4)), 86, 74, 14.2, 42, 26, 5.4];
                values = Object.fromEntries(specs.map(([id], i) => [id, { value: nums[i], quality: 'ok' }]));
                history.push(nums[0]);
                history = history.slice(-32);
                latest = null;
                render()
            }
            async function poll() {
                if (!live || busy) return;
                busy = true;
                let g = generation;
                try {
                    let r = await fetch('/api/events?limit=100', {
                        headers: {
                            Authorization: 'Bearer ' + token
                        },
                        cache: 'no-store',
                        signal: AbortSignal.timeout(6000)
                    });
                    if (!r.ok) throw Error('HTTP ' + r.status);
                    let events = await r.json();
                    if (g !== generation) return;
                    if (!Array.isArray(events)) throw Error('Unexpected response');
                    values = {};
                    latest = null;
                    health = null;
                    diag = null;
                    for (let e of events) {
                        if (e.event_type === 'telemetry.sample') {
                            latest ??= e;
                            for (let s of e.signals || []) {
                                if (!Object.hasOwn(values, s.id)) values[s.id] = s
                            }
                        }
                        if (e.event_type === 'gateway.health') health ??= e;
                        if (e.event_type === 'diagnostics.snapshot') diag ??= e
                    }
                    history = events.filter(e => e.event_type === 'telemetry.sample').flatMap(e => (e.signals || []).filter(s => s.id === 'vehicle_speed' && s.quality === 'ok' && Number.isFinite(s.value)).map(s => s.value)).reverse().slice(-32);
                    $('status').textContent = '● API responding';
                    $('mode').textContent = 'LOCAL API · Historical persisted readings; freshness is not guaranteed.';
                    $('apiMessage').textContent = 'API responding. Latest event window loaded.';
                    render()
                } catch (e) {
                    if (g !== generation) return;
                    values = {};
                    history = [];
                    latest = health = diag = null;
                    render();
                    $('status').textContent = 'API unavailable';
                    $('mode').textContent = 'LOCAL API · Request failed; readings cleared.';
                    $('apiMessage').textContent = 'Unable to read gateway API: ' + e.message
                } finally {
                    busy = false
                }
            }
            $('theme').onclick = () => {
                theme = theme === 'light' ? 'dark' : 'light';
                document.documentElement.dataset.theme = theme;
                $('theme').textContent = theme === 'light' ? '☾ Dark theme' : '☀ Light theme'
            };
            document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
                document.querySelectorAll('nav button').forEach(x => x.classList.toggle('active', x === b));
                document.querySelectorAll('main section').forEach(x => x.classList.toggle('hidden', x.id !== b.dataset.page));
                $('heading').textContent = ({ overview: 'Vehicle overview', diagnostics: 'Vehicle diagnostics', gateway: 'Gateway health', can: 'CAN bus roadmap', simulation: 'Simulation page' })[b.dataset.page]
            });
            $('toggle').onclick = () => {
                running = !running;
                $('toggle').textContent = running ? 'Pause demo' : 'Resume demo';
                $('status').textContent = running ? '● Demo stream active' : 'Demo paused'
            };
            $('connect').onclick = () => {
                if (location.protocol === 'file:') {
                    $('apiMessage').textContent = 'Start the Phase 2 API server to use live mode.';
                    return
                }
                token = $('token').value;
                $('token').value = '';
                if (!token) {
                    $('apiMessage').textContent = 'Enter the API token.';
                    return
                }
                generation++;
                live = true;
                values = {};
                history = [];
                latest = health = diag = null;
                $('toggle').disabled = true;
                $('mode').textContent = 'LOCAL API · Connecting…';
                $('status').textContent = 'Connecting';
                render();
                poll()
            };
            $('demo').onclick = () => {
                generation++;
                live = false;
                token = '';
                $('toggle').disabled = false;
                running = true;
                $('toggle').textContent = 'Pause demo';
                $('status').textContent = '● Demo stream active';
                $('mode').textContent = 'SIMULAÇÃO · All example values are generated locally. No vehicle is connected.';
                $('apiMessage').textContent = '';
                history = [];
                demoSample()
            };
            for (let i = 0; i < 32; i++) demoSample();
            setInterval(() => {
                if (live) poll();
                else if (running) demoSample()
            }, 2000)
        })();
