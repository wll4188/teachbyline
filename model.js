'use strict';

// These three functions also ship in the generated module. Keep them pure:
// no page state, no browser APIs, no dependency on the training code.
function features(input) {
  const terms = new Map();
  const add = (term, weight) => terms.set(term, Math.max(terms.get(term) || 0, weight));
  const text = input.normalize('NFKC').toLowerCase();
  const runs = text.match(/\p{Script=Han}+|(?:(?!\p{Script=Han})[\p{L}\p{N}])+/gu) || [];
  for (const run of runs) {
    if (/^\p{Script=Han}/u.test(run)) {
      const chars = [...run];
      for (let i = 0; i < chars.length; i++) {
        add(chars[i], 0.35);
        if (i) add(chars[i-1] + chars[i], 1);
      }
    } else {
      if (/^(the|a|an|and|is|it|at|to|in|or|for|of|my|i|we|this|that|can|do|how|when|are|will|you|your|please|on|as|be)$/.test(run)) continue;
      add(run, 1);
      // Weak subword features let 'shipped' and 'shipping' share evidence.
      // Mark them separately so a trigram cannot equal a complete word.
      if (/^[a-z]{5,}$/.test(run)) {
        for (let i = 0; i + 3 <= run.length; i++) add('·' + run.slice(i, i + 3), 0.28);
      }
    }
  }
  return terms;
}

function unit(vector) {
  let squared = 0;
  for (const value of vector.values()) squared += value * value;
  const length = Math.sqrt(squared);
  if (length) for (const [key,value] of vector) vector.set(key, value / length);
  return vector;
}

function makeClassifier(data) {
  const idf = new Map(data.idf);
  const classes = data.classes.map(([name, weights]) => [name, new Map(weights)]);
  return function classify(input) {
    const query = features(input);
    // Keep unfamiliar terms in the denominator. One recognized word in
    // a paragraph of unrelated text should be weaker than that word alone.
    for (const [key,weight] of query) query.set(key, weight * (idf.get(key) ?? data.unseen));
    unit(query);
    const scores = classes.map(([name, center]) => {
      let score = 0;
      const evidence = [];
      for (const [term,value] of query) {
        if (!center.has(term)) continue;
        const contribution = value * center.get(term);
        score += contribution;
        if (!term.startsWith('·')) evidence.push([term, contribution]);
      }
      evidence.sort((a,b) => b[1] - a[1]);
      return {name, score:Math.min(1,score), terms:evidence.slice(0,4).map(pair => pair[0])};
    }).sort((a,b) => b.score - a.score);
    const gap = scores[0].score - scores[1].score;
    const review = scores[0].score < data.floor || gap < data.margin;
    return {label:review ? null : scores[0].name, scores};
  };
}

function train(groups, floor = 0.16, margin = 0.07) {
  if (!Number.isFinite(floor) || !Number.isFinite(margin) || floor < 0 || floor > 1 || margin <= 0 || margin > 1) {
    throw Error('Choose thresholds between 0 and 1, with a positive margin.');
  }
  if (groups.length < 2 || groups.length > 8) throw Error('Use 2 to 8 labels.');
  const names = new Set(), seen = new Map(), frequency = new Map();
  const documents = [];
  for (const group of groups) {
    const label = group.name.trim();
    if (!label || names.has(label.toLowerCase())) throw Error('Give each label a distinct name.');
    names.add(label.toLowerCase());
    const lines = group.text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.length) throw Error('Add examples under ' + label + '.');
    for (const line of lines) {
      const normalized = line.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
      if (seen.has(normalized)) {
        if (seen.get(normalized) !== label) throw Error('The same example appears under two labels.');
        continue;
      }
      if (seen.size >= 500 || line.length > 300) throw Error('Use up to 500 examples and 300 characters per line.');
      seen.set(normalized, label);
      const words = features(line);
      if (!words.size) throw Error('Add a more specific example under ' + label + '.');
      for (const term of words.keys()) frequency.set(term, (frequency.get(term) || 0) + 1);
      documents.push([label, words]);
    }
  }
  // Normalizing each example before averaging prevents long lines and
  // large classes from winning simply because they contain more words.
  const idf = new Map();
  const inverse = df => 1 + Math.log((documents.length + 1) / (df + 1));
  for (const [term,count] of frequency) idf.set(term, inverse(count));
  const centers = new Map();
  for (const [label,vector] of documents) {
    if (!centers.has(label)) centers.set(label, new Map());
    const center = centers.get(label);
    for (const [term,weight] of vector) vector.set(term, weight * idf.get(term));
    for (const [term,value] of unit(vector)) center.set(term, (center.get(term) || 0) + value);
  }
  const round = map => Array.from(map, ([k,v]) => [k, Number(v.toFixed(7))]);
  return {
    idf:round(idf), unseen:inverse(0), floor, margin,
    classes:Array.from(centers, ([label,center]) => [label, round(unit(center))]),
    size:documents.length
  };
}

function exportModule(data) {
  // Only JSON-encoded data crosses the boundary. Labels may contain quotes,
  // backticks and HTML. Never interpolate them into executable source.
  const literal = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return [
    '// Generated by teachbyline. Includes labels and learned vocabulary. Keep private if sensitive.',
    '// Usage: import classify from "./classifier.mjs"; classify("a sentence").label',
    features.toString(), unit.toString(), makeClassifier.toString(),
    'const data = ' + literal + ';',
    'export default makeClassifier(data);'
  ].join('\n\n');
}

if (typeof module !== 'undefined') module.exports = {features,train,makeClassifier,exportModule};
