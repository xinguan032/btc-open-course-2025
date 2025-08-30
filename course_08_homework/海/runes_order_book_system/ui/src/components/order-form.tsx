"use client";
import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { BadgeDollarSign, RefreshCw } from "lucide-react";
import { createSellerPsbt } from '../lib/psbt';

interface OrderFormProps {
  onSubmit: (formData: any) => void;
  walletAddress: string | null;
  onUtxoSelect?: (utxo: any) => void;
}

export function OrderForm({ onSubmit, walletAddress, onUtxoSelect }: OrderFormProps) {
  const [form, setForm] = useState({
    rune_id: '',
    rune_total: 1000,
    total_price: 0,
    amount: 500,
    fee: 500,
    type: 'sell',
  });
  const [utxos, setUtxos] = useState<any[]>([]);
  const [isLoadingUtxos, setIsLoadingUtxos] = useState(false);
  const [selectedUtxo, setSelectedUtxo] = useState<any | null>(null);

  const price = form.amount > 0 ? Math.ceil((form.amount * form.total_price + form.fee) / form.amount) : 0;

  async function fetchUtxos() {
    setIsLoadingUtxos(true);
    try {
      if (!walletAddress) {
        setUtxos([]);
        setIsLoadingUtxos(false);
        return;
      }
      const isTestnet = walletAddress.startsWith('tb1') || walletAddress.startsWith('bcrt1');
      const baseUrl = isTestnet ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
      const txsUrl = `${baseUrl}/address/${walletAddress}/txs`;
      const txsResponse = await fetch(txsUrl);
      if (txsResponse.ok) {
        const txsData = await txsResponse.json();
        const result: any[] = [];
        for (const tx of txsData) {
          const vout0 = tx.vout && tx.vout[0];
          const vout1 = tx.vout && tx.vout[1];
          if (
            vout0 && vout0.scriptpubkey_type === 'op_return' &&
            vout1 && vout1.value > 0
          ) {
            result.push({
              txid: tx.txid,
              op_return: vout0.scriptpubkey,
              vout: 1,
              value: vout1.value,
              scriptPubKey: vout1.scriptpubkey,
            });
            if (result.length >= 5) break;
          }
        }
        setUtxos(result);
      } else {
        setUtxos([]);
      }
    } catch (err) {
      setUtxos([]);
    }
    setIsLoadingUtxos(false);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "amount" || name === "fee" || name === "total_price"
        ? Number(value)
        : value,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    console.log('【创建卖出挂单】参数：', {
      selectedUtxo,
      form,
      walletAddress
    });
    if (!selectedUtxo) {
      alert("请选择包含OP_RETURN的UTXO");
      return;
    }
    if (form.amount <= 0 || form.total_price <= 0) {
      alert("请填写完整且有效的挂单信息");
      return;
    }
    if (!selectedUtxo.op_return) {
      alert("所选UTXO没有OP_RETURN数据，无法挂单");
      return;
    }
    if (!(selectedUtxo as any).scriptPubKey) {
      alert("所选UTXO缺少scriptPubKey，无法挂单");
      return;
    }
    try {
      // 1. 计算总价 total_price = amount * 单价 + fee
      const total_price = form.amount * form.total_price + form.fee;
      // 2. 拆分 rune_id 为 blockNum 和 txNum
      const [blockNum, txNum] = String(form.rune_id).split(':').map(Number);
      // 3. 构建PSBT，total_price参数传总价
      const psbtParams = {
        utxo: selectedUtxo,
        blockNum,
        txNum,
        amount: form.amount,
        total_price, // 这里传总价
        fee: form.fee,
        change_ord_address: walletAddress, // 卖家地址
        receiver_ord_address: '', // 买家地址留空
        sellerAddress: walletAddress,
      };

      const psbtBase64 = createSellerPsbt(psbtParams);
      console.log('psbtParams:',psbtBase64);
      // 直接提交未签名PSBT到后端
      const res = await fetch('http://localhost:8000/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          psbt: psbtBase64,
          total_price, // 这里也传总价
          amount: form.amount,
          runeId: form.rune_id,
          sellerAddress: walletAddress,
        }),
      });
      if (res.ok) {
        const result = await res.json();
        console.log('【后端返回结果】', result);
        alert('挂单已提交后台！');
        // 验证返回的数据
        if (!result.order_id) {
          console.error('后端返回的order_id为空');
          alert('创建订单成功，但获取订单ID失败');
          return;
        }
        // 调用父组件的onSubmit回调，传递创建的订单信息
        const orderData = {
          id: result.order_id,
          order_type: 'sell' as const,
          rune_amount: parseInt(form.amount.toString()),
          price_btc: parseFloat(total_price.toString()),
          btc_address: walletAddress,
          status: 'open' as const,
          rune_id: form.rune_id,
          rune_name: ''
        };
        console.log('【传递给父组件的订单数据】', orderData);
        onSubmit(orderData);
      } else {
        const errorText = await res.text();
        console.error('【提交后台失败】', res.status, errorText);
        alert(`提交后台失败！状态码: ${res.status}`);
      }
    } catch (err) {
      console.error('生成或签名PSBT失败:', err);
      alert('生成或签名PSBT失败，请检查控制台日志。');
    }
    setForm({ rune_id: "", rune_total: 1000, total_price: 0, amount: 500, fee: 500, type: "sell" });
    setSelectedUtxo(null);
  }

  return (
    <Card className="w-full max-w-3xl bg-gradient-to-br from-blue-50 to-purple-100 shadow-xl border-0">
      <CardHeader className="flex flex-row items-center gap-2 pb-2">
        <BadgeDollarSign className="text-blue-500" size={22} />
        <CardTitle className="text-lg font-bold tracking-wide">创建卖出挂单</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-[120px_1fr] items-center gap-4">
              <label className="text-sm font-medium text-gray-700">选择UTXO</label>
              <div className="flex flex-row gap-2 items-center w-full">
                <select
                  className="h-11 pl-3 text-base border border-gray-300 rounded-lg focus:border-blue-400 focus:ring-blue-400 bg-white transition-colors min-w-0 w-full max-w-[500px]"
                  value={selectedUtxo ? `${selectedUtxo.txid}:${selectedUtxo.vout}` : ''}
                  onChange={e => {
                    const [txid, vout] = e.target.value.split(":");
                    const filteredUtxos = utxos.filter(u => String(u.vout) === vout && u.txid === txid);
                    const utxo = filteredUtxos[0];
                    if (utxo) {
                      setSelectedUtxo(utxo);
                      onUtxoSelect?.(utxo);
                    }
                  }}
                  disabled={!walletAddress || isLoadingUtxos || utxos.length === 0}
                  required
                >
                  <option value="">请选择包含OP_RETURN的UTXO</option>
                  {utxos.map(utxo => (
                    <option key={`${utxo.txid}:${utxo.vout}`} value={`${utxo.txid}:${utxo.vout}`}>
                      {utxo.txid.slice(0, 8)}...{utxo.txid.slice(-8)}:{utxo.vout} - {utxo.value} BTC
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1 px-2 py-1 text-xs whitespace-nowrap"
                  onClick={fetchUtxos}
                  disabled={!walletAddress || isLoadingUtxos}
                  style={{ minWidth: 70 }}
                >
                  <RefreshCw className={isLoadingUtxos ? "animate-spin" : ""} size={14} />
                  刷新UTXO
                </Button>
              </div>

              </div>
              {walletAddress && utxos.length === 0 && !isLoadingUtxos && (
                <div className="text-xs text-gray-500 mt-1">该地址没有包含OP_RETURN的UTXO</div>
              )}
            </div>
            <div className="flex flex-row gap-4 mb-4">
              <div className="flex flex-col flex-1">
                <label className="text-sm font-medium text-gray-700 mb-1">符文ID</label>
                <Input
                  name="rune_id"
                  value={form.rune_id}
                  onChange={handleChange}
                  placeholder="输入符文ID"
                  className="h-11 pl-3 text-base border-gray-300 focus:border-blue-400 focus:ring-blue-400"
                  required
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="text-sm font-medium text-gray-700 mb-1">符文总数</label>
                <Input
                  name="rune_total"
                  value={form.rune_total}
                  placeholder="符文总数"
                  className="flex-1 h-11 pl-3 text-base border-gray-300 focus:border-blue-400 focus:ring-blue-400 min-w-0"
                  required
                  onChange={handleChange}
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="text-sm font-medium text-gray-700 mb-1">价格（sats）</label>
                <Input
                  name="total_price"
                  type="number"
                  min={0}
                  value={form.total_price}
                  onChange={handleChange}
                  placeholder="输入总价"
                  className="h-11 pl-3 text-base border-gray-300 focus:border-blue-400 focus:ring-blue-400"
                  required
                />
              </div>
            </div>
            <div className="flex flex-row gap-4 mb-4">
              <div className="flex flex-col flex-1">
                <label className="text-sm font-medium text-gray-700 mb-1">卖出数量（枚）</label>
                <Input
                  name="amount"
                  type="number"
                  min={1}
                  value={form.amount}
                  onChange={handleChange}
                  placeholder="输入卖出数量"
                  className="h-11 pl-3 text-base border-gray-300 focus:border-blue-400 focus:ring-blue-400"
                  required
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="text-sm font-medium text-gray-700 mb-1">手续费（sats）</label>
                <Input
                  name="fee"
                  type="number"
                  min={1}
                  value={form.fee}
                  onChange={handleChange}
                  placeholder="输入手续费"
                  className="h-11 pl-3 text-base border-gray-300 focus:border-blue-400 focus:ring-blue-400"
                  required
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="text-sm font-medium text-gray-700 mb-1">单价（sats/枚）</label>
                <Input
                  name="total_price"
                  type="number"
                  value={price}
                  readOnly
                  placeholder="自动计算"
                  className="h-11 pl-3 text-base border-gray-300 focus:border-blue-400 focus:ring-blue-400"
                  required
                />
              </div>
            </div>
          <Button 
            type="submit" 
            className="w-full h-12 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold shadow-lg hover:from-blue-600 hover:to-purple-600 transition-all text-base rounded-lg"
          >
            创建卖出挂单
          </Button>
        </form>
      </CardContent>
    </Card>
  );
} 