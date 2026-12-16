---
id: python-course-11
title: 第11章 Python 程序设计方法
type: lecture
order: 11
chapter: 11
tags: [Python, 程序设计, 分解, 测试, 数据校验]
---

# 第11章 Python 程序设计方法

程序设计中的许多错误，出现在写下第一行代码以前。成绩表上有 80 分、缺考和零分三条记录，若问“登记的学生中有多少人及格”，答案是三分之一，若问“参加考试的人中有多少人及格”，答案是二分之一。两份报告的分子相同，程序需要记录的分母却不同。

## 11.1 需求与约定 {#contract}

本例约定每行代表一次独立记录，只统计区间 $[0,100]$ 中的整数成绩，60 分及以上为及格。空白和缺列按缺考处理，不计入分母。其他非法成绩应报告错误，防止程序在不知情的情况下改变统计对象。没有有效成绩时显示“暂无成绩”。

由此可以列出三组小样本。单独的零分应得到 `0.0%`，只有缺考时应得到“暂无成绩”，而 `59, 60` 两个观测应给出 `50.0%`。这三种情况分别检验了零值、空集和分档边界。

先把角色分清。成绩录入者知道一格空白表示缺考，报表使用者知道分母是否包含缺考，编程者则要把这些规则写成可以复核的输入和输出。若两边对空白的解释不同，最合适的处理是先确认约定。把空白直接填成零会永久抹掉两类记录之间的区别。

| 输入字段 | 有效人数 | 及格人数 | 报告 |
| --- | ---: | ---: | --- |
| `[""]` | 0 | 0 | 暂无成绩 |
| `["0"]` | 1 | 0 | 0.0% |
| `["59", "60"]` | 2 | 1 | 50.0% |
| `["60", "101"]` | — | — | 报告非法数据 |

最后一行刻意把有效值放在错误以前。若程序只处理第一条记录就提前返回，也可能给出看似可信的比例。下面把“哪些记录可以进入统计”和“怎样计算比例”分别写成能单独调用的函数。

## 11.2 自顶向下分解 {#design}

一个直接的分工是把原始文本交给 `parse_score`，让 `pass_rate` 在数据流上累计人数，最后由 `format_rate` 决定怎样显示。读取 CSV 的操作仍然放在调用者那里。这样同一套统计规则既能接收文件中的列，也能接收测试中的短列表。

```python
def parse_score(field):
    if field is None or not field.strip():
        return None
    score = int(field)
    if not 0 <= score <= 100:
        raise ValueError("分数越界")
    return score

def pass_rate(fields):
    passed = total = 0
    for field in fields:
        score = parse_score(field)
        if score is None:
            continue
        total += 1
        if score >= 60:
            passed += 1
    return passed / total if total else None

def format_rate(rate):
    return "暂无成绩" if rate is None else f"{rate:.1%}"
```

`parse_score` 的输入约定是字符串或 `None`。`int` 转换不成功时会抛出 `ValueError`，由知道记录位置的上层程序决定怎样提示。`pass_rate` 返回的是比例，`format_rate` 才把它变成百分数。若改成保留两位小数，无须重新检查统计循环。

### Python 之禅

在一个新的解释器会话中执行 `import this`，首次导入时会打印 Tim Peters 写的《Python 之禅》。其中几条原则可以直接用刚才的程序检验。

若把 `if score is None:` 简写成 `if not score:`，缺考与零分就会同时被跳过。原来 `["80", "", "0"]` 中有两人参加考试，现在只剩一人，及格率从 50% 变成了 100%。**显式优于隐式**，在这里意味着把要排除的情形准确地写出来。

跳过缺考后，余下的语句都可以直接处理有效分数。用 `continue` 提前结束这一轮，免去了把累计和分档再缩进一层，这体现了**扁平优于嵌套**。但越界分数不能顺手用另一个 `continue` 略去。缺考是约定允许的输入，越界则需要有人更正。**错误不应被悄悄忽略**，具体怎样报告，要看哪一层掌握了出错记录的位置。

:::example[追踪一次调用]
对 `["80", "", "0"]`，`parse_score` 依次交回 `80`、`None` 和 `0`。两个计数器从 $(0,0)$ 变为 $(1,1)$，缺考时保持不变，最后变为 $(1,2)$。这里第一个数是及格人数，第二个数是有效人数。

若把 `pass_rate` 的结果直接写成 `"50.0%"`，调用者就很难再把它与另一个班的比例做数值比较。保留数值到最后，既方便测试，也允许同一结果出现在网页、文件或终端中。
:::

## 11.3 自底向上测试 {#tests}

设计时先确定整份报告应满足什么要求，测试时可以反过来，先验收单个字段，再验收统计和显示。比如要检查百分比格式，直接调用 `format_rate(0.5)` 即可。即使文件读取部分尚未写完，也能确定这一步是否符合约定。

`assert` 后面写的是预期成立的条件。通常运行时，条件为真，程序继续执行，条件为假，就会在这一行引发 `AssertionError`。下面的测试与上一节函数定义放在同一文件中。

```python
assert parse_score(" 60 ") == 60
assert parse_score("") is None
assert pass_rate(["0"]) == 0
assert pass_rate(["59", "60"]) == 0.5
assert format_rate(pass_rate([None, ""])) == "暂无成绩"
assert format_rate(pass_rate(["80", "", "0"])) == "50.0%"
```

若最后一次断言失败，可以先检查比例是否为 `0.5`。比例正确时只需检查显示层，比例错误时再跟踪字段转换与累计过程。`assert` 适合说明测试预期，不能代替正式输入检查，因为优化模式可以关闭断言。

若统计函数改为返回 `(及格人数, 有效人数)`，还要核对显示函数的形参。假定 `result = (2, 3)`，`format_summary(passed, total)` 接收两个实参，调用时应写 `format_summary(*result)`，等价于 `format_summary(2, 3)`。省掉星号只传入了一个元组。即使两个函数各自通过测试，组装后也会在这里失败。

逐条列答案需要先知道正确值。有时即使尚未算出结果，我们也知道对输入做某些变换后，答案应满足什么关系。例如，改变行的次序、增加缺考记录、把整批记录重复一次，都不应改变这里定义的比例。

```python
fields = ["59", "60", "90", ""]
baseline = pass_rate(fields)
assert pass_rate(fields[::-1]) == baseline
assert pass_rate(fields + [None]) == baseline
assert pass_rate(fields * 2) == baseline
print(format_rate(baseline))
```

结果为 `66.7%`。三个断言各检查一种关系。若程序永远返回零，这三条也可能全通过，所以还需保留那组有明确答案的样本。

### 错误位置

下层转换器只拿到一个值，不知道它来自哪条记录。读取者知道记录号，适合在这里补充错误信息，再把原来的原因一并保留下来。

```python
def checked(fields):
    for number, field in enumerate(fields, start=1):
        try:
            parse_score(field)
        except ValueError as err:
            raise ValueError(f"记录 {number} 无效") from err

try:
    checked(["80", "101"])
except ValueError as err:
    print(err, err.__cause__)
```

输出 `记录 2 无效 分数越界`。`from err` 保留了导致本次异常的原始异常。对于大文件，可把这个检查并入统计循环，避免让只能读一次的输入先被检查过程耗尽。

## 11.4 组装与验证 {#integration}

短列表让我们可以单独检查统计规则，却绕过了 CSV 的表头与字段划分。下面用 `StringIO` 代替磁盘文件，仍然让真实的 CSV 读取器、转换函数和报表函数依次工作。这样既能检查最终比例，也能检验读取器给出的那一列能否直接交给统计函数。

```python
import csv
from io import StringIO

source = StringIO("name,score\n甲,80\n乙,\n丙,0\n")
rows = csv.DictReader(source)
if "score" not in (rows.fieldnames or []):
    raise ValueError("缺少成绩列")
print(format_rate(pass_rate(row["score"] for row in rows)))
```

输出为 `50.0%`。表头缺少成绩列是整份文件的格式错误，某一行缺少成绩则按前面的约定处理。

传入 `pass_rate` 的 `row["score"] for row in rows` 是**生成器表达式**。每当统计循环需要一个新字段，它才从读取器取下一条记录，交出这一行的分数。作为调用中唯一的实参时，生成器表达式可以省略自己外面的一对圆括号。把最后一行展开，就能观察到读取的位置。下例重新建立读取器，以免沿用上面已经读完的输入。

```python
rows = csv.DictReader(StringIO("name,score\n甲,80\n乙,\n丙,0\n"))
fields = (row["score"] for row in rows)
print(next(fields))
print(list(fields))
print(list(fields))
```

第一次取出 `"80"`，第二次只剩 `['', '0']`，第三次得到 `[]`。若调试时先打印 `list(fields)` 看看内容，再把同一个生成器交给 `pass_rate`，报告就会变成“暂无成绩”。对只读一次的输入，检查也会消耗数据。

直接逐条统计时，处理 $n$ 条定长记录的时间为 $O(n)$，只需常数个额外变量。这个测试验证了从文本到报告的衔接。正式使用时还应从一个实际文件读回相同的样本，检查路径和编码，这两步在 `StringIO` 中都没有发生。

若需求改为“同一人的多次成绩只取最高分”，每行的含义已经变化。应在统计前按学号归并，并增加重复学号的测试。最终显示比例的那一层仍可沿用。

### 需求变更

用同一位学生的 40 分和 80 分做一次小实验。按记录统计为 50%，按每人最高分统计则为 100%。为了让旧的计算仍能使用，可以先把多条记录归成每人一条，再交给原来的函数。

```python
def best_scores(rows):
    best = {}
    for name, field in rows:
        score = parse_score(field)
        if score is None:
            continue
        if name not in best or score > best[name]:
            best[name] = score
    return best

rows = [("A", "40"), ("A", "80"), ("B", "0")]
best = best_scores(rows)
print(best)
print(format_rate(pass_rate(str(s) for s in best.values())))
```

输出 `{'A': 80, 'B': 0}` 和 `50.0%`。按原始三条记录统计则只有三分之一及格。旧接口要求接收文本，所以最后把整数转回字符串，又由 `parse_score` 转为整数。这段往返暴露了接口上一个值得改进的地方。若两种报表长期共存，可以把数值统计单独提取出来，让两条路径共享它。

新需求还改变了空间开销。以前只要两个计数器，现在需要记住每个学号的最好成绩。若共有 $k$ 名学生，额外记录数随 $k$ 增长。功能变化带来的代价，也应当和新测试一起复查。

## 习题

:::exercise[规则与界面]
把 60 分及格改成 70 分及格。三层中应改哪一层？写一个使新旧版本结果不同的最短输入。

*改编自《Python for Everybody》习题 4.7。*
:::

:::solution
改变判断及格的统计层。`["60"]` 从 100% 变成 0%。字段读取和百分数显示的约定都没有变化。再用 `["70"]` 检查端点。
:::

:::exercise[零分与缺考]
把 `if score is None` 改成 `if not score`，哪一个最小样例可以发现错误？

*本章自编。*
:::

:::solution
用 `["0"]`。正确结果是数值零，误写后跳过唯一记录，返回 `None`。这个例子能直接区分两种条件。
:::

:::exercise[非法与缺失]
若把所有无法转成整数的字段都视作缺考，输入 `["60", "错"]` 会输出什么？为何违反原约定？

*改编自《Python for Everybody》习题 3.2。*
:::

:::solution
会悄悄忽略第二条，输出 100%。原约定只允许空白或缺列成为缺考，其他错误应能定位。测试应期待 `ValueError`，并保留是哪一条记录出错。
:::

:::exercise[短路条件]
将 `field is None or not field.strip()` 的两项交换，有哪个输入会让原本的缺考判断失败？

*改编自《Python for Everybody》习题 8.3。*
:::

:::solution
传入 `None` 时，原式第一项为真，跳过右边。交换后先调用不存在的 `strip` 方法，产生 `AttributeError`。空字符串无法暴露这项差别。
:::

:::exercise[异常测试]
给 `parse_score` 设计两个失败用例，分别覆盖转换失败和范围错误。

*本章自编。*
:::

:::solution
`"abc"` 在 `int` 转换时失败，`"101"` 转换成功后才触发范围检查。两者都应抛出 `ValueError`。只测试非法文字不能说明上界已受检查。
:::

:::exercise[关系测试]
某实现对所有非空输入恒返回 0.5。哪些重排测试无法排除它？设计一条可以排除的关系。

*本章自编。*
:::

:::solution
逆序、重复整批都保持恒值。可取 `["0"]` 并追加 `"100"`，新比例应当严格增加。恒值实现不能通过。也可以直接对单条零分检查结果为零。
:::

:::exercise[合并批次]
甲组 1 人中 1 人及格，乙组 9 人中 3 人及格。为什么不能直接平均两组的及格率？给出便于分批汇总的接口。

*本章自编。*
:::

:::solution
直接平均得到约 66.7%，实际为 `(1+3)/(1+9)`，即 40%。让每组返回 `(passed, total)`，逐项求和后只做一次除法，空组也可返回 `(0, 0)`。
:::

:::exercise[并列最高分]
按学号保留最高分和第一次取得该分的记录号。对同一人先后读到 50、80、80，应保存什么？

*改编自《Python for Everybody》习题 9.4。*
:::

:::solution
保存 `(80, 2)`。只在遇到严格更高的分数时更新。若用大于等于，第三条就会错误地覆盖第一次达到最高分的位置。
:::

:::exercise[空流与表头]
带有 `score` 列却无数据的表，与只有 `name` 列的表，分别期望什么？为什么要在迭代之前查表头？

*改编自《Python for Everybody》习题 7.2。*
:::

:::solution
前者显示暂无成绩，后者应报告字段缺失。若把列检查放进循环，两张空表都不会进入循环体，格式错误就被漏掉。
:::

:::exercise[文本处理流程]
要统计英文文件中含字母 e 的单词比例，忽略大小写和两边标点。将任务拆成可独立测试的步骤，并给一个样例。

*改编自《Think Python》第二版习题 13.1。*
:::

:::solution
按行拆词，去掉两端标点，转小写并排除空词，再统计总词数和含 e 的词数，最后沿用比例显示函数。`"Eat, tea! sky ."` 应留下三个词，其中两个含 e，显示 `66.7%`。空输入按无数据处理。
:::

:::exercise[重构验收]
把统计层拆成接收整数的 `rate_of`。用一组输入分别检查文本转换和数值统计，并指出哪项检查不能省。

*本章自编。*
:::

:::solution
取 `["", "0", "60"]`，转换并滤去缺考后应得 `[0, 60]`，数值层应得 0.5。再从原始文本运行整条路径，应显示 50.0%。最后的检查可以发现调用者把零一起过滤掉的接线错误。
:::

:::exercise[一次性输入]
为 `pass_rate` 写一项测试，能区分“一次遍历同时计数”和“先遍历求人数，再遍历求及格人数”。为什么只传列表容易漏掉这个错误？

*本章自编。*
:::

:::solution
列表每次遍历都会新建迭代器，第二遍仍能读到数据。改用生成器，第一遍耗尽后就没有第二遍。

```python
fields = (text for text in ["0", "", "60"])
assert pass_rate(fields) == 0.5
```

有效人数为 2，及格人数为 1。错误实现若先统计有效人数，第二次求和会得到零。
:::

:::exercise[分批取最高分]
成绩分两批到达，每人只保留一次最高分。甲在第一批得 40、第二批得 90，乙只在第二批得 0。写出合并两张最高分表的函数，验证它与一次读完的结果相同。

*本章自编。*
:::

:::solution
合并时按学号取两个局部最大值中的较大者，不能累加每批有效人数。每个学号在总表中只保留一项。

```python
def merge_best(left, right):
    result = left.copy()
    for key, value in right.items():
        if key not in result or value > result[key]:
            result[key] = value
    return result

a = [("甲", "40")]
b = [("甲", "90"), ("乙", "0")]
merged = merge_best(best_scores(a), best_scores(b))
assert merged == best_scores(a + b) == {"甲": 90, "乙": 0}
```

对每人而言，全部记录的最大值等于各批最高分的最大值。即使某一批全是缺考，其空表也不会改变另一批的结果。
:::

## 参考资料

- Python 3 文档，[异常处理](https://docs.python.org/zh-cn/3/tutorial/errors.html)。
- Python 3 文档，[unittest 测试框架](https://docs.python.org/zh-cn/3/library/unittest.html)。
- Python 3 文档，[生成器表达式](https://docs.python.org/zh-cn/3/reference/expressions.html)。
- Allen Downey，《Think Python》第二版，[第 13 章](https://greenteapress.com/thinkpython2/html/thinkpython2014.html)。
- Charles Severance，[《Python for Everybody》第 4 章](https://www.py4e.com/html3/04-functions)。
- Charles Severance，[《Python for Everybody》第 3 章](https://www.py4e.com/html3/03-conditional)。
- Charles Severance，[《Python for Everybody》第 8 章](https://www.py4e.com/html3/08-lists)。
- Charles Severance，[《Python for Everybody》第 9 章](https://www.py4e.com/html3/09-dictionaries)。
- Charles Severance，[《Python for Everybody》第 7 章](https://www.py4e.com/html3/07-files)。
- Python Enhancement Proposals，[PEP 20 – The Zen of Python](https://peps.python.org/pep-0020/)。
