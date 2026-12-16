---
id: python-course-4
title: 第4章 字符串与 time 模块
type: lecture
order: 4
chapter: 4
tags: [Python, 字符串, 切片, time, 格式化]
---

# 第4章 字符串与 time 模块

字符串可以保存日期，也可以保存仪器编号和测量值。一条记录写成 `"2026-04-08, A07, 3.5"` 后，计算机并不知道哪一段表示时间。要按日期归档、按编号检索或计算数值，先要识别字段，再把它们转换为合适的类型。

## 4.1 索引与切片 {#slice}

对 `s = "2026-04-08"`，`s[0]` 和 `s[-1]` 分别为 `"2"` 与 `"8"`。切片 `s[5:7]` 得到 `"04"`，包括起点而不包括终点。相邻的 `s[:5]` 与 `s[5:]` 因此可以直接拼回原串。

切片第三项是步长。`s[::-1]` 逆序读取全部字符，`s[8:4:-1]` 取下标 8、7、6、5。单个下标越界会抛出 `IndexError`，切片则按可用范围截取。字符串不可就地修改，`s.replace("-", "/")` 返回新串，原来的 `s` 不变。

`"a\nb"` 中间是一个换行符，长度为三。若要保留反斜杠和字母 `n`，可写原始字符串 `r"a\nb"`。`len` 计算 Unicode 码位数量，和编码后的字节数、终端显示宽度都可能不同。

## 4.2 字段处理 {#fields}

```python
line = "2026-04-08, A07, 3.5"
date, sensor, text = line.split(",")
sensor = sensor.strip().lower()
value = float(text)
print(f"{sensor:>5} | {value:06.2f}")
print("/".join(date.split("-")))
```

第一行在 `a07` 左侧补两个空格，数值显示为 `003.50`。第二行得到 `2026/04/08`。`strip` 只清理两端，`split` 把分隔符之间的内容取出，`join` 则把一组字符串连接起来。

不传参数的 `split()` 会合并连续空白。显式使用 `split(",")` 时，`"a,,b"` 中的空字段会保留。如果字段本身能包含逗号，还要识别引号，应该使用后面介绍的 CSV 解析器。

## 4.3 时间的表示 {#time}

日期字段可按固定位置截出年、月、日，但截取本身无法检查二月是否有三十号。`time.strptime` 按格式把文本解析成结构化时间，`strftime` 则把结构化时间格式化为文本。

```python
import time

day = time.strptime("2026-04-08", "%Y-%m-%d")
print(time.strftime("%Y/%m/%d", day))
print("星期" + "一二三四五六日"[day.tm_wday])
```

结果是 `2026/04/08` 和 `星期三`。`tm_wday` 以周一为零。格式符区分大小写，`%m` 是月份，`%M` 是分钟，`%H` 表示 24 小时制的小时。

`time.time()` 返回从纪元算起的秒数。同一时间戳用 `gmtime` 得到 UTC，用 `localtime` 得到本地时间，日历日期可能不同。记录跨时区事件时应明确时区，只有日期的字符串无法唯一确定一个瞬间。

## 4.4 运行时间 {#clock}

```python
import time

start = time.perf_counter()
total = sum(range(100_000))
elapsed = time.perf_counter() - start
print(total, elapsed >= 0)
```

求和结果固定为 `4999950000`，耗时却随机器和负载变化。`perf_counter` 适合测量两次调用的时间差，包括等待的时间。`sleep(0.1)` 让当前线程暂停，实际恢复可能稍晚。比较很短的操作时，应重复测量并把打印移到计时区间之外。

## 习题

:::exercise[反转与端点]
设 `s = "python"`，比较 `s[::-1]` 和 `s[5:0:-1]`。

*改编自《Think Python》第二版习题 8.3。*
:::

:::solution
前者得到 `"nohtyp"`，后者得到 `"nohty"`。负步长时省略终点可以经过下标零，显式终点零则排除该位置。
:::

:::exercise[计数]
`"aaaa".count("aa")` 得到几？若允许重叠，起点又有几个？

*改编自《Think Python》第二版习题 8.2。*
:::

:::solution
方法按不重叠出现计数，得到二。允许重叠时起点为 0、1、2，共三处，可逐个检查长度为二的切片。
:::

:::exercise[空字段]
比较 `" a  b ".split()` 和 `" a  b ".split(" ")`。

*本章自编。*
:::

:::solution
前者为 `["a", "b"]`，后者为 `["", "a", "", "b", ""]`。显式指定空格时每一个空格都参与分隔。
:::

:::exercise[时间分解]
给定非负整数秒数 `s`，求完整天数和剩余时、分、秒。以 90061 秒核验。

*改编自《Think Python》第二版习题 5.1。*
:::

:::solution
依次执行 `days, r = divmod(s, 86400)`、`hours, r = divmod(r, 3600)`、`minutes, seconds = divmod(r, 60)`。结果为 1 天 1 时 1 分 1 秒。这是时长分解，不涉及时区。
:::

## 参考资料

- Python 3 文档，[字符串方法](https://docs.python.org/zh-cn/3/library/stdtypes.html)。
- Python 3 文档，[time 模块](https://docs.python.org/zh-cn/3/library/time.html)。
- Allen Downey，《Think Python》第二版，[第 8 章](https://greenteapress.com/thinkpython2/html/thinkpython2009.html)、[第 5 章](https://greenteapress.com/thinkpython2/html/thinkpython2006.html)。
