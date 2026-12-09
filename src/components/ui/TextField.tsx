import { forwardRef, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useScrollFieldIntoView, type FieldMeasurable } from '../AuthCanvas';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/fonts';
import { AppText } from './AppText';

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
};

type FieldHandle = { focus: () => void };

export const TextField = forwardRef<FieldHandle, Props>(function TextFieldInput(
  { label, error, hint, required, secureTextEntry, style, ...rest },
  ref,
) {
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  const fieldRef = useRef<FieldMeasurable | null>(null);
  const scrollFieldIntoView = useScrollFieldIntoView();
  const isPassword = secureTextEntry;

  return (
    <View ref={fieldRef as never} collapsable={false} style={styles.field}>
      <AppText weight="semibold" style={styles.label}>
        {label}
        {required ? <AppText style={styles.req}> *</AppText> : null}
      </AppText>
      <View style={styles.wrap}>
        <TextInput
          ref={ref as never}
          {...rest}
          secureTextEntry={isPassword && !show}
          placeholderTextColor={colors.subtle}
          onFocus={e => {
            setFocused(true);
            rest.onFocus?.(e);
            setTimeout(() => scrollFieldIntoView(fieldRef.current), Platform.OS === 'ios' ? 280 : 160);
          }}
          onBlur={e => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            styles.input,
            focused && styles.focused,
            !!error && styles.invalid,
            isPassword && styles.inputPad,
            style,
          ]}
        />
        {isPassword && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={show ? 'Hide password' : 'Show password'}
            onPress={() => setShow(s => !s)}
            style={styles.addon}
            hitSlop={6}>
            {show ? <EyeOff size={18} color={colors.muted} /> : <Eye size={18} color={colors.muted} />}
          </Pressable>
        )}
      </View>
      {!!hint && !error && <AppText style={styles.hint}>{hint}</AppText>}
      {!!error && <AppText style={styles.error}>{error}</AppText>}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13.5, color: colors.label },
  req: { color: colors.danger },
  wrap: { position: 'relative' },
  input: {
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 11,
    backgroundColor: colors.white,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  inputPad: { paddingRight: 44 },
  focused: {
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  invalid: {
    borderColor: colors.danger,
    shadowColor: colors.danger,
    shadowOpacity: 0.08,
  },
  addon: {
    position: 'absolute',
    right: 5,
    top: 5,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  hint: { color: colors.muted, fontSize: 12.5 },
  error: { color: colors.danger, fontSize: 12.5 },
});
