import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/ui/AppText';
import { useMemberNav } from '../../navigation/memberNav';
import { colors } from '../../theme/colors';

export function MemberSection({ title }: { title: string }) {
  const { go } = useMemberNav();
  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <AppText weight="bold" style={styles.title}>{title}</AppText>
        <AppText style={styles.body}>This section is in the menu and will be built next.</AppText>
        <Pressable accessibilityRole="button" onPress={() => go('/app/dashboard')} style={styles.back}>
          <AppText weight="semibold" style={styles.backLabel}>Back to dashboard</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 18 },
  card: { backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 22, gap: 8 },
  title: { color: colors.ink, fontSize: 24, letterSpacing: -0.4 },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  back: { marginTop: 8 },
  backLabel: { color: colors.royal, fontSize: 15 },
});
