(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const rad = a => a * Math.PI / 180;
  const cos = a => Math.cos(rad(a)), sin = a => Math.sin(rad(a));
  const norm = a => ((a % 360) + 360) % 360;
  const angleDiff = (a,b) => Math.abs(((a-b+540)%360+360)%360-180);
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const icons = {
    folder:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
    ruler:'<path d="m3 16 13-13 5 5L8 21zM7 12l3 3m1-7 3 3m1-7 3 3"/>',
    external:'<path d="M13 5h6v6m0-6-9 9M9 5H5v14h14v-4"/>',
    layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    undo:'<path d="m8 5-5 5 5 5M3 10h11a6 6 0 0 1 6 6v3"/>',
    redo:'<path d="m16 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v3"/>',
    grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
    fit:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
    mouse:'<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 2v7"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v1"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
  document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML=icon(el.dataset.icon);});
  const parts = {
    straight:{name:'Straight',detail:'16 studs · S16'},
    curve:{name:'Curved',detail:'R40 · 22.5°'},
    curve56:{name:'Curved R56',detail:'R56 · 22.5°'},
    curve72:{name:'Curved R72',detail:'R72 · 11.25°'},
    left:{name:'Left switch',detail:'32 studs · Left'},
    right:{name:'Right switch',detail:'32 studs · Right'},
    crossover:{name:'Double crossover',detail:'32 × 24 studs · 4 ends'}
  };
  const mk = (tag,attrs={}) => {
    const e=document.createElementNS(NS,tag);
    for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
    return e;
  };
  const linePath = pts => pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+' '+p.y.toFixed(3)).join(' ');
  const straight = len => [{x:0,y:0,a:0},{x:len,y:0,a:0}];
  function curve(sign=1,radius=40,sector=22.5) {
    return Array.from({length:25},(_,i)=>{
      const a=sign*sector*i/24;
      return {x:radius*sin(Math.abs(a)),y:sign*radius*(1-cos(a)),a};
    });
  }
  const isCurve = type => ['curve','curve56','curve72'].includes(type);
  function crossoverRoute(y0,y1) {
    // A smooth S route between the two parallel lines, tangent at both ends.
    return Array.from({length:33},(_,i)=>{
      const t=i/32, u=1-t, delta=y1-y0;
      const x=32*t;
      const y=y0+delta*(3*t*t-2*t*t*t);
      const slope=delta*(6*t-6*t*t)/32;
      return {x,y,a:Math.atan(slope)*180/Math.PI};
    });
  }
  function branch(sign) {
    const endY=16-40*(1-cos(22.5));
    const p0={x:0,y:0},p1={x:13,y:0},
      p2={x:32-12*cos(22.5),y:sign*(endY-12*sin(22.5))},p3={x:32,y:sign*endY};
    return Array.from({length:33},(_,i)=>{
      const t=i/32,u=1-t;
      const x=u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x;
      const y=u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y;
      const dx=3*u*u*(p1.x-p0.x)+6*u*t*(p2.x-p1.x)+3*t*t*(p3.x-p2.x);
      const dy=3*u*u*(p1.y-p0.y)+6*u*t*(p2.y-p1.y)+3*t*t*(p3.y-p2.y);
      return {x,y,a:Math.atan2(dy,dx)*180/Math.PI};
    });
  }
  function routes(p) {
    if(p.type==='straight') return [straight(16)];
    if(p.type==='curve') return [curve(p.flip?-1:1)];
    if(p.type==='curve56') return [curve(p.flip?-1:1,56,22.5)];
    if(p.type==='curve72') return [curve(p.flip?-1:1,72,11.25)];
    if(p.type==='crossover') return [
      straight(32),
      straight(32).map(q=>({...q,y:16})),
      crossoverRoute(0,16),crossoverRoute(16,0)
    ];
    return [branch(p.type==='left'?-1:1),straight(32)];
  }
  function localPorts(p) {
    if(p.type==='crossover') return [
      {x:0,y:0,a:180},{x:0,y:16,a:180},
      {x:32,y:0,a:0},{x:32,y:16,a:0}
    ];
    const paths=routes(p), ends=paths.map(path=>path[path.length-1]);
    return [{x:0,y:0,a:180},...ends];
  }
  function transform(q,p) {
    return {x:p.x+q.x*cos(p.a)-q.y*sin(p.a),y:p.y+q.x*sin(p.a)+q.y*cos(p.a),a:norm(q.a+p.a)};
  }
  function ports(p) {return localPorts(p).map(q=>transform(q,p));}
  function offset(path,amount) {
    return path.map(p=>({x:p.x-sin(p.a)*amount,y:p.y+cos(p.a)*amount}));
  }
  function sleepers(path,spacing=2) {
    const result=[];
    let remaining=0.8;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],len=distance(a,b);
      while(remaining<=len) {
        const t=remaining/len;
        result.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,a:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI});
        remaining+=spacing;
      }
      remaining-=len;
    }
    return result;
  }
  function drawRoutes(g,paths,selected=false) {
    const colors=selected
      ? {edge:'#304b69',bed:'#648fbd',sleeper:'#426b97',railEdge:'#294968',rail:'#afd9ff'}
      : {edge:'#252d38',bed:'#667281',sleeper:'#414b59',railEdge:'#29323e',rail:'#c3cddc'};
    const stroke=(d,color,width)=>g.append(mk('path',{d,fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'butt','stroke-linejoin':'round'}));
    for(const path of paths) {
      const d=linePath(path);
      stroke(d,colors.edge,8); stroke(d,colors.bed,7.45);
    }
    for(const path of paths) for(const s of sleepers(path)) {
      const x=sin(s.a)*3.65,y=-cos(s.a)*3.65;
      g.append(mk('path',{d:'M'+(s.x+x)+' '+(s.y+y)+'L'+(s.x-x)+' '+(s.y-y),stroke:colors.sleeper,'stroke-width':0.92,'stroke-linecap':'round'}));
    }
    for(const path of paths) for(const side of [-2.5,2.5]){
      const rail=linePath(offset(path,side));
      stroke(rail,colors.railEdge,0.83);
      stroke(rail,colors.rail,0.39);
    }
  }
  function drawConnectionPoints(parent,points) {
    for(const q of points) parent.append(mk('circle',{
      cx:q.x,cy:q.y,r:1.15,fill:'#55aaff',stroke:'#ffffff','stroke-width':.45,'pointer-events':'none'
    }));
  }
  function drawPiece(p,opts={}) {
    const g=mk('g',{transform:'translate('+p.x+' '+p.y+') rotate('+p.a+')'});
    const paths=routes(p);
    drawRoutes(g,paths,opts.selected);
    if(opts.hit) {
      for(const path of paths) {
        const hit=mk('path',{d:linePath(path),fill:'none',stroke:'transparent','stroke-width':9,'class':'track-hit','data-id':p.id});
        g.append(hit);
      }
    }
    return g;
  }
  function center(p) {
    if(p.type==='crossover') return transform({x:16,y:8,a:0},p);
    const path=routes(p).at(-1);
    const end=path.at(-1);
    if(isCurve(p.type)) return transform(path[Math.floor(path.length/2)],p);
    return transform({x:end.x/2,y:0,a:0},p);
  }
  // Library illustrations use the same geometry as the canvas.
  function art(type) {
    const p={type,x:0,y:0,a:0},paths=routes(p);
    const all=paths.flat(),minX=Math.min(...all.map(q=>q.x))-4,maxX=Math.max(...all.map(q=>q.x))+4;
    const minY=Math.min(...all.map(q=>q.y))-4,maxY=Math.max(...all.map(q=>q.y))+4;
    const svg=mk('svg',{viewBox:[minX,minY,maxX-minX,maxY-minY].join(' '),'aria-hidden':'true'});
    const g=mk('g'); drawRoutes(g,paths);svg.append(g);return svg;
  }
  for(const [type,part] of Object.entries(parts)) {
    const button=document.createElement('button');
    button.className='part-card';button.draggable=true;button.dataset.type=type;
    button.innerHTML='<span class="part-art"></span><span class="part-copy"><strong>'+part.name+'</strong><small>'+part.detail+'</small></span>';
    button.querySelector('.part-art').append(art(type));
    button.addEventListener('click',()=>choose(type));
    button.addEventListener('dragstart',e=>{
      choose(type);e.dataTransfer.setData('text/plain',type);e.dataTransfer.effectAllowed='copy';
    });
    button.addEventListener('dragend',()=>clearPreview());
    $('libraryList').append(button);
  }
  const canvas=$('canvas'),world=$('world'),tracks=$('tracks'),preview=$('preview');
  let pieces=[],nextId=1,tool=null,rotation=0,flipped=false;
  const selected=new Set();
  const selectedPieces=()=>pieces.filter(p=>selected.has(p.id));
  let past=[],future=[],grid=true,ghost=null,gesture=null;
  let view={x:0,y:0,scale:3,w:1,h:1},fitOnResize=true;
  const storageKey='trackworks-layout-v1';
  function demo() {
    const list=[];let id=1;
    const add=(type,x,y,a)=>list.push({id:id++,type,x,y,a:norm(a)});
    for(const x of [-48,-32]) add('straight',x,-40,0);
    add('left',-16,-40,0);
    for(const x of [16,32]) add('straight',x,-40,0);
    let p={x:48,y:-40,a:0};
    const advance=(type,flip=false)=>{
      add(type,p.x,p.y,p.a);
      const path=routes({type,flip})[0];
      p=transform(path.at(-1),p);
    };
    for(let i=0;i<8;i++) advance('curve');
    for(let i=0;i<6;i++) advance('straight');
    for(let i=0;i<8;i++) advance('curve');
    // The branch is followed by an opposite-hand curve to return to parallel.
    const end=routes({type:'left'})[0].at(-1);
    p=transform(end,{x:-16,y:-40,a:0});
    advance('curve');advance('straight');advance('straight');
    return list;
  }
  const clone = a => a.map(p=>({...p}));
  function snapshot() {return clone(pieces);}
  function record(before) {past.push(before);if(past.length>100)past.shift();future=[];persist();render();}
  function persist() {
    try {localStorage.setItem(storageKey,JSON.stringify({version:2,pieces}));$('saveState').innerHTML='<i></i> Saved locally';}
    catch { $('saveState').innerHTML='<i></i> Local save unavailable'; }
  }
  function valid(data) {
    return data && [1,2].includes(data.version) && Array.isArray(data.pieces) && data.pieces.length<=3000 &&
      data.pieces.every(p=>p && Object.hasOwn(parts,p.type) && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      Number.isFinite(p.a) && Math.abs(p.x)<100000 && Math.abs(p.y)<100000);
  }
  function install(data) {
    pieces=data.pieces.map((p,i)=>({id:i+1,type:p.type,x:p.x,y:p.y,a:norm(p.a),flip:!!p.flip}));
    nextId=Math.max(nextId,pieces.length+1);selected.clear();choose(null);
  }
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(valid(saved)) install(saved); else {pieces=demo();nextId=pieces.length+1;}
  } catch {pieces=demo();nextId=pieces.length+1;}
  function render() {
    tracks.replaceChildren();
    for(const p of pieces) tracks.append(drawPiece(p,{hit:true,selected:selected.has(p.id)}));
    const selection=selectedPieces();
    for(const p of selection) drawConnectionPoints(tracks,ports(p));
    const counts=Object.fromEntries(Object.keys(parts).map(k=>[k,0]));
    pieces.forEach(p=>counts[p.type]++);
    $('statGrid').replaceChildren();
    for(const [type,part] of Object.entries(parts)) {
      const card=document.createElement('div');card.className='stat-card';
      const artBox=document.createElement('span');artBox.className='stat-icon';artBox.append(art(type));
      const copy=document.createElement('div');
      copy.innerHTML='<div class="stat-value">'+counts[type]+'</div><div class="stat-label">'+part.name+'</div>';
      card.append(artBox,copy);$('statGrid').append(card);
    }
    $('totalPill').textContent=pieces.length+' '+(pieces.length===1?'piece':'pieces')+' total';
    $('clearBtn').disabled=!pieces.length;
    $('undoBtn').disabled=!past.length;$('redoBtn').disabled=!future.length;
    $('selectionBar').hidden=!selection.length;
    if(selection.length) {
      $('selectionName').textContent=selection.length===1?parts[selection[0].type].name:selection.length+' pieces selected';
      $('flipBtn').disabled=selection.length===1 && ['straight','crossover'].includes(selection[0].type);
    }
    updateView();
  }
  function updateView() {
    const {w,h,x,y,scale}=view;
    canvas.setAttribute('viewBox','0 0 '+w+' '+h);
    world.setAttribute('transform','translate('+w/2+' '+h/2+') scale('+scale+') translate('+(-x)+' '+(-y)+')');
    const bounds={x:x-w/scale/2-2,y:y-h/scale/2-2,width:w/scale+4,height:h/scale+4};
    for(const id of ['gridRect','dotRect']) {
      for(const [k,v] of Object.entries(bounds)) $(id).setAttribute(k,v);
      $(id).style.display=grid?'':'none';
    }
    $('zoomLabel').textContent=Math.round(scale/3*100)+'%';
    const label=$('scaleLabel');
    label.textContent='16 studs';label.style.setProperty('--bar-width',16*scale+'px');
    label.style.setProperty('min-width',Math.max(45,16*scale+16)+'px');
  }
  function fit() {
    if(!pieces.length) {view.x=0;view.y=0;view.scale=3;updateView();return;}
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const p of pieces) for(const path of routes(p)) for(const q of path) {
      const v=transform(q,p);
      minX=Math.min(minX,v.x-5);maxX=Math.max(maxX,v.x+5);
      minY=Math.min(minY,v.y-5);maxY=Math.max(maxY,v.y+5);
    }
    view.x=(minX+maxX)/2;view.y=(minY+maxY)/2;
    view.scale=Math.max(.15,Math.min(12,(view.w-70)/(maxX-minX),(view.h-78)/(maxY-minY)));
    updateView();
  }
  function resize() {
    const r=canvas.getBoundingClientRect();view.w=Math.max(1,r.width);view.h=Math.max(1,r.height);
    if(fitOnResize) fit(); else updateView();
  }
  function toWorld(clientX,clientY) {
    const r=canvas.getBoundingClientRect();
    return {x:view.x+(clientX-r.left-view.w/2)/view.scale,y:view.y+(clientY-r.top-view.h/2)/view.scale};
  }
  function choose(type) {
    tool=type;selected.clear();rotation=0;flipped=false;clearPreview();hideSelectionBox();
    document.querySelectorAll('.part-card').forEach(el=>el.classList.toggle('active',el.dataset.type===type));
    canvas.classList.toggle('placing',!!type);
    $('modeLabel').textContent=type?'Place '+parts[type].name:'Select mode';
    $('placementControls').hidden=!type;
    $('toolFlip').disabled=type==='straight'||type==='crossover';
    render();
  }
  function clearPreview() {ghost=null;preview.replaceChildren();}
  function portIndex(exclude) {
    const all=[],buckets=new Map(),cell=.25;
    const key=(x,y)=>x+','+y;
    const cellAt=p=>[Math.floor(p.x/cell),Math.floor(p.y/cell)];
    for(const p of pieces) if(p.id!==exclude) for(const q of ports(p)) {
      const port={...q,id:p.id,occupied:false},[x,y]=cellAt(port),k=key(x,y);
      if(!buckets.has(k)) buckets.set(k,[]);
      buckets.get(k).push(port);all.push(port);
    }
    const near=p=>{
      const [x,y]=cellAt(p),found=[];
      for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++)
        for(const q of buckets.get(key(x+dx,y+dy))||[])
          if(distance(p,q)<.18) found.push(q);
      return found;
    };
    for(const p of all) p.occupied=near(p).some(q=>q.id!==p.id && angleDiff(p.a,q.a+180)<1);
    return {free:all.filter(p=>!p.occupied),near};
  }
  const SNAP_RADIUS=5;
  function propose(point,type,a,flip,exclude) {
    const base={type,x:0,y:0,a,flip};
    const mid=center(base);
    const freePlacement={...base,x:Math.round(point.x-mid.x),y:Math.round(point.y-mid.y)};
    let result=freePlacement;
    let best=Infinity,snapped=false;
    const index=portIndex(exclude);
    const movingEnds=localPorts(base).map(local=>({local,position:transform(local,freePlacement)}));
    for(const target of index.free) {
      for(const {local,position} of movingEnds) {
        // Snap only when the moving end is close to an existing free end.
        if(distance(position,target)>SNAP_RADIUS) continue;
        const angle=norm(target.a+180-local.a);
        const rotated=transform(local,{x:0,y:0,a:angle});
        const candidate={...base,x:target.x-rotated.x,y:target.y-rotated.y,a:angle};
        // Check every end, including both ends on each side of a crossover.
        // A second aligned end is preferred when joining parallel tracks.
        let matches=0,conflict=false;
        for(const end of ports(candidate)) {
          const neighbors=index.near(end);
          if(neighbors.some(q=>q.occupied || angleDiff(end.a,q.a+180)>=1)) {conflict=true;break;}
          if(neighbors.length) matches++;
        }
        if(conflict) continue;
        const score=distance(center(candidate),point)+angleDiff(angle,a)*.012-(matches-1)*6;
        if(score<best) {best=score;result=candidate;snapped=true;}
      }
    }
    return {...result,snapped};
  }
  function showGhost(p) {
    ghost=p;preview.replaceChildren();
    const g=drawPiece(p);g.setAttribute('opacity','.62');preview.append(g);
    if(p.snapped) drawConnectionPoints(preview,ports(p));
  }
  function place(point) {
    const p=propose(point,tool,rotation,flipped);
    const before=snapshot();
    pieces.push({id:nextId++,type:p.type,x:p.x,y:p.y,a:p.a,flip:p.flip});
    clearPreview();record(before);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 && e.button!==1) return;
    const hit=e.target.closest('[data-id]');
    const id=hit?Number(hit.dataset.id):null;
    gesture={clientX:e.clientX,clientY:e.clientY,lastX:e.clientX,lastY:e.clientY,id,moved:false,
      pan:e.button===1 || e.shiftKey || (!tool && id===null),before:snapshot()};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const pt=toWorld(e.clientX,e.clientY);
    if(!gesture) {
      if(tool) showGhost(propose(pt,tool,rotation,flipped));
      return;
    }
    if(Math.hypot(e.clientX-gesture.clientX,e.clientY-gesture.clientY)>4) gesture.moved=true;
    if(gesture.moved && gesture.pan) {
      view.x-=(e.clientX-gesture.lastX)/view.scale;view.y-=(e.clientY-gesture.lastY)/view.scale;
      fitOnResize=false;canvas.classList.add('panning');clearPreview();updateView();
    } else if(gesture.moved && !tool && gesture.id!==null) {
      const p=pieces.find(p=>p.id===gesture.id);
      if(p) {
        const q=propose(pt,p.type,p.a,!!p.flip,p.id);
        Object.assign(p,{x:q.x,y:q.y,a:q.a});selected=p.id;render();
      }
    } else if(tool) showGhost(propose(pt,tool,rotation,flipped));
    gesture.lastX=e.clientX;gesture.lastY=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!gesture) return;
    const g=gesture;gesture=null;canvas.classList.remove('panning');
    if(g.moved && !g.pan && !tool && g.id!==null) {record(g.before);return;}
    if(g.moved || g.pan && (e.button===1 || e.shiftKey)) return;
    if(tool) place(toWorld(e.clientX,e.clientY));
    else {selected=g.id;render();}
  });
  canvas.addEventListener('pointercancel',()=>{
    if(gesture && gesture.moved && !gesture.pan) pieces=gesture.before;
    gesture=null;canvas.classList.remove('panning');clearPreview();render();
  });
  canvas.addEventListener('pointerleave',()=>{if(!gesture)clearPreview();});
  $('canvasWrap').addEventListener('dragover',e=>{
    if(!tool) return;e.preventDefault();e.dataTransfer.dropEffect='copy';
    showGhost(propose(toWorld(e.clientX,e.clientY),tool,rotation,flipped));
  });
  $('canvasWrap').addEventListener('drop',e=>{
    e.preventDefault();const type=e.dataTransfer.getData('text/plain');
    if(Object.hasOwn(parts,type)) {if(tool!==type)choose(type);place(toWorld(e.clientX,e.clientY));}
  });
  function zoom(factor,clientX,clientY) {
    const r=canvas.getBoundingClientRect();
    const x=clientX??r.left+view.w/2,y=clientY??r.top+view.h/2;
    const before=toWorld(x,y);
    view.scale=Math.min(18,Math.max(.15,view.scale*factor));
    const after=toWorld(x,y);view.x+=before.x-after.x;view.y+=before.y-after.y;
    fitOnResize=false;clearPreview();updateView();
  }
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY);},{passive:false});
  $('zoomIn').onclick=()=>zoom(1.25);$('zoomOut').onclick=()=>zoom(.8);
  $('fitBtn').onclick=()=>{fitOnResize=true;fit();};
  $('gridBtn').onclick=()=>{grid=!grid;$('gridBtn').setAttribute('aria-pressed',String(grid));updateView();};
  function undo() {
    if(!past.length)return;
    future.push(snapshot());pieces=past.pop();selected=null;clearPreview();persist();render();
  }
  function redo() {
    if(!future.length)return;
    past.push(snapshot());pieces=future.pop();selected=null;clearPreview();persist();render();
  }
  $('undoBtn').onclick=undo;$('redoBtn').onclick=redo;
  function rotate() {
    if(tool) {rotation=norm(rotation+11.25);clearPreview();return;}
    const p=pieces.find(p=>p.id===selected);if(!p)return;
    const before=snapshot();p.a=norm(p.a+11.25);record(before);
  }
  function flip() {
    if(tool) {
      if(isCurve(tool))flipped=!flipped;
      else if(tool==='left'||tool==='right')choose(tool==='left'?'right':'left');
      clearPreview();return;
    }
    const p=pieces.find(p=>p.id===selected);if(!p)return;
    const before=snapshot();
    if(isCurve(p.type))p.flip=!p.flip;
    else if(p.type==='left'||p.type==='right')p.type=p.type==='left'?'right':'left';
    else return;
    record(before);
  }
  function remove() {
    if(selected===null)return;
    const before=snapshot();pieces=pieces.filter(p=>p.id!==selected);selected=null;record(before);
  }
  $('rotateBtn').onclick=rotate;$('flipBtn').onclick=flip;$('deleteBtn').onclick=remove;
  $('toolRotate').onclick=rotate;$('toolFlip').onclick=flip;$('toolDone').onclick=()=>choose(null);
  $('closeSelection').onclick=()=>{selected=null;render();};
  document.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea') || $('newDialog').open || $('clearDialog').open)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z') {e.preventDefault();e.shiftKey?redo():undo();return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y') {e.preventDefault();redo();return;}
    if(e.key==='Escape') {choose(null);return;}
    if(e.key.toLowerCase()==='r')rotate();
    if(e.key.toLowerCase()==='f')flip();
    if(e.key==='Delete'||e.key==='Backspace') {if(selected!==null){e.preventDefault();remove();}}
  });
  $('newBtn').onclick=()=>$('newDialog').showModal();
  $('cancelNew').onclick=()=>$('newDialog').close();
  function clearLayout() {
    if(!pieces.length) {choose(null);fitOnResize=true;fit();return;}
    const before=snapshot();pieces=[];choose(null);record(before);fitOnResize=true;fit();
  }
  $('confirmNew').onclick=()=>{clearLayout();$('newDialog').close();};
  $('clearBtn').onclick=()=>$('clearDialog').showModal();
  $('cancelClear').onclick=()=>$('clearDialog').close();
  $('confirmClear').onclick=()=>{clearLayout();$('clearDialog').close();};
  $('saveBtn').onclick=()=>{
    const blob=new Blob([JSON.stringify({version:2,pieces},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='trackworks-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('openBtn').onclick=()=>$('fileInput').click();
  $('fileInput').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    try {
      const data=JSON.parse(await file.text());
      if(!valid(data))throw new Error('Invalid layout');
      const before=snapshot();install(data);record(before);fitOnResize=true;fit();
    } catch {alert('This file is not a valid TrackWorks layout.');}
    finally {e.target.value='';}
  });
  new ResizeObserver(resize).observe($('canvasWrap'));
  render();resize();
})();
