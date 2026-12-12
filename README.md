# 台銀匯率換算

用臺灣銀行牌告匯率換算外幣與新台幣的網頁（PWA，可加到手機主畫面、離線使用）。

- 網址：https://henryfir456.github.io/twbank-fx/
- 匯率：GitHub Actions 在台灣時間週一到週五 9:00–17:00 每 30 分鐘抓一次 [台銀牌告匯率](https://rate.bot.com.tw/xrt?Lang=zh-TW)，存成 `rates.json`；每天抓一次台銀近 3 個月歷史匯率存成 `history.json`，供走勢圖使用；網頁發布在 `gh-pages` 分支。
- 計算：外幣換台幣用「本行買入」，台幣換外幣用「本行賣出」，外幣對外幣經台幣中轉。
- 手動更新：Actions 頁面的「更新匯率並部署」可按 Run workflow 立刻執行。

匯率僅供試算，實際以台銀交易當下牌價為準。
