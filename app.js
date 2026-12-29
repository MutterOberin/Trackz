(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const rad = a => a * Math.PI / 180;
  const cos = a => Math.cos(rad(a)), sin = a => Math.sin(rad(a));
  const norm = a => ((a % 360) + 360) % 360;
  const angleDiff = (a,b) => Math.abs(((a-b+540)%360+360)%360-180);
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const GRID_STEP=8; // Spacing of the visible grid dots in studs.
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
    pan:'<path d="M12 3v18m-4-4 4 4 4-4M3 12h18m-4-4 4 4-4 4M8 7l4-4 4 4M7 8l-4 4 4 4"/>',
    snapGrid:'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4"/><circle cx="12" cy="12" r="3"/>',
    paste:'<path d="M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3"/><rect x="9" y="2" width="6" height="5" rx="1"/>',
    centerline:'<path d="M6 17 18 7"/><circle cx="4.5" cy="18.2" r="2"/><circle cx="19.5" cy="5.8" r="2"/>',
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
    // A return R40 curve brings the diverging route to (48, ±16).
    const endX=48-40*sin(22.5);
    const endY=16-40*(1-cos(22.5));
    const p0={x:0,y:0},p1={x:13,y:0},
      p2={x:endX-12*cos(22.5),y:sign*(endY-12*sin(22.5))},p3={x:endX,y:sign*endY};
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
  function drawConnectionPoints(parent,points,compact=false,accent=true) {
    for(const q of points) parent.append(mk('circle',{
      cx:q.x,cy:q.y,r:compact ? .55 : 1.15,fill:accent?'#55aaff':'#9baabb',
      stroke:compact?'#c3cddc':'#ffffff','stroke-width':compact ? .16 : .45,'pointer-events':'none'
    }));
  }
  function drawCenterlines(g,p,paths,selected) {
    for(const path of paths) g.append(mk('path',{
      d:linePath(path),fill:'none',stroke:selected?'#55aaff':'#a3afbf',
      'stroke-width':selected ? .8 : .65,'stroke-linecap':'round','stroke-linejoin':'round'
    }));
    drawConnectionPoints(g,localPorts(p),true,selected);
  }
  function drawPiece(p,opts={}) {
    const g=mk('g',{transform:'translate('+p.x+' '+p.y+') rotate('+p.a+')'});
    const paths=routes(p);
    if(centerlineView) drawCenterlines(g,p,paths,!!opts.selected);
    else drawRoutes(g,paths,opts.selected);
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
  let pieces=[],nextId=1,tool=null,rotation=0,flipped=false,panMode=false,spacePan=false;
  let clipboard=[],pasteMode=null,placementPoint=null;
  const selected=new Set();
  const selectedPieces=()=>pieces.filter(p=>selected.has(p.id));
  let past=[],future=[],grid=true,ghost=null,gesture=null;
  let view={x:0,y:0,scale:3,w:1,h:1},fitOnResize=true;
  const storageKey='trackworks-layout-v1';
  const renderStyleKey='trackworks-render-style-v1';
  let centerlineView=false;
  try {centerlineView=localStorage.getItem(renderStyleKey)==='centerlines';} catch {}
  function updateRenderStyleButton() {
    const button=$('renderStyleBtn');
    button.setAttribute('aria-pressed',String(centerlineView));
    button.title=centerlineView?'Show detailed tracks':'Show centerlines';
  }
  updateRenderStyleButton();
  $('renderStyleBtn').onclick=()=>{
    centerlineView=!centerlineView;
    try {localStorage.setItem(renderStyleKey,centerlineView?'centerlines':'detailed');} catch {}
    updateRenderStyleButton();clearPreview();render();
  };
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
    if(!centerlineView) for(const p of selection) drawConnectionPoints(tracks,ports(p));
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
    $('snapGridBtn').disabled=!selection.length;
    $('pasteBtn').disabled=!clipboard.length;
    $('pasteSelectionBtn').disabled=!clipboard.length;
    $('undoBtn').disabled=!past.length;$('redoBtn').disabled=!future.length;
    $('selectionBar').hidden=!selection.length;
    if(selection.length) {
      $('selectionName').textContent=selection.length===1?parts[selection[0].type].name:selection.length+' pieces selected';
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
    cancelPaste();
    tool=type;selected.clear();rotation=0;flipped=false;clearPreview();hideSelectionBox();
    setPanMode(false);
    updateToolCards();
    canvas.classList.toggle('placing',!!type);
    $('placementControls').hidden=!type;
    render();
  }
  function updateToolCards() {
    document.querySelectorAll('.part-card').forEach(el=>el.classList.toggle('active',el.dataset.type===tool));
  }
  function setPanMode(enabled) {
    panMode=enabled;
    $('panBtn').setAttribute('aria-pressed',String(enabled));
    updatePanState();
  }
  function updatePanState() {
    canvas.classList.toggle('pan-mode',panMode || spacePan);
    $('modeLabel').textContent=panMode || spacePan?'Pan mode':pasteMode?'Place copied tracks':tool?'Place '+parts[tool].name:'Select mode';
  }
  function setSpacePan(enabled) {
    if(spacePan===enabled) return;
    spacePan=enabled;
    if(enabled) {
      clearPreview();hideSelectionBox();
      if(gesture && gesture.mode!=='pan') {
        if(gesture.moved && gesture.mode==='move') pieces=gesture.before;
        selected.clear();for(const id of gesture.initialSelection) selected.add(id);
        gesture.mode='pan';gesture.moveData=null;
        if(gesture.moved) canvas.classList.add('panning');
        render();
      }
    }
    updatePanState();
  }
  $('panBtn').onclick=()=>{
    if(tool) choose(null);
    clearPreview();hideSelectionBox();setPanMode(!panMode);
  };
  function clearPreview() {ghost=null;placementPoint=null;preview.replaceChildren();}
  function hideSelectionBox() {$('selectionBox').setAttribute('display','none');}
  function portIndex(exclude,source=pieces) {
    const all=[],buckets=new Map(),cell=.25;
    const key=(x,y)=>x+','+y;
    const cellAt=p=>[Math.floor(p.x/cell),Math.floor(p.y/cell)];
    for(const p of source) if(!(exclude instanceof Set?exclude.has(p.id):p.id===exclude)) for(const q of ports(p)) {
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
  function snapLookup(points) {
    const cells=new Map(),key=(x,y)=>x+','+y;
    for(const p of points) {
      const k=key(Math.floor(p.x/SNAP_RADIUS),Math.floor(p.y/SNAP_RADIUS));
      if(!cells.has(k)) cells.set(k,[]);
      cells.get(k).push(p);
    }
    return p=>{
      const x=Math.floor(p.x/SNAP_RADIUS),y=Math.floor(p.y/SNAP_RADIUS),found=[];
      for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++)
        for(const q of cells.get(key(x+dx,y+dy))||[]) if(distance(p,q)<=SNAP_RADIUS) found.push(q);
      return found;
    };
  }
  function selectionMoveData(originals) {
    const ids=new Set(originals.map(p=>p.id));
    const stationary=portIndex(ids);
    return {originals,stationary,nearby:snapLookup(stationary.free),movingEnds:portIndex(null,originals).free};
  }
  function moveSelection(data,dx,dy) {
    dx=Math.round(dx);dy=Math.round(dy);
    const translated=data.originals.map(p=>({...p,x:p.x+dx,y:p.y+dy}));
    let best=Infinity,result=translated;
    for(const end of data.movingEnds) {
      const moving={x:end.x+dx,y:end.y+dy,a:end.a};
      for(const target of data.nearby(moving)) {
        const angle=((target.a+180-moving.a+540)%360)-180;
        const candidate=translated.map(p=>{
          const x=p.x-moving.x,y=p.y-moving.y;
          return {...p,x:target.x+x*cos(angle)-y*sin(angle),y:target.y+x*sin(angle)+y*cos(angle),a:norm(p.a+angle)};
        });
        let matches=0,conflict=false;
        for(const p of candidate) for(const q of ports(p)) {
          const neighbors=data.stationary.near(q);
          if(neighbors.some(n=>n.occupied || angleDiff(q.a,n.a+180)>=1)) {conflict=true;break;}
          if(neighbors.length) matches++;
        }
        if(conflict) continue;
        const score=distance(moving,target)+Math.abs(angle)*.012-(matches-1)*6;
        if(score<best) {best=score;result=candidate;}
      }
    }
    return result;
  }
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
    if(p.snapped) drawConnectionPoints(preview,ports(p),centerlineView);
  }
  function showPlacement(point) {
    placementPoint=point;
    showGhost(propose(point,tool,rotation,flipped));
  }
  function place(point) {
    const p=propose(point,tool,rotation,flipped);
    const before=snapshot();
    pieces.push({id:nextId++,type:p.type,x:p.x,y:p.y,a:p.a,flip:p.flip});
    clearPreview();record(before);
  }
  function copySelection() {
    const selection=selectedPieces();
    if(!selection.length) return false;
    cancelPaste();
    clipboard=clone(selection);
    $('pasteBtn').disabled=false;
    $('pasteSelectionBtn').disabled=false;
    $('clipboardStatus').textContent=clipboard.length+' track '+(clipboard.length===1?'piece':'pieces')+' copied.';
    return true;
  }
  function cancelPaste() {
    if(!pasteMode) return;
    pasteMode=null;clearPreview();
    canvas.classList.toggle('placing',!!tool);
    updatePanState();
  }
  function startPaste() {
    if(!clipboard.length) return false;
    if(gesture) cancelGesture();
    if(tool) choose(null);
    cancelPaste();setPanMode(false);hideSelectionBox();clearPreview();
    // Temporary IDs keep the originals available as snap targets.
    const originals=clipboard.map((p,i)=>({...p,id:-i-1}));
    pasteMode={data:selectionMoveData(originals),center:selectionCenter(originals)};
    canvas.classList.add('placing');updatePanState();
    return true;
  }
  function pastedAt(point) {
    const {data,center}=pasteMode;
    return moveSelection(data,point.x-center.x,point.y-center.y);
  }
  function showPastePreview(point) {
    preview.replaceChildren();
    const group=mk('g',{opacity:'.7'});
    for(const p of pastedAt(point)) group.append(drawPiece(p,{selected:true}));
    preview.append(group);
  }
  function commitPaste(point) {
    const copies=pastedAt(point),before=snapshot();
    selected.clear();
    for(const p of copies) {
      p.id=nextId++;pieces.push(p);selected.add(p.id);
    }
    cancelPaste();record(before);
  }
  $('copyBtn').onclick=copySelection;
  $('pasteBtn').onclick=startPaste;
  $('pasteSelectionBtn').onclick=startPaste;
  function selectionBounds(a,b) {
    return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)};
  }
  function showSelectionBox(bounds) {
    const box=$('selectionBox');
    for(const [key,value] of Object.entries(bounds)) box.setAttribute(key,value);
    box.setAttribute('display','inline');
  }
  function segmentInBox(a,b,box) {
    let start=0,end=1;
    for(const axis of ['x','y']) {
      const min=box[axis],max=min+box[axis==='x'?'width':'height'],delta=b[axis]-a[axis];
      if(Math.abs(delta)<1e-9) {if(a[axis]<min || a[axis]>max) return false;continue;}
      const t1=(min-a[axis])/delta,t2=(max-a[axis])/delta;
      start=Math.max(start,Math.min(t1,t2));end=Math.min(end,Math.max(t1,t2));
      if(start>end) return false;
    }
    return true;
  }
  function pieceInBox(p,box) {
    const pad=4,expanded={x:box.x-pad,y:box.y-pad,width:box.width+2*pad,height:box.height+2*pad};
    for(const path of routes(p)) {
      const points=path.map(q=>transform(q,p));
      for(let i=1;i<points.length;i++) if(segmentInBox(points[i-1],points[i],expanded)) return true;
    }
    return false;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(gesture || (e.button!==0 && e.button!==1)) return;
    const hit=e.target.closest('[data-id]');
    const id=hit?Number(hit.dataset.id):null;
    const pan=e.button===1 || e.altKey || panMode || spacePan;
    const mode=pan?'pan':pasteMode?'paste':tool?'place':id===null?'box':'move';
    gesture={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,lastX:e.clientX,lastY:e.clientY,
      start:toWorld(e.clientX,e.clientY),id,mode,moved:false,additive:e.shiftKey || e.ctrlKey || e.metaKey,
      initialSelection:new Set(selected),before:snapshot()};
    clearPreview();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const pt=toWorld(e.clientX,e.clientY);
    if(!gesture) {
      if(!panMode && !spacePan) {
        if(pasteMode) showPastePreview(pt);
        else if(tool) showPlacement(pt);
      }
      return;
    }
    const g=gesture;
    if(e.pointerId!==g.pointerId) return;
    if(!g.moved && Math.hypot(e.clientX-g.clientX,e.clientY-g.clientY)>4) {
      g.moved=true;
      if(g.mode==='move') {
        if(!selected.has(g.id)) {if(!g.additive) selected.clear();selected.add(g.id);}
        g.moveData=selectionMoveData(g.before.filter(p=>selected.has(p.id)));
      }
    }
    if(g.moved && g.mode==='pan') {
      view.x-=(e.clientX-gesture.lastX)/view.scale;view.y-=(e.clientY-gesture.lastY)/view.scale;
      fitOnResize=false;canvas.classList.add('panning');clearPreview();updateView();
    } else if(g.moved && g.mode==='box') {
      const bounds=selectionBounds(g.start,pt);
      showSelectionBox(bounds);selected.clear();
      if(g.additive) for(const id of g.initialSelection) selected.add(id);
      for(const p of pieces) if(pieceInBox(p,bounds)) selected.add(p.id);
      render();
    } else if(g.moved && g.mode==='move') {
      const moved=moveSelection(g.moveData,pt.x-g.start.x,pt.y-g.start.y);
      const byId=new Map(moved.map(p=>[p.id,p]));
      pieces=pieces.map(p=>byId.get(p.id)||p);render();
    } else if(g.mode==='paste') showPastePreview(pt);
    else if(g.mode==='place') showPlacement(pt);
    g.lastX=e.clientX;g.lastY=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!gesture || e.pointerId!==gesture.pointerId) return;
    const g=gesture;gesture=null;canvas.classList.remove('panning');hideSelectionBox();
    if(g.moved && g.mode==='move') {record(g.before);return;}
    if(g.moved || g.mode==='pan') {render();return;}
    if(g.mode==='paste') {commitPaste(toWorld(e.clientX,e.clientY));return;}
    if(g.mode==='place') {place(toWorld(e.clientX,e.clientY));return;}
    if(g.mode==='box') {if(!g.additive) selected.clear();}
    else if(g.additive) {if(selected.has(g.id)) selected.delete(g.id);else selected.add(g.id);}
    else {selected.clear();selected.add(g.id);}
    render();
  });
  function cancelGesture() {
    if(!gesture) return;
    if(gesture.moved && gesture.mode==='move') pieces=gesture.before;
    selected.clear();for(const id of gesture.initialSelection) selected.add(id);
    gesture=null;canvas.classList.remove('panning');hideSelectionBox();clearPreview();render();
  }
  canvas.addEventListener('pointercancel',e=>{
    if(gesture && e.pointerId===gesture.pointerId) cancelGesture();
  });
  canvas.addEventListener('pointerleave',()=>{if(!gesture)clearPreview();});
  $('canvasWrap').addEventListener('dragover',e=>{
    if(!tool) return;e.preventDefault();e.dataTransfer.dropEffect='copy';
    showPlacement(toWorld(e.clientX,e.clientY));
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
    cancelPaste();
    if(!past.length)return;
    future.push(snapshot());pieces=past.pop();selected.clear();clearPreview();persist();render();
  }
  function redo() {
    cancelPaste();
    if(!future.length)return;
    past.push(snapshot());pieces=future.pop();selected.clear();clearPreview();persist();render();
  }
  $('undoBtn').onclick=undo;$('redoBtn').onclick=redo;
  function snapSelectionToGrid() {
    if(pasteMode) {cancelPaste();return;}
    const byId=new Map(selectedPieces().map(p=>[p.id,p]));
    if(!byId.size) return;
    const index=portIndex(null,Array.from(byId.values())),visited=new Set();
    const aligned=new Map();
    // Keep connected tracks together while aligning each disconnected group.
    for(const id of selected) {
      if(visited.has(id) || !byId.has(id)) continue;
      const anchor=byId.get(id),queue=[id];
      const x=Math.round(anchor.x/GRID_STEP)*GRID_STEP,y=Math.round(anchor.y/GRID_STEP)*GRID_STEP;
      const angle=Math.round(anchor.a/90)*90-anchor.a;
      visited.add(id);
      while(queue.length) {
        const p=byId.get(queue.pop()),dx=p.x-anchor.x,dy=p.y-anchor.y;
        aligned.set(p.id,{...p,x:x+dx*cos(angle)-dy*sin(angle),y:y+dx*sin(angle)+dy*cos(angle),a:norm(p.a+angle)});
        for(const end of ports(p)) for(const neighbor of index.near(end)) {
          if(!visited.has(neighbor.id) && angleDiff(end.a,neighbor.a+180)<1) {
            visited.add(neighbor.id);queue.push(neighbor.id);
          }
        }
      }
    }
    const changed=pieces.some(p=>{
      const q=aligned.get(p.id);
      return q && (distance(p,q)>1e-8 || angleDiff(p.a,q.a)>1e-8);
    });
    if(!changed) return;
    const before=snapshot();
    pieces=pieces.map(p=>aligned.get(p.id)||p);
    clearPreview();record(before);
  }
  $('snapGridBtn').onclick=snapSelectionToGrid;
  function selectionCenter(selection) {
    const centers=selection.map(center);
    return {x:centers.reduce((sum,p)=>sum+p.x,0)/centers.length,y:centers.reduce((sum,p)=>sum+p.y,0)/centers.length};
  }
  function rotate() {
    if(pasteMode) {cancelPaste();return;}
    if(tool) {
      rotation=norm(rotation+11.25);
      if(placementPoint) showPlacement(placementPoint); else clearPreview();
      return;
    }
    const selection=selectedPieces();if(!selection.length)return;
    const before=snapshot(),pivot=selection.length>1?selectionCenter(selection):null;
    for(const p of selection) {
      if(pivot) {
        const x=p.x-pivot.x,y=p.y-pivot.y;
        p.x=pivot.x+x*cos(11.25)-y*sin(11.25);p.y=pivot.y+x*sin(11.25)+y*cos(11.25);
      }
      p.a=norm(p.a+11.25);
    }
    record(before);
  }
  function reflectPiece(p,axis,pivot) {
    const horizontal=axis==='horizontal';
    const q={...p,x:horizontal?2*pivot.x-p.x:p.x,y:horizontal?p.y:2*pivot.y-p.y,
      a:norm(horizontal?180-p.a:-p.a)};
    if(isCurve(p.type)) q.flip=!p.flip;
    else if(p.type==='left'||p.type==='right') q.type=p.type==='left'?'right':'left';
    // The crossover occupies local Y=0..16. Its mirrored shape uses the
    // same routes after shifting the origin by the reflected local offset.
    else if(p.type==='crossover') {
      q.x+=16*sin(q.a);q.y-=16*cos(q.a);
    }
    return q;
  }
  function flip(axis) {
    if(pasteMode) {cancelPaste();return;}
    if(tool) {
      rotation=norm(axis==='horizontal'?180-rotation:-rotation);
      if(isCurve(tool))flipped=!flipped;
      else if(tool==='left'||tool==='right')tool=tool==='left'?'right':'left';
      updateToolCards();updatePanState();
      if(placementPoint) showPlacement(placementPoint); else clearPreview();
      return;
    }
    const selection=selectedPieces();if(!selection.length)return;
    const before=snapshot(),pivot=selectionCenter(selection);
    pieces=pieces.map(p=>selected.has(p.id)?reflectPiece(p,axis,pivot):p);
    clearPreview();
    record(before);
  }
  function remove() {
    if(pasteMode) {cancelPaste();return;}
    if(!selected.size)return;
    const before=snapshot();pieces=pieces.filter(p=>!selected.has(p.id));selected.clear();record(before);
  }
  $('rotateBtn').onclick=rotate;
  $('flipHorizontalBtn').onclick=()=>flip('horizontal');$('flipVerticalBtn').onclick=()=>flip('vertical');
  $('deleteBtn').onclick=remove;
  $('toolRotate').onclick=rotate;
  $('toolFlipHorizontal').onclick=()=>flip('horizontal');$('toolFlipVertical').onclick=()=>flip('vertical');
  $('toolDone').onclick=()=>choose(null);
  $('closeSelection').onclick=()=>{selected.clear();render();};
  document.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea') || $('newDialog').open || $('clearDialog').open)return;
    if(e.code==='Space' || e.key===' ') {e.preventDefault();setSpacePan(true);return;}
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='c' && copySelection()) {e.preventDefault();return;}
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='v' && startPaste()) {e.preventDefault();return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z') {e.preventDefault();e.shiftKey?redo():undo();return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y') {e.preventDefault();redo();return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a' && !tool) {
      e.preventDefault();setPanMode(false);selected.clear();for(const p of pieces) selected.add(p.id);render();return;
    }
    if(e.key==='Escape') {if(pasteMode) cancelPaste();else choose(null);return;}
    if(!e.ctrlKey && !e.metaKey && !e.altKey) {
      const key=e.key.toLowerCase();
      if(key==='r' && !e.repeat)rotate();
      if(!e.repeat && (key==='h'||key==='v'||key==='f')) flip(key==='h'?'horizontal':'vertical');
    }
    if(e.key==='Delete'||e.key==='Backspace') {if(selected.size){e.preventDefault();remove();}}
  });
  document.addEventListener('keyup',e=>{
    if(e.code==='Space' || e.key===' ') {
      if(spacePan) e.preventDefault();
      setSpacePan(false);
    }
  });
  window.addEventListener('blur',()=>{setSpacePan(false);cancelGesture();});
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
