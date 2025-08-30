"use client";
import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, AlertCircle, CheckCircle } from "lucide-react";
import { Order } from "@/lib/api";
import { OrderStatus } from "./order-status";
import { createCollaborativePsbt } from '@/lib/psbt';

interface BuyOrderModalProps {
  order: Order;
  buyerAddress: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface Utxo {
  txid: string;
  vout: number;
  value: number;
  address: string;
  scriptPubKey: string;
}

export function BuyOrderModal({ order, buyerAddress, onClose, onSuccess }: BuyOrderModalProps) {
  const [utxos, setUtxos] = useState<Utxo[]>([]);
  const [selectedUtxo, setSelectedUtxo] = useState<Utxo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUtxos, setIsLoadingUtxos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [txid, setTxid] = useState<string | null>(null);
  const [showStatus, setShowStatus] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  // 新增：测试用买家签名按钮逻辑
  const [testPsbt, setTestPsbt] = useState<string | null>(null);
  const [testSignedPsbt, setTestSignedPsbt] = useState<string | null>(null);

  // 移除自动获取UTXO的逻辑，改为手动刷新

  const fetchBuyerUtxos = async () => {
    if (!buyerAddress) return;
    
    setIsLoadingUtxos(true);
    setError(null);
    
    try {
      console.log('【开始获取买家UTXO】', buyerAddress);
      
      // 检查地址类型（测试网络还是主网络）
      const isTestnet = buyerAddress.startsWith('tb1') || buyerAddress.startsWith('bcrt1');
      const baseUrl = isTestnet ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
      
      console.log('【网络类型】', isTestnet ? '测试网络' : '主网络');
      
      // 调用Mempool API获取UTXO
      const response = await fetch(`${baseUrl}/address/${buyerAddress}/utxo`);
      console.log('【Mempool API响应状态】', response.status);
      
      if (response.ok) {
        const utxoData = await response.json();
        console.log('【原始买家UTXO数据】', utxoData);
        console.log('【Mempool API返回】', utxoData.length, '个原始UTXO');
        
        // 过滤已确认的UTXO，并按区块高度（时间）降序排序
        const confirmedUtxos = utxoData
          .filter((utxo: any) => utxo.status?.confirmed)
          .sort((a: any, b: any) => (b.status?.block_height || 0) - (a.status?.block_height || 0));
        
        const utxos: Utxo[] = [];
        for (const utxo of confirmedUtxos) {
          const valueSats = utxo.value;
          
          const utxoInfo: Utxo = {
            txid: utxo.txid,
            vout: utxo.vout,
            value: valueSats, // 保持聪为单位
            address: buyerAddress,
            scriptPubKey: utxo.scriptpubkey // 关键：直接赋值，确保有内容
          };
          utxos.push(utxoInfo);
          
          console.log(`【添加UTXO】: ${utxo.txid.slice(0, 16)}...${utxo.txid.slice(-8)} (vout:${utxo.vout}) - ${valueSats} 聪`);
          
          // 限制显示数量，避免界面过于复杂
          if (utxos.length >= 10) {
            console.log('【已找到10条UTXO，提前返回】');
            break;
          }
        }
        
        console.log('【返回】', utxos.length, '个UTXO');
        setUtxos(utxos);
        
        if (utxos.length === 0) {
          setError("该地址没有可用的UTXO");
          console.log('【地址没有可用UTXO】');
        } else {
          console.log(`【找到】 ${utxos.length} 个UTXO`);
        }
      } else {
        console.error('【Mempool API返回错误】', response.status);
        setUtxos([]);
        setError(`获取UTXO失败 (${response.status})`);
      }
    } catch (error) {
      console.error('【获取UTXO网络错误】', error);
      setUtxos([]);
      setError("获取UTXO失败，请检查网络连接");
    } finally {
      setIsLoadingUtxos(false);
    }
  };

  const handleBuy = async () => {
    if (!selectedUtxo) {
      setError('请选择一个UTXO');
      return;
    }

    // 打印买家实际选择的UTXO信息
    console.log('【买家实际选择的UTXO】', selectedUtxo);

    if (!buyerAddress) {
      setError('请先连接钱包');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // 重新获取完整的订单信息（包含PSBT）
      const response = await fetch(`http://localhost:8000/orders/${order.id}`);
      if (!response.ok) {
        throw new Error('获取订单信息失败');
      }
      const fullOrder = await response.json();

      // 1. 买家生成协作PSBT（不签名，直接本地生成）
      const collaborativePsbt = createCollaborativePsbt({
        buyerUtxo: selectedUtxo,
        sellerPsbt: fullOrder.psbt,
        amount: fullOrder.rune_amount,
        total_price: fullOrder.price_btc,
        fee: 0,
        buyerAddress,
        sellerAddress: fullOrder.btc_address,
        rune_id: fullOrder.rune_id,
      });
      setTestPsbt(collaborativePsbt); // 存储协作PSBT用于测试

      // 2. 写入后端，状态设为pending_seller_signature
      const res = await fetch(`http://localhost:8000/orders/${order.id}/collaborative_psbt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collaborative_psbt: collaborativePsbt,
          buyer_address: buyerAddress
        })
      });
      if (!res.ok) {
        throw new Error('写入协作PSBT失败');
      }
      setSuccess(true);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 2000);
    } catch (error) {
      setError(error instanceof Error ? error.message : '买入失败');
    } finally {
      setIsLoading(false);
    }
  };

  const validUtxos = utxos.filter(utxo => utxo.value >= order.price_btc);

  // 补全scriptPubKey的辅助函数
  async function fetchScriptPubKey(txid: string, vout: number): Promise<string | null> {
    const isTestnet = true; // 你的环境
    const baseUrl = isTestnet ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
    const url = `${baseUrl}/tx/${txid}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const tx = await res.json();
    if (tx && tx.vout && tx.vout[vout] && tx.vout[vout].scriptpubkey) {
      return tx.vout[vout].scriptpubkey;
    }
    return null;
  }

  // 选择UTXO时补全scriptPubKey
  const handleSelectUtxo = async (utxo: Utxo) => {
    if (!utxo.scriptPubKey) {
      const scriptPubKey = await fetchScriptPubKey(utxo.txid, utxo.vout);
      utxo.scriptPubKey = scriptPubKey || '';
    }
    setSelectedUtxo(utxo);
  };

  async function handleTestBuyerSign() {
    if (!testPsbt) {
      alert('请先生成协作PSBT');
      return;
    }
    // 类型守卫，防止 window.unisat 为 undefined
    if (!window.unisat || !window.unisat.signPsbt) {
      alert('未检测到 Unisat 钱包或其 signPsbt 方法');
      return;
    }
    try {
      const signedPsbt = await window.unisat.signPsbt(testPsbt);
      setTestSignedPsbt(signedPsbt);
      alert('买家签名成功！\n' + signedPsbt.slice(0, 80) + '...');
    } catch (e) {
      alert('买家签名失败: ' + e);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <Card className="w-full max-w-2xl mx-4 bg-white shadow-xl">
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="text-xl font-bold text-green-600">
            买入符文订单
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            disabled={isLoading}
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* 订单信息 */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="font-semibold mb-2">订单信息</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">符文数量:</span>
                <span className="ml-2 font-medium">{order.rune_amount} 枚</span>
              </div>
              <div>
                <span className="text-gray-600">符文ID:</span>
                <span className="ml-2 font-mono">{order.rune_id}</span>
              </div>
              <div>
                <span className="text-gray-600">单价:</span>
                <span className="ml-2 font-medium">
                  {Math.ceil(order.price_btc / order.rune_amount)} sats/枚
                </span>
              </div>
              <div>
                <span className="text-gray-600">总价:</span>
                <span className="ml-2 font-medium text-red-600">
                  {order.price_btc} sats
                </span>
              </div>
            </div>
          </div>

          {/* 新增：测试用买家签名按钮 */}
          {testPsbt && (
            <div className="flex flex-col gap-2 mt-4">
              <Button
                variant="outline"
                onClick={handleTestBuyerSign}
              >买家签名（测试）</Button>
              {testSignedPsbt && (
                <div className="text-xs text-green-700 break-all mt-2">
                  <div>签名PSBT（前80位）：</div>
                  <div>{testSignedPsbt.slice(0, 80)}...</div>
                </div>
              )}
            </div>
          )}

          {/* UTXO选择 */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold">选择付款UTXO</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchBuyerUtxos}
                disabled={!buyerAddress || isLoadingUtxos}
                className="text-xs"
              >
                {isLoadingUtxos ? '加载中...' : '刷新UTXO'}
              </Button>
            </div>
            {isLoadingUtxos ? (
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 text-blue-800">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                  <span>正在获取UTXO...</span>
                </div>
                <p className="text-sm text-blue-700 mt-1">
                  正在从比特币网络获取您的UTXO列表
                </p>
              </div>
            ) : utxos.length === 0 ? (
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 text-blue-800">
                  <AlertCircle className="h-4 w-4" />
                  <span>请点击刷新按钮获取UTXO</span>
                </div>
                <p className="text-sm text-blue-700 mt-1">
                  点击上方的"刷新UTXO"按钮来获取您的钱包UTXO列表
                </p>
              </div>
            ) : validUtxos.length === 0 ? (
              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                <div className="flex items-center gap-2 text-yellow-800">
                  <AlertCircle className="h-4 w-4" />
                  <span>没有足够的UTXO</span>
                </div>
                <p className="text-sm text-yellow-700 mt-1">
                  需要至少 {order.price_btc} 聪，请确保钱包中有足够的余额
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {validUtxos.map((utxo, index) => (
                  <div
                    key={`${utxo.txid}-${utxo.vout}`}
                    className={`p-3 border rounded-lg cursor-pointer transition-all ${
                      selectedUtxo?.txid === utxo.txid && selectedUtxo?.vout === utxo.vout
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                    onClick={() => handleSelectUtxo(utxo)}
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex-1">
                        <div className="font-medium text-lg">
                          {utxo.value.toLocaleString()} sats
                        </div>
                        <div className="text-xs text-gray-500 font-mono break-all">
                          {utxo.txid}:{utxo.vout}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          ≈ {(utxo.value / 100000000).toFixed(8)} BTC
                        </div>
                      </div>
                      <div className="text-right ml-3">
                        {selectedUtxo?.txid === utxo.txid && selectedUtxo?.vout === utxo.vout && (
                          <CheckCircle className="h-5 w-5 text-green-500 mb-1" />
                        )}
                        <div className="text-xs text-gray-500">
                          剩余: {(utxo.value - order.price_btc).toLocaleString()} sats
                        </div>
                        <div className="text-xs text-gray-400">
                          ≈ {((utxo.value - order.price_btc) / 100000000).toFixed(8)} BTC
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 错误信息 */}
          {error && (
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <div className="flex items-center gap-2 text-red-800">
                <AlertCircle className="h-4 w-4" />
                <span className="font-medium">错误</span>
              </div>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          )}

          {/* 成功信息 */}
          {success && (
            <div className="bg-green-50 p-4 rounded-lg border border-green-200">
              <div className="flex items-center gap-2 text-green-800">
                <CheckCircle className="h-4 w-4" />
                <span className="font-medium">买入成功！</span>
              </div>
              <p className="text-sm text-green-700 mt-1">
                交易ID: {txid}
              </p>
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              取消
            </Button>
            <Button
              onClick={handleBuy}
              disabled={!selectedUtxo || !buyerAddress || isLoading || success}
              className="bg-green-600 hover:bg-green-700"
            >
              {isLoading ? '处理中...' : success ? '已完成' : '确认买入'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 订单状态显示 */}
      {showStatus && currentOrder && buyerAddress && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-2xl mx-4">
            <OrderStatus
              order={currentOrder}
              currentAddress={buyerAddress}
              onStatusUpdate={() => {
                setShowStatus(false);
                onSuccess();
                onClose();
              }}
            />
            <div className="mt-4 text-center">
              <Button
                variant="outline"
                onClick={() => setShowStatus(false)}
                className="bg-white"
              >
                关闭
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 