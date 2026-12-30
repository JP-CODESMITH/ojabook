import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BIZ_TYPES, type BizType } from '../lib/ledger'
import { colors, radius, space, tap, type } from '../theme'
import AppButton from './AppButton'

const SLIDES = [
  {
    title: 'Know your money',
    body: 'Ojabook keeps a simple cash book for your business. Record sales, expenses and who still owes you, right on this phone.',
  },
  {
    title: 'See how the business is doing',
    body: 'Cash in, money spent and profit are worked out for you. Later payments land on the day they arrive, so the numbers stay honest.',
  },
  {
    title: 'What do you do?',
    body: 'Pick the one that fits best. This only sets up the app: goods sellers get the sales ledger, service providers also get Jobs.',
  },
]

export default function Onboarding({
  onDone,
}: {
  onDone: (bizType: BizType) => void
}) {
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState<BizType | null>(null)
  const last = step === SLIDES.length - 1

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.progress}>
            Step {step + 1} of {SLIDES.length}
          </Text>
          <Text style={styles.title} accessibilityRole="header">
            {SLIDES[step].title}
          </Text>
          <Text style={styles.body}>{SLIDES[step].body}</Text>

          {last ? (
            <View
              style={styles.choices}
              accessibilityRole="radiogroup"
              accessibilityLabel="Business type"
            >
              {BIZ_TYPES.map((option) => {
                const selected = choice === option.value
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setChoice(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={({ pressed }) => [
                      styles.choice,
                      selected && styles.choiceSelected,
                      pressed && styles.choicePressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        selected && styles.choiceTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          ) : null}

          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={[styles.dot, i === step && styles.dotActive]}
              />
            ))}
          </View>

          <View style={styles.actions}>
            {step > 0 ? (
              <AppButton
                label="Back"
                variant="secondary"
                onPress={() => setStep((s) => s - 1)}
              />
            ) : null}
            {!last ? (
              <AppButton
                label="Next"
                onPress={() => setStep((s) => s + 1)}
              />
            ) : (
              <AppButton
                label="Continue"
                disabled={!choice}
                onPress={() => choice && onDone(choice)}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: space.lg,
  },
  card: {
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: 14,
  },
  progress: {
    fontSize: type.tiny,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
  },
  body: {
    fontSize: type.body,
    lineHeight: 23,
    color: colors.inkSoft,
  },
  choices: {
    gap: 10,
  },
  choice: {
    minHeight: tap + 4,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
  },
  choiceSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brandTint,
  },
  choicePressed: {
    opacity: 0.85,
  },
  choiceText: {
    fontSize: type.body,
    fontWeight: '700',
    color: colors.ink,
  },
  choiceTextSelected: {
    color: colors.brandDeep,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.lineStrong,
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.brand,
  },
  actions: {
    gap: 8,
  },
})
