import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { getImage } from '../data/images';
import { colors } from '../theme/colors';

type Props = {
  imageName: string;
  iconName: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
};

function MaterialImageComponent({ imageName, iconName, style }: Props) {
  const source = getImage(imageName);

  return (
    <View style={[styles.container, style]}>
      {source ? (
        <Image
          source={source}
          style={styles.image}
          contentFit="contain"
          cachePolicy="memory-disk"
          recyclingKey={imageName}
          transition={0}
        />
      ) : (
        <Ionicons name={iconName} size={36} color={colors.green} />
      )}
    </View>
  );
}

export const MaterialImage = memo(MaterialImageComponent);

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
