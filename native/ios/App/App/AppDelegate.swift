import UIKit
import Capacitor
import FirebaseCore
import UserNotifications

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Push notifications go through Firebase Cloud Messaging. Start it only when the app carries a real Firebase
        // config (the build writes it from a GitHub secret); without one the app simply has no push.
        if let path = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist"),
           let cfg = NSDictionary(contentsOfFile: path), cfg["GOOGLE_APP_ID"] != nil {
            FirebaseApp.configure()
        }
        keepOutOfBackups()
        // Safe alerts about a withdrawal carry a Cancel button: it opens Ecrin straight to the cancel step
        // (Ecrin signs the cancel inside the app; nothing is cancelled from the notification by itself).
        let fr = (Locale.preferredLanguages.first ?? "").hasPrefix("fr")
        let cancel = UNNotificationAction(identifier: "CANCEL_W", title: fr ? "Annuler le retrait" : "Cancel withdrawal", options: [.foreground, .destructive])
        let rule = UNNotificationAction(identifier: "CANCEL_C", title: fr ? "Annuler le changement" : "Cancel the change", options: [.foreground, .destructive])
        UNUserNotificationCenter.current().setNotificationCategories([
            UNNotificationCategory(identifier: "SAFE_W", actions: [cancel], intentIdentifiers: [], options: []),
            UNNotificationCategory(identifier: "SAFE_C", actions: [rule], intentIdentifiers: [], options: [])
        ])
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
        // Apple refused a push address: hand its reason to the wallet, which shows it if you turn on Safe alerts.
        let reason = error.localizedDescription
        let hand: () -> Void = {
            for scene in UIApplication.shared.connectedScenes {
                guard let ws = scene as? UIWindowScene else { continue }
                for w in ws.windows {
                    if let vc = w.rootViewController as? CAPBridgeViewController {
                        vc.webView?.callAsyncJavaScript("window.__apnsErr = reason;", arguments: ["reason": reason], in: nil, in: .page, completionHandler: nil)
                    }
                }
            }
        }
        // now, and again once the wallet has surely loaded (this can happen while the app is still starting)
        DispatchQueue.main.async(execute: hand)
        DispatchQueue.main.asyncAfter(deadline: .now() + 5, execute: hand)
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    /// The wallet (encrypted with the password) lives in the web view's storage. It stays on this iPhone: never in an iCloud
    /// or computer backup, where someone could try passwords on a copy. A new iPhone needs the recovery phrase.
    private func keepOutOfBackups() {
        guard let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first else { return }
        var dir = lib.appendingPathComponent("WebKit", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var v = URLResourceValues(); v.isExcludedFromBackup = true
        do { try dir.setResourceValues(v) } catch { NSLog("Ecrin: backup exclusion failed: %@", error.localizedDescription) }
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        keepOutOfBackups() // again, in case the system made the folder anew
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}
