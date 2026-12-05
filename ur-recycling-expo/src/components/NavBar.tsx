import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getImage } from '../data/images';
import { colors } from '../theme/colors';

export type AppTab = 'home' | 'catalog' | 'camera' | 'chat';

const tabs: {
  key: AppTab;
  label: string;
  icon?: string;
  ionicon?: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'home', label: 'Home', ionicon: 'home' },
  { key: 'catalog', icon: 'catalog-icon', label: 'Catalog' },
  { key: 'camera', icon: 'camera-icon', label: 'Scan' },
  { key: 'chat', icon: 'chat-icon', label: 'Chat' },
];

type Props = {
  selectedTab: AppTab;
  onSelect: (tab: AppTab) => void;
};

export function NavBar({ selectedTab, onSelect }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {tabs.map((tab) => {
        const selected = selectedTab === tab.key;
        return (
          <Pressable
            key={tab.key}
            accessibilityLabel={tab.label}
            onPress={() => onSelect(tab.key)}
            style={styles.tab}
          >
            <View style={[styles.iconWrap, selected && styles.iconSelected]}>
              {tab.ionicon ? (
                <Ionicons
                  name={tab.ionicon}
                  size={26}
                  color={colors.darkGreen}
                />
              ) : (
                <Image
                  source={getImage(tab.icon ?? '')}
                  style={styles.icon}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                />
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.accent,
    paddingHorizontal: 8,
    paddingTop: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSelected: {
    backgroundColor: colors.background,
  },
  icon: {
    width: 28,
    height: 28,
  },
});
