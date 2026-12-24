# 离线识别模型与运行库溯源

两个 ONNX 文件来自原项目。对照下载仓库公布的大文件 SHA-256，两份本地权重均与下表对应提交一致。[本地散列、远端散列和提交号](ASR_SOURCES.json) 用于核对来源。这个比对无法单独确认原始权重的所有权或商业再分发条件。

|本地文件|作者、转换版本与来源|实核结果与留存要求|
|---|---|---|
|models/sensevoice/model.int8.onnx|SenseVoiceSmall，FunAudioLLM / QwenAudio。csukuangfj 发布的 [sherpa-onnx 转换包 2024-07-17](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/tree/2365baeacb507f821a0c8120fcee3d484dba7a07)|[原项目许可说明](https://github.com/QwenAudio/SenseVoice#license) 将代码与权重分开。[权重卡](https://huggingface.co/FunAudioLLM/SenseVoiceSmall) 和随附说明指向 [FunASR 模型协议](https://github.com/modelscope/FunASR/blob/main/MODEL_LICENSE)。保留来源、作者、名称及 LICENSE。衍生权重商业使用仍须核实。|
|models/paraformer/model.int8.onnx|Paraformer，csukuangfj 的 [sherpa-onnx 小模型 2024-03-09](https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-small-2024-03-09/tree/63ddc3cd0f2810b68289a7b3876e62ef5d53d6df)，来源指向 [crazyant 的 ModelScope 仓库](https://www.modelscope.cn/models/crazyant/speech_paraformer_asr_nat-zh-cn-16k-common-vocab8358-onnx/summary)|保留上游 README 和原名。没能从原卡确认这一量化物的完整再分发条款，标记为待核。|
|public/asr/cn-0.22.tar.gz|Alpha Cephei，[Vosk 小型中文模型](https://alphacephei.com/vosk/models)|沿用本地 Apache 2.0 许可与重新封装记录。其所用浏览器组件、Silero 与 ONNX Runtime 各自的说明见 [CREDITS](../public/asr/CREDITS.txt)。|
|runtime/sherpa_onnx|[k2-fsa / sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)|保留随附 [许可](../runtime/LICENSE-sherpa-onnx.txt)。运行库许可证不覆盖模型权重。|
|runtime/cpython-amd64|Python Software Foundation，[CPython Windows 3.12.10 x64](https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip)|[包散列和路径调整](../runtime/cpython-amd64/AURORA-NOTICE.txt) 及 [许可文本](../runtime/cpython-amd64/LICENSE.txt) 随包。|

本地复现资料面向项目持有人。尚未完成对特定用途与地域的授权复核。公开部署或对外分发前还应核对 [汽车、音频和纹理来源](ASSET_MANIFEST.md)。