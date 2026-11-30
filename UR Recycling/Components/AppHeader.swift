import SwiftUI

struct AppHeader: View {
    var body: some View {
        HStack(spacing: 8) {
            Image("UR-recycling-icon")
                .resizable()
                .scaledToFit()
                .frame(width: 28, height: 28)

            Text("UR Recycling")
                .font(.system(
                    size: 22,
                    weight: .bold,
                    design: .rounded
                ))
                .foregroundStyle(Color.appGreen)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 8)
    }
}

#Preview {
    AppHeader()
        .background(Color.appBackground)
}
