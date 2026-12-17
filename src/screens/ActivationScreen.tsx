import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LockReason } from '../activation/ActivationProvider';
import { activationError, errorCode } from '../activation/errors';
import { useSplash } from '../app/splash';
import { keepAll } from '../components/keepAll';
import { Button, Field, Steps, TextButton } from '../components/krds/Form';
import PatrolActivation, {
  type ActivationInfo,
} from '../specs/NativePatrolActivation';
import { useActivationProgress } from '../storage/storage';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

const emblem = require('../../assets/brand/police-emblem.png');

const t = ko.activation;

/** 안내 한 줄과 그것을 보여 줄 자리 */
type Notice = {
  at: 'top' | 'request' | 'copyCode' | 'key' | 'again' | 'submitCode';
  text: string;
  error?: boolean;
};

/**
 * 잠금 화면 (docs/07-activation.md 5장). 한 화면에서 두 단계를 오갑니다.
 *   1단계 사용 신청: 소속, 계급·성명을 넣고 사용 신청 QR을 저장
 *   2단계 활성화 키 입력: 관리자에게 받은 활성화 키 QR을 불러오거나 스캔
 * 만료됐거나 시계가 맞지 않으면 단계 대신 안내만 보여 줍니다.
 */
export function ActivationScreen({
  reason,
  onActivated,
}: {
  reason: LockReason;
  /** 활성화에 성공한 뒤 한 번 부릅니다 */
  onActivated: () => Promise<void>;
}) {
  const { colors, typography, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const splash = useSplash();
  const scroll = useRef<ScrollViewInstance>(null);
  const { progress, update } = useActivationProgress();
  const { step, dept, name, sentAs } = progress;
  const [info, setInfo] = useState<ActivationInfo | null>(null);
  const [code, setCode] = useState('');
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const blocked = reason === 'NOT_ACTIVATED' ? null : t.blocked[reason];

  useEffect(() => {
    PatrolActivation?.getInfo().then(setInfo, () =>
      setNotice({ at: 'top', text: t.infoFailed, error: true }),
    );
  }, []);

  /** 입력을 고치면 앞서 띄운 안내는 지웁니다 */
  const edit = (patch: { dept?: string; name?: string }) => {
    update(patch);
    setNotice(null);
  };

  const goTo = (next: 1 | 2, nextNotice: Notice | null = null) => {
    Keyboard.dismiss();
    update({ step: next });
    setFallbackOpen(false);
    setNotice(nextNotice);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  /** 신청을 만드는 동작(QR 저장, 코드 복사)의 공통 처리. 실패하면 누른 버튼 아래에 알립니다. */
  const run = async (
    at: Notice['at'],
    failed: string,
    action: (module: NonNullable<typeof PatrolActivation>) => Promise<unknown>,
    onDone: () => void,
  ) => {
    if (!name.trim()) {
      setNotice({ at, text: t.nameRequired, error: true });
      return;
    }
    if (!PatrolActivation || busy) {
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await action(PatrolActivation);
      onDone();
    } catch (e) {
      const invalid = errorCode(e) === 'INVALID_INPUT';
      setNotice({ at, text: invalid ? t.invalidInput : failed, error: true });
    } finally {
      setBusy(false);
    }
  };

  const saveRequest = () =>
    run(
      'request',
      t.requestFailed,
      m => m.saveRequestImage(dept, name),
      () => {
        update({ sentAs: 'qr' });
        goTo(2, { at: 'top', text: t.requestSaved });
      },
    );
  const saveRequestAgain = () =>
    run(
      'again',
      t.requestFailed,
      m => m.saveRequestImage(dept, name),
      () => {
        update({ sentAs: 'qr' });
        setNotice({ at: 'again', text: t.requestSaved });
      },
    );
  const copyRequest = () =>
    run(
      'copyCode',
      t.codeCopyFailed,
      async m => m.copyText(await m.getRequestText(dept, name)),
      () => {
        update({ sentAs: 'code' });
        goTo(2, { at: 'top', text: t.codeCopied });
      },
    );

  /** 활성화 키를 넣는 동작의 공통 처리. 성공하면 앱이 열립니다. */
  const activate = async (
    at: 'key' | 'submitCode',
    /** 사진이나 카메라 화면을 그냥 닫았으면 false */
    action: (
      module: NonNullable<typeof PatrolActivation>,
    ) => Promise<boolean | void>,
  ) => {
    if (!PatrolActivation || busy) {
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setNotice(null);
    try {
      if ((await action(PatrolActivation)) !== false) {
        await onActivated();
      }
    } catch (e) {
      const from = at === 'key' ? 'qr' : 'code';
      setNotice({ at, text: activationError(e, from), error: true });
    } finally {
      setBusy(false);
    }
  };
  const submitCode = () => {
    if (!code.trim()) {
      setNotice({ at: 'submitCode', text: t.codeRequired, error: true });
      return;
    }
    activate('submitCode', m => m.activateWithCode(code));
  };

  const noticeAt = (at: Notice['at']) =>
    notice?.at === at ? (
      <Text
        accessibilityLiveRegion="polite"
        // 맨 아래 버튼의 안내는 화면 밖에 생길 수 있어 보이도록 내립니다
        onLayout={
          at === 'submitCode' || at === 'copyCode'
            ? () => scroll.current?.scrollToEnd({ animated: true })
            : undefined
        }
        style={[
          typography.bodySmall,
          { color: notice.error ? colors.danger : colors.text },
        ]}
      >
        {keepAll(notice.text)}
      </Text>
    ) : null;

  return (
    <Screen>
      {/* 스크롤한 내용이 상태바와 겹치지 않게 위쪽 여백은 바깥에 둡니다 */}
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.flex, { paddingTop: insets.top }]}
      >
        <ScrollView
          ref={scroll}
          onLayout={splash.hide}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: spacing.xxl,
              paddingBottom: insets.bottom + spacing.lg,
              paddingHorizontal: spacing.lg,
              gap: spacing.xl,
            },
          ]}
        >
          <View style={[styles.center, { gap: spacing.sm }]}>
            <Image
              source={emblem}
              style={styles.emblem}
              accessibilityIgnoresInvertColors
            />
            <Text
              accessibilityRole="header"
              style={[
                typography.headline,
                styles.centerText,
                { color: colors.text },
              ]}
            >
              {keepAll(t.appTitle)}
            </Text>
            <Text
              accessibilityLiveRegion={blocked ? 'polite' : 'none'}
              style={[
                blocked ? typography.body : typography.bodySmall,
                styles.centerText,
                { color: blocked ? colors.text : colors.textSecondary },
              ]}
            >
              {keepAll(blocked ?? t.guide)}
            </Text>
          </View>

          {blocked ? null : (
            <Steps labels={[t.stepRequest, t.stepKey]} current={step} />
          )}

          <View
            style={[
              styles.row,
              styles.device,
              {
                borderColor: colors.border,
                paddingVertical: spacing.md,
                gap: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                typography.body,
                styles.flex,
                { color: colors.textSecondary },
              ]}
            >
              {t.deviceNumber}
            </Text>
            <Text
              selectable
              style={[
                typography.headline,
                styles.deviceNumber,
                { color: colors.text },
              ]}
            >
              {info?.deviceNumber ?? ''}
            </Text>
          </View>

          {blocked || step === 1 ? noticeAt('top') : null}

          {blocked ? null : step === 1 ? (
            <>
              <View style={{ gap: spacing.lg }}>
                <Field
                  label={t.dept}
                  placeholder={t.deptExample}
                  value={dept}
                  onChangeText={text => edit({ dept: text })}
                />
                <Field
                  label={t.name}
                  placeholder={t.nameExample}
                  value={name}
                  onChangeText={text => edit({ name: text })}
                />
              </View>
              <View style={{ gap: spacing.sm }}>
                <Button
                  primary
                  label={t.saveRequest}
                  disabled={busy}
                  onPress={saveRequest}
                />
                {noticeAt('request')}
              </View>
            </>
          ) : (
            <>
              <View style={{ gap: spacing.sm }}>
                {noticeAt('top')}
                <Text style={[typography.body, { color: colors.text }]}>
                  {keepAll(sentAs === 'code' ? t.keyGuideForCode : t.keyGuide)}
                </Text>
              </View>
              <View style={{ gap: spacing.sm }}>
                <Button
                  primary
                  label={t.loadApproval}
                  disabled={busy}
                  onPress={() => activate('key', m => m.activateFromGallery())}
                />
                <Button
                  label={t.scanApproval}
                  disabled={busy}
                  onPress={() => activate('key', m => m.activateFromCamera())}
                />
                {noticeAt('key')}
              </View>
              <View style={{ gap: spacing.sm }}>
                <View
                  style={[
                    styles.row,
                    styles.wrap,
                    styles.centerRow,
                    { columnGap: spacing.xl },
                  ]}
                >
                  <TextButton
                    label={t.saveRequestAgain}
                    disabled={busy}
                    onPress={saveRequestAgain}
                  />
                  <TextButton
                    label={t.editRequest}
                    disabled={busy}
                    onPress={() => goTo(1)}
                  />
                </View>
                {noticeAt('again')}
              </View>
            </>
          )}

          {blocked ? null : (
            <View style={{ gap: spacing.md }}>
              <TextButton
                label={t.fallback}
                expanded={fallbackOpen}
                onPress={() => setFallbackOpen(o => !o)}
              />
              {fallbackOpen && step === 1 ? (
                <>
                  <Button
                    label={t.copyRequestCode}
                    disabled={busy}
                    onPress={copyRequest}
                  />
                  {noticeAt('copyCode')}
                </>
              ) : null}
              {fallbackOpen && step === 2 ? (
                <>
                  <Field
                    multiline
                    label={t.approvalCode}
                    placeholder={t.approvalCodeHint}
                    value={code}
                    onChangeText={setCode}
                  />
                  <Button
                    label={t.submitApprovalCode}
                    disabled={busy}
                    onPress={submitCode}
                  />
                  {noticeAt('submitCode')}
                </>
              ) : null}
            </View>
          )}

          <View style={styles.bottom}>
            <Text
              style={[
                typography.caption,
                styles.centerText,
                { color: colors.textSecondary },
              ]}
            >
              {info ? t.period(info.quarterLabel, info.lastDay) : ''}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerRow: { justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  /** 경찰 독수리 마크 (가로:세로 약 1.6:1) */
  emblem: { width: 72, height: 45 },
  device: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  deviceNumber: { fontVariant: ['tabular-nums'], letterSpacing: 1 },
  /** 남는 자리를 채워 맨 아래에 붙입니다 */
  bottom: { flexGrow: 1, justifyContent: 'flex-end' },
});
