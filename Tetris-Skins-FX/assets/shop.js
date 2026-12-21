const skinShop = (() => {
    const {styles, draw: paint, preview} = skinArt;
    const perLine = 10;
    const gift = 150;
    const coins = value => value.toLocaleString('ru-RU', {useGrouping:true});
    const byId = id => document.getElementById(id);
    const dialog = byId('skinShop');
    const grid = dialog.querySelector('.shop-grid');
    const detail = byId('shopDetail');
    const action = byId('shopAction');
    const notice = byId('shopNotice');
    const back = byId('shopBack');
    const catalog = byId('shopCatalog');
    const rail = detail.querySelector('.shape-rail');
    const stage = detail.querySelector('.stage');
    const viewer = stage.querySelector('canvas');
    let currentKey = 'T', touch = null;
    const allTab = byId('shopAll'), myTab = byId('shopOwned');
    const userId = tg?.initDataUnsafe?.user?.id;
    const key = 'winter_skins_v1';
    const localKey = key + '.' + (userId || 'guest');
    const supported = version => userId && tg.isVersionAtLeast?.(version);
    const cloud = supported('6.9') && tg.CloudStorage;
    const nativeBack = supported('6.1') && tg.BackButton;
    let selected = null, mine = false;
    let profile = normalize(null);
    let localOK = true;
    try { profile = normalize(JSON.parse(localStorage.getItem(localKey))); }
    catch { localOK = false; }

    // Lifetime earnings and one unlock per skin make repeated syncs idempotent.
    // The gift is included only once, even when two devices open a new account.
    function normalize(data) {
        const owned = styles.filter(s => !s.price ||
            (Array.isArray(data?.owned) && data.owned.includes(s.id))).map(s=>s.id);
        // Profiles saved before the price change have no receipts.
        const paid = {};
        for (const s of styles) {
            if (!s.price || !owned.includes(s.id)) continue;
            const price = data?.paid?.[s.id];
            paid[s.id] = Number.isSafeInteger(price) && price > 0 ? price : s.originalPrice;
        }
        return {
            owned, paid,
            earned: Number.isSafeInteger(data?.earned) ? Math.max(0,data.earned) : 0,
            active: owned.includes(data?.active) ? data.active : 'classic',
            changed: Number.isSafeInteger(data?.changed) ? data.changed : 0
        };
    }
    function merge(other) {
        const recent = other.changed > profile.changed ? other : profile;
        // A stale Telegram client can drop receipt fields. Keep the full
        // receipt when it exists on either device, counting each skin once.
        const paid = {...profile.paid};
        for (const [id,cost] of Object.entries(other.paid)) {
            paid[id] = Math.max(paid[id] || 0,cost);
        }
        profile = normalize({
            owned: profile.owned.concat(other.owned),
            paid,
            earned: Math.max(profile.earned,other.earned),
            active: recent.active,
            changed: recent.changed
        });
    }
    function balance() {
        const spent = Object.values(profile.paid).reduce((sum,cost)=>sum+cost,0);
        return Math.max(0, gift + profile.earned - spent);
    }
    function saveLocal() {
        try { localStorage.setItem(localKey,JSON.stringify(profile)); localOK=true; }
        catch { localOK=false; }
    }
    let pending = false, busy = false, retry = 0, cloudFailed = false;
    function cloudCall(method, ...args) {
        return new Promise((resolve,reject)=>{
            const timer = setTimeout(()=>reject(new Error('Telegram timeout')),5000);
            cloud[method](key,...args,(error,result)=>{
                clearTimeout(timer);
                if(error || result===false) reject(error);
                else resolve(result);
            });
        });
    }
    async function sync() {
        if (!cloud) return;
        pending = true;
        if (busy) return;
        busy = true;
        clearTimeout(retry);
        try {
            while (pending) {
                pending = false;
                const raw = await cloudCall('getItem');
                if (raw) merge(normalize(JSON.parse(raw)));
                saveLocal();
                refreshPreviews();
                const value = JSON.stringify(profile);
                if (value !== raw) await cloudCall('setItem',value);
                cloudFailed = false;
            }
        } catch {
            cloudFailed = true;
            // Never overwrite cloud data after a failed read.
            retry = setTimeout(sync,30000);
        } finally {
            busy = false;
            if (dialog.open) render();
        }
    }
    function refreshPreviews() {
        const index=styles.findIndex(s=>s.id===profile.active);
        boardFrame.classList.toggle('themed',profile.active!=='classic');
        boardFrame.style.setProperty('--tone',styles[index].light);
        boardFrame.style.setProperty('--atlas-x',index%2?'100%':'0%');
        boardFrame.style.setProperty('--atlas-y',Math.floor(index/2)*50+'%');
        if (!isPlaying) return;
        drawSideBox(nextCtx,nextPiece);
        drawSideBox(holdCtx,holdPiece);
    }
    function save() {
        saveLocal();
        sync();
    }
    function earn(count) {
        profile.earned += count*perLine;
        save();
    }
    function feedback(success) {
        if (!supported('6.1')) return;
        try {
            if (success) tg.HapticFeedback?.notificationOccurred('success');
            else tg.HapticFeedback?.selectionChanged();
        } catch {}
    }
    function showList() {
        const previous = selected;
        selected = null;
        render();
        if (previous) grid.querySelector('[data-skin="'+previous.id+'"]')?.focus();
    }
    function goBack() {
        if (unlockScene.skip()) return;
        if (selected) showList();
        else dialog.close();
    }
    function choosePiece(key) {
        if (!selected) return;
        currentKey=key;
        viewer.setAttribute('aria-label',selected.name+' · Фигура '+key);
        for(const item of rail.children) item.setAttribute('aria-pressed',String(item.dataset.key===key));
        preview(viewer,selected,true,key);
    }
    function movePiece(delta) {
        choosePiece(KEYS[(KEYS.indexOf(currentKey)+delta+KEYS.length)%KEYS.length]);
        feedback(false);
    }
    function openViewer(style) {
        selected=style;
        detail.style.setProperty('--tone',style.light);
        rail.replaceChildren();
        for (const key of KEYS) {
            const button=document.createElement('button');
            button.type='button';
            button.dataset.key=key;
            button.setAttribute('aria-label','Фигура '+key);
            const thumb=document.createElement('canvas');
            thumb.width=120;
            thumb.height=80;
            button.append(thumb);
            skinArt.thumbnail(thumb,style,key);
            button.onclick=()=>{choosePiece(key);feedback(false);};
            rail.append(button);
        }
        choosePiece(style.hero);
        render();
        dialog.scrollTop=0;
        back.focus();
        feedback(false);
    }
    byId('piecePrev').onclick=()=>movePiece(-1);
    byId('pieceNext').onclick=()=>movePiece(1);
    viewer.addEventListener('pointerdown',e=>{
        touch={x:e.clientX,y:e.clientY,id:e.pointerId};
        viewer.setPointerCapture(e.pointerId);
    });
    viewer.addEventListener('pointercancel',()=>{touch=null;});
    viewer.addEventListener('pointerup',e=>{
        if (touch?.id!==e.pointerId) return;
        const dx=e.clientX-touch.x;
        if (Math.abs(dx)>32 && Math.abs(dx)>Math.abs(e.clientY-touch.y)) movePiece(dx<0?1:-1);
        touch=null;
    });
    function coinLabel(el, text) {
        const icon = document.createElement('i');
        icon.className='coin';
        icon.setAttribute('aria-hidden','true');
        if (el===action) el.replaceChildren(text,icon);
        else el.replaceChildren(icon,text);
    }
    function render() {
        byId('coins').textContent = coins(balance());
        myTab.textContent = 'Коллекция · ' + profile.owned.length;
        myTab.setAttribute('aria-pressed',String(mine));
        allTab.setAttribute('aria-pressed',String(!mine));
        catalog.hidden = Boolean(selected);
        detail.hidden = back.hidden = !selected;
        notice.textContent = !localOK && (!cloud || cloudFailed)
            ? 'Хранилище недоступно. Прогресс сохранится только до закрытия игры.'
            : cloudFailed ? 'Сохранено на устройстве. Повторим синхронизацию с Telegram позже.' : '';
        if (selected) {
            const s=selected;
            const owned = profile.owned.includes(s.id);
            const missing = s.price-balance();
            const active = profile.active===s.id;
            detail.querySelector('h3').textContent = s.name;
            detail.querySelector('p').textContent = !owned && missing>0
                ? 'Не хватает '+coins(missing)+' монет. За каждую линию получишь ещё '+perLine+'.'
                : s.text;
            action.disabled = active || (!owned && missing>0);
            action.classList.toggle('equipped',active);
            if (owned) action.textContent = active ? '✓ Выбран' : 'Применить';
            else coinLabel(action, 'Купить за '+coins(s.price));
            action.setAttribute('aria-label',action.textContent+(owned?'':' монет'));
            return;
        }
        for (const card of grid.children) {
            const s = styles.find(item=>item.id===card.dataset.skin);
            const owned = profile.owned.includes(s.id);
            const active = profile.active===s.id;
            card.hidden = mine ? !owned : s.id==='classic';
            card.classList.toggle('owned',owned);
            card.classList.toggle('equipped',active);
            const status = card.querySelector('.skin-status');
            if (owned) status.textContent = active ? '✓ Выбран' : 'В коллекции';
            else coinLabel(status,coins(s.price));
            card.setAttribute('aria-label',s.name+', '+status.textContent+(owned?'': ' монет'));
        }
    }
    function makeCards() {
        for(const s of styles) {
            const card=document.createElement('button');
            card.type='button';
            card.dataset.skin=s.id;
            card.style.setProperty('--tone',s.light);
            card.innerHTML='<canvas aria-hidden="true"></canvas>'+
                '<span class="skin-info"><strong></strong><span class="skin-status"></span></span>';
            card.querySelector('strong').textContent=s.name;
            preview(card.querySelector('canvas'),s);
            card.onclick=()=>openViewer(s);
            grid.append(card);
        }
    }
    action.onclick=()=>{
        const s=selected;
        if(!s || profile.active===s.id) return;
        const buying=!profile.owned.includes(s.id);
        if(buying) {
            if(balance()<s.price) return;
            profile.owned.push(s.id);
            profile.paid[s.id] = s.price;
        }
        profile.active=s.id;
        profile.changed=Math.max(Date.now(),profile.changed+1);
        save();
        refreshPreviews();
        render();
        feedback(true);
        back.focus({preventScroll:true});
        if (buying) {
            unlockScene.play(s,currentKey);
            return;
        }
        skinArt.celebrate();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            action.animate([{transform:'scale(1)'},{transform:'scale(1.13)'},{transform:'scale(1)'}],{duration:380});
        }
    };
    allTab.onclick=()=>{ mine=false; render(); };
    myTab.onclick=()=>{ mine=true; render(); };
    back.onclick=goBack;
    byId('shopClose').onclick=()=>dialog.close();
    dialog.addEventListener('keydown',event=>{
        if (selected && ['ArrowLeft','ArrowRight'].includes(event.key)) {
            event.preventDefault();
            movePiece(event.key==='ArrowRight'?1:-1);
            if(rail.contains(document.activeElement)) rail.querySelector('[aria-pressed=true]').focus();
            return;
        }
        if (event.key !== 'Escape') return;
        event.preventDefault();
        if (!event.repeat) goBack();
    });
    dialog.addEventListener('cancel',event=>{event.preventDefault();goBack();});
    dialog.addEventListener('close',()=>{
        unlockScene.skip();
        if (nativeBack) {
            nativeBack.offClick(goBack);
            nativeBack.hide();
        }
    });
    for(const btn of document.querySelectorAll('.shop-open')) btn.onclick=()=>{
        releaseControl();
        if(isPlaying && !isPaused) togglePause();
        if(!grid.childElementCount) makeCards();
        mine=false;
        selected=null;
        render();
        dialog.showModal();
        skinArt.refresh();
        dialog.scrollTop=0;
        if(nativeBack) {
            nativeBack.onClick(goBack);
            nativeBack.show();
        }
        sync();
    };
    window.addEventListener('storage',event=>{
        if(event.key!==localKey || !event.newValue) return;
        try { merge(normalize(JSON.parse(event.newValue))); } catch { return; }
        refreshPreviews();
        if(dialog.open) render();
    });
    const shop = {get active(){return profile.active;},draw:paint,earn,perLine};
    refreshPreviews();
    if (cloud) {
        document.addEventListener('visibilitychange',()=>{ if (!document.hidden) sync(); });
        sync();
    }
    return shop;
})();
