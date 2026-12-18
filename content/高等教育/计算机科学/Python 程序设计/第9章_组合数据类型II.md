---
id: python-course-9
title: 第9章 字典与词频统计
type: lecture
order: 9
chapter: 9
tags: [Python, 字典, 列表推导式, 中文分词, 词频统计]
---

# 第9章 字典与词频统计

字典（`dict`）保存键和值的对应关系。`d[key]` 按键读取，`d[key] = value` 添加或更新一项。键必须可哈希，值可以是任意对象，包括列表和另一个字典。

## 9.1 键与值 {#dictionary}

```python
d = {"a": 1}
print(d.get("b", 0), d)         # 0 {'a': 1}
print(d.setdefault("b", 0), d)  # 0 {'a': 1, 'b': 0}
d.update({"a": 3, "c": 4})
print(d.pop("a"), d)            # 3 {'b': 0, 'c': 4}
print("b" in d, 4 in d.values()) # True True
```

| 操作 | 键存在 | 键不存在 |
| --- | --- | --- |
| `d[k]` | 返回对应值 | 引发 `KeyError` |
| `d.get(k, v)` | 返回对应值 | 返回 `v`，不写入 |
| `d.setdefault(k, v)` | 返回对应值 | 写入 `v` 并返回它 |
| `d.pop(k, v)` | 删除并返回原值 | 返回 `v` |

`get`、`setdefault` 省略默认值时使用 `None`。`pop` 省略默认值且键不存在时引发 `KeyError`。`in` 默认查键，`for k, v in d.items()` 同时取出键和值。

### 视图与快照

统计到一半时，想把已经遇到的人名留作比较。`for name in counts` 逐个取出键。`keys()`、`values()` 和 `items()` 则分别给出键、值和键值对的**视图**。视图保留了与原字典的联系。即使创建视图的语句只执行过一次，稍后再读它，看到的也是那时的内容。

```python
counts = {"刘备": 2, "关羽": 1}
keys = counts.keys()
values = counts.values()
before = list(keys)
counts["刘备"] += 1
counts["张飞"] = 1
print(before)
print(list(keys), list(values))
print(counts.popitem())
```

第一行仍是 `['刘备', '关羽']`，因为 `list(keys)` 在当时就把键逐个取出，存成了一份快照。第二行是 `['刘备', '关羽', '张飞'] [3, 1, 1]`。两个视图按相同的插入顺序遍历，值可以重复。若还想记住当时的次数，对这张只存整数的表用 `counts.copy()` 即可。

Python 3.7 起，`popitem()` 保证取出并删除最后插入的一对，本例返回 `('张飞', 1)`。更新刘备的次数没有改变他的位置。只想删去某个人时可以用 `del counts["关羽"]`，想清空整张表则用 `counts.clear()`。删除不存在的键或对空字典调用 `popitem()` 都会引发 `KeyError`。若要边检查边删键，可以遍历 `list(counts)`，这样循环所用的名单在开始时已经固定。

### 逐项计数

:::example[第一次出现]
若先写 `counts[word] += 1`，第一次遇到新词时，连加号左边需要的旧值都取不到。给未出现的词约定初值零，统一的更新式便是 `counts[word] = counts.get(word, 0) + 1`。

| 读到的词 | 旧次数 | 写回后的表 |
| --- | ---: | --- |
| 玄德 | 0 | 玄德 1 |
| 刘备 | 0 | 玄德 1，刘备 1 |
| 玄德 | 1 | 玄德 2，刘备 1 |

计数表可以回答“有几次”，却不能说明“是哪几次”。若需要回到原文复核，必须留下位置。
:::

## 9.2 推导式 {#comprehension}

列表推导式的基本形式是 `[表达式 for 变量 in 可迭代对象 if 条件]`。筛选条件可以省略。先从一个普通循环看起。

先固定一个待查词。`enumerate` 依次给出下标和词，每次匹配时把下标追加到列表。

```python
words = ["玄德", "到", "刘备", "玄德"]
positions = []
for i, word in enumerate(words):
    if word == "玄德":
        positions.append(i)
print(positions)
```

把追加的对象 `i` 放到最前面，再按原次序保留遍历和筛选的条件，就得到下面的列表推导式。

```python
words = ["玄德", "到", "刘备", "玄德"]
positions = [i for i, word in enumerate(words) if word == "玄德"]
print(positions)
```

结果为 `[0, 3]`。按顺序读这条推导式，先遍历带下标的词，再筛选满足条件的项，最后把下标放入结果。若只调用 `words.index("玄德")`，得到的只是第一个位置。

去掉筛选条件，`[len(w) for w in words]` 会为每个词保留一个结果，得到 `[2, 1, 2, 2]`。若词已经按句分组，还要决定是否保留句子的边界。

```python
rows = [["玄德", "到"], ["云长"]]
print([w for row in rows for w in row])
print([[len(w) for w in row] for row in rows])
```

第一行按两层循环的次序先取句、再取词，得到 `['玄德', '到', '云长']`。第二行每取一句就为它单独生成一张长度表，得到 `[[2, 1], [2]]`。前者便于统计全文，后者还能回答每句话有几个词。

用花括号可以生成集合或字典。集合自动去重，字典中重复的键保留最后一次写入的值。

```python
words = ["an", "a", "to"]
print(sorted({len(w) for w in words}))  # [1, 2]
print({len(w): w for w in words})       # {2: 'to', 1: 'a'}
```

### 从一个词到全部词

如果查询对象经常变化，每查一个词都做一次遍历仍然很慢。可以把结果列表作为字典的值。

```python
words = ["玄德", "到", "刘备", "玄德"]
index = {}
for i, word in enumerate(words):
    index.setdefault(word, []).append(i)
print(index["玄德"], index.get("关羽", []))
```

输出 `[0, 3] []`。第一次遇到“玄德”时，空列表被放进字典，随后就在这张表里追加 0。下一次返回已有列表，因而能继续追加 3。若改成 `get(word, [])`，新词只会被追加到临时列表里，字典本身仍是空的。

## 9.3 分词与归并 {#segment}

`text.split()` 可以按空白拆分英文单词。连续的中文文本还需要确定词的边界。第三方库 jieba 可用 `python3 -m pip install jieba` 安装。

```python
import jieba

text = "玄德与云长同往青石渡口。"
print(jieba.lcut(text))
jieba.add_word("青石渡口", freq=100000)
print(jieba.lcut(text))
```

使用 jieba 0.42.1 的默认词典，第一行末尾是 `'青石', '渡口', '。'`，第二行变为 `'青石渡口', '。'`。这里的 `freq` 调整词典中这个词的权重，并没有给原文增加十万次出现。试验时应从相同的初始词典开始，在同一进程中再次运行时，先前加入的词可能仍在生效。

| 目的 | 调用 | 切分方式 |
| --- | --- | --- |
| 统计正文词频 | `jieba.lcut(text)` | 精确模式，选取一种切分 |
| 检查可能的词 | `jieba.lcut(text, cut_all=True)` | 全模式，列出候选词，允许重叠 |
| 建立搜索索引 | `jieba.lcut_for_search(text)` | 搜索引擎模式，在精确切分基础上补充较短的词 |

`lcut` 直接返回列表。若只需从左到右累计一次，`for word in jieba.cut(text):` 可以从生成器中逐个取得词。全模式和搜索引擎模式可能让同一段文字贡献多个重叠的词，用来统计时，结果的含义也随之改变。

### 称呼与人物

词的边界确定后，两个不同的词仍可能指向同一个人。下面固定分词结果，单独检查人名归并的规则。

```python
tokens = ["玄德", "曰", "关羽", "刘备", "将军", "云长", "刘备"]
names = {"玄德": "刘备", "刘备": "刘备",
         "云长": "关羽", "关羽": "关羽"}
counts = {}
for word in tokens:
    if word in names:
        person = names[word]
        counts[person] = counts.get(person, 0) + 1
print(counts)
```

结果为 `{'刘备': 3, '关羽': 2}`。这里的映射表只接受指向明确的称呼。单独的“将军”可能指多人，跳过它会漏记一些出现，但直接归给某个人则可能误记。结果应注明使用了哪些规则。

一般词频表常过滤标点和部分单字。若原文用单字“羽”指关羽，先删去所有单字，后面再完善人名表也无法找回这条记录。应先结合上下文判断称呼，再过滤无关词。即使称呼全都判对了，一句话里提到同一人两次也会记两笔，所以这里得到的是称呼出现次数，不能直接当作人物出场的场次数。

## 9.4 排序与核验 {#rank}

从计数表取出前两名，还需规定并列时如何处理。把 `(姓名, 次数)` 作为排序对象时，直接排序首先比较姓名。若要频数优先，可以构造另一对只用于比较的值。

```python
counts = {"刘备": 3, "关羽": 2, "张飞": 2}
ranking = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
print(ranking[:2])
```

排序先比较负次数，使频数大者在前。次数相同再按字符串顺序排列，故前两项为 `('刘备', 3)` 和 `('关羽', 2)`。这个次序按 Unicode 码位确定，和汉语拼音顺序不一定相同。

若规则改成“第二名并列者全部保留”，先在排好序的表中找到第二项的次数，再保留次数不小于它的所有项。本例会返回三人。只有一名或没有人时，直接使用已有结果，不去访问缺失的下标。

### 检查统计结果

:::example[归并检查]
回到第 9.3 节的七个词，归并后的“刘备”应当出现在下标 0、3、6。只看总数 3，我们无法知道程序是否漏掉了开头的“玄德”，又把“将军”误算了一次。把命中的位置代回词序列，就能分辨这两种计数相同的结果。

还可以把未归入任何人物的词单独计数。这里有五个词已归并，剩下的是“曰”和“将军”。两部分相加必须等于原长度。这个等式可以发现漏处理记录，不能判断词典里的人名是否对应正确。
:::

一次遍历统计 $n$ 个词，普通散列表操作平均为常数时间。若有 $k$ 个不同人名，对所有结果排序需 $O(k\log k)$ 次比较。程序完成后可检查 `sum(counts.values())` 是否等于通过筛选的词数，再抽查几处原文，防止归并规则有误而总数仍然正确。

## 习题

:::exercise[词表]
若只想检查某个词是否出现过，将它存入字典时可以统一配什么值？怎样区分出现过与否？

*改编自《Python for Everybody》习题 9.1。*
:::

:::solution
可以给每个键统一赋 `None`，查询用 `word in d`。调用 `d.get(word)` 时，缺失键和已有的空值都可能得到 `None`。
:::

:::exercise[默认值]
空字典 `d` 上先执行 `d.get("甲", [])`，再执行 `d.setdefault("乙", []).append(2)`，最终内容是什么？

*本章自编。*
:::

:::solution
第一句没有写入，第二句先插入列表再修改它，得到 `{"乙": [2]}`。若把 `append` 的返回值重新赋给该键，反而会得到 `None`。
:::

:::exercise[按日汇总]
以星期作为键统计 `["Mon", "Tue", "Mon"]`。怎样保证没有记录的周三也显示为零？

*改编自《Python for Everybody》习题 9.2。*
:::

:::solution
先用更新式 `d[x] = d.get(x, 0) + 1` 统计，再按预定日期列表逐个查询 `d.get(day, 0)`，依次为 2、1、0。只遍历已有键就不会出现周三。
:::

:::exercise[首次重复]
按录入次序读 `["甲", "乙", "乙", "甲"]`，找最先发生的重复，并报告两处下标。

*改编自《Think Python》第二版习题 11.4。*
:::

:::solution
首次遇到一个键时存入当前下标，以后再遇到它就返回旧下标与当前下标。本例乙对应 1 与 2。若每轮先写后查，会覆盖旧位置。
:::

:::exercise[逆向索引]
给定姓名到班级的字典，构造班级到姓名列表的字典，保留同班的全部学生。

*改编自《Think Python》第二版习题 11.2。*
:::

:::solution
先令 `groups = {}`。在 `for name, cls in students.items():` 内执行 `groups.setdefault(cls, []).append(name)`。若直接反转键值，同班的旧记录就会被覆盖。
:::

:::exercise[分组层次]
`a@x`、`b@x`、`a@y` 分别按完整地址和域名计数，键有多少种？

*改编自《Python for Everybody》习题 9.5。*
:::

:::solution
完整地址有三个键，各一次。每项按 `"@"` 拆分，取末段为键，得到 x 两次、y 一次。分组后无法据此恢复每个地址出现的次数。
:::

:::exercise[重排分组]
把 `eat, tea, tan, ate, ant` 中能相互重排的词分成一组。构造可作字典键且保留重数的表示。

*改编自《Think Python》第二版习题 12.2。*
:::

:::solution
排序再连接，`"".join(sorted(word))`。得到 aet 对应 eat、tea、ate，ant 对应 tan、ant。按该键追加原词，保留输入顺序。
:::

:::exercise[小时分布]
对 `"09:31"`、`"10:02"`、`"09:55"` 统计各小时条数。若还出现 `"9:15"`，怎样避免多一个键？

*改编自《Python for Everybody》习题 10.2。*
:::

:::solution
先按冒号切分，再把首段转成整数。加入第四项后，9 时三条，10 时一条。以整数排序，展示时再补前导零。
:::

:::exercise[字母频率]
忽略大小写，对 `"BaabC"` 中的字母按出现次数从高到低排序，并列时按字母顺序。

*改编自《Think Python》第二版习题 12.1。*
:::

:::solution
先 `lower()`，再按字母累计，得到 `a: 2`、`b: 2`、`c: 1`。按 `(-次数, 字母)` 排序为 `a, b, c`，先出现的 `b` 在并列时排在 `a` 之后。
:::

:::exercise[最高频并列]
`d = {"乙": 2, "甲": 2, "丙": 1}`。不依赖录入顺序，返回所有最高频姓名。空表如何处理？

*改编自《Python for Everybody》习题 9.4。*
:::

:::solution
先排除空表，返回空列表。否则令 `m = max(d.values())`，返回 `sorted(k for k in d if d[k] == m)`。并列的乙和甲都保留，按码位排列。
:::

:::exercise[截断与归并]
原始词频为玄德 4、刘备 4、关羽 6。若先取出现最多的一个词，再合并别名，会错在哪里？

*本章自编。*
:::

:::solution
先取一个词只留下关羽，次数为六。先合并可知刘备出现八次，才是第一名。改变了分组，排序就必须重新计算。
:::

:::exercise[嵌套遍历]
把 `[["甲", ""], [], ["乙", "甲"]]` 拉平成非空词列表，写出推导式并说明筛选位置。

*本章自编。*
:::

:::solution
`[w for row in rows for w in row if w]` 返回 `["甲", "乙", "甲"]`。条件检查的是单个词，要放在绑定 `w` 之后，空行本来就没有元素。
:::

:::exercise[后继统计]
按原顺序读取 `"a b a c a b"`，记录每个词后面紧接的各个词分别出现多少次。最后一个词如何处理？

*改编自《Think Python》第二版习题 13.8。*
:::

:::solution
以当前词为外层键，后继词为内层键。最后一项没有后继，不创建虚构的配对。

```python
words = "a b a c a b".split()
next_counts = {}
for i in range(len(words) - 1):
    w, v = words[i], words[i + 1]
    if w not in next_counts:
        next_counts[w] = {}
    row = next_counts[w]
    row[v] = row.get(v, 0) + 1
print(next_counts)
```

a 后接 b 两次、c 一次，b 和 c 后各接 a 一次。总次数为 5，恰好等于词数减一。
:::

## 参考资料

- Python 3 文档，[字典与循环技巧](https://docs.python.org/zh-cn/3/tutorial/datastructures.html)。
- Python 3 文档，[排序指南](https://docs.python.org/zh-cn/3/howto/sorting.html)。
- Allen Downey，《Think Python》第二版，[第 11 章](https://greenteapress.com/thinkpython2/html/thinkpython2012.html)、[第 12 章](https://greenteapress.com/thinkpython2/html/thinkpython2013.html)。
- Charles Severance，[《Python for Everybody》第 9 章](https://www.py4e.com/html3/09-dictionaries)。
- Charles Severance，[《Python for Everybody》第 10 章](https://www.py4e.com/html3/10-tuples)。
- Allen Downey，[《Think Python》第二版第 13 章](https://greenteapress.com/thinkpython2/html/thinkpython2014.html)。
- [jieba 中文分词](https://github.com/fxsjy/jieba)，分词模式与自定义词典。
