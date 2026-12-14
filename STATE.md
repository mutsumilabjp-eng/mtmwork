# STATE.md — MTMwork

## 2026-11-18 応募用の動画制作ポートフォリオ

- `application/index.html` に台本設計8パート、制作時の判断5項目、卒業証書の制作工程4項目、動画9本を掲載。検索エンジン向けに `noindex` を指定。
- 動画はDrive埋め込みにせず、既存の掲載用MP4を3本再利用し、残り6本のWeb用MP4とポスターを `assets/application/` に保存。指定された2フォルダの動画8本と、別指定の「シャンプー3本目」を掲載。
- Chromeの320・390・768・1440px幅で横はみ出しなし。9本のページ内再生、長尺の途中移動、プレイヤー間の自動一時停止を確認。FFmpegで9本の全編・音声デコード、別エージェントで構造と素材照合を確認。既存トップの差分なし。
- 応募用ラベルをページから削除。「卒業証書」は「参考動画のTTP制作例」として見出しを小さくし、参考元のYouTubeへのリンクを作例の手前に配置。再現した演出と制作工程4項目を表示。
- 公開先は https://mtmwork.app1008.workers.dev/application/ 。別の更新が入った `origin/main` を親にして、応募用ページと動画のみを公開。最終コミット `20aaf16` の Workers Builds は成功。
- Cloudflareの静的ファイル配信は動画の途中データを返さないため、再生を押した動画を読み込んでからブラウザー内で再生する方式に変更。本番Chromeで動画9本の再生、長尺動画の4分地点への移動、320〜1440pxで横はみ出しがないことを確認。
- 2026-11-18: トップページの「ショート動画」に佐伯ショート003「父の通帳を見た瞬間」を掲載し、シャンプー3本目と差し替え。元動画は `_SNS_ALL/outputs/saeki_souzoku/youtube/shorts/short_003_tsucho_video_rebuild.mp4`。720×1280・約5.5MBの掲載用MP4と4秒地点のポスターを `assets/mtmwork-assets/saeki-tsucho.*` に保存。3本それぞれに短い説明を追加し、佐伯の声をAIで再現した点も記載。応募用の詳細ページは変更していない。

## 2026-11-25 あかり長編の差し替え

- Git最新版を基準に、長編を「72歳の恋」（13分27秒・全10章）へ更新。ユーザー指定画像をカバーに採用し、台本冒頭に視聴を引きつける工夫を記載。
- 掲載用動画は640×360・約22MB。初回再生時に読み込み、途中移動できる方式。公開版で再生・台本ブロックを確認。反映コミット `ea644f6`。

## 2026-11-26 佐伯サイト・LP作品リンク（ローカル）

- `origin/main` の `bd7934a` にfast-forwardで同期後、サイト・LP作品4件の画像に既存の作品URLへのリンクを追加。
- 相続情報サイトの画像を、佐伯サイト改修プレビューのキャプチャ `assets/mtmwork-assets/saeki-redesign-preview.jpg` に差し替え。佐伯サイトはCloudflare移行・公開前のため、公開版との一致確認が必要。
- ローカルでサイト・LP一覧の4画像リンクを確認し、あかりLPは画像クリックで別タブ表示を確認。未コミット・未公開。
- 同日追記: ユーザー依頼でトップの試作をローカル実装。作品の開閉は既存JSを維持し、代表作と3ジャンルを配置。LPの4画像は16:10で統一。PC・スマホ表示、長編の開閉、LP4画像の寸法を確認。試作・画像・変更は未公開。
- 同日追記: Notionの「デザイン参照｜LP・Web・UI」「LP/Web制作ギャラリー」とトップ構成の指摘を確認。Ordinary Folk、Locomotive、Active Theoryの作品選択・操作反応を参考に、トップを4ジャンル選択で代表作が切り替わる試作へ更新。旧見出しは削除。作品詳細は既存の開閉処理を再利用。LP画像16:10・リンクは維持。ローカル検証中、未公開。
- 同日追記（デザイン全面刷新・公開）: The Selora Miura / Cult Holdings Co. / Locomotive を参考に、`index.html` をヘッダーレス・純白ベースのビジュアル主役ポートフォリオLPへ全面刷新し、`origin/main` へ公開。下端が純白へ溶け込む白ベースキービジュアル `assets/mtmwork-assets/hero-visual-white-2026.jpg` を配置し、`MTMwork` ロゴは左右合体モーション、各カテゴリ見出しは1文字キネティック演出＋スマホ折り返し防止対応。ショート動画10本はランダム非対称配置＋5種変則出現＋ホバー全画面バックドロップ＋無音プレビュー＋1行ジャンルラベル。YouTube長編「72歳の恋」は外枠内側からの毎回中央ふわっと展開（blob遅延再生＋全10章台本）。Web/LPはPC横長スクショへ統一しサムネクリックで詳細モーダル表示。Graphic 4点は継ぎ目なし全幅4段ストリップ（番号＋英字タグ・時差ふわっと出現）。詳細モーダルを白すりガラス＋SPEC 3項目＋情景表現の制作意図＋制作の着眼点3点へ刷新。メニュー下スクロールで下部ピルナビと右下進捗リングTOPボタンが単一スプリング曲線で同時出現。バックアップは `AI_Temp/mtmwork-index-backup-20261126.html`。
- 2026-11-27: Web / LP から「飲食業界向け転職情報サイト」を削除し、Web 3件・全18作品へ更新（連番・件数表示・3件用非対称レイアウトを調整）。`origin/main` へ公開済み。
- 同日追記: YouTube Film サムネを全幅フルブリード化し、Graphic 05 として縦長AIアートビジュアル `assets/mtmwork-assets/graphic-celestial-sphere.jpg`（「星と藤の天球儀」）を追加（Graphic 5件・全19作品）。

## 2026-11-28 飲食店サイト（架空）を追加

- Web / LP に4作品目「飲食店サイト｜土鍋ごはん ゆげ（架空）」を追加。サイト本体は `works/yuge/`（noindex）。制作元は `クライアントワーク/portfolio-works/yuge/site/`（更新したらここへ rsync で写す）。
- カード画像 `assets/mtmwork-assets/yuge-wide.jpg`（1440x900@2x）。WEB_PRESETS を4枚用（7:5／5:7の交互）に変更。件数表示を 04 Works に更新。
- 同日追記: ゆげをWeb/LPの先頭へ移動し、詳細の番号をWEB / LP 01〜04に振り直し。見出し下の余白を広げ、視差で動くカードが見出しに触れないよう修正。
- 同日追記（公開方法）: GitHubアカウント mutsumilabjp-eng に「フラグ」が立ち第三者アプリを承認できない状態になり、Cloudflare Workers Builds が push を受け取らなくなった。`CLOUDFLARE_ACCOUNT_ID=b62fc180be851a8c09da4f18565587f2 npx wrangler@4 deploy --name mtmwork --assets . --compatibility-date 2026-11-23` でローカルから直接公開（除外は `.assetsignore`）。本番 Version af6217c2。フラグ解除まではこの方法で公開する。

## 2026-11-30 ショート11作目「分岐の星図｜決断」を追加

- トップのショート欄に追加（全20作品・Shorts 11）。動画 `assets/mtmwork-assets/star-map-illusion.mp4`（720×1280・21秒・-14 LUFS）とポスター。掲載用に字幕を中央配置した版。
- 元データ：`占い/chikage_bunkiten/video`（Composition `K2-021-ketsudan-pf`）。
- 公開は wrangler でローカルから直接（GitHubフラグ解除まで）。

## 2026-11-30 あかりショートのアンカー

- 「雷が落ちたカード」のカードIDを `short-akari` に変更。`https://mtmwork.app1008.workers.dev/#short-akari` から該当ショートへ移動できるようにした。

## 2026-12-12 長編2本目「父の通帳と、三つの問い」を追加

- YouTube Film 欄の2本目に佐伯の長尺01（23分45秒、https://youtu.be/R3ZgiYVfUOA ）を追加。`#film-saeki` で直接移動できる。
- 本人指示でYouTubeには繋がない（埋め込み・リンクとも無し）。1ファイル25MBの上限があるため、720pを6秒ごとに区切ったHLS（`assets/mtmwork-assets/saeki-long-tsucho/`、約131MB）をサイトに置いて再生。`WORKS` に `hls: '<m3u8のパス>'` を書くと、再生を押した時だけ `assets/vendor/hls.light.min.js`（hls.js 1.7.5）を読み込む。
- 長編2本の画像はすき間なく縦につなげる（本人指示）。
- 画像は `saeki-long-tsucho-scene.jpg`（一覧用、文字なし）と `saeki-long-tsucho-thumb.jpg`（詳細のサムネ）。
- 件数表示を実数に修正（全22・Film 02・Web 04。Webは4作品あるのに03のままだった）。
- 公開は wrangler でローカルから直接。GitHubへも同日push済み。

## 2026-12-12 ショート12作目「1 TAXI OR 7 TRAINS?｜東京の値段当て」を追加

- トップのショート欄に追加（全23作品・Shorts 12）。直接リンクは `#work-short-13`（内部IDは `short-13`、表示番号は12）。一覧の題名はスマホで切れるため「東京の値段当て」。
- 動画 `assets/mtmwork-assets/tokyo-price-taxi.mp4`（720×1280・25.7秒・7.4MB）と `.jpg`。元データ：`~/AI_WorkSpace/japan-price-guess/shorts/002_taxi/`。
- SHORT_PRESETS の3案に12枚目の配置を追加。
- 公開は wrangler でローカルから直接（Version 09770d60）。本番のPC・スマホ幅で再生を確認。同日、長編2本目の説明文の修正と `works/yuge/` の変更も含めてGitHubへpush済み。

## 2026-12-14 ショート06を「すり込む美容液」に差し替え

- トップのショート06を、るりの「シャンプー3本目」から「すり込む美容液」（33秒）へ差し替え（本人の指示）。カード・説明・8パートの台本解説も新しい台本に合わせた。
- 動画 `assets/mtmwork-assets/ruri-serum.mp4`（720×1280・8.2MB・-14 LUFS）とポスター `ruri-serum.jpg`。元データは `ruri_完成/2026-12-14_ruri_すり込む美容液_v1.mp4`。
- `application/index.html` は「シャンプー3本目」の解説ページなので変更していない。`short-3.mp4`・`img-6.jpg` はそこで使うので消さない。
- 本人のOK後、wrangler でローカルから直接公開（Version 4093da80）。

## 2026-12-14 ショート10を「夫が弟たちに遺したのは妻だった」に差し替え

- トップのショート10（内部ID `short-11`）を、佐伯の「父の通帳を見た瞬間」から差し替え（本人の指示）。一覧の題名は、スマホで切れないよう「遺したのは妻だった」。
- 動画 `assets/mtmwork-assets/saeki-tsuma.mp4`（720×1280・38秒・6.5MB）と `.jpg`。元データは Drive「佐伯6秒動画/saeki_drama_iikake_v5.mp4」。
- 台本全文と8場面の解説を追加。`#works-scenario-script` で動画と台本が直接開く。ショートシナリオ系の応募はここへ案内する（Notion 04・Drive `07_writing_rules.md` に反映ずみ）。
- スマホで台本の直リンクを開くと位置がずれる不具合を修正（`#works-short-scripts` も同じ）。
- 旧動画 `saeki-tsucho.mp4`・`.jpg` は、どのページからも使っていない。
- 本人の指示で wrangler から直接公開（Version 18910a12）。同日GitHubへもpush。
