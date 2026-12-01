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

    // Hide the wallet in the app switcher, like a banking app: as soon as the app stops being the active one (swiping up
    // to the app switcher, going home), the theme's cover goes on top. Not while Face ID is asking (the wallet says so).
    private var cover: UIView?
    private func showCover(_ scene: UIScene) {
        guard cover == nil, let w = window ?? (scene as? UIWindowScene)?.windows.first else { return }
        let look = UserDefaults.standard.string(forKey: "ecrinLook") ?? "ecrin"
        let name = look == "light" ? "CoverLight" : look == "dark" ? "CoverDark" : "CoverEcrin"
        let v = UIImageView(image: UIImage(named: name)); v.contentMode = .scaleAspectFill; v.clipsToBounds = true
        v.frame = w.bounds; v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.addSubview(v); cover = v
    }
    func sceneWillResignActive(_ scene: UIScene) { if !EcrinReviewPlugin.authBusy { showCover(scene) } }
    func sceneDidEnterBackground(_ scene: UIScene) { showCover(scene) }
    func sceneDidBecomeActive(_ scene: UIScene) {
        guard let v = cover else { return }; cover = nil
        UIView.animate(withDuration: 0.2, animations: { v.alpha = 0 }, completion: { _ in v.removeFromSuperview() })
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
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "ask", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "setLook", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "authBusy", returnType: CAPPluginReturnPromise)]
    /// True while Face ID is asking, so the app-switcher cover doesn't flash over the wallet.
    static var authBusy = false
    @objc func authBusy(_ call: CAPPluginCall) { EcrinReviewPlugin.authBusy = call.getBool("on") ?? false; call.resolve() }
    /// The wallet's current theme, so the app-switcher cover matches it.
    @objc func setLook(_ call: CAPPluginCall) {
        UserDefaults.standard.set(call.getString("look") ?? "ecrin", forKey: "ecrinLook"); call.resolve()
    }
    @objc func ask(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene {
                if #available(iOS 16.0, *) { AppStore.requestReview(in: scene) } else { SKStoreReviewController.requestReview(in: scene) }
            }
            call.resolve()
        }
    }
}
