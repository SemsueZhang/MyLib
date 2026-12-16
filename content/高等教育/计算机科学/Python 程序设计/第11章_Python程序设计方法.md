---
id: python-course-11
title: 第11章 Python 程序设计方法
type: lecture
order: 11
chapter: 11
tags: [Python, 程序设计, 分解, 测试, 数据校验]
---

# 第11章 Python 程序设计方法

程序设计方法可以从一条验收规则开始。给定一份成绩表，要求报告及格率。若有三行记录，分别为 80 分、缺考和零分，按登记人数计算得到三分之一，按有效成绩计算却是二分之一。实现之前，先要确定分母的含义。

## 11.1 需求与约定 {#contract}

本例约定每行代表一次独立记录，只统计区间 $[0,100]$ 中的整数成绩，60 分及以上为及格。空白和缺列按缺考处理，不计入分母。其他非法成绩应报告错误，防止程序在不知情的情况下改变统计对象。没有有效成绩时显示“暂无成绩”。

由此可以列出三组小样本。单独的零分应得到 `0.0%`，只有缺考时应得到“暂无成绩”，而 `59, 60` 两个观测应给出 `50.0%`。这三种情况分别检验了零值、空集和分档边界。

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

这样的分工也体现了 Python 之禅中强调的明确与可读性。用 `score is None` 明确排除缺失项，仅多写几个字符，却保留了零分和缺考的区别。

## 11.3 自底向上测试 {#tests}

先验收单个字段，再验收整组输入。下面的测试与上一节函数定义放在同一文件中。

```python
assert parse_score(" 60 ") == 60
assert parse_score("") is None
assert pass_rate(["0"]) == 0
assert pass_rate(["59", "60"]) == 0.5
assert format_rate(pass_rate([None, ""])) == "暂无成绩"
assert format_rate(pass_rate(["80", "", "0"])) == "50.0%"
```

若最后一次断言失败，可以先检查比例是否为 `0.5`。比例正确时只需检查显示层，比例错误时再跟踪字段转换与累计过程。`assert` 适合说明测试预期，不能代替正式输入检查，因为优化模式可以关闭断言。

## 11.4 组装与验证 {#integration}

```python
import csv
from io import StringIO

source = StringIO("name,score\n甲,80\n乙,\n丙,0\n")
rows = csv.DictReader(source)
if "score" not in (rows.fieldnames or []):
    raise ValueError("缺少成绩列")
print(format_rate(pass_rate(row["score"] for row in rows)))
```

输出为 `50.0%`。表头缺少成绩列是整份文件的格式错误，某一行缺少成绩则按前面的约定处理。逐条读取时只需维护两个计数器，处理 $n$ 条定长记录的时间为 $O(n)$，统计本身只用常数个额外变量。

若需求改为“同一人的多次成绩只取最高分”，每行的含义已经变化。应在统计前按学号归并，并增加重复学号的测试。最终显示比例的那一层仍可沿用。

## 习题

:::exercise[零分与缺考]
把 `if score is None` 改成 `if not score`，哪一个最小样例可以发现错误？

*本章自编。*
:::

:::solution
用 `["0"]`。正确结果是数值零，误写后跳过唯一记录，返回 `None`。这个例子能直接区分两种条件。
:::

:::exercise[异常测试]
给 `parse_score` 设计两个失败用例，分别覆盖转换失败和范围错误。

*本章自编。*
:::

:::solution
`"abc"` 在 `int` 转换时失败，`"101"` 转换成功后才触发范围检查。两者都应抛出 `ValueError`。只测试非法文字不能说明上界已受检查。
:::

:::exercise[合并批次]
甲组 1 人中 1 人及格，乙组 9 人中 3 人及格。为什么不能直接平均两组的及格率？给出便于分批汇总的接口。

*本章自编。*
:::

:::solution
直接平均得到约 66.7%，实际为 `(1+3)/(1+9)`，即 40%。让每组返回 `(passed, total)`，逐项求和后只做一次除法，空组也可返回 `(0, 0)`。
:::

:::exercise[文本处理流程]
要统计英文文件中含字母 e 的单词比例，忽略大小写和两边标点。将任务拆成可独立测试的步骤，并给一个样例。

*改编自《Think Python》第二版习题 13.1。*
:::

:::solution
按行拆词，去掉两端标点，转小写并排除空词，再统计总词数和含 e 的词数，最后沿用比例显示函数。`"Eat, tea! sky ."` 应留下三个词，其中两个含 e，显示 `66.7%`。空输入按无数据处理。
:::

## 参考资料

- Python 3 文档，[异常处理](https://docs.python.org/zh-cn/3/tutorial/errors.html)。
- Python 3 文档，[unittest 测试框架](https://docs.python.org/zh-cn/3/library/unittest.html)。
- Python 3 文档，[生成器表达式](https://docs.python.org/zh-cn/3/reference/expressions.html)。
- Allen Downey，《Think Python》第二版，[第 13 章](https://greenteapress.com/thinkpython2/html/thinkpython2014.html)。
