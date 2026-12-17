/**
 * 관리자 앱 "매뉴얼 키발급기"의 시작 파일. 일반용 앱은 index.js 입니다.
 *
 * @format
 */

import { AppRegistry } from 'react-native';
import { AdminApp } from './src/admin/AdminApp';

AppRegistry.registerComponent('PatrolGuideAdmin', () => AdminApp);
