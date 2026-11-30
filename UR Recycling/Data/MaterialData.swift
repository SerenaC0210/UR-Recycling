import Foundation

let recyclingMaterials: [RecyclingMaterial] = [

    // Plastic

    RecyclingMaterial(
        id: "plastic",
        name: "Plastic",
        description: "Commonly used for water bottles, food containers, and packaging. Recycling rules vary by plastic type.",
        imageName: "plastic-image",
        iconName: "waterbottle",
        commonItems: [
            CommonItem(
                name: "Water Bottles",
                imageName: "water-bottles",
                iconName: "waterbottle"
            ),
            CommonItem(
                name: "Milk Jugs",
                imageName: "milk-jugs",
                iconName: "waterbottle"
            ),
            CommonItem(
                name: "Shampoo Bottles",
                imageName: "shampoo-bottles",
                iconName: "waterbottle"
            ),
            CommonItem(
                name: "Food Containers",
                imageName: "food-containers",
                iconName: "takeoutbag.and.cup.and.straw"
            ),
            CommonItem(
                name: "Detergent Bottles",
                imageName: "detergent-bottles",
                iconName: "waterbottle"
            ),
            CommonItem(
                name: "Yogurt Cups",
                imageName: "yogurt-cup",
                iconName: "cup.and.saucer"
            )
        ],
        disposalSteps: [
            "Check whether the plastic type is accepted.",
            "Empty and rinse the container.",
            "Follow local guidelines for caps and lids.",
            "Place accepted plastics in the recycling bin."
        ],
        binType: "Recycling",
        binDescription: "Place accepted plastic containers in the designated recycling bin.",
        binImageName: "recycling_bin"
    ),

    // Aluminum

    RecyclingMaterial(
        id: "aluminum",
        name: "Aluminum",
        description: "A lightweight metal commonly found in beverage cans, food containers, and foil.",
        imageName: "aluminum-image",
        iconName: "cylinder",
        commonItems: [
            CommonItem(
                name: "Soda Cans",
                imageName: "soda-cans",
                iconName: "cylinder"
            ),
            CommonItem(
                name: "Aluminum Foil",
                imageName: "aluminum-foil",
                iconName: "square.stack"
            ),
            CommonItem(
                name: "Foil Trays",
                imageName: "foil-trays",
                iconName: "tray"
            )
        ],
        disposalSteps: [
            "Empty all remaining liquids or food.",
            "Rinse off any residue.",
            "Check whether foil and trays are accepted.",
            "Place accepted items in the recycling bin."
        ],
        binType: "Recycling",
        binDescription: "Recycle accepted, clean aluminum items.",
        binImageName: "recycling_bin"
    ),

    // Cardboard

    RecyclingMaterial(
        id: "cardboard",
        name: "Cardboard",
        description: "A common material used for shipping boxes and packaging.",
        imageName: "cardboard-image",
        iconName: "shippingbox",
        commonItems: [
            CommonItem(
                name: "Shipping Boxes",
                imageName: "shipping-boxes",
                iconName: "shippingbox"
            ),
            CommonItem(
                name: "Cereal Boxes",
                imageName: "cereal-boxes",
                iconName: "shippingbox"
            ),
            CommonItem(
                name: "Paper Tubes",
                imageName: "paper-tubes",
                iconName: "cylinder"
            )
        ],
        disposalSteps: [
            "Remove plastic and foam packaging.",
            "Separate heavily soiled cardboard.",
            "Flatten the cardboard boxes.",
            "Place clean, dry cardboard in the designated bin."
        ],
        binType: "Recycling",
        binDescription: "Place flattened, clean cardboard in the designated collection bin.",
        binImageName: "recycling_bin"
    ),

    // Glass

    RecyclingMaterial(
        id: "glass",
        name: "Glass",
        description: "Commonly used for beverage bottles and food jars. Recycling depends on local guidelines.",
        imageName: "glass-image",
        iconName: "wineglass",
        commonItems: [
            CommonItem(
                name: "Glass Bottles",
                imageName: "glass-bottles",
                iconName: "waterbottle"
            ),
            CommonItem(
                name: "Food Jars",
                imageName: "food-jars",
                iconName: "cylinder"
            )
        ],
        disposalSteps: [
            "Check whether glass containers are accepted.",
            "Empty and rinse the container.",
            "Follow local guidelines for lids.",
            "Place accepted glass in the designated collection bin."
        ],
        binType: "Recycling",
        binDescription: "Recycle accepted glass bottles and jars. Broken glass may require separate disposal.",
        binImageName: "recycling_bin"
    ),

    // Paper

    RecyclingMaterial(
        id: "paper",
        name: "Paper",
        description: "Commonly found in academic materials, newspapers, and office supplies.",
        imageName: "paper-image",
        iconName: "doc.on.doc",
        commonItems: [
            CommonItem(
                name: "Newspapers",
                imageName: "newspapers",
                iconName: "newspaper"
            ),
            CommonItem(
                name: "Magazines",
                imageName: "magazines",
                iconName: "book.closed"
            ),
            CommonItem(
                name: "Notebooks",
                imageName: "notebooks",
                iconName: "book"
            ),
            CommonItem(
                name: "Paper Bags",
                imageName: "paper-bags",
                iconName: "bag"
            )
        ],
        disposalSteps: [
            "Make sure the paper is clean and dry.",
            "Remove non-paper components when required.",
            "Separate food-contaminated paper.",
            "Place accepted paper in the recycling bin."
        ],
        binType: "Recycling",
        binDescription: "Place clean, dry, accepted paper products in the designated recycling bin.",
        binImageName: "recycling_bin"
    ),

    // Steel

    RecyclingMaterial(
        id: "steel",
        name: "Steel",
        description: "A durable metal commonly used in canned food containers.",
        imageName: "steel-image",
        iconName: "cylinder",
        commonItems: [
            CommonItem(
                name: "Soup/Vegetable Cans",
                imageName: "soup-cans",
                iconName: "cylinder"
            ),
            CommonItem(
                name: "Coffee Tins",
                imageName: "coffee-tins",
                iconName: "cylinder"
            )
        ],
        disposalSteps: [
            "Empty the container.",
            "Rinse away food residue.",
            "Follow local guidelines for metal lids.",
            "Place accepted metal cans in the recycling bin."
        ],
        binType: "Recycling",
        binDescription: "Place clean, accepted steel food cans in the recycling bin.",
        binImageName: "recycling_bin"
    )
]
