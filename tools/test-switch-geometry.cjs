const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function section(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert(first >= 0 && last > first, 'Missing geometry section');
  return source.slice(first, last);
}

// Exercise the editor's actual geometry and snapping code without a browser.
const context = { pieces: [] };
vm.runInNewContext(
  section('  const rad =', '  const icons =') +
  section('  const linePath =', '  function drawRoutes(') +
  section('  function center(', '  // Library illustrations') +
  section('  function portIndex(', '  function showGhost(') +
  'globalThis.geometry = { transform, ports, routes, distance, angleDiff, center, propose, portIndex };',
  context
);
const g = context.geometry;
const tolerance = 1e-8;
function near(actual, expected) {
  assert(g.distance(actual, expected) < tolerance,
    `Position mismatch: ${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);
}
function sameAngle(actual, expected) {
  assert(g.angleDiff(actual, expected) < tolerance, 'Direction mismatch');
}
function inFrame(piece, frame) {
  return { ...piece, ...g.transform(piece, frame) };
}

for (const sign of [-1, 1]) {
  for (const angle of [0, 11.25, 90, 173.7, 270]) {
    const frame = { x: 41.3, y: -17.5, a: angle };
    const first = inFrame({ id: 1, type: sign > 0 ? 'right' : 'left', x: 0, y: 0, a: 0 }, frame);
    const second = inFrame({ id: 2, type: sign > 0 ? 'left' : 'right', x: 96, y: 0, a: 180 }, frame);
    const branch1 = g.ports(first)[1];
    const branch2 = g.ports(second)[1];
    const curve1 = { id: 3, type: 'curve', flip: sign > 0, ...branch1 };
    const curve2 = { id: 4, type: 'curve', flip: sign < 0, ...branch2 };
    const end1 = g.ports(curve1)[1];
    const end2 = g.ports(curve2)[1];
    near(end1, g.transform({ x: 48, y: sign * 16, a: 0 }, frame));
    near(end1, end2);
    sameAngle(end1.a, end2.a + 180);
    sameAngle(end1.a, frame.a);

    const straight1 = inFrame({ id: 5, type: 'straight', x: 32, y: 0, a: 0 }, frame);
    const straight2 = inFrame({ id: 6, type: 'straight', x: 48, y: 0, a: 0 }, frame);
    const free = g.portIndex(null, [first, second, curve1, curve2, straight1, straight2]).free;
    assert.equal(free.length, 2, 'Only the two main-line ends should remain free');

    // The placement preview must snap the return curve to the same branch port.
    context.pieces = [first];
    const preview = g.propose(g.center(curve1), 'curve', curve1.a, curve1.flip);
    assert(preview.snapped, 'Return curve should snap to the switch');
    const previewStart = g.ports(preview)[0];
    near(previewStart, branch1);
    sameAngle(previewStart.a, branch1.a + 180);
  }
}

console.log('Switch geometry, opposing-switch closure, and snapping passed.');
