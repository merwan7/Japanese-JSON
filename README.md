# Japanese-JSON

Japanese kana, kanji lists, and a draft vocabulary corpus in JSON. The
vocabulary data includes kana readings, furigana, and short meaning labels for
study tools and learning games.

## Install

```sh
npm install japanese-json
```

The vocabulary examples require a version that includes the vocabulary exports;
npm version 2.2.1 does not include them. If you're working from a source checkout,
run the examples from the repository root with `require(".")` instead.

## Kana and kanji

```js
const { kana, kanji_array_n5, kanji_map_n5 } = require("japanese-json");

console.log(kana.k.a.Seion);
// { Katakana: 'カ', Hiragana: 'か', Romaji: 'ka' }

console.log(kanji_array_n5.includes("水")); // true
console.log(kanji_map_n5["水"]); // { On: ['sui'], Kun: ['mizu'] }
```

- [`kana.json`](kana.json) groups kana by leading consonant, vowel or yōon
  ending, and voicing (`Seion`, `Dakuon`, or `Handakuon`, where available).
  Each entry has katakana, hiragana, and rōmaji. The leading key is `-` for
  standalone vowels and `*` for standalone ん.
- The `kanji_array_n5` through `kanji_array_n1` exports are tentative kanji
  lists grouped by JLPT level, not an official or verified syllabus.
- [`kanji-map-n5.json`](kanji-map-n5.json) maps N5 kanji to rōmaji on'yomi
  (`On`) and kun'yomi (`Kun`) arrays. The separate
  [`kanji-english-n5.json`](kanji-english-n5.json) file maps characters to
  short English glosses and is not a named export from the package entry point.

Broader coverage of modern kanji is still a goal for a future release.

## Vocabulary

The draft corpus has **300 words in 30 themed collections**, with meaning
labels in English, Spanish, German, Arabic, French, Brazilian Portuguese, Korean,
Simplified Chinese, Traditional Chinese, and Japanese. Japanese labels are short, original explanations of the selected sense rather than repeats of the headword. Each study item links a chosen
written form and kana reading to a specific dictionary sense.

```js
const { vocabulary, vocabulary_n5 } = require("japanese-json");

const water = vocabulary.vocabulary.find(({ id }) => id === "vocab.mizu");
console.log(water.variants[0].written, water.variants[0].reading);
// 水 みず

const item = vocabulary_n5.studyItems.find(({ vocabularyId }) => vocabularyId === water.id);
console.log(item.jlpt.level, item.jlpt.status);
// N5 inferred
```

| Export | Contents |
| --- | --- |
| `vocabulary` | Full bundle: vocabulary entries, study items, and collections |
| `vocabulary_n5` through `vocabulary_n1` | Noncumulative kanji-coverage bundles |
| `vocabulary_unclassified` | Words that cannot be classified from the kanji lists |
| `vocabulary_matching_conflicts` | Word pairs to avoid putting on the same matching board |

**The level bundles are not JLPT vocabulary lists.** They group words by the
hardest constituent kanji in this repository's tentative lists. Words with
unlisted kanji or no kanji are unclassified. The spelling, reading, and sense
are checked against the dictionary source, but the translations, furigana
segmentation, and teaching choices are still draft.

## Build and validate the vocabulary data

Requires Node.js 18 or later. No `npm install` is needed for these commands:

```sh
npm run build:vocabulary
npm test
```

Edit the curation and source selections rather than the generated bundles. See
the [vocabulary data guide](data/vocabulary/README.md) for the schema, source
refresh commands, review workflow, and matching-conflict rules.

## License

The kana and kanji data and repository code are [MIT-licensed](LICENSE). The
JMdict-derived vocabulary data is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
See [license scopes](LICENSES.md) and [JMdict attribution](data/vocabulary/NOTICE.md).
