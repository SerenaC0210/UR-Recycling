import SwiftUI

struct CatalogView: View {

    @State private var searchText = ""
    @Binding var navigationPath: NavigationPath

    @AppStorage("recentMaterialIDs")
    private var recentMaterialIDs = ""

    // Recent Materials

    private var recentMaterials: [RecyclingMaterial] {
        let ids = recentMaterialIDs
            .split(separator: ",")
            .map(String.init)

        return ids.compactMap { id in
            recyclingMaterials.first { $0.id == id }
        }
    }

    // Search Filtering

    private var isSearching: Bool {
        !searchText.trimmingCharacters(
            in: .whitespacesAndNewlines
        ).isEmpty
    }

    private var filteredMaterials: [RecyclingMaterial] {
        let query = searchText.trimmingCharacters(
            in: .whitespacesAndNewlines
        )

        if query.isEmpty {
            return recentMaterials
        }

        return recyclingMaterials.filter { material in
            material.name.localizedCaseInsensitiveContains(query)
            ||
            material.description.localizedCaseInsensitiveContains(query)
            ||
            material.commonItems.contains { item in
                item.name.localizedCaseInsensitiveContains(query)
            }
        }
    }

    // Main View

    var body: some View {
        NavigationStack(path: $navigationPath) {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {

                    AppHeader()

                    searchBar

                    materialsSection
                }
                .padding()
            }
            .background(Color.appBackground.ignoresSafeArea())
            .scrollDismissesKeyboard(.interactively)
            .navigationBarTitleDisplayMode(.inline)

            .navigationDestination(
                for: RecyclingMaterial.self
            ) { material in
                MaterialDetailedView(material: material)
            }

            .navigationDestination(for: String.self) { route in
                if route == "allMaterials" {
                    MaterialsView { material in
                        openMaterial(material)
                    }
                }
            }
        }
        .tint(Color.appDarkGreen)
    }

    // Search Bar

    private var searchBar: some View {
        HStack(spacing: 10) {

            Image(systemName: "magnifyingglass")
                .foregroundStyle(Color.appDarkGreen)

            TextField(
                "Type Here",
                text: $searchText
            )
            .font(.system(size: 16, design: .rounded))
            .foregroundStyle(Color.appDarkGreen)
            .autocorrectionDisabled()

            if !searchText.isEmpty {
                Button {
                    searchText = ""
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .foregroundStyle(Color.appDarkGreen)
                }
            }
        }
        .padding(14)
        .background(Color.appCard)
        .clipShape(Capsule())
    }

    // Materials Section

    private var materialsSection: some View {
        VStack(alignment: .leading, spacing: 16) {

            HStack {
                Text(
                    isSearching
                    ? "Search Results"
                    : "Recent Searches"
                )
                .font(.system(
                    size: 20,
                    weight: .bold,
                    design: .rounded
                ))
                .foregroundStyle(Color.appGreen)

                Spacer()

                NavigationLink(value: "allMaterials") {
                    Text("View All")
                        .font(.system(
                            size: 14,
                            weight: .medium,
                            design: .rounded
                        ))
                        .underline()
                        .foregroundStyle(Color.appDarkGreen)
                }
            }

            if filteredMaterials.isEmpty {
                emptyState
            } else {
                ForEach(filteredMaterials) { material in
                    Button {
                        openMaterial(material)
                    } label: {
                        MaterialCard(material: material)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    // Empty State

    private var emptyState: some View {
        VStack(spacing: 10) {

            Image(systemName: isSearching
                  ? "magnifyingglass"
                  : "clock.arrow.circlepath")
                .font(.system(size: 30))
                .foregroundStyle(Color.appGreen)

            Text(isSearching
                 ? "No materials found"
                 : "No recent searches yet")
                .font(.system(
                    size: 16,
                    weight: .semibold,
                    design: .rounded
                ))
                .foregroundStyle(Color.appGreen)

            Text(isSearching
                 ? "Try searching for another material or item."
                 : "Explore materials to start your recycling journey.")
                .font(.system(size: 14, design: .rounded))
                .foregroundStyle(Color.appDarkGreen)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(24)
        .background(Color.appCard)
        .clipShape(RoundedRectangle(cornerRadius: 24))
    }

    // Open Material

    private func openMaterial(_ material: RecyclingMaterial) {

        var ids = recentMaterialIDs
            .split(separator: ",")
            .map(String.init)

        ids.removeAll { $0 == material.id }

        ids.insert(material.id, at: 0)

        ids = Array(ids.prefix(5))

        recentMaterialIDs = ids.joined(separator: ",")

        navigationPath.append(material)
    }
}

#Preview {
    CatalogView(navigationPath: .constant(NavigationPath()))
}
