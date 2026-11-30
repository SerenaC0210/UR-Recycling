import SwiftUI

struct NavBar: View {

    @Binding var selectedTab: AppTab
    let onCatalogTap: () -> Void
    let isHomePage: Bool

    var body: some View {
        HStack(spacing: 0) {
            ForEach(AppTab.allCases, id: \.self) { tab in

                Button {
                    selectedTab = tab
                    
                    if tab == .catalog {
                        onCatalogTap()
                    }
                } label: {
                    Image(tab.iconName)
                        .resizable()
                        .scaledToFit()
                        .frame(width: 30, height: 30)
                        .frame(width: 65, height: 44)
                        .background(
                            selectedTab == tab && !isHomePage
                            ? Color.appBackground
                            : Color.clear
                        )
                        .clipShape(
                            RoundedRectangle(cornerRadius: 16)
                        )
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(tab.rawValue.capitalized)
                .accessibilityAddTraits(
                    selectedTab == tab && !isHomePage
                    ? .isSelected
                    : []
                )
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background {
            Color.appAccent
                .ignoresSafeArea(edges: .bottom)
        }
    }
}

#Preview {
    NavBar(
        selectedTab: .constant(.catalog),
        onCatalogTap: {},
        isHomePage: true
    )
}
