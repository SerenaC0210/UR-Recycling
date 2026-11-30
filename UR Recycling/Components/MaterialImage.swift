import SwiftUI
import UIKit

struct MaterialImage: View {
    let imageName: String
    let iconName: String

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                Color.appCard

                if let image = UIImage(named: imageName) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .padding(8)
                } else {
                    Image(systemName: iconName)
                        .resizable()
                        .scaledToFit()
                        .frame(
                            width: geometry.size.width * 0.45,
                            height: geometry.size.height * 0.45
                        )
                        .foregroundStyle(Color.appGreen)
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }
}
