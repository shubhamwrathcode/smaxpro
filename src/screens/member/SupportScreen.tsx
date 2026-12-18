import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronDown, ChevronLeft, LifeBuoy, Mail, ShieldAlert } from 'lucide-react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { config } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useMemberNav } from '../../navigation/memberNav';
import { colors } from '../../theme/colors';

const FAQ = [
  { category: 'Account', items: [
    { q: 'How do I create an account?', a: 'Enter your sponsor code first. Their name appears when the code is valid. Then add your name, email and password, and verify your email.' },
    { q: 'What is a referral code?', a: 'It is the sponsor code of the member who introduced you. Signup requires one. Opening a referral link fills the code in for you.' },
    { q: 'I forgot my password. What should I do?', a: 'Use "Forgot password" on the sign-in page. We will send a reset link to your email address.' },
  ] },
  { category: 'Investments', items: [
    { q: 'What is the minimum investment?', a: 'Every package has a $50 minimum, and the amount must be a multiple of $50. It also has to sit inside that package’s range.' },
    { q: 'How is package ROI calculated?', a: 'The target is the amount you invest times the package multiplier. That target is paid across the package’s weekdays. Each weekday credit is target ÷ days. The last weekday can be smaller. Credits run Monday through Friday only.' },
    { q: 'When does my investment become active?', a: 'As soon as the purchase succeeds, the amount is taken from your wallet and the package is active. The first credit is the next Monday–Friday midnight. Saturday and Sunday are never credited.' },
  ] },
  { category: 'Earnings', items: [
    { q: 'What income types are there?', a: 'Daily ROI, direct referral, level, rank and matching income. All rates are proposed and some rules are still pending configuration.' },
    { q: 'Are there deductions?', a: 'A proposed 10% deduction applies to all income types. Each earning shows gross, deduction and net amounts.' },
    { q: 'Is there an earnings cap?', a: 'Each earning cycle is capped at 4 times the amount invested in that cycle. ROI, direct referral, level, rank, and matching all count. When the cap is reached, those credits pause for 10 days. A package purchase in that window starts a new cycle.' },
  ] },
  { category: 'Team', items: [
    { q: 'How do levels unlock?', a: 'The proposed rule unlocks two levels for each qualifying direct referral, up to 30 levels. Qualification criteria are still pending.' },
    { q: 'How does matching income work?', a: 'Matching compares volume on your left and right sides over 15-day cycles. The volume formula, rollover and the meaning of the listed maximum are still pending.' },
  ] },
  { category: 'Withdrawals', items: [
    { q: 'How do I withdraw?', a: 'Open Withdrawals, enter an amount up to your available balance and your destination, review and submit. The amount moves to your reserved balance until the request is processed.' },
    { q: 'Are there withdrawal fees?', a: 'The withdrawal fee is pending configuration. Once set, the fee and net payout will be shown before you submit.' },
  ] },
];

const LEGAL = {
  risk: {
    title: 'Risk Disclosure',
    sections: [
      ['1. No guaranteed returns', 'All rates, slabs and reward rules shown on this website are proposed. Returns are not guaranteed and past or illustrative figures do not predict future results.'],
      ['2. Rules may change', 'Several rules are still pending, including package duration, qualification criteria, cap calculation and matching volume formulas. When they are configured, they may change how amounts are calculated.'],
      ['3. Network-based rewards', 'Referral, level, matching and rank rewards depend on the activity of other members and on eligibility criteria. You may earn nothing from these rewards.'],
      ['4. Deductions and caps', 'A deduction applies to all income types and earnings are subject to caps. The net amount you receive is lower than the gross amount shown.'],
      ['5. Loss of funds', 'Participation involves risk, including the possible loss of the amount you invest. Only participate with money you can afford to lose.'],
      ['6. Regulatory status', 'Participation may be restricted or prohibited in some jurisdictions. You are responsible for checking that participation is lawful where you live.'],
      ['7. Questions', `If anything here is unclear, contact ${config.supportEmail} before investing.`],
    ],
  },
  terms: {
    title: 'Terms of Service',
    sections: [
      ['1. Acceptance', `By creating an account with ${config.brandName} you agree to these terms. If you do not agree, do not use the service.`],
      ['2. Eligibility', 'You must be of legal age in your jurisdiction and permitted by local law to participate.'],
      ['3. Compensation plan', 'All rates, slabs, caps and deductions are proposed and may change. Several rules are pending and will be published before they take effect. Returns are not guaranteed.'],
      ['4. Investments and payments', 'Investments become active only after payment verification. Amounts outside configured slabs cannot be accepted.'],
      ['5. Withdrawals', 'Withdrawals are subject to review, available balance, and any fees that are configured. Amounts requested are reserved until processed.'],
      ['6. Account security', 'You are responsible for keeping your credentials confidential and for activity on your account.'],
      ['7. Termination', 'We may suspend accounts that breach these terms or applicable law.'],
      ['8. Changes', 'We may update these terms. Material changes will be notified in advance.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['1. Data we collect', 'Name, email, phone (optional), referral relationships, investment, earnings and withdrawal records, and technical logs.'],
      ['2. How we use data', 'To operate your account, calculate compensation, process withdrawals, prevent fraud and meet legal obligations.'],
      ['3. Sharing', 'Your sponsor and upline may see your name, join date and investment status as part of the team view. We do not sell personal data.'],
      ['4. Retention', 'We keep records for as long as your account is active and as required by law.'],
      ['5. Your rights', 'You may request access, correction or deletion of your data, subject to legal record-keeping requirements.'],
      ['6. Contact', `Questions: ${config.supportEmail}`],
    ],
  },
} as const;

type LegalKind = keyof typeof LEGAL;

function legalKind(path: string): LegalKind | null {
  if (path === '/app/support/risk') return 'risk';
  if (path === '/app/support/terms') return 'terms';
  if (path === '/app/support/privacy') return 'privacy';
  return null;
}

export function SupportScreen() {
  const { path, go } = useMemberNav();
  const kind = legalKind(path);
  if (kind) return <LegalPage kind={kind} onBack={() => go('/app/support')} />;
  return <SupportHome />;
}

function SupportHome() {
  const { user } = useAuth();
  const { go } = useMemberNav();
  const [cat, setCat] = useState(FAQ[0].category);
  const [open, setOpen] = useState(0);
  const items = FAQ.find(group => group.category === cat)?.items ?? FAQ[0].items;
  const subject = encodeURIComponent(`Support request · User ID ${user?.referralCode || ''}`);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View accessibilityLabel="Help & support" style={styles.hero}>
        <View pointerEvents="none" style={styles.glow} />
        <HeroRings />
        <HeroArt />
        <View style={styles.heroCopy}>
          <View style={styles.kickerRow}>
            <View style={styles.kickerBar} />
            <LifeBuoy size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kicker}>Account</AppText>
          </View>
          <AppText weight="bold" style={styles.heroTitle}>
            Help & <AppText serif style={styles.heroAccent}>support</AppText>
          </AppText>
          <AppText style={styles.heroDesc}>Answers to common questions, and how to reach us about your account.</AppText>
        </View>
      </View>

      <View style={styles.card} accessibilityLabel="Frequently asked questions">
        <AppText weight="bold" style={styles.cardTitle}>Frequently asked questions</AppText>
        <View style={styles.pad}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.seg}>
            {FAQ.map(group => {
              const on = cat === group.category;
              return (
                <Pressable
                  key={group.category}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => { setCat(group.category); setOpen(0); }}
                  style={on ? styles.segOn : styles.segOff}
                >
                  <AppText weight="semibold" style={on ? styles.segTextOn : styles.segText}>{group.category}</AppText>
                </Pressable>
              );
            })}
          </ScrollView>
          {items.map((item, index) => {
            const isOpen = open === index;
            return (
              <View key={item.q} style={styles.faq}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  onPress={() => setOpen(isOpen ? -1 : index)}
                  style={styles.faqBtn}
                >
                  <AppText weight="semibold" style={styles.faqQ}>{item.q}</AppText>
                  <ChevronDown size={18} color={isOpen ? colors.royal : colors.subtle} style={isOpen ? styles.chevOn : undefined} />
                </Pressable>
                {isOpen && <AppText style={styles.faqA}>{item.a}</AppText>}
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.contact}>
        <View pointerEvents="none" style={styles.contactGlow} />
        <View style={styles.ico}>
          <Svg width={42} height={42}>
            <Defs>
              <LinearGradient id="sp-mail" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#102244" />
                <Stop offset="0.6" stopColor="#1854C7" />
                <Stop offset="1" stopColor="#73C9FF" />
              </LinearGradient>
            </Defs>
            <Rect width={42} height={42} rx={14} fill="url(#sp-mail)" />
          </Svg>
          <View style={styles.icoGlyph}><Mail size={18} color={colors.white} /></View>
        </View>
        <AppText weight="bold" style={styles.contactTitle}>Contact support</AppText>
        <AppText style={styles.contactBody}>Email us with your User ID and a short description. Never share your password.</AppText>
        <Button onPress={() => Linking.openURL(`mailto:${config.supportEmail}?subject=${subject}`)}>
          <Mail size={16} color={colors.white} />
          <AppText weight="semibold" style={styles.btnLight}>{config.supportEmail}</AppText>
        </Button>
        <AppText style={styles.userId}>
          Your User ID: <AppText weight="semibold" style={styles.mono}>{user?.referralCode}</AppText>
        </AppText>
      </View>

      <View style={styles.note}>
        <ShieldAlert size={18} color={colors.royal} />
        <AppText style={styles.noteText}>
          Rates and rules are proposed and may change. Read the{' '}
          <AppText weight="semibold" style={styles.link} onPress={() => go('/app/support/risk')}>Risk Disclosure</AppText>
          , <AppText weight="semibold" style={styles.link} onPress={() => go('/app/support/terms')}>Terms</AppText>
          {' '}and <AppText weight="semibold" style={styles.link} onPress={() => go('/app/support/privacy')}>Privacy Policy</AppText>.
        </AppText>
      </View>
    </ScrollView>
  );
}

function LegalPage({ kind, onBack }: { kind: LegalKind; onBack: () => void }) {
  const page = LEGAL[kind];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.back} hitSlop={8}>
        <ChevronLeft size={16} color={colors.royal} />
        <AppText weight="semibold" style={styles.backText}>Help & Support</AppText>
      </Pressable>
      <AppText weight="bold" style={styles.legalKicker}>Legal</AppText>
      <AppText weight="bold" style={styles.legalTitle}>{page.title}</AppText>
      <View style={styles.card}>
        <View style={styles.legalPad}>
          {page.sections.map(([heading, body]) => (
            <View key={heading} style={styles.legalSection}>
              <AppText weight="bold" style={styles.legalHeading}>{heading}</AppText>
              <AppText style={styles.legalBody}>{body}</AppText>
            </View>
          ))}
        </View>
      </View>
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
  pad: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 12 },
  seg: { gap: 4, padding: 4, borderRadius: 999, backgroundColor: '#f2f5fa', marginBottom: 8 },
  segOn: { borderRadius: 999, backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 7 },
  segOff: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  segTextOn: { color: colors.ink, fontSize: 13 },
  segText: { color: colors.muted, fontSize: 13 },
  faq: { borderBottomWidth: 1, borderBottomColor: '#eef1f6' },
  faqBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  faqQ: { flex: 1, color: colors.ink, fontSize: 16, letterSpacing: -0.2 },
  chevOn: { transform: [{ rotate: '180deg' }] },
  faqA: { color: colors.muted, fontSize: 14, lineHeight: 22, paddingBottom: 16, paddingRight: 28 },
  contact: {
    padding: 22,
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    gap: 8,
  },
  contactGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -50,
    top: -80,
    backgroundColor: 'rgba(115, 201, 255, 0.2)',
  },
  ico: { width: 42, height: 42, borderRadius: 14, overflow: 'hidden' },
  icoGlyph: { position: 'absolute', width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  contactTitle: { color: colors.ink, fontSize: 20, letterSpacing: -0.4, marginTop: 6 },
  contactBody: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  btnLight: { color: colors.white, fontSize: 14.5 },
  userId: { color: colors.muted, fontSize: 12, marginTop: 4 },
  mono: { color: colors.ink, fontSize: 12, fontVariant: ['tabular-nums'] },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 16,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noteText: { flex: 1, color: colors.muted, fontSize: 14, lineHeight: 20 },
  link: { color: colors.royal, fontSize: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { color: colors.royal, fontSize: 14 },
  legalKicker: { color: colors.royal, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase' },
  legalTitle: { color: colors.ink, fontSize: 28, letterSpacing: -0.6 },
  legalPad: { padding: 16, gap: 16 },
  legalSection: { gap: 4 },
  legalHeading: { color: colors.ink, fontSize: 16 },
  legalBody: { color: colors.muted, fontSize: 14, lineHeight: 21 },
});
