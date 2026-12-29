using Microsoft.Win32;
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[assembly: AssemblyTitle(Game.Title + " | Windows Setup")]

internal sealed class Setup : GameWindow
{
    [DllImport("msi.dll", CharSet=CharSet.Unicode)]
    private static extern int MsiQueryProductState(string product);
    [DllImport("msi.dll", CharSet=CharSet.Unicode)]
    private static extern int MsiVerifyPackage(string file);
    [DllImport("msi.dll", CharSet=CharSet.Unicode)]
    private static extern int MsiInstallProduct(string file, string properties);
    [DllImport("msi.dll")]
    private static extern int MsiSetInternalUI(int level, IntPtr window);

    private readonly TextBox path;
    private readonly Label heading, hint, details;
    private readonly Button browse, install, cancel;
    private readonly CheckBox desktop;
    private readonly ProgressBar progress;
    private bool working, installed;
    private string launcher;

    internal Setup() : base("安装向导", "Windows 安装向导", 476)
    {
        heading = LabelFor(this, "选择安装位置", 28, 132, 550, 34, 21, Ink, true);
        hint = LabelFor(this, "安装到当前账户。请选择空文件夹，或直接输入新文件夹路径。",
                        29, 170, 553, 28, 15, Quiet, false);
        path = new TextBox {
            Text = InstallPlan.DefaultPath(), Bounds = new Rectangle(32, 213, 444, 32),
            Font = Typeface(15, false), BorderStyle = BorderStyle.FixedSingle, ForeColor = Ink,
            BackColor = Color.White, AccessibleName = "安装位置"
        };
        Controls.Add(path);
        browse = MakeButton("浏览…", 487, 208, 89, 37, false);
        desktop = new CheckBox {
            Text = "创建桌面快捷方式", Bounds = new Rectangle(32, 257, 545, 33),
            Checked = true, Cursor = Cursors.Hand
        };
        Controls.Add(desktop);
        details = LabelFor(this, "单人版可离线游玩，长按互动键可查看其他操作。\r\n" +
                           "在 Windows 设置的「应用」中卸载。浏览器存档会保留。",
                           29, 305, 550, 61, 14, Quiet, false);
        progress = new ProgressBar {
            Bounds = new Rectangle(32, 380, 544, 6),
            Style = ProgressBarStyle.Marquee, Visible = false
        };
        Controls.Add(progress);
        cancel = MakeButton("取消", 324, 404, 98, 43, false);
        install = MakeButton("安装游戏", 434, 404, 142, 43, true);
        AcceptButton = install;
        CancelButton = cancel;
        browse.Click += delegate { Browse(); };
        install.Click += delegate { if (installed) Launch(); else BeginInstall(); };
        cancel.Click += delegate { Close(); };
        FormClosing += delegate(object sender, FormClosingEventArgs e) { if (working) e.Cancel = true; };
        ResumeLayout(false);
    }

    private void UpdateShortcuts()
    {
        if (InstallPlan.LinkAvailable(true)) return;
        desktop.Checked = desktop.Enabled = false;
        desktop.Text = "桌面快捷方式不可用，已有的同名文件会保留";
    }

    private void Browse()
    {
        try
        {
            using (var dialog = new FolderBrowserDialog())
            {
                dialog.Description = "选择空文件夹。若目录已有内容，将在其中新建游戏文件夹。";
                dialog.ShowNewFolderButton = true;
                dialog.RootFolder = Environment.SpecialFolder.MyComputer;
                if (Directory.Exists(path.Text)) dialog.SelectedPath = path.Text;
                if (dialog.ShowDialog(this) == DialogResult.OK)
                    path.Text = InstallPlan.ChoosePath(dialog.SelectedPath);
            }
        }
        catch (Exception ex) { ShowError(ex.Message); }
    }

    private void ShowError(string message)
    {
        MessageBox.Show(this, message, Game.Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    private void Launch()
    {
        try
        {
            Process.Start(new ProcessStartInfo(launcher) { UseShellExecute = true });
            Close();
        }
        catch (Exception ex) { ShowError(ex.Message); }
    }

    private static int Install(string directory, bool shortcut)
    {
        string tmp = Path.Combine(Path.GetTempPath(), "Seasons-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(tmp);
        string file = Path.Combine(tmp, "Seasons.msi");
        try
        {
            using (var src = Assembly.GetExecutingAssembly().GetManifestResourceStream("Seasons.msi"))
            using (var dst = new FileStream(file, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                src.CopyTo(dst);
            }
            int result = MsiVerifyPackage(file);
            if (result != 0) return result;
            // Recheck the destination after extraction, immediately before starting MSI.
            string args = InstallPlan.Properties(directory, shortcut && InstallPlan.LinkAvailable(true),
                                                 InstallPlan.LinkAvailable(false));
            int previous = MsiSetInternalUI(3, IntPtr.Zero);
            try { return MsiInstallProduct(file, args); }
            finally { MsiSetInternalUI(previous, IntPtr.Zero); }
        }
        finally
        {
            try { File.Delete(file); Directory.Delete(tmp, false); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }

    private void SetWorking(bool busy)
    {
        working = progress.Visible = busy;
        ControlBox = install.Enabled = cancel.Enabled = browse.Enabled = desktop.Enabled = !busy;
        path.ReadOnly = busy;
        if (!busy) UpdateShortcuts();
    }

    private void ShowInstalled(string directory)
    {
        installed = true;
        path.ReadOnly = true;
        path.Text = directory;
        browse.Visible = false;
        path.Width = install.Right - path.Left;
        desktop.Visible = false;
        launcher = Path.Combine(directory, Game.Launcher);
        heading.Text = "游戏已安装";
        install.Text = "开始游戏";
        cancel.Text = "关闭";
        install.Enabled = directory.Length > 0 && File.Exists(launcher) &&
                          File.Exists(Path.Combine(directory, Game.Page));
        hint.Text = install.Enabled ? "可立即开始游戏，或稍后打开安装目录中的 Seasons.exe。" :
            "安装文件缺失。请在 Windows 设置中卸载，然后重新安装。";
        details.Text = "需要更换安装位置时，请先在 Windows 设置的「应用」中卸载。\r\n" +
                       "浏览器存档会保留，但更换路径后可能无法读取原进度。";
    }

    private void BeginInstall()
    {
        string directory;
        try { directory = InstallPlan.Validate(path.Text); }
        catch (Exception e) { ShowError(e.Message); path.Focus(); return; }
        path.Text = directory;
        bool shortcut = desktop.Checked;
        SetWorking(true);
        heading.Text = "正在安装游戏…";
        var worker = new BackgroundWorker();
        worker.DoWork += delegate(object sender, DoWorkEventArgs e)
        {
            e.Result = Install(directory, shortcut);
        };
        worker.RunWorkerCompleted += delegate(object sender, RunWorkerCompletedEventArgs e)
        {
            worker.Dispose();
            SetWorking(false);
            int code = e.Error == null ? (int)e.Result : -1;
            if (code == 0 || code == 3010)
            {
                ShowInstalled(directory);
                if (code == 3010)
                {
                    hint.Text = "安装已完成。请先重新启动 Windows。";
                    install.Enabled = false;
                }
                return;
            }
            heading.Text = code == 1602 ? "安装已取消" : "安装未完成";
            install.Text = "重试";
            if (code == 1602) return;
            if (e.Error != null) ShowError(e.Error.Message);
            else if (code == 1618) ShowError("请等待其他安装任务完成后重试。");
            else ShowError("请检查文件夹写入权限和磁盘空间，或换一个位置重试。错误代码 " + code);
        };
        worker.RunWorkerAsync();
    }

    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (var form = new Setup())
        {
            form.UpdateShortcuts();
            if (MsiQueryProductState(Game.Product) == 5)
            {
                using (var key = Registry.CurrentUser.OpenSubKey(Game.UserKey))
                    form.ShowInstalled(key == null ? "" : Convert.ToString(key.GetValue("Path")));
            }
            Application.Run(form);
        }
    }
}
