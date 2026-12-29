# Windows 安装包

双击发布的 **Seasons-Setup-0.21.1.exe**。向导默认安装到当前账户下的应用目录。可手动输入其他本地路径，也可点「浏览」。选择已有内容的目录时，向导会建议在其下新建游戏文件夹。直接指定的目标文件夹必须为空。

「创建桌面快捷方式」默认勾选，可取消。开始菜单也会创建入口。遇到同名快捷方式会跳过相应入口。安装后也可双击目录中的 **Seasons.exe**。

- 「本机游戏」可离线单人游玩，联网后可在游戏中选择「好友同游」。
- 「在线网页版」打开[游戏网站](https://y3889619-droid.github.io/countryside-seasons/?v=21app)，需要联网。两种方式均优先使用 Edge，找不到 Edge 时交给系统默认程序打开。

在 Windows 设置的「应用」中找到 Seasons in the Countryside 即可卸载。安装包只登记本版游戏文件和相应快捷方式。旧版独立保留。浏览器存档不会随卸载清除，切换浏览器、网址或安装位置后可能读不到原进度。

## 从源码构建

使用 Windows 自带的 Windows PowerShell、.NET Framework 4.x、Windows Installer 和压缩工具。生成游戏单页还需 Node.js 22.13 或更新版本。在项目根目录运行以下命令。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\windows\build.ps1 -RebuildPage
```

默认输出位于项目同级的 `work\v21new\windows` 目录。可用 `-OutputDir` 指定其他输出目录。已有最新的独立游戏单页时可以省略 `-RebuildPage`。单页不存在时会自动生成。

脚本只将启动器和游戏单页装入 MSI，再把 MSI 嵌入独立的安装程序。它会解包校验两份文件，检查目标路径、快捷方式选项与两个启动入口，并在输出目录的 `build\verify` 下生成窗口预览。检查过程不安装游戏、不创建系统快捷方式、不修改安装注册信息。真实安装和卸载需要另行验证。
