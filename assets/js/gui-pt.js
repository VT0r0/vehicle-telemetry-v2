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
                ['vehicle_speed', 'Velocidade do veículo', 'km/h', 240],
                ['engine_rpm', 'RPM do motor', 'rpm', 8000],
                ['coolant_temperature', 'Temperatura do líquido de refrigeração', '°C', 130],
                ['fuel_level', 'Nível de combustível', '%', 100],
                ['control_module_voltage', 'Tensão do módulo', 'V', 16],
                ['engine_load', 'Carga do motor', '%', 100],
                ['throttle_position', 'Posição da aceleração', '%', 100],
                ['engine_fuel_rate', 'Consumo de combustível', 'L/h', 30]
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
                return n === null ? '—' : Number(n.toFixed(1)).toLocaleString('pt-PT')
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
                    c.append(a, b, el('div', n === null ? 'Indisponível' : live ? 'Amostra persistente' : 'Amostra simulada'), tr);
                    $('metrics').append(c)
                }
                kv($('operating'), specs.slice(4).map(([id, l, u]) => [l, fmt(reading(id)) + ' ' + u]));
                $('readings').replaceChildren();
                for (const [id, l, u] of specs) {
                    let r = el('tr');
                    r.append(el('td', l), el('td', fmt(reading(id)) + ' ' + u), el('td', values[id]?.quality || 'indisponível'));
                    $('readings').append(r)
                }
                kv($('connectivity'), [['Fonte de dados', live ? 'API local' : 'Simulador'], ['Adaptador', live ? (latest?.adapter?.transport || 'Desconhecido') : 'ECU virtual'], ['CAN bus', 'V2 planeado'], ['Armazenamento', live ? 'Eventos SQLite' : 'Apenas demonstração']]);
                kv($('health'), [['Fonte', live ? 'Evento persistente' : 'Simulação'], ['Último evento de saúde', live ? (health?.collected_at || 'Indisponível') : 'Gateway saudável de exemplo'], ['CPU / RAM / disco', live ? 'Ver evento abaixo' : 'Não medido na demonstração']]);
                if (live && health) {
                    let pre = el('pre', JSON.stringify(health, null, 2));
                    pre.style.whiteSpace = 'pre-wrap';
                    $('health').append(pre)
                }
                $('faults').textContent = live ? (diag ? JSON.stringify(diag, null, 2) : 'Sem instantâneo de diagnóstico em eventos recentes') : 'Demonstração: sem falhas ativas relatadas. Apenas exemplo.';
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
                    if (!Array.isArray(events)) throw Error('Resposta inesperada');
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
                    $('status').textContent = '● API a responder';
                    $('mode').textContent = 'API LOCAL · Leituras históricas persistidas; a atualidade não é garantida.';
                    $('apiMessage').textContent = 'API a responder. Última janela de eventos carregada.';
                    render()
                } catch (e) {
                    if (g !== generation) return;
                    values = {};
                    history = [];
                    latest = health = diag = null;
                    render();
                    $('status').textContent = 'API indisponível';
                    $('mode').textContent = 'API LOCAL · Falha na requisição; leituras limpas.';
                    $('apiMessage').textContent = 'Incapaz de ler a API do gateway: ' + e.message
                } finally {
                    busy = false
                }
            }
            $('theme').onclick = () => {
                theme = theme === 'light' ? 'dark' : 'light';
                document.documentElement.dataset.theme = theme;
                $('theme').textContent = theme === 'light' ? '☾ Tema escuro' : '☀ Tema claro'
            };
            document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
                document.querySelectorAll('nav button').forEach(x => x.classList.toggle('active', x === b));
                document.querySelectorAll('main section').forEach(x => x.classList.toggle('hidden', x.id !== b.dataset.page));
                $('heading').textContent = ({ overview: 'Visão geral do veículo', diagnostics: 'Diagnósticos do veículo', gateway: 'Saúde do gateway', can: 'Roteiro do CAN bus', simulation: 'Simulação' })[b.dataset.page]
            });
            $('toggle').onclick = () => {
                running = !running;
                $('toggle').textContent = running ? 'Pausar demonstração' : 'Retomar demonstração';
                $('status').textContent = running ? '● Stream de demonstração ativo' : 'Demonstração pausada'
            };
            $('connect').onclick = () => {
                if (location.protocol === 'file:') {
                    $('apiMessage').textContent = 'Inicie o servidor da API da Fase 2 para usar o modo ao vivo.';
                    return
                }
                token = $('token').value;
                $('token').value = '';
                if (!token) {
                    $('apiMessage').textContent = 'Insira o token da API.';
                    return
                }
                generation++;
                live = true;
                values = {};
                history = [];
                latest = health = diag = null;
                $('toggle').disabled = true;
                $('mode').textContent = 'API LOCAL · A conectar…';
                $('status').textContent = 'A conectar';
                render();
                poll()
            };
            $('demo').onclick = () => {
                generation++;
                live = false;
                token = '';
                $('toggle').disabled = false;
                running = true;
                $('toggle').textContent = 'Pausar demonstração';
                $('status').textContent = '● Stream de demonstração ativo';
                $('mode').textContent = 'SIMULAÇÃO · Todos os valores de exemplo são gerados localmente. Nenhum veículo está conectado.';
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
