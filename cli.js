#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const {train, makeClassifier, exportModule} = require('./model.js');
const {readTrainingTSV, leaveOneOut} = require('./dataset.js');

const help = [
  'node cli.js train examples.tsv classifier.mjs',
  'node cli.js predict examples.tsv < messages.txt',
  'node cli.js check examples.tsv'
].join('\n');

async function run(args) {
  const [action,source,output] = args;
  if (action === '--help') return console.log(help);
  if (!['train','predict','check'].includes(action) || args.length !== (action === 'train' ? 3 : 2)) {
    throw Error(help);
  }
  const groups = readTrainingTSV(fs.readFileSync(source, 'utf8'));
  if (action === 'check') {
    console.log(JSON.stringify(leaveOneOut(groups,train,makeClassifier),null,2));
    return;
  }
  const data = train(groups);
  if (action === 'train') {
    // Never overwrite a previous model or an input file.
    fs.writeFileSync(output, exportModule(data), {flag:'wx'});
    return;
  }
  const predict = makeClassifier(data);
  const lines = require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity});
  let line = 0;
  for await (const text of lines) {
    line++;
    if (!text.trim()) continue;
    const result = predict(text);
    console.log(JSON.stringify({line,label:result.label,score:result.scores[0].score}));
  }
}
run(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 2;
});
