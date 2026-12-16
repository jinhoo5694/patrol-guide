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
import { ActivationScreen } from '../screens/ActivationScreen';
import { AllFormsScreen } from '../screens/AllFormsScreen';
import { AmendmentScreen } from '../screens/AmendmentScreen';
import { CompareScreen } from '../screens/CompareScreen';
import { CrimeScreen } from '../screens/CrimeScreen';
import { DomainScreen } from '../screens/DomainScreen';
import { FormScreen } from '../screens/FormScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ShelterScreen } from '../screens/ShelterScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TypeDocsScreen } from '../screens/TypeDocsScreen';
import { ko } from '../strings/ko';
import { fonts, useTheme } from '../theme';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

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
  compare: {
    name: 'Compare',
    label: ko.tabs.compare,
    icon: 'table',
    component: CompareScreen,
  },
  shelter: {
    name: 'Shelter',
    label: ko.tabs.shelter,
    icon: 'bookmark',
    component: ShelterScreen,
  },
  typedocs: {
    name: 'TypeDocs',
    label: ko.tabs.typedocs,
    icon: 'document',
    component: TypeDocsScreen,
  },
  settings: {
    name: 'Settings',
    label: ko.tabs.settings,
    icon: 'settings',
    component: SettingsScreen,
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
        <Stack.Screen name="Domain" component={DomainScreen} />
        <Stack.Screen name="Crime" component={CrimeScreen} />
        <Stack.Screen name="Amendment" component={AmendmentScreen} />
        <Stack.Screen name="Form" component={FormScreen} />
        <Stack.Screen name="AllForms" component={AllFormsScreen} />
        <Stack.Screen name="Search" component={SearchScreen} />
        {__DEV__ ? (
          <Stack.Screen name="Activation" component={ActivationScreen} />
        ) : null}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  // KRDS label-xsmall 13, Pretendard GOV Medium
  tabLabel: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
});
