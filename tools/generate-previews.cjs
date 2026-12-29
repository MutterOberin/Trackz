// Generate static SVG views using the editor's track renderer.
// Run with: node tools/generate-previews.cjs
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

const escape = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
class Element {
  constructor(tag = 'div') {
    this.tag = tag;
    this.attrs = {};
    this.children = [];
    this.dataset = {};
    this.style = { setProperty() {} };
    this.classList = { toggle() {}, add() {}, remove() {} };
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener() {}
  querySelector() { return new Element(); }
  getBoundingClientRect() { return { width: 900, height: 450, left: 0, top: 0 }; }
  svg() {
    const attrs = Object.entries(this.attrs).map(([k,v]) => ' ' + k + '="' + escape(v) + '"').join('');
    return '<' + this.tag + attrs + '>' + this.children.map(c => c.svg()).join('') + '</' + this.tag + '>';
  }
}
const elements = new Map();
const get = id => {
  if (!elements.has(id)) elements.set(id, new Element());
  return elements.get(id);
};
const document = {
  getElementById: get, querySelectorAll: () => [],
  createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
  addEventListener() {}
};
const localStorage = { getItem: () => null, setItem() {} };
class ResizeObserver { observe() {} }
let renderer;
const instrumented = source.replace('  new ResizeObserver(resize)', 
  '  capture({ demo, drawPiece, art, routes, transform });\n  new ResizeObserver(resize)');
new Function('document', 'localStorage', 'ResizeObserver', 'window', 'capture', instrumented)(
  document, localStorage, ResizeObserver, { addEventListener() {} }, value => { renderer = value; }
);
if (!renderer) throw new Error('Could not locate the editor renderer');

const text = (x,y,content,size=14,fill='#d4d4d4',weight=400) =>
  '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'">'+escape(content)+'</text>';
const rect = (x,y,w,h,fill,stroke='none',r=0) =>
  '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'"/>';
const svg = (w,h,body) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><g font-family="Segoe UI, Arial, sans-serif">'+body+'</g></svg>';
const types = [
  ['straight','Straight','16 studs · S16'],['curve','Curved','R40 · 22.5°'],
  ['curve56','Curved R56','R56 · 22.5°'],['curve72','Curved R72','R72 · 11.25°'],
  ['left','Left switch','32 studs · Left'],['right','Right switch','32 studs · Right'],
  ['crossover','Double crossover','32 × 24 studs · 4 ends']
];
function artAt(type,x,y,w,h) {
  const art = renderer.art(type);
  art.setAttribute('x',x); art.setAttribute('y',y);
  art.setAttribute('width',w); art.setAttribute('height',h);
  return art.svg();
}
const blue='#75b9ff', muted='#a3aab5', paper='#222730', line='#383e48';
let overview=rect(0,0,1440,920,'#181c23')+rect(0,0,1440,76,paper)+rect(0,75,1440,1,line);
overview+=rect(32,16,43,43,'#173c60','#285781',12);
overview+='<g transform="translate(35 19)" stroke="#a6d4ff" fill="none" stroke-width="3" stroke-linecap="round"><path d="M9 33V23C9 13 17 7 30 7M17 33V24C17 17 22 15 31 15"/><path d="M8 26h10M10 19l9 4M15 12l7 7M23 7l3 9" stroke-width="2"/></g>';
overview+=text(87,35,'TrackWorks',23,'#d4d4d4',700)+text(87,50,'BRICK RAIL PLANNER',9,blue,700);
overview+=text(1130,42,'●  Saved locally',12,muted)+rect(1232,20,75,36,paper,line,8)+text(1248,43,'Open',13)+rect(1318,20,94,36,'#167ac6','#278bd6',8)+text(1331,43,'Save file',13,'#fff',600);
overview+=rect(0,76,270,844,paper)+rect(269,76,1,844,line);
overview+=text(20,113,'PARTS CATALOG',10,blue,700)+text(20,141,'Track library',22,'#d4d4d4',700);
overview+=text(20,165,'Drag a piece onto the canvas,',13,muted)+text(20,183,'or select one and click to place.',13,muted);
types.forEach(([type,name,detail],i)=>{
  const y=202+i*79;
  overview+=rect(20,y,230,69,'#252b35',line,12)+rect(30,y+9,53,51,'#303b49','none',8);
  overview+=artAt(type,34,y+13,45,43)+text(94,y+29,name,14,'#d4d4d4',650)+text(94,y+47,detail,11,muted);
});
overview+=rect(20,770,230,1,line)+text(20,800,'Geometry guide',14,'#d4d4d4',650)+text(20,821,'Radii use track centerlines.',12,muted)+text(20,844,'L-Gauge track geometry ↗',12,blue);
overview+=text(316,115,'DESIGN STUDIO',10,blue,700)+text(316,159,'Layout workspace',40,'#d4d4d4',700)+text(316,186,'Build and explore your brick railway, one piece at a time.',14,muted);
overview+=rect(1289,128,112,36,paper,line,9)+text(1302,151,'+ New layout',13);
overview+=rect(316,210,1086,563,paper,line,16)+rect(334,225,36,36,'#303b49','none',9);
overview+=text(343,248,'▤',19,blue)+text(381,240,'Layout canvas',15,'#d4d4d4',650)+text(381,255,'Top-down view',11,muted);
overview+=text(1322,247,'↶   ↷   ▦',19,muted);
overview+='<defs><pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#303946" stroke-width="1"/><circle cx="0" cy="0" r="1" fill="#414c5b"/></pattern><clipPath id="canvasClip"><rect x="317" y="273" width="1084" height="458"/></clipPath></defs>';
overview+=rect(317,273,1084,458,'#191e26')+rect(317,273,1084,458,'url(#grid)');
const pieces=renderer.demo();
overview+='<g clip-path="url(#canvasClip)"><g transform="translate(859 507) scale(3.55) translate(0 10)">'+pieces.map(p=>renderer.drawPiece(p).svg()).join('')+'</g></g>';
overview+=rect(330,285,91,27,'#252d38',line,7)+text(338,303,'●  Select mode',11,blue,600);
overview+=rect(1291,690,96,28,'#252d38',line,7)+text(1300,709,'−  118%  +',11,muted);
overview+=text(335,755,'Drag empty space to pan · Scroll to zoom',11,muted);
overview+=text(316,808,'LIVE INVENTORY',10,blue,700)+text(316,835,'Layout pieces',22,'#d4d4d4',700);
const counts=Object.fromEntries(types.map(([t])=>[t,0]));
pieces.forEach(p=>counts[p.type]++);
types.forEach(([type,name],i)=>{
  const x=316+(i%4)*272,y=851+Math.floor(i/4)*34;
  overview+=rect(x,y,260,30,paper,line,7)+text(x+10,y+20,counts[type]+'  '+name,12);
});
let library=rect(0,0,900,740,'#181c23')+text(32,43,'Track library',26,'#d4d4d4',700)+text(32,67,'Available pieces and connection geometry',14,muted);
types.forEach(([type,name,detail],i)=>{
  const x=32+(i%2)*425,y=90+Math.floor(i/2)*158;
  library+=rect(x,y,410,143,paper,line,12)+rect(x+12,y+12,122,119,'#303b49','none',9);
  library+=artAt(type,x+18,y+20,110,102)+text(x+147,y+43,name,17,'#d4d4d4',650)+text(x+147,y+67,detail,13,muted);
  if(type==='crossover') library+=text(x+147,y+92,'Two ends on each side',12,blue);
});
library=library.replace('height="740"','height="740"');
const output=path.join(root,'screenshots');
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'layout-overview.svg'),svg(1440,920,overview));
fs.writeFileSync(path.join(output,'track-library.svg'),svg(900,740,library));
