package expo.modules.ajazanative

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File
import java.security.MessageDigest

/**
 * The checks an update file has to pass before Android is asked to install it.
 *
 * The download itself lives in [UpdateService], so it can finish while the app is away. What is
 * left here is the part that must not change with where the bytes came from: the hash, the
 * package name, the signing certificate and the version code.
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

  fun sha256Of(file: File): String {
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
   * The four checks, in the order that costs least first. A file that fails any of them is
   * deleted, so a bad download can never be handed to the installer a second time.
   */
  fun verifyArchive(context: Context, apk: File, sha256: String, versionCode: Long): Result {
    if (!apk.exists()) return Result(false, "download", false, null)
    if (!sha256Of(apk).equals(sha256, ignoreCase = true)) {
      apk.delete()
      return Result(false, "checksum", false, null)
    }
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
    return Result(true, null, true, apk.absolutePath)
  }

  /**
   * The install screen, over a content:// URI from our own provider. A file:// URI throws on any
   * modern Android, and a content URI without the read grant shows the installer nothing.
   */
  fun installerIntent(context: Context, apk: File): Intent? {
    if (!apk.exists()) return null
    val uri: Uri = runCatching {
      FileProvider.getUriForFile(context, "${context.packageName}.ajazaupdates", apk)
    }.getOrNull() ?: return null
    return Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
  }

  /**
   * Android refuses to open an install screen from an app that is not in front of the user, and it
   * refuses silently - which is why a download that finished while the app was away ended with
   * nothing on screen. So the installer is only opened directly when we are in front; otherwise
   * the finished file waits behind a notification the user taps, which is allowed.
   */
  fun openInstallerIfForeground(context: Context, apk: File): Boolean {
    val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return false
    val importance = manager.runningAppProcesses?.firstOrNull { it.pid == Process.myPid() }?.importance
    if (importance != ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND) return false
    val intent = installerIntent(context, apk) ?: return false
    return runCatching { context.startActivity(intent) }.isSuccess
  }
}
