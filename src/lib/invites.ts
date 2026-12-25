import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { APP_NAME } from '../config';

// An invite link can be opened before the person has an account, so the token
// is kept on the device until they are signed in.
const KEY = 'pending-invite';

export const savePendingInvite = (token: string) => AsyncStorage.setItem(KEY, token);
export const readPendingInvite = () => AsyncStorage.getItem(KEY);
export const clearPendingInvite = () => AsyncStorage.removeItem(KEY);

export function inviteLink(token: string): string {
  const web = Platform.OS === 'web' ? window.location.origin : process.env.EXPO_PUBLIC_WEB_URL;
  return web ? `${web.replace(/\/$/, '')}/join?token=${token}` : Linking.createURL('/join', { queryParams: { token } });
}

export function inviteMessage(familyName: string, email: string, token: string): string {
  return `Join "${familyName}" on ${APP_NAME}, our shared weekly grocery list. Sign up with ${email} using this link: ${inviteLink(token)}`;
}
