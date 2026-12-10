# GitHubからiOS IPAを作る

このプロジェクトには `.github/workflows/ios-ipa.yml` があり、GitHub Actionsの手動実行からiOS IPAを生成する。Actions画面で `Build iOS IPA` を選び、`Run workflow` の `preview` は登録済み端末向け、`production` はApp Store／TestFlight向けに使う。

リポジトリの Settings → Secrets and variables → Actions に、Expoアカウントのアクセストークンを `EXPO_TOKEN` として登録する。ExpoプロジェクトがまだEASプロジェクトに紐づいていない場合は、Expoアカウントで一度 `eas init` を実行して生成されたEASプロジェクトIDを `app.config.ts` の `extra.eas.projectId` に保存し、その変更をGitHubへpushする。

`preview` IPAを実機へ入れるには、Apple Developerで端末UDIDを登録する。`production` はApple Developerの署名情報とApp Store Connect設定が必要になる。GitHub Actionsは完了後にIPAをArtifactsへ保存する。

実行サーバーはWebDevのAPIとして動作し、GitHub ActionsのiOSビルドには含めない。アプリのRunボタンはPreviewまたはExpo Goから、現在のAPIサーバーへ接続する。
