// Draw at a fixed resolution once. The renderer reuses each texture across all cells.
const tileMaterial = (() => {
    const size = 128;
    const tau = Math.PI * 2;

    // Blend smooth noise at several scales into a band of interstellar dust.
    function nebula(g, rgb, random) {
        const pixels = g.createImageData(size, size);
        const noise = Float32Array.from({length: 64 * 64}, random);
        function sample(x, y) {
            const i = Math.floor(x), j = Math.floor(y);
            const u = x - i, v = y - j;
            const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
            const p = (i & 63) + (j & 63) * 64;
            const q = ((i + 1) & 63) + (j & 63) * 64;
            return (1-b) * (noise[p]*(1-a) + noise[q]*a) +
                b * (noise[(p+64)&4095]*(1-a) + noise[(q+64)&4095]*a);
        }
        const tilt = .42 + .55 * random();
        for (let y=0; y<size; y++) {
            for (let x=0; x<size; x++) {
                const scale = sample(x/34, y/34) * .5 + sample(x/16, y/16) * .26 +
                    sample(x/7, y/7) * .14 + sample(x/3, y/3) * .1;
                const dx=x-64, dy=y-64;
                const d = (dy + tilt*dx + 12*Math.sin(dx/21) + 68*(scale-.5));
                const band = Math.exp(-d*d/470);
                const brightness = .05 + .34*scale + 1.35*scale*band;
                const core = Math.pow(band, 4) * scale * .8;
                const dust = 18 * random();
                const index = (y*size + x)*4;
                pixels.data[index]   = rgb[0]*brightness + 245*core + dust;
                pixels.data[index+1] = rgb[1]*brightness + 163*core + dust;
                pixels.data[index+2] = rgb[2]*brightness + 34 + 160*core + dust;
                pixels.data[index+3] = 255;
            }
        }
        g.putImageData(pixels,0,0);
    }

    function tile(id, color) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const g = canvas.getContext('2d');
        const rgb = color.slice(1).match(/../g).map(s => parseInt(s,16));
        let seed = parseInt(color.slice(1),16) || 1;
        const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
        const tint = (strength, base=255) => '#' + rgb.map(v =>
            Math.round(v*(1-strength)+base*strength).toString(16).padStart(2,'0')).join('');
        const dark = tint(.73,0), shade = tint(.42,0), pale = tint(.66);
        const white = '#ffffff';
        function ramp(x,y,u,v,...colors) {
            const grad = g.createLinearGradient(x,y,u,v);
            colors.forEach((c,i) => grad.addColorStop(i/(colors.length-1),c));
            return grad;
        }
        function radial(x,y,r,...colors) {
            const grad = g.createRadialGradient(x,y,0,x,y,r);
            colors.forEach((c,i) => grad.addColorStop(i/(colors.length-1),c));
            return grad;
        }
        function path(points) {
            g.beginPath();
            for (let i=0;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
        }
        function stroke(c,w) {
            g.strokeStyle=c; g.lineWidth=w; g.stroke();
        }
        function line(c,w,...points) { path(points); stroke(c,w); }
        function poly(c,...points) { path(points); g.fillStyle=c; g.fill(); }
        function rect(x,y,w,h,c) { g.fillStyle=c; g.fillRect(x,y,w,h); }
        function disk(x,y,r,c) {
            g.beginPath(); g.arc(x,y,r,0,tau); g.fillStyle=c; g.fill();
        }
        function cut(inset,r) {
            const a=inset,b=size-a;
            path([a+r,a,b-r,a,b,a+r,b,b-r,b-r,b,a+r,b,a,b-r,a,a+r]);
            g.closePath();
        }
        function edge(inset,r,c,w) { cut(inset,r); stroke(c,w); }
        function bloom(x,y,r,c) { disk(x,y,r,radial(x,y,r,c,c.slice(0,7)+'00')); }
        function glint(x,y,r,c=white) {
            bloom(x,y,r*1.7,c+'90');
            const d=r*.17;
            poly(white,x-r,y,x-d,y-d,x,y-r*1.45,x+d,y-d,x+r,y,x+d,y+d,x,y+r*1.45,x-d,y+d);
        }
        function trim(r) {
            g.globalCompositeOperation='destination-in';
            cut(3,r); g.fillStyle=white; g.fill();
            g.globalCompositeOperation='source-over';
        }

        function neon() {
            rect(0,0,128,128,radial(65,57,71,'#03071c',dark,color));
            edge(9,13,color,14);
            edge(9,13,pale,6);
            edge(9,13,white,2.8);
            edge(18,9,dark,3);
            edge(21,7,color,1.8);
            // Short parallel PCB traces carved into the smoked glass.
            for (let j=0;j<2;j++) {
                g.save(); g.translate(64,64); g.rotate(j*Math.PI); g.translate(-64,-64);
                line(color+'a9',2,24,81,37,81,49,69,65,69);
                line(color+'79',2,24,87,40,87,51,76,73,76,84,65);
                disk(65,69,3,color); disk(84,65,2.7,pale);
                line(pale,3,24,43,24,32,32,24,54,24);
                g.restore();
            }
            poly(ramp(22,18,52,66,pale+'a7',white+'08'),23,33,33,23,92,23,23,92);
            poly(white+'18',23,97,97,23,105,23,23,105);
            bloom(19,21,39,color+'a0'); glint(23,10,7,pale);
            trim(14);
        }

        function galaxy() {
            nebula(g,rgb,random);
            bloom(28,33,38,'#792eff83');
            bloom(91,95,42,color+'a8');
            for (let i=0;i<108;i++) {
                const r=random();
                disk(5+random()*118,5+random()*118,.4+r*1.2,i%3 ? '#ffffffbc' : pale);
            }
            glint(82+random()*16,24+random()*13,9,pale);
            glint(26,75+random()*20,5);
            glint(50+random()*20,54+random()*21,7,pale);
            edge(7,5,color,8);
            edge(5,5,ramp(0,0,128,90,white,color,white,color,white),2);
            edge(12,4,'#09062c82',3);
            trim(6);
        }

        function crystal() {
            // The split facets refract light towards alternating edges.
            rect(0,0,128,128,color);
            const facets = [
                [white,pale,shade], [pale,color,'#f3faff'],
                [shade,dark,pale], [pale,shade,color],
                [dark,shade,pale], [pale,color,dark],
                [white,color,shade], [pale,white,color]
            ];
            for (let k=0;k<4;k++) {
                g.save();g.translate(64,64);g.rotate(k*Math.PI/2);g.translate(-64,-64);
                poly(ramp(7,8,109,55,...facets[k*2]),4,4,64,4,64,30,35,35);
                poly(ramp(67,5,118,29,...facets[k*2+1]),64,4,124,4,93,35,64,30);
                poly(ramp(4,4,55,43,pale,shade+'66'),4,4,62,28,35,35);
                line(white+'9f',1.5,6,6,35,35,64,30,93,35);
                g.restore();
            }
            poly(ramp(30,26,86,99,white,color,shade,color,pale),
                35,35,64,30,93,35,98,64,93,93,64,98,35,93,30,64);
            poly(ramp(38,29,89,89,'#ffffffbf',white+'00'),35,35,64,30,93,35,35,93,30,64);
            poly(pale+'6d',35,93,64,98,93,93,98,64);
            line(white+'ce',1.5,30,64,35,35,64,30,93,35);
            edge(5,4,ramp(0,0,96,128,white,pale,color,white),4);
            glint(21,15,13); glint(105,101,7,pale);
            trim(6);
        }

        function forge() {
            const brass = ramp(4,6,108,122,'#fff2bc','#bd6a29','#ffd488','#763815','#2c1410','#f29649');
            rect(0,0,128,128,ramp(12,3,99,122,'#b17140','#43231c','#954820','#2a1413'));
            for(let i=0;i<300;i++)
                rect(random()*128,random()*128,1+random()*5,1,i%2?'#fff4a632':'#20071355');
            edge(8,9,brass,9); edge(15,6,'#331712',3);
            disk(64,65,47,'#230f0d');
            for (let i=0;i<16;i++) {
                g.save(); g.translate(64,64); g.rotate(i*tau/16);
                rect(-5,-49,10,9,'#a56737');
                rect(-5,-49,10,2,'#f5c686');
                g.restore();
            }
            disk(64,64,43,brass); disk(64,64,39,'#341309');
            disk(64,64,36,radial(56,55,46,white,pale,color,shade,dark));
            bloom(64,64,49,color+'92');
            g.save();g.beginPath();g.arc(64,64,35,0,tau);g.clip();
            for(let y=38;y<=95;y+=10)line(dark+'47',2,24,y,105,y);
            g.restore();
            disk(49,45,7,white+'a6');
            glint(77,79,5,pale);
            for(const x of [20,108])for(const y of [20,108]){
                disk(x,y+1,8,'#160e0c');
                disk(x,y,6,radial(x-2,y-3,9,'#fff8c7','#dea568','#5e2d15'));
                line('#351910',2,x-3,y+3,x+3,y-3);
            }
            trim(11);
        }

        function forest() {
            rect(0,0,128,128,radial(55,35,94,pale,color,dark,'#021a26'));
            edge(7,12,pale,3);
            edge(11,9,color,3);
            // Translucent seed, leaf veins, moss and a pair of climbing vines.
            g.fillStyle=radial(49,49,53,pale,color,dark);
            g.beginPath();
            g.moveTo(85,24); g.bezierCurveTo(92,60,93,96,38,94);
            g.bezierCurveTo(22,50,60,48,85,24); g.fill(); stroke(pale,2.8);
            line(pale,3,29,105,49,81,71,57,85,24);
            line(pale+'cd',2,47,57,48,81,77,75);
            line(pale+'cd',2,64,48,65,63,80,55);
            for(let side=0;side<2;side++){
                g.save();
                if(side){ g.translate(128,128);g.rotate(Math.PI); }
                g.beginPath();g.moveTo(6,89);g.bezierCurveTo(35,48,-12,4,79,9);
                stroke('#073233',10);stroke('#92bf2d',4);
                for(const [x,y,a,s] of [[10,57,2.2,17],[15,47,.8,22],[24,22,.4,19],[44,9,.58,22],[58,11,-.23,22]]) {
                    g.save();g.translate(x,y);g.rotate(a);
                    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(s*.3,-s*.68,s,0);g.quadraticCurveTo(s*.35,s*.65,0,0);
                    g.fillStyle=ramp(0,-s*.25,0,s*.25,'#f1ffa0','#a3e42e','#14673c');g.fill();
                    g.restore();
                }
                g.restore();
            }
            for(const [x,y] of [[98,33],[29,74],[101,82],[69,16],[54,105]]) {
                bloom(x,y,14,'#d3ff5bde');disk(x,y,3,'#fffbc5');
            }
            glint(81,40,8);glint(39,87,6,pale);
            trim(13);
        }

        function arcade() {
            rect(4,4,120,120,ramp(64,9,64,116,dark,shade,'#170e39','#130622'));
            // Striped synth sun above the receding grid.
            disk(64,61,40,ramp(64,20,64,93,pale,color,color,shade));
            for (let i=0;i<6;i++)rect(20,43+i*7,88,1+i*.7,'#120d3b');
            rect(8,81,112,38,'#0e0929');
            for(let j=-4;j<=4;j++)line(color,1.5,64+j*8,81,64+j*26,116);
            for(const y of [82,88,98,112])line(color+'cf',2,10,y,118,y);
            for(let i=0;i<18;i++)rect(12,12+i*6,104,2,'#100e332a');
            edge(7,0,color,7);edge(13,0,pale,2);
            rect(1,29,7,80,'#11fdf2');rect(120,10,7,87,'#ff1577');
            rect(1,41,24,6,'#02fff0');rect(14,35,21,3,pale);
            rect(102,67,26,6,'#ff1483');rect(88,74,21,3,white);
            rect(15,16,22,4,white);rect(103,98,6,6,pale);
        }

        const draw = { neon, galaxy, crystal, forge, forest, arcade }[id];
        if (draw) draw();
        else rect(3,3,122,122,color);
        return canvas;
    }
    return { tile };
})();
