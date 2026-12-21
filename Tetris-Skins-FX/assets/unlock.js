// The purchase has already been saved when the scene starts. This module
// renders a preview only and never touches scores, coins or Telegram storage.
const unlockScene = (() => {
    const scene = document.getElementById('unlock');
    const canvas = scene.querySelector('canvas');
    const title = scene.querySelector('h2');
    const button = scene.querySelector('button');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const tau = Math.PI * 2;
    const clamp = t => Math.min(1, Math.max(0, t));
    const ease = t => 1 - (1 - clamp(t)) ** 3;
    let frame, timer, notes = [];

    function skip() {
        if (!scene.open) return false;
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        notes.forEach(clearTimeout);
        scene.close();
        canvas.width = canvas.height = 1;
        skinArt.refresh();
        return true;
    }
    scene.addEventListener('click', skip);
    scene.addEventListener('cancel', e => { e.preventDefault(); skip(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) skip(); });

    function chime() {
        if (!sound.enabled) return;
        sound.init();
        // Two soft pickups, then the chord at the moment the blocks meet.
        notes = [[0,392], [170,587], [840,784], [970,988], [1090,1175], [1210,1568]]
            .map(([delay,hz]) => setTimeout(() => {
                sound.playTone(hz, .69, 'sine', .055);
                sound.playTone(hz * 2, .26, 'sine', .012);
            }, delay));
    }

    // Coordinates use the radius of the portal as the unit of length.
    function portal(g, t, tone, impact) {
        g.save();
        g.scale(.62 + .38 * ease(t / .8), .62 + .38 * ease(t / .8));
        const glow = g.createRadialGradient(0, 0, .1, 0, 0, 1.49);
        glow.addColorStop(0, tone + 'a0');
        glow.addColorStop(.56, tone + '28');
        glow.addColorStop(.65, tone + '49');
        glow.addColorStop(1, tone + '00');
        g.fillStyle = glow;
        g.fillRect(-1.5,-1.5,3,3);
        g.globalCompositeOperation = 'lighter';
        g.rotate(.11 * t);
        for (let i=0; i<48; i++) {
            g.rotate(tau/48);
            const length = .92 + .63 * Math.sin(33*i+t) ** 2;
            g.fillStyle = tone + (i%2 ? '0a' : '13');
            g.beginPath();
            g.moveTo(0,0);
            g.lineTo(length,-.016);
            g.lineTo(length,.018);
            g.fill();
        }
        g.lineWidth = .005;
        g.strokeStyle = tone + 'b0';
        g.beginPath();
        g.arc(0,0,.97,0,tau);
        g.stroke();
        g.setLineDash([.008,.046]);
        g.strokeStyle = '#ffedb3ad';
        g.beginPath();
        g.arc(0,0,1.04,0,tau);
        g.stroke();
        g.setLineDash([]);
        for (let i=0; i<4; i++) {
            g.rotate(tau/4);
            g.lineWidth = .011;
            g.strokeStyle = '#ffebac';
            g.beginPath();
            g.arc(0,0,1,.07,.63);
            g.stroke();
            g.fillStyle = '#fff7cd';
            skinArt.star(g,1,0,.08);
        }
        if (impact > 0 && impact < 1) {
            g.strokeStyle = tone;
            g.globalAlpha = (1-impact)**2;
            g.lineWidth = .035 * (1-impact);
            g.beginPath();
            g.arc(0,0,.43+1.68*ease(impact),0,tau);
            g.stroke();
        }
        g.restore();
    }

    // Project the textured front and the two visible side faces of a tile.
    function cube(g, texture, color, yaw, pitch, sweep) {
        const dx = .46 * Math.sin(yaw), dy = .46 * Math.cos(yaw)*Math.sin(pitch);
        g.transform(Math.cos(yaw), -Math.sin(yaw)*Math.sin(pitch), 0, Math.cos(pitch), 0, 0);
        function wall(x,y,u,v,shade) {
            g.beginPath();
            g.moveTo(x,y); g.lineTo(u,v); g.lineTo(u+dx,v+dy); g.lineTo(x+dx,y+dy);
            g.closePath();
            g.fillStyle = color; g.fill();
            g.fillStyle = shade; g.fill();
            g.lineWidth = .012; g.strokeStyle = color; g.stroke();
        }
        const edge = dx>0 ? .48 : -.48;
        wall(edge,-.48,edge,.48,'#05082596');
        wall(-.48,.48,.48,.48,'#050825bd');
        g.drawImage(texture,-.5,-.5,1,1);
        if (Math.abs(sweep) < 1) {
            const shine = g.createLinearGradient(sweep-.2,-.1,sweep+.2,.1);
            shine.addColorStop(0,'#ffffff00');
            shine.addColorStop(.5,'#ffffffe0');
            shine.addColorStop(1,'#ffffff00');
            g.fillStyle = shine;
            g.fillRect(-.46,-.46,.92,.92);
        }
    }

    function paint(g, style, cells, color, texture, unit, t) {
        const w = canvas.width, h = canvas.height;
        const radius = Math.min(w*.405, h*.304);
        const impact = clamp((t-1.08)/.86);
        const pulse = Math.sin(impact*Math.PI) * (1-impact)**3;
        g.setTransform(1,0,0,1,0,0);
        g.clearRect(0,0,w,h);
        g.translate(w*.5,h*.386);
        g.scale(radius,radius);
        portal(g,t,style.light,impact);

        g.save();
        g.globalCompositeOperation = 'lighter';
        // A field of drifting points, with golden sparks after assembly.
        for (let i=1; i<=142; i++) {
            const heading = 2.4*i+.06*t;
            const f = (i*.5393)%1;
            const spark = i<=65;
            const age = spark ? clamp((t-1.08)/(1.1+f)) : 0;
            if (spark && (age===0 || age>=1)) continue;
            const r = spark ? .46+(.6+f*1.5)*ease(age) : .84+f*2.12;
            const x = Math.cos(heading)*r;
            const y = Math.sin(heading)*r+(spark ? .89*age*age : -.08*t);
            g.globalAlpha = spark ? 1-age : .2+.75*Math.sin(2*t+i)**4;
            g.fillStyle = ['#ffe19d','#fff',style.light][i%3];
            skinArt.star(g,x,y,spark ? .061*(1-age) : .007+f**4*.038);
        }
        g.restore();

        const yaw = .25+.13*Math.sin(t), pitch = .23;
        g.rotate(-.09 + .049*Math.sin(t*2));
        const pop = unit * (1 + .48*pulse);
        g.scale(pop,pop);
        cells.forEach(([col,row],i) => {
            const flight = 1-clamp((t-.08*i)/.86)**2;
            const angle = i*tau/4-1.04+flight*1.92;
            // Use one perspective for the joined piece so adjacent edges meet.
            const targetX = (col+.5)*Math.cos(yaw);
            const targetY = (row+.5)*Math.cos(pitch)-(col+.5)*Math.sin(yaw)*Math.sin(pitch);
            const x = targetX*(1-flight)+Math.cos(angle)*flight*1.56;
            const y = targetY*(1-flight)+Math.sin(angle)*flight*1.56;
            g.save();
            g.translate(x,y);
            g.rotate(flight*(i%2 ? 1.4 : -1.4));
            const scale = (.5+.5*ease(t/.34))*(1-.23*flight);
            g.scale(scale,scale);
            cube(g,texture,color,yaw+flight*Math.cos(angle),pitch+.62*flight,
                (t-1.89)*6-col-.5-row*.38);
            if (t>1.1) {
                g.fillStyle = '#fff';
                skinArt.star(g,-.41,-.41,.04+.16*Math.sin(t*3+i)**10);
            }
            g.restore();
        });
    }

    function play(style,key) {
        if (scene.open) return;
        const index = skinArt.styles.indexOf(style);
        scene.style.setProperty('--tone',style.light);
        scene.style.setProperty('--atlas-x',index%2?'100%':'0%');
        scene.style.setProperty('--atlas-y',Math.floor(index/2)*50+'%');
        title.textContent = style.name;
        button.textContent = reduced.matches ? 'Продолжить' : 'Пропустить';
        scene.showModal();
        timer = setTimeout(skip, reduced.matches ? 2400 : 3700);
        chime();
        const color = SHAPES[key].color;
        const cells = skinArt.blocks(key);
        const unit = key === 'I' ? .42 : .51;
        const texture = document.createElement('canvas');
        texture.width = texture.height = 160;
        skinArt.draw(texture.getContext('2d'),0,0,160,color,style.id);
        const g = canvas.getContext('2d');
        const start = performance.now();
        function tick(now) {
            const t = reduced.matches ? 2.5 : (now-start)/1000;
            paint(g,style,cells,color,texture,unit,t);
            if (t>1.18 && button.textContent !== 'Продолжить') button.textContent = 'Продолжить';
            if (!reduced.matches) frame = requestAnimationFrame(tick);
        }
        newSize();
        tick(start);
    }
    function newSize() {
        const scale = Math.min(devicePixelRatio, 2, 1720 / Math.max(canvas.clientWidth,canvas.clientHeight));
        canvas.width = Math.round(canvas.clientWidth*scale);
        canvas.height = Math.round(canvas.clientHeight*scale);
    }
    window.addEventListener('resize', () => {
        if (scene.open) {
            if (reduced.matches) skip();
            else newSize();
        }
    });
    return {play,skip};
})();
