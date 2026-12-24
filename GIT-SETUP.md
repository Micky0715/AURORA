# 从 Git 恢复 AURORA Studio V17

展厅、试驾、源代码、Blender 工程、构建成品和 Windows x64 运行时都在同一份仓库。两个本地中文识别模型由 [Git LFS](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-git-large-file-storage) 保存。请使用有仓库读取权限的账号克隆。网页下载的源码压缩包可能只包含指针文件。

## 在 Windows 上启动

安装带 Git LFS 的 Git 后，在项目目录下打开 PowerShell。若已克隆但尚未获取大文件，依次执行以下命令。

```powershell
git lfs install --local
git lfs pull
git lfs fsck
.\Start-AURORA.cmd
```

启动后保持终端打开。首次演示不需要运行 npm。按 **Shift + T** 看 45 秒展示，按 **T** 看 90 秒展示。按 **V** 唤起语音，看到聆听提示后再说「把主驾车窗打开一半」。详细操作见 [使用指南](README.md)。电脑上已有完整桌面交付包时，可解压后直接启动。

## 检查本地语音模型

双击 `Start-Voice-Check.cmd` 进行语音复测。若启动成功但语音识别异常，在仓库根目录核对两个模型的文件大小。

```powershell
Get-Item .\models\*\model.int8.onnx | Select-Object FullName, Length
```

|模型|完整文件字节数|
|---|---:|
|SenseVoice|239233841|
|Paraformer|81828675|

若文件只有一百多字节，请检查 Git LFS 登录和下载状态，然后重新执行 `git lfs pull`。文件摘要见 [模型来源和许可](docs/ASR_LICENSES.md)。

## 版本范围

本次提交保留 V17 的成品与源文件。七份旧版 `compare.log` 含开发机绝对路径，已从 Git 排除。两部独立成片和桌面 ZIP 不参与 Git 跟踪。素材与模型的对外分发说明见 [资源清单](docs/ASSET_MANIFEST.md)。
