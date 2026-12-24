// 앱 진입 파일. 화면 없이 깨어났을 때(알림이 뜰 때)도 불리므로, 백그라운드 처리는 화면보다 먼저 여기서 등록한다.
// @expo/metro-runtime은 다른 것보다 먼저 읽어야 한다(expo-router 진입 파일과 같다).
import '@expo/metro-runtime';
import { registerStatusBackgroundEvent } from './src/features/statusNotification/backgroundEvent';

import 'expo-router/entry';

registerStatusBackgroundEvent();
