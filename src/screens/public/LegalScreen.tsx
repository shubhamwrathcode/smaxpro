import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MeshBackground } from '../../components/MeshBackground';
import { AppText } from '../../components/ui/AppText';
import { config } from '../../config';
import type { AuthStackParamList } from '../../navigation/types';
import { colors } from '../../theme/colors';

type Props = NativeStackScreenProps<AuthStackParamList, 'Terms' | 'Privacy'>;

const CONTENT = {
  Terms: {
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
  Privacy: {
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

/** Same terms and privacy copy the website links from registration. */
export function LegalScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const page = CONTENT[route.name];
  return (
    <View style={styles.root}>
      <MeshBackground />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 28 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={8}>
          <ChevronLeft size={18} color={colors.primary} />
          <AppText weight="semibold" style={styles.backText}>Back</AppText>
        </Pressable>
        <AppText weight="bold" style={styles.kicker}>Legal</AppText>
        <AppText weight="bold" style={styles.title}>{page.title}</AppText>
        <View style={styles.card}>
          {page.sections.map(([heading, body]) => (
            <View key={heading} style={styles.section}>
              <AppText weight="bold" style={styles.heading}>{heading}</AppText>
              <AppText style={styles.body}>{body}</AppText>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 24 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 18 },
  backText: { color: colors.primary, fontSize: 15 },
  kicker: { color: colors.primary, fontSize: 13, letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 8 },
  title: { fontSize: 28, letterSpacing: -0.6, color: colors.heading, marginBottom: 18 },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 22,
    gap: 18,
  },
  section: { gap: 6 },
  heading: { fontSize: 17, color: colors.heading },
  body: { color: colors.text, fontSize: 15, lineHeight: 23 },
});
