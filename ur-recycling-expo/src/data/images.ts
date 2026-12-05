/** Metro `require()` asset module ids — compatible with expo-image */
const images: Record<string, number> = {
  'UR-recycling-icon': require('../../assets/materials/UR-recycling-icon.png'),
  'catalog-icon': require('../../assets/materials/catalog-icon.png'),
  'camera-icon': require('../../assets/materials/camera-icon.png'),
  'chat-icon': require('../../assets/materials/chat-icon.png'),
  'plastic-image': require('../../assets/materials/plastic-image.jpg'),
  'aluminum-image': require('../../assets/materials/aluminum-image.jpeg'),
  'cardboard-image': require('../../assets/materials/cardboard-image.jpg'),
  'glass-image': require('../../assets/materials/glass-image.jpeg'),
  'paper-image': require('../../assets/materials/paper-image.jpeg'),
  'steel-image': require('../../assets/materials/steel-image.jpeg'),
  'water-bottles': require('../../assets/materials/water-bottles.jpg'),
  'milk-jugs': require('../../assets/materials/milk-jugs.jpg'),
  'shampoo-bottles': require('../../assets/materials/shampoo-bottles.jpeg'),
  'food-containers': require('../../assets/materials/food-containers.jpeg'),
  'detergent-bottles': require('../../assets/materials/detergent-bottles.jpeg'),
  'yogurt-cup': require('../../assets/materials/yogurt-cup.jpg'),
  'soda-cans': require('../../assets/materials/soda-cans.jpeg'),
  'aluminum-foil': require('../../assets/materials/aluminum-foil.jpeg'),
  'foil-trays': require('../../assets/materials/foil-trays.jpg'),
  'shipping-boxes': require('../../assets/materials/shipping-boxes.jpg'),
  'cereal-boxes': require('../../assets/materials/cereal-boxes.jpg'),
  'paper-tubes': require('../../assets/materials/paper-tubes.jpeg'),
  'glass-bottles': require('../../assets/materials/glass-bottles.jpg'),
  'food-jars': require('../../assets/materials/food-jars.jpeg'),
  newspapers: require('../../assets/materials/newspapers.jpg'),
  magazines: require('../../assets/materials/magazines.jpg'),
  notebooks: require('../../assets/materials/notebooks.jpg'),
  'paper-bags': require('../../assets/materials/paper-bags.jpeg'),
  'soup-cans': require('../../assets/materials/soup-cans.jpg'),
  'coffee-tins': require('../../assets/materials/coffee-tins.jpeg'),
};

export function getImage(name: string): number | undefined {
  return images[name];
}
