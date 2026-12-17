import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SplashProvider } from '../app/splash';
import { ThemeProvider, useTheme } from '../theme';
import { AdminProvider, useAdmin } from './AdminProvider';
import type { AdminStackParamList } from './navigation';
import { BackupRestoreScreen } from './screens/BackupRestoreScreen';
import { ChangePasswordScreen } from './screens/ChangePasswordScreen';
import { EntryScreen } from './screens/EntryScreen';
import { ExportScreen } from './screens/ExportScreen';
import { HomeScreen } from './screens/HomeScreen';
import { IssuedScreen } from './screens/IssuedScreen';
import { IssueScreen } from './screens/IssueScreen';
import { KeyFileScreen } from './screens/KeyFileScreen';
import { LedgerScreen } from './screens/LedgerScreen';
import { ManageScreen } from './screens/ManageScreen';
import { ReissueScreen } from './screens/ReissueScreen';
import {
  CreatePasswordScreen,
  SetupBackupScreen,
  SetupKeyScreen,
  UnlockScreen,
} from './screens/StartScreens';

const Stack = createNativeStackNavigator<AdminStackParamList>();

/** 관리자 앱 "매뉴얼 키발급기" (docs/07-activation.md 6장) */
export function AdminApp() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SplashProvider>
          <StatusBar barStyle="dark-content" />
          <AdminProvider>
            <Gate />
          </AdminProvider>
        </SplashProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * 비밀번호, 키 파일, 백업 폴더가 모두 준비된 뒤에만 발급 화면을 엽니다.
 * 잠기면 발급 화면을 통째로 걷어 내므로 보던 내용이 남지 않습니다.
 */
function Gate() {
  const { state } = useAdmin();
  if (!state) {
    return null;
  }
  if (state.phase === 'NEW') {
    return <CreatePasswordScreen />;
  }
  if (state.phase !== 'OPEN') {
    return <UnlockScreen />;
  }
  if (!state.hasKey) {
    return <SetupKeyScreen />;
  }
  if (!state.backupFolder) {
    return <SetupBackupScreen />;
  }
  return <Navigator />;
}

function Navigator() {
  const { colors } = useTheme();
  return (
    <NavigationContainer
      theme={{
        ...DefaultTheme,
        colors: { ...DefaultTheme.colors, background: colors.background },
      }}
    >
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Issue" component={IssueScreen} />
        <Stack.Screen name="Issued" component={IssuedScreen} />
        <Stack.Screen name="Reissue" component={ReissueScreen} />
        <Stack.Screen name="Ledger" component={LedgerScreen} />
        <Stack.Screen name="Entry" component={EntryScreen} />
        <Stack.Screen name="Export" component={ExportScreen} />
        <Stack.Screen name="Manage" component={ManageScreen} />
        <Stack.Screen name="KeyFile" component={KeyFileScreen} />
        <Stack.Screen name="BackupRestore" component={BackupRestoreScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
