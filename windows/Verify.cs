using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;

// Run against the packaged assemblies without entering either application's Main
// or invoking MSI installation, writing a shortcut, or changing the registry.
internal static class Verify
{
    static void Check(bool ok, string name)
    {
        if (!ok) throw new InvalidDataException(name);
    }

    static void Reject(string path)
    {
        try { InstallPlan.Validate(path); }
        catch (ArgumentException) { return; }
        catch (IOException) { return; }
        throw new InvalidDataException("Unsafe path accepted: " + path);
    }

    static void TestPlan()
    {
        string parent = Path.GetFullPath(@"verify\custom path");
        string folder = Path.Combine(parent, "四季 乡间");
        Directory.CreateDirectory(folder);
        Check(InstallPlan.ChoosePath(parent) == Path.Combine(parent, Game.Title), "New subfolder");
        Check(InstallPlan.ChoosePath(folder) == folder, "Keep empty folder");
        string prefix = "INSTALLDIR=\"" + folder + "\"";
        Check(InstallPlan.Properties(folder + "\\", false, true) ==
              prefix + " USE_DESKTOP=0 USE_MENU=1 REBOOT=ReallySuppress", "Desktop opt-out");
        Check(InstallPlan.Properties(folder, true, false) ==
              prefix + " USE_DESKTOP=1 USE_MENU=0 REBOOT=ReallySuppress", "Desktop opt-in");
        Reject(parent);
        Reject(Path.GetPathRoot(folder));
        Reject(@".\relative");
        Reject(@"\\server\share\game");
        Reject(folder + "\\a\"b");
        Reject(Path.Combine(folder, "..", "occupied"));
        Reject(Path.Combine(folder, "AUX"));
        Reject(Path.Combine(folder, new string('x', 209)));
        Reject(Path.GetFullPath(@"verify\GamePage"));
        Reject(Path.GetFullPath(@"verify\GamePage\folder"));
        Check(InstallPlan.LinkAvailable(folder), "Unused shortcut");
        // A directory with the same name simulates a collision without writing a link.
        Directory.CreateDirectory(Path.Combine(parent, Game.Title + ".lnk"));
        Check(!InstallPlan.LinkAvailable(parent), "Existing shortcut");
    }

    static void CompareResource(Assembly assembly, string file)
    {
        using (var resource = assembly.GetManifestResourceStream(file))
        using (var disk = File.OpenRead(file))
        using (var sha = SHA256.Create())
            Check(resource != null && sha.ComputeHash(resource).SequenceEqual(sha.ComputeHash(disk)), file);
    }

    static void CheckGamePage()
    {
        string page = File.ReadAllText(@"verify\GamePage");
        foreach (string marker in new[] { "SEASONS IN THE COUNTRYSIDE", "data-part>", "rankHere", "daywork" })
            Check(page.Contains(marker), "Rebuild the standalone page. Missing " + marker);
        Check(page.TrimEnd().EndsWith("</html>", StringComparison.OrdinalIgnoreCase), "Incomplete page");
    }

    static void Render(Type type)
    {
        using (var form = (Form)Activator.CreateInstance(type, true))
        {
            // Avoid including a machine-specific default path in the preview.
            foreach (var entry in form.Controls.OfType<TextBox>()) entry.Text = @"D:\Games\" + Game.Title;
            // Render as an off-screen child, never as a visible desktop window.
            form.TopLevel = false;
            form.Visible = true;
            form.CreateControl();
            form.PerformLayout();
            using (var image = new Bitmap(form.Width, form.Height))
            {
                form.DrawToBitmap(image, new Rectangle(0, 0, image.Width, image.Height));
                Check(image.GetPixel(image.Width/2, image.Height/6).G != image.GetPixel(10, image.Height-24).G,
                      "Preview missing content: " + type.Name);
                image.Save(Path.Combine("verify", type.Name + ".png"), ImageFormat.Png);
            }
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            TestPlan();
            CheckGamePage();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Assembly setup = Assembly.LoadFile(Path.GetFullPath(args[0]));
            Assembly game = Assembly.LoadFile(Path.GetFullPath(@"verify\GameLauncher"));
            CompareResource(setup, "Seasons.msi");
            CompareResource(setup, "Header.png");
            CompareResource(game, "Header.png");
            foreach (var item in new[] { game, setup })
                Check(item.GetName().Version.ToString() == Game.Version + ".0", "Product version");
            Type launcher = game.GetType("Launcher", true);
            var target = launcher.GetMethod("Target", BindingFlags.Static | BindingFlags.NonPublic);
            string folder = Path.GetFullPath("verify");
            Check((string)target.Invoke(null, new object[] { folder, false }) == Path.Combine(folder, Game.Page), "Local page");
            Check((string)target.Invoke(null, new object[] { folder, true }) == Game.Online, "Web address");
            Render(setup.GetType("Setup", true));
            Render(launcher);
            Console.WriteLine("Verified MSI, icons, path and shortcut options, both launch targets and window previews.");
            return 0;
        }
        catch (Exception e) { Console.Error.WriteLine(e); return 1; }
    }
}
