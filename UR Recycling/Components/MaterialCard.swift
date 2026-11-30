import SwiftUI

struct MaterialCard: View {
    let material: RecyclingMaterial

    var body: some View {
        HStack(spacing: 12) {
            MaterialImage(
                imageName: material.imageName,
                iconName: material.iconName
            )
            .frame(width: 80, height: 80)

            VStack(alignment: .leading, spacing: 6) {
                Text(material.name)
                    .font(.system(
                        size: 20,
                        weight: .bold,
                        design: .rounded
                    ))
                    .foregroundStyle(Color.appGreen)

                Text(material.description)
                    .font(.system(size: 13, design: .rounded))
                    .foregroundStyle(Color.appDarkGreen)
                    .multilineTextAlignment(.leading)
            }

            Spacer(minLength: 0)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.appCard)
        .clipShape(RoundedRectangle(cornerRadius: 24))
    }
}
