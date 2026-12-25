import { useEffect, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/state/AppContext.tsx';
import { useStyles } from './src/ui/common.tsx';
import { colors } from './src/theme/colors.ts';
import { t, type StringKey } from './src/i18n/strings.ts';
import { Icon, type IconName } from './src/ui/Icon.tsx';
import { SettingsScreen } from './src/screens/SettingsScreen.tsx';
import { LogScreen } from './src/screens/LogScreen.tsx';
import { HomeScreen } from './src/screens/HomeScreen.tsx';
import { CalendarScreen } from './src/screens/CalendarScreen.tsx';
import { StatsScreen } from './src/screens/StatsScreen.tsx';
import { WidgetsScreen } from './src/screens/WidgetsScreen.tsx';
import { DateSheetHost } from './src/ui/DateSheet.tsx';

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
  { id: 'widgets', icon: 'grid', label: 'wTab' },
  { id: 'settings', icon: 'settings', label: 'settings' },
];

function Shell() {
  const { lang, ready, data, tab, setTab, canUndo, undo, undoAt } = useApp();
  const s = useStyles(makeStyles);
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
          : current === 'widgets' ? <WidgetsScreen />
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
      <View style={[s.navWrap, { paddingBottom: 6 + insets.bottom }]}>
        <View style={s.navRule} />
        <View style={s.nav}>
          {TABS.map((x) => {
            const on = x.id === current;
            const c = on ? colors.text : colors.muted;
            return (
              <Pressable key={x.id} style={s.tab} onPress={() => {
                  ease();
                  setTab(x.id);
                }} accessibilityRole="tab" accessibilityLabel={t(lang, x.label)} accessibilityState={{ selected: on }}>
                <View style={[s.tabBar, on ? { backgroundColor: colors.text } : null]} />
                <Icon name={x.icon} color={c} size={19} />
                <Text style={{ color: c, fontSize: 10.5, marginTop: 3, fontWeight: on ? '700' : '500' }}>{t(lang, x.label)}</Text>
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
        <DateSheetHost>
          <Shell />
        </DateSheetHost>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const makeStyles = () =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  navWrap: { paddingTop: 0, backgroundColor: colors.bg },
  navRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  nav: { flexDirection: 'row', paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: 'center', paddingTop: 7, paddingBottom: 4 },
  tabBar: { position: 'absolute', top: 0, height: 2, width: 26, borderRadius: 1, backgroundColor: 'transparent' },
  soon: { color: colors.muted, padding: 24, fontSize: 16 },
  undo: { position: 'absolute', bottom: 96, alignSelf: 'center', backgroundColor: colors.surfaceHi, borderRadius: 4, paddingVertical: 9, paddingHorizontal: 18 },
  undoText: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
