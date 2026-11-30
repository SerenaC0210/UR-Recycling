import Foundation

enum AppTab: String, CaseIterable {
    case catalog
    case camera
    case chat

    var iconName: String {
        switch self {
        case .catalog:
            return "catalog-icon"
        case .camera:
            return "camera-icon"
        case .chat:
            return "chat-icon"
        }
    }
}
