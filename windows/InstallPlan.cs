using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Folder = System.Environment.SpecialFolder;

internal static class InstallPlan
{
    internal static string DefaultPath()
    {
        return Path.Combine(Environment.GetFolderPath(Folder.LocalApplicationData), "Programs", Game.Title);
    }

    internal static string ChoosePath(string selected)
    {
        string folder = selected.TrimEnd('\\');
        if (folder.Length > 2 && !Directory.EnumerateFileSystemEntries(folder).Any())
            return folder;
        return Path.Combine(folder + "\\", Game.Title);
    }

    internal static string Validate(string input)
    {
        string path = input.Trim().Replace('/', '\\').TrimEnd('\\');
        if (!Regex.IsMatch(path, @"^[A-Za-z]:\\") || path.Length > 208)
            throw new ArgumentException("请指定本机磁盘中的文件夹，完整路径最多 208 个字符。");
        foreach (var part in path.Substring(3).Split('\\'))
        {
            if (part.Length == 0 || part.TrimEnd(' ', '.') != part ||
                part.IndexOfAny(Path.GetInvalidFileNameChars()) != -1 ||
                Regex.IsMatch(part, @"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)", RegexOptions.IgnoreCase))
                throw new ArgumentException("文件夹名称包含无效字符或保留名称，请重新选择。");
        }
        string full = Path.GetFullPath(path);
        var drive = new DriveInfo(full.Substring(0, 3));
        if (!drive.IsReady || (drive.DriveType != DriveType.Fixed && drive.DriveType != DriveType.Removable))
            throw new ArgumentException("请选择可用的本机磁盘。");
        for (var current = new DirectoryInfo(full); current != null && !current.Exists; current = current.Parent)
        {
            if (File.Exists(current.FullName))
                throw new IOException("路径中已有同名文件，请换一个文件夹。");
        }
        if (Directory.Exists(full))
        {
            if ((File.GetAttributes(full) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("请选择普通文件夹。");
            foreach (string ignored in Directory.EnumerateFileSystemEntries(full))
                throw new IOException("这个文件夹已有内容。请选择空文件夹，或新建一个文件夹。");
        }
        return full;
    }

    internal static bool LinkAvailable(string folder)
    {
        if (String.IsNullOrEmpty(folder)) return false;
        string link = Path.Combine(folder, Game.Title + ".lnk");
        return !File.Exists(link) && !Directory.Exists(link);
    }

    internal static bool LinkAvailable(bool desktop)
    {
        string user = Environment.GetFolderPath(desktop ? Folder.DesktopDirectory : Folder.Programs);
        string common = Environment.GetFolderPath(desktop ? Folder.CommonDesktopDirectory : Folder.CommonPrograms);
        return LinkAvailable(user) && (String.IsNullOrEmpty(common) || LinkAvailable(common));
    }

    internal static string Properties(string input, bool desktop, bool menu)
    {
        return "INSTALLDIR=\"" + Validate(input) + "\" USE_DESKTOP=" + (desktop ? "1" : "0") +
               " USE_MENU=" + (menu ? "1" : "0") + " REBOOT=ReallySuppress";
    }
}
