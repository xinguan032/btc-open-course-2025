# Bitcoin Runes 挂单系统 - 前端项目

## 📋 项目概述

Bitcoin Runes 挂单系统前端是一个基于 Next.js 15 构建的现代化 Web 应用，为用户提供直观、易用的符文交易界面。系统支持符文的铸造、挂单、交易等核心功能，采用响应式设计，支持多种设备访问。

## ✨ 主要功能

### 🔨 符文铸造
- 支持自定义符文ID和数量
- 自动UTXO选择和余额验证
- 实时网络状态显示
- 铸造交易构建和广播

### 📊 挂单管理
- 创建买卖挂单
- 实时订单状态更新
- 订单筛选和搜索
- 挂单取消和管理

### 💰 交易执行
- 安全的原子交换流程
- PSBT协作签名
- UTXO选择和验证
- 交易状态跟踪

### 🔐 钱包集成
- 支持多种比特币钱包
- 安全的私钥管理
- 地址验证和连接
- 余额和UTXO查询

## 🏗️ 技术架构

### 核心技术栈
- **框架**: Next.js 15.3.5 (App Router)
- **语言**: TypeScript 5
- **UI库**: React 19
- **样式**: Tailwind CSS 4
- **状态管理**: React Hooks
- **构建工具**: Vite (Next.js内置)

### 主要依赖包
- **UI组件**: Radix UI, Lucide React
- **比特币工具**: bitcoinjs-lib, runelib
- **加密**: tiny-secp256k1
- **工具库**: clsx, class-variance-authority

### 架构特点
- 组件化设计
- 响应式布局
- 类型安全
- 模块化API
- 实时数据更新

## 📁 项目结构

```
ui/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── layout.tsx         # 根布局组件
│   │   ├── page.tsx           # 主页面
│   │   ├── orders/            # 订单相关页面
│   │   └── globals.css        # 全局样式
│   ├── components/             # 可复用组件
│   │   ├── ui/                # 基础UI组件
│   │   │   ├── button.tsx     # 按钮组件
│   │   │   ├── card.tsx       # 卡片组件
│   │   │   ├── input.tsx      # 输入框组件
│   │   │   └── badge.tsx      # 徽章组件
│   │   ├── order-form.tsx     # 订单表单
│   │   ├── order-list.tsx     # 订单列表
│   │   ├── buy-order-modal.tsx # 买入订单模态框
│   │   ├── rune-mint-form.tsx # 符文铸造表单
│   │   ├── transaction-list.tsx # 交易记录列表
│   │   ├── utxo-selector.tsx  # UTXO选择器
│   │   ├── wallet-connect-button.tsx # 钱包连接按钮
│   │   └── order-status.tsx   # 订单状态组件
│   ├── lib/                    # 工具库
│   │   ├── api.ts             # API接口封装
│   │   ├── psbt.ts            # PSBT处理工具
│   │   └── utils.ts           # 通用工具函数
│   └── types/                  # 类型定义
│       ├── unisat.d.ts        # Unisat钱包类型
│       └── tiny-secp256k1.d.ts # 加密库类型
├── public/                     # 静态资源
├── package.json                # 项目配置
├── tailwind.config.ts          # Tailwind配置
├── tsconfig.json               # TypeScript配置
└── README.md                   # 项目说明
```

## 🚀 快速开始

### 环境要求
- Node.js 18.0+
- npm 或 yarn 包管理器
- 现代浏览器支持

### 安装步骤

1. **克隆项目**
```bash
git clone <repository-url>
cd ui
```

2. **安装依赖**
```bash
npm install
# 或
yarn install
```

3. **启动开发服务器**
```bash
npm run dev
# 或
yarn dev
```

4. **访问应用**
打开浏览器访问 `http://localhost:3000`

### 构建生产版本
```bash
npm run build
npm run start
```

## 🔧 核心组件说明

### 1. 主页面 (page.tsx)
- 集成所有主要功能模块
- 提供顶部导航菜单
- 管理全局状态和路由

### 2. 订单表单 (order-form.tsx)
- 创建买卖挂单
- 表单验证和提交
- UTXO选择和验证

### 3. 订单列表 (order-list.tsx)
- 显示所有挂单
- 支持筛选和搜索
- 订单操作（买入、取消等）

### 4. 符文铸造表单 (rune-mint-form.tsx)
- 符文铸造参数配置
- UTXO自动选择
- 铸造交易构建

### 5. 钱包连接按钮 (wallet-connect-button.tsx)
- 钱包连接和断开
- 地址显示和管理
- 连接状态指示

### 6. UTXO选择器 (utxo-selector.tsx)
- UTXO列表显示
- 余额验证
- 选择确认

## 📡 API接口集成

### 后端服务配置
- 基础URL: `http://localhost:8000`
- 支持CORS跨域请求
- RESTful API设计

### 主要接口
- **订单管理**: `/orders/`
- **交易执行**: `/orders/{id}/execute`
- **符文铸造**: `/mint`
- **交易记录**: `/transactions/`
- **健康检查**: `/health`

### 错误处理
- 统一的错误处理机制
- 用户友好的错误提示
- 网络异常重试

## 🎨 用户界面设计

### 设计原则
- 简洁直观的操作流程
- 响应式布局设计
- 一致的设计语言
- 良好的可访问性

### 主题色彩
- 主色调: 蓝色渐变
- 辅助色: 紫色、靛蓝
- 状态色: 成功绿、警告黄、错误红

### 组件样式
- 使用Tailwind CSS框架
- 支持深色/浅色主题
- 动画和过渡效果
- 移动端优化

## 🔐 安全特性

### 钱包安全
- 私钥本地管理
- 地址验证
- 交易签名验证

### 数据安全
- HTTPS通信
- 输入验证和过滤
- XSS防护

### 交易安全
- PSBT协作签名
- 原子交换保证
- 交易状态验证

## 📱 移动端支持

### 响应式设计
- 移动优先的设计理念
- 触摸友好的交互
- 自适应布局

### 性能优化
- 图片懒加载
- 代码分割
- 缓存策略

## 🧪 开发和测试

### 开发环境
- 热重载支持
- TypeScript类型检查
- ESLint代码规范

### 调试工具
- React Developer Tools
- 浏览器开发者工具
- 网络请求监控

### 测试建议
- 组件单元测试
- 集成测试
- 端到端测试

## 🚨 注意事项

### 开发环境
1. 确保后端服务已启动
2. 检查网络连接和API地址
3. 验证钱包连接状态

### 生产环境
1. 配置正确的API地址
2. 启用HTTPS
3. 设置环境变量

### 安全提醒
1. 不要在代码中硬编码私钥
2. 使用环境变量管理敏感信息
3. 定期更新依赖包

## 🔍 常见问题

### Q1: 如何连接钱包？
A: 点击右上角的"连接钱包"按钮，选择支持的钱包类型

### Q2: 创建挂单失败怎么办？
A: 检查网络连接、钱包余额和UTXO状态

### Q3: 符文铸造需要什么条件？
A: 需要足够的BTC余额和有效的UTXO

### Q4: 如何查看交易状态？
A: 在"交易"标签页查看所有交易记录

## 📞 技术支持

### 文档资源
- 后端API文档: `http://localhost:8000/docs`
- 项目代码仓库
- 开发文档

### 问题反馈
- 提交Issue到项目仓库
- 联系开发团队
- 查看常见问题解答

### 社区支持
- 技术论坛讨论
- 开发者社区
- 在线帮助文档

## 📈 未来规划

### 功能增强
- 更多钱包支持
- 高级交易功能
- 移动端应用

### 性能优化
- 代码分割优化
- 缓存策略改进
- 加载速度提升

### 用户体验
- 界面设计优化
- 操作流程简化
- 多语言支持

---
