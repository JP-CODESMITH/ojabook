import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import AppLoading from '../components/AppLoading'
import Onboarding from '../components/Onboarding'
import { useLedger } from '../lib/store'
import { colors } from '../theme'

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </SafeAreaProvider>
  )
}

function RootNavigator() {
  const { ledger, ready, setBizType } = useLedger()

  if (!ready) return <AppLoading />

  if (!ledger.bizType) return <Onboarding onDone={setBizType} />

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="edit/[id]"
        options={{
          headerShown: true,
          title: 'Edit record',
          headerStyle: { backgroundColor: colors.brand },
          headerTintColor: colors.white,
          headerTitleStyle: { fontWeight: '800' },
          headerShadowVisible: false,
        }}
      />
    </Stack>
  )
}
