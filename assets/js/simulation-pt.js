(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    let running = true;
    let elapsed = 0;
    let trip = 12.4;

    function update() {
        if (!running) return;

        elapsed++;
        const throttle = Math.round(28 + 38 * (0.5 + 0.5 * Math.sin(elapsed / 7)));
        const speed = Math.round(58 + 42 * (0.5 + 0.5 * Math.sin(elapsed / 9)));
        const rpm = 1.2 + (speed / 240) * 4.2 + throttle / 100;
        const load = Math.round(28 + throttle * 0.75);
        const coolant = Math.round(82 + 6 * (0.5 + 0.5 * Math.sin(elapsed / 25)));
        const fuel = Math.max(0, 74 - elapsed * 0.002);
        const voltage = 13.8 + throttle / 100 * 0.8;
        const gear = speed < 8 ? 'N' : speed < 32 ? '1' : speed < 58 ? '2' : speed < 92 ? '3' : 'D';

        trip += speed / 3600 * 0.05;

        $('simSpeed').textContent = String(speed);
        $('simRpm').textContent = rpm.toFixed(1).replace('.', ',');
        $('simThrottle').textContent = throttle + '%';
        $('simLoad').textContent = load + '%';
        $('simCoolant').textContent = coolant + ' °C';
        $('simFuel').textContent = Math.round(fuel) + '%';
        $('simVoltage').textContent = voltage.toFixed(1).replace('.', ',') + ' V';
        $('simTrip').textContent = trip.toFixed(1).replace('.', ',') + ' km';
        $('simGear').textContent = gear;
        $('simRoad').textContent = speed < 35 ? 'Condução urbana' : speed < 80 ? 'Modo cruzeiro' : 'Estrada aberta';
        $('simThrottleBar').style.width = throttle + '%';
        $('simCoolantBar').style.width = Math.min(100, coolant / 130 * 100) + '%';
        $('simFuelBar').style.width = fuel + '%';

        document.querySelector('.gauge-speed .gauge-ring').style.setProperty('--gauge-level', (speed / 240 * 280) + 'deg');
        document.querySelector('.gauge-rpm .gauge-ring').style.setProperty('--gauge-level', (rpm / 8 * 280) + 'deg');
    }

    $('simToggle').addEventListener('click', () => {
        running = !running;
        $('simToggle').textContent = running ? 'Pausar' : 'Retomar';
        $('simStatus').textContent = running ? 'Simulação ativa' : 'Simulação pausada';
    });

    $('simReset').addEventListener('click', () => {
        elapsed = 0;
        trip = 12.4;
        running = true;
        $('simToggle').textContent = 'Pausar';
        $('simStatus').textContent = 'Simulação ativa';
        update();
    });

    update();
    setInterval(update, 250);
})();
