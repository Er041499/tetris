// Transient effects share the game's render loop and never delay spawning or input.
const gameFX = (() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const unit = BLOCK_SIZE;
    const width = canvas.width;
    const effects = [];
    let reward = null;

    function reset() {
        effects.length = 0;
        reward = null;
    }

    function add(duration, paint) {
        if (effects.length >= 8) effects.shift();
        effects.push({start: performance.now(), duration, paint});
    }

    function render() {
        if (!effects.length && !reward) return;
        const now = performance.now();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = effects.length - 1; i >= 0; i--) {
            const effect = effects[i];
            const t = (now - effect.start) / effect.duration;
            if (t >= 1 || reduced.matches) effects.splice(i, 1);
            else effect.paint(t);
        }
        ctx.restore();
        if (reward) {
            const age = now - reward.start;
            if (age > 950) reward = null;
            else drawReward(age / 950);
        }
    }

    // Tiny four-point glints and short ballistic trails instead of a blur per particle.
    function sparks(x, y, color, force, glint) {
        return {
            x, y, color, glint,
            dx: (Math.random() - .5) * force * 1.6,
            dy: -(Math.random() * .85 + .25) * force,
            speed: 1 + Math.random() * .65
        };
    }

    function scatter(points, t) {
        for (const p of points) {
            const k = t * p.speed;
            if (k >= 1) continue;
            const x = p.x + p.dx * k;
            const y = p.y + p.dy * k + 38 * k * k;
            ctx.globalAlpha = 1 - k * k;
            if (p.glint) {
                const r = (1 - k) * 5;
                ctx.fillStyle = p.color;
                ctx.fillRect(x - r, y - .7, r * 2, 1.4);
                ctx.fillRect(x - .7, y - r, 1.4, r * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x - 1, y - 1, 2, 2);
            } else {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 1.7;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x - p.dx * .09, y - (p.dy + 76 * k) * .09);
                ctx.stroke();
            }
        }
    }

    function land(piece, distance) {
        if (reduced.matches) return;
        const {matrix, color} = piece;
        const columns = [], points = [];
        const length = Math.min(7, distance) * unit;
        for (let i = 0; i < matrix[0].length; i++) {
            const first = matrix.findIndex(row => row[i]);
            if (first < 0) continue;
            let last = matrix.length - 1;
            while (!matrix[last][i]) last--;
            const x = (piece.x + i) * unit;
            const top = (piece.y + first) * unit;
            const bottom = (piece.y + last + 1) * unit - 2;
            const trail = ctx.createLinearGradient(0, top - length, 0, top);
            trail.addColorStop(0, color + '00');
            trail.addColorStop(1, color);
            columns.push({x, top, bottom, trail});
            // Only throw sparks from cells touching the floor or the stack.
            if (board[piece.y + last + 1] && !board[piece.y + last + 1][piece.x + i]) continue;
            for (let j = 0; j < (distance ? 6 : 3); j++) {
                points.push(sparks(x + Math.random() * unit, bottom, color, distance ? 52 : 30, j % 3 === 0));
            }
        }
        add(440, t => {
            const fade = Math.max(0, 1 - 2.2 * t);
            if (fade) for (const {x, top, bottom, trail} of columns) {
                if (length) {
                    const h = length * fade;
                    ctx.fillStyle = trail;
                    ctx.globalAlpha = .24 * fade;
                    ctx.fillRect(x + 2, top - h, unit - 4, h);
                    ctx.globalAlpha = .85 * fade;
                    ctx.fillRect(x + 4, top - h, 1.5, h);
                    ctx.fillRect(x + unit - 6, top - h * .68, 1, h * .68);
                }
                ctx.fillStyle = color;
                ctx.globalAlpha = fade * .28;
                ctx.fillRect(x, bottom - 5, unit, 7);
                ctx.fillStyle = '#fff';
                ctx.globalAlpha = fade * .8;
                ctx.fillRect(x, bottom - 1, unit, 2);
            }
            scatter(points, t);
        });
    }

    function clearRows(rows, coins) {
        const start = performance.now();
        // Coalesce quick successive clears so their labels cannot overlap.
        if (reward && start - reward.start < 650) coins += reward.coins;
        reward = {start, coins, y: Math.max(116, Math.min(...rows) * unit - 25)};
        if (reduced.matches) return;
        const points = [];
        const centers = rows.map(row => (row + .5) * unit);
        rows.forEach((row,i) => {
            board[row].forEach((cell,col) => {
                for (let j = 0; j < 3; j++) {
                    points.push(sparks((col + Math.random()) * unit, centers[i], cell.color, 88, j === 0));
                }
            });
        });
        add(640, t => {
            const k = Math.min(1, t * 3);
            if (k < 1) for (const y of centers) {
                const r = (1 - k) * unit / 2;
                ctx.globalAlpha = (1 - k) * .35;
                ctx.fillStyle = '#74dfff';
                ctx.fillRect(0, y - r, width, r * 2);
                ctx.globalAlpha = .85 * (1 - k);
                ctx.fillStyle = '#fffde5';
                const span = width * (1 - (1 - k) ** 3);
                ctx.fillRect((width - span) / 2, y - 1.5, span, 3);
            }
            scatter(points, t);
        });
    }

    function drawReward(t) {
        ctx.save();
        const rise = reduced.matches ? 0 : 26 * (1 - (1 - t) ** 3);
        ctx.translate(width / 2, reward.y - rise);
        ctx.globalAlpha = reduced.matches ? 1 : Math.min(1, (1 - t) * 4);
        ctx.fillStyle = '#101936f2';
        ctx.strokeStyle = '#ffdc81';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-39, -15, 78, 30, 15);
        else ctx.rect(-39, -15, 78, 30);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe499';
        ctx.font = 'bold 18px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+' + reward.coins, -10, 6);
        ctx.fillStyle = '#ffb928';
        ctx.strokeStyle = '#fff4ac';
        ctx.beginPath();
        ctx.arc(20, 0, 8, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#bd6008';
        ctx.fillRect(19, -4, 2, 8);
        ctx.restore();
    }

    // Keep the sparkle trail outside the moving piece. No light on the ghost or settled pile.
    function aura(piece, skin) {
        if (skin==='classic' || reduced.matches) return;
        const t=performance.now()*.001;
        const cells=piece.matrix;
        const color=piece.color;
        ctx.save();
        ctx.globalCompositeOperation='lighter';
        for(let x=0;x<cells.length;x++){
            const top=cells.findIndex(row=>row[x]);
            if(top<0)continue;
            const px=(piece.x+x)*unit, py=(piece.y+top)*unit;
            const light=ctx.createLinearGradient(0,py-28,0,py);
            light.addColorStop(0,color+'00');
            light.addColorStop(1,color+'4c');
            ctx.globalAlpha=1;
            ctx.fillStyle=light;
            ctx.fillRect(px+1,py-28,unit-2,28);
            for(let i=0;i<3;i++){
                const k=(t*(skin==='forest'?.53:1.18)+x*.37+i*.31)%1;
                const u=px+unit*(.5+.4*Math.sin(21*i+x*5+t*1.6));
                const v=py-3-31*k;
                ctx.globalAlpha=(1-k)*.83;
                if(skin==='neon'||skin==='arcade'){
                    ctx.fillStyle=i===0?'#5fe9ff':color;
                    if(skin==='arcade')ctx.fillRect(u-3,v,7,1.5);
                    else ctx.fillRect(u,v-5,1.3,7);
                }else if(skin==='forest'||skin==='forge'){
                    ctx.fillStyle=skin==='forest'?'#dfff77':'#ffaf31';
                    ctx.beginPath();
                    ctx.arc(u,v,1.7*(1-k)+.4,0,Math.PI*2);ctx.fill();
                }else{
                    ctx.fillStyle='#f4fbff';
                    ctx.fillRect(u-2,v-.5,4,1);
                    ctx.fillRect(u-.5,v-2,1,4);
                }
            }
        }
        ctx.restore();
    }
    return {reset, land, clearRows, render, aura};
})();
