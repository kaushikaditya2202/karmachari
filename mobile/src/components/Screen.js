import { ScrollView, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { NAV_HEIGHT } from './Nav';

// Scrollable page that clears the status bar and the floating nav. Pull down to refresh.
export default function Screen({ children, refreshing, onRefresh }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: insets.bottom + NAV_HEIGHT + 40 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[C.moss]} progressBackgroundColor={C.paper} progressViewOffset={insets.top} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}
