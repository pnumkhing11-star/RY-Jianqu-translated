/**
 * RY Jianqu OMR Lite v0.1
 * Experimental browser-only notehead locator for clean printed treble-clef scores.
 * No network calls, dependencies, storage, or uploads.
 *
 * Scope: one staff system at a time, treble clef, no skew correction yet.
 * Rhythm, beams, rests, ties, slurs and key signature detection are not inferred.
 */
const LETTERS = ["E", "F", "G", "A", "B", "C", "D"];
const NATURAL_PC = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
const FIFTHS = { C:0, G:1, D:2, A:3, E:4, B:5, "F#":6, "C#":7, F:-1, Bb:-2, Eb:-3, Ab:-4, Db:-5, Gb:-6, Cb:-7 };
const SHARP_ORDER = ["F","C","G","D","A","E","B"];
const FLAT_ORDER = ["B","E","A","D","G","C","F"];
const MINOR_RELATIVE = { Am:"C", Em:"G", Bm:"D", "F#m":"A", "C#m":"E", "G#m":"B", "D#m":"F#", "A#m":"C#", Dm:"F", Gm:"Bb", Cm:"Eb", Fm:"Ab", Bbm:"Db", Ebm:"Gb", Abm:"Cb" };

function grayscale(imageData) {
  const { data, width, height } = imageData;
  const gray = new Uint8Array(width * height);
  for (let i=0, p=0; i<gray.length; i++, p+=4) gray[i] = Math.round(.299*data[p] + .587*data[p+1] + .114*data[p+2]);
  return gray;
}
function otsuThreshold(gray) {
  const hist = new Uint32Array(256);
  for (const v of gray) hist[v]++;
  const total = gray.length;
  let sum = 0;
  for (let i=0;i<256;i++) sum += i*hist[i];
  let sumB=0, wB=0, best=-1, threshold=180;
  for (let t=0;t<256;t++) {
    wB += hist[t]; if (!wB) continue;
    const wF=total-wB; if (!wF) break;
    sumB += t*hist[t];
    const between=wB*wF*(sumB/wB-(sum-sumB)/wF)**2;
    if (between>best) { best=between; threshold=t; }
  }
  return Math.max(90, Math.min(220, threshold));
}
function findStaffLines(binary, width, height) {
  const rowCounts = new Uint32Array(height);
  for (let y=0;y<height;y++) {
    let count=0, base=y*width;
    for (let x=0;x<width;x++) if (binary[base+x]) count++;
    rowCounts[y]=count;
  }
  const peaks=[];
  const minInk=Math.max(12, Math.floor(width*.28));
  for (let y=0;y<height;y++) if (rowCounts[y]>=minInk) peaks.push(y);
  const merged=[];
  for (const y of peaks) {
    const last=merged[merged.length-1];
    if (last && y-last.end<=2) { last.end=y; last.sum+=rowCounts[y]; last.count++; }
    else merged.push({start:y,end:y,sum:rowCounts[y],count:1});
  }
  const lines=merged.map(r=>({y:(r.start+r.end)/2, strength:r.sum/r.count})).filter(r=>r.strength>=minInk);
  const systems=[];
  for (let i=0;i<lines.length;i++) {
    for (let j=i+4;j<lines.length && j<=i+8;j++) {
      const group=lines.slice(i,j+1);
      if (group.length!==5) continue;
      const gaps=group.slice(1).map((v,k)=>v.y-group[k].y);
      const avg=gaps.reduce((a,b)=>a+b,0)/4;
      const spread=Math.max(...gaps)-Math.min(...gaps);
      if (avg>=5 && spread<=Math.max(2.5,avg*.22)) {
        systems.push({ lines:group.map(v=>v.y), spacing:avg, score:group.reduce((s,v)=>s+v.strength,0) });
        break;
      }
    }
  }
  // Reading order is always top-to-bottom, independent of line darkness or detection score.
  systems.sort((a,b)=>a.lines[0]-b.lines[0]);
  return systems;
}
function signatureAlter(key, letter) {
  const raw=String(key||"C");
  const clean=MINOR_RELATIVE[raw] || raw.replace(/m$/i,"");
  const fifths=FIFTHS[clean] ?? 0;
  if (fifths>0) return SHARP_ORDER.slice(0,fifths).includes(letter)?1:0;
  if (fifths<0) return FLAT_ORDER.slice(0,-fifths).includes(letter)?-1:0;
  return 0;
}
function pitchAtStep(stepFromBottom, key) {
  const absoluteIndex=stepFromBottom;
  const letter=LETTERS[((absoluteIndex%7)+7)%7];
  const octave=4+Math.floor((absoluteIndex+2)/7);
  const alter=signatureAlter(key,letter);
  return letter+(alter===1?"#":alter===-1?"b":"")+octave;
}
function ellipseInk(binary,width,height,cx,cy,rx,ry) {
  let filled=0,filledTotal=0,ringInk=0,ringTotal=0;
  const x0=Math.max(0,Math.floor(cx-rx)), x1=Math.min(width-1,Math.ceil(cx+rx));
  const y0=Math.max(0,Math.floor(cy-ry)), y1=Math.min(height-1,Math.ceil(cy+ry));
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
    const dx=(x-cx)/rx, dy=(y-cy)/ry, r=dx*dx+dy*dy;
    if(r<=1) {
      if(r<=.42) { filledTotal++; if(binary[y*width+x]) filled++; }
      else { ringTotal++; if(binary[y*width+x]) ringInk++; }
    }
  }
  const fillRatio=filledTotal?filled/filledTotal:0;
  const ringRatio=ringTotal?ringInk/ringTotal:0;
  return Math.max(fillRatio,ringRatio*1.25);
}
function centerFillRatio(binary,width,height,cx,cy,rx,ry) {
  let ink=0,total=0;
  const x0=Math.max(0,Math.floor(cx-rx*.42)),x1=Math.min(width-1,Math.ceil(cx+rx*.42));
  const y0=Math.max(0,Math.floor(cy-ry*.72)),y1=Math.min(height-1,Math.ceil(cy+ry*.72));
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
    const dx=(x-cx)/rx,dy=(y-cy)/ry;
    if(dx*dx+dy*dy<=.55 && Math.abs(dy)>.14) { total++; if(binary[y*width+x]) ink++; }
  }
  return total?ink/total:0;
}
function verticalRun(binary,width,height,x,y,direction,maxLength) {
  let run=0,gaps=0,best=0;
  const start=Math.round(y),column=Math.round(x);
  for(let d=0;d<maxLength;d++) {
    const yy=start+direction*d;
    if(yy<0||yy>=height) break;
    let ink=false;
    for(let dx=-1;dx<=1;dx++) if(column+dx>=0&&column+dx<width&&binary[yy*width+column+dx]) ink=true;
    if(ink) { run++;gaps=0;best=Math.max(best,run); }
    else if(++gaps>2) break;
  }
  return best;
}
function detectStem(binary,width,height,cx,cy,spacing) {
  const offsets=[-.39,.39];
  let best={length:0,direction:0,x:cx};
  for(const offset of offsets) for(const direction of [-1,1]) {
    const length=verticalRun(binary,width,height,cx+offset*spacing,cy,direction,Math.ceil(spacing*4.2));
    if(length>best.length) best={length,direction,x:cx+offset*spacing};
  }
  return {...best,hasStem:best.length>=spacing*1.65};
}
function beamCoverage(binary,width,height,a,b) {
  const dx=b.stemX-a.stemX,dy=b.stemTipY-a.stemTipY;
  const length=Math.hypot(dx,dy);
  if(length<4) return 0;
  const samples=Math.max(8,Math.ceil(length));
  let ink=0;
  for(let i=2;i<samples-2;i++) {
    const t=i/samples,x=Math.round(a.stemX+dx*t),y=a.stemTipY+dy*t;
    let found=false;
    for(let oy=-1;oy<=1;oy++) for(let ox=-1;ox<=1;ox++) {
      const xx=x+ox,yy=y+oy;
      if(xx>=0&&xx<width&&yy>=0&&yy<height&&binary[yy*width+xx]) found=true;
    }
    if(found) ink++;
  }
  return ink/Math.max(1,samples-4);
}
function connectedComponents(binary,width,height) {
  const seen=new Uint8Array(binary.length);
  const queueX=[],queueY=[],components=[];
  for(let start=0;start<binary.length;start++) {
    if(!binary[start]||seen[start]) continue;
    let head=0,tail=0,minX=width,maxX=0,minY=height,maxY=0,area=0,sumX=0,sumY=0;
    queueX[tail]=start%width;queueY[tail]=Math.floor(start/width);tail++;
    seen[start]=1;
    while(head<tail) {
      const x=queueX[head],y=queueY[head];head++;
      area++;sumX+=x;sumY+=y;
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      for(let oy=-1;oy<=1;oy++) for(let ox=-1;ox<=1;ox++) {
        if(!ox&&!oy) continue;
        const xx=x+ox,yy=y+oy;
        if(xx<0||xx>=width||yy<0||yy>=height) continue;
        const p=yy*width+xx;
        if(binary[p]&&!seen[p]) {seen[p]=1;queueX[tail]=xx;queueY[tail]=yy;tail++;}
      }
    }
    components.push({minX,maxX,minY,maxY,width:maxX-minX+1,height:maxY-minY+1,area,centerX:sumX/area,centerY:sumY/area});
  }
  return components;
}
function detectHeads(binary,width,height,system,key,systemIndex) {
  const [top,,,,bottom]=system.lines;
  const spacing=system.spacing,half=spacing/2;
  const components=connectedComponents(binary,width,height);
  // The left side of a staff contains the clef, key signature and time signature.
  // These are not noteheads. Estimate the end of that notation header from the
  // leftmost tall, narrow symbol (normally the treble clef), then ignore all
  // note candidates until several staff spaces to its right.
  // Treat the complete left-hand notation header as a protected zone:
  // clef, key signature, time signature and nearby engraving marks are not notes.
  // Use the right edge of all substantial header components, not just one
  // guessed clef component (clefs are often split into several connected pieces).
  const headerSymbols=components.filter(c =>
    c.minX<width*.28 &&
    c.minY<=bottom+spacing*.45 &&
    c.maxY>=top-spacing*.45 &&
    (c.height>=spacing*.65 || c.width>=spacing*.65) &&
    c.area>=Math.max(4,spacing*spacing*.025)
  );
  const headerRightEdge=headerSymbols.reduce((right,c)=>Math.max(right,c.maxX),0);
  // Do not add a large blank margin after the clef: the first notes can begin
  // immediately after the key/time signature. A capped boundary prevents
  // the first measure from disappearing when a clef component is fragmented.
  const notationStartX=headerSymbols.length
    ? Math.min(headerRightEdge+spacing*.28,width*.17)
    : width*.14;
  const candidates=[];
  // Only inspect connected ink objects whose dimensions are plausible for a printed notehead.
  // (possibly joined to a stem). This avoids sliding a note-shaped window over every page pixel.
  for(const component of components) {
    if(component.area<Math.max(5,spacing*spacing*.035) || component.area>spacing*spacing*2.4) continue;
    if(component.width<spacing*.42 || component.width>spacing*1.55) continue;
    if(component.height<spacing*.28 || component.height>spacing*2.65) continue;
    // Reject standalone sharp/flat/natural glyphs. They are narrow and tall;
    // genuine noteheads retain a broad oval body, even when a stem is attached.
    const aspect=component.width/component.height;
    if(component.height>spacing*.62 && component.width<spacing*.82 && aspect<.78) continue;
    if(aspect<.24) continue;
    if(component.minY>bottom+spacing*1.8 || component.maxY<top-spacing*1.8) continue;
    // Never label clef/key/time-signature artwork as noteheads.
    if(component.centerX<notationStartX) continue;
    const xStart=Math.max(notationStartX,component.minX-spacing*.48);
    const xEnd=Math.min(width-1,component.maxX+spacing*.48);
    const yStart=Math.max(top-spacing*2,component.minY-spacing*.42);
    const yEnd=Math.min(bottom+spacing*2,component.maxY+spacing*.42);
    let best=null;
    for(let step=Math.round((bottom-yEnd)/half);step<=Math.round((bottom-yStart)/half);step++) {
      const y=bottom-step*half;
      if(y<top-spacing*2||y>bottom+spacing*2) continue;
      for(let x=xStart;x<=xEnd;x+=Math.max(1,spacing*.12)) {
        const score=ellipseInk(binary,width,height,x,y,spacing*.48,spacing*.31);
        const fill=centerFillRatio(binary,width,height,x,y,spacing*.48,spacing*.31);
        if(score<.42||fill<.36) continue;
        const centerPenalty=Math.abs(x-(component.minX+component.maxX)/2)/spacing;
        const verticalPenalty=Math.max(0,Math.abs(y-(component.minY+component.maxY)/2)/spacing-.65)*.12;
        const rank=score+fill*.25-centerPenalty*.08-verticalPenalty;
        if(!best||rank>best.rank) best={x,y,step,score,fill,rank};
      }
    }
    if(best) candidates.push({...best,systemIndex,pitch:pitchAtStep(best.step,key),component});
  }
  candidates.sort((a,b)=>b.rank-a.rank);
  const selected=[];
  for(const c of candidates) {
    if(selected.some(s=>Math.abs(s.x-c.x)<spacing*.82&&Math.abs(s.y-c.y)<spacing*.48)) continue;
    selected.push(c);
  }
  selected.sort((a,b)=>a.x-b.x);
  return selected.map((c,i)=>{
    const stem=detectStem(binary,width,height,c.x,c.y,spacing);
    const filled=c.fill>=.42;
    const durationBeats=stem.hasStem?(filled?1:.5):(filled?1:2);
    return {
      id:systemIndex*10000+i+1,pitch:c.pitch,durationBeats,sourceX:c.x,sourceY:c.y,
      confidence:Math.min(.95,Math.max(.15,(c.score-.2)*1.1)),
      noteheadFilled:filled,stemDirection:stem.hasStem?(stem.direction<0?"up":"down"):null,
      stemDetected:stem.hasStem,stemX:stem.x,stemTipY:c.y+stem.direction*stem.length,
      review:true,staffStep:c.step,systemIndex
    };
  });
}
export function analyzeScoreImage(imageSource, { key="G" } = {}) {
  const width=imageSource.naturalWidth || imageSource.videoWidth || imageSource.width;
  const height=imageSource.naturalHeight || imageSource.videoHeight || imageSource.height;
  if(!width || !height) throw new Error("ไม่สามารถอ่านขนาดภาพได้");
  if(width*height>24_000_000) throw new Error("ภาพมีขนาดใหญ่เกินไปสำหรับ OMR รุ่นทดลอง (จำกัดประมาณ 24 ล้านพิกเซล)");
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(imageSource,0,0,width,height);
  const gray=grayscale(ctx.getImageData(0,0,width,height));
  const threshold=otsuThreshold(gray);
  const binary=new Uint8Array(gray.length);
  for(let i=0;i<gray.length;i++) binary[i]=gray[i]<threshold?1:0;
  const systems=findStaffLines(binary,width,height);
  if(!systems.length) return {systems:[],events:[],warnings:["ไม่พบบรรทัด 5 เส้นที่ชัดเจน ลองใช้ภาพสแกนตรงและคมชัดขึ้น"]};
  const noteBinary=binary.slice();
  // Remove thin staff-line traces before component labelling. The original remains intact for staff geometry.
  for(const system of systems) for(const lineY of system.lines) {
    const center=Math.round(lineY);
    for(let dy=-1;dy<=1;dy++) {
      const y=center+dy;if(y<0||y>=height) continue;
      const base=y*width;
      for(let x=0;x<width;x++) noteBinary[base+x]=0;
    }
  }
  const events=[];
  systems.forEach((system,index)=>events.push(...detectHeads(noteBinary,width,height,system,key,index)));
  events.sort((a,b)=>a.systemIndex-b.systemIndex||a.sourceX-b.sourceX);
  events.forEach((event,index)=>event.id=index+1);
  return {
    systems:systems.map((s,i)=>({index:i,lines:s.lines,spacing:s.spacing})),
    events,threshold,
    warnings:[
      "อ่านทุกชุดบรรทัดที่ตรวจพบในภาพเดียวกัน โดยเรียงจากบนลงล่างและซ้ายไปขวา",
      "เริ่มแปลงด้วยคีย์ G (ผู้ใช้ไม่ต้องเลือกชุดบรรทัดหรือเปลี่ยนคีย์)",
      "ตัวตรวจจับรุ่นทดลองใช้ connected components เพื่อคัดวัตถุหมึกก่อนประเมินหัวโน้ต ไม่ได้กวาดหาพิกเซลทั่วภาพเป็นโน้ตโดยตรง",
      "ยังอาจพลาดโน้ตที่เชื่อมกับคาน/ตัวอักษร หรืออ่านสัญลักษณ์จังหวะผิด โปรดตรวจจุดที่วงไว้"
    ]
  };
}
