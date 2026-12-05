import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { MaterialImage } from '../components/MaterialImage';
import { getMaterialById } from '../data/materials';
import { CatalogStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<CatalogStackParamList, 'MaterialDetail'>;

export function MaterialDetailScreen({ navigation, route }: Props) {
  const material = getMaterialById(route.params.materialId);

  if (!material) {
    return (
      <View style={styles.missing}>
        <AppHeader onBack={() => navigation.goBack()} />
        <Text style={styles.sectionTitle}>Material not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <AppHeader onBack={() => navigation.goBack()} />
      <Text style={styles.title}>{material.name}</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Commonly Found In:</Text>
        <View style={styles.grid}>
          {material.commonItems.map((item) => (
            <View key={item.name} style={styles.item}>
              <MaterialImage
                imageName={item.imageName}
                iconName={item.iconName as any}
                style={styles.itemImage}
              />
              <Text style={styles.itemName}>{item.name}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Disposal Steps</Text>
        {material.disposalSteps.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <Text style={styles.stepIndex}>{index + 1}.</Text>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Bin</Text>
        <View style={styles.binRow}>
          <View style={styles.binCopy}>
            <Text style={styles.binType}>{material.binType}</Text>
            <Text style={styles.binDescription}>{material.binDescription}</Text>
          </View>
          <MaterialImage
            imageName={material.binImageName}
            iconName="trash-outline"
            style={styles.binImage}
          />
        </View>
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
  missing: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.green,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.green,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  item: {
    width: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
  },
  itemImage: {
    width: '100%',
    aspectRatio: 1,
  },
  itemName: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.darkGreen,
    textAlign: 'center',
  },
  stepRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepIndex: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.darkGreen,
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    color: colors.darkGreen,
  },
  binRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'flex-start',
  },
  binCopy: {
    flex: 1,
    gap: 8,
  },
  binType: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.darkGreen,
  },
  binDescription: {
    fontSize: 15,
    color: colors.darkGreen,
  },
  binImage: {
    width: 110,
    height: 110,
  },
});
