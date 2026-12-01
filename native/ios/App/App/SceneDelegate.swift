import UIKit
import Capacitor
import StoreKit
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        // The window and the wallet's web view come from Main.storyboard (UISceneStoryboardFile): making a second one
        // here left the app on a blank screen.
        guard scene is UIWindowScene else { return }
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    // Hide the wallet in the app switcher (and while Face ID or a call covers it), like a banking app.
    private var cover: UIView?
    func sceneWillResignActive(_ scene: UIScene) {
        guard cover == nil, let w = window ?? (scene as? UIWindowScene)?.windows.first else { return }
        let v = UIVisualEffectView(effect: UIBlurEffect(style: .systemThickMaterialDark))
        v.frame = w.bounds; v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        let mark = UILabel(); mark.text = "Ecrin"; mark.font = .systemFont(ofSize: 30, weight: .semibold); mark.textColor = .white
        mark.translatesAutoresizingMaskIntoConstraints = false; v.contentView.addSubview(mark)
        NSLayoutConstraint.activate([mark.centerXAnchor.constraint(equalTo: v.contentView.centerXAnchor), mark.centerYAnchor.constraint(equalTo: v.contentView.centerYAnchor)])
        w.addSubview(v); cover = v
    }
    func sceneDidBecomeActive(_ scene: UIScene) {
        guard let v = cover else { return }; cover = nil
        UIView.animate(withDuration: 0.18, animations: { v.alpha = 0 }, completion: { _ in v.removeFromSuperview() })
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// The wallet's screen: Capacitor's web view, plus Ecrin's own small native helpers.
class EcrinViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(EcrinReviewPlugin())
        // Dynamic Type: the wallet's text follows the iPhone's text size (Settings → Display → Text Size), larger
        // only, and capped so every screen still fits.
        let js = "document.documentElement.style.webkitTextSizeAdjust='\(EcrinViewController.textScale())%';"
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        NotificationCenter.default.addObserver(forName: UIContentSizeCategory.didChangeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.webView?.evaluateJavaScript("document.documentElement.style.webkitTextSizeAdjust='\(EcrinViewController.textScale())%';")
        }
    }
    static func textScale() -> Int {
        switch UIApplication.shared.preferredContentSizeCategory {
        case .extraLarge: return 108
        case .extraExtraLarge: return 116
        case .extraExtraExtraLarge: return 124
        case .accessibilityMedium, .accessibilityLarge, .accessibilityExtraLarge, .accessibilityExtraExtraLarge, .accessibilityExtraExtraExtraLarge: return 132
        default: return 100
        }
    }
}

/// Asks iOS to show its "Rate this app" prompt (iOS decides whether and how often it appears).
@objc(EcrinReviewPlugin)
public class EcrinReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EcrinReviewPlugin"
    public let jsName = "EcrinReview"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "ask", returnType: CAPPluginReturnPromise)]
    @objc func ask(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene {
                if #available(iOS 16.0, *) { AppStore.requestReview(in: scene) } else { SKStoreReviewController.requestReview(in: scene) }
            }
            call.resolve()
        }
    }
}
