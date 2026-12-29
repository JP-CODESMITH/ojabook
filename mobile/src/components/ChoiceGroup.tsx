import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, radius, tap, type } from '../theme'

export interface ChoiceOption<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  label: string
  options: readonly ChoiceOption<T>[]
  value: T
  onChange: (value: T) => void
  tone?: 'brand' | 'clay'
  disabled?: boolean
}

/**
 * A radio group rendered as tappable chips. Chosen over a native picker so
 * every option is visible, works the same on both platforms and keeps a
 * radio-group contract for screen readers.
 */
export default function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  tone = 'brand',
  disabled = false,
}: Props<T>) {
  return (
    <View
      style={styles.wrap}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            style={({ pressed }) => [
              styles.chip,
              selected && tone === 'brand' && styles.selectedBrand,
              selected && tone === 'clay' && styles.selectedClay,
              pressed && !selected && styles.pressed,
              disabled && styles.disabled,
              selected && pressed && styles.selectedPressed,
            ]}
          >
            <Text
              style={[
                styles.text,
                selected && styles.selectedText,
                disabled && styles.disabledText,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: tap,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedBrand: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  selectedClay: {
    backgroundColor: colors.clay,
    borderColor: colors.clay,
  },
  selectedPressed: {
    opacity: 0.85,
  },
  pressed: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brand,
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.inkSoft,
  },
  selectedText: {
    color: colors.white,
  },
  disabledText: {
    color: colors.inkFaint,
  },
})
