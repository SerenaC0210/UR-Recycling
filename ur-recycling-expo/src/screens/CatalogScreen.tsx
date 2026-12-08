import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { MaterialImage } from '../components/MaterialImage';
import { RecyclingMaterial, recyclingMaterials } from '../data/materials';
import { CatalogStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

const RECENT_KEY = 'recentMaterialIDs';

const SPECIAL_ITEM_IDS = ['ink-cartridges', 'batteries'];

const regularMaterials = recyclingMaterials.filter(
  (material) => !SPECIAL_ITEM_IDS.includes(material.id)
);

const specialMaterials = recyclingMaterials.filter(
  (material) => SPECIAL_ITEM_IDS.includes(material.id)
);

type Props = NativeStackScreenProps<CatalogStackParamList, 'Catalog'>;

export function CatalogScreen({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const gap = 20;
  const tile = (width - 32 - gap) / 2;

  const openMaterial = (material: RecyclingMaterial) => {
    navigation.navigate('MaterialDetail', { materialId: material.id });
    // Persist recent list off the critical path so taps feel instant
    void (async () => {
      const stored = await AsyncStorage.getItem(RECENT_KEY);
      const ids = stored ? stored.split(',').filter(Boolean) : [];
      const next = [
        material.id,
        ...ids.filter((id) => id !== material.id),
      ].slice(0, 5);
      await AsyncStorage.setItem(RECENT_KEY, next.join(','));
    })();
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      <AppHeader />

      <Text style={styles.title}>All Materials</Text>

      <View style={styles.grid}>
        {regularMaterials.map((material) => (
          <Pressable
            key={material.id}
            onPress={() => openMaterial(material)}
            style={{ width: tile, gap: 8 }}
          >
            <MaterialImage
              imageName={material.imageName}
              iconName={material.iconName as any}
              style={{ width: tile, height: tile }}
            />
            <Text style={styles.name}>{material.name}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.title}>Special Items</Text>
      
      <View style={styles.grid}>
        {specialMaterials.map((material) => (
          <Pressable
            key={material.id}
            onPress={() => openMaterial(material)}
            style={{ width: tile, gap: 8 }}
          >
            <MaterialImage
              imageName={material.imageName}
              iconName={material.iconName as any}
              style={{ width: tile, height: tile }}
            />
            <Text style={styles.name}>{material.name}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 20,
    paddingBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.green,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.darkGreen,
    textAlign: 'center',
  },
});
