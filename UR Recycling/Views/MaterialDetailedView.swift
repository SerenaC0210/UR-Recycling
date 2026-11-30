import SwiftUI

struct MaterialDetailedView: View {
    let material: RecyclingMaterial

    private let columns = [
        GridItem(.flexible(), spacing: 12),
        GridItem(.flexible(), spacing: 12),
        GridItem(.flexible(), spacing: 12)
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {

                AppHeader()

                Text(material.name)
                    .font(.system(
                        size: 28,
                        weight: .bold,
                        design: .rounded
                    ))
                    .foregroundStyle(Color.appGreen)

                commonItemsSection

                disposalSection

                binSection
            }
            .padding()
        }
        .background(Color.appBackground.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
    }

    // Common Items

    private var commonItemsSection: some View {
        VStack(alignment: .leading, spacing: 12) {

            sectionTitle("Commonly Found In:")

            LazyVGrid(columns: columns, spacing: 16) {
                ForEach(material.commonItems) { item in
                    VStack(spacing: 6) {

                        MaterialImage(
                            imageName: item.imageName,
                            iconName: item.iconName
                        )
                        .aspectRatio(1, contentMode: .fit)

                        Text(item.name)
                            .font(.system(
                                size: 12,
                                weight: .medium,
                                design: .rounded
                            ))
                            .foregroundStyle(Color.appDarkGreen)
                            .multilineTextAlignment(.center)
                    }
                    .frame(maxHeight: .infinity, alignment: .top)
                }
            }
        }
    }

    // Disposal Steps

    private var disposalSection: some View {
        VStack(alignment: .leading, spacing: 10) {

            sectionTitle("Disposal Steps")

            ForEach(
                Array(material.disposalSteps.enumerated()),
                id: \.offset
            ) { index, step in

                HStack(alignment: .top, spacing: 8) {
                    Text("\(index + 1).")
                        .fontWeight(.bold)

                    Text(step)
                }
                .font(.system(size: 15, design: .rounded))
                .foregroundStyle(Color.appDarkGreen)
            }
        }
    }

    // Bin Information

    private var binSection: some View {
        VStack(alignment: .leading, spacing: 10) {

            sectionTitle("Bin")

            HStack(alignment: .top, spacing: 16) {

                VStack(alignment: .leading, spacing: 8) {
                    Text(material.binType)
                        .font(.headline)

                    Text(material.binDescription)
                        .font(.system(
                            size: 15,
                            design: .rounded
                        ))
                }
                .foregroundStyle(Color.appDarkGreen)

                Spacer(minLength: 0)

                MaterialImage(
                    imageName: material.binImageName,
                    iconName: "trash"
                )
                .frame(width: 110, height: 110)
            }
        }
    }

    // Section Title

    private func sectionTitle(_ title: String) -> some View {
        Text(title)
            .font(.system(
                size: 20,
                weight: .bold,
                design: .rounded
            ))
            .foregroundStyle(Color.appGreen)
    }
}

#Preview {
    MaterialDetailedView(material: recyclingMaterials[0])
}
