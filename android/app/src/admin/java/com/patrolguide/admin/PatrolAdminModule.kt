package com.patrolguide.admin

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.provider.OpenableColumns
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.patrolguide.R
import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.AppClock
import com.patrolguide.activation.NativePatrolAdminSpec
import com.patrolguide.activation.PhotoQr
import com.patrolguide.activation.Quarter
import com.patrolguide.activation.ScanActivity
import com.patrolguide.activation.UsagePolicy
import java.io.IOException
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/** JS의 PatrolAdmin (src/specs/NativePatrolAdmin.ts). 관리자 앱에만 들어간다. */
class PatrolAdminModule(private val context: ReactApplicationContext) :
    NativePatrolAdminSpec(context), ActivityEventListener {

  private val store by lazy { AdminStore(context) }

  /** 파일 선택이나 카메라 화면의 결과를 기다리는 호출 */
  private class Waiting(val promise: Promise, val onResult: (Intent) -> Any?)

  private var waiting: Waiting? = null

  /** 고른 뒤 비밀번호를 기다리는 파일. 다시 고르면 바뀐다. */
  private var keyFile: ByteArray? = null
  private var backupFile: ByteArray? = null

  init {
    context.addActivityEventListener(this)
  }

  override fun invalidate() {
    context.removeActivityEventListener(this)
    super.invalidate()
  }

  // ---------------------------------------------------------------- 상태와 잠금

  override fun getState(promise: Promise) = settle(promise) { state() }

  override fun createPassword(password: String, promise: Promise) = settle(promise) {
    store.create(password.toCharArray())
    state()
  }

  override fun unlock(password: String, promise: Promise) = settle(promise) {
    store.unlock(password.toCharArray())
    state()
  }

  override fun lock(promise: Promise) = settle(promise) {
    store.lock()
    keyFile = null
    backupFile = null
    state()
  }

  override fun changePassword(current: String, next: String, promise: Promise) = settle(promise) {
    store.changePassword(current.toCharArray(), next.toCharArray())
    state()
  }

  private fun state(): WritableMap =
      Arguments.createMap().apply {
        val phase = store.phase()
        val open = phase == AdminStore.Phase.OPEN
        val quarters = if (open) store.activeQuarters() else emptyList()
        val backup = store.backupState
        putString("phase", phase.name)
        putBoolean("hasKey", open && store.hasAnyKey())
        putArray(
            "keys",
            Arguments.createArray().apply { quarters.forEach { pushMap(quarterMap(it)) } },
        )
        putInt(
            "reissueCount",
            if (quarters.isEmpty()) 0 else store.ledger.reissueTargets(quarters.last()).size,
        )
        putString("backupFolder", backup.folder)
        putString("backupAt", if (backup.savedAt > 0) LedgerTable.time(backup.savedAt) else "")
        putBoolean("backupFailed", backup.failed)
      }

  private fun quarterMap(quarter: Quarter): WritableMap =
      Arguments.createMap().apply {
        putString("quarter", quarter.code())
        putString("quarterLabel", quarter.label)
        putString("lastDay", quarter.lastDay().toString())
        putInt("daysLeft", UsagePolicy.daysLeft(quarter, AppClock.now(context)))
      }

  // ---------------------------------------------------------------- 키 파일

  override fun pickKeyFile(promise: Promise) =
      launch(openDocument(), promise) { data ->
        val uri = data.data ?: throw AdminException("FAILED")
        val bytes = readFile(uri, MAX_KEY_FILE)
        if (!startsWith(bytes, "PGAK")) throw AdminException("NOT_KEY_FILE")
        keyFile = bytes
        fileMap(uri, needsPassword = true)
      }

  override fun openKeyFile(password: String, promise: Promise) = settle(promise) {
    val bytes = keyFile ?: throw AdminException("FAILED")
    val quarter =
        damagedAs("NOT_KEY_FILE") { store.addKeyFile(bytes, password.toCharArray()) }
    keyFile = null
    quarterMap(quarter)
  }

  // ---------------------------------------------------------------- 사용 신청 읽기

  override fun readRequestFromGallery(promise: Promise) {
    // 안드로이드 13부터는 시스템 사진 선택기. 둘 다 저장소 권한이 필요 없다.
    val intent =
        if (Build.VERSION.SDK_INT >= 33) Intent(MediaStore.ACTION_PICK_IMAGES)
        else Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
    launch(intent.setType("image/*"), promise) { data ->
      val uri = data.data ?: throw AdminException("FAILED")
      requestMap(PhotoQr.read(context, uri) ?: throw AdminException("NO_QR"))
    }
  }

  override fun readRequestFromCamera(promise: Promise) =
      launch(Intent(context, ScanActivity::class.java), promise) { data ->
        data.getStringExtra(ScanActivity.EXTRA_ERROR)?.let { throw AdminException(it) }
        requestMap(
            data.getByteArrayExtra(ScanActivity.EXTRA_BYTES) ?: throw AdminException("FAILED"))
      }

  override fun readRequestFromCode(code: String, promise: Promise) = settle(promise) {
    requestMap(ActivationCore.fromText(code))
  }

  private fun requestMap(bytes: ByteArray): WritableMap {
    val request = ActivationCore.decodeRequest(bytes)
    store.checkRequest(request)
    return targetMap(request.devicePublic.toHex(), request.quarter, request.dept, request.name)
  }

  /** 발급 확인 화면에 보일 값. 같은 기기에 발급한 적이 있으면 마지막 기록을 함께 준다. */
  private fun targetMap(
      devicePublic: String,
      quarter: Quarter,
      dept: String,
      name: String,
  ): WritableMap =
      Arguments.createMap().apply {
        val last = store.ledger.lastIssued(devicePublic)
        putString("devicePublic", devicePublic)
        putString("deviceNumber", ActivationCore.deviceNumber(devicePublic.hexToBytes()))
        putString("quarter", quarter.code())
        putString("quarterLabel", quarter.label)
        putString("dept", dept)
        putString("name", name)
        putString("lastIssuedAt", last?.let { LedgerTable.time(it.issuedAt) }.orEmpty())
        putString("lastIssuedName", last?.name.orEmpty())
        putString("lastIssuedQuarterLabel", last?.quarter?.label.orEmpty())
      }

  // ---------------------------------------------------------------- 발급

  override fun issue(
      devicePublic: String,
      quarter: String,
      dept: String,
      name: String,
      promise: Promise,
  ) = settle(promise) {
    val issued = store.issue(devicePublic, quarterOf(quarter), dept, name)
    Arguments.createMap().apply {
      putString("imageUri", issued.image.uri.toString())
      putString("imageName", issued.image.displayName)
      putString("code", issued.code)
      putString("name", issued.entry.name)
      putString("deviceNumber", issued.entry.deviceNumber)
      putBoolean("backupFailed", store.backupState.failed)
    }
  }

  override fun getReissueTargets(promise: Promise) = settle(promise) {
    val quarter = store.activeQuarters().lastOrNull()
    Arguments.createArray().apply {
      if (quarter != null) {
        store.ledger.reissueTargets(quarter).forEach {
          pushMap(targetMap(it.devicePublic, quarter, it.dept, it.name))
        }
      }
    }
  }

  override fun exclude(
      devicePublic: String,
      quarter: String,
      dept: String,
      name: String,
      promise: Promise,
  ) = settle(promise) {
    store.exclude(devicePublic, quarterOf(quarter), dept, name)
    null
  }

  // ---------------------------------------------------------------- 대장

  override fun getLedger(promise: Promise) = settle(promise) {
    Arguments.createArray().apply {
      store.ledger.rows().forEach { row ->
        pushMap(
            Arguments.createMap().apply {
              putString("id", row.entry.id)
              putInt("number", row.number)
              putString("issuedAt", LedgerTable.time(row.entry.issuedAt))
              putString("quarter", row.entry.quarter.code())
              putString("quarterLabel", row.entry.quarter.label)
              putString("dept", row.entry.dept)
              putString("name", row.entry.name)
              putString("deviceNumber", row.entry.deviceNumber)
              putString("devicePublic", row.entry.devicePublic)
              putString("status", LedgerTable.status(row))
            })
      }
    }
  }

  override fun updateEntry(id: String, dept: String, name: String, promise: Promise) =
      settle(promise) {
        store.updateEntry(id, dept, name)
        null
      }

  /** @param quarter 비어 있으면 전체 */
  override fun exportLedger(format: String, quarter: String, promise: Promise) = settle(promise) {
    val rows =
        store.ledger.rows().filter { quarter.isEmpty() || it.entry.quarter.code() == quarter }
    val now = AppClock.now(context)
    val scope = if (quarter.isEmpty()) "전체" else quarterOf(quarter).label
    val (type, bytes) =
        when (format) {
          "csv" -> "text/csv" to LedgerTable.csv(rows)
          "xlsx" ->
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" to
                  LedgerTable.xlsx(rows)
          "pdf" ->
              "application/pdf" to
                  LedgerPdf.render(context.assets, rows, scope, LedgerTable.time(now))
          else -> throw AdminException("FAILED")
        }
    val stamp = FILE_TIME.format(Instant.ofEpochMilli(now))
    val name = "키발급대장_${quarter.ifEmpty { "전체" }}_$stamp.$format"
    Arguments.createMap().apply {
      putString("displayName", name)
      putString("uri", saveDownload(name, type, bytes).toString())
      putString("type", type)
    }
  }

  /** 휴대폰의 다운로드 폴더에 저장한다. 안드로이드 10부터는 권한이 필요 없다. */
  private fun saveDownload(name: String, type: String, bytes: ByteArray): Uri {
    val resolver = context.contentResolver
    val folder = context.getString(R.string.media_folder)
    val values =
        ContentValues().apply {
          put(MediaStore.Downloads.DISPLAY_NAME, name)
          put(MediaStore.Downloads.MIME_TYPE, type)
          put(
              MediaStore.Downloads.RELATIVE_PATH,
              "${Environment.DIRECTORY_DOWNLOADS}/$folder",
          )
          put(MediaStore.Downloads.IS_PENDING, 1)
        }
    val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val uri = resolver.insert(collection, values) ?: throw IOException("download insert failed")
    try {
      (resolver.openOutputStream(uri) ?: throw IOException("download open failed")).use {
        it.write(bytes)
      }
      resolver.update(
          uri,
          ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) },
          null,
          null,
      )
      return uri
    } catch (e: Exception) {
      resolver.delete(uri, null, null)
      throw e
    }
  }

  // ---------------------------------------------------------------- 백업

  override fun pickBackupFolder(promise: Promise) {
    val documents =
        DocumentsContract.buildDocumentUri(
            "com.android.externalstorage.documents",
            "primary:${Environment.DIRECTORY_DOCUMENTS}",
        )
    val intent =
        Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
            .putExtra(DocumentsContract.EXTRA_INITIAL_URI, documents)
    launch(intent, promise) { data ->
      store.setBackupFolder(data.data ?: throw AdminException("FAILED"))
      state()
    }
  }

  override fun pickBackupFile(promise: Promise) =
      launch(openDocument(), promise) { data ->
        val uri = data.data ?: throw AdminException("FAILED")
        val bytes = readFile(uri, MAX_BACKUP_FILE)
        if (!startsWith(bytes, "PGBX")) throw AdminException("NOT_BACKUP_FILE")
        backupFile = bytes
        fileMap(uri, needsPassword = !store.isOwnBackup(bytes))
      }

  override fun restoreBackup(password: String, promise: Promise) = settle(promise) {
    val bytes = backupFile ?: throw AdminException("FAILED")
    val merged = damagedAs("NOT_BACKUP_FILE") { store.restore(bytes, password.toCharArray()) }
    backupFile = null
    Arguments.createMap().apply {
      putInt("added", merged.added)
      putInt("updated", merged.updated)
      putInt("total", merged.ledger.entries.size)
    }
  }

  // ---------------------------------------------------------------- 공유

  override fun shareFile(uri: String, type: String, promise: Promise) = settle(promise) {
    val stream = Uri.parse(uri)
    val send =
        Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, stream).apply {
          // 공유 화면의 미리 보기와 받는 앱이 이 파일을 읽을 수 있게 한다.
          clipData = ClipData.newRawUri(null, stream)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    val activity = context.currentActivity ?: throw AdminException("FAILED")
    activity.startActivity(Intent.createChooser(send, null))
    null
  }

  override fun copyText(text: String, promise: Promise) = settle(promise) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText(null, text))
    null
  }

  // ---------------------------------------------------------------- 다른 화면의 결과 받기

  private fun openDocument() =
      Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")

  /** 다른 화면을 열고 결과를 처리한다. 고르지 않고 닫으면 null. */
  private fun launch(intent: Intent, promise: Promise, onResult: (Intent) -> Any?) {
    val activity = context.currentActivity
    if (activity == null) {
      promise.reject("FAILED", "no activity")
      return
    }
    activity.runOnUiThread {
      // 앞선 호출이 결과를 받지 못하고 남아 있으면 취소로 끝낸다.
      waiting?.promise?.resolve(null)
      waiting = Waiting(promise, onResult)
      try {
        activity.startActivityForResult(intent, REQUEST)
      } catch (e: ActivityNotFoundException) {
        waiting = null
        promise.reject("FAILED", e)
      }
    }
  }

  override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
  ) {
    if (requestCode != REQUEST) return
    val done = waiting ?: return
    waiting = null
    if (resultCode != Activity.RESULT_OK || data == null) {
      done.promise.resolve(null)
      return
    }
    context.runOnNativeModulesQueueThread { settle(done.promise) { done.onResult(data) } }
  }

  override fun onNewIntent(intent: Intent) {}

  /** 파일을 읽는다. 엉뚱하게 큰 파일이면 통째로 읽지 않고 빈 값을 준다. */
  private fun readFile(uri: Uri, limit: Int): ByteArray {
    val stream = context.contentResolver.openInputStream(uri) ?: throw IOException("open failed")
    stream.use { input ->
      val buffer = ByteArray(limit + 1)
      var length = 0
      while (length < buffer.size) {
        val n = input.read(buffer, length, buffer.size - length)
        if (n < 0) return buffer.copyOf(length)
        length += n
      }
      return ByteArray(0)
    }
  }

  private fun startsWith(bytes: ByteArray, magic: String): Boolean =
      bytes.size > magic.length && String(bytes, 0, magic.length, Charsets.ISO_8859_1) == magic

  private fun fileMap(uri: Uri, needsPassword: Boolean): WritableMap {
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME)
    val name =
        context.contentResolver.query(uri, columns, null, null, null)?.use {
          if (it.moveToFirst()) it.getString(0) else null
        }
    return Arguments.createMap().apply {
      putString("name", name ?: uri.lastPathSegment.orEmpty())
      putBoolean("needsPassword", needsPassword)
    }
  }

  /** 손상된 파일이라는 오류를 그 자리에 맞는 코드로 바꾼다. */
  private fun <T> damagedAs(code: String, block: () -> T): T =
      try {
        block()
      } catch (e: ActivationException) {
        throw if (e.reason == ActivationException.Reason.DAMAGED) AdminException(code) else e
      }

  /** 오류의 message에는 문구에 넣을 값(분기 이름 등)만 담는다. */
  private fun settle(promise: Promise, block: () -> Any?) {
    try {
      promise.resolve(block())
    } catch (e: ActivationException) {
      promise.reject(e.reason.name, "", e)
    } catch (e: AdminException) {
      promise.reject(e.code, e.detail, e)
    } catch (e: Exception) {
      promise.reject("FAILED", "", e)
    }
  }

  private companion object {
    const val REQUEST = 7401
    const val MAX_KEY_FILE = 4 * 1024
    const val MAX_BACKUP_FILE = 8 * 1024 * 1024
    val FILE_TIME: DateTimeFormatter =
        DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss").withZone(ZoneId.of("Asia/Seoul"))
  }
}
