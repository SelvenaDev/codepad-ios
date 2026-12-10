# SideInstaller向け配布メモ

SideInstallerの公式サイトは、プロジェクトからIPAを取得し、iPhone側でApple IDを使って署名してインストールする方式を案内している。

参照元:

- https://sideinstaller.net/
- https://github.com/FrizzleM/SideInstaller
- https://github.com/FrizzleM/SideInstaller-Signed

この方式では、GitHub Actionsは未署名IPAを生成してArtifactsへ保存し、SideInstaller側でApple ID署名とインストールを行う。GitHub ActionsへApple IDや秘密鍵を保存しない。
