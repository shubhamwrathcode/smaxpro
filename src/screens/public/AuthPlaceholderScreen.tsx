import { StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthCanvas } from '../../components/AuthCanvas';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import type { AuthStackParamList } from '../../navigation/types';
import { colors } from '../../theme/colors';

type Props = NativeStackScreenProps<AuthStackParamList, 'VerifyEmail'>;

/** Holds the auth routes the login screen links to, until those pages are built. */
export function AuthPlaceholderScreen({ navigation, route }: Props) {
  const email = route.params?.email;
  const body = email
    ? `We sent a 6-digit code to ${email}. Entering that code comes next.`
    : 'We sent a 6-digit code to your email. Entering that code comes next.';
  return (
    <AuthCanvas>
      <AppText weight="bold" style={styles.title}>Verify your email</AppText>
      <AppText style={styles.body}>{body}</AppText>
      <Button variant="secondary" block onPress={() => navigation.navigate('Login')}>Back to sign in</Button>
    </AuthCanvas>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, letterSpacing: -0.6, color: colors.heading, marginBottom: 8 },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 22 },
});
