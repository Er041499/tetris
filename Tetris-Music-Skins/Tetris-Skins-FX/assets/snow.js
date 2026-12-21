(() => {
    const canvas = document.getElementById('snowfall');
    const ctx = canvas.getContext('2d');
    const toggle = document.getElementById('snowToggle');
    const shop = document.getElementById('skinShop');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const key = 'neonTetris.snow';
    let enabled = !reduced.matches;
    try { enabled = enabled && localStorage.getItem(key) !== 'off'; } catch {}
    let flakes = [], frame = 0, last = 0;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        const count = Math.min(200, Math.max(46, Math.floor(canvas.width * canvas.height / 7200)));
        flakes = Array.from({ length: count }, () => {
            const depth = Math.random();
            return {
                x: Math.random() * canvas.width, y: Math.random() * canvas.height,
                phase: Math.random() * Math.PI * 2, speed: 12 + depth * 42,
                size: depth < .48 ? 1 : depth < .85 ? 2 : 3,
                alpha: .32 + .64 * depth, crystal: depth > .91
            };
        });
    }

    function draw(now) {
        frame = requestAnimationFrame(draw);
        if (now - last < 32) return;
        const dt = Math.min(.06, (now - last) / 1000);
        last = now;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#f4fcff';
        for (const f of flakes) {
            f.y += dt * f.speed;
            if (f.y > canvas.height + 6) f.y = -6;
            const x = Math.round(f.x + 17 * Math.sin(now * .0008 + f.phase));
            const y = Math.round(f.y);
            ctx.globalAlpha = f.alpha;
            if (f.crystal) {
                ctx.fillRect(x - 5, y - 1, 10, 2);
                ctx.fillRect(x - 1, y - 5, 2, 10);
                for (const dx of [-4, 2]) for (const dy of [-4, 2]) ctx.fillRect(x + dx, y + dy, 2, 2);
            } else {
                ctx.fillRect(x, y, f.size, f.size);
            }
        }
    }

    function sync() {
        cancelAnimationFrame(frame);
        canvas.hidden = !enabled;
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.title = enabled ? 'Выключить снег' : 'Включить снег';
        if (enabled && !document.hidden && !shop.open) {
            last = 0;
            frame = requestAnimationFrame(draw);
        }
    }

    toggle.addEventListener('click', () => {
        enabled = !enabled;
        try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
        sync();
    });
    reduced.addEventListener('change', () => {
        enabled = !reduced.matches;
        try { enabled = enabled && localStorage.getItem(key) !== 'off'; } catch {}
        sync();
    });
    window.addEventListener('resize', resize);
    new MutationObserver(sync).observe(shop, { attributes:true, attributeFilter:['open'] });
    document.addEventListener('visibilitychange', sync);
    resize();
    sync();
})();
