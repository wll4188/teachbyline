'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {train, makeClassifier, exportModule} = require('./model.js');
const samples = require('./samples.js');
const prepare = s => s.labels.map(([name,text]) => ({name,text}));

for (const [lang,sample] of Object.entries(samples)) {
  test(lang + ' record shop examples and one unrelated question', () => {
    const predict = makeClassifier(train(prepare(sample)));
    const expected = sample.labels.map(([name]) => name);
    assert.deepEqual(sample.tests.split('\n').map(x => predict(x).label), [...expected,null]);
  });
  test(lang + ' module works without the trainer', async () => {
    const data = train(prepare(sample));
    const source = exportModule(data);
    const {default:predict} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    for (const query of sample.tests.split('\n')) {
      assert.deepEqual(predict(query),makeClassifier(data)(query));
      assert.ok(!source.includes(query));
    }
  });
}
test('repeated examples in a class count once', () => {
  const inputs = prepare(samples.en);
  const original = train(inputs);
  inputs[0].text += '\n  WHERE is my parcel?  ';
  assert.deepEqual(train(inputs),original);
});
test('conflicting lines and ambiguous label names are rejected', () => {
  const groups = prepare(samples.en);
  assert.throws(() => train([groups[0]]), /2 to 8/);
  assert.throws(() => train([groups[0],groups[0]]), /distinct/);
  assert.throws(() => train([groups[0],{name:'other',text:groups[0].text}]), /two labels/);
  assert.throws(() => train([...groups,{name:'more',text:''}]), /Add examples/);
});
test('tie, unknown word, and blank query return null', () => {
  const predict = makeClassifier(train([{name:'A',text:'red yellow'}, {name:'B',text:'yellow red'}]));
  for (const q of ['yellow','', 'carrot']) assert.equal(predict(q).label,null);
});
test('label names round-trip as data', async () => {
  const labels = prepare(samples.en);
  labels[0].name = '</script> " $&';
  labels[1].name = '__proto__';
  const code = exportModule(train(labels));
  assert.ok(!code.includes('</script>'));
  const {default:predict} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  assert.equal(predict('tracking number').label,labels[0].name);
  assert.equal(predict('refund').label,'__proto__');
});
test('limits and thresholds', () => {
  const inputs = prepare(samples.zh);
  assert.throws(() => train(inputs,0.1,0), /thresholds/);
  inputs[0].text = 'x'.repeat(301);
  assert.throws(() => train(inputs), /300 characters/);
});
