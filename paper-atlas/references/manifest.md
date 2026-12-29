# 输入约定

先看 [可运行的两章示例](../assets/example.json)。示例全部是虚构教学数据。新建清单时不要把示例当作真实论文来源。

## 生成和检查

以下命令在技能目录下执行。需要 Python 3.9 或更新版本，构建只用标准库。若系统上的命令名是 `python3`，用它替换 `python`。

```sh
python scripts/build.py assets/example.json
python scripts/build.py assets/example.json demo.html
```

第一个命令校验输入和模板。第二个命令再写出单文件网页。输出文件已存在且内容不同会停止，保留原文件。建议把真实项目的 JSON、图像和网页放在项目自己的目录中。用绝对路径把它们传给脚本。正文直接写 UTF-8 文本，不使用 HTML。浏览器离线打开网页，原始输入清单留给以后修改。

## 字段

ID 是英文字母、数字、短横线和下划线组成的字符串，首字符是字母或数字。章节、讲次、论文、图片 ID 全局唯一。地图上的讲次和论文编号取清单中的顺序。要继续沿用旧编号，保留原序，把讲次的引用改为对应 ID。

| 对象 | 必填 | 可选 |
| --- | --- | --- |
| 根 | title、subtitle、chapters、papers | figures，默认为空对象 |
| 章节 | id、title、lessons | 无 |
| 讲次 | id、title、lead、sections | papers，按讲解顺序排列的论文 ID 数组 |
| 正文段 | title、text | figures，按文中出现顺序列图片 ID |
| 论文 | id、title、citation、lead、changes、why、source | url、details、figures |
| 图版 | fig、title、read、source、file | 键名就是图片 ID |

- `chapters`、`lessons`、`sections` 和根的 `papers` 均为非空对象数组。每篇论文至少挂到一讲。没有专属论文的铺垫讲可省略 papers。
- 论文 title 用读者的问题，citation 保留真实题录和标识符。lead 先讲实质结果。changes 是非空的二列数组，每行写一项变化或比较，以及它对具体结果的影响。同一变量有两种不同的输出时分别解释。
- why 紧跟 lead，说明这种变化可能怎样发生。区分观察、作者推测和导读者推演。证据不足时说明哪一步还无法判断。source 写证据位置与可见范围。可选 url 只接受不含登录信息的 HTTP 或 HTTPS 原文地址。
- 新清单省略 limit。旧清单的同名文本字段仍可读取，构建时不写入网页。更新旧清单时，把会改变结论含义的必要条件放回 lead 或对应的 changes 行。
- details 是三列数组，每行依次为设置与对照、定量结果、条件和限制。数字必须和原始记录逐一核对。没有可靠数字就省略，不能填假数据。
- 根的 figures 是以 ID 为键的对象。fig 写论文和图号，title 描述具体看点，read 讲怎样看、看出什么，source 给图源与页码。file 是相对于 JSON 所在目录的本地 PNG 或 JPEG 路径，写正斜杠。图片须位于该目录内，不能使用上级路径或网络地址。同一原图在多个位置只定义一次。
- 所有字段都有白名单。正文、书目和图片最终会嵌入 HTML。作者自己的私人批注、登录信息、检索日志等保存在清单之外。

## 失败时如何查

重复 ID 先查复用的原图是否被重复定义。找不到引用时检查大小写。图片格式不合适时先看实际文件，确认没有把登录页或错误页保存成图片。遇到论文未归类时，回到主线增加合适的引用，不能只为通过校验把它随意挂到最后一讲。
