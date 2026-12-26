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

const {readTrainingTSV,leaveOneOut} = require('./dataset.js');
const shop = readTrainingTSV(require('node:fs').readFileSync('shop.tsv','utf8'));

test('load TSV with CRLF, Unicode and repeated labels', () => {
  assert.deepEqual(readTrainingTSV('\uFEFF物流\t单号\r\n退换\t退款\r\n物流\t发货'),[
    {name:'物流',text:'单号\n发货'}, {name:'退换',text:'退款'}
  ]);
  assert.throws(()=>readTrainingTSV('one\ttwo\nbad'), /line 2/);
  assert.deepEqual(shop,prepare(samples.en));
});
test('leave-one-out never trains on a duplicate of the held-out line', () => {
  const groups = [{name:'A',text:'moon\nMOON\nsun'}, {name:'B',text:'dog\ncat'}];
  const r = leaveOneOut(groups,train,makeClassifier);
  assert.equal(r.total,4);
  assert.equal(r.review,4);
  assert.equal(r.correct+r.incorrect+r.review,r.total);
  groups[0].text='one';
  assert.throws(()=>leaveOneOut(groups,train,makeClassifier), /at least two/);
});
test('score floor controls export and validation', async () => {
  const data = train(shop,1,0.1);
  const {default:predict} = await import('data:text/javascript;base64,'+Buffer.from(exportModule(data)).toString('base64'));
  assert.equal(predict('refund').label,null);
  assert.equal(leaveOneOut(shop,train,makeClassifier,1,0.1).review,12);
});
test('batch prediction skips blank lines while keeping source positions', () => {
  const r = require('node:child_process').spawnSync(process.execPath,['cli.js','predict','shop.tsv'],
    {input:'refund\n\nzzzzzz\n',encoding:'utf8'});
  assert.equal(r.status,0);
  const [one,three] = r.stdout.trim().split('\n').map(JSON.parse);
  assert.equal(one.label,'Returns');
  assert.equal(three.line,3);
  assert.equal(three.label,null);
  assert.ok(!r.stdout.includes('refund'));
});

for (const [language,sample] of Object.entries(samples)) {
  test(language+' extra examples route only the jazz question', () => {
    const groups=prepare(sample);
    const [name,text]=sample.eventLabel;
    const questions=sample.tests.split('\n');
    const before=questions.map(makeClassifier(train(groups))).map(r=>r.label);
    const after=questions.map(makeClassifier(train([...groups,{name,text}]))).map(r=>r.label);
    assert.equal(before.at(-1),null);
    assert.equal(after.at(-1),name);
    assert.deepEqual(after.slice(0,-1),before.slice(0,-1));
  });
}
