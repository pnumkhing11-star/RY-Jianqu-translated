import os, re, uuid, shutil, subprocess, time, zipfile
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from defusedxml import ElementTree as ET

JOB_ROOT = Path(os.getenv("JOB_ROOT", "/tmp/ry-jianpu-jobs"))
JOB_ROOT.mkdir(parents=True, exist_ok=True)
MAX_BYTES = int(os.getenv("MAX_UPLOAD_MB", "25")) * 1024 * 1024
TOKEN = os.getenv("API_TOKEN", "")
AUDIVERIS = os.getenv("AUDIVERIS_COMMAND", "/opt/audiveris/bin/Audiveris")
AUDIVERIS_ARGS = os.getenv("AUDIVERIS_ARGS", "-batch -export").split()
TTL = int(os.getenv("JOB_TTL_MINUTES", "30")) * 60

app = FastAPI(title="RY Jianpu Translator API", version="2.0.0")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:8000").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET","POST"], allow_headers=["*"])

def auth(x_api_token: Optional[str]):
    if TOKEN and x_api_token != TOKEN:
        raise HTTPException(401, "Invalid API token")

def cleanup_old_jobs():
    now = time.time()
    for p in JOB_ROOT.iterdir():
        try:
            if p.is_dir() and now - p.stat().st_mtime > TTL:
                shutil.rmtree(p, ignore_errors=True)
        except OSError:
            pass

@app.get("/api/health")
def health():
    return {"status":"ok", "version":"2.0.0", "omr_command_configured":Path(AUDIVERIS).exists()}

@app.post("/api/translate")
async def translate(file: UploadFile = File(...), key: str = Form("C"),
                    tonic_octave: int = Form(4), x_api_token: Optional[str] = Header(None)):
    auth(x_api_token)
    cleanup_old_jobs()
    allowed = {".pdf":"application/pdf", ".png":"image/png", ".jpg":"image/jpeg",
               ".jpeg":"image/jpeg", ".webp":"image/webp"}
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in allowed:
        raise HTTPException(415, "รองรับเฉพาะ PDF, PNG, JPG และ WEBP")
    job_id = uuid.uuid4().hex
    work = JOB_ROOT / job_id
    work.mkdir(mode=0o700)
    src = work / ("source" + suffix)
    size = 0
    try:
        with src.open("wb") as out:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk: break
                size += len(chunk)
                if size > MAX_BYTES:
                    raise HTTPException(413, f"ไฟล์ต้องมีขนาดไม่เกิน {MAX_BYTES // (1024*1024)} MB")
                out.write(chunk)
        outdir = work / "omr"
        outdir.mkdir()
        cmd = [AUDIVERIS, *AUDIVERIS_ARGS, "-output", str(outdir), str(src)]
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=240, check=False)
        except FileNotFoundError:
            raise HTTPException(503, "ยังไม่ได้ติดตั้ง Audiveris ในเซิร์ฟเวอร์")
        except subprocess.TimeoutExpired:
            raise HTTPException(504, "การอ่านโน้ตใช้เวลานานเกินกำหนด")
        if proc.returncode != 0:
            raise HTTPException(422, "OMR อ่านไฟล์ไม่สำเร็จ กรุณาลองภาพที่คมชัดขึ้น")
        mxl = list(outdir.rglob("*.mxl"))
        xmls = list(outdir.rglob("*.musicxml")) + list(outdir.rglob("*.xml"))
        if mxl:
            unpack = work / "unpacked"
            unpack.mkdir()
            with zipfile.ZipFile(mxl[0]) as archive:
                for member in archive.namelist():
                    if member.lower().endswith((".musicxml", ".xml")) and ".." not in Path(member).parts:
                        target = unpack / Path(member).name
                        with archive.open(member) as src_f, target.open("wb") as dst_f:
                            shutil.copyfileobj(src_f, dst_f)
            xmls = list(unpack.glob("*.musicxml")) + list(unpack.glob("*.xml"))
        if not xmls:
            raise HTTPException(422, "Audiveris ไม่ได้สร้างไฟล์ MusicXML")
        parsed = parse_musicxml(xmls[0], key, tonic_octave)
        result = {"job_id":job_id, "filename":file.filename, "status":"review_required",
                  "source":"self-hosted Audiveris", "result":parsed,
                  "omr_log":(proc.stderr or proc.stdout)[-1500:]}
        return JSONResponse(result)
    except HTTPException:
        shutil.rmtree(work, ignore_errors=True)
        raise
    except Exception:
        shutil.rmtree(work, ignore_errors=True)
        raise HTTPException(500, "เกิดข้อผิดพลาดระหว่างประมวลผล")
    finally:
        await file.close()

PITCH = {"C":0,"C#":1,"Db":1,"D":2,"D#":3,"Eb":3,"E":4,"F":5,
         "F#":6,"Gb":6,"G":7,"G#":8,"Ab":8,"A":9,"A#":10,"Bb":10,"B":11}
MAJOR = {
 "C":[0,2,4,5,7,9,11], "G":[7,9,11,0,2,4,6], "D":[2,4,6,7,9,11,1],
 "A":[9,11,1,2,4,6,8], "F":[5,7,9,10,0,2,4], "Bb":[10,0,2,3,5,7,9],
 "Eb":[3,5,7,8,10,0,2]
}
def parse_musicxml(path: Path, key: str, tonic_octave: int):
    root = ET.parse(path).getroot()
    def children(el, name): return [x for x in list(el) if x.tag.split("}")[-1] == name]
    def child_text(el, name, default=""):
        xs=children(el,name); return (xs[0].text or default) if xs else default
    parts=[]
    for part in children(root,"part"):
        pname=part.attrib.get("id","Part")
        measures=[]
        for measure in children(part,"measure"):
            events=[]
            for node in list(measure):
                tag=node.tag.split("}")[-1]
                if tag=="attributes": continue
                if tag=="harmony":
                    root_nodes=children(node,"root")
                    root_step=""
                    if root_nodes:
                        root_step=child_text(root_nodes[0],"root-step")
                        alter=child_text(root_nodes[0],"root-alter","0")
                        root_step += "#" if alter=="1" else "b" if alter=="-1" else ""
                    kind=child_text(node,"kind")
                    events.append({"type":"chord","symbol":root_step+(" "+kind if kind else "")})
                elif tag=="note":
                    if children(node,"grace"): continue
                    rest=bool(children(node,"rest"))
                    pitch_nodes=children(node,"pitch")
                    if rest or not pitch_nodes: pname_note="rest"
                    else:
                        p=pitch_nodes[0]; step=child_text(p,"step")
                        alter=int(float(child_text(p,"alter","0")))
                        octave=int(child_text(p,"octave","4"))
                        pname_note=step+("#" if alter>0 else "b" if alter<0 else "")+str(octave)
                    duration=int(child_text(node,"duration","0"))
                    typ=child_text(node,"type","quarter")
                    dots=len(children(node,"dot"))
                    lyric=[]
                    for lyr in children(node,"lyric"):
                        lyric.append("".join((x.text or "") for x in children(lyr,"text")))
                    tie_types=[x.attrib.get("type","") for x in children(node,"tie")]
                    events.append({"type":"note","pitch":pname_note,"duration_divisions":duration,
                                   "duration_type":typ,"dots":dots,"lyrics":"".join(lyric),"tie":tie_types})
            measures.append({"number":measure.attrib.get("number",str(len(measures)+1)),"events":events})
        parts.append({"part":pname,"measures":measures})
    for part in parts:
        for measure in part["measures"]:
            for event in measure["events"]:
                if event["type"]=="note":
                    event["jianpu"]=pitch_to_jianpu(event["pitch"],key,tonic_octave)
    return {"key":key,"tonic_octave":tonic_octave,"parts":parts,
            "notice":"ผลลัพธ์เป็นฉบับร่าง โปรดตรวจระดับเสียง จังหวะ และการผูกเสียงก่อนดาวน์โหลด"}

def pitch_to_jianpu(note, key, tonic_octave):
    if note=="rest": return "0"
    m=re.match(r"^([A-G])([#b]?)(-?\\d+)$",note)
    if not m: return "?"
    name=m.group(1)+m.group(2); octave=int(m.group(3))
    if name not in PITCH or key not in MAJOR: return "?"
    midi=(octave+1)*12+PITCH[name]
    tonic=(tonic_octave+1)*12+MAJOR[key][0]
    rel=midi-tonic; pc=midi%12
    scale=MAJOR[key]
    degree=next((i for i,p in enumerate(scale) if p==pc),None)
    accidental=""
    if degree is None:
        nearest=min(range(7),key=lambda i:min((pc-scale[i])%12,(scale[i]-pc)%12))
        degree=nearest
        accidental="♯" if (pc-scale[nearest])%12 in (1,2,3,4,5,6) else "♭"
    shift=rel//12
    dots="˙"*shift if shift>0 else "̣"*(-shift) if shift<0 else ""
    return accidental+str(degree+1)+dots
