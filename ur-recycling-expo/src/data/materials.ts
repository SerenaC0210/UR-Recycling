export type CommonItem = {
  name: string;
  imageName: string;
  iconName: string;
};

export type RecyclingMaterial = {
  id: string;
  name: string;
  description: string;
  imageName: string;
  iconName: string;
  commonItems: CommonItem[];
  disposalSteps: string[];
  binType: string;
  binDescription: string;
  binImageName: string;
};

export const recyclingMaterials: RecyclingMaterial[] = [
  {
    id: 'plastic',
    name: 'Plastic',
    description:
      'Commonly found in water bottles from campus vending machines, beverage containers from campus dining locations, and toiletries used in residence halls.',
    imageName: 'plastic-image',
    iconName: 'water-outline',
    commonItems: [
      { name: 'Water Bottles', imageName: 'water-bottles', iconName: 'water-outline' },
      { name: 'Milk Jugs', imageName: 'milk-jugs', iconName: 'water-outline' },
      { name: 'Shampoo Bottles', imageName: 'shampoo-bottles', iconName: 'water-outline' },
      { name: 'Food Containers', imageName: 'food-containers', iconName: 'fast-food-outline' },
      { name: 'Detergent Bottles', imageName: 'detergent-bottles', iconName: 'water-outline' },
      { name: 'Yogurt Cups', imageName: 'yogurt-cup', iconName: 'cafe-outline' },
    ],
    disposalSteps: [
      'Check whether the plastic type is accepted.',
      'Empty and rinse the container.',
      'Remove straws and other non-recyclable items.',
      'Place accepted plastics in a campus Containers recycling bin.',
    ],
    binType: 'Recycling',
    binDescription:
      'Use the Containers recycling bins located throughout River Campus, including residence halls and academic buildings.',
    binImageName: 'recycling_bin',
  },
  {
    id: 'aluminum',
    name: 'Aluminum',
    description:
      'A lightweight metal commonly found in beverage cans, food containers, and foil. Commonly found in soda and energy drink cans from campus vending machines, dining locations, and Hillside Market.',
    imageName: 'aluminum-image',
    iconName: 'ellipse-outline',
    commonItems: [
      { name: 'Soda Cans', imageName: 'soda-cans', iconName: 'ellipse-outline' },
      { name: 'Aluminum Foil', imageName: 'aluminum-foil', iconName: 'layers-outline' },
      { name: 'Foil Trays', imageName: 'foil-trays', iconName: 'file-tray-outline' },
    ],
    disposalSteps: [
      'Empty all remaining liquids or food.',
      'Rinse off any residue.',
      'Make sure aluminum foil is clean before recycling.',
      'Place accepted items in a campus Containers recycling bin.',
    ],
    binType: 'Recycling',
    binDescription: 'Recycle accepted, clean aluminum items.',
    binImageName: 'recycling_bin',
  },
  {
    id: 'cardboard',
    name: 'Cardboard',
    description: 'A common material used for shipping boxes and packaging.',
    imageName: 'cardboard-image',
    iconName: 'cube-outline',
    commonItems: [
      { name: 'Shipping Boxes', imageName: 'shipping-boxes', iconName: 'cube-outline' },
      { name: 'Cereal Boxes', imageName: 'cereal-boxes', iconName: 'cube-outline' },
      { name: 'Paper Tubes', imageName: 'paper-tubes', iconName: 'ellipse-outline' },
    ],
    disposalSteps: [
      'Remove plastic and foam packaging.',
      'Separate heavily soiled cardboard.',
      'Flatten the cardboard boxes.',
      'Place clean, dry cardboard in the designated bin.',
    ],
    binType: 'Recycling',
    binDescription:
      'Place flattened, clean cardboard in the designated collection bin.',
    binImageName: 'recycling_bin',
  },
  {
    id: 'glass',
    name: 'Glass',
    description:
      'Commonly used for beverage bottles and food jars.',
    imageName: 'glass-image',
    iconName: 'wine-outline',
    commonItems: [
      { name: 'Glass Bottles', imageName: 'glass-bottles', iconName: 'water-outline' },
      { name: 'Food Jars', imageName: 'food-jars', iconName: 'ellipse-outline' },
    ],
    disposalSteps: [
      'Empty and rinse the container.',
      'Keep laboratory glassware and broken glass separate.',
      'Place accepted glass in the designated recycling bin.',
    ],
    binType: 'Recycling',
    binDescription:
      'Recycle accepted glass bottles and jars. Broken glass may require separate disposal.',
    binImageName: 'recycling_bin',
  },
  {
    id: 'paper',
    name: 'Paper',
    description:
      'Commonly found in academic materials, newspapers, and office supplies.',
    imageName: 'paper-image',
    iconName: 'documents-outline',
    commonItems: [
      { name: 'Newspapers', imageName: 'newspapers', iconName: 'newspaper-outline' },
      { name: 'Magazines', imageName: 'magazines', iconName: 'book-outline' },
      { name: 'Notebooks', imageName: 'notebooks', iconName: 'book-outline' },
      { name: 'Paper Bags', imageName: 'paper-bags', iconName: 'bag-outline' },
    ],
    disposalSteps: [
      'Make sure the paper is clean and dry.',
      'Remove non-paper components when required.',
      'Separate food-contaminated paper.',
      'Place accepted paper in the recycling bin.',
    ],
    binType: 'Recycling',
    binDescription:
      'Place clean, dry, accepted paper products in the designated recycling bin.',
    binImageName: 'recycling_bin',
  },
  {
    id: 'steel',
    name: 'Steel',
    description: 'A durable metal commonly used in canned food containers.',
    imageName: 'steel-image',
    iconName: 'ellipse-outline',
    commonItems: [
      {
        name: 'Soup/Vegetable Cans',
        imageName: 'soup-cans',
        iconName: 'ellipse-outline',
      },
      { name: 'Coffee Tins', imageName: 'coffee-tins', iconName: 'ellipse-outline' },
    ],
    disposalSteps: [
      'Empty the container.',
      'Rinse away food residue.',
      'Place accepted metal cans in the recycling bin.',
    ],
    binType: 'Recycling',
    binDescription:
      'Place clean, accepted steel food cans in the recycling bin.',
    binImageName: 'recycling_bin',
  },
];

export function getMaterialById(id: string): RecyclingMaterial | undefined {
  return recyclingMaterials.find((material) => material.id === id);
}
