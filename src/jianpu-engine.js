/**
 * RY Jianqu conversion engine
 * Browser-safe, dependency-free ES module. No network, storage, or server calls.
 *
 * Input events are normalized note data from a future OMR layer:
 * { pitch: "C4" | "F#5" | "Bb3", durationBeats?: number,
 *   beamGroup?: string|number, chordGroup?: string|number,
 *   rest?: boolean, voice?: string, sourceX?: number }
 *
 * The engine does not guess pitches from images. OMR must supply pitch names.
 */
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const DEGREE_BY_CHROMATIC = [
  { degree: 1, accidental: "" },
  { degree: 1, accidental: "#" },
  { degree: 2, accidental: "" },
  { degree: 3, accidental: "b" },
  { degree: 3, accidental: "" },
  { degree: 4, accidental: "" },
  { degree: 4, accidental: "#" },
  { degree: 5, accidental: "" },
  { degree: 6, accidental: "b" },
  { degree: 6, accidental: "" },
  { degree: 7, accidental: "b" },
  { degree: 7, accidental: "" }
];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function mod(n, m) { return ((n % m) + m) % m; }

function parseKey(key) {
  const match = /^([A-G])([#b]?)(m|min|minor)?$/i.exec(String(key || ""));
  if (!match) throw new Error("ระบุคีย์ไม่ถูกต้อง เช่น C, G, F#, Bb หรือ Am");
  const letter = match[1].toUpperCase();
  const accidental = match[2] || "";
  const minor = Boolean(match[3]);
  let tonicPc = mod(LETTER_PC[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0), 12);
  // Minor keys use their relative major as Jianpu 1.
  const referencePc = minor ? mod(tonicPc + 3, 12) : tonicPc;
  return { tonicPc, referencePc, minor, label: String(key) };
}

function parsePitch(pitch) {
  const match = /^([A-G])([#b]?)(-?\d+)$/.exec(String(pitch || ""));
  if (!match) throw new Error(`ระดับเสียงไม่ถูกต้อง: ${pitch}. ใช้รูปแบบ C4, F#5 หรือ Bb3`);
  const letter = match[1];
  const accidental = match[2] || "";
  const octave = Number(match[3]);
  const pc = mod(LETTER_PC[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0), 12);
  const midi = (octave + 1) * 12 + pc;
  return { letter, accidental, octave, pc, midi };
}

function pitchToDegree(pitch, referencePc) {
  const parsed = parsePitch(pitch);
  const chromatic = mod(parsed.pc - referencePc, 12);
  let mapped = { ...DEGREE_BY_CHROMATIC[chromatic] };

  // Preserve the written enharmonic direction when possible.
  if (parsed.accidental === "#") {
    const sharpMap = { 1: [1, "#"], 3: [2, "#"], 6: [4, "#"], 8: [5, "#"], 10: [6, "#"] };
    if (sharpMap[chromatic]) mapped = { degree: sharpMap[chromatic][0], accidental: sharpMap[chromatic][1] };
  } else if (parsed.accidental === "b") {
    const flatMap = { 1: [2, "b"], 3: [3, "b"], 6: [5, "b"], 8: [6, "b"], 10: [7, "b"] };
    if (flatMap[chromatic]) mapped = { degree: flatMap[chromatic][0], accidental: flatMap[chromatic][1] };
  }

  // Jianpu octave marks are relative to the tonic register, not the
  // absolute C4/C5 boundary. Place the key's tonic in octave 4 as the
  // reference (e.g. D4=1, C#5=7 in D major; D5=1-dot).
  const tonicReferenceMidi = 60 + referencePc;
  const octaveDots = Math.floor((parsed.midi - tonicReferenceMidi) / 12);
  return {
    pitch: String(pitch),
    midi: parsed.midi,
    degree: mapped.degree,
    accidental: mapped.accidental,
    octaveDotsAbove: Math.max(0, octaveDots),
    octaveDotsBelow: Math.max(0, -octaveDots)
  };
}

function rhythmFor(durationBeats = 1) {
  if (!(durationBeats > 0) || !Number.isFinite(durationBeats)) {
    throw new Error("ความยาวโน้ตต้องเป็นตัวเลขมากกว่า 0");
  }
  if (durationBeats >= 1 && Number.isInteger(durationBeats)) {
    return { dashes: durationBeats - 1, underlines: 0, dotted: false, supported: true };
  }
  const candidates = [
    { beats: 0.5, underlines: 1, dotted: false },
    { beats: 0.25, underlines: 2, dotted: false },
    { beats: 0.125, underlines: 3, dotted: false },
    { beats: 0.75, underlines: 1, dotted: true },
    { beats: 0.375, underlines: 2, dotted: true },
    { beats: 0.1875, underlines: 3, dotted: true },
    { beats: 1.5, underlines: 0, dotted: true },
    { beats: 3, underlines: 0, dotted: true }
  ];
  const found = candidates.find(item => Math.abs(item.beats - durationBeats) < 1e-8);
  return found
    ? { dashes: found.underlines ? 0 : Math.max(0, Math.round((durationBeats / (found.dotted ? 1.5 : 1)) - 1)), underlines: found.underlines, dotted: found.dotted, supported: true }
    : { dashes: 0, underlines: 0, dotted: false, supported: false, originalDurationBeats: durationBeats };
}

function formatDisplayNumeral(note) {
  if (note.rest) return "0";
  const octaveAbove = "\u0307".repeat(note.octaveDotsAbove || 0);
  const octaveBelow = "\u0323".repeat(note.octaveDotsBelow || 0);
  return (note.accidental || "") + String(note.degree) + octaveAbove + octaveBelow;
}

function convertEvent(event, referencePc) {
  if (event.rest) {
    const rhythm = rhythmFor(event.durationBeats ?? 1);
    return { ...event, degree: 0, accidental: "", numeral: "0", displayNumeral: "0", octaveDotsAbove: 0, octaveDotsBelow: 0, rhythm };
  }
  const converted = pitchToDegree(event.pitch, referencePc);
  const result = { ...event, ...converted, numeral: String(converted.degree), rhythm: rhythmFor(event.durationBeats ?? 1) };
  result.displayNumeral = formatDisplayNumeral(result);
  return result;
}

/**
 * Convert a sequence. Beam-connected notes are emitted as consecutive digits,
 * e.g. beamGroup "a": 1,1 then an independent 4 => "11 4".
 * Chord members are wrapped together, e.g. "(135)".
 * Tie/slur/tuplet/source geometry metadata is passed through unchanged.
 */
export function convertToJianpu(events, key = "C") {
  if (!Array.isArray(events)) throw new Error("events ต้องเป็นรายการโน้ต");
  const parsedKey = parseKey(key);
  const converted = events.map(event => convertEvent(event, parsedKey.referencePc));
  const warnings = [];
  const chunks = [];
  let i = 0;

  while (i < converted.length) {
    const event = converted[i];
    if (event.chordGroup != null) {
      const group = [];
      const groupId = event.chordGroup;
      while (i < converted.length && converted[i].chordGroup === groupId) group.push(converted[i++]);
      const text = group.map(item => item.displayNumeral ?? item.numeral).join("");
      chunks.push({ type: "chord", text: `(${text})`, notes: group });
      continue;
    }
    if (event.beamGroup != null) {
      const group = [];
      const groupId = event.beamGroup;
      while (i < converted.length && converted[i].beamGroup === groupId) group.push(converted[i++]);
      const text = group.map(item => item.displayNumeral ?? item.numeral).join("");
      chunks.push({ type: "beam", text, notes: group });
      continue;
    }
    const rhythm = event.rhythm;
    if (!rhythm.supported) warnings.push(`ยังไม่รองรับค่าจังหวะ ${event.durationBeats} beats ของโน้ต ${event.pitch || "พัก"}`);
    chunks.push({ type: event.rest ? "rest" : "note", text: (event.displayNumeral ?? event.numeral).replace(/(\d)/g, "$1" + "\u0332".repeat(rhythm.underlines)) + "-".repeat(rhythm.dashes) + (rhythm.dotted ? "." : ""), notes: [event] });
    i++;
  }

  return {
    key: parsedKey.label,
    referenceTonicMidiClass: parsedKey.referencePc,
    text: chunks.map(chunk => chunk.text).join(" "),
    chunks,
    notes: converted,
    warnings,
    limitations: [
      "จุดบอก octave อ้างอิงจาก octave ของ tonic ในคีย์เริ่มต้น โดยวาง tonic ไว้ที่ octave 4",
      "การแปลงนี้รับชื่อระดับเสียงที่อ่านมาแล้ว ยังไม่อ่านภาพหรือ PDF ด้วยตัวเอง",
      "โน้ตที่อยู่ใน chordGroup หรือ beamGroup ใช้รูปแบบกลุ่มตามกฎเจ้าของโปรเจกต์"
    ]
  };
}
