import SwiftUI

@main
struct MyApp: App {

    @State private var showSplash = false // changed this to false for testing purposes, make sure to change it back to true 

    var body: some Scene {
        WindowGroup {
            ZStack {
                if showSplash {
                    SplashView()
                        .transition(.opacity)
                } else {
                    ContentView()
                        .transition(.opacity)
                }
            }
            .task {
                do {
                    try await Task.sleep(for: .seconds(1.5))

                    withAnimation(.easeInOut(duration: 0.4)) {
                        showSplash = false
                    }
                } catch {
                    return
                }
            }
        }
    }
}
