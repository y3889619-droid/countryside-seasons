using System.Reflection;

[assembly: AssemblyProduct(Game.Title)]
[assembly: AssemblyVersion(Game.Version + ".0")]
[assembly: AssemblyFileVersion(Game.Version + ".0")]

internal static class Game
{
    public const string Title = "Seasons in the Countryside";
    public const string Version = "0.21.1";
    public const string Product = "{9CBFA316-A0AC-4580-B8A9-13BB2C980688}";
    public const string Upgrade = "{F0BDC0BF-4BD9-45EF-B4A1-2945FD3AE1C6}";
    public const string UserKey = @"Software\SeasonsInTheCountryside\Windows";
    public const string Page = "Seasons-in-the-Countryside.html";
    public const string Launcher = "Seasons.exe";
    public const string Online = "https://y3889619-droid.github.io/countryside-seasons/?v=21app";
}
