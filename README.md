# Paper Atlas · 论文原图知识地图

读一篇论文时，先弄清它发现了什么。读一个领域时，再看这些发现分别解决哪一步的问题。

Paper Atlas 是一个可以迁移的 Codex 技能，附带离线 HTML 阅读器。它把文献筛选、结果解读、原图提取、主线设计和交付检查放进同一套流程。

**先试一下**　下载 [单文件演示](https://github.com/HZ200599/paper-atlas/raw/refs/heads/main/demo.html)，用浏览器打开。示例中的纸桥数据和图是虚构的，用于演示交互和写法。

![按问题、讲次与论文展开的地图](map.png)

## 读起来是什么样

- 从“开始阅读”进入第一讲。每讲在正文后列出用到的论文，读完再点底部的“下一讲”。想换位置时可以拖动画布或小地图。
- 论文卡开头直接给出结果。黄色框紧接着讲原因。原文只报告了现象时，框里会指出哪张图、哪两组数据能看出这个变化。
- 正文讲到关键图时，图就在旁边。点图放大，关闭后继续读。回到上一讲时，原来的阅读位置会保留。
- 先说清每个数字量的是什么。需要计算时，从图上找到起止位置和读数，再算出结果。具体参数默认折叠。

![正文和配图示例](lesson.png)

## 作为技能安装

把仓库里的 [paper-atlas](paper-atlas/) 整个文件夹复制到你的技能目录。确保文件结构是 `paper-atlas/SKILL.md`，再重新加载技能。若已有同名文件夹，先检查原来的内容。也可以将下面这句话连同仓库地址发给 Codex。

> 请安装这个仓库里的 paper-atlas 子目录，保留它下面的 scripts、references、agents 和 assets。

装好后，可以直接提出任务。

> 用 $paper-atlas 帮我在一周内了解这个方向。挑奠基研究、近年进展和一个反例，把它们放在同一条问题主线上。逐篇讲清改动带来的结果，插入能核实的原图，生成本地网页。

> 用 $paper-atlas 帮我读这篇 PDF。我最关心调快、调慢后分别会发生什么，数据先收起来，原图放在解释旁边。

## 只使用离线阅读器

Python 3.9 及以上版本即可运行。先从仓库根目录试跑演示。

```sh
python paper-atlas/scripts/build.py paper-atlas/assets/example.json
python paper-atlas/scripts/build.py paper-atlas/assets/example.json my-atlas.html
```

第一条检查内容结构，第二条生成可离线打开的 HTML。构建器不会联网，不会自动检索论文，也不会覆盖内容不同的文件。真实研究需要先核实来源并写好输入清单。

从本地 PDF 提取图版时，另需 Poppler 的 `pdftoppm`。已有 PNG 或 JPEG 则可跳过提取步骤。运行 `python -m unittest discover -s tests` 可以检查构建器。

## 迁移到自己的研究

1. [筛选文献并安排主线](paper-atlas/references/selection.md)
2. [讲清结果、变化方向和读图依据](paper-atlas/references/results.md)
3. [裁取原图并设计阅读顺序](paper-atlas/references/reader.md)
4. [准备输入清单](paper-atlas/references/manifest.md) 与 [可运行示例](paper-atlas/assets/example.json)
5. [核对正文、图片、导航和公开范围](paper-atlas/references/checks.md)

生成的网页会包含输入的正文和图片。公开分享前要核对图源、许可、署名和个人信息。仓库只带虚构示例，不含研究论文、原文图片或私人笔记。
