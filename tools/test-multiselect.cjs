const fs=require('fs');
const path=require('path');
const vm=require('vm');
const assert=require('assert');

class TestNode {
  constructor(tag='') {
    this.tag=tag;
    this.attrs={};this.handlers={};this.dataset={};this.children=[];
    this.style={setProperty(){}};
    this.classList={toggle(){},add(){},remove(){}};
  }
  setAttribute(key,value) {this.attrs[key]=value;}
  append(...children) {this.children.push(...children);}
  replaceChildren(...children) {this.children=children;}
  addEventListener(name,handler) {this.handlers[name]=handler;}
  querySelector() {return new TestNode();}
  getBoundingClientRect() {return {left:0,top:0,width:800,height:600};}
  setPointerCapture() {}
}
const nodes=new Map();
const node=id=>{if(!nodes.has(id)) nodes.set(id,new TestNode());return nodes.get(id);};
const keyboard={};
const document={
  getElementById:node,createElement:()=>new TestNode(),createElementNS:(_,tag)=>new TestNode(tag),
  querySelectorAll:()=>[],addEventListener(name,handler){keyboard[name]=handler;}
};
const initial=[
  {id:1,type:'straight',x:0,y:0,a:0},
  {id:2,type:'straight',x:16,y:0,a:0},
  {id:3,type:'straight',x:64,y:0,a:0}
];
let source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const ending=/  render\(\);resize\(\);\s*\}\)\(\);/;
assert(ending.test(source),'Could not find the editor initialization');
source=source.replace(ending,`  render();resize();
  globalThis.test={selected,getPieces:()=>pieces,setView:()=>{
    view={x:0,y:0,scale:1,w:800,h:600};fitOnResize=false;
  },getView:()=>view,getSpacePan:()=>spacePan,getCenterlineView:()=>centerlineView,getPasteMode:()=>pasteMode,drawPiece,choose,
    setPieces:value=>{pieces=value;nextId=Math.max(0,...value.map(p=>p.id))+1;selected.clear();},render,selectionMoveData,moveSelection,pieceInBox,undo,redo};\n})();`);
const storage=new Map([['trackworks-layout-v1',JSON.stringify({version:2,pieces:initial})]]);
const context={
  document,localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
  ResizeObserver:class {observe(){}},window:{addEventListener(){}}
};
vm.runInNewContext(source,context);
const t=context.test;
t.setView();
const detailed=t.drawPiece(initial[0]);
assert(detailed.children.length>3);
node('renderStyleBtn').onclick();
assert(t.getCenterlineView());
assert.equal(node('renderStyleBtn').attrs['aria-pressed'],'true');
assert.equal(storage.get('trackworks-render-style-v1'),'centerlines');
const centerline=t.drawPiece(initial[0],{selected:true,hit:true});
assert.equal(centerline.children.length,4);
assert.equal(centerline.children[0].attrs.stroke,'#55aaff');
assert(centerline.children.filter(n=>n.tag==='circle').every(n=>n.attrs.r<1.15));
assert.equal(centerline.children.at(-1).attrs['data-id'],1);
for(const [type,ends] of [['straight',2],['curve',2],['curve56',2],['curve72',2],['left',3],['right',3],['crossover',4]]) {
  const drawing=t.drawPiece({...initial[0],type});
  assert.equal(drawing.children.filter(n=>n.tag==='circle').length,ends);
  assert(drawing.children.filter(n=>n.tag==='path').every(n=>n.attrs.fill==='none'));
}
node('renderStyleBtn').onclick();assert(!t.getCenterlineView());
const data=t.selectionMoveData(t.getPieces().slice(0,2));
const xs=pieces=>Array.from(pieces,p=>Math.round(p.x));
assert.deepEqual(xs(t.moveSelection(data,32,0)),[32,48]);
assert.deepEqual(xs(t.moveSelection(data,26,0)),[26,42]);
assert.deepEqual(xs(t.moveSelection(data,27,0)),[32,48]);
assert.deepEqual(xs(t.moveSelection(data,75,0)),[80,96]);
assert.deepEqual(xs(t.moveSelection(data,74,0)),[74,90]);
assert.equal(data.movingEnds.length,2);
assert(t.pieceInBox(initial[0],{x:7,y:-1,width:1,height:2}));
assert(!t.pieceInBox(initial[0],{x:7,y:20,width:1,height:2}));

const canvas=node('canvas');
function send(name,x,y,id=null,extra={}) {
  canvas.handlers[name]({
    clientX:x+400,clientY:y+300,button:0,pointerId:1,
    target:{closest:()=>id===null?null:{dataset:{id:String(id)}}},...extra
  });
}
send('pointerdown',4,0,1);send('pointerup',4,0,1);
send('pointerdown',20,0,2,{shiftKey:true});send('pointerup',20,0,2,{shiftKey:true});
assert.deepEqual(Array.from(t.selected),[1,2]);
node('closeSelection').onclick();assert.equal(t.selected.size,0);
send('pointerdown',-10,-12);send('pointermove',36,12);
assert.equal(node('selectionBox').attrs.display,'inline');
send('pointerup',36,12);
assert.deepEqual(Array.from(t.selected),[1,2]);
assert.equal(node('selectionBox').attrs.display,'none');
send('pointerdown',4,0,1);send('pointermove',31,0,1);send('pointerup',31,0,1);
assert.deepEqual(xs(t.getPieces()),[32,48,64]);
t.undo();assert.deepEqual(xs(t.getPieces()),[0,16,64]);
t.redo();assert.deepEqual(xs(t.getPieces()),[32,48,64]);
let prevented=false;
function key(name) {
  keyboard[name]({code:'Space',key:' ',target:{matches:()=>false},preventDefault(){prevented=true;}});
}
key('keydown');assert(prevented);assert(t.getSpacePan());
const beforePan=t.getView().x;
send('pointerdown',36,0,1);send('pointermove',46,0,1);send('pointerup',46,0,1);
assert.equal(t.getView().x,beforePan-10);
assert.deepEqual(xs(t.getPieces()),[32,48,64]);
key('keyup');assert(!t.getSpacePan());
t.setView();
send('pointerdown',36,0,1);send('pointermove',46,0,1);
key('keydown');assert.deepEqual(xs(t.getPieces()),[32,48,64]);
send('pointermove',51,0,1);send('pointerup',51,0,1);key('keyup');
t.setView();t.choose('straight');
key('keydown');send('pointerdown',100,0);send('pointerup',100,0);key('keyup');
assert.equal(t.getPieces().length,3);
const radians=11.25*Math.PI/180;
const angled=[
  {id:1,type:'straight',x:3,y:5,a:11.25},
  {id:2,type:'straight',x:3+16*Math.cos(radians),y:5+16*Math.sin(radians),a:11.25},
  {id:3,type:'straight',x:70,y:20,a:0},
  {id:4,type:'straight',x:43,y:27,a:91}
];
t.choose(null);t.setPieces(angled.map(p=>({...p})));
t.selected.add(1);t.selected.add(2);t.selected.add(4);t.render();
assert(!node('snapGridBtn').disabled);
node('snapGridBtn').onclick();
assert.deepEqual(Array.from(t.getPieces(),p=>[Math.round(p.x),Math.round(p.y),Math.round(p.a)]),
  [[0,8,0],[16,8,0],[70,20,0],[40,24,90]]);
assert.deepEqual(Array.from(t.selected),[1,2,4]);
t.undo();assert.equal(t.getPieces()[0].a,11.25);
assert(node('snapGridBtn').disabled);
t.setView();t.selected.add(1);t.selected.add(2);t.render();
node('copyBtn').onclick();assert(!node('pasteBtn').disabled);
node('pasteSelectionBtn').onclick();assert(t.getPasteMode());
send('pointermove',200,100);assert(node('preview').children.length);
send('pointerdown',200,100);send('pointerup',200,100);
assert(!t.getPasteMode());assert.equal(t.getPieces().length,6);
assert.equal(t.selected.size,2);
const copies=Array.from(t.selected,id=>t.getPieces().find(p=>p.id===id));
assert(Math.abs(Math.hypot(copies[1].x-copies[0].x,copies[1].y-copies[0].y)-16)<1e-8);
assert.notEqual(copies[0].id,copies[1].id);
t.undo();assert.equal(t.getPieces().length,4);
let handled=false;
function shortcut(key) {
  keyboard.keydown({key,ctrlKey:true,target:{matches:()=>false},preventDefault(){handled=true;}});
}
t.selected.add(3);t.render();handled=false;shortcut('c');assert(handled);
handled=false;shortcut('v');assert(handled && t.getPasteMode());
keyboard.keydown({key:'Escape',target:{matches:()=>false}});
assert(!t.getPasteMode());assert.equal(t.getPieces().length,4);
shortcut('v');send('pointerdown',300,150);send('pointerup',300,150);
assert.equal(t.getPieces().length,5);
console.log('Multi-selection, group snapping, deselection, undo and redo passed.');
