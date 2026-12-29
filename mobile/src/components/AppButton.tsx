import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { colors, radius, tap, type } from '../theme'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'inline' | 'inlineDanger'

interface Props {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  disabled?: boolean
  loading?: boolean
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

const isInline = (v: ButtonVariant) => v === 'inline' || v === 'inlineDanger'

export default function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const inactive = disabled || loading
  const inline = isInline(variant)

  const textColor =
    variant === 'primary' || variant === 'danger'
      ? colors.white
      : variant === 'inlineDanger'
        ? colors.clay
        : variant === 'inline'
          ? colors.ink
          : colors.ink

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        inline ? styles.inline : styles.block,
        variant === 'primary' && styles.primary,
        variant === 'primary' && pressed && styles.primaryPressed,
        variant === 'secondary' && styles.secondary,
        variant === 'secondary' && pressed && styles.secondaryPressed,
        variant === 'danger' && styles.danger,
        variant === 'danger' && pressed && styles.dangerPressed,
        variant === 'inline' && styles.inlineIdle,
        variant === 'inline' && pressed && styles.inlinePressed,
        variant === 'inlineDanger' && styles.inlineDanger,
        variant === 'inlineDanger' && pressed && styles.inlineDangerPressed,
        inactive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            variant === 'primary' || variant === 'danger'
              ? colors.white
              : colors.brand
          }
        />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: textColor },
          variant === 'danger' && styles.dangerLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: tap,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  block: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inline: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  label: {
    fontSize: type.body,
    fontWeight: '700',
  },
  primary: {
    backgroundColor: colors.brand,
  },
  primaryPressed: {
    backgroundColor: colors.brandDeep,
  },
  secondary: {
    backgroundColor: colors.paper,
    borderColor: colors.lineStrong,
  },
  secondaryPressed: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brand,
  },
  danger: {
    backgroundColor: colors.clay,
  },
  dangerPressed: {
    backgroundColor: '#7e2a19',
  },
  dangerLabel: {
    fontSize: type.body,
  },
  inlineIdle: {
    backgroundColor: colors.paper,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
  },
  inlinePressed: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brand,
  },
  inlineDanger: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inlineDangerPressed: {
    backgroundColor: colors.clayTint,
  },
  disabled: {
    opacity: 0.5,
  },
})
