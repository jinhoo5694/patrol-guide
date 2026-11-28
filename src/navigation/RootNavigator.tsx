import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type Theme as NavTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMemo, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../components/Icon';
import { appConfig, type TabKey } from '../config/app.config';
import { CategoryListScreen } from '../screens/CategoryListScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { SituationDetailScreen } from '../screens/SituationDetailScreen';
import { SituationListScreen } from '../screens/SituationListScreen';
import { UpdateDetailScreen } from '../screens/UpdateDetailScreen';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

/** 2차에 만들 탭 화면 자리 */
const SearchPlaceholder = () => <PlaceholderScreen title={ko.tabs.search} />;
const NewsPlaceholder = () => <PlaceholderScreen title={ko.tabs.news} />;
const FavoritesPlaceholder = () => (
  <PlaceholderScreen title={ko.tabs.favorites} />
);
const SettingsPlaceholder = () => (
  <PlaceholderScreen title={ko.tabs.settings} />
);

const tabs: Record<
  TabKey,
  {
    name: keyof TabParamList;
    label: string;
    icon: IconName;
    component: ComponentType;
  }
> = {
  home: {
    name: 'Home',
    label: ko.tabs.home,
    icon: 'home',
    component: HomeScreen,
  },
  search: {
    name: 'Search',
    label: ko.tabs.search,
    icon: 'search',
    component: SearchPlaceholder,
  },
  news: {
    name: 'News',
    label: ko.tabs.news,
    icon: 'news',
    component: NewsPlaceholder,
  },
  favorites: {
    name: 'Favorites',
    label: ko.tabs.favorites,
    icon: 'star',
    component: FavoritesPlaceholder,
  },
  settings: {
    name: 'Settings',
    label: ko.tabs.settings,
    icon: 'settings',
    component: SettingsPlaceholder,
  },
};

/** 탭 아이콘 (화면을 그릴 때마다 새 부품이 생기지 않도록 미리 만들어 둠) */
const tabIcons = Object.fromEntries(
  (Object.keys(tabs) as TabKey[]).map(key => [
    key,
    ({ color, size }: { color: string; size: number }) => (
      <Icon name={tabs[key].icon} color={color} size={size} />
    ),
  ]),
) as Record<TabKey, (p: { color: string; size: number }) => ReactNode>;

/** 탭 이름. 글자 크기를 최대로 키워도 탭 막대 안에 들어가도록 1.2배까지만 키웁니다 (아이콘이 함께 있음). */
const tabLabels = Object.fromEntries(
  (Object.keys(tabs) as TabKey[]).map(key => [
    key,
    ({ color }: { color: string }) => (
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={[styles.tabLabel, { color }]}
      >
        {tabs[key].label}
      </Text>
    ),
  ]),
) as Record<TabKey, (p: { color: string }) => ReactNode>;

function TabNavigator() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          // 한글은 줄 높이가 커서 기본 높이(49dp)에서 글자 아래가 잘립니다.
          height: 68 + insets.bottom,
          paddingTop: 6,
        },
      }}
    >
      {appConfig.tabs.map(key => {
        const t = tabs[key];
        return (
          <Tab.Screen
            key={key}
            name={t.name}
            component={t.component}
            options={{
              tabBarLabel: tabLabels[key],
              tabBarAccessibilityLabel: ko.a11y.tab(t.label),
              tabBarIcon: tabIcons[key],
            }}
          />
        );
      })}
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const theme = useTheme();
  const navTheme: NavTheme = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        notification: theme.colors.danger,
      },
    };
  }, [theme]);

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        <Stack.Screen name="CategoryList" component={CategoryListScreen} />
        <Stack.Screen name="SituationList" component={SituationListScreen} />
        <Stack.Screen
          name="SituationDetail"
          component={SituationDetailScreen}
        />
        <Stack.Screen name="UpdateDetail" component={UpdateDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabLabel: { fontSize: 12, lineHeight: 17, fontWeight: '600' },
});
