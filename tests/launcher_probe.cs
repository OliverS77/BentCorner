// Test helper (tests/test_launcher_payload.py, 0.9.12 signing): compiled together with launcher\Launcher.cs, main = this
// class. Prints "<start> <len>" of the payload Launcher.PayloadRange finds in the given file, or "error: …" (exit 1).
// Never shipped – the starter is built by tools\build_launcher.py with Launcher.Main.
using System;
using System.IO;

static class BuildInfo { public const string Id = "0.0.0-probe"; }
static class BrandInfo
{
    public const bool LogoCard = false;
    public const int Corner = 0;
    public const float Fold = 0f;
    public const double Tilt = 0;
    public const string Name = "Bent°Corner";
}

static class PayloadProbe
{
    static int Main(string[] args)
    {
        try
        {
            using (var fs = new FileStream(args[0], FileMode.Open, FileAccess.Read))
            {
                long[] r = Launcher.PayloadRange(fs);
                Console.WriteLine(r[0] + " " + r[1]);
                return 0;
            }
        }
        catch (Exception e)
        {
            Console.WriteLine("error: " + e.Message);
            return 1;
        }
    }
}
