using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

// what the PC and a linked phone say to each other, sealed: the relay between them only passes bytes on. Each phone has a
// key of its own; every connection makes fresh keys from it and a random number from each side, so nothing recorded can be
// sent again later. AES-256-CBC, then HMAC-SHA256 over it (both in .NET and in every phone's browser), each frame numbered
static class PhoneCrypt
{
    public static byte[] Rnd(int n) { var b = new byte[n]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(b); return b; }
    public static string B64(byte[] b) { return Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_'); }
    public static byte[] UnB64(string s)
    {
        if (s == null) return null;
        try { s = s.Replace('-', '+').Replace('_', '/'); return Convert.FromBase64String(s + new string('=', (4 - s.Length % 4) % 4)); } catch { return null; }
    }
    public static byte[] Join(params byte[][] p) { var r = new byte[p.Sum(x => x.Length)]; int o = 0; foreach (var x in p) { Buffer.BlockCopy(x, 0, r, o, x.Length); o += x.Length; } return r; }
    public static byte[] Cut(byte[] b, int at, int n) { var r = new byte[n]; Buffer.BlockCopy(b, at, r, 0, n); return r; }
    public static byte[] Hmac(byte[] key, params byte[][] parts) { using (var h = new HMACSHA256(key)) return h.ComputeHash(Join(parts)); }
    public static byte[] Sha(byte[] b) { using (var h = SHA256.Create()) return h.ComputeHash(b); }
    public static bool Same(byte[] a, byte[] b) { if (a == null || b == null || a.Length != b.Length) return false; int d = 0; for (int i = 0; i < a.Length; i++) d |= a[i] ^ b[i]; return d == 0; }   // (always the same time, right or wrong)
    // HKDF-SHA256 (RFC 5869)
    public static byte[] Hkdf(byte[] key, byte[] salt, string info, int len)
    {
        byte[] prk = Hmac(salt, key), t = new byte[0], inf = Encoding.UTF8.GetBytes(info); var o = new List<byte>();
        for (byte i = 1; o.Count < len; i++) { t = Hmac(prk, t, inf, new[] { i }); o.AddRange(t); }
        return o.Take(len).ToArray();
    }
    // a key made by two who only send each other their halves (ECDH, P-256; a half: X and Y, 32 bytes each), and the
    // code's key in it: HMAC(code, "link", SHA-256(shared), theirs, ours)
    public static byte[] Agree(byte[] code, byte[] theirs, out byte[] ours)
    {
        var head = new byte[] { 0x45, 0x43, 0x4B, 0x31, 32, 0, 0, 0 };   // ("ECK1": how Windows wants a public P-256 key; it refuses one that isn't on the curve)
        using (var e = new ECDiffieHellmanCng(256) { KeyDerivationFunction = ECDiffieHellmanKeyDerivationFunction.Hash, HashAlgorithm = CngAlgorithm.Sha256 })
        using (var k = CngKey.Import(Join(head, theirs), CngKeyBlobFormat.EccPublicBlob))
        {
            ours = Cut(e.PublicKey.ToByteArray(), 8, 64);
            return Hmac(code, Encoding.ASCII.GetBytes("link"), e.DeriveKeyMaterial(k), theirs, ours);
        }
    }
    public static byte[] Aes(bool seal, byte[] key, byte[] iv, byte[] d, int at, int n)
    {
        using (var a = new AesCryptoServiceProvider { KeySize = 256, Mode = CipherMode.CBC, Padding = PaddingMode.PKCS7, Key = key, IV = iv })
        using (var t = seal ? a.CreateEncryptor() : a.CreateDecryptor()) return t.TransformFinalBlock(d, at, n);
    }
}

// one connection's keys, both ways. A frame: 0x10, its number (8), the IV (16), the sealed bytes, the HMAC (32) over all
// of it. Inside, one byte (1: deflated, 2: more of the same message follows), then the message or a part of it
class PhoneSession
{
    const byte Data = 0x10; const int Part = 60000, Most = 16 << 20;
    readonly byte[] encIn, macIn, encOut, macOut; ulong inN, outN; readonly MemoryStream part = new MemoryStream(); readonly object gate = new object();
    public PhoneSession(byte[] key, byte[] phoneN, byte[] hostN)
    {
        var k = PhoneCrypt.Hkdf(key, PhoneCrypt.Join(phoneN, hostN), "hwdeck phone 1", 128);
        encIn = PhoneCrypt.Cut(k, 0, 32); macIn = PhoneCrypt.Cut(k, 32, 32); encOut = PhoneCrypt.Cut(k, 64, 32); macOut = PhoneCrypt.Cut(k, 96, 32);
    }
    static byte[] Num(ulong n) { var b = BitConverter.GetBytes(n); if (BitConverter.IsLittleEndian) Array.Reverse(b); return b; }
    // (numbered and put on their way under one lock: two threads' frames never leave out of order)
    public void Seal(string text, Action<byte[]> send)
    {
        byte[] d = Encoding.UTF8.GetBytes(text); byte f = 0;
        if (d.Length > 400) { using (var m = new MemoryStream()) { using (var z = new DeflateStream(m, CompressionLevel.Fastest, true)) z.Write(d, 0, d.Length); if (m.Length < d.Length) { d = m.ToArray(); f = 1; } } }
        lock (gate)
            for (int at = 0; at == 0 || at < d.Length; at += Part)
            {
                int n = Math.Min(Part, d.Length - at); var p = new byte[n + 1]; p[0] = (byte)(f | (at + n < d.Length ? 2 : 0)); Buffer.BlockCopy(d, at, p, 1, n);
                byte[] iv = PhoneCrypt.Rnd(16), body = PhoneCrypt.Join(new[] { Data }, Num(++outN), iv, PhoneCrypt.Aes(true, encOut, iv, p, 0, p.Length));
                send(PhoneCrypt.Join(body, PhoneCrypt.Hmac(macOut, body)));
            }
    }
    // a frame opened: the message once it is whole, null while more of it follows. Throws on anything not right (a wrong
    // key, a byte changed, a frame sent again or left out): the connection is over then
    public string Open(byte[] b)
    {
        if (b.Length < 1 + 8 + 16 + 16 + 32 || b[0] != Data) throw new InvalidDataException("not a frame");
        int n = b.Length - 32;
        if (!PhoneCrypt.Same(PhoneCrypt.Hmac(macIn, PhoneCrypt.Cut(b, 0, n)), PhoneCrypt.Cut(b, n, 32))) throw new InvalidDataException("a frame that isn't the phone's");
        if (!PhoneCrypt.Same(PhoneCrypt.Cut(b, 1, 8), Num(inN + 1))) throw new InvalidDataException("a frame out of turn");
        inN++;
        var p = PhoneCrypt.Aes(false, encIn, PhoneCrypt.Cut(b, 9, 16), b, 25, n - 25);
        part.Write(p, 1, p.Length - 1); if (part.Length > Most) throw new InvalidDataException("a message too long");
        if ((p[0] & 2) != 0) return null;
        byte[] d = part.ToArray(); part.SetLength(0);
        if ((p[0] & 1) == 0) return Encoding.UTF8.GetString(d);
        using (var z = new DeflateStream(new MemoryStream(d), CompressionMode.Decompress)) using (var o = new MemoryStream())
        {
            var buf = new byte[16384]; int k; while ((k = z.Read(buf, 0, buf.Length)) > 0) { o.Write(buf, 0, k); if (o.Length > Most) throw new InvalidDataException("a message too long"); }
            return Encoding.UTF8.GetString(o.ToArray());
        }
    }
}
