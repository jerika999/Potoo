import Foundation

@main
struct UpdateTests {
    static func main() throws {
        let upload = #"{"name":"Potoo.zip","state":"uploaded","size":1200,"browser_download_url":"https://example.org/ignore"}"#
        let sample = """
        [
          {"tag_name":"v0.3.0","draft":true,"assets":[\(upload)]},
          {"tag_name":"v0.2.12","draft":false,"assets":[]},
          {"tag_name":"v0.2.11","draft":false,"assets":[{"name":"Potoo.zip","state":"starter","size":0}]},
          {"tag_name":"v0.2.10","draft":false,"prerelease":true,"assets":[\(upload)]},
          {"tag_name":"v0.2.9","draft":false,"assets":[\(upload)]},
          {"tag_name":"v9.0.0/../test","draft":false,"assets":[\(upload)]}
        ]
        """
        let latest = try PotooRelease.newest(in: Data(sample.utf8))
        precondition(latest.version == "0.2.10")
        precondition(latest.isNewer(than: PotooRelease("0.2.9")!))
        precondition(!latest.isNewer(than: PotooRelease("0.3.0")!))
        precondition(!latest.isNewer(than: latest))
        precondition(latest.download.absoluteString == "https://github.com/jerika999/Potoo/releases/download/v0.2.10/Potoo.zip")
        precondition(latest.notes.absoluteString == "https://github.com/jerika999/Potoo/releases/tag/v0.2.10")
        for bad in ["[]", "not JSON", #"{"message":"rate limited"}"#] {
            precondition((try? PotooRelease.newest(in: Data(bad.utf8))) == nil)
        }
        print("PASS — offline release selection, numeric versions, GitHub links and error cases")
    }
}
