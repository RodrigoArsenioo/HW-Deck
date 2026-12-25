using System;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

// making a linked phone ring: a push from here to the phone's own push service (Apple's, Google's, Mozilla's, Microsoft's),
// at the address its browser gave when it was allowed on the phone. Nothing is in it: the phone's own page
// shows the words. The service takes it only signed with the key the phone was given for this PC (VAPID, RFC 8292)
static class PhonePush
{
    static readonly Regex Known = new Regex(@"^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    // (only the browsers' own services: a phone can't have this PC call any other address. On this PC alone, for the tests)
    public static bool Ok(string at, string relay) { return at != null && at.Length < 2000 && (Known.IsMatch(at) || (relay.StartsWith("http://localhost:") && at.StartsWith("http://localhost:"))); }
    public static byte[] NewKey() { using (var k = CngKey.Create(CngAlgorithm.ECDsaP256, null, new CngKeyCreationParameters { ExportPolicy = CngExportPolicies.AllowPlaintextExport })) return k.Export(CngKeyBlobFormat.EccPrivateBlob); }
    public static string Pub(byte[] key) { return PhoneCrypt.B64(PhoneCrypt.Join(new byte[] { 4 }, PhoneCrypt.Cut(key, 8, 64))); }
    static string Token(byte[] key, string to, string from)
    {
        string t = PhoneCrypt.B64(Encoding.ASCII.GetBytes("{\"typ\":\"JWT\",\"alg\":\"ES256\"}")) + "." + PhoneCrypt.B64(Encoding.UTF8.GetBytes("{\"aud\":\"" + to + "\",\"exp\":" + (PhoneLink.Unix() + 3600) + ",\"sub\":\"" + from + "\"}"));
        using (var k = CngKey.Import(key, CngKeyBlobFormat.EccPrivateBlob)) using (var e = new ECDsaCng(k) { HashAlgorithm = CngAlgorithm.Sha256 }) return t + "." + PhoneCrypt.B64(e.SignData(Encoding.ASCII.GetBytes(t)));
    }
    // the service's answer: 201 taken, 404 or 410 that phone doesn't take it any more; 0: no answer
    public static int Send(string at, byte[] key, string relay)
    {
        Net.UseTls12(); var u = new Uri(at); var q = (HttpWebRequest)WebRequest.Create(u);
        q.Method = "POST"; q.ContentLength = 0; q.AllowAutoRedirect = false; q.Timeout = q.ReadWriteTimeout = 10000;
        q.Headers["TTL"] = "20"; q.Headers["Urgency"] = "high"; q.Headers["Topic"] = "ring";   // (a phone without internet: not all of them at once later, and none after 20 s)
        q.Headers["Authorization"] = "vapid t=" + Token(key, u.GetLeftPart(UriPartial.Authority), new Uri(relay).GetLeftPart(UriPartial.Authority)) + ", k=" + Pub(key);
        try { using (var r = (HttpWebResponse)q.GetResponse()) return (int)r.StatusCode; }
        catch (WebException ex) { using (var r = ex.Response as HttpWebResponse) return r == null ? 0 : (int)r.StatusCode; }
    }
}
