import assert from 'node:assert/strict';
import test from 'node:test';
import { canAutoCapture, parseScanResult, scheduleAutoCapture, submitScan } from './src/api/scanner.ts';
import { scanCrop } from './src/data/scanCrop.ts';
import { getMaterialById } from './src/data/materials.ts';
import { openScannerCatalog } from './src/navigation/scannerCatalog.ts';
import { scannerChatDraft, scannerGuidance } from './src/data/scannerGuidance.ts';

const sample = {
  request_id: 'scan-test-123',
  item_name: 'plastic water bottle',
  primary_material: 'plastic',
  additional_materials: [],
  catalog_material_id: 'plastic',
  identification_status: 'identified',
  contamination_status: 'none_visible',
  contamination_note: 'No residue is visible in the photo.',
  visible_observations: ['Clear bottle.'],
  requires_clarification: false,
  follow_up_questions: [],
  uncertainty_reason: null,
  policy_note: 'Catalog is a lookup hint.',
  source: 'gemini',
};

function photoForm() {
  const body = new FormData();
  body.append('image', new Blob(['fixture'], { type: 'image/jpeg' }), 'scan.jpg');
  return body;
}

test('posts one named multipart JPEG and validates the response', async () => {
  const result = await submitScan('http://192.168.0.5:8000/', photoForm(), new AbortController().signal, async (url, init) => {
    assert.equal(url, 'http://192.168.0.5:8000/scan');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers, undefined);
    assert.equal(init.body.get('image').name, 'scan.jpg');
    assert.equal(init.body.get('image').type, 'image/jpeg');
    return Response.json(sample);
  });
  assert.deepEqual(result, sample);
  assert.throws(() => parseScanResult({ ...sample, source: 'preview' }), { code: 'invalid_response' });
});

test('configuration, quota and backend failures surface without substitute results', async () => {
  const signal = new AbortController().signal;
  const backend = 'http://192.168.0.5:8000';
  await assert.rejects(submitScan(undefined, photoForm(), signal, () => assert.fail()), { code: 'not_configured' });
  await assert.rejects(submitScan(backend, photoForm(), signal, async () => new Response(null, { status: 429 })), { code: 'rate_limited' });
  await assert.rejects(submitScan(backend, photoForm(), signal, async () =>
    Response.json({ detail: { code: 'invalid_api_key' } }, { status: 502 })), { code: 'invalid_api_key' });
  await assert.rejects(submitScan(backend, photoForm(), signal, async () => { throw new TypeError('offline'); }), { code: 'network' });
});

test('abort and timeout cancel transport and ignore late success', async () => {
  const backend = 'http://localhost:8000';
  const controller = new AbortController();
  let transported;
  let resolve;
  const late = submitScan(backend, photoForm(), controller.signal, (_, init) => {
    transported = init.signal;
    return new Promise((done) => { resolve = done; });
  });
  controller.abort();
  assert.equal(transported.aborted, true);
  resolve(Response.json(sample));
  await assert.rejects(late, { code: 'cancelled' });

  await assert.rejects(submitScan(backend, photoForm(), new AbortController().signal, (_, init) =>
    new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))), 2),
  { code: 'timeout' });
});

test('timed capture runs once after the deadline and a cleaned-up timer never runs', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let shots = 0;
  const cancel = scheduleAutoCapture(Date.now() + 7000, () => { shots += 1; });
  context.mock.timers.tick(6999);
  assert.equal(shots, 0);
  context.mock.timers.tick(1);
  context.mock.timers.tick(20_000);
  assert.equal(shots, 1);
  cancel();
  scheduleAutoCapture(Date.now() + 7000, () => assert.fail('cancel should stop capture'))();
  context.mock.timers.tick(7000);
  assert.equal(canAutoCapture('ready', true, true), true);
  for (const phase of ['analyzing', 'error', 'result', 'picking', 'capturing']) {
    assert.equal(canAutoCapture(phase, true, true), false);
  }
  assert.equal(canAutoCapture('ready', false, true), false);
  assert.equal(canAutoCapture('ready', true, false), false);
});

test('known container gets direct campus guidance even with legacy model questions', () => {
  const result = { ...sample, requires_clarification: true, follow_up_questions: ['Paper, plastic, or something else?'] };
  const guide = scannerGuidance(result, {});
  assert.equal(guide.bin, 'Containers');
  assert.equal(guide.image, 'blue-bin');
  assert.equal(guide.question, undefined);
  assert.match(guide.summary, /rinse/);
  assert.equal(getMaterialById(guide.catalogId).id, 'plastic');
});

test('material choice resolves the material and does not resolve unknown residue', () => {
  const result = { ...sample, item_name: 'bottle', catalog_material_id: null, primary_material: 'unknown',
    identification_status: 'needs_clarification', contamination_status: 'unknown',
    follow_up_questions: ['Is it paper, plastic, or something else?'] };
  const question = scannerGuidance(result, {}).question;
  assert.equal(question.type, 'multiple_choice');
  assert.deepEqual(question.options.map((option) => option.label), ['Plastic', 'Glass', 'Other or unsure']);
  const glass = scannerGuidance(result, { material: 'glass' });
  assert.equal(glass.material, 'glass');
  assert.equal(glass.bin, undefined);
  assert.equal(glass.question.type, 'yes_no');
  assert.deepEqual(glass.question.options.map((option) => option.label), ['Yes', 'No']);
  assert.equal(scannerGuidance(result, { material: 'glass', clean: 'yes' }).bin, 'Containers');
  assert.equal(scannerGuidance(result, { material: 'other' }).question.type, 'free_text');
});

test('visible or confirmed residue keeps items out of recycling until cleaned', () => {
  const dirty = { ...sample, contamination_status: 'visible' };
  assert.equal(scannerGuidance(dirty, {}).question.type, 'yes_no');
  assert.equal(scannerGuidance(dirty, { clean: 'no' }).bin, undefined);
  assert.equal(scannerGuidance(dirty, { clean: 'yes' }).bin, 'Containers');
  assert.match(scannerChatDraft(dirty, { clean: 'yes' }), /empty and clean/);
});

test('covered paper, exclusions and recognizable composite cartons follow separate rules', () => {
  assert.equal(scannerGuidance({ ...sample, item_name: 'office paper', catalog_material_id: 'paper' }, {}).bin, 'Paper and cardboard');
  assert.equal(scannerGuidance({ ...sample, item_name: 'paper plate', catalog_material_id: 'paper' }, {}).bin, 'Trash');
  assert.equal(scannerGuidance({ ...sample, item_name: 'plastic party cup' }, {}).bin, 'Trash');
  const composite = { ...sample, primary_material: 'mixed paper and plastic', catalog_material_id: null, identification_status: 'needs_clarification' };
  assert.equal(scannerGuidance({ ...composite, item_name: 'laminated wrapper' }, { clean: 'yes' }).bin, undefined);
  assert.equal(scannerGuidance({ ...composite, item_name: 'milk carton', identification_status: 'identified' }, {}).bin, 'Containers');
});

test('unknown items accept specific text or offer a rescan without inventing a bin', () => {
  const result = { ...sample, item_name: 'Unknown item', primary_material: 'Unknown', catalog_material_id: null,
    identification_status: 'unknown', contamination_status: 'unknown' };
  assert.equal(scannerGuidance(result, {}).question.type, 'free_text');
  assert.equal(scannerGuidance(result, { clean: 'yes' }).bin, undefined);
  assert.equal(scannerGuidance(result, { item: 'something shiny' }).question.type, 'retake');
  assert.equal(scannerGuidance(result, { item: 'glass food jar' }).question.type, 'yes_no');
  assert.equal(scannerGuidance(result, { item: 'glass food jar', clean: 'yes' }).catalogId, 'glass');
  assert.equal(scannerGuidance({ ...result, identification_status: 'multiple_objects' }, { item: 'glass food jar' }).question.type, 'retake');
});

test('special items map to existing catalog detail IDs across server versions', () => {
  const battery = { ...sample, item_name: 'lithium-ion battery', identification_status: 'unsupported', catalog_material_id: 'steel',
    contamination_status: 'not_applicable' };
  const lithium = scannerGuidance(battery, {});
  assert.equal(lithium.bin, 'Battery collection');
  assert.match(lithium.summary, /Wilson Commons/);
  assert.equal(getMaterialById(lithium.catalogId).name, 'Batteries');
  const coin = { ...battery, item_name: 'lithium coin cell battery', special_catalog_id: 'batteries', catalog_material_id: null };
  assert.equal(scannerGuidance(coin, {}).question.type, 'multiple_choice');
  assert.equal(scannerGuidance(coin, { battery: 'other' }).destination, 'special_disposal');
  assert.match(scannerGuidance(coin, { battery: 'other' }).summary, /Environmental Compliance/);
  const damaged = { ...battery, item_name: 'swollen lithium-ion battery' };
  assert.equal(scannerGuidance(damaged, {}).destination, 'special_disposal');
  const alkaline = { ...battery, item_name: 'alkaline battery' };
  assert.equal(scannerGuidance(alkaline, {}).bin, 'Trash');
  const ink = parseScanResult({ ...battery, item_name: 'toner cartridge', special_catalog_id: 'ink-cartridges', catalog_material_id: null });
  const cartridge = scannerGuidance(ink, {});
  assert.equal(cartridge.bin, 'Printer cartridge collection');
  assert.match(cartridge.summary, /270001/);
  assert.equal(getMaterialById(cartridge.catalogId).name, 'Ink Cartridges');
});

test('crop inverts aspect fill for portrait preview and asymmetric guide placement', () => {
  const frame = { preview: { width: 300, height: 600 }, guide: { x: 50, y: 100, width: 200, height: 250 } };
  assert.deepEqual(scanCrop(frame, { width: 1200, height: 1600 }),
    { originX: 334, originY: 267, width: 532, height: 666 });
});

test('See More routes to existing detail screens and Browse Catalog opens the index', () => {
  const routes = [];
  const navigator = { isReady: () => true, navigate: (...route) => routes.push(route) };
  for (const materialId of ['paper', 'batteries', 'ink-cartridges']) {
    assert.equal(openScannerCatalog(navigator, materialId), true);
    const [detail, params] = routes.pop();
    assert.equal(detail, 'MaterialDetail');
    assert.equal(getMaterialById(params.materialId).id, materialId);
    assert.deepEqual(routes.pop(), ['Catalog']);
  }
  assert.equal(openScannerCatalog(navigator), true);
  assert.deepEqual(routes.pop(), ['Catalog']);
  assert.equal(openScannerCatalog({ ...navigator, isReady: () => false }, 'paper'), false);
  assert.deepEqual(routes, []);
});

test('cup selections distinguish accepted paper cups from excluded foam', () => {
  const cup = { ...sample, item_name: 'cup', identification_status: 'needs_clarification', catalog_material_id: null };
  assert.equal(scannerGuidance(cup, {}).question.type, 'multiple_choice');
  assert.equal(scannerGuidance(cup, { material: 'paper beverage cup' }).bin, 'Containers');
  assert.equal(scannerGuidance(cup, { material: 'foam cup' }).bin, 'Trash');
});

test('crop handles landscape, clamps pixel boundaries and rejects invalid or disjoint layouts', () => {
  const frame = { preview: { width: 600, height: 300 }, guide: { x: -1, y: 0, width: 601, height: 300 } };
  assert.deepEqual(scanCrop(frame, { width: 1600, height: 1200 }),
    { originX: 0, originY: 200, width: 1600, height: 800 });
  assert.throws(() => scanCrop({ ...frame, preview: { width: 0, height: 300 } }, { width: 1600, height: 1200 }), RangeError);
  assert.throws(() => scanCrop({ ...frame, guide: { ...frame.guide, x: 700 } }, { width: 1600, height: 1200 }), RangeError);
});

test('known ordinary campus waste goes directly to Trash even with uncertainty about composition', () => {
  const names = ['Paper Napkin', 'white paper napkin', 'used paper towel', 'facial tissue', 'Chip Bag', "Lay's potato chip bag", 'empty bag of potato chips',
    'laminated candy wrapper', 'Styrofoam cup', 'foam takeout container', 'plastic utensils',
    'disposable plastic fork', 'plastic straw', 'colored plastic party cup', 'red Solo cup'];
  for (const item_name of names) {
    const guide = scannerGuidance({ ...sample, item_name, primary_material: 'mixed', identification_status: 'needs_clarification',
      contamination_status: 'unknown', follow_up_questions: ['What material is it?'] }, {});
    assert.equal(guide.destination, 'trash', item_name);
    assert.equal(guide.bin, 'Trash', item_name);
    assert.equal(guide.question, undefined, item_name);
  }
  assert.match(scannerGuidance({ ...sample, item_name: 'Paper Napkin' }, {}).warning, /compost collection/);
});

test('inseparable unknown packaging gets clarification while actual multiple items get a retake', () => {
  const bonded = { ...sample, item_name: 'bonded pouch', primary_material: 'mixed', identification_status: 'needs_clarification' };
  const guidance = scannerGuidance(bonded, {});
  assert.equal(guidance.destination, 'clarification_needed');
  assert.equal(guidance.question.type, 'free_text');
  assert.match(guidance.summary, /Keep the item whole/);
  const multiple = scannerGuidance({ ...bonded, item_name: 'two chip bags', identification_status: 'multiple_objects' }, {});
  assert.equal(multiple.destination, 'clarification_needed');
  assert.equal(multiple.question.type, 'retake');
});

test('only permanent food contamination of a recognized ordinary item yields Trash', () => {
  const dirty = { ...sample, contamination_status: 'visible' };
  assert.equal(scannerGuidance(dirty, {}).destination, 'clarification_needed');
  assert.equal(scannerGuidance(dirty, { clean: 'no' }).question.id, 'can_clean');
  assert.equal(scannerGuidance(dirty, { clean: 'no', can_clean: 'no' }).destination, 'trash');
  assert.equal(scannerGuidance(dirty, { clean: 'no', can_clean: 'yes' }).question.id, 'clean');
  assert.equal(scannerGuidance(dirty, { clean: 'yes', can_clean: 'yes' }).destination, 'containers');
  assert.equal(scannerGuidance({ ...dirty, item_name: 'grease-soaked pizza box', primary_material: 'cardboard',
    catalog_material_id: 'cardboard' }, {}).destination, 'trash');
  assert.equal(scannerGuidance({ ...dirty, item_name: 'food-soiled paper', primary_material: 'paper',
    catalog_material_id: 'paper' }, {}).destination, 'trash');
  assert.equal(scannerGuidance({ ...dirty, item_name: 'unknown item', identification_status: 'unknown' },
    { clean: 'no', can_clean: 'no' }).destination, 'clarification_needed');
});

test('special and hazardous items override ordinary waste and contamination handling', () => {
  for (const item_name of ['lithium coin cell battery', 'laptop', 'electronic circuit board', 'chemical bottle', 'used needle',
    'fluorescent bulb', 'pesticide container', 'unknown battery', 'toner cartridge', 'lab waste bag', 'non-rechargeable battery']) {
    const guide = scannerGuidance({ ...sample, item_name, identification_status: 'unsupported' }, { clean: 'no', can_clean: 'no' });
    assert.equal(guide.destination, 'special_disposal', item_name);
  }
  assert.equal(scannerGuidance({ ...sample, item_name: 'paper towel', visible_observations: ['Soaked with chemical waste.'] },
    { item: 'paper towel' }).destination, 'special_disposal');
  assert.equal(scannerGuidance({ ...sample, item_name: 'Chip Bag', identification_status: 'unknown' }, {}).destination, 'clarification_needed');
});
