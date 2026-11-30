# 時間割BotをT3 Codeで引き継ぐ

このリポジトリの作業をT3 Codeで再開するための案内です。

## 作業フォルダを開く

1. T3 Codeで **Add project** を開き、`toriw_zikanwari_bot` の既存のGit作業フォルダを指定する。同じPCで作業を引き継ぐ場合は、現在使っているフォルダを開くと、ローカルのブランチと未コミットの変更を引き続き参照できる。
2. 別のPCで作業する場合は、このリポジトリをクローンし、そのフォルダを指定する。ローカルにある未コミットの変更や資料は別途引き継ぐ。
3. ターミナルで `git status --short --branch` と `git diff --stat` を実行して、作業を再開するブランチと変更を確認する。

[T3 Code公式ガイド](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md)

## 資料とコード

| 内容 | 場所 |
| --- | --- |
| 時間割サイト、ビルド・検証 | [README](../README.md)、[package.json](../package.json) |
| 台湾研修チャットのコードと設定手順 | [セットアップ手順](../private-taiwan-cli/SETUP.md) |
| 時間割管理v2のApps Scriptと学校での設置手順 | 既存のローカル作業フォルダの `migration-v2`。再開前に `STATUS.md` で実機との違いと未完了項目を確認する。 |
| 時間割管理v2のExcel原本 | ローカルの引き継ぎフォルダの「03 時間割管理v2（Excel 8冊）」。管理本体1冊、クラス別入力7冊。 |
| 席替えアプリの設計 | ローカルの引き継ぎフォルダの「05 席替えアプリ（別プロジェクトの設計）」。 |

## ローカルで検証する

Windows PowerShellで依存関係を準備して、時間割サイトの検証を実行する。

```powershell
npm.cmd ci
npm.cmd test
```
