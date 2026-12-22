import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft, Landmark } from 'lucide-react-native';
import { AppText } from '../../components/ui/AppText';
import { GradientSerif } from '../../components/ui/GradientSerif';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { useQuery } from '../../lib/useQuery';
import { useMemberNav } from '../../navigation/memberNav';
import { api } from '../../services';
import { colors } from '../../theme/colors';
import { DepositHistoryTable, DepositPagination, DepositQueryBody } from './depositHistoryUi';

export function DepositHistoryScreen() {
  const { go } = useMemberNav();
  const [page, setPage] = useState(1);
  const depositsQ = useQuery(['wallet', 'bep20-deposits', page], () => api.wallet.bep20Deposits({ page }));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <PageHeroDecor isIcon={false} />
        <Pressable accessibilityRole="button" onPress={() => go('/app/deposit')} style={styles.back}>
          <ChevronLeft size={16} color={colors.royal} />
          <AppText weight="semibold" style={styles.backText}>Deposit</AppText>
        </Pressable>
        <View style={styles.heroCopy}>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <Landmark size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>Transactions</AppText>
          </View>
          <View style={styles.titleRow}>
            <AppText weight="extrabold" style={styles.h1}>Deposit </AppText>
            <GradientSerif text="history" size={34} />
          </View>
          <AppText style={styles.lead}>Every credited BEP20 transfer, newest first.</AppText>
        </View>
      </View>

      <View style={styles.card}>
        <DepositQueryBody
          loading={depositsQ.loading && !depositsQ.data}
          error={depositsQ.error && !depositsQ.data ? depositsQ.error : null}
          onRetry={depositsQ.refetch}
          empty={!depositsQ.data}
        >
          {depositsQ.data && depositsQ.data.items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><Landmark size={22} color={colors.royal} /></View>
              <AppText weight="bold" style={styles.emptyTitle}>No deposits yet</AppText>
              <AppText style={styles.emptyBody}>Credited BEP20 transfers appear here after Verify.</AppText>
            </View>
          ) : depositsQ.data ? (
            <>
              <DepositHistoryTable items={depositsQ.data.items} />
              <DepositPagination
                page={depositsQ.data.page}
                pageSize={depositsQ.data.pageSize}
                total={depositsQ.data.total}
                onChange={setPage}
              />
            </>
          ) : null}
        </DepositQueryBody>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 32 },
  hero: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 20, gap: 10, overflow: 'hidden' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backText: { color: colors.royal, fontSize: 14 },
  heroCopy: { gap: 8 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1.2 },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  empty: { alignItems: 'center', padding: 24, gap: 8 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef4ff' },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
