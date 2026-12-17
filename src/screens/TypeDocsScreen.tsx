import { ScrollView, Text, useWindowDimensions } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { StatusView } from '../components/StatusView';
import { ZoomImage } from '../components/ZoomImage';
import { useContent, useContentImage } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/**
 * 유형별 서류 그림. 형이 그림만 바꿀 수 있게 이름을 고정했습니다:
 * content/assets/typedocs/typedocs.png
 */
const SHEET = 'assets/typedocs/typedocs.png';

/** 유형별 서류 (하단 탭): 그림 한 장을 축소 / 맞춤 / 확대로 봅니다. */
export function TypeDocsScreen() {
  const { colors, typography, spacing, fonts } = useTheme();
  const { bundle } = useContent();
  const typeDocs = bundle.domains[0]?.typeDocs;
  const { width } = useWindowDimensions();
  const sheet = useContentImage(SHEET);

  if (!typeDocs) {
    return (
      <Screen>
        <AppHeader />
        <StatusView title={ko.status.empty} />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      >
        <Text
          accessibilityRole="header"
          style={[typography.headline, { color: colors.text }]}
        >
          {typeDocs.title}
        </Text>
        {sheet ? (
          <ZoomImage
            source={sheet}
            label={typeDocs.title}
            // 화면 여백 + 테두리 1px 양쪽
            fitWidth={width - spacing.lg * 2 - 2}
            caption={
              typeDocs.caption ? (
                <Text
                  style={[
                    typography.caption,
                    { color: colors.textSecondary, fontFamily: fonts.medium },
                  ]}
                >
                  {typeDocs.caption}
                </Text>
              ) : undefined
            }
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
