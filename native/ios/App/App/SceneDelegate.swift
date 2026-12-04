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
        hideKeyboardBar()
        // No dark flash on opening: the app, and the page's very first paint, are already the wallet's colour.
        paintBehind()
        let bg = EcrinViewController.lookHex()
        let first = "var s=document.createElement('style');s.textContent='html,body{background:\(bg)}';document.documentElement.appendChild(s);"
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: first, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Dynamic Type: the wallet's text follows the iPhone's text size (Settings → Display → Text Size), larger
        // only, and capped so every screen still fits.
        let js = "document.documentElement.style.webkitTextSizeAdjust='\(EcrinViewController.textScale())%';"
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        NotificationCenter.default.addObserver(forName: UIContentSizeCategory.didChangeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.webView?.evaluateJavaScript("document.documentElement.style.webkitTextSizeAdjust='\(EcrinViewController.textScale())%';")
        }
    }
    override func viewDidAppear(_ animated: Bool) { super.viewDidAppear(animated); hideKeyboardBar(); paintBehind() }
    /// Behind the page (what shows if the keyboard leaves a gap) is the wallet's own background, not black.
    static func lookHex() -> String {
        let look = UserDefaults.standard.string(forKey: "ecrinLook") ?? "ecrin"
        return look == "light" ? "#f2f1ed" : look == "dark" ? "#000000" : "#08134a"
    }
    func paintBehind() {
        let h = EcrinViewController.lookHex().dropFirst(), v = UInt32(h, radix: 16) ?? 0x08134a
        let c = UIColor(red: CGFloat((v >> 16) & 0xff) / 255, green: CGFloat((v >> 8) & 0xff) / 255, blue: CGFloat(v & 0xff) / 255, alpha: 1)
        view.backgroundColor = c; view.window?.backgroundColor = c; webView?.backgroundColor = c; webView?.scrollView.backgroundColor = c
        if #available(iOS 15.0, *) { webView?.underPageBackgroundColor = c }
        // iOS 26 draws a soft fade under the status bar and above the home bar of a scroll view, which showed as a band
        // of another colour across the top of every screen. The app paints that area itself, so both are turned off.
        if #available(iOS 26.0, *) { webView?.scrollView.topEdgeEffect.isHidden = true; webView?.scrollView.bottomEdgeEffect.isHidden = true }
    }
    /// No "up / down / ✓" bar above the keyboard: like a native app, the keyboard alone. The web view's content view
    /// gets a small subclass whose inputAccessoryView is nil (done once; safe to call again).
    private func hideKeyboardBar() {
        guard let content = webView?.scrollView.subviews.first(where: { String(describing: type(of: $0)).hasPrefix("WKContent") }),
              let base: AnyClass = object_getClass(content) else { return }
        let name = "\(NSStringFromClass(base))_EcrinNoBar"
        if NSStringFromClass(base) == name { return }
        var cls: AnyClass? = NSClassFromString(name)
        if cls == nil, let c = objc_allocateClassPair(base, name, 0) {
            let sel = #selector(getter: UIResponder.inputAccessoryView)
            let none: @convention(block) (AnyObject) -> AnyObject? = { _ in nil }
            if let m = class_getInstanceMethod(base, sel) { class_addMethod(c, sel, imp_implementationWithBlock(none), method_getTypeEncoding(m)) }
            objc_registerClassPair(c); cls = c
        }
        if let cls = cls { object_setClass(content, cls) }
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
        DispatchQueue.main.async { [weak self] in (self?.bridge?.viewController as? EcrinViewController)?.paintBehind() }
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
