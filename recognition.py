"""CPU recognizers shared by the local launcher and the offline comparison."""
from pathlib import Path
from threading import Lock, Thread
import sys
import time
import array
import re

ROOT = Path(__file__).resolve().parent
if sys.version_info[:2] == (3, 12) and sys.platform == 'win32':
    sys.path.insert(0, str(ROOT / 'runtime'))
try:
    import sherpa_onnx
except (ImportError, OSError):
    sherpa_onnx = None

MODELS = ('sensevoice', 'paraformer')
lock = Lock()
instances = {}
_warm_lock = Lock()
_load_locks = {name: Lock() for name in MODELS}
_preparing = set()


def available():
    if not sherpa_onnx:
        return []
    return [name for name in MODELS if all(
        (ROOT/'models'/name/file).is_file() for file in ('tokens.txt', 'model.int8.onnx'))]


def load(name):
    if name not in _load_locks:
        raise ValueError('Model unavailable')
    # Loading one engine must not hold up a decode on the other. Only one
    # initializer may publish each model, even if two tabs start together.
    with _load_locks[name]:
        if name in instances:
            return instances[name]
        if name not in available():
            raise ValueError('Model unavailable')
        folder = ROOT/'models'/name
        weights = str(folder/'model.int8.onnx')
        options = dict(tokens=str(folder/'tokens.txt'), num_threads=3, provider='cpu')
        if name == 'sensevoice':
            engine = sherpa_onnx.OfflineRecognizer.from_sense_voice(
                model=weights, language='zh', use_itn=True, **options)
        else:
            engine = sherpa_onnx.OfflineRecognizer.from_paraformer(paraformer=weights, **options)
        instances[name] = engine
        return engine


def prepare_live(name='sensevoice'):
    """Warm a local engine in the background. No microphone or audio I/O."""
    with _warm_lock:
        if name in instances or name in _preparing or name not in available():
            return
        _preparing.add(name)

    def run():
        try:
            load(name)
        except Exception as error:
            print('Optional ASR warm-up:', type(error).__name__, flush=True)
        finally:
            with _warm_lock:
                _preparing.discard(name)

    try:
        Thread(target=run, name='speech-engine-'+name, daemon=True).start()
    except RuntimeError:
        with _warm_lock:
            _preparing.discard(name)


def recognize(name, pcm):
    samples = array.array('h', pcm)
    if sys.byteorder != 'little':
        samples.byteswap()
    engine = load(name)
    with lock:
        start = time.perf_counter()
        stream = engine.create_stream()
        stream.accept_waveform(16000, [s / 32768.0 for s in samples])
        engine.decode_stream(stream)
        text = re.sub(r'<\|[^|]*\|>', '', stream.result.text).strip()
        return dict(provider=name, text=text, decodeMs=round((time.perf_counter()-start)*1000))
