import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { TrackKey } from '../content/types';

export type TabParamList = {
  Home: undefined;
  Compare: undefined;
  Calculator: undefined;
  Rights: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  /** 분야가 여러 개일 때 분야 홈 */
  Domain: { domainId: string };
  Crime: { crimeId: string; tab?: TrackKey };
  Form: { formId: string };
  AllForms: undefined;
  Search: undefined;
  Settings: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
