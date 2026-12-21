// Game tiles and the showroom share one material library. Only moving layers repaint.
const skinArt = (() => {
    const styles = [
        { id:'neon', name:'Кибернеон', price:2000, originalPrice:100, light:'#15f6ff', hero:'T', text:'Неоновые контуры и светящиеся микросхемы.' },
        { id:'galaxy', name:'Галактика', price:3000, originalPrice:150, light:'#b491ff', hero:'J', text:'Звёздные скопления под космическим стеклом.' },
        { id:'crystal', name:'Призма', price:4000, originalPrice:200, light:'#77dfff', hero:'S', text:'Ледяные грани с радужными бликами.' },
        { id:'forge', name:'Кузница', price:5000, originalPrice:250, light:'#ff9b3d', hero:'L', text:'Медная броня с раскалённым сердечником.' },
        { id:'forest', name:'Лесные огни', price:7000, originalPrice:300, light:'#6bf9a3', hero:'S', text:'Светлячки, молодая листва и капли росы.' },
        { id:'arcade', name:'Синтвейв', price:8000, originalPrice:350, light:'#ff70b6', hero:'Z', text:'Полосатый закат и помехи старых мониторов.' },
        { id:'classic', name:'Зимняя классика', price:0, light:'#89dfff', hero:'O', text:'Праздничные блоки с морозными бликами.' }
    ];
    const cache = new Map();
    function draw(ctx,x,y,size,color,id) {
        const key=id+color;
        if (!cache.has(key)) cache.set(key,tileMaterial.tile(id,color));
        ctx.drawImage(cache.get(key),x,y,size,size);
    }
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const screens=new Map();
    const shop=document.getElementById('skinShop');
    const detail=document.getElementById('shopDetail');
    let frame=0, last=0, celebratoryStart=-Infinity;

    function star(g,x,y,size) {
        g.beginPath();
        for(let i=0;i<8;i++) {
            const r=i%2?size*.22:size;
            g.lineTo(x+Math.cos(i*Math.PI/4)*r,y+Math.sin(i*Math.PI/4)*r);
        }
        g.closePath();
        g.fill();
    }
    const fraction=v=>v-Math.floor(v);
    function atmosphere(g,id,t,w,h,c) {
        g.save();
        g.globalCompositeOperation='lighter';
        g.fillStyle=c;
        g.strokeStyle=c;
        const speed={neon:1.35,forge:.31,forest:.08,classic:.18}[id] || .035;
        for(let i=0;i<38;i++) {
            const f=fraction(i*.71543+.37);
            const x=fraction(i*.61803+.71)*w;
            const rise=fraction(i*.313+speed*t*(f+.55));
            const y=h*(1-rise);
            const light=(1+Math.sin(2.1*t+17*i))*.5;
            g.globalAlpha=.18+.6*light;
            if(id==='forge'){
                g.fillStyle=i%2?'#ffc068':'#ff5822';
                g.globalAlpha*=rise<.7?1:1-(rise-.7)/.3;
                g.fillRect(x+Math.sin(i+t*4)*w*.019,y,2+f*2,3+f*6);
            } else if(id==='neon') {
                const u=x+rise*30;
                g.globalAlpha*=.65;
                g.lineWidth=1+f;
                g.beginPath();g.moveTo(u,h-y);g.lineTo(u+2,h-y+16*f);g.stroke();
            } else if(id==='forest') {
                const u=x+Math.sin(i+t*1.25)*w*.064;
                g.fillStyle=i%3?'#e7ff78':'#61fdbc';
                g.globalAlpha*=.18;
                g.beginPath();g.arc(u,y,6+f*6,0,Math.PI*2);g.fill();
                g.globalAlpha*=5;
                g.beginPath();g.arc(u,y,1.2+f*2,0,Math.PI*2);g.fill();
            } else if(id==='arcade') {
                g.fillStyle=i%2?'#ff68e8':'#1ce7ff';
                g.globalAlpha*=Math.max(0,Math.sin(i*.83+t*4))*.8;
                g.fillRect(fraction(x/w+t*(.4+f))*w,h*f,20+f*44,1+i%3);
            } else {
                g.fillStyle='#f6faff';
                const py=id==='classic'?h-y:h*fraction(i*.327);
                star(g,x,py,1+light**6*8*f);
            }
        }
        if(id==='galaxy'){
            const p=fraction(t*.25)*3.8;
            if(p<1.3){
                const x=w*(1-p), y=h*(.05+p*.7);
                g.globalAlpha=1;
                const tail=g.createLinearGradient(x,y,x+120,y-54);
                tail.addColorStop(0,'#ffffff');tail.addColorStop(1,'#b591ff00');
                g.strokeStyle=tail;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(x+120,y-54);g.stroke();
                star(g,x,y,7);
            }
        }
        g.restore();
    }

    function blocks(key) {
        const cells=[];
        const rows=SHAPES[key].shape.filter(row=>row.some(Boolean));
        rows.forEach((row,i)=>row.forEach((v,j)=>{
            if(v) cells.push([j-row.length/2,i-rows.length/2]);
        }));
        return cells;
    }

    function thumbnail(canvas,style,key) {
        const g=canvas.getContext('2d');
        g.clearRect(0,0,120,80);
        const u=key==='I'?26:31;
        for(const [a,b] of blocks(key)) drawTile(g,60+a*u,40+b*u,u,SHAPES[key].color,false,style.id);
    }

    // Orthographic projection of the front face and exposed side walls of a cube.
    function piece(g,stage,t,w,h,now) {
        const {style,key,cells,large,phase,hover,born}=stage;
        const color=SHAPES[key].color;
        const elapsed=reduced.matches?1:Math.min(1,(now-born)/340);
        const scale=1-.18*(1-elapsed)**3;
        const width=key==='I'?4:key==='O'?2:3;
        const size=Math.min(w*(large ? .61 : .59)/width,h*(large ? .285 : .238)) * scale * (hover?1.055:1);
        const turn=.24*Math.sin(t*.89+phase)+stage.tilt;
        const pitch=-.17+.054*Math.cos(t*1.21+phase);
        const roll=.068*Math.sin(t*.97+phase)-.045;
        const depthX=.67*Math.tan(turn),depthY=-.71*Math.tan(pitch);
        const x=w*.5,y=h*(large ? .46 : .391)+Math.sin(t*1.59+phase)*size*.065;
        g.save();
        g.translate(x,y);
        g.rotate(roll);
        g.scale(size,size);
        g.transform(Math.cos(turn),Math.sin(turn)*Math.sin(pitch),0,Math.cos(pitch),0,0);
        g.translate(-depthX*.5,-depthY*.5);
        const halo=g.createRadialGradient(0,0,.1,0,0,2.18);
        halo.addColorStop(0,color+'96');halo.addColorStop(1,color+'00');
        g.fillStyle=halo;
        g.fillRect(-2.2,-2.2,4.4,4.4);
        function side(ax,ay,bx,by,shade){
            g.beginPath();
            g.moveTo(ax,ay);g.lineTo(bx,by);g.lineTo(bx+depthX,by+depthY);g.lineTo(ax+depthX,ay+depthY);
            g.closePath();g.fillStyle=color;g.fill();
            g.fillStyle=shade;g.fill();
            g.strokeStyle=color+'77';g.lineWidth=.014;g.stroke();
        }
        for(const [a,b] of cells){
            const end=depthX>0?a+1:a;
            side(end,b,end,b+1,'#060a2dc9');
            side(a,b+1,a+1,b+1,'#06072ead');
        }
        for(const [a,b] of cells) {
            g.save();
            g.translate(a,b);
            g.scale(1/96,1/96);
            drawTile(g,0,0,96,SHAPES[key].color,false,style.id);
            if(!reduced.matches) {
                const start=(fraction(t*.194+phase)*9-4.5-a-.31*b)*96;
                if(start > -60 && start < 160) {
                    const gleam=g.createLinearGradient(start-27,0,start+23,28);
                    gleam.addColorStop(0,'#ffffff00');gleam.addColorStop(.53,'#ffffff80');gleam.addColorStop(1,'#ffffff00');
                    g.fillStyle=gleam;g.fillRect(5,5,86,86);
                }
            }
            g.restore();
        }
        g.fillStyle='#ffffff';
        const peak=Math.max(0, Math.sin(t*2.47+phase))**12;
        star(g,cells[0][0]+.12,cells[0][1]+.1,.04+peak*.21);
        g.restore();
    }

    function burst(g,w,h,t,color) {
        if(t>=1 || reduced.matches) return;
        g.save();
        g.globalAlpha=1-t*t;
        for(let i=0;i<46;i++){
            const angle=i*2.4,r=h*(.14+(.6+fraction(i*.553)*.6)*(1-(1-t)**2));
            const x=w*.5+Math.cos(angle)*r,y=h*.45+Math.sin(angle)*r+t*t*h*.48;
            g.fillStyle=['#fff','#ffd469',color][i%3];
            star(g,x,y,(1-t)*13+1);
        }
        g.restore();
    }
    function paintScreen(s,now) {
        const {canvas,style,large}=s;
        const g=canvas.getContext('2d');
        const h=canvas.height,w=canvas.width;
        const t=reduced.matches?0:now/1000;
        g.clearRect(0,0,w,h);
        atmosphere(g,style.id,t,w,h,style.light);
        piece(g,s,t,w,h,now);
        if(large) burst(g,w,h,(now-celebratoryStart)/920,style.light);
    }

    const observer=new ResizeObserver(entries=>{
        for(const {target,contentRect:r} of entries) {
            const s=screens.get(target);
            if(!s || !r.width || !r.height) continue;
            const scale=Math.min(2,Math.max(1.3,devicePixelRatio),(s.large?1024:500)/r.width);
            target.width=Math.round(scale*r.width);
            target.height=Math.round(scale*r.height);
            paintScreen(s,performance.now());
        }
    });
    function preview(canvas,style,large=false,key=style.hero) {
        const index=styles.indexOf(style);
        const panel=canvas.parentElement;
        panel.style.setProperty('--tone',style.light);
        panel.style.setProperty('--atlas-x',index%2?'100%':'0%');
        panel.style.setProperty('--atlas-y',Math.floor(index/2)*50+'%');
        panel.classList.toggle('classic-art',style.id==='classic');
        const s={canvas,style,key,large,phase:index*1.45+.65,cells:blocks(key),tilt:0,hover:false,born:performance.now()};
        screens.set(canvas,s);
        observer.observe(canvas);
        panel.onpointermove=e=>{
            if(e.pointerType==='touch'||reduced.matches)return;
            const r=panel.getBoundingClientRect();
            s.tilt=((e.clientX-r.left)/r.width-.5)*.51;
            s.hover=true;
        };
        panel.onpointerleave=()=>{s.tilt=0;s.hover=false;};
        paintScreen(s,s.born);
    }
    function step(now) {
        if (!shop.open || document.hidden || reduced.matches || document.getElementById('unlock').open) return;
        frame=requestAnimationFrame(step);
        if (now-last<32) return;
        last=now;
        for(const s of screens.values()) {
            if (s.large!==detail.hidden && !s.canvas.parentElement.hidden) paintScreen(s,now);
        }
    }
    function refresh() {
        cancelAnimationFrame(frame);
        if (!shop.open || document.hidden) return;
        last=0;
        for(const s of screens.values()) if(s.large!==detail.hidden) paintScreen(s,performance.now());
        if(!reduced.matches) frame=requestAnimationFrame(step);
    }
    function celebrate() { celebratoryStart=performance.now(); }
    document.addEventListener('visibilitychange',refresh);
    reduced.addEventListener('change',refresh);
    return {styles,draw,preview,thumbnail,refresh,celebrate,blocks,star};
})();
