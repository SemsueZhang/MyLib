---
id: opt-course-b
title: 附录 B　矩阵微积分
type: lecture
order: 22
tags: [最优化理论与方法, 方向导数, 链式法则, 矩阵梯度]
---

# 附录 B　矩阵微积分

矩阵微积分中，梯度的形状由自变量决定。对标量函数 $f(X)$，把所有一阶变化写成同一个内积，就能从中读出与 $X$ 同形的梯度。这个办法也能避免逐项求导时混淆矩阵的乘法次序。

## B.1 微分与梯度 {#differential}

约定向量为列向量，矩阵内积为 $\langle G,H\rangle_F=\operatorname{tr}(G^\top H)$。若

$$
f(X+H)=f(X)+\langle G,H\rangle_F+o(\|H\|_F),
$$

则 $\nabla_X f=G$。利用迹的循环性质可以把扰动 $H$ 移到乘积最后，但不能任意交换相邻矩阵。

例如 $f(x)=x^\top Qx/2$ 的一阶项为 $(h^\top Qx+x^\top Qh)/2$，故梯度为 $(Q+Q^\top)x/2$。只有对称部分参与计算，反对称部分的二次型恒为零。

## B.2 复合函数 {#chain}

令 $F(x)=f(Ax+b)$，内层变化为 $Ah$。由 $\nabla f(Ax+b)^\top Ah=h^\top A^\top\nabla f(Ax+b)$，得

$$
\begin{aligned}\nabla F&=A^\top\nabla f(Ax+b),\\ \nabla^2F&=A^\top\nabla^2f(Ax+b)A.\end{aligned}
$$

若内层是非线性向量 $r(x)$，对 $F=\|r(x)\|^2/2$ 则有 $\nabla F=J_r^\top r$。再次求导时两个因子都要变化，得到 $J_r^\top J_r+\sum_i r_i\nabla^2r_i$。高斯–牛顿法保留第一项，小残差且二阶导数有界时，第二项才有理由较小。

## B.3 矩阵最小二乘 {#matrix}

设 $R=AXB-C$，目标为 $\|R\|_F^2/2$。扰动 $X$ 后残差增加 $AHB$，故一阶变化为

$$
\operatorname{tr}(R^\top AHB)=\operatorname{tr}(BR^\top AH)=\langle A^\top RB^\top,H\rangle_F.
$$

于是梯度为 $A^\top RB^\top$，Hessian 作用在 $H$ 上为 $A^\top AHB B^\top$。与 $H$ 再取内积得 $\|AHB\|_F^2\ge0$，这就直接证明了凸性。

## B.4 对数行列式 {#logdet}

对正定 $X$ 与对称扰动 $H$，令 $D=X^{-1/2}HX^{-1/2}$，其特征值为 $\lambda_i$。在零附近

$$
\log\frac{\det(X+tH)}{\det X}=\sum_i\log(1+t\lambda_i).
$$

一阶导数为 $\operatorname{tr}(X^{-1}H)$，故梯度为 $X^{-1}$。二阶方向导数为 $-\sum_i\lambda_i^2$，对非零 $H$ 严格为负，说明对数行列式在正定锥上严格凹。

## 习题

**练习 B.1　方向检验**

对 $f(x)=\|Ax-b\|^2/2$，证明中心差分对任意非零步长都精确给出方向导数，忽略舍入。

*本章自编。*

:::solution
展开 $f(x+th)$ 与 $f(x-th)$，常数项和二次项抵消，差为 $2t(Ax-b)^\top Ah$。除以 $2t$ 即得。
:::

**练习 B.2　逆矩阵微分**

对可逆 $X$，求 $X^{-1}$ 沿 $H$ 的导数，再求 $a^\top X^{-1}b$ 的梯度。

*本章自编。*

:::solution
对 $XX^{-1}=I$ 微分得 $HX^{-1}+X D=0$，故 $D=-X^{-1}HX^{-1}$。将 $a^\top Db$ 写成迹，得梯度 $-X^{-\top}ab^\top X^{-\top}$。
:::

**练习 B.3　非线性残差**

令 $r(x)=x^2-1$。在 $x=0$ 处比较 $\|r\|^2/2$ 的精确二阶导数和高斯–牛顿近似。

*本章自编。*

:::solution
精确值为 $6x^2-2$ 在零处的值 $-2$，近似为 $4x^2=0$。此点残差为 $-1$，被省去的一项恰好包含全部负曲率。
:::

## 参考资料

- Stephen Boyd、Lieven Vandenberghe，[《凸优化》](https://web.stanford.edu/~boyd/cvxbook/)，第 3 章、附录 A。
- Jorge Nocedal、Stephen Wright，[《Numerical Optimization》](https://doi.org/10.1007/978-0-387-40065-5)，第二版，第 10 章。
