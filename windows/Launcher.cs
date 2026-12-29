using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle(Game.Title)]

internal sealed class Launcher : GameWindow
{
    internal Launcher() : base("开始游戏", "选择游玩方式", 384)
    {
        var offline = MakeButton("本机游戏", 31, 143, 144, 54, true);
        LabelFor(this, "从本机打开，可离线单人游玩。\r\n联网后点「好友同游」可双人联机。", 193, 140, 395, 59, 16, Ink, false);
        var online = MakeButton("在线网页版", 31, 219, 144, 54, false);
        LabelFor(this, "打开网站上的版本，支持双人联机。\r\n需要联网，按网页提示进入游戏。",
                 193, 216, 395, 60, 16, Ink, false);
        LabelFor(this, "进度保存在当前浏览器中。本机游戏和在线网页版的存档相互独立。", 28, 303, 553, 50, 14, Quiet, false);
        AcceptButton = offline;
        offline.Click += delegate { StartGame(false); };
        online.Click += delegate { StartGame(true); };
        ResumeLayout(false);
    }

    internal static string Target(string folder, bool online)
    {
        return online ? Game.Online : Path.Combine(folder, Game.Page);
    }

    private void StartGame(bool online)
    {
        string target = Target(AppDomain.CurrentDomain.BaseDirectory, online);
        if (!online && !File.Exists(target))
        {
            MessageBox.Show(this, "找不到离线游戏文件。请重新安装，或选择在线联机。", Game.Title);
            return;
        }
        string url = new Uri(target).AbsoluteUri;
        foreach (var location in new[] { Environment.SpecialFolder.ProgramFilesX86,
                                         Environment.SpecialFolder.ProgramFiles,
                                         Environment.SpecialFolder.LocalApplicationData })
        {
            string parent = Environment.GetFolderPath(location);
            if (String.IsNullOrEmpty(parent)) continue;
            string edge = Path.Combine(parent, @"Microsoft\Edge\Application\msedge.exe");
            if (!File.Exists(edge)) continue;
            try
            {
                Process.Start(new ProcessStartInfo(edge, "--start-maximized --app=\"" + url + "\"")
                              { UseShellExecute = false });
                Close();
                return;
            }
            catch (Win32Exception) { }
        }
        try
        {
            Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
            Close();
        }
        catch (Exception)
        {
            MessageBox.Show(this, "请使用新版 Edge 或 Chrome 打开以下地址。\r\n" + target, Game.Title);
        }
    }

    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Launcher());
    }
}
