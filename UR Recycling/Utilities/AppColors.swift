import SwiftUI

extension Color {

    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }

    // App color palette
    static let appBackground = Color(hex: 0xE7E2D2)
    static let appCard = Color(hex: 0xD6D1C0)
    static let appGreen = Color(hex: 0x588157)
    static let appAccent = Color(hex: 0xA3B18A)
    static let appDarkGreen = Color(hex: 0x344E41)
}
