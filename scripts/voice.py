"""Prepare the local French recognizer before Vite copies public/ to dist/."""
import base64
import hashlib
import io
import os
from pathlib import Path
import tarfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/desktop/public/voice"
OUT.mkdir(parents=True, exist_ok=True)
MODEL = "vosk-model-small-fr-0.22"
DIGEST = "cabf6180e177eb9b3a9a9d43a437bd5e549f3a7d09525e5d69a3fed787be12ad"


def prepare_model():
    target = OUT / "fr-022.bin"
    if target.exists():
        return
    local = os.environ.get("AKASIA_MODEL_ARCHIVE")
    if local:
        data = Path(local).read_bytes()
    else:
        with urllib.request.urlopen(
            f"https://alphacephei.com/vosk/models/{MODEL}.zip", timeout=300
        ) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError(f"Invalid archive for {MODEL}")
    # Vosk's WASM loader expects a gzip-compressed tar with a single root.
    tmp = target.with_suffix(".tmp")
    with zipfile.ZipFile(io.BytesIO(data)) as archive, tarfile.open(
        tmp, "w:gz", compresslevel=2, format=tarfile.USTAR_FORMAT
    ) as tar:
        for entry in archive.infolist():
            info = tarfile.TarInfo("model/" + entry.filename[len(MODEL) + 1:])
            if entry.is_dir():
                info.type = tarfile.DIRTYPE
                info.mode = 0o755
                tar.addfile(info)
            else:
                info.size = entry.file_size
                with archive.open(entry) as stream:
                    tar.addfile(info, stream)
    tmp.replace(target)


def prepare_worker():
    # Keep a same-origin worker and avoid 'unsafe-eval' in the desktop CSP.
    bundle = (ROOT / "node_modules/vosk-browser/dist/vosk.js").read_text("utf8")
    encoded = bundle.split("var WorkerFactory = createBase64WorkerFactory('")[1].split("'")[0]
    worker = base64.b64decode(encoded).decode()
    start = worker.index("function createNamedFunction(name,body)")
    end = worker.index("var emval_free_list=", start)
    worker = (worker[:start] + "function createNamedFunction(name,body){"
              "return function(){return body.apply(this,arguments)}}" + worker[end:])
    # Replace the two generated Embind call stubs with static closures.
    start = worker.index('var argsList=""', worker.index("function craftInvokerFunction("))
    end = worker.index("function heap32VectorToArray", start)
    worker = worker[:start] + """
      return function(...values) {
        if (values.length !== argCount-2) throwBindingError(humanName + ": invalid argument count");
        const stack = needsDestructorStack ? [] : null;
        const first = isClassMethodFunc ? 1 : 2;
        if (isClassMethodFunc) values.unshift(this);
        const wired = values.map((value,i)=>argTypes[first+i].toWireType(stack,value));
        const rv = cppInvokerFunc(cppTargetFunc,...wired);
        if (stack) runDestructors(stack);
        else wired.forEach((v,i)=>argTypes[first+i].destructorFunction?.(v));
        if (returns) return argTypes[0].fromWireType(rv);
      }
    }""" + worker[end:]
    start = worker.index("var signatureName=", worker.index("function __emval_get_method_caller("))
    end = worker.index("function __emval_incref", start)
    worker = worker[:start] + """
      return __emval_addMethodCaller(function(handle,name,destructors,ptr) {
        const params = types.slice(1);
        const values = params.map(type=>{
          const value = type.readValueFromPointer(ptr);
          ptr += type.argPackAdvance;
          return value;
        });
        const rv = handle[name](...values);
        params.forEach((type,i)=>type.deleteObject?.(values[i]));
        if (!retType.isVoid) return retType.toWireType(destructors,rv);
      });
    }""" + worker[end:]
    # Avoid serializing each raw PCM frame for the worker debug logger.
    worker = worker.replace("this.logger.debug(JSON.stringify(message));", "")
    # Mark the final flush separately from ordinary sentence boundaries.
    flush = "this.removeRecognizer(message.recognizerId)"
    if worker.count(flush) != 1:
        raise ValueError("Unexpected Vosk worker")
    worker = worker.replace(flush, flush + ".then(r=>({...r,event:'final'}))")
    target = OUT / "speech.js"
    content = ("// vosk-browser 0.0.8, Apache-2.0. Modified by Akasia for CSP and final results.\n"
               + worker).encode()
    if not target.exists() or target.read_bytes() != content:
        target.write_bytes(content)


prepare_worker()
prepare_model()
