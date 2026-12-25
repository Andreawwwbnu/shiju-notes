# 拾句 · ChatGPT 对话笔记

读到一句想留下的话，在原处画一道高亮。过些日子再翻开，看看当时的自己写了什么。

拾句是一款用于 [ChatGPT 网页版](https://chatgpt.com/) 的 Chrome 扩展。你可以在对话里批注，在思考笔记本里续写，也可以把喜欢的段落做成一枚书签。

**[下载拾句 v3.0.0](https://github.com/Andreawwwbnu/shiju-notes/archive/refs/heads/main.zip)**　·　[书签印样](examples/bookmarks.pdf)

![拾句导出的四款笺纸，从左到右依次为星旅、蓝布、花押和潮汐](examples/stationery.png)

## 从一句话开始

- **摘录**　在提问或回答中选中文字，点色块高亮，或点「写笔记」记下当时的想法。从侧栏点一条摘录，就能回到原文。
- **重读**　在「思考笔记本」里按主题翻找，或点「随手翻」。每次续写都带有日期，最初的批注依然保留。
- **制笺**　从 12 款笺纸中挑一张，分别搭配中英文字体。「长幅」固定宽度为 1440 像素，高度随文字延展，整篇保存为一张 PNG。想夹进书里时，可以把最多 5 枚书签排在一张 A4 纸上。

## 安装

1. 下载并解压上方的 ZIP 文件，保留其中的 `extension` 文件夹。
2. 在桌面版 Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选择含有 `manifest.json` 的 `extension` 文件夹，刷新 ChatGPT 页面。

笔记保存在当前浏览器的本机配置中，可导出 Markdown 或备份为 JSON。升级或卸载前请先备份。

[完整使用与升级说明](extension/README.md)　·　[字体来源与授权](extension/fonts/README.md)
