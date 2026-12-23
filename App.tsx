import { useEffect, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/state/AppContext.tsx';
import { colors } from './src/theme/colors.ts';
import { t, type StringKey } from './src/i18n/strings.ts';
import { Icon, type IconName } from './src/ui/Icon.tsx';
import { SettingsScreen } from './src/screens/SettingsScreen.tsx';
import { LogScreen } from './src/screens/LogScreen.tsx';
import { HomeScreen } from './src/screens/HomeScreen.tsx';
import { CalendarScreen } from './src/screens/CalendarScreen.tsx';
import { StatsScreen } from './src/screens/StatsScreen.tsx';

import type { Tab } from './src/state/AppContext.tsx';

// Layout animations are opt-in on Android, and every tab switch uses the same easing.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
const ease = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
const TABS: { id: Tab; icon: IconName; label: StringKey }[] = [
  { id: 'home', icon: 'home', label: 'home' },
  { id: 'log', icon: 'list', label: 'log' },
  { id: 'calendar', icon: 'calendar', label: 'calendar' },
  { id: 'stats', icon: 'chart', label: 'stats' },
  { id: 'settings', icon: 'settings', label: 'settings' },
];

function Shell() {
  const { lang, ready, data, tab, setTab, canUndo, undo, undoAt } = useApp();
  const [showUndo, setShowUndo] = useState(false);
  useEffect(() => {
    if (!canUndo) return;
    setShowUndo(true);
    const id = setTimeout(() => setShowUndo(false), 9000);
    return () => clearTimeout(id);
  }, [canUndo, undoAt]);
  const insets = useSafeAreaInsets();
  if (!ready) return <View style={s.root} />;
  const current: Tab = data.settings ? tab : 'settings';
  return (
    <View style={[s.root, { direction: lang === 'ar' ? 'rtl' : 'ltr', paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        {current === 'settings' ? <SettingsScreen />
          : current === 'log' ? <LogScreen />
          : current === 'calendar' ? <CalendarScreen />
          : current === 'stats' ? <StatsScreen />
          : <HomeScreen />}
      </View>
      {showUndo && canUndo && data.settings ? (
        <Pressable
          onPress={() => {
            undo();
            setShowUndo(false);
          }}
          style={s.undo}
        >
          <Text style={s.undoText}>{t(lang, 'undoLbl')}</Text>
        </Pressable>
      ) : null}
      {!data.settings ? null : (
      <View style={[s.navWrap, { paddingBottom: 8 + insets.bottom }]}>
        <View style={s.nav}>
          {TABS.map((x) => {
            const on = x.id === current;
            const c = on ? colors.leave : colors.muted;
            return (
              <Pressable key={x.id} style={[s.tab, on ? s.tabOn : null]} onPress={() => {
                  ease();
                  setTab(x.id);
                }} accessibilityState={{ selected: on }}>
                <Icon name={x.icon} color={c} size={21} />
                <Text style={{ color: c, fontSize: 11, marginTop: 3, fontWeight: on ? '700' : '600' }}>{t(lang, x.label)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  navWrap: { paddingHorizontal: 12, paddingTop: 6, backgroundColor: colors.bg },
  nav: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 18 },
  tabOn: { backgroundColor: colors.leave + '18' },
  soon: { color: colors.muted, padding: 24, fontSize: 16 },
  undo: { position: 'absolute', bottom: 100, alignSelf: 'center', backgroundColor: colors.surfaceHi, borderColor: colors.borderHi, borderWidth: 1, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 18 },
  undoText: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
