#Requires -Version 7
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$docs = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../docs/v3'))
function Write-AuroraReviewPage {
    param([string]$source, [string]$title, [switch]$Appendix)
    $parent = if ($Appendix) { '..' } else { '.' }
    $markup = Get-Content -LiteralPath (Join-Path $docs "$parent/$source.md") -Raw -Encoding utf8
    if ($Appendix) {
        $markup=$markup.Replace('[编排](../score.ts)','项目中的 score.ts').Replace('[vehicle.ts](../vehicle.ts)','vehicle.ts')
        foreach ($doc in @('TIMELINE.json','TOOL_REGISTRY.json','ASR_SOURCES.json')) {
            $markup=$markup.Replace("]($doc)","](../$doc)")
        }
        $markup=$markup.Replace('](../runtime/','](../../runtime/').Replace('](../public/','](../../dist/').Replace('](ASSET_MANIFEST.md)','](../../dist/assets/CREDITS.txt)')
        $markup=$markup.TrimEnd()+[Environment]::NewLine+[Environment]::NewLine+'[返回交付与验收报告](REPORT.html)'
    }
    $body = (ConvertFrom-Markdown -InputObject $markup).Html
    $body = $body.Replace('<table>','<div class="table"><table>').Replace('</table>','</table></div>')
    $body = $body.Replace('href="BASELINE.md"','href="BASELINE.html"').Replace('href="REPORT.md"','href="REPORT.html"')
    $html = @'
<!doctype html><html lang=zh-CN><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
:root{color-scheme:dark;background:#0c0d10;color:#e8e9ec;font:16px/1.85 "Segoe UI","Microsoft YaHei",sans-serif;--red:#ff4554;--line:1px solid #303238}
*{box-sizing:border-box}body{margin:0}header{border-bottom:var(--line);position:sticky;top:0;background:#0c0d10f5;z-index:4}
nav,main{margin:auto;width:min(1160px,92vw)}nav{height:61px;display:flex;gap:25px;align-items:center;font-size:13px}nav b{margin-right:auto;font:900 italic 18px/1 Arial;letter-spacing:.08em;color:white}i{color:var(--red)}
a{color:#f6f6f6;text-decoration-color:#ec4150;text-underline-offset:.21em}a:hover{color:#ff6571}nav a{text-decoration:none}
main{padding-bottom:8vh}h1{font-size:clamp(28px,3.6vw,46px);letter-spacing:-.03em;line-height:1.23;margin:1.2em 0 .48em}h1+p{font-size:18px;max-width:59em}
h2{font-size:clamp(22px,2.25vw,31px);margin:48px 0 14px;border-top:var(--line);padding-top:32px;line-height:1.4;scroll-margin-top:70px}
h3{font-size:19px;margin:22px 0 4px;font-weight:600}
p,li{color:#c8cbd2;overflow-wrap:anywhere}strong{color:#fefefe;font-weight:640}p{margin:10px 0 17px}li{margin:4px 0}code{color:#eeeef1;font:92%/1.5 Consolas,monospace;overflow-wrap:anywhere}pre{overflow:auto;background:#17181d;padding:20px;font-size:.87em}
.table{width:100%;overflow-x:auto;margin:18px auto}table{border-collapse:collapse;width:100%;text-align:left;font-size:14px;line-height:1.65}
thead{background:#1c1d23;color:#fafafa}td,th{border-bottom:var(--line);padding:12px 14px;vertical-align:top;min-width:6.7em}
th{font-weight:600;white-space:nowrap}td{color:#c8cbd4}td:first-child{color:#f2f2f4;font-weight:500}tr:hover td{background:#16181e}
td:has(img){width:50%;padding:3px;background:#0b0b0b}td img{display:block;width:100%;margin:0}img{max-width:100%;height:auto}
blockquote{padding:2px 18px;background:#16181c;border-left:3px solid var(--red);margin:25px 0}
details{margin:20px 0}summary{cursor:pointer;color:#f8f8fa}
#nav{display:flex;flex-wrap:wrap;gap:8px 19px;margin:14px 0 12px}#nav a{font-size:13px;text-decoration:none;color:#b8bcc5}#nav a:hover{color:white;text-decoration:underline}
@media(max-width:650px){:root{font-size:15px}nav{gap:16px}nav a:nth-child(3){display:none}td,th{padding:9px 11px}table{font-size:13px}td:has(img){min-width:158px}h2{margin:25px 0 8px;padding-top:23px}nav b{font-size:15px}}
@media print{:root{background:#fff;color:black;--line:1px solid #ccc}p,td,th,td:first-child,strong,code,li,a,h2{color:#171719}header,#nav{display:none}table{font-size:9pt}tr,figure{break-inside:avoid}.table{overflow:visible}}
</style>
<body><header><nav><b>AURORA <i>///</i></b><a href="../../开始使用.html">操作指南</a><a href="../../dist/changes3/index.html">画面对照</a><a href="../../dist/assets/CREDITS.txt">素材署名</a><a href="#top">回顶部</a></nav></header>
<main id=top>__BODY__</main>
<script>
const nav=document.createElement('div');nav.id='nav';
document.querySelectorAll('h2').forEach((h,i)=>{h.id='s'+i;const a=document.createElement('a');a.href='#'+h.id;a.textContent=h.textContent;nav.append(a)});
document.querySelector('h1+p')?.after(nav);
</script>
</body></html>
'@
    $html = $html.Replace('__TITLE__',$title).Replace('__BODY__',$body)
    [IO.File]::WriteAllText((Join-Path $docs "$source.html"), $html, [Text.UTF8Encoding]::new($false))
}
Write-AuroraReviewPage -source 'BASELINE' -title '2.0 基线 · AURORA'
Write-AuroraReviewPage -source 'REPORT' -title 'AURORA 3.0 · 交付与验收'
Write-AuroraReviewPage -source 'SCRIPT_115' -title '完整展示 · 115 秒' -Appendix
Write-AuroraReviewPage -source 'SCRIPT_38' -title '精彩速览 · 38 秒' -Appendix
Write-AuroraReviewPage -source 'TOOL_REGISTRY' -title '动作表 · AURORA' -Appendix
Write-AuroraReviewPage -source 'ASR_LICENSES' -title '离线识别模型与运行库 · AURORA' -Appendix
