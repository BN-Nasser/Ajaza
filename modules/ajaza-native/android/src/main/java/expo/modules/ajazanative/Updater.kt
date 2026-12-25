package expo.modules.ajazanative

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * The APK update, done on the Android side.
 *
 * The JavaScript path pulled the whole file into a JavaScript byte array and hashed it in
 * JavaScript, which costs minutes on a phone. Here the bytes stream from the network straight
 * into a file while the digest is updated as they pass, so the hash is free, and the same
 * thread then checks the package, the signing certificate and the version code before it hands
 * the file to the installer.
 */
object Updater {

  const val PHASE_DOWNLOAD = "download"
  const val PHASE_VERIFY = "verify"
  const val PHASE_INSTALL = "install"

  /** What came of an attempt. `ok` is the only success; everything else carries a reason. */
  data class Result(val ok: Boolean, val reason: String?, val reused: Boolean, val path: String?)

  private fun hex(bytes: ByteArray): String {
    val out = StringBuilder(bytes.size * 2)
    for (b in bytes) out.append(String.format("%02x", b))
    return out.toString()
  }

  private fun sha256Of(file: File): String {
    val md = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buf = ByteArray(64 * 1024)
      while (true) {
        val n = input.read(buf)
        if (n <= 0) break
        md.update(buf, 0, n)
      }
    }
    return hex(md.digest())
  }

  private fun signersOf(context: Context, archive: Boolean, path: String?): Set<String> {
    val pm = context.packageManager
    @Suppress("DEPRECATION")
    val flags = PackageManager.GET_SIGNING_CERTIFICATES
    val info = if (archive) {
      @Suppress("DEPRECATION")
      pm.getPackageArchiveInfo(path ?: return emptySet(), flags)
    } else {
      @Suppress("DEPRECATION")
      pm.getPackageInfo(context.packageName, flags)
    } ?: return emptySet()
    val signing = info.signingInfo ?: return emptySet()
    val certs = if (signing.hasMultipleSigners()) signing.apkContentsSigners else signing.signingCertificateHistory
    return certs.map { Base64.encodeToString(it.toByteArray(), Base64.NO_WRAP) }.toSet()
  }

  private fun versionCodeOf(context: Context, path: String): Long? {
    @Suppress("DEPRECATION")
    val info = context.packageManager.getPackageArchiveInfo(path, 0) ?: return null
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
  }

  /**
   * Download if needed, check, and open the installer. `onPhase` and `onBytes` are called from
   * this thread; the caller turns them into events for JavaScript.
   */
  fun install(
    context: Context,
    url: String,
    sha256: String,
    versionCode: Long,
    fileName: String,
    onPhase: (String) -> Unit,
    onBytes: (Long, Long) -> Unit,
  ): Result {
    val parsed = Uri.parse(url)
    if (parsed.scheme != "https") return Result(false, "url", false, null)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
      return Result(false, "needPermission", false, null)
    }

    val dir = File(context.cacheDir, "updates").apply { mkdirs() }
    val apk = File(dir, fileName)

    var reused = false
    if (apk.exists() && sha256Of(apk).equals(sha256, ignoreCase = true)) {
      reused = true
      onPhase(PHASE_VERIFY)
    } else {
      // Anything left from an earlier attempt goes: a half file can never be resumed safely
      // against a hash we have not matched yet.
      dir.listFiles()?.forEach { it.delete() }
      val part = File(dir, "$fileName.part")
      onPhase(PHASE_DOWNLOAD)
      val connection = (URL(url).openConnection() as HttpURLConnection).apply {
        connectTimeout = 20000
        readTimeout = 30000
        instanceFollowRedirects = true
      }
      try {
        if (connection.responseCode != HttpURLConnection.HTTP_OK) return Result(false, "download", false, null)
        val total = connection.contentLengthLong
        val md = MessageDigest.getInstance("SHA-256")
        var got = 0L
        var lastReport = 0L
        connection.inputStream.use { input ->
          part.outputStream().use { out ->
            val buf = ByteArray(64 * 1024)
            while (true) {
              val n = input.read(buf)
              if (n <= 0) break
              out.write(buf, 0, n)
              md.update(buf, 0, n)
              got += n
              if (got - lastReport >= 500 * 1024) {
                lastReport = got
                onBytes(got, total)
              }
            }
          }
        }
        onBytes(got, if (total > 0) total else got)
        onPhase(PHASE_VERIFY)
        if (hex(md.digest()) != sha256.lowercase()) {
          part.delete()
          return Result(false, "checksum", false, null)
        }
        if (!part.renameTo(apk)) {
          part.delete()
          return Result(false, "store", false, null)
        }
      } catch (e: Exception) {
        // The half file stays out of the way; the next attempt starts clean.
        File(dir, "$fileName.part").delete()
        return Result(false, "download", false, null)
      } finally {
        connection.disconnect()
      }
    }

    onPhase(PHASE_VERIFY)
    @Suppress("DEPRECATION")
    val archive = context.packageManager.getPackageArchiveInfo(apk.absolutePath, PackageManager.GET_SIGNING_CERTIFICATES)
    if (archive == null || archive.packageName != context.packageName) {
      apk.delete()
      return Result(false, "package", false, null)
    }
    val installed = signersOf(context, archive = false, path = null)
    val incoming = signersOf(context, archive = true, path = apk.absolutePath)
    if (installed.isEmpty() || incoming.isEmpty() || installed != incoming) {
      apk.delete()
      return Result(false, "signer", false, null)
    }
    // `versionCode` is what Android has installed, not what the manifest advertises. Older is a
    // downgrade and is refused; equal is the same build and is refused with its own reason, so the
    // screen can say "you are already on this one" instead of claiming the file is older.
    val incomingCode = versionCodeOf(context, apk.absolutePath) ?: 0L
    if (incomingCode < versionCode) {
      apk.delete()
      return Result(false, "older", false, null)
    }
    if (incomingCode == versionCode) {
      apk.delete()
      return Result(false, "same", false, null)
    }

    onPhase(PHASE_INSTALL)
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.ajazaupdates", apk)
    val intent = Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(intent)
    return Result(true, null, reused, apk.absolutePath)
  }
}
