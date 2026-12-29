import { StyleSheet, Text, View } from 'react-native'
import { colors, type } from '../theme'
import Logo from './Logo'

export default function AppLoading() {
  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLiveRegion="polite"
      accessibilityLabel="Loading Ojabook"
    >
      <Logo size={44} />
      <Text style={styles.text}>Loading Ojabook...</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  text: {
    color: colors.inkFaint,
    fontSize: type.label,
  },
})
