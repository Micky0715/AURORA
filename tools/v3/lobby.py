"""Lay out the local offline screening room. No JS fetch or server for the files."""
from pathlib import Path
import json,hashlib,argparse
from PIL import Image
from master import FILES,sha

LONG=[(0,'唤醒'),(5,'车身'),(13,'语音开门'),(18.3,'车窗'),(21.8,'合门'),(24,'舱盖'),(34,'漆面'),(40.7,'摄影'),
      (43,'拆解'),(50.6,'重组'),(55,'入座'),(64,'湖畔'),(66.1,'右手升挡'),(77,'过桥'),(83.8,'左手降挡'),
      (87,'日落'),(91.8,'雨刷'),(96,'入隧道'),(105.3,'出隧道'),(109.4,'展厅')]
SHORT=[(0,'雨夜'),(2.8,'展厅'),(5,'开门'),(8,'车窗'),(9,'车漆'),(12.5,'拆装'),(17.5,'入座'),
       (21,'湖畔'),(23,'右手升挡'),(25,'天气'),(27.4,'雨刷'),(29,'性能'),(30.48,'降挡'),(31.2,'入隧道'),(34.1,'出隧道'),(35,'回环')]
LINES=[
 ('cinematic','完整展示','从展厅到雨夜',310,'可直接点选镜头。建议用 0.25× 看车门铰链、手指与拨片、路边树木、刮水与隧道进出。'),
 ('douyin','竖屏短片','精彩速览　/　竖屏',16,'按竖屏眼点和字幕边距专门录制。2.8–5 秒为本机 Chrome 真实窗口与拖动，保留了地址栏。'),
 ('social','横屏短片','精彩速览　/　横屏',917,'独立的 38 秒剪辑。自动展示使用标记过的预设对白，驾驶和车辆动作来自实时网页。'),
 ('clean','纯净竖屏','纯车辆与环境声',635,'已移除对白、配乐、宣传字幕与浏览器插段。保留换挡、车门、引擎、雨刷和环境声。')]

def logs(src,tag):
    trace=json.loads((src/'continuity.json').read_text('utf8'))
    assert trace['clock']==sha(src/'frames.jsonl') and trace['edition']==tag
    def percent(value):return round(value*100)
    points=[]
    with (src/'frames.jsonl').open(encoding='utf8') as stream:
        for n,line in enumerate(stream):
            x=json.loads(line)
            assert x['frame']==n
            if tag in ('social','douyin') and 168<=n<300:
                points.append(None) # separate native capture, no telemetry
            elif x['road']:
                points.append([1,round(x['kph']),x['gear'],round(x['rpm']),x['direction'],percent(x['reach']),
                               percent(x['pull']),percent(x['wiper']),percent(x['wet']),percent(x['tunnel'])])
            else:
                points.append([0,*(percent(v) for v in x['doors']+x['windows']+x['covers']),percent(x['spread'])])
    return dict(samples=points,shifts=[[r['frame'],r['gear']] for r in trace['shifts']])

def build(out,takes):
    covers=out/'放映画面'
    covers.mkdir(exist_ok=True)
    records=[];samples={}
    for tag,label,title,n,desc in LINES:
        src=takes[tag]
        details=json.loads((src/'encode.json').read_text('utf8'))
        film=out/('AURORA_3.0_'+FILES[tag]+'.mp4')
        assert details['edition']==tag and details['fps']==60
        assert sha(film)==details['sha256']
        with Image.open(src/'frames'/f'{n:05d}.jpg') as im:
            im.thumbnail((1440,1440),Image.Resampling.LANCZOS)
            im.save(covers/(tag+'.webp'),quality=92,method=5)
        samples[tag]=logs(src,tag)
        assert len(samples[tag]['samples'])==details['frames']
        w,h=details['size']
        records.append(dict(key=tag,label=label,title=title,note=desc,ratio='9∶16' if w<h else '16∶9',
             marks=LONG if tag=='cinematic' else SHORT,size=[w,h],mb=round(details['bytes']/1e6,1),
             seconds=details['seconds'],file=film.name))
    source=Path(__file__).with_name('lobby.html').read_text('utf8')
    assert source.count('/*CLIPS*/[]')==source.count('/*ACTUAL*/{}')==1
    source=source.replace('/*ACTUAL*/{}',json.dumps(samples,separators=(',',':')))
    (out/'开始观看.html').write_text(source.replace('/*CLIPS*/[]',json.dumps(records,ensure_ascii=False)),'utf8')
    (out/'启动展厅.cmd').write_text('@echo off\nsetlocal\ncd /d "%~dp0AURORA_3.0"\ncall Start-AURORA.cmd %*\n','ascii')
    # Keep attribution with the media even when the app folder is stored elsewhere.
    credits=(Path(__file__).resolve().parents[2]/'dist/assets/CREDITS.txt').read_text('utf8')
    note="""AURORA 3.0   /   影片、封面与动态预览
本次供本机演示和评审使用。请随媒体一并保留本文件。

成片由本项目 WebGL 展厅和试驾系统录制。片中车速、转速和机构运动是体验模拟。
有声宣传片使用 OpenAI Sound 生成并经编辑的预设普通话对白和配乐。
纯净版保留车辆与环境音。片中没有现场麦克风识别结果。
与 Ferrari 无隶属关系，录音未核定为同款实车声浪。

车体沿用原项目中 Ddiaz Design 发布的 2023 Ferrari SF90 XX Stradale。
原条目与模型元数据标注 CC BY 4.0。作者另提及 CSR2 与 GM25，上游授权仍待核实。
本项目修改了网格分组、连接结构、材质、灯光和动画。对外发布前请另核上游权利。
湖边水声采用 Dsw4 的 Water on Rocks，按项目记录为 CC BY 3.0。
水声经过裁切、滤波、响度匹配和交叉循环处理。作者与授权链接见下方原始记录。

完整项目素材记录
────────────────────────────────────

"""
    (out/'素材署名.txt').write_text(note+credits,'utf-8-sig')
    print(out/'开始观看.html',len(records),'verified')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('release',type=Path)
    for name in FILES:parser.add_argument('--'+name,type=Path,required=True)
    args=parser.parse_args()
    build(args.release,{name:getattr(args,name) for name in FILES})
