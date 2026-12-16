package com.patrolguide.activation

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import java.io.IOException

class GalleryImage(val displayName: String, val uri: Uri)

object Gallery {
  private const val FOLDER = "현장매뉴얼"

  /** PNG로 갤러리의 "현장매뉴얼" 폴더에 저장한다. 안드로이드 10부터는 권한이 필요 없다. */
  fun savePng(context: Context, bitmap: Bitmap, displayName: String): GalleryImage {
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.Images.Media.DISPLAY_NAME, displayName)
      put(MediaStore.Images.Media.MIME_TYPE, "image/png")
      put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/$FOLDER")
      put(MediaStore.Images.Media.IS_PENDING, 1)
    }
    val collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val uri = resolver.insert(collection, values) ?: throw IOException("gallery insert failed")
    try {
      val stream = resolver.openOutputStream(uri) ?: throw IOException("gallery open failed")
      stream.use {
        if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)) throw IOException("png failed")
      }
      resolver.update(
          uri,
          ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) },
          null,
          null,
      )
    } catch (e: Exception) {
      resolver.delete(uri, null, null)
      throw e
    }
    return GalleryImage(displayName, uri)
  }
}
