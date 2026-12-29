using System;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;

internal abstract class GameWindow : Form
{
    protected static readonly Color Green = Color.FromArgb(24, 53, 41);
    protected static readonly Color Leaf = Color.FromArgb(43, 91, 64);
    protected static readonly Color Ink = Color.FromArgb(31, 51, 43);
    protected static readonly Color Quiet = Color.FromArgb(76, 96, 83);
    protected static readonly Color Stone = Color.FromArgb(232, 232, 217);
    protected const int Wide = 608;

    protected GameWindow(string caption, string subtitle, int height)
    {
        SuspendLayout();
        Text = caption + "  ·  " + Game.Title;
        Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        Font = Typeface(15, false);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        ClientSize = new Size(Wide, height);
        BackColor = Color.FromArgb(249, 248, 241);
        ForeColor = Ink;
        var header = new Panel { Bounds = new Rectangle(0, 0, Wide, 114), BackColor = Green };
        Controls.Add(header);
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Header.png"))
        using (var img = Image.FromStream(stream))
        {
            var icon = new PictureBox {
                Bounds = new Rectangle(28, 19, 76, 76), SizeMode = PictureBoxSizeMode.Zoom,
                Image = new Bitmap(img)
            };
            icon.Disposed += delegate { icon.Image.Dispose(); };
            header.Controls.Add(icon);
        }
        LabelFor(header, Game.Title, 120, 18, 470, 44, 29, Color.White, true);
        LabelFor(header, "四季乡间    /    " + subtitle + "    /    " + Game.Version,
            122, 65, 459, 26, 15, Color.FromArgb(233, 214, 161), false);
    }

    protected static Font Typeface(int pixels, bool bold)
    {
        return new Font("Microsoft YaHei UI", pixels,
            bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel);
    }

    protected static Label LabelFor(Control parent, string text, int x, int y, int w, int h,
                                    int size, Color color, bool bold)
    {
        var label = new Label {
            Text = text, ForeColor = color, Font = Typeface(size, bold),
            Bounds = new Rectangle(x, y, w, h), UseMnemonic = false,
            TextAlign = ContentAlignment.MiddleLeft
        };
        parent.Controls.Add(label);
        return label;
    }

    protected Button MakeButton(string text, int x, int y, int w, int h, bool primary)
    {
        var button = new Button {
            Text = text, Bounds = new Rectangle(x, y, w, h),
            BackColor = primary ? Leaf : Stone, ForeColor = primary ? Color.White : Ink,
            FlatStyle = FlatStyle.Flat, Font = Typeface(15, true), Cursor = Cursors.Hand
        };
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = primary ? Green : Color.FromArgb(216, 221, 205);
        Controls.Add(button);
        return button;
    }
}
