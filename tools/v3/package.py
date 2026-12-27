"""Local Windows build for evaluation. Source and intermediates are left in the workspace."""
import argparse,shutil,hashlib,json,zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[2]
folder='AURORA_3.0'

def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def copy(src,dest):
    if not src.is_file() or src.is_symlink():raise ValueError(src)
    dest.parent.mkdir(parents=True,exist_ok=True)
    if not dest.exists() or digest(dest)!=digest(src):
        stage=dest.with_name('.'+dest.name+'.incoming')
        shutil.copyfile(src,stage)
        assert digest(stage)==digest(src)
        stage.replace(dest)

def package(dest,preview=False):
    # The prebuilt site, the Mandarin decoders and all their local notices.
    # Older screenshot galleries belong to the archival source tree.
    item=dest/folder
    stamp=item/'build.json'
    if item.exists() and not stamp.exists():raise FileExistsError('Select a new output directory')
    if stamp.exists() and json.loads(stamp.read_text('utf8')).get('origin')!='aurora-3-standalone':raise ValueError(stamp)
    item.mkdir(parents=True,exist_ok=True)
    files=set()
    for name in ('Start-AURORA.cmd','Start-Voice-Check.cmd','开始使用.html','serve.py','recognition.py',
                 'docs/ASR_LICENSES.md','docs/ASR_SOURCES.json','docs/TOOL_REGISTRY.md','docs/TOOL_REGISTRY.json',
                 'docs/SCRIPT_115.md','docs/SCRIPT_38.md','docs/TIMELINE.json'):
        files.add(Path(name))
    for path in ('dist','models','runtime','docs/v3'):
        for f in (root/path).rglob('*'):
            if not f.is_file() or '__pycache__' in f.parts or f.suffix in ('.pyc','.pyo','.tmp'):continue
            sub=f.relative_to(root)
            if path=='dist' and sub.parts[1].startswith('compare'):continue
            if sub.name.startswith('.'):continue
            files.add(sub)
    if not preview:
        for n in ('docs/v3/REPORT.md','docs/v3/REPORT.html','docs/v3/validation.json'):
            assert Path(n) in files,n
    for rel in sorted(files):copy(root/rel,item/rel)
    # Only update a previously generated bundle if the active set of JS
    # chunks has not changed. Never remove files from an existing bundle.
    js=set((item/'dist/assets').glob('index-*.js'))
    assert len(js)==1 and next(iter(js)).name in (item/'dist/index.html').read_text('utf8')
    for src in ('dist/asr/CREDITS.txt','dist/assets/CREDITS.txt','dist/assets/THREE-LICENSE.txt',
                'dist/changes3/index.html','dist/changes3/silver.webp','runtime/cpython-amd64/python.exe'):
        assert (item/src).is_file(),src
    # Within the runnable bundle the former public assets are in dist.
    for name in ('docs/ASR_LICENSES.md','docs/v3/REPORT.md','docs/v3/REPORT.html',
                 'docs/SCRIPT_115.md','docs/SCRIPT_38.md','docs/TOOL_REGISTRY.md'):
        f=item/name
        if f.exists():
            body=f.read_text('utf8').replace('../public/','../dist/')
            if name=='docs/ASR_LICENSES.md':
                body=body.replace('](ASSET_MANIFEST.md)','](../dist/assets/CREDITS.txt)')
            body=body.replace('[编排](../score.ts)','项目中的 score.ts').replace('[vehicle.ts](../vehicle.ts)','vehicle.ts')
            f.write_text(body,'utf8')
    intro=item/'开始使用.html'
    if not preview:
        intro.write_text(intro.read_text('utf8').replace('docs/v3/REPORT.md','docs/v3/REPORT.html').replace('docs/ASR_LICENSES.md','docs/v3/ASR_LICENSES.html'),'utf8')
    data=dict(origin='aurora-3-standalone',version='3.0.0',entry='Start-AURORA.cmd',core=next(iter(js)).name,
              files=[dict(name=f.as_posix(),size=(item/f).stat().st_size,sha256=digest(item/f)) for f in sorted(files)])
    stamp.write_text(json.dumps(data,ensure_ascii=False,indent=1),'utf8')
    print(item,len(files),'files',sum(o['size'] for o in data['files']),data['core'])
    return item,data

def archive(item,data,out):
    if out.exists():raise FileExistsError(out)
    out.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        for f in [x['name'] for x in data['files']]+['build.json']:
            z.write(item/f,folder+'/'+f)
    with zipfile.ZipFile(out) as z:
        assert not z.testzip()
        assert len(z.infolist())==len(data['files'])+1
    print(out,out.stat().st_size,digest(out))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('directory',type=Path)
    ap.add_argument('--preview',action='store_true')
    ap.add_argument('--zip',type=Path)
    args=ap.parse_args()
    item,data=package(args.directory,args.preview)
    if args.zip:archive(item,data,args.zip)
