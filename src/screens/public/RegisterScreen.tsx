import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthCanvas } from '../../components/AuthCanvas';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { TextField } from '../../components/ui/TextField';
import { compact, emailIssue, passwordIssue } from '../../lib/validate';
import { useForm } from '../../lib/useForm';
import type { AuthStackParamList } from '../../navigation/types';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { DefaultSponsor } from '../../services/http';
import { colors } from '../../theme/colors';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

type RegisterValues = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  referralCode: string;
  acceptTerms: boolean;
};

function validate(v: RegisterValues) {
  return compact({
    name: !v.name.trim() ? 'Full name is required' : v.name.trim().length < 2 ? 'Enter your full name' : null,
    email: emailIssue(v.email),
    password: passwordIssue(v.password),
    confirmPassword: !v.confirmPassword ? 'Confirm your password' : v.confirmPassword !== v.password ? 'Passwords do not match' : null,
    referralCode: !v.referralCode.trim()
      ? 'Enter your sponsor code'
      : !/^[A-Za-z0-9]{3,20}$/.test(v.referralCode.trim())
        ? 'Referral codes contain letters and numbers only'
        : null,
    acceptTerms: v.acceptTerms ? null : 'You must accept the terms to continue',
  });
}

export function RegisterScreen({ navigation, route }: Props) {
  const refFromUrl = (route.params?.ref || '').trim();
  const form = useForm<RegisterValues>(
    { name: '', email: '', password: '', confirmPassword: '', referralCode: refFromUrl, acceptTerms: false },
    validate,
  );
  const [sponsor, setSponsor] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [defaultSponsor, setDefaultSponsor] = useState<DefaultSponsor | null>(null);
  const { setErrors } = form;

  useEffect(() => {
    let cancel = false;
    api.auth.defaultSponsor().then(res => {
      if (!cancel) setDefaultSponsor(res);
    }).catch(() => {
      if (!cancel) setDefaultSponsor(null);
    });
    return () => { cancel = true; };
  }, []);

  useEffect(() => {
    const code = form.values.referralCode.trim();
    setSponsor(null);
    if (!/^[A-Za-z0-9]{3,20}$/.test(code)) {
      setChecking(false);
      return undefined;
    }
    let cancel = false;
    setChecking(true);
    api.auth.validateReferral(code).then(res => {
      if (cancel) return;
      setSponsor(res.sponsorName);
      setErrors(current => {
        const next = { ...current };
        delete next.referralCode;
        return next;
      });
    }).catch(error => {
      if (cancel) return;
      setErrors(current => ({
        ...current,
        referralCode: error?.code === 'INVALID_REFERRAL' ? 'This sponsor code was not found.' : errorMessage(error),
      }));
    }).finally(() => {
      if (!cancel) setChecking(false);
    });
    return () => { cancel = true; };
  }, [form.values.referralCode, setErrors]);

  const onSubmit = form.handleSubmit(async v => {
    const res = await api.auth.register({
      name: v.name,
      email: v.email,
      password: v.password,
      referralCode: v.referralCode,
      acceptTerms: v.acceptTerms,
    });
    navigation.navigate('VerifyEmail', { email: res.email, userId: res.userId, justRegistered: true });
  });

  async function pressCreate() {
    if (!sponsor) return;
    await onSubmit();
  }

  const companyCode = defaultSponsor?.referralCode;
  const usingCompany = Boolean(
    companyCode && form.values.referralCode.trim().toUpperCase() === String(companyCode).toUpperCase(),
  );
  const err = form.serverError;
  const sponsorHint = checking
    ? 'Checking code…'
    : usingCompany
      ? (defaultSponsor?.note || 'Company sponsor code for members without a personal referral.')
      : 'Enter the code of the member who invited you';

  return (
    <AuthCanvas>
      <AppText weight="bold" style={styles.title}>Create your account</AppText>
      <AppText style={styles.lede}>
        Already a member?{' '}
        <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Login')}>
          Sign in
        </AppText>
      </AppText>

      {err && err.code === 'EMAIL_TAKEN' && (
        <Alert tone="danger" title="Email already registered">
          <AppText style={styles.alertDanger}>
            An account with this email already exists.{' '}
            <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Login')}>Sign in</AppText>
            {' '}or{' '}
            <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('ForgotPassword')}>reset your password</AppText>
            .
          </AppText>
        </Alert>
      )}
      {err && err.code === 'INVALID_REFERRAL' && (
        <Alert tone="danger" title="Invalid sponsor code">
          {`That sponsor code does not exist. Enter the code of the member who invited you${companyCode ? `, or use ${companyCode}` : ''}.`}
        </Alert>
      )}
      {err && !['EMAIL_TAKEN', 'INVALID_REFERRAL', 'VALIDATION_ERROR'].includes(err.code) && (
        <Alert tone="danger">{errorMessage(err)}</Alert>
      )}

      <View style={styles.form}>
        <TextField
          label="Sponsor code"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          required
          hint={sponsorHint}
          {...form.bind('referralCode')}
        />
        {!!sponsor && !form.errors.referralCode && (
          <View style={styles.sponsor} accessibilityRole="text">
            <CheckCircle2 size={16} color={colors.success} />
            <AppText weight="medium" style={styles.sponsorText}>Sponsor: {sponsor}</AppText>
          </View>
        )}
        {!!sponsor && (
          <>
            <TextField label="Full name" autoComplete="name" textContentType="name" required {...form.bind('name')} />
            <TextField
              label="Email"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              required
              {...form.bind('email')}
            />
            <TextField
              label="Password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password-new"
              textContentType="newPassword"
              required
              hint="At least 8 characters with a letter and a number"
              {...form.bind('password')}
            />
            <TextField
              label="Confirm password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password-new"
              textContentType="newPassword"
              required
              {...form.bind('confirmPassword')}
            />
            <Checkbox
              checked={form.values.acceptTerms}
              error={form.errors.acceptTerms}
              onChange={next => form.setField('acceptTerms', next)}
              label={
                <AppText style={styles.checkLabel}>
                  <AppText style={styles.checkLabel} onPress={() => form.setField('acceptTerms', !form.values.acceptTerms)}>I agree to the </AppText>
                  <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Terms')}>Terms</AppText>
                  <AppText style={styles.checkLabel} onPress={() => form.setField('acceptTerms', !form.values.acceptTerms)}> and </AppText>
                  <AppText weight="semibold" style={styles.link} onPress={() => navigation.navigate('Privacy')}>Privacy Policy</AppText>
                </AppText>
              }
            />
            <Button size="lg" block loading={form.submitting} onPress={pressCreate}>Create account</Button>
          </>
        )}
      </View>
    </AuthCanvas>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, letterSpacing: -0.5, color: colors.heading, marginBottom: 6 },
  lede: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 16 },
  link: { color: colors.primary, fontSize: 15 },
  alertDanger: { color: colors.dangerText, fontSize: 14, lineHeight: 20 },
  form: { gap: 18, marginTop: 4 },
  sponsor: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -8 },
  sponsorText: { color: colors.success, fontSize: 13.5 },
  checkLabel: { color: colors.text, fontSize: 14.5, lineHeight: 21 },
});
