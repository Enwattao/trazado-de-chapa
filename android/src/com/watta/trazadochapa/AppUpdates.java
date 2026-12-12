package com.watta.trazadochapa;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.provider.Settings;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Manual, same-package updates. The WebView never fetches or runs remote content. */
public final class AppUpdates {
    static final String MIME = "application/vnd.android.package-archive";
    private static final String CACHE_NAME = "trazado-update.apk";
    private static final int MAX_BYTES = 64 * 1024 * 1024;
    private final Activity host;
    private boolean busy;

    AppUpdates(Activity host) { this.host = host; }

    void open() {
        if (busy) return;
        try {
            PackageInfo current = installed();
            new AlertDialog.Builder(host).setTitle("Opciones")
                .setMessage("Trazado de chapa · " + current.versionName)
                .setNegativeButton("Cerrar", null)
                .setPositiveButton("Actualizar app", (d, w) -> check(current)).show();
        } catch (PackageManager.NameNotFoundException e) {
            message("No se pudo leer la versión instalada.");
        }
    }

    private PackageInfo installed() throws PackageManager.NameNotFoundException {
        return host.getPackageManager().getPackageInfo(host.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
    }

    private void check(PackageInfo current) {
        String raw = host.getString(R.string.update_feed_url).trim();
        if (raw.isEmpty()) { message("Las descargas directas aún no están configuradas."); return; }
        work("Buscando actualización…", () -> {
            URI feed = URI.create(raw);
            JSONObject json = new JSONObject(new String(readFeed(feed), StandardCharsets.UTF_8));
            long code = json.getLong("versionCode");
            if (code <= 0) throw new IOException("Versión no válida");
            String name = json.getString("versionName");
            String file = json.getString("apk");
            String digest = json.getString("sha256");
            if (!name.matches("[a-zA-Z0-9._-]{1,40}") || !file.matches("[a-zA-Z0-9._-]{1,100}\\.apk")
                || !digest.matches("[a-fA-F0-9]{64}")) throw new IOException("Ficha no válida");
            if (code <= current.getLongVersionCode()) return () -> message("Ya tienes la última versión.");
            URI download = feed.resolve(file);
            return () -> allowAndDownload(download, digest, code);
        });
    }

    private void allowAndDownload(URI apk, String hash, long code) {
        if (!host.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(host).setTitle("Permiso de Android")
                .setMessage("Android necesita que permitas instalar actualizaciones desde Trazado de chapa. Si lo autorizas, vuelve a Opciones y pulsa Actualizar app.")
                .setNegativeButton("Cancelar", null)
                .setPositiveButton("Abrir ajustes", (d, w) -> {
                    try {
                        host.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + host.getPackageName())));
                    } catch (RuntimeException e) { message("No se pudo abrir el ajuste de instalación."); }
                }).show();
            return;
        }
        work("Descargando y comprobando la actualización…", () -> {
            File dest = new File(host.getCacheDir(), CACHE_NAME);
            File staged = File.createTempFile("trazado-", ".apk", host.getCacheDir());
            try {
                MessageDigest sha = MessageDigest.getInstance("SHA-256");
                HttpsURLConnection cn = connect(apk);
                try (InputStream in = cn.getInputStream(); FileOutputStream out = new FileOutputStream(staged)) {
                    byte[] buf = new byte[16384];
                    long total = 0;
                    for (int n; (n = in.read(buf)) != -1; ) {
                        total += n;
                        if (total > MAX_BYTES) throw new IOException("Descarga demasiado grande");
                        out.write(buf, 0, n);
                        sha.update(buf, 0, n);
                    }
                } finally { cn.disconnect(); }
                if (!hex(sha.digest()).equalsIgnoreCase(hash)) throw new IOException("Descarga dañada");
                PackageInfo old = installed();
                PackageInfo candidate = host.getPackageManager().getPackageArchiveInfo(
                    staged.getAbsolutePath(), PackageManager.GET_SIGNING_CERTIFICATES);
                if (candidate == null || !host.getPackageName().equals(candidate.packageName)
                    || candidate.getLongVersionCode() != code || code <= old.getLongVersionCode()
                    || old.signingInfo == null || candidate.signingInfo == null
                    || !sameSigners(old.signingInfo.getApkContentsSigners(), candidate.signingInfo.getApkContentsSigners()))
                    throw new IOException("APK incompatible");
                if (!staged.renameTo(dest)) throw new IOException("No se pudo guardar la descarga");
                return this::install;
            } finally { staged.delete(); }
        });
    }

    private static boolean sameSigners(Signature[] old, Signature[] candidate) {
        return old != null && candidate != null && old.length > 0 && old.length == candidate.length
            && new HashSet<>(Arrays.asList(old)).equals(new HashSet<>(Arrays.asList(candidate)));
    }

    private void install() {
        Uri uri = Uri.parse("content://" + host.getPackageName() + ".updates/apk");
        Intent intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, MIME);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { host.startActivity(intent); }
        catch (RuntimeException e) { message("La descarga está verificada, pero Android no pudo abrir el instalador."); }
    }

    private static byte[] readFeed(URI uri) throws IOException {
        HttpsURLConnection cn = connect(uri);
        try (InputStream in = cn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[1024];
            for (int n; (n = in.read(buf)) != -1; ) {
                if (out.size() + n > 16384) throw new IOException("Ficha demasiado grande");
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        } finally { cn.disconnect(); }
    }

    private static HttpsURLConnection connect(URI uri) throws IOException {
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
            || uri.getFragment() != null) throw new IOException("La descarga requiere HTTPS");
        HttpsURLConnection cn = (HttpsURLConnection) uri.toURL().openConnection();
        cn.setInstanceFollowRedirects(false);
        cn.setConnectTimeout(12000);
        cn.setReadTimeout(15000);
        cn.setUseCaches(false);
        try {
            if (cn.getResponseCode() == 200) return cn;
            throw new IOException("El servidor no respondió correctamente");
        } catch (IOException e) { cn.disconnect(); throw e; }
    }

    private static String hex(byte[] bytes) {
        final String alphabet = "0123456789abcdef";
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) { out.append(alphabet.charAt((b & 255) >>> 4)); out.append(alphabet.charAt(b & 15)); }
        return out.toString();
    }

    private interface Job { Runnable run() throws Exception; }
    private void work(String progress, Job task) {
        if (busy) return;
        busy = true;
        AlertDialog waiting = new AlertDialog.Builder(host).setMessage(progress).setCancelable(false).show();
        new Thread(() -> {
            Runnable finish;
            try { finish = task.run(); }
            catch (Exception e) {
                finish = () -> message("No se pudo descargar o verificar la actualización. Prueba más tarde. Tu app instalada no ha cambiado.");
            }
            final Runnable next = finish;
            host.runOnUiThread(() -> {
                busy = false;
                if (host.isFinishing() || host.isDestroyed()) return;
                waiting.dismiss();
                next.run();
            });
        }, "trazado-update").start();
    }

    private void message(String body) {
        new AlertDialog.Builder(host).setTitle("Actualización").setMessage(body)
            .setPositiveButton("Vale", null).show();
    }

    /** Gives Android's installer read-only access to the one already verified APK. */
    public static final class DownloadProvider extends ContentProvider {
        @Override public boolean onCreate() { return true; }
        private File file(Uri uri) {
            if (!("/apk".equals(uri.getPath()) && (getContext().getPackageName() + ".updates").equals(uri.getAuthority()))) {
                throw new IllegalArgumentException("APK no disponible");
            }
            return new File(getContext().getCacheDir(), CACHE_NAME);
        }
        @Override public String getType(Uri uri) { file(uri); return MIME; }
        @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
            if (!"r".equals(mode)) throw new FileNotFoundException();
            return ParcelFileDescriptor.open(file(uri), ParcelFileDescriptor.MODE_READ_ONLY);
        }
        @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) {
            File f = file(uri);
            if (p == null) p = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            MatrixCursor c = new MatrixCursor(p);
            Object[] row = new Object[p.length];
            for (int i = 0; i < p.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(p[i])) row[i] = f.getName();
                if (OpenableColumns.SIZE.equals(p[i])) row[i] = f.length();
            }
            if (f.isFile()) c.addRow(row);
            return c;
        }
        @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
        @Override public int delete(Uri uri, String s, String[] a) { throw new UnsupportedOperationException(); }
        @Override public int update(Uri uri, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
    }
}
