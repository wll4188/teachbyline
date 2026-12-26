'use strict';
const $ = id => document.getElementById(id);
const palette = ['#ffd19c','#b7ddce','#c7d6ff','#ffd0cb','#e5c6f3','#e2de9c','#b3e2ef','#e8cfbc'];
const groups = () => Array.from($('labels').children);
let generated = '', selected = 0, timer, predictions = [];

function addGroup(name = '', lines = '') {
  if (groups().length >= 8) return;
  const block = document.createElement('div');
  block.className = 'group';
  const head = document.createElement('div');
  head.className = 'cap';
  const label = document.createElement('input');
  label.placeholder = 'Label name';
  label.value = name;
  label.maxLength = 40;
  label.spellcheck = false;
  const count = document.createElement('small');
  const remove = document.createElement('button');
  remove.textContent = '×';
  remove.onclick = () => { block.remove(); changed(); };
  const examples = document.createElement('textarea');
  examples.rows = 4;
  examples.spellcheck = false;
  examples.value = lines;
  examples.placeholder = 'Type examples here, one per line';
  head.append(label, count, remove);
  block.append(head, examples);
  $('labels').append(block);
  return label;
}

function readGroups() {
  const list = groups();
  $('add').disabled = list.length >= 8;
  return list.map((block,i) => {
    const title = block.querySelector('input'), examples = block.querySelector('textarea');
    const remove = block.querySelector('button');
    const name = title.value.trim(), text = examples.value;
    block.style.setProperty('--tag', palette[i]);
    block.querySelector('small').textContent = text.split('\n').filter(s=>s.trim()).length + ' lines';
    title.setAttribute('aria-label', 'Label ' + (i+1));
    examples.setAttribute('aria-label', 'Examples for ' + (name || 'label ' + (i+1)));
    remove.setAttribute('aria-label', 'Remove label ' + (i+1));
    remove.disabled = list.length <= 2;
    return {name,text};
  });
}

function explain(index, result) {
  selected = index;
  Array.from($('rows').children).forEach((el,i) => el.setAttribute('aria-pressed', i === selected));
  $('detail').hidden = false;
  $('scores').replaceChildren();
  for (const {name, score} of result.scores) {
    const line = document.createElement('div'), key = document.createElement('span');
    const track = document.createElement('div'), value = document.createElement('i');
    line.className = 'score';
    key.textContent = key.title = name;
    value.style.width = (100 * score) + '%';
    track.append(value);
    line.append(key, track, score.toFixed(2));
    $('scores').append(line);
  }
  const terms = result.scores[0].terms;
  $('clues').textContent = result.label === null ? 'Weak or close scores. This line needs review.' :
    terms.length ? 'Shared terms: ' + terms.join(', ') : 'Matched on spelling fragments.';
}

function render() {
  clearTimeout(timer);
  generated = '';
  $('download').disabled = true;
  $('saveResults').disabled = $('validate').disabled = true;
  $('report').hidden = true;
  $('rows').replaceChildren();
  $('detail').hidden = true;
  $('error').hidden = true;
  $('size').textContent = $('count').textContent = '';
  const inputs = readGroups();
  if (inputs.every(g => !g.name && !g.text)) return;
  try {
    if (!$('floor').validity.valid || !$('margin').validity.valid) throw Error('Check both review thresholds.');
    const data = train(inputs, $('floor').valueAsNumber, $('margin').valueAsNumber);
    const queries = $('queries').value.split('\n').map(x => x.trim()).filter(Boolean);
    if (queries.length > 150 || queries.some(x => x.length > 1000)) {
      throw Error('Use up to 150 test lines of 1,000 characters each.');
    }
    const predict = makeClassifier(data);
    const results = queries.map(predict);
    predictions = results.map((result,i) => ({text:queries[i], ...result}));
    $('saveResults').disabled = !results.length;
    $('validate').disabled = false;
    $('count').textContent = data.size + ' examples';
    const colors = new Map(inputs.map((item,i) => [item.name, palette[i]]));
    results.forEach((result,i) => {
      const button = document.createElement('button'), badge = document.createElement('span');
      button.className = 'result';
      badge.textContent = result.label ?? 'Review';
      if (result.label !== null) badge.style.setProperty('--tag', colors.get(result.label));
      button.append(queries[i], badge);
      button.onclick = () => explain(i, result);
      $('rows').append(button);
    });
    if (results.length) {
      selected = Math.min(selected, results.length - 1);
      explain(selected,results[selected]);
    }
    generated = exportModule(data);
    $('size').textContent = (new Blob([generated]).size / 1000).toFixed(1) + ' kB';
    $('download').disabled = false;
  } catch (e) {
    $('error').textContent = e.message;
    $('error').hidden = false;
  }
}

let edited = false, language = 'en', withEvents = false;

// Only show the experiment while all the input still belongs to the demo.
// Once someone types, no example button can silently remove their work.
function hint() {
  const zh = language === 'zh';
  $('experiment').textContent = zh ?
    (withEvents ? '加了两句样例，最后一条现在归到「店内活动」。' : '最后一条问爵士乐的留言该分给谁？') :
    (withEvents ? 'Two new examples route the last message to Events.' : 'Where should the jazz question go?');
  $('events').textContent = zh ?
    (withEvents ? '撤回这两句' : '加两句活动样例') :
    (withEvents ? 'Remove those two examples' : 'Try an Events label');
}
function mark(lang) {
  edited = !lang;
  $('jazzHint').hidden = !lang;
  for (const id of ['en','zh']) $(id).setAttribute('aria-pressed', id === lang);
}
function changed() {
  mark(null);
  // Don't offer a stale model while the user types a new example.
  $('download').disabled = $('saveResults').disabled = $('validate').disabled = true;
  $('report').hidden = true;
  clearTimeout(timer);
  timer = setTimeout(render, 100);
}
function load(lang) {
  if (edited && !window.confirm('Replace your current examples and test lines?')) return;
  const sample = samples[lang];
  language = lang || 'en';
  withEvents = false;
  hint();
  $('floor').value = '0.16';
  $('margin').value = '0.07';
  $('tune').open = false;
  mark(lang);
  edited = false;
  $('labels').replaceChildren();
  for (const [name,text] of sample?.labels ?? [['',''],['','']]) addGroup(name, text);
  $('queries').value = sample?.tests ?? '';
  selected = 0;
  render();
}

$('tune').oninput = changed;
$('validate').onclick = () => {
  $('error').hidden = true;
  try {
    const r = leaveOneOut(readGroups(),train,makeClassifier,$('floor').valueAsNumber,$('margin').valueAsNumber);
    $('reportTitle').textContent = r.correct + '/' + r.total + ' correct · ' + r.incorrect + ' wrong · ' + r.review + ' to review';
    $('misses').replaceChildren();
    for (const c of r.cases) {
      if (c.predicted === c.expected) continue;
      const row = document.createElement('li');
      row.textContent = c.example + ' (' + c.expected + ' → ' + (c.predicted ?? 'Review') + ')';
      $('misses').append(row);
    }
    $('report').hidden = false;
    $('report').open = true;
  } catch (error) {
    $('error').textContent = error.message;
    $('error').hidden = false;
  }
};
$('importTSV').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  try {
    if (file.size > 1000000) throw Error('Use a TSV file up to 1 MB.');
    const parsed = readTrainingTSV(await file.text());
    train(parsed); // Check the entire file before replacing the current work.
    $('labels').replaceChildren();
    for (const {name,text} of parsed) addGroup(name,text);
    mark(null);
    selected = 0;
    render();
  } catch (error) {
    $('error').textContent = error.message;
    $('error').hidden = false;
  } finally { $('file').value = ''; }
};
$('saveResults').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(predictions,null,2)],{type:'application/json'}));
  link.download = 'predictions.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
};
$('labels').oninput = changed;
$('queries').oninput = changed;
$('add').onclick = () => { addGroup()?.focus(); mark(null); render(); };
$('reset').onclick = () => load(null);
$('en').onclick = () => load('en');
$('zh').onclick = () => load('zh');
$('download').onclick = () => {
  if (!generated || $('download').disabled) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([generated],{type:'text/javascript;charset=utf-8'}));
  link.download = 'classifier.mjs';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
function eventsDemo() {
  if (edited || $('jazzHint').hidden) return;
  if (withEvents) groups().at(-1).remove();
  else addGroup(...samples[language].eventLabel);
  withEvents = !withEvents;
  hint();
  selected = 3;
  render();
}
$('events').onclick = eventsDemo;
// Only the named built-in samples are addressable from a public URL.
load(['#zh','#zh-events'].includes(location.hash) ? 'zh' : 'en');
if (['#events','#zh-events'].includes(location.hash)) eventsDemo();
