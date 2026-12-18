import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { ArrowRight, Sparkles, UserRound } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { AuthCanvas } from '../../components/AuthCanvas';
import { useAuth } from '../../context/AuthContext';
import { compact } from '../../lib/validate';
import { useForm } from '../../lib/useForm';
import type { AuthStackParamList } from '../../navigation/types';
import { isDemoMode } from '../../services';
import { errorMessage } from '../../services/errors';
import { colors } from '../../theme/colors';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

function userIdIssue(userId: string) {
  const value = String(userId || '').trim();
  if (!value) return 'User ID is required';
  if (!/^[A-Za-z0-9]{3,20}$/.test(value)) return 'Enter your user ID (letters and numbers)';
  return null;
}

export function LoginScreen({ navigation, route }: Props) {
  const { login, demoLogin } = useAuth();
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<unknown>(null);
  const userIdRef = useRef<{ focus: () => void } | null>(null);
  const passwordRef = useRef<{ focus: () => void } | null>(null);

  const form = useForm(
    { userId: route.params?.userId || '', password: '' },
    v => compact({
      userId: userIdIssue(v.userId),
      password: v.password ? null : 'Password is required',
    }),
  );

  const onSubmit = form.handleSubmit(async v => {
    await login({ userId: v.userId.trim(), password: v.password });
  });

  async function pressSignIn() {
    const first = await onSubmit();
    if (first === 'userId') userIdRef.current?.focus();
    if (first === 'password') passwordRef.current?.focus();
  }

  async function onDemo(kind: 'active' | 'fresh') {
    setDemoLoading(kind);
    setDemoError(null);
    try {
      await demoLogin(kind);
    } catch (error) {
      setDemoError(error);
      setDemoLoading(null);
    }
  }

  const err = form.serverError;
  const verifyEmail = err?.fields?.email || '';

  return (
    <AuthCanvas>
      <AppText weight="bold" style={styles.title}>Welcome back</AppText>
      <AppText style={styles.lede}>
        New here?{' '}
        <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Register')}>
          Create an account
        </AppText>
      </AppText>

      {route.params?.reset && (
        <Alert tone="success">Your password was reset. Sign in with your new password.</Alert>
      )}
      {err && err.code === 'EMAIL_NOT_VERIFIED' && (
        <Alert tone="warning" title="Email not verified">
          <AppText style={styles.alertCopy}>
            Please verify your email first.{' '}
            <AppText
              weight="semibold"
              style={styles.link}
              onPress={() => navigation.navigate('VerifyEmail', verifyEmail ? { email: verifyEmail } : undefined)}>
              Verify now
            </AppText>
          </AppText>
        </Alert>
      )}
      {err && err.code === 'USE_ADMIN_LOGIN' && (
        <Alert tone="warning" title="Staff account">
          Admins and operators sign in with email on the admin app, not here with a user ID.
        </Alert>
      )}
      {err && err.code === 'ACCOUNT_DISABLED' && (
        <Alert tone="warning" title="Account disabled">This account is disabled. Contact support.</Alert>
      )}
      {err && !['EMAIL_NOT_VERIFIED', 'USE_ADMIN_LOGIN', 'ACCOUNT_DISABLED'].includes(err.code) && (
        <Alert tone="danger">{errorMessage(err)}</Alert>
      )}

      <View style={styles.form}>
        <TextField
          ref={userIdRef}
          label="User ID" 
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          required
          {...form.bind('userId')}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          required
          {...form.bind('password')}
        />
        <Pressable onPress={() => navigation.navigate('ForgotPassword')} style={styles.forgot} hitSlop={6}>
          <AppText weight="semibold" style={styles.link}>Forgot password?</AppText>
        </Pressable>
        <Button size="lg" block loading={form.submitting} onPress={pressSignIn}>Sign in</Button>
      </View>

      {isDemoMode && (
        <View>
          <View style={styles.divider}>
            <View style={styles.line} />
            <AppText style={styles.dividerText}>or explore the demo</AppText>
            <View style={styles.line} />
          </View>
          {!!demoError && <Alert tone="danger">{errorMessage(demoError)}</Alert>}
          <DemoTile
            kind="active"
            title="Demo member (active, with team)"
            body="Investments, earnings, team tree and wallet history"
            icon={<Sparkles size={18} color={colors.toneVioletFg} />}
            tone="violet"
            loading={demoLoading === 'active'}
            disabled={Boolean(demoLoading)}
            onPress={() => onDemo('active')}
          />
          <View style={styles.tileGap} />
          <DemoTile
            kind="fresh"
            title="Demo member (new account)"
            body="A fresh account with nothing set up yet"
            icon={<UserRound size={18} color={colors.toneBlueFg} />}
            tone="blue"
            loading={demoLoading === 'fresh'}
            disabled={Boolean(demoLoading)}
            onPress={() => onDemo('fresh')}
          />
          <AppText style={styles.demoHint}>Demo user IDs: ALEX100 / SAM200, password Demo@1234</AppText>
        </View>
      )}
    </AuthCanvas>
  );
}

function DemoTile({
  title,
  body,
  icon,
  tone,
  loading,
  disabled,
  onPress,
}: {
  kind: string;
  title: string;
  body: string;
  icon: ReactNode;
  tone: 'violet' | 'blue';
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.tile, pressed && styles.tilePressed, disabled && styles.tileDisabled]}>
      <View style={[styles.iconTile, tone === 'violet' ? styles.toneViolet : styles.toneBlue]}>{icon}</View>
      <View style={styles.tileCopy}>
        <AppText weight="semibold" style={styles.tileTitle}>{title}</AppText>
        <AppText style={styles.tileBody}>{body}</AppText>
      </View>
      {loading ? <ActivityIndicator color={colors.muted} /> : <ArrowRight size={16} color={colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, letterSpacing: -0.6, color: colors.heading, marginBottom: 6 },
  lede: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 16 },
  link: { color: colors.primary, fontSize: 15 },
  alertCopy: { color: colors.warningText, fontSize: 14, lineHeight: 20 },
  form: { gap: 18, marginTop: 4 },
  forgot: { alignSelf: 'flex-end', marginTop: -6 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, marginBottom: 14 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  dividerText: { color: colors.subtle, fontSize: 12.5 },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  tilePressed: { borderColor: '#c7d2fe', backgroundColor: '#fafbff' },
  tileDisabled: { opacity: 0.6 },
  tileGap: { height: 12 },
  iconTile: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  toneViolet: { backgroundColor: colors.toneVioletBg },
  toneBlue: { backgroundColor: colors.toneBlueBg },
  tileCopy: { flex: 1 },
  tileTitle: { fontSize: 13.5, color: colors.heading },
  tileBody: { fontSize: 12, color: colors.muted, marginTop: 2 },
  demoHint: { fontSize: 12, color: colors.muted, marginTop: 12 },
});
