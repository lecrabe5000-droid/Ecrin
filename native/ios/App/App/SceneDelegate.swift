import UIKit
import Capacitor
import StoreKit
import WebKit
#if canImport(ActivityKit)
import ActivityKit
#endif

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        // The window and the wallet's web view come from Main.storyboard (UISceneStoryboardFile): making a second one
        // here left the app on a blank screen.
        guard scene is UIWindowScene else { return }
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        // Ecrin was closed and a link opened it (Cancel on the Lock Screen): kept for the wallet, which asks once it's ready.
        for c in connectionOptions.urlContexts where c.url.scheme == "ecrin" { EcrinLivePlugin.open(c.url) }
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
        for c in URLContexts where c.url.scheme == "ecrin" { EcrinLivePlugin.open(c.url) }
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
        bridge?.registerPluginInstance(EcrinLivePlugin())
        bridge?.registerPluginInstance(EcrinSecurePlugin())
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
        return look == "light" ? "#f4f6fa" : look == "dark" ? "#08090c" : "#08134a"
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

/// Copies recovery words or a private key so that iOS itself forgets them after a while (even with Ecrin closed) and
/// never sends them to the person's other devices.
@objc(EcrinSecurePlugin)
public class EcrinSecurePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EcrinSecurePlugin"
    public let jsName = "EcrinSecure"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "copySecret", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "guard", returnType: CAPPluginReturnPromise)]
    @objc func copySecret(_ call: CAPPluginCall) {
        guard let text = call.getString("text"), !text.isEmpty else { call.reject("Nothing to copy"); return }
        let seconds = call.getInt("seconds") ?? 60
        DispatchQueue.main.async {
            UIPasteboard.general.setItems([["public.utf8-plain-text": text]], options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(TimeInterval(seconds))])
            call.resolve()
        }
    }
    /// The iPhone app already covers itself in the app switcher (SceneDelegate), so there is nothing to switch on.
    @objc(guard:) func guardScreen(_ call: CAPPluginCall) { call.resolve() }
}

/// The Live Activity's data. The same type is declared in the EcrinLive extension: ActivityKit matches them by name.
#if canImport(ActivityKit)
@available(iOS 16.1, *)
struct SafeWithdrawalAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var amount: String; var network: String; var dest: String; var destIsName: Bool
        var start: Date; var readyAt: Date; var count: Int; var link: String
        var nextAmount: String? = nil; var nextReadyAt: Date? = nil
    }
    var lang: String; var beta: Bool
}
#endif

/// Starts, updates and ends Ecrin's Live Activity for the Safe's earliest waiting withdrawal. The wallet calls `sync`
/// every time it reads the Safe; nothing here can move money.
public class EcrinLivePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EcrinLivePlugin"
    public let jsName = "EcrinLive"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise), CAPPluginMethod(name: "takeLink", returnType: CAPPluginReturnPromise)]
    private static var waiting: String?
    /// The link that opened the app before the wallet could hear it. Given once.
    @objc func takeLink(_ call: CAPPluginCall) {
        DispatchQueue.main.async { let l = EcrinLivePlugin.waiting; EcrinLivePlugin.waiting = nil; call.resolve(l == nil ? [:] : ["link": l!]) }
    }

    /// A link from the banner: handed to the wallet (now, and again once it has surely loaded after a cold start).
    static func open(_ url: URL) {
        let q = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func v(_ k: String) -> String { q.first(where: { $0.name == k })?.value ?? "" }
        // Any app or page can open an ecrin:// link: only a known shape is read, and it reaches the page as data.
        func ok(_ s: String, _ shape: String) -> Bool { s.range(of: "\\A(?:" + shape + ")\\z", options: .regularExpression) != nil }
        var link = "https://ecrinprotocol.app/app?tab=vault"
        let net = v("net"), id = v("id"), asset = v("asset")
        if url.host == "cancel", ok(net, "[a-z0-9]{1,24}"), ok(id, "[0-9]{1,18}") {
            link += "&net=\(net)&act=cancel-w&id=\(id)&asset=\(ok(asset, "usdc|tok:0x[0-9a-fA-F]{40}") ? asset : "native")"
        }
        let js = "if (!window.ecrinOpenLink) return false; window.ecrinOpenLink(link); return true;"
        let run: () -> Void = {
            EcrinLivePlugin.waiting = link
            for scene in UIApplication.shared.connectedScenes { guard let ws = scene as? UIWindowScene else { continue }
                for w in ws.windows { if let vc = w.rootViewController as? CAPBridgeViewController { vc.webView?.callAsyncJavaScript(js, arguments: ["link": link], in: nil, in: .page, completionHandler: { r in
                    if case .success(let v) = r, (v as? Bool) == true { EcrinLivePlugin.waiting = nil } }) } } }
        }
        DispatchQueue.main.async(execute: run)
    }

    @objc func sync(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        guard #available(iOS 16.2, *) else { call.resolve(["on": false]); return }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["on": false]); return }
        let lang = call.getString("lang") ?? "en", beta = call.getBool("beta") ?? true
        let running = Activity<SafeWithdrawalAttributes>.activities
        guard let it = call.getObject("item") else {
            Task { for a in running { await a.end(nil, dismissalPolicy: .immediate) }; call.resolve(["on": false]) }; return
        }
        let st = SafeWithdrawalAttributes.ContentState(
            amount: it["amount"] as? String ?? "", network: it["network"] as? String ?? "", dest: it["dest"] as? String ?? "",
            destIsName: it["destIsName"] as? Bool ?? false,
            start: Date(timeIntervalSince1970: (it["start"] as? Double) ?? Date().timeIntervalSince1970),
            readyAt: Date(timeIntervalSince1970: (it["readyAt"] as? Double) ?? Date().timeIntervalSince1970),
            count: it["count"] as? Int ?? 1, link: it["link"] as? String ?? "ecrin://safe",
            nextAmount: it["nextAmount"] as? String, nextReadyAt: (it["nextReadyAt"] as? Double).map { Date(timeIntervalSince1970: $0) })
        let content = ActivityContent(state: st, staleDate: st.readyAt.addingTimeInterval(3600))
        Task {
            if let a = running.first(where: { $0.attributes.lang == lang && $0.attributes.beta == beta }) {
                await a.update(content)
                for other in running where other.id != a.id { await other.end(nil, dismissalPolicy: .immediate) }
            } else {
                for a in running { await a.end(nil, dismissalPolicy: .immediate) }
                do { _ = try Activity.request(attributes: SafeWithdrawalAttributes(lang: lang, beta: beta), content: content, pushType: nil) }
                catch { call.resolve(["on": false, "error": error.localizedDescription]); return }
            }
            call.resolve(["on": true])
        }
        #else
        call.resolve(["on": false])
        #endif
    }
}
