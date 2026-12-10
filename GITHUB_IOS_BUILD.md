# GitHubからSideInstaller用IPAを作る

このプロジェクトには `.github/workflows/ios-ipa.yml` があり、GitHub Actionsの手動実行からApple署名なしのiOS IPAを生成する。Actions画面で `Build unsigned iOS IPA for SideInstaller` を選び、`Run workflow` を押す。完了後にArtifactsから `CodePad-SideInstaller-unsigned-ipa` をダウンロードする。

このワークフローはmacOS runner上でExpoのiOSプロジェクトを生成し、CocoaPodsを導入して、Xcode archiveを `CODE_SIGNING_ALLOWED=NO` で作る。GitHub SecretsへApple ID、証明書、秘密鍵、Expo tokenを登録する必要はない。

ダウンロードしたIPAをiPhoneのSideInstallerへ渡し、SideInstaller側でApple IDを使って署名してインストールする。SideInstaller公式サイトも、アプリを取得してApple IDで署名し、端末へインストールする方式を案内している。

参照元:

- https://sideinstaller.net/
- https://github.com/FrizzleM/SideInstaller
- https://github.com/FrizzleM/SideInstaller-Signed
