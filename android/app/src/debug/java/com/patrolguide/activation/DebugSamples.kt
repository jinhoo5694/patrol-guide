package com.patrolguide.activation

import android.content.Context
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey

/** 시안 확인용. 실제 승인 발급은 관리자 앱의 일이다. 출시용 빌드에는 src/release의 빈 구현이 들어간다. */
object DebugSamples {
  fun saveApprovalImage(context: Context, quarter: Quarter, deviceKey: DeviceKey): GalleryImage {
    val pair = ActivationCore.generateKeyPair()
    val admin =
        AdminKey(
            quarter,
            ActivationCore.encodePrivate(pair.private as ECPrivateKey),
            ActivationCore.encodePublic(pair.public as ECPublicKey),
            ByteArray(ActivationCore.CONTENT_KEY_LENGTH) { it.toByte() },
        )
    val device = deviceKey.publicKey
    val approval = ActivationCore.issueApproval(admin, device)
    // 보관한 기기 개인키로 실제로 열리는 승인인지 확인한 뒤 저장한다.
    val opened =
        ActivationCore.openApproval(
            deviceKey.privateKey(), device, admin.adminPublic, quarter, approval)
    check(opened.contentEquals(admin.contentKey)) { "sample approval did not open" }
    return ActivationImages.saveApproval(context, quarter, device, "경위 홍길동", approval)
  }
}
