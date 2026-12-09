import { useEffect, useState } from 'react';
import { Alert as Confirm, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/format';
import { useForm } from '../../lib/useForm';
import { compact } from '../../lib/validate';
import { useQuery } from '../../lib/useQuery';
import { api, isDemoMode } from '../../services';
import { errorMessage } from '../../services/errors';
import type { MemberUser, NotificationPrefs } from '../../services/http';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';

const PREFS: { key: keyof NotificationPrefs; label: string }[] = [
  { key: 'emailEarnings', label: 'Email me when earnings are credited' },
  { key: 'emailWithdrawals', label: 'Email me about withdrawal status changes' },
  { key: 'emailTeam', label: 'Email me when someone joins my team' },
  { key: 'emailMarketing', label: 'Product news and announcements' },
  { key: 'inAppAll', label: 'Show in-app notifications' },
];

export function SettingsScreen() {
  const { user, setUser, logout } = useAuth();
  if (!user) return null;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <ProfileBanner user={user} />
      <ProfileForm user={user} setUser={setUser} />
      <PreferencesForm />
      {isDemoMode && <DemoCard logout={logout} />}
    </ScrollView>
  );
}

function ProfileBanner({ user }: { user: MemberUser }) {
  const [width, setWidth] = useState(0);
  const initials = (user.name || '?').split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase();
  return (
    <View style={styles.banner}>
      <View style={styles.cover} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={120} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="profile-cover" x1="0" y1="0" x2={width} y2="70">
                <Stop offset="0" stopColor="#eef3ff" />
                <Stop offset="0.6" stopColor="#f6efff" />
                <Stop offset="1" stopColor="#fff1f7" />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={120} fill="url(#profile-cover)" />
          </Svg>
        )}
        <View style={styles.glow} />
      </View>
      <View style={styles.bannerBody}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Svg width={82} height={82} style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="profile-avatar" x1="0" y1="0" x2="82" y2="82">
                  <Stop offset="0" stopColor="#2563eb" />
                  <Stop offset="0.55" stopColor="#4f46e5" />
                  <Stop offset="1" stopColor="#7c3aed" />
                </LinearGradient>
              </Defs>
              <Rect width={82} height={82} rx={21} fill="url(#profile-avatar)" />
            </Svg>
            <AppText weight="extrabold" style={styles.initials}>{initials}</AppText>
          </View>
        </View>
        <AppText weight="bold" style={styles.name}>{user.name}</AppText>
        <AppText style={styles.email}>{user.email}</AppText>
        <View style={styles.badges}>
          <View style={styles.badgeCode}><AppText weight="semibold" style={styles.badgeCodeText}>Code {user.referralCode}</AppText></View>
          <View style={styles.badgeOk}><AppText weight="semibold" style={styles.badgeOkText}>Email verified</AppText></View>
          <View style={styles.badgeSince}><AppText weight="semibold" style={styles.badgeSinceText}>Since {formatDate(user.joinedAt)}</AppText></View>
        </View>
      </View>
    </View>
  );
}

function ProfileForm({ user, setUser }: { user: MemberUser; setUser: (next: MemberUser) => void }) {
  const [saved, setSaved] = useState(false);
  const form = useForm({ name: user.name || '', phone: user.phone || '' }, v => compact({
    name: v.name.trim().length < 2 ? 'Enter your full name' : null,
    phone: v.phone && !/^[+\d][\d\s()-]{6,}$/.test(v.phone) ? 'Enter a valid phone number' : null,
  }));
  const onSubmit = form.handleSubmit(async v => {
    setSaved(false);
    setUser(await api.profile.update(v));
    setSaved(true);
  });
  return (
    <View style={styles.card}>
      <AppText weight="bold" style={styles.cardTitle}>Profile</AppText>
      <View style={styles.pad}>
        <Field label="Full name" required value={form.values.name} error={form.errors.name} autoComplete="name" onChangeText={text => form.setField('name', text)} />
        <Field label="Email" value={user.email || ''} editable={false} hint="Contact support to change your email" />
        <Field label="Phone (optional)" value={form.values.phone} error={form.errors.phone} keyboardType="phone-pad" onChangeText={text => form.setField('phone', text)} />
        <View style={styles.dl}>
          <AppText style={styles.dt}>Referral code</AppText>
          <AppText weight="semibold" style={styles.mono}>{user.referralCode}</AppText>
          <AppText style={styles.dt}>Member since</AppText>
          <AppText weight="semibold" style={styles.dd}>{formatDate(user.joinedAt)}</AppText>
          {!!user.sponsor && (
            <>
              <AppText style={styles.dt}>Sponsor</AppText>
              <AppText weight="semibold" style={styles.dd}>{user.sponsor.name}</AppText>
            </>
          )}
        </View>
        {!!form.serverError && <Alert tone="danger">{errorMessage(form.serverError)}</Alert>}
        {saved && <Alert tone="success">Profile updated.</Alert>}
        <Button onPress={onSubmit} loading={form.submitting}>Save profile</Button>
      </View>
    </View>
  );
}

function PreferencesForm() {
  const q = useQuery(['profile', 'prefs'], () => api.profile.getPreferences());
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [state, setState] = useState<{ saving: boolean; saved: boolean; error: unknown }>({ saving: false, saved: false, error: null });
  useEffect(() => { if (q.data) setPrefs(q.data); }, [q.data]);

  async function save() {
    if (!prefs) return;
    setState({ saving: true, saved: false, error: null });
    try {
      await api.profile.updatePreferences(prefs);
      setState({ saving: false, saved: true, error: null });
    } catch (err) {
      setState({ saving: false, saved: false, error: err });
    }
  }

  return (
    <View style={styles.card}>
      <AppText weight="bold" style={styles.cardTitle}>Notification preferences</AppText>
      {!prefs ? <Bones /> : (
        <View style={styles.pad}>
          {PREFS.map(item => (
            <Checkbox
              key={item.key}
              label={<AppText style={styles.pref}>{item.label}</AppText>}
              checked={prefs[item.key]}
              onChange={checked => setPrefs({ ...prefs, [item.key]: checked })}
            />
          ))}
          {!!state.error && <Alert tone="danger">{errorMessage(state.error)}</Alert>}
          {state.saved && <Alert tone="success">Preferences saved.</Alert>}
          <Button onPress={save} loading={state.saving}>Save preferences</Button>
        </View>
      )}
    </View>
  );
}

function DemoCard({ logout }: { logout: () => Promise<void> }) {
  function reset() {
    Confirm.alert('Reset demo data', 'Reset all demo data? This restores the seeded demo accounts and signs you out.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => { logout(); } },
    ]);
  }
  return (
    <View style={styles.card}>
      <AppText weight="bold" style={styles.cardTitle}>Demo data</AppText>
      <View style={styles.pad}>
        <AppText style={styles.hint}>All demo data is stored in this browser only. Resetting restores the seeded accounts.</AppText>
        <Button onPress={reset}>Reset demo data</Button>
      </View>
    </View>
  );
}

function Field({ label, value, error, hint, required, editable = true, keyboardType, autoComplete, onChangeText }: {
  label: string;
  value: string;
  error?: string;
  hint?: string;
  required?: boolean;
  editable?: boolean;
  keyboardType?: 'default' | 'phone-pad';
  autoComplete?: 'name' | 'off';
  onChangeText?: (text: string) => void;
}) {
  return (
    <View style={styles.field}>
      <AppText weight="semibold" style={styles.label}>{label}{required && <AppText style={styles.req}> *</AppText>}</AppText>
      <TextInput
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoComplete={autoComplete}
        autoCapitalize={autoComplete === 'name' ? 'words' : 'none'}
        autoCorrect={false}
        placeholderTextColor={colors.subtle}
        style={[styles.input, !editable && styles.inputOff, !!error && styles.inputBad]}
      />
      {!!error && <AppText style={styles.fieldError}>{error}</AppText>}
      {!error && !!hint && <AppText style={styles.hint}>{hint}</AppText>}
    </View>
  );
}

function Bones() {
  return (
    <View accessibilityLabel="Loading" style={styles.bones}>
      {Array.from({ length: 4 }, (_, index) => {
        const bar = { width: `${90 - index * 8}%` as const };
        return <View key={index} style={[styles.bone, bar]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 32 },
  banner: { borderRadius: 20, overflow: 'hidden', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  cover: { height: 120, overflow: 'hidden', backgroundColor: '#eef3ff' },
  glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -70, top: -140, backgroundColor: 'rgba(99,102,241,0.12)' },
  bannerBody: { paddingHorizontal: 18, paddingBottom: 18 },
  avatarWrap: { marginTop: -46, alignSelf: 'flex-start', padding: 5, borderRadius: 26, backgroundColor: colors.white },
  avatar: { width: 82, height: 82, borderRadius: 21, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.white, fontSize: 28 },
  name: { color: colors.ink, fontSize: 26, marginTop: 8 },
  email: { color: colors.muted, fontSize: 14, marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  badgeCode: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#eef4ff', borderWidth: 1, borderColor: '#d9e6ff' },
  badgeCodeText: { color: colors.royal, fontSize: 12 },
  badgeOk: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.successSoft },
  badgeOkText: { color: colors.success, fontSize: 12 },
  badgeSince: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#f1f5f9' },
  badgeSinceText: { color: '#475569', fontSize: 12 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardTitle: { color: colors.ink, fontSize: 16, paddingHorizontal: 16, paddingTop: 16 },
  pad: { padding: 16, gap: 12 },
  field: { gap: 6 },
  label: { color: colors.ink, fontSize: 14 },
  req: { color: colors.danger },
  input: { height: 48, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 12, color: colors.ink, fontSize: 16, fontFamily: fonts.medium },
  inputOff: { backgroundColor: '#f7f9fc', color: colors.muted },
  inputBad: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: 13 },
  hint: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
  dl: { gap: 4, paddingTop: 4 },
  dt: { color: colors.muted, fontSize: 13, marginTop: 6 },
  dd: { color: colors.ink, fontSize: 15 },
  mono: { color: colors.ink, fontSize: 15, fontVariant: ['tabular-nums'] },
  pref: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  bones: { padding: 16, gap: 10 },
  bone: { height: 18, borderRadius: 8, backgroundColor: '#eef1f6' },
});
