/**
 * MusicXML 4.0 lightweight parser for RY Jianqu Translator.
 * Browser-only: uses the platform DOMParser. No dependencies or network access.
 * Supports .musicxml/.xml (not compressed .mxl yet).
 */
const FIFTHS_MAJOR = new Map([
  [-7,"Cb"],[-6,"Gb"],[-5,"Db"],[-4,"Ab"],[-3,"Eb"],[-2,"Bb"],[-1,"F"],
  [0,"C"],[1,"G"],[2,"D"],[3,"A"],[4,"E"],[5,"B"],[6,"F#"],[7,"C#"]
]);
const FIFTHS_MINOR = new Map([
  [-7,"Ab"],[-6,"Eb"],[-5,"Bb"],[-4,"F"],[-3,"C"],[-2,"G"],[-1,"D"],
  [0,"A"],[1,"E"],[2,"B"],[3,"F#"],[4,"C#"],[5,"G#"],[6,"D#"],[7,"A#"]
]);
const KEY_ALTERS = {
  "C":{}, "G":{F:1}, "D":{F:1,C:1}, "A":{F:1,C:1,G:1}, "E":{F:1,C:1,G:1,D:1},
  "B":{F:1,C:1,G:1,D:1,A:1}, "F#":{F:1,C:1,G:1,D:1,A:1,E:1},
  "C#":{F:1,C:1,G:1,D:1,A:1,E:1,B:1},
  "F":{B:-1}, "Bb":{B:-1,E:-1}, "Eb":{B:-1,E:-1,A:-1},
  "Ab":{B:-1,E:-1,A:-1,D:-1}, "Db":{B:-1,E:-1,A:-1,D:-1,G:-1},
  "Gb":{B:-1,E:-1,A:-1,D:-1,G:-1,C:-1}, "Cb":{B:-1,E:-1,A:-1,D:-1,G:-1,C:-1,F:-1}
};
function child(node, name) { return Array.from(node.children).find(el => el.localName === name) || null; }
function children(node, name) { return Array.from(node.children).filter(el => el.localName === name); }
function value(node, name, fallback=null) { const el=child(node,name); return el ? el.textContent.trim() : fallback; }
function naturalPitch(step, alter, octave) {
  const suffix = alter === 2 ? "##" : alter === 1 ? "#" : alter === -1 ? "b" : alter === -2 ? "bb" : "";
  if (suffix.length > 1) return { pitch: step + (alter > 0 ? "#" : "b") + octave, unsupportedDoubleAccidental: true };
  return { pitch: step + suffix + octave, unsupportedDoubleAccidental: false };
}
function keyFromAttributes(attributes) {
  const key=child(attributes,"key");
  if (!key) return null;
  const fifths=Number(value(key,"fifths","0"));
  const mode=(value(key,"mode","major") || "major").toLowerCase();
  const map=mode==="minor" ? FIFTHS_MINOR : FIFTHS_MAJOR;
  const tonic=map.get(fifths);
  return tonic ? { tonic, mode, label: tonic + (mode==="minor" ? "m" : ""), fifths } : null;
}
function pitchClass(step, alter) {
  const pc={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[step];
  return (pc + alter + 120) % 12;
}
function applyAlter(step, octave, alter) {
  const n=naturalPitch(step,alter,octave);
  return n;
}
function keyAlterFor(key, step) {
  const signatureTonic=FIFTHS_MAJOR.get(key.fifths) || key.tonic;
  return (KEY_ALTERS[signatureTonic] || {})[step] || 0;
}
function parsePart(part, initialKey, warnings, partIndex) {
  const events=[];
  let divisions=1, activeKey=initialKey, measureNo=0, accidentalState=new Map();
  let beamCounter=0, activeBeams=new Map(), chordCounter=0;
  for (const measure of children(part,"measure")) {
    measureNo++;
    accidentalState=new Map();
    activeBeams.clear();
    const attributesList=children(measure,"attributes");
    for (const attributes of attributesList) {
      divisions=Number(value(attributes,"divisions",String(divisions))) || divisions;
      const nextKey=keyFromAttributes(attributes);
      if (nextKey) activeKey=nextKey;
    }
    const measureKey=activeKey;
    let cursor=0;
    const previousByVoice=new Map();
    for (const item of Array.from(measure.children)) {
      if (item.localName==="backup") { cursor-=Number(value(item,"duration","0"))/divisions; continue; }
      if (item.localName==="forward") { cursor+=Number(value(item,"duration","0"))/divisions; continue; }
      if (item.localName!=="note") continue;
      const voice=value(item,"voice","1");
      const staff=value(item,"staff","1");
      const voiceKey=staff+":"+voice;
      const rawDuration=Number(value(item,"duration","0"))/divisions;
      const grace=Boolean(child(item,"grace"));
      const duration=rawDuration>0?rawDuration:(grace?0.5:0);
      if (grace && rawDuration<=0) warnings.push("พบ grace note ในห้อง "+measureNo+" จึงใช้ค่าความยาวชั่วคราว 0.5 beat");
      if (duration<=0) { warnings.push("ข้ามโน้ตที่ไม่มี duration ในห้อง "+measureNo); continue; }
      const isChord=Boolean(child(item,"chord"));
      const isRest=Boolean(child(item,"rest"));
      const onset=isChord && previousByVoice.has(voiceKey) ? previousByVoice.get(voiceKey).onset : cursor;
      const beamEls=children(item,"beam");
      const hasBeam=beamEls.length>0;
      let beamGroup=null;
      if (hasBeam) {
        const state=activeBeams.get(voiceKey);
        const primaryBeam=beamEls.filter(b=>(b.getAttribute("number") || "1")==="1");
        const begins=primaryBeam.some(b=>b.textContent.trim()==="begin");
        const ends=primaryBeam.some(b=>b.textContent.trim()==="end");
        if (begins || !state) {
          beamGroup="p"+partIndex+"-m"+measureNo+"-b"+(++beamCounter);
          activeBeams.set(voiceKey,beamGroup);
        } else beamGroup=state;
        if (ends) activeBeams.delete(voiceKey);
      } else {
        activeBeams.delete(voiceKey);
      }
      let event={durationBeats:duration,voice,staff,measure:measureNo,onset,sourcePart:partIndex,sourceOrder:events.length,beamGroup,sourceX:null,grace};
      if (isRest) {
        event.rest=true;
      } else {
        const pitchNode=child(item,"pitch");
        if (!pitchNode) { warnings.push("พบโน้ตที่ไม่มี pitch ในห้อง "+measureNo); cursor+=isChord?0:duration; continue; }
        const step=value(pitchNode,"step");
        const octave=Number(value(pitchNode,"octave","4"));
        const alterNode=child(pitchNode,"alter");
        const keyAlter=keyAlterFor(measureKey,step);
        const stateKey=staff+":"+step+":"+octave;
        let alter=alterNode ? Number(alterNode.textContent.trim()) : (accidentalState.has(stateKey) ? accidentalState.get(stateKey) : keyAlter);
        const accidentalEl=child(item,"accidental");
        if (accidentalEl) {
          const accidentalName=accidentalEl.textContent.trim();
          const accidentalMap={sharp:1,flat:-1,natural:0,double_sharp:2,sharp_sharp:2,double_flat:-2,flat_flat:-2};
          if (Object.prototype.hasOwnProperty.call(accidentalMap,accidentalName)) alter=accidentalMap[accidentalName];
        }
        if (alterNode || accidentalEl) accidentalState.set(stateKey,alter);
        const parsed=applyAlter(step,octave,alter);
        event.pitch=parsed.pitch;
        if (parsed.unsupportedDoubleAccidental) warnings.push("พบเครื่องหมายดับเบิลชาร์ป/แฟลตที่ยังแสดงผลแบบย่อ: "+parsed.pitch);
        event.tie=[...children(item,"tie"),...children(item,"notations").flatMap(n=>children(n,"tied"))].map(t=>t.getAttribute("type"));
        event.slur=children(item,"notations").flatMap(n=>children(n,"slur").map(s=>s.getAttribute("type")));
        event.tuplet=children(item,"notations").flatMap(n=>children(n,"tuplet").map(t=>t.getAttribute("type")));
        event.sourceAccidental=accidentalEl ? accidentalEl.textContent.trim() : null;
      }
      if (isChord) {
        const prior=previousByVoice.get(voiceKey);
        if (prior && prior.onset===onset) {
          const chordId=prior.chordGroup || ("p"+partIndex+"-m"+measureNo+"-c"+(++chordCounter));
          prior.chordGroup=chordId;
          event.chordGroup=chordId;
          for (let j=events.length-1;j>=0;j--) {
            if (events[j]===prior) break;
            if (events[j].onset===onset && events[j].voice===voice && events[j].staff===staff) events[j].chordGroup=chordId;
          }
        }
      }
      events.push(event);
      if (!isChord) {
        previousByVoice.set(voiceKey,{onset,event});
        cursor+=duration;
      }
    }
  }
  return events;
}
export function parseMusicXML(xmlText) {
  if (typeof DOMParser==="undefined") throw new Error("เบราว์เซอร์นี้ยังไม่มี DOMParser สำหรับอ่าน MusicXML");
  const doc=new DOMParser().parseFromString(xmlText,"application/xml");
  if (doc.querySelector("parsererror")) throw new Error("ไฟล์ MusicXML มีรูปแบบ XML ไม่ถูกต้อง");
  const root=doc.documentElement;
  if (!["score-partwise","score-timewise"].includes(root.localName)) throw new Error("ไฟล์นี้ไม่ใช่ MusicXML แบบ score-partwise/score-timewise");
  if (root.localName==="score-timewise") throw new Error("ขณะนี้รองรับ MusicXML แบบ score-partwise เท่านั้น");
  const parts=children(root,"part");
  if (!parts.length) throw new Error("ไม่พบข้อมูล part ใน MusicXML");
  const firstAttributes=children(parts[0],"measure").flatMap(m=>children(m,"attributes")).find(a=>child(a,"key"));
  const firstKey=firstAttributes ? child(firstAttributes,"key") : null;
  let initialKey=null;
  if (firstKey) {
    const keyNode=firstKey;
    const fifths=Number(value(keyNode,"fifths","0"));
    const mode=(value(keyNode,"mode","major")||"major").toLowerCase();
    const tonic=(mode==="minor"?FIFTHS_MINOR:FIFTHS_MAJOR).get(fifths);
    if (tonic) initialKey={tonic,mode,label:tonic+(mode==="minor"?"m":""),fifths};
  }
  if (!initialKey) {
    const fifths=0;
    const tonic=FIFTHS_MAJOR.get(fifths) || "C";
    initialKey={tonic,mode:"major",label:tonic,fifths};
  }
  const warnings=[];
  const events=parts.flatMap((part,index)=>parsePart(part,initialKey,warnings,index));
  events.sort((a,b)=>a.sourcePart-b.sourcePart || String(a.staff).localeCompare(String(b.staff)) || String(a.voice).localeCompare(String(b.voice)) || a.measure-b.measure || a.onset-b.onset || a.sourceOrder-b.sourceOrder);
  return {
    title: value(child(root,"work") || root,"work-title") || value(child(root,"movement-title") || root,"movement-title") || "Untitled score",
    initialKey: initialKey.label,
    events,
    warnings,
    metadata: { partCount:parts.length, noteCount:events.length, format:"MusicXML score-partwise" }
  };
}
