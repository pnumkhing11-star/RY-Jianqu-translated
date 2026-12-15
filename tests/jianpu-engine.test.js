import test from "node:test";
import assert from "node:assert/strict";
import { convertToJianpu } from "../src/jianpu-engine.js";

test("C major diatonic mapping", () => {
  const result = convertToJianpu(["C4","D4","E4","F4","G4","A4","B4"].map(pitch => ({pitch})), "C");
  assert.equal(result.text, "1 2 3 4 5 6 7");
});
test("G major maps G to 1 and F sharp to 7", () => {
  const result = convertToJianpu([{pitch:"G4"},{pitch:"A4"},{pitch:"F#5"}], "G");
  assert.equal(result.text, "1 2 7");
});
test("minor key uses relative major mapping", () => {
  const result = convertToJianpu([{pitch:"C4"},{pitch:"A4"},{pitch:"B4"}], "Am");
  assert.equal(result.text, "1 6 7");
});
test("octave dots are exposed as separate layout metadata", () => {
  const result = convertToJianpu([{pitch:"C3"},{pitch:"C4"},{pitch:"C5"}], "C");
  assert.deepEqual(result.notes.map(n => [n.octaveDotsBelow,n.octaveDotsAbove]), [[1,0],[0,0],[0,1]]);
});
test("beam groups concatenate numerals without rhythm marks", () => {
  const result = convertToJianpu([
    {pitch:"C4",durationBeats:0.25,beamGroup:"a"},
    {pitch:"C4",durationBeats:0.25,beamGroup:"a"},
    {pitch:"F4",durationBeats:1}
  ], "C");
  assert.equal(result.text, "11 4");
});
test("chords are parenthesized", () => {
  const result = convertToJianpu([
    {pitch:"C4",chordGroup:"c"},{pitch:"E4",chordGroup:"c"},{pitch:"G4",chordGroup:"c"}
  ], "C");
  assert.equal(result.text, "(135)");
});
test("rests and dotted durations", () => {
  const result = convertToJianpu([{rest:true,durationBeats:1.5},{pitch:"G4",durationBeats:0.5}], "C");
  assert.equal(result.text, "0. 5̲");
  assert.equal(result.notes[1].rhythm.underlines, 1);
});
test("invalid pitch reports a readable error", () => {
  assert.throws(() => convertToJianpu([{pitch:"H4"}], "C"), /ระดับเสียงไม่ถูกต้อง/);
});

test("standalone octave notes show octave dots in text preview", () => {
  const result = convertToJianpu([{pitch:"C3"},{pitch:"C5"}], "C");
  assert.equal(result.text, "1̣ 1̇");
});

test("Fly Me to the Moon opening reference in D major descends as 1-dot, 7, 6, 5", () => {
  const result = convertToJianpu(
    ["D5","C#5","B4","A4"].map(pitch => ({pitch})),
    "D"
  );
  assert.equal(result.text, "1\u0307 7 6 5");
});


test("treble staff step mapping uses bottom line E4 and ascends diatonically", async () => {
  const { staffStepToPitch } = await import("../src/omr-lite.js");
  assert.deepEqual(
    [0,1,2,3,4,5,6,7,8].map(step => staffStepToPitch(step,"C")),
    ["E4","F4","G4","A4","B4","C5","D5","E5","F5"]
  );
});

test("G major staff mapping applies F sharp without shifting scale degrees", async () => {
  const { staffStepToPitch } = await import("../src/omr-lite.js");
  assert.deepEqual(
    [5,6,7,8].map(step => staffStepToPitch(step,"G")),
    ["C5","D5","E5","F#5"]
  );
  const result = convertToJianpu(
    [5,6,7,8].map(step => ({pitch:staffStepToPitch(step,"G")})),
    "G"
  );
  assert.equal(result.text,"4 5 6 7");
});


test("major-key diatonic scale degrees remain 1 through 7 in common sharp and flat keys", () => {
  const cases = [
    ["C", ["C4","D4","E4","F4","G4","A4","B4"]],
    ["G", ["G4","A4","B4","C5","D5","E5","F#5"]],
    ["D", ["D4","E4","F#4","G4","A4","B4","C#5"]],
    ["A", ["A4","B4","C#5","D5","E5","F#5","G#5"]],
    ["F", ["F4","G4","A4","Bb4","C5","D5","E5"]],
    ["Bb", ["Bb4","C5","D5","Eb5","F5","G5","A5"]],
    ["Eb", ["Eb4","F4","G4","Ab4","Bb4","C5","D5"]]
  ];
  for (const [key, pitches] of cases) {
    const result = convertToJianpu(pitches.map(pitch => ({pitch})), key);
    assert.equal(result.text, "1 2 3 4 5 6 7", key);
  }
});

test("minor-key mapping uses relative major as Jianpu 1", () => {
  const cases = [
    ["Am", ["C4","D4","E4","F4","G4","A4","B4"]],
    ["Dm", ["F4","G4","A4","Bb4","C5","D5","E5"]],
    ["Em", ["G4","A4","B4","C5","D5","E5","F#5"]]
  ];
  for (const [key, pitches] of cases) {
    const result = convertToJianpu(pitches.map(pitch => ({pitch})), key);
    assert.equal(result.text, "1 2 3 4 5 6 7", key);
  }
});


test("octave dots follow the tonic register rather than the absolute C octave", () => {
  const dMajor = convertToJianpu(
    ["D4","C#5","D5","B4"].map(pitch => ({pitch})),
    "D"
  );
  assert.equal(dMajor.text, "1 7 1\u0307 6");
});

test("G major opening reference converts G5 F#5 E5 D5 to 1-dot 7 6 5", () => {
  const result = convertToJianpu(
    ["G5","F#5","E5","D5"].map(pitch => ({pitch})),
    "G"
  );
  assert.equal(result.text, "1\\u0307 7 6 5");
});

test("G major treble-staff positions for the opening reference are G5 F#5 E5 D5", async () => {
  const { staffStepToPitch } = await import("../src/omr-lite.js");
  const pitches = [9,8,7,6].map(step => staffStepToPitch(step,"G"));
  assert.deepEqual(pitches, ["G5","F#5","E5","D5"]);
  assert.equal(convertToJianpu(pitches.map(pitch => ({pitch})), "G").text, "1\\u0307 7 6 5");
});
