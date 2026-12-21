// Use a single player for both music menus. A later selection always wins.
(() => {
    const player = document.getElementById('musicPlayer');
    const dialog = document.getElementById('musicDialog');
    const message = document.getElementById('musicMessage');
    const buttons = document.querySelectorAll('.music-open');
    const tracks = dialog.querySelectorAll('[data-track]');
    const toggle = document.getElementById('soundToggleBtn');
    let request = 0;
    let selected = '';
    let inactive = false;
    let resumeNeeded = false;

    function mark(src) {
        selected = src;
        for (const item of tracks) item.setAttribute('aria-pressed', String(item.dataset.track === src));
        for (const button of buttons) button.toggleAttribute('data-active', Boolean(src));
    }
    function failed() {
        mark('');
        resumeNeeded = false;
        message.textContent = 'Не удалось включить трек. Нажми на него ещё раз.';
    }
    player.addEventListener('error', () => {
        if (player.error && player.hasAttribute('src')) failed();
    });

    for (const button of buttons) {
        button.addEventListener('click', () => {
            releaseControl();
            if (isPlaying && !isPaused) togglePause();
            dialog.showModal();
            dialog.querySelector('[aria-pressed="true"]').focus();
        });
    }
    document.getElementById('musicClose').onclick = () => dialog.close();
    for (const track of tracks) {
        track.addEventListener('click', async () => {
            const src = track.dataset.track;
            const ticket = ++request;
            message.textContent = '';
            resumeNeeded = false;
            if (!src) {
                player.pause();
                player.removeAttribute('src');
                player.load();
            } else {
                // A failed element must load its URL again even on a same-track retry.
                if (player.error || player.getAttribute('src') !== src) player.src = src;
                player.muted = !sound.enabled;
                message.textContent = 'Загрузка…';
                try {
                    await player.play();
                } catch {
                    if (ticket === request) failed();
                    return;
                }
            }
            if (ticket !== request) return;
            mark(src);
            message.textContent = '';
            if (src && !sound.enabled) {
                message.textContent = 'Трек выбран. Включи звук кнопкой с динамиком.';
            } else if (dialog.open) dialog.close();
        });
    }

    // Telegram may suspend a Mini App without unloading the document.
    function syncVisibility() {
        if (inactive || document.hidden) {
            if (selected && player.getAttribute('src') === selected) {
                resumeNeeded = true;
                player.pause();
            }
        } else if (resumeNeeded && selected) {
            resumeNeeded = false;
            const ticket = request;
            player.play().catch(() => {
                if (ticket === request && !inactive && !document.hidden) failed();
            });
        }
    }
    document.addEventListener('visibilitychange', syncVisibility);
    try {
        tg?.onEvent?.('deactivated', () => { inactive = true; syncVisibility(); });
        tg?.onEvent?.('activated', () => { inactive = false; syncVisibility(); });
    } catch { /* Older clients use visibilitychange alone. */ }

    toggle.addEventListener('click', () => {
        sound.enabled = !sound.enabled;
        sound.init();
        player.muted = !sound.enabled;
        toggle.setAttribute('aria-pressed', String(sound.enabled));
        if (sound.enabled) message.textContent = '';
    });
})();
