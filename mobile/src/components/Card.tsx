import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { colors, radius, shadowSm, space, type } from '../theme'

export default function Card({
  title,
  children,
  style,
}: {
  title?: string
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[styles.card, style]}>
      {title ? (
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: space.lg,
    marginBottom: 14,
    ...shadowSm,
  },
  title: {
    fontSize: type.cardTitle,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: 10,
    letterSpacing: -0.1,
  },
})
