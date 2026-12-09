import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthCanvas } from '../../components/AuthCanvas';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { compact, emailIssue, passwordIssue } from '../../lib/validate';
import { useForm } from '../../lib/useForm';
import type { AuthStackParamList } from '../../navigation/types';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import { colors } from '../../theme/colors';

type ForgotProps = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;
type ResetProps = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

function identifierIssue(value: string) {
  const v = String(value || '').trim();
  if (!v) return 'Enter your user ID or email';
  if (v.includes('@')) return emailIssue(v);
  if (!/^[A-Za-z0-9]{3,20}$/.test(v)) return 'Enter a valid user ID or email';
  return null;
}

function forgotBody(identifier: string) {
  const v = String(identifier || '').trim();
  return v.includes('@') ? { email: v.toLowerCase() } : { userId: v };
}

type ResetTarget = { userId?: string; email?: string; maskedEmail?: string; identifier?: string };

export function ForgotPasswordScreen({ navigation }: ForgotProps) {
  const [result, setResult] = useState<ResetTarget | null>(null);
  const form = useForm({ identifier: '' }, v => compact({ identifier: identifierIssue(v.identifier) }));

  const onSubmit = form.handleSubmit(async v => {
    const body = forgotBody(v.identifier);
    const res = await api.auth.forgotPassword(body);
    setResult({ ...res, ...body, identifier: v.identifier.trim() });
  });

  function goReset() {
    if (!result) return;
    navigation.navigate('ResetPassword', result.userId ? { userId: result.userId } : { email: result.email });
  }

  return (
    <AuthCanvas>
      <AppText weight="bold" style={styles.title}>Forgot password</AppText>
      {result ? (
        <View style={styles.stack}>
          <Alert tone="success" title="Check your email">
            <AppText style={styles.successCopy}>
              We sent a 6-digit reset code to <AppText weight="bold" style={styles.successCopy}>{result.maskedEmail}</AppText>.
            </AppText>
          </Alert>
          <Button size="lg" block onPress={goReset}>Enter code and new password</Button>
          <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Login')}>Back to sign in</AppText>
        </View>
      ) : (
        <>
          <AppText style={styles.lede}>Enter the user ID you sign in with, or your account email. We will send a 6-digit code.</AppText>
          {form.serverError && <Alert tone="danger">{errorMessage(form.serverError)}</Alert>}
          <View style={styles.form}>
            <TextField
              label="User ID or email"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              required
              {...form.bind('identifier')}
            />
            <Button size="lg" block loading={form.submitting} onPress={onSubmit}>Send reset code</Button>
          </View>
          <AppText weight="semibold" style={styles.backLink} onPress={() => navigation.navigate('Login')}>Back to sign in</AppText>
        </>
      )}
    </AuthCanvas>
  );
}

export function ResetPasswordScreen({ navigation, route }: ResetProps) {
  const presetUserId = route.params?.userId || '';
  const presetEmail = route.params?.email || '';
  const hasPreset = Boolean(presetUserId || presetEmail);

  const form = useForm({
    identifier: presetUserId || presetEmail,
    otp: '',
    password: '',
    confirmPassword: '',
  }, v => compact({
    identifier: hasPreset ? null : identifierIssue(v.identifier),
    otp: !/^\d{6}$/.test(String(v.otp || '').trim()) ? 'Enter the 6-digit code' : null,
    password: passwordIssue(v.password),
    confirmPassword: v.confirmPassword !== v.password ? 'Passwords do not match' : null,
  }));

  const onSubmit = form.handleSubmit(async v => {
    const id = hasPreset
      ? (presetUserId ? { userId: presetUserId } : { email: presetEmail })
      : forgotBody(v.identifier);
    await api.auth.resetPassword({
      ...id,
      otp: String(v.otp).trim(),
      password: v.password,
      confirmPassword: v.confirmPassword,
    });
    navigation.replace('Login', { reset: true });
  });

  const err = form.serverError;

  return (
    <AuthCanvas>
      <AppText weight="bold" style={styles.title}>Set a new password</AppText>
      <AppText style={styles.lede}>Enter the 6-digit code from your email, then choose a new password.</AppText>
      {err && (
        <Alert tone="danger">
          <AppText style={styles.dangerCopy}>
            {errorMessage(err)}
            {err.code === 'INVALID_CODE' && (
              <>
                {' '}
                <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('ForgotPassword')}>Request a new code</AppText>
              </>
            )}
          </AppText>
        </Alert>
      )}
      <View style={styles.form}>
        {!hasPreset && (
          <TextField
            label="User ID or email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            required
            {...form.bind('identifier')}
          />
        )}
        {hasPreset && (
          <AppText style={styles.preset}>
            Resetting {presetUserId ? 'user ID ' : 'email '}
            <AppText weight="bold" style={presetUserId ? styles.mono : styles.presetStrong}>
              {presetUserId || presetEmail}
            </AppText>
          </AppText>
        )}
        <TextField
          label="Reset code"
          keyboardType="number-pad"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          maxLength={6}
          required
          {...form.bind('otp')}
        />
        <TextField
          label="New password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          required
          hint="At least 8 characters with a letter and a number"
          {...form.bind('password')}
        />
        <TextField
          label="Confirm new password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          required
          {...form.bind('confirmPassword')}
        />
        <Button size="lg" block loading={form.submitting} onPress={onSubmit}>Reset password</Button>
      </View>
      <AppText style={styles.footer}>
        <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('ForgotPassword')}>Request a new code</AppText>
        <AppText style={styles.dot}> · </AppText>
        <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Login')}>Sign in</AppText>
      </AppText>
    </AuthCanvas>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, letterSpacing: -0.5, color: colors.heading, marginBottom: 6 },
  lede: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  form: { gap: 18, marginTop: 12 },
  stack: { gap: 16, marginTop: 8 },
  link: { color: colors.primary, fontSize: 15 },
  backLink: { color: colors.primary, fontSize: 13.5, marginTop: 16 },
  successCopy: { color: colors.successText, fontSize: 14, lineHeight: 20 },
  dangerCopy: { color: colors.dangerText, fontSize: 14, lineHeight: 20 },
  preset: { color: colors.muted, fontSize: 13.5, lineHeight: 20 },
  presetStrong: { color: colors.heading, fontSize: 13.5 },
  mono: {
    color: colors.heading,
    fontSize: 13.5,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  footer: { marginTop: 16, fontSize: 13.5 },
  dot: { color: colors.muted, fontSize: 13.5 },
});
