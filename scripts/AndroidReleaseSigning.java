import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.jar.*;

/** No signing credentials are printed or passed as command-line arguments. */
public class AndroidReleaseSigning {
    private static String secret(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank() || value.equals("CHANGE_ME"))
            throw new IllegalArgumentException("Missing signing secret: " + name);
        return value;
    }

    static void prepare(Path store, Path props) throws IOException {
        Properties p = new Properties();
        p.setProperty("storeFile", store.toAbsolutePath().toString());
        p.setProperty("storePassword", secret("CINEAI_STORE_PASSWORD"));
        p.setProperty("keyAlias", secret("CINEAI_KEY_ALIAS"));
        p.setProperty("keyPassword", secret("CINEAI_KEY_PASSWORD"));
        byte[] key;
        try {
            key = Base64.getDecoder().decode(secret("CINEAI_KEYSTORE_BASE64").replaceAll("\\s+", ""));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid keystore secret");
        }
        if (key.length == 0) throw new IllegalArgumentException("Empty keystore");
        try {
            Files.write(store, key, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            try (OutputStream out = Files.newOutputStream(props, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE)) {
                p.store(out, "Temporary release signing configuration");
            }
        } finally {
            Arrays.fill(key, (byte)0);
        }
    }

    static void verifyBundle(Path file, String expected) throws Exception {
        if (!expected.matches("[a-f0-9]{64}")) throw new IllegalArgumentException("Invalid expected certificate fingerprint");
        int verified = 0;
        try (JarFile jar = new JarFile(file.toFile(), true)) {
            var entries = jar.entries();
            while (entries.hasMoreElements()) {
                JarEntry entry = entries.nextElement();
                if (entry.isDirectory()) continue;
                // Only JAR signing infrastructure is exempt, not arbitrary META-INF payload.
                String name = entry.getName().toUpperCase(Locale.ROOT);
                if (name.equals("META-INF/MANIFEST.MF") ||
                    name.matches("META-INF/[^/]+\\.(SF|RSA|DSA|EC)")) continue;
                try (InputStream input = jar.getInputStream(entry)) {
                    input.transferTo(OutputStream.nullOutputStream());
                }
                CodeSigner[] signers = entry.getCodeSigners();
                if (signers == null || signers.length != 1) throw new SecurityException("Unsigned or multiply signed bundle entry");
                byte[] cert = signers[0].getSignerCertPath().getCertificates().get(0).getEncoded();
                String digest = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(cert));
                if (!digest.equals(expected)) throw new SecurityException("Unexpected bundle signer");
                verified++;
            }
            if (verified == 0 || jar.getJarEntry("BundleConfig.pb") == null)
                throw new SecurityException("Missing signed Android bundle payload");
        }
        System.out.println("Verified signed bundle entries: " + verified);
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 3) throw new IllegalArgumentException("Expected mode and two arguments");
        switch (args[0]) {
            case "prepare" -> prepare(Path.of(args[1]), Path.of(args[2]));
            case "verify-bundle" -> verifyBundle(Path.of(args[1]), args[2]);
            default -> throw new IllegalArgumentException("Unknown mode");
        }
    }
}
