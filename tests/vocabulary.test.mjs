import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build, classify, makeFurigana, matchingConflicts, partition, validateBundle, verifySource } from "../scripts/vocabulary.mjs";
import pkg from "../index.js";
const readJson = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const outputs = build();
const bundle = outputs["vocabulary.json"];
const curation = readJson("../data/vocabulary/curation.json");
const selections = readJson("../data/vocabulary/source-selections.json");
const curatedCount = Object.values(curation.collections).reduce((sum, collection) => sum + collection.words.length, 0);
const clone = () => structuredClone(bundle);

test("all level bundles partition the complete dataset without dropping unclassified words", () => {
  const files = [5, 4, 3, 2, 1].map((n) => `vocabulary-n${n}.json`).concat("vocabulary-unclassified.json");
  const ids = files.flatMap((file) => outputs[file].studyItems.map((s) => s.id));
  assert.equal(ids.length, curatedCount);
  assert.equal(new Set(ids).size, curatedCount);
  assert.deepEqual(ids.sort(), bundle.studyItems.map((s) => s.id).sort());
  files.forEach((file) => assert(validateBundle(outputs[file])));
});

test("kanji grouping uses the hardest known constituent and earliest introduction on overlap", () => {
  const lists = { N5: ["水", "日"], N4: ["曜", "水"], N3: [], N2: [], N1: [] };
  assert.equal(classify("水曜日", lists).level, "N4");
  assert.equal(classify("水", lists).level, "N5");
  const missing = classify("水椅", lists);
  assert.equal(missing.level, null);
  assert.deepEqual(missing.unlistedKanji, ["椅"]);
  assert.equal(classify("ありがとう", lists).level, null);
});

test("unlisted characters remain explicit instead of being silently assigned N1", () => {
  const unknown = partition(bundle, null);
  assert.deepEqual(unknown.vocabulary.map((v) => v.variants[0].written), ["椅子", "鍵", "鞄", "鍋", "袖"]);
  assert(unknown.studyItems.every((s) => s.jlpt.unlistedKanji.length));
});

test("furigana preserves okurigana and groups irregular readings", () => {
  assert.deepEqual(makeFurigana("生きる", "いきる"), [{ base: "生", reading: "い" }, { base: "きる", reading: null }]);
  assert.deepEqual(makeFurigana("今日", "きょう"), [{ base: "今日", reading: "きょう" }]);
  assert.deepEqual(makeFurigana("ご飯", "ごはん"), [{ base: "ご", reading: null }, { base: "飯", reading: "はん" }]);
  assert.deepEqual(makeFurigana("こんにちは", "こんにちは"), [{ base: "こんにちは", reading: null }]);
});

test("invalid furigana, duplicate IDs, and broken references fail validation", () => {
  let invalid = clone(); invalid.vocabulary[0].variants[0].furigana[0].reading = "すい";
  assert.throws(() => validateBundle(invalid), /Furigana reading mismatch/);
  invalid = clone(); invalid.vocabulary.push(invalid.vocabulary[0]);
  assert.throws(() => validateBundle(invalid), /Duplicate vocabulary ID/);
  invalid = clone(); invalid.studyItems[0].variantId = "missing";
  assert.throws(() => validateBundle(invalid), /Dangling variant/);
  invalid = clone(); invalid.collections[0].studyItemIds.push("study.missing");
  assert.throws(() => validateBundle(invalid), /Dangling study/);
});

test("missing translations and sense-to-variant mismatches fail validation", () => {
  let invalid = clone(); delete invalid.vocabulary[0].senses[0].translations.ar;
  assert.throws(() => validateBundle(invalid), /Missing ar translation/);
  invalid = clone(); invalid.vocabulary[0].senses[0].variantIds = ["missing"];
  assert.throws(() => validateBundle(invalid));
});

test("source verification enforces both reading and meaning restrictions", () => {
  const entry = {
    id: "1", kanji: [{ text: "甲" }, { text: "乙" }],
    kana: [{ text: "こう", appliesToKanji: ["甲"] }, { text: "おつ", appliesToKanji: ["乙"] }],
    sense: [{ appliesToKanji: ["甲"], appliesToKana: ["こう"], partOfSpeech: ["n"], gloss: [{ text: "example" }] }],
  };
  const selection = { entryId: "1", senseIndex: 0, glosses: ["example"] };
  assert(verifySource(entry, selection, "甲", "こう", "noun"));
  assert.throws(() => verifySource(entry, selection, "乙", "こう", "noun"), /Invalid reading/);
  assert.throws(() => verifySource(entry, selection, "乙", "おつ", "noun"), /Sense restriction/);
  assert.throws(() => verifySource(entry, { ...selection, glosses: ["changed"] }, "甲", "こう", "noun"), /Source gloss changed/);
});

test("matching conflicts include homophones, alternate readings, and localized duplicate labels", () => {
  const conflicts = outputs["data/vocabulary/matching-conflicts.json"].conflicts;
  const has = (mode, a, b, locale) => conflicts.some((c) => c.mode === mode && c.locale === locale && c.studyItemIds.includes(a) && c.studyItemIds.includes(b));
  assert(has("readingMatch", "study.hana.flower", "study.hana-nose.nose"));
  assert(has("readingMatch", "study.juu.ten", "study.to.door"));
  assert(has("meaningMatch", "study.ashita.tomorrow", "study.asa.morning", "es"));
  assert(has("meaningMatch", "study.ashita.tomorrow", "study.asa.morning", "de"));
  assert(has("readingMatch", "study.sentaku.laundry", "study.sentaku-choice.choice"));
  const labels = (word) => Object.fromEntries(["en", "es", "de", "ar", "fr", "pt-BR", "ko", "zh-Hans", "zh-Hant", "ja"].map(locale => [locale, word]));
  assert.equal(matchingConflicts([
    { id: "a", written: "水", reading: "みず", acceptedReadings: ["みず"], labels: labels("water") },
    { id: "b", written: "山", reading: "やま", acceptedReadings: ["やま"], labels: labels("mountain") },
  ]).length, 0);
});

test("legacy npm exports remain available alongside the new datasets", () => {
  for (const key of ["kana", "kanji_map_n5", "kanji_array_n1", "kanji_array_n2", "kanji_array_n3", "kanji_array_n4", "kanji_array_n5"]) assert(pkg[key]);
  assert.equal(pkg.vocabulary.vocabulary.length, curatedCount);
  assert.equal(pkg.vocabulary_n5.schemaVersion, 1);
  assert(pkg.vocabulary_matching_conflicts.conflicts.length > 0);
});

test("expanded vocabulary preserves deliberately selected later dictionary senses", () => {
  for (const [id, label, sourceGloss] of [
    ["netsu", "fever", "fever"],
    ["kaifuku", "recovery", "recovery (from an illness)"],
    ["suishin", "advancing a project", "promotion (of a policy, project, movement, etc.)"],
  ]) {
    const word = bundle.vocabulary.find((v) => v.id === `vocab.${id}`);
    assert.equal(word.senses[0].translations.en.label, label);
    assert.equal(word.sourceRefs[0].senseIndex, 1);
    const selection = selections[id];
    assert(selection.glosses.includes(sourceGloss));
  }
});

test("all ten locale labels and theme titles are present and draft provenance is retained", () => {
  const locales = ["en", "es", "de", "ar", "fr", "pt-BR", "ko", "zh-Hans", "zh-Hant", "ja"];
  const report = outputs["data/vocabulary/build-report.json"];
  assert.deepEqual(report.locales, locales);
  assert.equal(report.translationCount, curatedCount * locales.length);
  for (const word of bundle.vocabulary) {
    const labels = word.senses[0].translations;
    assert.deepEqual(Object.keys(labels), locales);
    for (const locale of locales) assert(labels[locale].label.trim());
    for (const locale of locales.slice(4)) assert.equal(labels[locale].reviewStatus, "draft");
  }
  for (const theme of bundle.collections) assert.deepEqual(Object.keys(theme.titles), locales);
  const airplane = bundle.vocabulary.find(v => v.id === "vocab.hikouki").senses[0].translations;
  assert.deepEqual(locales.slice(4, 9).map(locale => airplane[locale].label), ["avion", "avião", "비행기", "飞机", "飛機"]);
  const bicycle = bundle.vocabulary.find(v => v.id === "vocab.jitensha").senses[0].translations;
  assert.equal(bicycle["zh-Hans"].label, "自行车");
  assert.equal(bicycle["zh-Hant"].label, "腳踏車");
});

test("historical source-assisted audit covers original nine languages and every correction is reflected in the generated corpus", () => {
  const audit = readJson("../data/vocabulary/translation-audit-2026-12-24.json");
  const locales = outputs["data/vocabulary/build-report.json"].locales;
  assert.equal(audit.entries.length, curatedCount);
  assert.equal(new Set(audit.entries.map(entry => entry.id)).size, curatedCount);
  for (const entry of audit.entries) {
    const word = bundle.vocabulary.find(word => word.id === `vocab.${entry.id}`);
    assert(word);
    assert.equal(word.sourceRefs[0].entryId, entry.jmdictEntryId);
    assert.equal(word.sourceRefs[0].senseIndex, entry.selectedEnglishSenseIndex);
    assert.equal(word.variants[0].reading, entry.reading);
    assert.equal(word.variants[0].written, entry.written);
    assert.deepEqual(Object.keys(entry.review), locales.filter(locale => locale !== "ja"));
  }
  for (const correction of audit.corrections) {
    const word = bundle.vocabulary.find(word => word.id === `vocab.${correction.id}`);
    assert.equal(word.senses[0].translations[correction.locale].label, correction.new);
    assert.equal(word.senses[0].translations[correction.locale].reviewStatus, "draft");
  }
});
