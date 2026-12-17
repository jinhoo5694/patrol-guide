import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Button, TextButton } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import { useTheme } from '../../theme';
import { admin } from '../AdminProvider';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import { Body, NoticeText, Page, useAction } from '../ui';

const t = strings.issued;

/** 발급한 활성화 키 QR. 화면에 띄운 QR을 신청자가 바로 스캔해도 됩니다. */
export function IssuedScreen({
  navigation,
  route,
}: AdminScreenProps<'Issued'>) {
  const { issued } = route.params;
  const { spacing } = useTheme();
  const { busy, run, noticeAt } = useAction<'send' | 'copy'>();
  const [fallbackOpen, setFallbackOpen] = useState(false);
  return (
    <Page header={<TopBar title={t.title} showSearch={false} />}>
      <Body>{t.saved}</Body>
      {issued.backupFailed ? (
        <NoticeText notice={{ text: strings.backup.failed, error: true }} />
      ) : null}
      <Image
        source={{ uri: issued.imageUri }}
        style={styles.image}
        resizeMode="contain"
        accessibilityLabel={t.image(issued.name, issued.deviceNumber)}
        accessibilityIgnoresInvertColors
      />
      <View style={{ gap: spacing.sm }}>
        <Button
          primary
          label={t.send}
          disabled={busy}
          onPress={() =>
            run('send', () => admin().shareFile(issued.imageUri, 'image/png'))
          }
        />
        {noticeAt('send')}
        <Button label={t.home} onPress={() => navigation.popToTop()} />
      </View>
      <View style={{ gap: spacing.md }}>
        <TextButton
          label={t.fallback}
          expanded={fallbackOpen}
          onPress={() => setFallbackOpen(o => !o)}
        />
        {fallbackOpen ? (
          <>
            <Button
              label={t.copyCode}
              disabled={busy}
              onPress={() =>
                run('copy', async () => {
                  await admin().copyText(issued.code);
                  return t.codeCopied;
                })
              }
            />
            {noticeAt('copy')}
          </>
        ) : null}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  /** 활성화 키 QR 이미지의 비율 (QrCard.kt, 1080 x 1498) */
  image: { width: '100%', aspectRatio: 1080 / 1498 },
});
