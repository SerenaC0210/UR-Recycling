import type { NavigationContainerRef } from '@react-navigation/native';
import type { CatalogId } from '../api/scanner';
import type { CatalogStackParamList } from './types';

export function openScannerCatalog(
  navigation: Pick<NavigationContainerRef<CatalogStackParamList>, 'isReady' | 'navigate'>,
  materialId?: CatalogId,
): boolean {
  if (!navigation.isReady()) return false;
  navigation.navigate('Catalog');
  if (materialId) navigation.navigate('MaterialDetail', { materialId });
  return true;
}
