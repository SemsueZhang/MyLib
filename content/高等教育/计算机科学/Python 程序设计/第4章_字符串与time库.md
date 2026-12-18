---
id: python-course-4
title: 第4章 字符串与 time 模块
type: lecture
order: 4
chapter: 4
tags: [Python, 字符串, 切片, time, 格式化]
---

# 第4章 字符串与 time 模块

字符串（`str`）是有顺序的 Unicode 文本。`"12" + "3"` 得到 `"123"`，`12 + 3` 得到 `15`。数字字符也属于文本，是否转换取决于要做的运算。

## 4.1 字符串的表示与操作 {#text}

单引号、双引号都能界定字符串。`"It's me"` 中的单引号是文本的一部分。三引号可以保留实际换行和缩进。反斜杠常用来引入转义序列。

| 源代码 | 中间的内容 | `len` |
| --- | --- | ---: |
| `"a\nb"` | 一个换行符 | 3 |
| `"a\tb"` | 一个制表符 | 3 |
| `"a\\b"` | 一个反斜杠 | 3 |
| `r"a\nb"` | 反斜杠和字母 n | 4 |

最后一行用的是原始字符串。看不清一条记录中究竟有没有换行时，可以用 `print(repr(text))` 检查，换行符会显示为 `\n`，文本里的反斜杠会显示为 `\\`。

```python
s = "中A"
print(len(s), len(s.encode("utf-8")))  # 2 4
print(ord("中"), chr(20013))            # 20013 中
print(s * 2, "A" in s)                 # 中A中A True
print("10" < "2")                      # True
```

`len` 统计码位数，`ord` 与 `chr` 在单个字符和整数码位间转换。比较字符串时从左到右比较对应码位，第一处不同就决定大小。若一串是另一串的前缀，短串在前。

## 4.2 索引与切片 {#slice}

| 字符 | P | y | t | h | o | n |
| --- | --- | --- | --- | --- | --- | --- |
| 从左数 | 0 | 1 | 2 | 3 | 4 | 5 |
| 从右数 | -6 | -5 | -4 | -3 | -2 | -1 |

`s[i]` 取一个字符。`s[start:stop:step]` 按步长取一段字符，包含起点，排除终点。步长默认为 1。

```python
s = "Python"
print(s[0], s[-6], s[-1])  # P P n
print(s[1:4])              # yth
print(s[:3], s[3:])        # Pyt hon
print(s[:-1])              # Pytho
print(s[::2])              # Pto
print(s[::-1])             # nohtyP
print(s[5:0:-1])           # nohty
print(repr(s[6:]))         # ''
```

正步长向右取，负步长向左取。最后一个反向切片经过下标 5、4、3、2、1，停在 0 之前。`s[::-1]` 省略终点，可以取到首字符。`s[:-1:-1]` 显式指定末字符为终点，起止重合，结果为空串。

空串 `""` 没有首字符，`""[0]` 会引发 `IndexError`，`""[:1]` 却能得到空串。索引要求该位置有字符，切片会自动调整越界的端点。步长为零会引发 `ValueError`。

## 4.3 常用字符串方法 {#fields}

字符串不可原地修改。`s[0] = "p"` 会引发 `TypeError`，换掉首字符可以写 `s = "p" + s[1:]`。返回字符串的方法也需要接收结果。

```python
s = "Banana"
print(s.lower(), s.upper())     # banana BANANA
print(s.replace("a", "o", 2))   # Bonona
print(s)                        # Banana
print("an" in s)                   # True，子串是否存在
print(s.find("an"), s.count("an"))  # 1 2，首次位置和出现次数
```

| 写法 | 结果与边界 |
| --- | --- |
| `s.find(sub)`、`s.rfind(sub)` | 第一次、最后一次匹配的起点，找不到返回 `-1` |
| `s.index(sub)` | 第一次匹配的起点，找不到引发 `ValueError` |
| `s.count(sub)` | 非重叠次数，`"aaaa".count("aa")` 为 2 |
| `s.startswith("B")`、`s.endswith("na")` | 判断前缀、后缀 |
| `s.isalpha()`、`s.isdigit()`、`s.isspace()` | 非空且全部是字母、数字字符、空白字符时相应判断为真 |
| `s.islower()` | 至少有一个有大小写的字符，且所有这类字符都是小写 |

找分隔符时要先判断 `pos = s.find(":")` 是否为 `-1`。找不到时 `s[pos + 1:]` 会变成 `s[0:]`，错误地保留整串。

### 去除、拆分与连接

```python
print(" a  b ".split())          # ['a', 'b']
print(" a  b ".split(" "))       # ['', 'a', '', 'b', '']
print("a:b:c".split(":", 1))     # ['a', 'b:c']
print("-".join(["a", "b"]))      # a-b
```

`split()` 合并连续空白并忽略两端空白。指定分隔符后，相邻分隔符间会留下空字段。`join` 要求各项都是字符串，拼接数字前可先用 `str` 转换。

`strip()` 清理两端，`lstrip()` 和 `rstrip()` 分别清理左端和右端。

`strip(chars)` 还有一个容易误读的参数。`"ABBA42".strip("AB")` 会从两端连续去掉属于字符集合 `{"A", "B"}` 的字符，结果为 `"42"`。如果编号规定只去掉开头的一次 `"AB"`，可以用 `"ABBA42".removeprefix("AB")`，结果为 `"BA42"`。后者在 Python 3.9 起可用。

## 4.4 格式化输出 {#format-string}

```python
x = 3.5
print(f"{x:06.2f}")            # 003.50
print("{1}={0:.1f}".format(x, "x"))  # x=3.5
print(f"{{{x}}}")              # {3.5}
```

f 字符串在花括号内写表达式，`format` 可按从 0 开始的序号引用实参。冒号后依次可指定填充与对齐、宽度、精度和类型。下面各模板都用 `模板.format(输入)` 调用。

| 模板 | 输入 | 显示 |
| --- | --- | --- |
| `"{:=^5}"` | `"A07"` | `=A07=` |
| `"{:05d}"` | `23` | `00023` |
| `"{:,.2f}"` | `12345.6` | `12,345.60` |
| `"{:.1%}"` | `0.125` | `12.5%` |
| `"{:.2e}"` | `3500` | `3.50e+03` |
| `"{:02X}"` | `26` | `1A` |

`<`、`>`、`^` 分别表示左对齐、右对齐和居中，紧挨在对齐符前面的字符用来填空。第一行也能写成 `"A07".center(5, "=")`。宽度规定的是最少占用的位置，`"A07001".center(5, "=")` 会完整保留编号。

整数常用 `d`、`b`、`o`、`x` 和 `X` 显示为十进制、二进制、八进制和大小写不同的十六进制。百分比格式会先把比例乘以 100 再加上百分号。若程序已经算出了 `12.5`，再套用 `.1%` 就会多乘一百倍。

## 4.5 时间的表示与转换 {#time}

`time.time()` 返回从纪元算起的秒数。同一时间戳用 `gmtime` 得到 UTC，用 `localtime` 得到本地时间，日历日期可能不同。记录跨时区事件时应明确时区，只有日期的字符串无法唯一确定一个瞬间。

`time.localtime(stamp)` 返回的结构化时间可按名称取字段。`tm_year`、`tm_mon`、`tm_mday` 表示年月日，`tm_hour`、`tm_min`、`tm_sec` 表示时分秒，`tm_yday` 从 1 开始给一年中的日期编号。只需粗看本地时间时也可用 `time.ctime(stamp)`。

日期字段可按固定位置截出年、月、日，但截取本身无法检查二月是否有三十号。`time.strptime` 按格式把文本解析成结构化时间，`strftime` 则把结构化时间格式化为文本。

```python
import time

day = time.strptime("2026-04-08", "%Y-%m-%d")
print(time.strftime("%Y/%m/%d", day))
print("星期" + "一二三四五六日"[day.tm_wday])
```

结果是 `2026/04/08` 和 `星期三`。`tm_wday` 以周一为零。格式符区分大小写，`%m` 是月份，`%M` 是分钟，`%H` 表示 24 小时制的小时。

`time.mktime(day)` 按本地时间解释结构化时间，返回时间戳。若要将 UTC 结构转换成时间戳，用 `calendar.timegm`。同一时刻在不同时区可能属于不同日期。

:::example[一天的边界]
在通常的 Unix 时间记法中，时间戳 0 对应 UTC 的 1970 年 1 月 1 日零点。同一个瞬间，固定采用 UTC−5 的地方还是上一年的 12 月 31 日 19 时。若把两地的记录按日期分组，必须先选定用哪个时区划分一天。

```python
import time

stamp = 86_400 - 1
for t in (stamp, stamp + 1):
    print(time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(t)))
```

两行是 `1970-01-01 23:59:59` 和 `1970-01-02 00:00:00`。日期不同，时间却只隔一秒。若只保存年月日，事后就算不出这个间隔了。
:::

## 4.6 计时与暂停 {#clock}

```python
import time

start = time.perf_counter()
total = sum(range(100_000))
elapsed = time.perf_counter() - start
print(total, elapsed >= 0)
```

求和结果固定为 `4999950000`，耗时却随机器和负载变化。`perf_counter` 适合测量两次调用的时间差，包括等待的时间。`sleep(0.1)` 让当前线程暂停，实际恢复可能稍晚。比较很短的操作时，应重复测量并把打印移到计时区间之外。

## 习题

:::exercise[整段切片]
`s = "ab"`，执行 `t = s[:]` 后再令 `s = s.upper()`。两者各是什么？能由此断定切片创建了新对象吗？

*改编自《Python for Everybody》习题 6.2。*
:::

:::solution
`s` 为 `"AB"`，`t` 仍为 `"ab"`。字符串不可变，重新绑定名字就足以解释现象。整段切片可能复用原对象，不能据此证明发生复制。
:::

:::exercise[反转与端点]
设 `s = "python"`，比较 `s[::-1]` 和 `s[5:0:-1]`。

*改编自《Think Python》第二版习题 8.3。*
:::

:::solution
前者得到 `"nohtyp"`，后者得到 `"nohty"`。负步长时省略终点可以经过下标零，显式终点零则排除该位置。
:::

:::exercise[分隔符缺失]
用 `s[s.find(":")+1:]` 提取 `"温度:18"` 的数值部分。若输入只有 `"18"`，为什么后续转换也会成功？

*改编自《Python for Everybody》习题 6.5。*
:::

:::solution
缺少冒号时下标为 $-1+1=0$，于是整串被送去转换。两份输入都得到 18。必须先保存查找结果并拒绝负下标，才能发现格式错误。
:::

:::exercise[计数范围]
不使用 `count`，统计 `"AaBA"` 中忽略大小写的 a。怎样只遍历一次？

*改编自《Python for Everybody》习题 6.3。*
:::

:::solution
令 `n = 0`，在 `for ch in "AaBA":` 中每遇 `ch.lower() == "a"` 就执行 `n += 1`。四次检查结果为真、真、假、真，故得 3。
:::

:::exercise[计数]
`"aaaa".count("aa")` 得到几？若允许重叠，起点又有几个？

*改编自《Think Python》第二版习题 8.2。*
:::

:::solution
方法按不重叠出现计数，得到二。允许重叠时起点为 0、1、2，共三处，可逐个检查长度为二的切片。
:::

:::exercise[提前下结论]
逐字检查字符串中是否存在小写字母，若第一个字符不是小写就报告“不存在”。给一个最短反例并说明修正。

*改编自《Think Python》第二版习题 8.4。*
:::

:::solution
`"Ab"` 的第一个字符不满足，第二个才是所求。可以发现小写后立即确认存在，只有检查完整串仍未找到时才能确认不存在。空串也属于后一种情形。
:::

:::exercise[空字段]
比较 `" a  b ".split()` 和 `" a  b ".split(" ")`。

*本章自编。*
:::

:::solution
前者为 `["a", "b"]`，后者为 `["", "a", "", "b", ""]`。显式指定空格时每一个空格都参与分隔。
:::

:::exercise[去掉前缀]
要从 `"ABBA42"` 中只去掉开头的一次 `"AB"`。用 `lstrip("AB")` 得到什么？只使用已学的切片怎样完成任务？

*改编自《Think Python》第二版习题 8.1。*
:::

:::solution
`lstrip` 把参数当作可删除字符的集合，连续移除四个字符，得到 `"42"`。应先检查 `s[:2] == "AB"`，再取 `s[2:]`，结果为 `"BA42"`。不匹配时保留原串。
:::

:::exercise[日期核验]
记录 `2025-02-29` 能否通过长度、连字符位置和日数在 1 到 31 内的检查？如何验证日期？

*本章自编。*
:::

:::solution
三项都能通过。2025 年二月只有 28 天。`time.strptime("2025-02-29", "%Y-%m-%d")` 会引发 `ValueError`。改成 2024 年可作为有效对照。
:::

:::exercise[时间分解]
给定非负整数秒数 `s`，求完整天数和剩余时、分、秒。以 90061 秒核验。

*改编自《Think Python》第二版习题 5.1。*
:::

:::solution
依次执行 `days, r = divmod(s, 86400)`、`hours, r = divmod(r, 3600)`、`minutes, seconds = divmod(r, 60)`。结果为 1 天 1 时 1 分 1 秒。这是时长分解，不涉及时区。
:::

:::exercise[同一时刻]
UTC 时间为 5 月 1 日 18 时，设备采用固定 UTC+8。两台设备按本地日期统计是否归到同一组？

*本章自编。*
:::

:::solution
加八小时后为 5 月 2 日 2 时，分属两组。先将两条带时区的记录换到统一时区，再取日期。
:::

:::exercise[日期排序]
两条日期为 `"2026-2-08"` 与 `"2026-10-01"`。直接按字符串升序时哪个在前？写一段程序，把它们整理为可按字符顺序比较的日期。

*本章自编。*
:::

:::solution
先比较到月份，字符 `"1"` 小于 `"2"`，十月会排在前面。将年月日按从大到小的单位排列，并固定每个字段的宽度。

```python
import time
for text in ("2026-2-08", "2026-10-01"):
    day = time.strptime(text, "%Y-%m-%d")
    print(time.strftime("%Y-%m-%d", day))
```

第一条变为 `2026-02-08`，第二条保持 `2026-10-01`，此时字典序与日期先后一致。
:::

:::exercise[比较计时]
甲程序重复一千次并每次打印，乙程序重复一万次只在最后打印。能把两者的总时间除以次数来比较算法吗？

*本章自编。*
:::

:::solution
不能。平均值仍包含不同频率的输出。先核对两者结果，移出打印，保持输入和重复次数一致，再比较若干轮 `perf_counter` 的差。
:::

## 参考资料

- Python 3 文档，[字符串方法](https://docs.python.org/zh-cn/3/library/stdtypes.html)。
- Python 3 文档，[time 模块](https://docs.python.org/zh-cn/3/library/time.html)。
- Allen Downey，《Think Python》第二版，[第 8 章](https://greenteapress.com/thinkpython2/html/thinkpython2009.html)、[第 5 章](https://greenteapress.com/thinkpython2/html/thinkpython2006.html)。
- Charles Severance，[《Python for Everybody》第 6 章](https://www.py4e.com/html3/06-strings)。
- Python 3 文档，[格式规格迷你语言](https://docs.python.org/zh-cn/3/library/string.html#format-specification-mini-language)。
