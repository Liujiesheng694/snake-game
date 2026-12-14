# 贪吃蛇 · Snake

一个用**原生 HTML + CSS + JavaScript + Canvas 2D**实现的贪吃蛇小游戏。
无框架、无依赖、无构建工具，双击 `index.html` 即可运行。

## 在线试玩

[点击在线试玩贪吃蛇](https://liujiesheng694.github.io/snake-game/)


## 功能

- 方向键 / WASD / 手机滑动 / 虚拟方向键四种操作方式
- 三档难度（简单 / 普通 / 困难），速度随难度切换
- 每吃一颗食物加速，分数、长度实时显示
- `localStorage` 持久化最高分，刷新不丢
- 撞墙、撞自己判定；暂停 / 继续 / 重新开始
- 移动端适配：小屏显示虚拟方向键

## 运行方式

```bash
# 方式一：直接双击 index.html

# 方式二：本地起一个静态服务器（推荐，和线上环境一致）
python -m http.server 8080
# 浏览器打开 http://localhost:8080
```

## 技术实现与面试讲解要点

### 1. 游戏循环：为什么用 setTimeout 而不是 setInterval
蛇的速度要随分数动态变化（`speed = max(MIN_SPEED, speed - SPEED_STEP)`），
`setInterval` 改间隔需要反复清除重建，而 `setTimeout` 递归天然支持每轮读取最新间隔。

### 2. 方向缓冲队列：解决「连按掉头自杀」
经典 bug：蛇向右走时玩家快速按「上、左」，若在同一帧内直接改方向，
蛇会先变成向上再变成向左，结果是向左撞进自己身体。
解法是维护一个最多 2 个元素的 `dirQueue`，**每帧只消费一个方向**，
且入队时校验「不能与队尾反向、不能与队尾同向」。

### 3. 食物生成：避开蛇身且不死循环
蛇很长时，随机坐标反复命中蛇身会导致循环卡死。
做法是每帧先收集所有空格坐标到 `empty` 数组，再从数组中随机取一个，
保证 O(1) 命中且不会死循环。

### 4. 数据持久化
最高分用 `localStorage.setItem/getItem` 保存，key 为 `snake_best_score`。

### 5. Canvas 绘制
- `fillRect` 画背景，`arcTo` 封装 `roundRect` 画圆角蛇身与食物
- 蛇头用 `dir` 计算眼睛位置，朝向跟随移动方向
- 每帧全屏重绘（背景 → 网格 → 食物 → 蛇）

## 项目结构

```
snake-game/
├── index.html   # 页面结构
├── style.css    # 样式与响应式
├── game.js      # 游戏逻辑（核心）
└── README.md    # 本文档
```

## 可继续迭代的方向

- 增加障碍物模式
- 增加关卡与通关进度
- 用 Vue 重写状态管理部分，展示框架能力
- 加入音效与结算动画
