# audio/ — 英語の声の出どころ

- このフォルダの声（`s_*.mp3` 文ぜんぶ、`f_*.mp3` 文の始まり、`g_*.mp3` 鳥の合図）は、すべてこのリポジトリの作業環境の中で、ローカルの音声合成で作りました。
  - モデル：**Kokoro-82M**（Apache-2.0）。`kokoro-onnx` 0.6.1、モデルファイルは `kokoro-v1.0.onnx` と `voices-v1.0.bin`
  - 声：`af_heart`（アメリカ英語・女性）。文は速さ 0.85（ふつうより遅め）、合図は 1.0
  - 加工：前後の無音を切る（前 30ms・後 100ms を残す）→ ピーク 0.89 に正規化 → モノラル 24kHz・48kbps の MP3（ffmpeg／libmp3lame）
- `meta.js`：各ファイルの文と長さ、それと文の中で「絵の単語」が始まる時刻（`split`、秒）。`split` は pocketsphinx の強制アラインメントで測りました。鳥が文を言う時に、はじめは「文の始まり」の印、`split` からは絵が光るのに使います。
- 作り直し方：`python tools/gen_audio.py <kokoro-v1.0.onnx> <voices-v1.0.bin> audio`
- **耳では確認していません**（人が発音を聞いたことはない）。機械的な確認だけです：pocketsphinx（古い音声認識）で、25文のうち19文がそのとおりに認識されました。外れた6文は red→「rad」、pink→「paint」、dog→「jog」、pig→「peggy」、fish→「affairs」、cold→「colds」です。同じ6文を別の3つの声（af_bella・af_sarah・am_michael）でも作って認識させると、pink・pig・fish はどの声でも外れ、red は4声中3声で外れました。dog は af_sarah と am_michael で当たり、cold は他の3声すべてで当たりました。このため外れの多くは認識器が短い文に弱いせいと見ていますが、確かめてはいません。
- 効果音（ポン・合図・ベル・汽笛など）はファイルではなく、`js/audio.js` の Web Audio でその場で合成しています。
