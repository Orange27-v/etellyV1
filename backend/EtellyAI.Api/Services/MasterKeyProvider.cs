using EtellyAI.Core.Security;

namespace EtellyAI.Api.Services;

/// <summary>
/// Manages the server's offline master ECDSA P-256 signing keypair.
/// Private key is stored in gitignored secrets/license_private.pem and NEVER shipped in desktop builds.
/// </summary>
public sealed class MasterKeyProvider
{
    public string PrivateKeyPem { get; }
    public string PublicKeyPem { get; }
    public string SecretsDirectory { get; }

    public MasterKeyProvider(IWebHostEnvironment env)
    {
        SecretsDirectory = Path.Combine(env.ContentRootPath, "secrets");
        Directory.CreateDirectory(SecretsDirectory);

        var privPath = Path.Combine(SecretsDirectory, "license_private.pem");
        var pubPath = Path.Combine(SecretsDirectory, "license_public.pem");

        var envPriv = Environment.GetEnvironmentVariable("ETELLY_LICENSE_PRIVATE_KEY_PEM");
        var envPub = Environment.GetEnvironmentVariable("ETELLY_LICENSE_PUBLIC_KEY_PEM");

        if (!string.IsNullOrWhiteSpace(envPriv) && !string.IsNullOrWhiteSpace(envPub))
        {
            PrivateKeyPem = envPriv;
            PublicKeyPem = envPub;
            return;
        }

        if (File.Exists(privPath) && File.Exists(pubPath))
        {
            PrivateKeyPem = File.ReadAllText(privPath);
            PublicKeyPem = File.ReadAllText(pubPath);
            return;
        }

        var generated = LicenseCryptoService.GenerateKeyPair();
        File.WriteAllText(privPath, generated.PrivateKeyPem);
        File.WriteAllText(pubPath, generated.PublicKeyPem);
        PrivateKeyPem = generated.PrivateKeyPem;
        PublicKeyPem = generated.PublicKeyPem;
    }
}
