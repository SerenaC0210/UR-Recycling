import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RecyclingMaterial } from '../data/materials';
import { colors } from '../theme/colors';
import { MaterialImage } from './MaterialImage';

type Props = {
  material: RecyclingMaterial;
  onPress: () => void;
};

function MaterialCardComponent({ material, onPress }: Props) {
  return (
    <Pressable onPress={onPress} style={styles.card}>
      <MaterialImage
        imageName={material.imageName}
        iconName={material.iconName as any}
        style={styles.thumb}
      />
      <View style={styles.copy}>
        <Text style={styles.name}>{material.name}</Text>
        <Text style={styles.description} numberOfLines={3}>
          {material.description}
        </Text>
      </View>
    </Pressable>
  );
}

export const MaterialCard = memo(MaterialCardComponent);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: 24,
  },
  thumb: {
    width: 80,
    height: 80,
  },
  copy: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.green,
  },
  description: {
    fontSize: 13,
    color: colors.darkGreen,
  },
});
