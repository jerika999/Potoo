import Foundation

// Keep version checks outside the editor. Only the two native menu items can
// start a request. Preview releases are published with normal vX.Y.Z tags.
struct PotooRelease {
    static let releases = URL(string: "https://github.com/jerika999/Potoo/releases")!
    static let feed = URL(string: "https://api.github.com/repos/jerika999/Potoo/releases?per_page=30")!
    let version: String
    private let parts: [Int]
    var notes: URL { Self.releases.appendingPathComponent("tag/v" + version) }
    var download: URL { Self.releases.appendingPathComponent("download/v" + version + "/Potoo.zip") }

    init?(_ version: String) {
        let numbers = version.split(separator: ".").compactMap { Int($0) }
        guard numbers.count == 3, numbers.allSatisfy({ $0 >= 0 }),
              numbers.map({ String($0) }).joined(separator: ".") == version else { return nil }
        self.version = version
        parts = numbers
    }

    func isNewer(than other: Self) -> Bool { other.parts.lexicographicallyPrecedes(parts) }

    private struct Entry: Decodable {
        let tag_name: String
        let draft: Bool
        struct Asset: Decodable { let name: String; let state: String; let size: Int }
        let assets: [Asset]
    }

    // Ignore all URLs, descriptions and commands from the response. Build
    // links locally from validated numeric versions and the fixed repo path.
    static func newest(in data: Data) throws -> Self {
        let entries = try JSONDecoder().decode([Entry].self, from: data)
        let builds: [Self] = entries.compactMap { row in
            guard !row.draft, row.tag_name.hasPrefix("v"),
                  row.assets.contains(where: { $0.name == "Potoo.zip" && $0.state == "uploaded" && $0.size > 0 })
            else { return nil }
            return Self(String(row.tag_name.dropFirst()))
        }
        guard let result = builds.max(by: { $1.isNewer(than: $0) }) else {
            throw URLError(.cannotParseResponse)
        }
        return result
    }

    static func check() async throws -> Self {
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.timeoutIntervalForResource = 12
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        var request = URLRequest(url: feed)
        request.setValue("Potoo", forHTTPHeaderField: "User-Agent")
        request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.data(for: request, delegate: NoRedirect())
        guard (response as? HTTPURLResponse)?.statusCode == 200, response.url == feed else {
            throw URLError(.badServerResponse)
        }
        return try newest(in: data)
    }

    private final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(_ session: URLSession, task: URLSessionTask,
                        willPerformHTTPRedirection response: HTTPURLResponse,
                        newRequest request: URLRequest,
                        completionHandler: @escaping (URLRequest?) -> Void) {
            completionHandler(nil)
        }
    }
}
