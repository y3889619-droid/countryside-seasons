using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Collections.Generic;
class GamePackage {
    const string Title=Game.Title;
    const string M="msi.dll";
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiOpenDatabase(string name,IntPtr mode,out uint db);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiDatabaseImport(uint db,string path,string table);
    [DllImport(M)]static extern int MsiDatabaseCommit(uint db);
    [DllImport(M)]static extern int MsiCloseHandle(uint obj);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiGetSummaryInformation(uint db,string path,uint count,out uint summary);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiSummaryInfoSetProperty(uint h,uint property,uint type,int val,IntPtr filetime,string text);
    [DllImport(M)]static extern int MsiSummaryInfoPersist(uint h);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiDatabaseOpenView(uint db,string query,out uint view);
    [DllImport(M)]static extern int MsiViewExecute(uint view,uint rec);
    [DllImport(M)]static extern int MsiViewFetch(uint view,out uint rec);
    [DllImport(M)]static extern int MsiRecordReadStream(uint rec,uint field,byte[] buf,ref uint n);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiRecordGetString(uint rec,uint field,StringBuilder value,ref uint n);
    [DllImport(M)]static extern int MsiViewClose(uint view);
    [DllImport(M)]static extern uint MsiCreateRecord(uint n);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiRecordSetStream(uint rec,uint field,string path);
    [DllImport(M,CharSet=CharSet.Unicode)]static extern int MsiVerifyPackage(string path);
    static uint database;
    static void Ensure(int rc,string action){if(rc!=0)throw new Exception(action+" returned "+rc);}
    static void Table(string name,string fields,string types,string key,params string[] rows){
        string[] lines={fields,types,name+"|"+key};
        string idt=name+".idt";
        File.WriteAllText(idt,(string.Join("\r\n",lines)+"\r\n"+string.Join("\r\n",rows)+"\r\n").Replace('|','\t').Replace('~','|'),Encoding.ASCII);
        Ensure(MsiDatabaseImport(database,Directory.GetCurrentDirectory(),idt),name);
    }
    static void Summary(){
        uint h;
        Ensure(MsiGetSummaryInformation(database,null,16,out h),"summary");
        var txt=new Dictionary<uint,string>{{2,"Installation Database"},{3,Title},{4,Title},{7,"Intel;1033"},{9,Guid.NewGuid().ToString("B").ToUpperInvariant()},{18,"Seasons offline package builder"}};
        foreach(var kv in txt)Ensure(MsiSummaryInfoSetProperty(h,kv.Key,30,0,IntPtr.Zero,kv.Value),"summary text");
        var values=new Dictionary<uint,int>{{1,1252},{14,300},{15,10},{19,2}};
        foreach(var kv in values)Ensure(MsiSummaryInfoSetProperty(h,kv.Key,kv.Key==1?2U:3U,kv.Value,IntPtr.Zero,null),"summary int");
        Ensure(MsiSummaryInfoPersist(h),"persist");
        MsiCloseHandle(h);
    }
    static void InsertBlob(string table,string key,string file){
        uint rec=MsiCreateRecord(1),view;
        Ensure(MsiRecordSetStream(rec,1,Path.GetFullPath(file)),file);
        Ensure(MsiDatabaseOpenView(database,"INSERT INTO `"+table+"` (`Name`,`Data`) VALUES ('"+key+"',?)",out view),"insert stream "+table);
        Ensure(MsiViewExecute(view,rec),"embed "+file);
        MsiViewClose(view);MsiCloseHandle(view);MsiCloseHandle(rec);
    }
    static void CheckRows(string query,params string[] expected){
        uint view,record;
        Ensure(MsiDatabaseOpenView(database,query,out view),query);
        Ensure(MsiViewExecute(view,0),"read "+query);
        var rows=new List<string>();
        int result;
        while((result=MsiViewFetch(view,out record))==0){
            uint size=1024;
            var value=new StringBuilder((int)size);
            Ensure(MsiRecordGetString(record,1,value,ref size),"read field");
            rows.Add(value.ToString());
            MsiCloseHandle(record);
        }
        MsiViewClose(view);MsiCloseHandle(view);
        if(result!=259)throw new InvalidDataException("Fetch failed: "+query);
        rows.Sort(StringComparer.Ordinal);
        Array.Sort(expected,StringComparer.Ordinal);
        if(!System.Linq.Enumerable.SequenceEqual(rows,expected))
            throw new InvalidDataException("Unexpected rows: "+query+" = "+String.Join(", ",rows));
    }
    static void Build(string msi,string page){
        Ensure(MsiOpenDatabase(msi,(IntPtr)3,out database),"new database");
        Summary();
        Table("Property","Property|Value","s72|l0","Property",
            "ProductName|"+Title,"Manufacturer|"+Title,"ProductCode|"+Game.Product,"ProductVersion|"+Game.Version,"UpgradeCode|"+Game.Upgrade,
            "ProductLanguage|1033","ARPNOMODIFY|1","ARPPRODUCTICON|Seasons.ico","SecureCustomProperties|INSTALLDIR;USE_DESKTOP;USE_MENU");
        Table("Directory","Directory|Directory_Parent|DefaultDir","s72|S72|l255","Directory",
            "TARGETDIR||SourceDir","LocalAppDataFolder|TARGETDIR|.","UserPrograms|LocalAppDataFolder|Programs",
            "INSTALLDIR|UserPrograms|Seasons~"+Title,"DesktopFolder|TARGETDIR|.","ProgramMenuFolder|TARGETDIR|.");
        Table("Component","Component|ComponentId|Directory_|Attributes|Condition|KeyPath","s72|S38|s72|i2|S255|S72","Component",
            "Game|{2D50C2D7-6FD1-468B-A8B7-762144199FA8}|INSTALLDIR|4||UserInstall",
            "DesktopLink|{FC565A9E-167E-4489-A5B6-F7C1AEB6EE4F}|INSTALLDIR|4|USE_DESKTOP = \"1\"|UserDesktop",
            "MenuLink|{3722CBA8-EFD7-41ED-9CF7-3D4E5DD02FAA}|INSTALLDIR|4|USE_MENU = \"1\"|UserMenu");
        Table("Feature","Feature|Feature_Parent|Title|Description|Display|Level|Directory_|Attributes","s38|S38|L64|L255|I2|i2|S72|i2","Feature",
            "LocalGame||"+Title+"|Game and optional shortcuts|1|1|INSTALLDIR|0");
        Table("FeatureComponents","Feature_|Component_","s38|s72","Feature_|Component_",
            "LocalGame|Game","LocalGame|DesktopLink","LocalGame|MenuLink");
        Table("Registry","Registry|Root|Key|Name|Value|Component_","s72|i2|l255|L255|L0|s72","Registry",
            "UserInstall|1|"+Game.UserKey+"|Path|[INSTALLDIR]|Game",
            "UserDesktop|1|"+Game.UserKey+"|Desktop|#1|DesktopLink",
            "UserMenu|1|"+Game.UserKey+"|Menu|#1|MenuLink");
        // Restore a custom directory during maintenance and uninstall, even if the
        // user invokes Windows Settings without the original command line.
        Table("RegLocator","Signature_|Root|Key|Name|Type","s72|i2|s255|S255|I2","Signature_",
            "SavedDirectory|1|"+Game.UserKey+"|Path|2");
        Table("AppSearch","Property|Signature_","s72|s72","Property|Signature_","INSTALLDIR|SavedDirectory");
        Table("File","File|Component_|FileName|FileSize|Version|Language|Attributes|Sequence","s72|s72|l255|i4|S72|S20|I2|i4","File",
            "GameLauncher|Game|"+Game.Launcher+"|"+new FileInfo(Game.Launcher).Length+"|"+Game.Version+".0||512|1",
            "GamePage|Game|SEASONS.HTM~"+Game.Page+"|"+new FileInfo(page).Length+"|||512|2");
        Table("Media","DiskId|LastSequence|DiskPrompt|Cabinet|VolumeLabel|Source","i2|i4|L64|S255|S32|S72","DiskId",
            "1|2||#payload.cab||");
        Table("Shortcut","Shortcut|Directory_|Name|Component_|Target|Arguments|Description|Hotkey|Icon_|IconIndex|ShowCmd|WkDir",
            "s72|s72|l128|s72|s72|S255|L255|I2|S72|I2|I2|S72","Shortcut",
            "Desktop|DesktopFolder|Seasons~"+Title+"|DesktopLink|[#GameLauncher]||"+Title+"||||1|INSTALLDIR",
            "StartMenu|ProgramMenuFolder|Seasons~"+Title+"|MenuLink|[#GameLauncher]||"+Title+"||||1|INSTALLDIR");
        // Keep previous installations independent. MSI owns only the two named files
        // and shortcuts it created. There are no recursive cleanup actions.
        Table("InstallExecuteSequence","Action|Condition|Sequence","s72|S255|I2","Action",
            "AppSearch|Installed|50","CostInitialize||800","FileCost||900","CostFinalize||1000","InstallValidate||1400",
            "InstallInitialize||1500","ProcessComponents||1600","UnpublishFeatures||1800",
            "RemoveRegistryValues||2600","RemoveShortcuts||3200","RemoveFiles||3500","InstallFiles||4000",
            "CreateShortcuts||4500","WriteRegistryValues||5000","RegisterUser||6000","RegisterProduct||6100",
            "PublishFeatures||6300","PublishProduct||6400","InstallFinalize||6600");
        Table("InstallUISequence","Action|Condition|Sequence","s72|S255|I2","Action",
            "AppSearch|Installed|50","CostInitialize||800","FileCost||900","CostFinalize||1000","ExecuteAction||1300");
        uint v;
        Ensure(MsiDatabaseOpenView(database,"CREATE TABLE `Icon` (`Name` CHAR(72) NOT NULL, `Data` OBJECT NOT NULL PRIMARY KEY `Name`)",out v),"Icon table");
        Ensure(MsiViewExecute(v,0),"create icon");MsiViewClose(v);MsiCloseHandle(v);
        InsertBlob("Icon","Seasons.ico","Seasons.ico");
        InsertBlob("_Streams","payload.cab","payload.cab");
        Ensure(MsiDatabaseCommit(database),"commit");
        MsiCloseHandle(database);
        Ensure(MsiVerifyPackage(msi),"verify package");
        Ensure(MsiOpenDatabase(msi,IntPtr.Zero,out database),"verify read only");
        CheckRows("SELECT `FileName` FROM `File`",Game.Launcher,"SEASONS.HTM|"+Game.Page);
        CheckRows("SELECT `Root` FROM `Registry`","1","1","1");
        CheckRows("SELECT `Component_` FROM `Shortcut`","DesktopLink","MenuLink");
        CheckRows("SELECT `Condition` FROM `Component` WHERE `Component`='DesktopLink'","USE_DESKTOP = \"1\"");
        CheckRows("SELECT `Property` FROM `AppSearch`","INSTALLDIR");
        CheckRows("SELECT `Property` FROM `Property` WHERE `Property`='ALLUSERS'");
        Ensure(MsiDatabaseOpenView(database,"SELECT `Data` FROM `_Streams` WHERE `Name`='payload.cab'",out v),"verify stream");
        Ensure(MsiViewExecute(v,0),"verify stream query");
        uint r;
        Ensure(MsiViewFetch(v,out r),"verify payload fetch");
        using(var dest=File.Create("verify.cab")){
            byte[] buf=new byte[65536];uint n;
            do{n=(uint)buf.Length;Ensure(MsiRecordReadStream(r,1,buf,ref n),"stream");dest.Write(buf,0,(int)n);}while(n==buf.Length);
        }
        MsiCloseHandle(r);MsiViewClose(v);MsiCloseHandle(v);MsiCloseHandle(database);
    }
    static void MakeIcon(string file){
        var chunks=new List<byte[]>();
        var sizes=new int[]{16,24,32,48,64,128,256};
        using(var src=Image.FromFile(file))foreach(int n in sizes)using(var bmp=new Bitmap(n,n))using(var g=Graphics.FromImage(bmp))using(var ms=new MemoryStream()){
            if(src.Width!=src.Height || src.Width<256)throw new InvalidDataException("Use a square PNG of at least 256 pixels.");
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode=PixelOffsetMode.HighQuality;
            using(var attr=new ImageAttributes()){
                attr.SetWrapMode(WrapMode.TileFlipXY);
                g.DrawImage(src,new Rectangle(0,0,n,n),0,0,src.Width,src.Height,GraphicsUnit.Pixel,attr);
            }
            if(n==256)bmp.Save("Header.png",ImageFormat.Png);
            bmp.Save(ms,ImageFormat.Png);chunks.Add(ms.ToArray());
        }
        using(var w=new BinaryWriter(File.Create("Seasons.ico"))){
            w.Write((short)0);w.Write((short)1);w.Write((short)sizes.Length);
            int offset=6+16*sizes.Length;
            for(int i=0;i<sizes.Length;i++){
                w.Write((byte)sizes[i]);w.Write((byte)sizes[i]);w.Write((short)0);w.Write((short)1);w.Write((short)32);
                w.Write(chunks[i].Length);w.Write(offset);offset+=chunks[i].Length;
            }
            foreach(var bytes in chunks)w.Write(bytes);
        }
    }
    static int Main(string[] args){
        try{
            if(args[0]=="icon")MakeIcon(args[1]);else Build(Path.GetFullPath("Seasons.msi"),args[1]);
            return 0;
        }catch(Exception e){ Console.Error.WriteLine(e.Message);return 1; }
    }
}
