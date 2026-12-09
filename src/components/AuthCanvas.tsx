import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type KeyboardEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand } from './Brand';
import { MeshBackground } from './MeshBackground';

export type FieldMeasurable = {
  measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
};
type Scroller = { scrollTo: (options: { y: number; animated?: boolean }) => void };

const FieldScrollContext = createContext<(target: FieldMeasurable | null) => void>(() => {});

/** Login and register call this on focus so the active input stays above the keyboard. */
export function useScrollFieldIntoView() {
  return useContext(FieldScrollContext);
}

/** Mobile version of the website auth card: wash background, logo, white card. */
export function AuthCanvas({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<Scroller | null>(null);
  const scrollY = useRef(0);
  const keyboardHeight = useRef(0);
  const focusedField = useRef<FieldMeasurable | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const scrollFieldIntoView = useCallback((target: FieldMeasurable | null) => {
    if (target) focusedField.current = target;
    const node = target ?? focusedField.current;
    if (!node) return;
    node.measureInWindow((_x, y, _width, height) => {
      const windowH = Dimensions.get('window').height;
      const screenH = Dimensions.get('screen').height;
      const kb = keyboardHeight.current;
      const resized = Platform.OS === 'android' && kb > 0 && windowH < screenH - kb * 0.5;
      const visibleBottom = (resized ? windowH : windowH - kb) - 20;
      const overlap = y + height + 16 - visibleBottom;
      if (overlap > 8) {
        scrollRef.current?.scrollTo({ y: scrollY.current + overlap, animated: true });
      }
    });
  }, []);

  useEffect(() => {
    const onShow = (event: KeyboardEvent) => {
      keyboardHeight.current = event.endCoordinates.height;
      setKeyboardOpen(true);
      setTimeout(() => scrollFieldIntoView(null), Platform.OS === 'ios' ? 60 : 120);
    };
    const onHide = () => {
      keyboardHeight.current = 0;
      setKeyboardOpen(false);
    };
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollFieldIntoView]);

  return (
    <View style={styles.root}>
      <MeshBackground />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}>
        <FieldScrollContext.Provider value={scrollFieldIntoView}>
          <ScrollView
            ref={scrollRef as never}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScroll={event => {
              scrollY.current = event.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.scroll,
              keyboardOpen && styles.scrollOpen,
              { paddingTop: insets.top + 28, paddingBottom: insets.bottom + (keyboardOpen ? 36 : 28) },
            ]}
            showsVerticalScrollIndicator={false}>
            <View style={styles.brand}>
              <Brand height={40} />
            </View>
            <View style={styles.card}>
              <View style={styles.body}>{children}</View>
            </View>
          </ScrollView>
        </FieldScrollContext.Provider>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fafbfd' },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 },
  scrollOpen: { justifyContent: 'flex-start' },
  brand: { alignItems: 'center', marginBottom: 22 },
  card: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e7eaf1',
    borderRadius: 16,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  body: { padding: 22 },
});
