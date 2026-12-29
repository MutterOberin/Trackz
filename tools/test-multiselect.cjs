const fs=require('fs');
const path=require('path');
const vm=require('vm');
const assert=require('assert');

class TestNode {
  constructor() {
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
  getElementById:node,createElement:()=>new TestNode(),createElementNS:()=>new TestNode(),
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
  },getView:()=>view,getSpacePan:()=>spacePan,choose,selectionMoveData,moveSelection,pieceInBox,undo,redo};\n})();`);
const context={
  document,localStorage:{getItem:()=>JSON.stringify({version:2,pieces:initial}),setItem(){}},
  ResizeObserver:class {observe(){}},window:{addEventListener(){}}
};
vm.runInNewContext(source,context);
const t=context.test;
t.setView();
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
console.log('Multi-selection, group snapping, deselection, undo and redo passed.');
