# 基于卖家PSBT扩展的原子交换实现

## 1. 设计理念

### 传统方法 vs 扩展方法
```
传统方法：
卖家PSBT → 买家PSBT（新建） → 合并 → 最终交易

扩展方法：
卖家PSBT → 直接扩展 → 最终交易
```

### 优势
1. **更简洁**：直接在卖家PSBT基础上添加买家信息
2. **更安全**：保留卖家的原始签名和结构
3. **更高效**：减少PSBT的复制和合并步骤
4. **更直观**：符合原子交换的设计理念

## 2. 实现流程

### 2.1 卖家PSBT结构
```typescript
// 卖家PSBT（挂单时创建）
{
  输入: [
    {
      hash: "卖家的符文UTXO的txid",
      index: 0,
      witnessUtxo: { script: "符文UTXO的scriptPubKey", value: 546 },
      partialSig: "卖家的签名"  // 关键：保留卖家签名
    }
  ],
  输出: [
    {
      script: "OP_RETURN符文数据",  // 输出0
      value: 0
    },
    {
      address: "卖家地址",          // 输出1（找零）
      value: 546
    }
  ]
}
```

### 2.2 扩展后的PSBT结构
```typescript
// 扩展后的PSBT（买入时创建）
{
  输入: [
    {
      hash: "卖家的符文UTXO的txid",  // 从卖家PSBT继承
      index: 0,
      witnessUtxo: { script: "符文UTXO的scriptPubKey", value: 546 },
      partialSig: "卖家的签名"       // 保留卖家签名
    },
    {
      hash: "买家的付款UTXO的txid",  // 新增买家输入
      index: 0,
      witnessUtxo: { script: "付款UTXO的scriptPubKey", value: 10000 }
    }
  ],
  输出: [
    {
      address: "卖家地址",          // 输出0：卖家收款
      value: 5000
    },
    {
      address: "买家地址",          // 输出1：买家收符文
      value: 546
    },
    {
      script: "OP_RETURN符文数据",  // 输出2：从卖家PSBT继承
      value: 0
    },
    {
      address: "买家地址",          // 输出3：买家找零
      value: 4454
    }
  ]
}
```

## 3. 实现步骤

### 3.1 解析卖家PSBT
```typescript
const sellerPsbt = bitcoin.Psbt.fromBase64(params.sellerPsbt);
```

### 3.2 添加买家输入
```typescript
sellerPsbt.addInput({
  hash: params.buyerUtxo.txid,
  index: params.buyerUtxo.vout,
  witnessUtxo: {
    script: Buffer.from(params.buyerUtxo.scriptPubKey, 'hex'),
    value: params.buyerUtxo.value,
  },
});
```

### 3.3 获取OP_RETURN数据
```typescript
const currentOutputs = sellerPsbt.data.globalMap.unsignedTx.outs;
let opReturnScript: Buffer | null = null;

for (let i = 0; i < currentOutputs.length; i++) {
  const output = currentOutputs[i];
  if (output.script.length > 0 && output.value === 0) {
    opReturnScript = output.script;
    break;
  }
}
```

### 3.4 重新构建输出
```typescript
// 创建新的PSBT，包含所有输入和输出
const finalPsbt = new bitcoin.Psbt({ network: bitcoin.networks.testnet });

// 添加所有输入（包括卖家的签名）
sellerInputs.forEach((input, index) => {
  const txIn = sellerPsbt.data.globalMap.unsignedTx.ins[index];
  finalPsbt.addInput({
    hash: txIn.hash,
    index: txIn.index,
    witnessUtxo: input.witnessUtxo,
    partialSig: input.partialSig, // 保留卖家签名
  });
});

// 添加买家输入
finalPsbt.addInput({
  hash: params.buyerUtxo.txid,
  index: params.buyerUtxo.vout,
  witnessUtxo: {
    script: Buffer.from(params.buyerUtxo.scriptPubKey, 'hex'),
    value: params.buyerUtxo.value,
  },
});

// 添加新的输出
finalPsbt.addOutput({
  address: params.sellerAddress,
  value: params.total_price, // 卖家收款
});

finalPsbt.addOutput({
  address: params.buyerAddress,
  value: 546, // 买家收符文
});

finalPsbt.addOutput({
  script: opReturnScript,
  value: 0, // OP_RETURN
});
```

## 4. 签名流程

### 4.1 卖家签名（挂单时）
```typescript
// 卖家对符文UTXO签名
const signedSellerPsbt = await window.unisat.signPsbt(sellerPsbt);
// 存储到数据库
```

### 4.2 买家签名（买入时）
```typescript
// 买家对付款UTXO签名
const signedFinalPsbt = await window.unisat.signPsbt(finalPsbt);
// 此时PSBT包含：
// - 卖家对符文UTXO的签名
// - 买家对付款UTXO的签名
```

## 5. 安全机制

### 5.1 签名保留
- **卖家签名**：在扩展过程中完全保留
- **买家签名**：只对新增的输入签名
- **双重验证**：需要双方都签名才能广播

### 5.2 输出验证
- **OP_RETURN**：从卖家PSBT继承，确保符文转移正确
- **收款金额**：固定为订单价格，买家无法修改
- **找零计算**：基于实际输入输出计算

### 5.3 原子性保证
- **单一交易**：所有操作在一个PSBT中完成
- **要么全成功，要么全失败**：不存在部分执行的情况

## 6. 优势总结

### 6.1 技术优势
1. **代码简洁**：减少PSBT的复制和合并逻辑
2. **性能更好**：减少内存使用和计算开销
3. **错误更少**：减少PSBT操作步骤，降低出错概率

### 6.2 安全优势
1. **签名完整**：完全保留卖家的原始签名
2. **结构清晰**：输入输出关系更加明确
3. **验证简单**：更容易验证交易的完整性

### 6.3 维护优势
1. **逻辑清晰**：基于扩展而不是重建
2. **调试容易**：可以清楚地看到扩展过程
3. **扩展性好**：容易添加新的功能

## 7. 注意事项

### 7.1 输入顺序
- 保持卖家输入在前，买家输入在后
- 确保签名对应正确的输入

### 7.2 输出顺序
- 卖家收款 → 买家收符文 → OP_RETURN → 找零
- 保持输出顺序的一致性

### 7.3 错误处理
- 验证卖家PSBT的完整性
- 确保OP_RETURN数据正确
- 处理金额不足的情况 