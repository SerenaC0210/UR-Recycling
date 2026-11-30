import SwiftUI

struct MaterialsView: View {
    @Environment(\.dismiss) private var dismiss
    
    let onSelect: (RecyclingMaterial) -> Void

    private let columns = [
        GridItem(.flexible(), spacing: 20),
        GridItem(.flexible(), spacing: 20)
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {

                AppHeader()
                    .overlay(alignment: .leading) {
                        Button {
                            dismiss()
                        } label: {
                            Image(systemName: "chevron.left")
                                .font(.system(size: 20, weight: .semibold))
                                .foregroundStyle(Color.appDarkGreen)
                                .frame(width: 44, height: 44)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Back to homepage")
                    }

                Text("All Materials")
                    .font(.system(
                        size: 24,
                        weight: .bold,
                        design: .rounded
                    ))
                    .foregroundStyle(Color.appGreen)

                LazyVGrid(columns: columns, spacing: 24) {
                    ForEach(recyclingMaterials) { material in

                        Button {
                            onSelect(material)
                        } label: {
                            VStack(spacing: 8) {

                                MaterialImage(
                                    imageName: material.imageName,
                                    iconName: material.iconName
                                )
                                .aspectRatio(1, contentMode: .fit)

                                Text(material.name)
                                    .font(.system(
                                        size: 16,
                                        weight: .semibold,
                                        design: .rounded
                                    ))
                                    .foregroundStyle(Color.appDarkGreen)
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .padding()
        }
        .background(Color.appBackground.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden(true)
    }
}

#Preview {
    MaterialsView(onSelect: { material in
        print(material.name)
    })
}
