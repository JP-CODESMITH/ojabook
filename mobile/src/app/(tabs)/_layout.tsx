import { Tabs } from 'expo-router'
import type { ColorValue } from 'react-native'
import AppHeader from '../../components/AppHeader'
import Icon, { type IconName } from '../../components/Icons'
import { jobsEnabled } from '../../lib/ledger'
import { useLedger } from '../../lib/store'
import { colors, type } from '../../theme'

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} color={color} />
  }
}

export default function TabsLayout() {
  const { ledger } = useLedger()
  const showJobs = jobsEnabled(ledger)

  return (
    <Tabs
      screenOptions={{
        header: () => <AppHeader />,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarStyle: {
          backgroundColor: colors.paperRaised,
          borderTopColor: colors.lineStrong,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: type.tiny,
          fontWeight: '700',
        },
        sceneStyle: { backgroundColor: colors.paper },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: tabIcon('home') }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: 'Jobs',
          tabBarIcon: tabIcon('jobs'),
          href: showJobs ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="add"
        options={{ title: 'Add', tabBarIcon: tabIcon('add') }}
      />
      <Tabs.Screen
        name="debts"
        options={{ title: 'Debts', tabBarIcon: tabIcon('debts') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'History', tabBarIcon: tabIcon('history') }}
      />
    </Tabs>
  )
}
