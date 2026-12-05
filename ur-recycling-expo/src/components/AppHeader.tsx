import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getImage } from '../data/images';
import { colors } from '../theme/colors';

type Props = {
  onBack?: () => void;
};

export function AppHeader({ onBack }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Image
          source={getImage('UR-recycling-icon')}
          style={styles.icon}
          contentFit="contain"
          cachePolicy="memory-disk"
        />
        <Text style={styles.title}>UR Recycling</Text>
      </View>
      {onBack ? (
        <Pressable
          onPress={onBack}
          style={styles.back}
          hitSlop={8}
          accessibilityLabel="Back to homepage"
        >
          <Ionicons name="chevron-back" size={22} color={colors.darkGreen} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    justifyContent: 'center',
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  icon: {
    width: 28,
    height: 28,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.green,
  },
  back: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
