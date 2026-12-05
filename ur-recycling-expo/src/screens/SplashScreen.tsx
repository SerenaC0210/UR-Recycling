import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { getImage } from '../data/images';
import { colors } from '../theme/colors';

export function SplashScreen() {
  return (
    <View style={styles.container}>
      <Image
        source={getImage('UR-recycling-icon')}
        style={styles.icon}
        contentFit="contain"
        cachePolicy="memory-disk"
      />
      <Text style={styles.title}>UR Recycling</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -50 }],
  },
  icon: {
    width: 150,
    height: 150,
    marginBottom: 16,
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    color: colors.green,
  },
});
