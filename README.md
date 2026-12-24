# teachbyline

[Try the record shop example](https://wll4188.github.io/teachbyline/) · [Download the trainer](https://github.com/wll4188/teachbyline/releases/latest/download/teachbyline.html)

Give it a few examples of each label. Save the result as a JavaScript module you can use without the trainer.

```js
import classify from './classifier.mjs'

classify('Please refund this order').label  // 'Returns'
classify('Do you play jazz on Sundays?').label  // null
```

[![Three labels for a record shop inbox, with an unrelated question left for review](preview.png)](https://wll4188.github.io/teachbyline/)

## A quick experiment

1. Click **Add label** and name it **Events**.
2. Give it two lines, `Live jazz this weekend` and `Who plays on Sundays?`
3. Select the last test question. Check which words pulled it out of **Review**.
4. Save **classifier.mjs**. The default export is a function that returns a label and a ranked list of scores with matching terms.

Use **中文** to switch to the Chinese example. Switching examples replaces the current inputs. The trainer works in memory and reloads with the example.

## What the file contains

The exported module holds the scoring code, labels, vocabulary and weights. **Treat it as private if you used private text.** A word, name or identifying fragment can survive training. Test queries stay out of the model.

The English example produces a file of about 7 kB. Import it from Node 18+ or a modern browser as an ES module. There are no runtime dependencies.

## What it learns

Each label gets a normalized average of its examples’ TF-IDF vectors. Features include words, English spelling fragments and single or adjacent Han characters. A match needs shared features. Unseen synonyms, sarcasm and negation can all trip it up.

A line goes to **Review** if the best cosine score is under 0.16 or the gap to second place is under 0.07. Both are heuristics. Try your own held-out examples before relying on the output.

The trainer accepts 2–8 labels, up to 500 unique training lines and 150 test lines. It ignores duplicate examples within a label and flags conflicting ones.

## Local development

Open `index.html` or run `node bundle.js` for a single-file trainer. Run `node --test test.js` to check both languages and load the actual exported modules.

The edit-and-export workflow borrows an idea from [Teachable Machine](https://github.com/googlecreativelab/teachablemachine-community). The [classifier](model.js) is a small independent implementation. [MIT](LICENSE).
