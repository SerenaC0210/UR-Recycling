import Foundation

struct RecyclingMaterial: Identifiable, Hashable {
    let id: String
    let name: String
    let description: String
    let imageName: String
    let iconName: String
    let commonItems: [CommonItem]
    let disposalSteps: [String]
    let binType: String
    let binDescription: String
    let binImageName: String
}

struct CommonItem: Identifiable, Hashable {
    var id: String { name }
    let name: String
    let imageName: String
    let iconName: String
}
