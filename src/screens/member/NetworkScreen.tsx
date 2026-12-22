import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions,
  type HostInstance, type ScrollViewInstance,
} from 'react-native';
import {
  ChevronDown, ChevronUp, ChevronsDownUp, ChevronsUpDown, Crown, Maximize2, Minus, Network as NetIcon, Plus, Search, X,
} from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
import { Amount, PrivacyProvider, Segmented } from '../../components/portal';
import { Alert } from '../../components/ui/Alert';
import { AppText } from '../../components/ui/AppText';
import { PageHeroDecor } from '../../components/ui/PageHeroDecor';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/format';
import { useQuery } from '../../lib/useQuery';
import { api } from '../../services';
import { errorMessage } from '../../services/errors';
import type { TeamChild } from '../../services/member';
import { colors } from '../../theme/colors';
import { GradientSerif } from '../../components/ui/GradientSerif';

const AUTO_DEPTH = 10;
const MAX_NODES = 400;
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 1.4;
const FIT_MIN = 0.5;

type Slot = {
  node: TeamChild;
  depth: number;
  parent?: string;
  kids: string[] | null;
  open: boolean;
  loading?: boolean;
  error?: unknown;
  root?: boolean;
};

type TreeMap = Record<string, Slot>;

const initials = (name = '') => name.split(' ').filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase() || '?';
const clampZoom = (value: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +value.toFixed(2)));

export function NetworkScreen() {
  return (
    <PrivacyProvider>
      <NetworkBody />
    </PrivacyProvider>
  );
}

function NetworkBody() {
  const { user } = useAuth();
  const { width: screenW } = useWindowDimensions();
  const overview = useQuery(['team', 'overview'], () => api.team.overview());
  const rootId = overview.data?.memberId ? String(overview.data.memberId) : null;
  const [nodes, setNodes] = useState<TreeMap>({});
  const nodesRef = useRef<TreeMap>({});
  const alive = useRef(true);
  const [view, setView] = useState<'tree' | 'list' | 'levels'>('tree');
  const [zoom, setZoom] = useState(1);
  const [term, setTerm] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [capped, setCapped] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [canvasW, setCanvasW] = useState(0);
  const hRef = useRef<ScrollViewInstance>(null);
  const vRef = useRef<ScrollViewInstance>(null);
  const treeRef = useRef<HostInstance>(null);
  const spots = useRef<Record<string, HostInstance | null>>({});
  const didFit = useRef(false);

  const commit = useCallback((next: TreeMap | ((current: TreeMap) => TreeMap)) => {
    const resolved = typeof next === 'function' ? next(nodesRef.current) : next;
    nodesRef.current = resolved;
    setNodes(resolved);
  }, []);

  const expandBranch = useCallback(async (startId: string, levels = AUTO_DEPTH) => {
    const start = nodesRef.current[startId];
    if (!start || !alive.current) return;
    setBusy(true);
    let frontier = [{ id: startId, depth: start.depth }];
    const stopAt = start.depth + levels;
    commit(current => ({ ...current, [startId]: { ...current[startId], loading: !current[startId].kids } }));

    while (frontier.length && alive.current) {
      const batch = await Promise.all(frontier.map(async ({ id, depth }) => {
        const cur = nodesRef.current[id];
        if (cur?.kids) {
          const kids = cur.kids.map(kid => nodesRef.current[kid]?.node).filter((kid): kid is TeamChild => !!kid);
          return { id, depth, kids };
        }
        try {
          return { id, depth, kids: await api.team.children(id) };
        } catch (error) {
          return { id, depth, error };
        }
      }));
      if (!alive.current) break;

      const next = { ...nodesRef.current };
      batch.forEach(item => {
        if ('error' in item && item.error) {
          next[item.id] = { ...next[item.id], loading: false, error: item.error };
          return;
        }
        const kids = item.kids || [];
        next[item.id] = { ...next[item.id], loading: false, error: null, open: true, kids: kids.map(kid => kid.id) };
        kids.forEach(kid => {
          if (!next[kid.id]) next[kid.id] = { node: { ...kid, id: String(kid.id) }, depth: item.depth + 1, parent: item.id, kids: null, open: false };
        });
      });
      commit(next);
      if (Object.keys(next).length >= MAX_NODES) {
        setCapped(true);
        break;
      }
      frontier = batch.flatMap(item => (item.kids || [])
        .filter(kid => (kid.childrenCount ?? 0) > 0 && item.depth + 1 < stopAt)
        .map(kid => ({ id: String(kid.id), depth: item.depth + 1 })));
      if (frontier.length) await new Promise<void>(resolve => { setTimeout(() => resolve(), 140); });
    }
    if (alive.current) setBusy(false);
  }, [commit]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    if (!rootId || !overview.data) return;
    const data = overview.data;
    const root: Slot = {
      node: {
        id: rootId,
        name: user?.name || 'You',
        referralCode: data.referralCode || user?.referralCode,
        childrenCount: data.directReferrals,
        teamSize: data.teamSize,
        qualifying: true,
      },
      depth: 0,
      kids: null,
      open: false,
      root: true,
    };
    commit({ [rootId]: root });
    setCapped(false);
    setSel(null);
    didFit.current = false;
    if ((data.directReferrals ?? 0) > 0) expandBranch(rootId);
    // The tree is built once per member. Later overview refreshes must not wipe opened branches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootId]);

  useEffect(() => {
    if (box.w < 80 || !canvasW || !rootId || busy) return;
    const ready = (overview.data?.directReferrals ?? 0) === 0 || Object.keys(nodes).length > 1;
    if (!ready) return;
    const next = didFit.current ? zoom : clampZoom(Math.max(FIT_MIN, Math.min(1, canvasW / box.w)));
    if (!didFit.current) {
      didFit.current = true;
      setZoom(next);
    }
    const x = Math.max(0, (box.w * next - canvasW) / 2);
    requestAnimationFrame(() => hRef.current?.scrollTo({ x, animated: false }));
  }, [box.w, canvasW, rootId, busy, nodes, overview.data?.directReferrals, zoom]);

  function toggle(id: string) {
    const slot = nodesRef.current[id];
    if (!slot) return;
    if (slot.open) { commit(current => ({ ...current, [id]: { ...current[id], open: false } })); return; }
    if (slot.kids) { commit(current => ({ ...current, [id]: { ...current[id], open: true } })); return; }
    expandBranch(id);
  }

  function collapseAll() {
    commit(current => {
      const next: TreeMap = {};
      Object.entries(current).forEach(([id, slot]) => {
        next[id] = { ...slot, open: slot.root ? Boolean(slot.kids) : false };
      });
      return next;
    });
  }

  function centerOn(id: string) {
    const node = spots.current[id];
    const host = treeRef.current;
    if (!node || !host) return;
    node.measureLayout(
      host,
      (x, y, w) => {
        const viewW = canvasW || screenW;
        hRef.current?.scrollTo({ x: Math.max(0, x * zoom - (viewW - w * zoom) / 2), animated: true });
        vRef.current?.scrollTo({ y: Math.max(0, y * zoom - 28), animated: true });
      },
      () => undefined,
    );
  }

  function fit() {
    if (!box.w) return;
    const viewW = canvasW || screenW;
    const next = clampZoom(Math.min(1, viewW / box.w));
    setZoom(next);
    hRef.current?.scrollTo({ x: Math.max(0, (box.w * next - viewW) / 2), y: 0, animated: true });
  }

  const q = term.trim().toLowerCase();
  const loaded = useMemo(() => Object.values(nodes).filter(slot => !slot.root), [nodes]);
  const hits = useMemo(() => (
    q ? loaded.filter(slot => slot.node.name.toLowerCase().includes(q) || (slot.node.referralCode || '').toLowerCase().includes(q)) : []
  ), [q, loaded]);
  const hitIds = useMemo(() => new Set(hits.map(hit => hit.node.id)), [hits]);
  const byDepth = useMemo(() => {
    const groups: Record<string, Slot[]> = {};
    loaded.forEach(slot => { (groups[slot.depth] = groups[slot.depth] || []).push(slot); });
    return Object.entries(groups).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [loaded]);
  const maxDepth = byDepth.length ? Number(byDepth[byDepth.length - 1][0]) : 0;
  const selected = sel ? nodes[sel] : null;
  const anyClosed = loaded.some(slot => (slot.node.childrenCount ?? 0) > 0 && !slot.open);
  const measured = box.w >= 80 && box.h >= 40;
  const scaled = measured ? { width: box.w * zoom, height: box.h * zoom } : undefined;
  const treeShift = measured ? {
    transform: [
      { translateX: (box.w * (1 - zoom)) / 2 },
      { translateY: (box.h * (1 - zoom)) / 2 },
      { scale: zoom },
    ] as const,
  } : undefined;

  function revealHit() {
    const first = hits[0];
    if (!first) return;
    commit(current => {
      const next = { ...current };
      let parent = next[first.node.id]?.parent;
      while (parent && next[parent]) {
        next[parent] = { ...next[parent], open: true };
        parent = next[parent].parent;
      }
      return next;
    });
    setSel(first.node.id);
    setView('tree');
    setTimeout(() => centerOn(first.node.id), 80);
  }

  function openInTree(id: string) {
    commit(current => {
      const next = { ...current };
      let parent = next[id]?.parent;
      while (parent && next[parent]) {
        next[parent] = { ...next[parent], open: true };
        parent = next[parent].parent;
      }
      return next;
    });
    setSel(id);
    setView('tree');
    setTimeout(() => centerOn(id), 120);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <PageHeroDecor />
        <View style={styles.heroCopy}>
          <View style={styles.kicker}>
            <View style={styles.kickerBar} />
            <NetIcon size={13} color={colors.royal} />
            <AppText weight="bold" style={styles.kickerText}>My network</AppText>
          </View>
          <View style={{  flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <AppText weight="extrabold" style={styles.h1}>Network {""}
            
            {/* <AppText serif style={styles.em}>tree</AppText> */}
            </AppText>
            <GradientSerif text="tree" size={34} />
          </View>
       
          <AppText style={styles.lead}>Your full sponsor tree, with you at the top. Each row below is one more level of referrals.</AppText>
        </View>
        {!!overview.data && (
          <View style={styles.stats}>
            <Stat label="Direct referrals" value={String(overview.data.directReferrals)} />
            <Stat label="Total network members" value={String(overview.data.teamSize)} />
            <Stat label="Levels shown" value={String(maxDepth)} hint={`${loaded.length} members in view`} />
          </View>
        )}
      </View>

      {overview.error && !overview.data ? (
        <View style={styles.card}>
          <View style={styles.pad}>
            <Alert tone="danger">{errorMessage(overview.error)}</Alert>
            <Button variant="secondary" onPress={overview.refetch}>Try again</Button>
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.toolbar}>
            <Segmented
              label="View"
              value={view}
              onChange={key => setView(key as 'tree' | 'list' | 'levels')}
              options={[{ key: 'tree', label: 'Tree' }, { key: 'list', label: 'List' }, { key: 'levels', label: 'Levels' }]}
            />
            <View style={styles.search}>
              <Search size={15} color={colors.subtle} />
              <TextInput
                value={term}
                onChangeText={setTerm}
                onSubmitEditing={revealHit}
                placeholder="Search name or ID, press Enter"
                placeholderTextColor={colors.subtle}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel="Search members"
                style={styles.searchInput}
              />
              {!!q && <View style={styles.hitCount}><AppText weight="extrabold" style={styles.hitCountText}>{hits.length}</AppText></View>}
            </View>
            {view === 'tree' && (
              <View style={styles.tools}>
                <Pressable accessibilityRole="button" disabled={busy || !rootId} onPress={() => (anyClosed && rootId ? expandBranch(rootId, 99) : collapseAll())} style={[styles.tool, (busy || !rootId) && styles.off]}>
                  {busy ? <ActivityIndicator size="small" color={colors.ink} /> : anyClosed ? <ChevronsUpDown size={15} color={colors.ink} /> : <ChevronsDownUp size={15} color={colors.ink} />}
                  <AppText weight="bold" style={styles.toolText}>{busy ? 'Loading…' : anyClosed ? 'Expand all' : 'Collapse all'}</AppText>
                </Pressable>
                <View accessibilityLabel="Zoom" style={styles.zoom}>
                  <Pressable accessibilityLabel="Zoom out" onPress={() => setZoom(value => clampZoom(value - 0.1))} style={styles.zoomBtn}><Minus size={15} color={colors.ink} /></Pressable>
                  <AppText weight="bold" style={styles.zoomValue}>{Math.round(zoom * 100)}%</AppText>
                  <Pressable accessibilityLabel="Zoom in" onPress={() => setZoom(value => clampZoom(value + 0.1))} style={styles.zoomBtn}><Plus size={15} color={colors.ink} /></Pressable>
                  <Pressable accessibilityLabel="Fit tree to screen" onPress={fit} style={styles.zoomBtn}><Maximize2 size={15} color={colors.ink} /></Pressable>
                </View>
              </View>
            )}
          </View>

          {!rootId || !nodes[rootId] ? (
            <View style={styles.loading}><ActivityIndicator color={colors.royal} /><AppText style={styles.loadingText}>Loading network…</AppText></View>
          ) : view === 'tree' ? (
            <View>
              <ScrollView
                ref={hRef}
                horizontal
                style={styles.canvas}
                contentContainerStyle={styles.canvasRow}
                nestedScrollEnabled
                onLayout={event => {
                  const w = Math.round(event.nativeEvent.layout.width);
                  setCanvasW(current => (current === w ? current : w));
                }}>
                <ScrollView ref={vRef} style={styles.canvasY} nestedScrollEnabled>
                  <View style={scaled}>
                    <View
                      ref={treeRef}
                      onLayout={event => {
                        const w = Math.round(event.nativeEvent.layout.width);
                        const h = Math.round(event.nativeEvent.layout.height);
                        setBox(current => (current.w === w && current.h === h ? current : { w, h }));
                      }}
                      style={treeShift}>
                      <View style={[styles.treePad, canvasW > 0 && { minWidth: canvasW }]}>
                        <Branch id={rootId} nodes={nodes} sel={sel} hits={hitIds} spots={spots} onSelect={setSel} onToggle={toggle} onRetry={id => expandBranch(id)} />
                      </View>
                    </View>
                  </View>
                </ScrollView>
              </ScrollView>
              <View style={styles.legend}>
                <View style={styles.legendItem}><View style={styles.dotOn} /><AppText style={styles.legendText}>Qualifying</AppText></View>
                <View style={styles.legendItem}><View style={styles.dotOff} /><AppText style={styles.legendText}>Not active</AppText></View>
              </View>
              {capped && <AppText style={styles.cap}>Showing the first {MAX_NODES} members. Use the arrows on a member to open more of their branch.</AppText>}
              {!!selected && (
                <Detail slot={selected} onClose={() => setSel(null)} onCenter={() => centerOn(selected.node.id)} onToggle={() => toggle(selected.node.id)} />
              )}
            </View>
          ) : loaded.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><NetIcon size={22} color={colors.royal} /></View>
              <AppText weight="bold" style={styles.emptyTitle}>No team members yet</AppText>
              <AppText style={styles.emptyBody}>Share your referral link to start building your network.</AppText>
            </View>
          ) : view === 'list' ? (
            <View>
              {(q ? hits : [...loaded].sort((a, b) => a.depth - b.depth)).map(slot => (
                <Pressable key={slot.node.id} onPress={() => openInTree(slot.node.id)} style={styles.person}>
                  <MiniAvatar name={slot.node.name} on={!!slot.node.qualifying} />
                  <View style={styles.flex}>
                    <AppText weight="bold" style={styles.personName}>{slot.node.name}</AppText>
                    <AppText style={styles.personMeta}>Level {slot.depth} · joined {formatDate(slot.node.joinedAt)}</AppText>
                  </View>
                  <Pill label={slot.node.qualifying ? 'Qualifying' : 'Not qualifying'} on={!!slot.node.qualifying} />
                </Pressable>
              ))}
            </View>
          ) : (
            <View>
              {byDepth.map(([depth, list]) => (
                <View key={depth} style={styles.level}>
                  <AppText weight="bold" style={styles.levelTitle}>Level {depth} · {list.length} members</AppText>
                  <View style={styles.chips}>
                    {list.map(slot => (
                      <Pressable key={slot.node.id} onPress={() => openInTree(slot.node.id)} style={[styles.chip, sel === slot.node.id && styles.chipOn]}>
                        <MiniAvatar name={slot.node.name} on={!!slot.node.qualifying} />
                        <View>
                          <AppText weight="bold" style={styles.personName}>{slot.node.name}</AppText>
                          <AppText style={styles.personMeta}>{slot.node.childrenCount ?? 0} direct</AppText>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function Branch({ id, nodes, sel, hits, spots, onSelect, onToggle, onRetry }: {
  id: string;
  nodes: TreeMap;
  sel: string | null;
  hits: Set<string>;
  spots: MutableRefObject<Record<string, HostInstance | null>>;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onRetry: (id: string) => void;
}) {
  const slot = nodes[id];
  if (!slot) return null;
  const count = slot.node.childrenCount ?? 0;
  const showKids = !!(slot.open && slot.kids && slot.kids.length);
  return (
    <View style={styles.branch} ref={node => { spots.current[id] = node; }}>
      <NodeCard slot={slot} selected={sel === id} hit={hits.has(id)} onPress={() => onSelect(id)} />
      {count > 0 && (
        <Pressable accessibilityLabel={`${slot.open ? 'Collapse' : 'Expand'} ${slot.node.name}'s branch`} disabled={slot.loading} onPress={() => onToggle(id)} style={[styles.toggle, slot.open && styles.toggleOpen]}>
          {slot.loading ? <ActivityIndicator size="small" color={slot.open ? colors.royal : colors.white} /> : slot.open ? <ChevronUp size={11} color={colors.royal} /> : (
            <>
              <AppText weight="extrabold" style={styles.toggleText}>{count}</AppText>
              <ChevronDown size={10} color={colors.white} />
            </>
          )}
        </Pressable>
      )}
      {!!slot.error && (
        <AppText style={styles.err}>{errorMessage(slot.error)} <AppText weight="bold" style={styles.retry} onPress={() => onRetry(id)}>Retry</AppText></AppText>
      )}
      {showKids && slot.kids && (
        <View style={styles.kidsWrap}>
          <View style={styles.stem} />
          <View style={styles.kidsRow}>
            {slot.kids.map((kid, index) => (
              <View key={kid} style={styles.child}>
                <Rail index={index} count={slot.kids?.length || 0} />
                <Branch id={kid} nodes={nodes} sel={sel} hits={hits} spots={spots} onSelect={onSelect} onToggle={onToggle} onRetry={onRetry} />
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function Rail({ index, count }: { index: number; count: number }) {
  if (count <= 1) return <View style={styles.onlyDrop} />;
  return (
    <View style={styles.rail}>
      <View style={index > 0 ? styles.railOn : styles.railOff} />
      <View style={styles.railDrop} />
      <View style={index < count - 1 ? styles.railOn : styles.railOff} />
    </View>
  );
}

function NodeCard({ slot, selected, hit, onPress }: { slot: Slot; selected: boolean; hit: boolean; onPress: () => void }) {
  const root = !!slot.root;
  const off = !slot.node.qualifying && !root;
  const face = root ? styles.faceRoot : off ? styles.faceOff : hit ? styles.faceHit : selected ? styles.faceSel : styles.face;
  const card = (
    <Pressable accessibilityRole="button" accessibilityLabel={`${slot.node.name}${root ? ' (you)' : `, level ${slot.depth}`}. Show details`} onPress={onPress} style={face}>
      {root && <RootFill />}
      {!root && <View style={off ? styles.stripOff : styles.strip} />}
      <View style={root ? styles.avRoot : off ? styles.avOff : styles.av}>
        <AppText weight="extrabold" style={root ? styles.avRootText : styles.avText}>{initials(slot.node.name)}</AppText>
      </View>
      <AppText weight="bold" numberOfLines={1} style={root ? styles.nameRoot : styles.name}>{root ? 'You' : slot.node.name}</AppText>
      <AppText numberOfLines={1} style={root ? styles.metaRoot : styles.meta}>{root ? 'Root' : `L${slot.depth}`} · {slot.node.childrenCount ?? 0} dir · {slot.node.teamSize ?? 0} team</AppText>
    </Pressable>
  );
  if (!root) return card;
  return (
    <View style={styles.rootWrap}>
      <RootHalo />
      {card}
      <View style={styles.crown}><Crown size={13} color="#b7791f" /></View>
    </View>
  );
}

function RootHalo() {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const offset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(offset, {
        toValue: 9,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [offset]);

  return (
    <View
      pointerEvents="none"
      style={styles.rootRing}
      onLayout={event => {
        const w = Math.round(event.nativeEvent.layout.width);
        const h = Math.round(event.nativeEvent.layout.height);
        setBox(current => (current.w === w && current.h === h ? current : { w, h }));
      }}>
      {box.w > 0 && box.h > 0 && (
        <Svg width={box.w} height={box.h}>
          <AnimatedRect
            x={1.5}
            y={1.5}
            width={Math.max(0, box.w - 3)}
            height={Math.max(0, box.h - 3)}
            rx={21}
            fill="none"
            stroke="rgba(24, 84, 199, 0.55)"
            strokeWidth={2}
            strokeDasharray="3 6"
            strokeDashoffset={offset}
          />
        </Svg>
      )}
    </View>
  );
}

function RootFill() {
  return (
    <Svg width="150" height="150" style={styles.rootFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="net-root" x1="0" y1="0" x2="150" y2="55" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#102244" />
          <Stop offset="0.52" stopColor="#1854C7" />
          <Stop offset="0.82" stopColor="#4aa8f0" />
          <Stop offset="1" stopColor="#73C9FF" />
        </LinearGradient>
      </Defs>
      <Rect width="150" height="150" rx="16" fill="url(#net-root)" />
    </Svg>
  );
}

function Detail({ slot, onClose, onCenter, onToggle }: { slot: Slot; onClose: () => void; onCenter: () => void; onToggle: () => void }) {
  const member = slot.node;
  return (
    <View style={styles.detail}>
      <Pressable accessibilityLabel="Close details" onPress={onClose} style={styles.detailX}><X size={16} color={colors.muted} /></Pressable>
      <View style={styles.detailHead}>
        <MiniAvatar name={member.name} on={!!member.qualifying || !!slot.root} large />
        <View style={styles.flex}>
          <AppText weight="bold" style={styles.detailName}>{slot.root ? `${member.name} (you)` : member.name}</AppText>
          <AppText style={styles.personMeta}>{member.referralCode}</AppText>
        </View>
      </View>
      {!slot.root && <Row label="Level" value={String(slot.depth)} />}
      {!slot.root && <Row label="Status" value={member.qualifying ? 'Qualifying' : 'Not qualifying'} />}
      {!slot.root && <Row label="Joined" value={formatDate(member.joinedAt)} />}
      {!slot.root && !!member.leg && <Row label="Side" value={member.leg === 'left' ? 'Left' : 'Right'} />}
      {!slot.root && (
        <View style={styles.detailRow}>
          <AppText style={styles.detailLabel}>Active package</AppText>
          <Amount value={member.activeInvestment} weight="semibold" style={styles.detailValue} />
        </View>
      )}
      <Row label="Direct referrals" value={String(member.childrenCount ?? 0)} />
      <Row label="Team size" value={String(member.teamSize ?? 0)} />
      <View style={styles.detailActions}>
        <Button variant="secondary" onPress={onCenter}>Center in view</Button>
        {(member.childrenCount ?? 0) > 0 && (
          <Button disabled={slot.loading} onPress={onToggle}>{slot.open ? 'Collapse branch' : 'Expand branch'}</Button>
        )}
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <AppText style={styles.detailLabel}>{label}</AppText>
      <AppText weight="semibold" style={styles.detailValue}>{value}</AppText>
    </View>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statLabel}>{label}</AppText>
      <AppText weight="extrabold" style={styles.statValue}>{value}</AppText>
      {!!hint && <AppText style={styles.statHint}>{hint}</AppText>}
    </View>
  );
}

function MiniAvatar({ name, on, large }: { name: string; on: boolean; large?: boolean }) {
  const box = large ? (on ? styles.miniLgOn : styles.miniLgOff) : (on ? styles.miniOn : styles.miniOff);
  return (
    <View style={box}>
      <AppText weight="extrabold" style={large ? styles.miniLgText : styles.miniText}>{initials(name)}</AppText>
      <View style={on ? styles.miniDotOn : styles.miniDotOff} />
    </View>
  );
}

function Pill({ label, on }: { label: string; on: boolean }) {
  return (
    <View style={on ? styles.pillOn : styles.pillOff}>
      <AppText weight="semibold" style={on ? styles.pillOnText : styles.pillOffText}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 28 },
  flex: { flex: 1, minWidth: 0 },
  hero: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 8, overflow: 'hidden' },
  heroCopy: { paddingRight: 108, gap: 8 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerBar: { width: 20, height: 2, borderRadius: 2, backgroundColor: colors.royal },
  kickerText: { color: colors.royal, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase' },
  h1: { color: colors.ink, fontSize: 32, letterSpacing: -1 },
  em: { fontSize: 34, color: colors.royal },
  lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, borderTopWidth: 1, borderTopColor: '#e7eaf1', paddingTop: 8 },
  stat: { width: '50%', paddingTop: 8, paddingRight: 8 },
  statLabel: { color: colors.subtle, fontSize: 12 },
  statValue: { color: colors.ink, fontSize: 18, letterSpacing: -0.3 },
  statHint: { color: colors.subtle, fontSize: 11 },
  card: { backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  pad: { padding: 16, gap: 10 },
  toolbar: { padding: 14, gap: 10, borderBottomWidth: 1, borderBottomColor: '#e7eaf1' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 999, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colors.ink, fontSize: 14, padding: 0 },
  hitCount: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.royal, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  hitCountText: { color: colors.white, fontSize: 11 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.white },
  toolText: { color: colors.ink, fontSize: 13 },
  off: { opacity: 0.55 },
  zoom: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  zoomBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  zoomValue: { minWidth: 46, textAlign: 'center', color: colors.muted, fontSize: 12 },
  canvas: { height: 460, backgroundColor: '#fbfcfe' },
  canvasRow: { flexGrow: 1, justifyContent: 'center', alignItems: 'flex-start' },
  canvasY: { height: 460 },
  treePad: { padding: 28, paddingBottom: 48, alignItems: 'center' },
  loading: { padding: 36, alignItems: 'center', gap: 8 },
  loadingText: { color: colors.muted, fontSize: 14 },
  legend: { flexDirection: 'row', gap: 16, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#e7eaf1' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: colors.muted, fontSize: 12 },
  dotOn: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#22c55e' },
  dotOff: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#cbd5e1' },
  cap: { color: colors.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 16, paddingBottom: 12 },
  branch: { alignItems: 'center' },
  face: { width: 118, alignItems: 'center', paddingTop: 14, paddingBottom: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  faceOff: { width: 118, alignItems: 'center', paddingTop: 14, paddingBottom: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  faceHit: { width: 118, alignItems: 'center', paddingTop: 14, paddingBottom: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: '#f5c84a', backgroundColor: '#fffbea' },
  faceSel: { width: 118, alignItems: 'center', paddingTop: 14, paddingBottom: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.royal, backgroundColor: colors.white },
  faceRoot: { width: 150, alignItems: 'center', paddingTop: 18, paddingBottom: 14, paddingHorizontal: 8, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.royal },
  rootWrap: { alignItems: 'center' },
  rootRing: { position: 'absolute', top: -6, right: -6, bottom: -6, left: -6 },
  rootFill: { position: 'absolute', left: 0, top: 0 },
  strip: { position: 'absolute', top: 0, left: 14, right: 14, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: '#22c55e' },
  stripOff: { position: 'absolute', top: 0, left: 14, right: 14, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: '#cbd5e1' },
  crown: { position: 'absolute', top: -11, left: '50%', marginLeft: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff7dc', borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  av: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.royal, alignItems: 'center', justifyContent: 'center' },
  avOff: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#94a3b8', alignItems: 'center', justifyContent: 'center' },
  avRoot: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  avText: { color: colors.white, fontSize: 11 },
  avRootText: { color: colors.royal, fontSize: 13 },
  name: { color: colors.ink, fontSize: 12, marginTop: 8, maxWidth: 106 },
  nameRoot: { color: colors.white, fontSize: 15, marginTop: 8 },
  meta: { color: colors.subtle, fontSize: 10, marginTop: 2, maxWidth: 106 },
  metaRoot: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 2 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: -8, height: 20, paddingHorizontal: 7, borderRadius: 999, backgroundColor: colors.royal, borderWidth: 2, borderColor: colors.white, zIndex: 2 },
  toggleOpen: { width: 22, paddingHorizontal: 0, justifyContent: 'center', backgroundColor: colors.white, borderColor: '#cddbf0' },
  toggleText: { color: colors.white, fontSize: 10 },
  err: { color: '#c62a2f', fontSize: 11, marginTop: 6, maxWidth: 180, textAlign: 'center' },
  retry: { color: colors.royal, fontSize: 11 },
  kidsWrap: { alignItems: 'center' },
  stem: { width: 2, height: 16, backgroundColor: '#cddbf0' },
  kidsRow: { flexDirection: 'row', alignItems: 'flex-start' },
  child: { alignItems: 'center', paddingHorizontal: 4 },
  rail: { alignSelf: 'stretch', height: 18, flexDirection: 'row' },
  railOn: { flex: 1, borderTopWidth: 2, borderTopColor: '#cddbf0' },
  railOff: { flex: 1 },
  railDrop: { position: 'absolute', left: '50%', marginLeft: -1, top: 0, bottom: 0, width: 2, backgroundColor: '#cddbf0' },
  onlyDrop: { width: 2, height: 18, backgroundColor: '#cddbf0' },
  detail: { margin: 14, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, gap: 6 },
  detailX: { position: 'absolute', top: 12, right: 12, width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  detailHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 36 },
  detailName: { color: colors.ink, fontSize: 16 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f1f4f8' },
  detailLabel: { color: colors.muted, fontSize: 13 },
  detailValue: { color: colors.ink, fontSize: 13 },
  detailActions: { gap: 8, marginTop: 8 },
  empty: { alignItems: 'center', padding: 28, gap: 6 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#eef4ff', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { color: colors.ink, fontSize: 16, textAlign: 'center' },
  emptyBody: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  personName: { color: colors.ink, fontSize: 14 },
  personMeta: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  level: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#e7eaf1', gap: 10 },
  levelTitle: { color: colors.royal, fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingRight: 12, paddingLeft: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  chipOn: { borderColor: colors.royal },
  miniOn: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.royal, alignItems: 'center', justifyContent: 'center' },
  miniOff: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#94a3b8', alignItems: 'center', justifyContent: 'center' },
  miniLgOn: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.royal, alignItems: 'center', justifyContent: 'center' },
  miniLgOff: { width: 50, height: 50, borderRadius: 16, backgroundColor: '#94a3b8', alignItems: 'center', justifyContent: 'center' },
  miniText: { color: colors.white, fontSize: 11 },
  miniLgText: { color: colors.white, fontSize: 14 },
  miniDotOn: { position: 'absolute', right: -2, bottom: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a', borderWidth: 2, borderColor: colors.white },
  miniDotOff: { position: 'absolute', right: -2, bottom: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#cbd5e1', borderWidth: 2, borderColor: colors.white },
  pillOn: { backgroundColor: colors.successSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pillOff: { backgroundColor: '#f4f6f8', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pillOnText: { color: colors.success, fontSize: 11 },
  pillOffText: { color: colors.muted, fontSize: 11 },
});
