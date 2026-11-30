import SwiftUI

struct ContentView: View {

    @State private var selectedTab: AppTab = .catalog
    @State private var catalogPath = NavigationPath()

    var body: some View {
        TabView(selection: $selectedTab) {

            HomeView(navigationPath: $catalogPath)
                .tag(AppTab.catalog)
                .toolbarVisibility(.hidden, for: .tabBar)

            placeholderView(
                title: "Camera",
                iconName: "camera"
            )
            .tag(AppTab.camera)
            .toolbarVisibility(.hidden, for: .tabBar)

            placeholderView(
                title: "Chat",
                iconName: "bubble.left.and.bubble.right"
            )
            .tag(AppTab.chat)
            .toolbarVisibility(.hidden, for: .tabBar)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            NavBar(
                selectedTab: $selectedTab,
                onCatalogTap: {
                    var newPath = NavigationPath()
                    newPath.append("allMaterials")
                    catalogPath = newPath
                },
                isHomePage: selectedTab == .catalog && catalogPath.isEmpty
            )
        }
    }

    // Temp placeholders for camera and chatbot views

    private func placeholderView(
        title: String,
        iconName: String
    ) -> some View {
        VStack(spacing: 16) {

            AppHeader()
                .overlay(alignment: .leading) {
                    Button {
                        catalogPath = NavigationPath()
                        selectedTab = .catalog
                    } label: {
                        Image(systemName: "chevron.left")
                            .font(.system(size: 20, weight: .semibold))
                            .foregroundStyle(Color.appDarkGreen)
                            .frame(width: 44, height: 44)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Back to homepage")
                }

            Spacer()

            Text(title)
                .font(.system(
                    size: 28,
                    weight: .bold,
                    design: .rounded
                ))
                .foregroundStyle(Color.appGreen)
            
            Spacer()
        }
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.appBackground.ignoresSafeArea())
    }
}

#Preview {
    ContentView()
}
