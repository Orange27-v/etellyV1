namespace EtellyAI.Windows.Services;

/// <summary>
/// Public ECDSA P-256 verification key embedded in the desktop client.
/// Can ONLY verify signatures issued by the backend's Private Key — cannot mint licenses.
/// </summary>
public static class EmbeddedLicensePublicKey
{
    public const string Pem = """
        -----BEGIN PUBLIC KEY-----
        MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAELJ+nMA3bwworU//3I0DJWqIh1d7W
        qwDnYeFJ5gO9OQiMjoLyegfyd1gzY68E4btevxlKChZYt8Sd5wxsm/ue6A==
        -----END PUBLIC KEY-----
        """;
}
