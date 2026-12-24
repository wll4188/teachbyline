'use strict';

// A label, one tab, then the example. Leave the rest of the line intact.
function readTrainingTSV(text) {
  const byLabel = new Map();
  for (const [i,line] of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).entries()) {
    if (!line.trim()) continue;
    const tab = line.indexOf('\t');
    const name = line.slice(0,tab).trim();
    const sentence = line.slice(tab+1).trim();
    if (tab < 1 || !name || name.length > 40 || !sentence) {
      throw Error('Expected label, tab and example on line ' + (i+1) + ' (label limit 40).');
    }
    if (!byLabel.has(name)) byLabel.set(name, []);
    byLabel.get(name).push(sentence);
  }
  return Array.from(byLabel, ([name,lines]) => ({name,text:lines.join('\n')}));
}

// Caller supplies the same training and prediction functions the editor uses.
// Retrain each fold, including the IDF table, without the held-out example.
function leaveOneOut(groups, fit, build, floor, margin) {
  const full = fit(groups, floor, margin);
  if (full.size > 80) throw Error('Check a smaller set of up to 80 unique examples.');
  const unique = groups.map(({name,text}) => {
    const seen = new Map();
    for (const line of text.split(/\r\n?|\n/)) {
      const key = line.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
      if (key && !seen.has(key)) seen.set(key, line.trim());
    }
    if (seen.size < 2) throw Error('Each label needs at least two distinct examples for this check.');
    return {name:name.trim(), lines:[...seen.values()]};
  });
  const cases = [];
  for (const [i,{name,lines}] of unique.entries()) {
    for (const [j,example] of lines.entries()) {
      const fold = unique.map((group,k) => ({
        name:group.name,
        text:group.lines.filter((_,n) => i !== k || j !== n).join('\n')
      }));
      const predict = build(fit(fold, floor, margin));
      const predicted = predict(example).label;
      cases.push({example, expected:name, predicted});
    }
  }
  const correct = cases.filter(c => c.predicted === c.expected).length;
  const review = cases.filter(c => c.predicted === null).length;
  return {total:cases.length, correct, review, incorrect:cases.length-correct-review, cases};
}

if (typeof module !== 'undefined') module.exports = {readTrainingTSV,leaveOneOut};
