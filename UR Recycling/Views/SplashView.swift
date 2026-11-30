// Landing screen
import SwiftUI

struct SplashView: View {
    var body: some View {
        VStack(spacing: 16) {

            Image("UR-recycling-icon")
                .resizable()
                .scaledToFit()
                .frame(width: 150, height: 150)

            Text("UR Recycling")
                .font(.system(
                    size: 36,
                    weight: .bold,
                    design: .rounded
                ))
                .foregroundStyle(Color.appGreen)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .offset(y: -50)
        .background(Color.appBackground.ignoresSafeArea())
    }
}

#Preview {
    SplashView()
}
