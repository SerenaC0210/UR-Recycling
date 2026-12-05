import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { MaterialCard } from '../components/MaterialCard';
import {
  RecyclingMaterial,
  getMaterialById,
  recyclingMaterials,
} from '../data/materials';
import { colors } from '../theme/colors';
import { CatalogStackParamList } from '../navigation/types';

const RECENT_KEY = 'recentMaterialIDs';

type Props = NativeStackScreenProps<CatalogStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const [searchText, setSearchText] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY).then((value) => {
      if (!value) return;
      setRecentIds(value.split(',').filter(Boolean));
    });
  }, []);

  const recentMaterials = useMemo(
    () =>
      recentIds
        .map((id) => getMaterialById(id))
        .filter((m): m is RecyclingMaterial => Boolean(m)),
    [recentIds],
  );

  const isSearching = searchText.trim().length > 0;

  const filteredMaterials = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return recentMaterials;

    return recyclingMaterials.filter((material) => {
      if (material.name.toLowerCase().includes(query)) return true;
      if (material.description.toLowerCase().includes(query)) return true;
      return material.commonItems.some((item) =>
        item.name.toLowerCase().includes(query),
      );
    });
  }, [searchText, recentMaterials]);

  const openMaterial = useCallback(
    (material: RecyclingMaterial) => {
      const next = [
        material.id,
        ...recentIds.filter((id) => id !== material.id),
      ].slice(0, 5);
      setRecentIds(next);
      navigation.navigate('MaterialDetail', { materialId: material.id });
      void AsyncStorage.setItem(RECENT_KEY, next.join(','));
    },
    [navigation, recentIds],
  );

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <AppHeader />

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.darkGreen} />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Type Here"
          placeholderTextColor={colors.darkGreen}
          style={styles.input}
          autoCorrect={false}
        />
        {searchText.length > 0 && (
          <Pressable onPress={() => setSearchText('')}>
            <Ionicons name="close-circle" size={18} color={colors.darkGreen} />
          </Pressable>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {isSearching ? 'Search Results' : 'Recent Searches'}
        </Text>

        {filteredMaterials.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name={isSearching ? 'search' : 'time-outline'}
              size={30}
              color={colors.green}
            />
            <Text style={styles.emptyTitle}>
              {isSearching ? 'No materials found' : 'No recent searches yet'}
            </Text>
            <Text style={styles.emptyBody}>
              {isSearching
                ? 'Try searching for another material or item.'
                : 'Explore materials to start your recycling journey.'}
            </Text>
          </View>
        ) : (
          filteredMaterials.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              onPress={() => openMaterial(material)}
            />
          ))
        )}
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 999,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.darkGreen,
    padding: 0,
  },
  section: {
    gap: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.green,
  },
  empty: {
    alignItems: 'center',
    gap: 10,
    padding: 24,
    backgroundColor: colors.card,
    borderRadius: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.green,
  },
  emptyBody: {
    fontSize: 14,
    color: colors.darkGreen,
    textAlign: 'center',
  },
});
