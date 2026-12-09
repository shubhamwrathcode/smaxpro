import { useState, type ComponentType } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CheckCircle2, KeyRound, Mail, ShieldCheck, Smartphone } from 'lucide-react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { useForm } from '../../lib/useForm';
import { compact, passwordIssue } from '../../lib/validate';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { MemberUser } from '../../services/http';
import { colors } from '../../theme/colors';

type Icon = ComponentType<{ size?: number; color?: string }>;
type Tone = 'green' | 'amber' | 'blue' | 'gray';

const BADGE: Record<Tone, { bg: string; fg: string; border: string }> = {
  green: { bg: colors.successSoft, fg: colors.success, border: '#c6f2d6' },
  amber: { bg: colors.warningSoft, fg: colors.warning, border: '#fde68a' },
  blue: { bg: '#eef4ff', fg: colors.royal, border: '#d9e6ff' },
  gray: { bg: '#f1f5f9', fg: '#475569', border: '#e2e8f0' },
};

function maskPhone(phone: string) {
  return phone.replace(/.(?=.{3})/g, '•');
}

export function SecurityScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View accessibilityLabel="Security" style={styles.hero}>
        <View pointerEvents="none" style={styles.glow} />
        <HeroRings />
        <HeroArt />
        <View style={styles.heroCopy}>
          <View style={styles.kickerRow}>
            <View style={styles.kickerBar} />
            <ShieldCheck size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kicker}>Account</AppText>
          </View>
          <AppText weight="bold" style={styles.heroTitle}>
            Security <AppText serif style={styles.heroAccent}>settings</AppText>
          </AppText>
          <AppText style={styles.heroDesc}>Keep your account protected. Only features available on your account are shown here.</AppText>
        </View>
      </View>
      <StatusCard user={user} />
      <PasswordForm />
    </ScrollView>
  );
}

function HeroArt() {
  return (
    <Svg width={132} height={92} viewBox="0 0 132 92" style={styles.art} pointerEvents="none">
      <Line x1="66" y1="20" x2="26" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="66" y1="20" x2="66" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="66" y1="20" x2="106" y2="62" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="26" y1="62" x2="12" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="26" y1="62" x2="40" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
      <Line x1="106" y1="62" x2="120" y2="84" stroke="#9cb8ea" strokeWidth={1.2} />
      <Circle cx="66" cy="20" r="8" fill="#1854C7" />
      <Circle cx="26" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="66" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="106" cy="62" r="6" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="12" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="40" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
      <Circle cx="120" cy="84" r="4" fill="#fff" stroke="#1854C7" strokeWidth={1.6} />
    </Svg>
  );
}

function HeroRings() {
  return (
    <Svg width={240} height={200} style={styles.rings} pointerEvents="none">
      {[36, 58, 80, 102, 124, 146, 168].map(radius => (
        <Circle key={radius} cx={210} cy={28} r={radius} fill="none" stroke="rgba(24,84,199,0.09)" strokeWidth={1} />
      ))}
    </Svg>
  );
}

function StatusCard({ user }: { user: MemberUser }) {
  const { go } = useMemberNav();
  const items: {
    icon: Icon;
    title: string;
    detail: string;
    status: [Tone, string];
    link?: { to: string; label: string };
  }[] = [
    {
      icon: Mail,
      title: 'Email verification',
      detail: 'Your email confirms your identity and receives password reset links.',
      status: user.emailVerified ? ['green', 'Verified'] : ['amber', 'Not verified'],
    },
    {
      icon: KeyRound,
      title: 'Password',
      detail: 'Use a unique password with at least 8 characters, a letter and a number.',
      status: ['blue', 'Set'],
    },
    {
      icon: Smartphone,
      title: 'Mobile number',
      detail: user.phone
        ? `On file: ${maskPhone(user.phone)}`
        : 'No mobile number on file. You can add one from your profile.',
      status: user.phone ? ['gray', 'On file'] : ['gray', 'Not added'],
      link: user.phone ? undefined : { to: '/app/settings', label: 'Add in profile' },
    },
  ];

  return (
    <View style={styles.card} accessibilityLabel="Security status">
      <AppText weight="bold" style={styles.cardTitle}>Security status</AppText>
      <View style={styles.list}>
        {items.map((item, index) => {
          const Icon = item.icon;
          const badge = BADGE[item.status[0]];
          const gradId = `sec-ico-${index}`;
          return (
            <View key={item.title} style={styles.row}>
              <View style={styles.ico}>
                <Svg width={40} height={40}>
                  <Defs>
                    <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                      <Stop offset="0" stopColor="#102244" />
                      <Stop offset="0.6" stopColor="#1854C7" />
                      <Stop offset="1" stopColor="#73C9FF" />
                    </LinearGradient>
                  </Defs>
                  <Rect width={40} height={40} rx={14} fill={`url(#${gradId})`} />
                </Svg>
                <View style={styles.icoGlyph}><Icon size={17} color={colors.white} /></View>
              </View>
              <View style={styles.flex}>
                <View style={styles.between}>
                  <AppText weight="bold" style={styles.itemTitle}>{item.title}</AppText>
                  <View style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                    <AppText weight="semibold" style={[styles.badgeText, { color: badge.fg }]}>{item.status[1]}</AppText>
                  </View>
                </View>
                <AppText style={styles.detail}>{item.detail}</AppText>
                {item.link && (
                  <Pressable accessibilityRole="link" onPress={() => go(item.link!.to)} hitSlop={6}>
                    <AppText weight="semibold" style={styles.link}>{item.link.label}</AppText>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.warn}>
        <CheckCircle2 size={16} color="#12306b" />
        <AppText style={styles.warnText}>We will never ask for your password by email or chat. Contact support only through the address listed in Help & Support.</AppText>
      </View>
    </View>
  );
}

function PasswordForm() {
  const [done, setDone] = useState(false);
  const form = useForm(
    { currentPassword: '', newPassword: '', confirmPassword: '' },
    v => compact({
      currentPassword: v.currentPassword ? null : 'Enter your current password',
      newPassword: passwordIssue(v.newPassword) || (v.newPassword && v.newPassword === v.currentPassword ? 'Choose a different password' : null),
      confirmPassword: v.confirmPassword !== v.newPassword ? 'Passwords do not match' : null,
    }),
  );
  const onSubmit = form.handleSubmit(async v => {
    setDone(false);
    await api.profile.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword });
    form.setValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setDone(true);
  });
  const server = form.serverError as { code?: string } | null;

  return (
    <View style={styles.card}>
      <AppText weight="bold" style={styles.cardTitle}>Change password</AppText>
      <View style={styles.pad}>
        <TextField
          label="Current password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          required
          {...form.bind('currentPassword')}
        />
        <TextField
          label="New password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          required
          hint="At least 8 characters with a letter and a number"
          {...form.bind('newPassword')}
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
        {!!server && server.code !== 'INVALID_PASSWORD' && <Alert tone="danger">{errorMessage(server)}</Alert>}
        {done && <Alert tone="success">Password changed.</Alert>}
        <Button onPress={onSubmit} loading={form.submitting}>Update password</Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 16, paddingBottom: 32 },
  hero: {
    padding: 20,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    right: -60,
    top: -90,
    backgroundColor: 'rgba(115, 201, 255, 0.22)',
  },
  rings: { position: 'absolute', right: -36, top: -36 },
  art: { position: 'absolute', right: 12, top: 16, opacity: 0.95 },
  heroCopy: { paddingRight: 108 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kicker: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  heroTitle: { marginTop: 12, fontSize: 32, letterSpacing: -1, color: colors.ink },
  heroAccent: { fontSize: 34, color: colors.royal },
  heroDesc: { marginTop: 6, color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cardTitle: { color: colors.ink, fontSize: 16, paddingHorizontal: 16, paddingTop: 16 },
  list: { padding: 8, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 8 },
  ico: { width: 40, height: 40, borderRadius: 14, overflow: 'hidden' },
  icoGlyph: { position: 'absolute', width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemTitle: { color: colors.ink, fontSize: 15, flex: 1 },
  badge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12 },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  link: { color: colors.royal, fontSize: 13, marginTop: 4 },
  warn: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#f2f7ff',
    borderWidth: 1,
    borderColor: '#d9e6ff',
  },
  warnText: { flex: 1, color: '#12306b', fontSize: 13, lineHeight: 18 },
  pad: { padding: 16, gap: 12 },
});
