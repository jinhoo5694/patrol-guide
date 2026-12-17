package com.patrolguide.admin

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.util.Log
import java.io.FileOutputStream
import java.io.IOException

/**
 * 관리자가 지정한 폴더에 백업 파일을 쓴다. 폴더 접근은 안드로이드의 폴더 선택기로 허락받으며
 * 저장소 권한은 쓰지 않는다. 앱을 지워도 파일은 폴더에 남는다.
 */
class BackupFolder(private val context: Context) {
  class State(
      /** 폴더 이름. 지정하지 않았으면 빈 글자 */
      val folder: String,
      /** 마지막으로 성공한 시각. 없으면 0 */
      val savedAt: Long,
      /** 마지막 시도가 실패했는지 */
      val failed: Boolean,
  )

  private val prefs = context.getSharedPreferences("patrol.admin.backup", Context.MODE_PRIVATE)
  private val resolver = context.contentResolver

  val chosen: Boolean
    get() = prefs.contains(TREE)

  fun state() =
      State(
          prefs.getString(NAME, "").orEmpty(),
          prefs.getLong(SAVED_AT, 0),
          prefs.getBoolean(FAILED, false),
      )

  fun choose(tree: Uri) {
    resolver.takePersistableUriPermission(tree, ACCESS)
    val old = prefs.getString(TREE, null)
    prefs
        .edit()
        .putString(TREE, tree.toString())
        .putString(NAME, displayName(root(tree)) ?: tree.lastPathSegment.orEmpty())
        .remove(SAVED_AT)
        .putBoolean(FAILED, false)
        .commit()
    if (old != null && old != tree.toString()) {
      try {
        resolver.releasePersistableUriPermission(Uri.parse(old), ACCESS)
      } catch (e: SecurityException) {
        Log.w(TAG, "release failed", e)
      }
    }
  }

  /**
   * 새 파일을 다 쓴 뒤에 예전 파일과 바꾼다. 쓰는 중에 앱이 꺼져도 예전 백업이 남는다.
   * 실패하면 예외 대신 상태에 남긴다. 발급 자체를 막지 않기 위해서다.
   */
  fun write(fileName: String, bytes: ByteArray, now: Long) {
    val failed =
        try {
          replace(Uri.parse(prefs.getString(TREE, null)), fileName, bytes)
          false
        } catch (e: Exception) {
          Log.w(TAG, "backup failed", e)
          true
        }
    val edit = prefs.edit().putBoolean(FAILED, failed)
    if (!failed) edit.putLong(SAVED_AT, now)
    edit.commit()
  }

  private fun replace(tree: Uri, fileName: String, bytes: ByteArray) {
    val temp = "$fileName.new"
    val before = list(tree)
    before[temp]?.let { DocumentsContract.deleteDocument(resolver, it) }
    val created =
        DocumentsContract.createDocument(resolver, root(tree), "application/octet-stream", temp)
            ?: throw IOException("create failed")
    resolver.openFileDescriptor(created, "w").use { descriptor ->
      FileOutputStream((descriptor ?: throw IOException("open failed")).fileDescriptor).use {
        it.write(bytes)
        it.fd.sync()
      }
    }
    before[fileName]?.let { DocumentsContract.deleteDocument(resolver, it) }
    DocumentsContract.renameDocument(resolver, created, fileName)
  }

  private fun root(tree: Uri): Uri =
      DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))

  /** 폴더 안의 파일 이름과 주소 */
  private fun list(tree: Uri): Map<String, Uri> {
    val children =
        DocumentsContract.buildChildDocumentsUriUsingTree(
            tree, DocumentsContract.getTreeDocumentId(tree))
    val columns = arrayOf(Document.COLUMN_DISPLAY_NAME, Document.COLUMN_DOCUMENT_ID)
    val found = HashMap<String, Uri>()
    val cursor = resolver.query(children, columns, null, null, null)
    (cursor ?: throw IOException("list failed")).use {
      while (it.moveToNext()) {
        found[it.getString(0)] =
            DocumentsContract.buildDocumentUriUsingTree(tree, it.getString(1))
      }
    }
    return found
  }

  private fun displayName(document: Uri): String? =
      resolver.query(document, arrayOf(Document.COLUMN_DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) else null
      }

  private companion object {
    const val TAG = "PatrolAdmin"
    const val ACCESS =
        Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
    const val TREE = "tree"
    const val NAME = "name"
    const val SAVED_AT = "savedAt"
    const val FAILED = "failed"
  }
}
