"use client";
import { WalletConnectButton } from "@/components/wallet-connect-button";
import { OrderForm } from "@/components/order-form";
import { OrderList } from "@/components/order-list";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { BadgeDollarSign, FileText, Hash, Sparkles } from "lucide-react";
import { orderApi, Order } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { RuneMintForm } from "@/components/rune-mint-form";
import { TransactionList } from "@/components/transaction-list";
import { UtxoSelector } from "@/components/utxo-selector";
import * as bitcoin from 'bitcoinjs-lib';
import { transactionApi, Transaction } from "@/lib/api";

export default function Home() {
  const [address, setAddress] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"order" | "mint" | "trade">("order");

  // 铸造表单状态 - 移到RuneMintForm组件中
  
  // UTXO列表状态
  const [utxos, setUtxos] = useState<Array<{
    txid: string;
    vout: number;
    value: number;
    address: string;
  }>>([]);
  const [isLoadingUtxos, setIsLoadingUtxos] = useState(false);
  const [showUtxoDropdown, setShowUtxoDropdown] = useState(false);
  const [utxoError, setUtxoError] = useState<string | null>(null);
  const utxoDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedUtxo, setSelectedUtxo] = useState<any | null>(null);

  // 加载挂单列表
  const loadOrders = async () => {
    try {
      setLoading(true);
      const ordersData = await orderApi.getOrders();
      setOrders(ordersData);
    } catch (error) {
      console.error('加载挂单失败:', error);
      alert('加载挂单失败，请检查后端服务是否启动');
    } finally {
      setLoading(false);
    }
  };

  // 页面加载时获取挂单列表
  useEffect(() => {
    loadOrders();
  }, []);

  // 获取UTXO列表 - 铸造页面：查询金额大于1500聪的UTXO
  const loadUtxos = async () => {
    if (!address) return;
    
    console.log('开始获取UTXO，地址:', address);
    setIsLoadingUtxos(true);
    setUtxoError(null);
    try {
      // 检查地址类型（测试网络还是主网络）
      const isTestnet = address.startsWith('tb1') || address.startsWith('bcrt1');
      const baseUrl = isTestnet ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
      
      console.log('网络类型:', isTestnet ? '测试网络' : '主网络');
      
      // 直接调用Mempool API获取UTXO
      const response = await fetch(`${baseUrl}/address/${address}/utxo`);
      console.log('Mempool API响应状态:', response.status);
      
      if (response.ok) {
        const utxoData = await response.json();
        console.log('Mempool API返回', utxoData.length, '个原始UTXO');
        
        // 按区块高度（时间）降序排序，最新的排最前
        utxoData.sort((a: any, b: any) => (b.status?.block_height || 0) - (a.status?.block_height || 0));
        
        const utxos = [];
        for (const utxo of utxoData) {
          if (utxo.status?.confirmed) {
            const valueSats = utxo.value;
            // 铸造页面：只保留金额大于1500聪的UTXO
            if (valueSats <= 1500) continue;
            
            const utxoInfo = {
              txid: utxo.txid,
              vout: utxo.vout,
              value: valueSats / 100000000, // 转换为BTC
              address: address
            };
            utxos.push(utxoInfo);
            console.log(`添加金额>1500聪的UTXO: ${utxo.txid.slice(0, 16)}...${utxo.txid.slice(-8)} (vout:${utxo.vout}) - ${utxoInfo.value} BTC`);
            
            if (utxos.length >= 5) {
              console.log('已找到5条，提前返回');
              break;
            }
          }
        }
        
        console.log('返回', utxos.length, '个金额>1500聪的UTXO（最多5条）');
        setUtxos(utxos);
        if (utxos.length === 0) {
          setUtxoError("该地址没有金额大于1500聪的UTXO");
          console.log('地址没有金额大于1500聪的UTXO');
        } else {
          console.log(`找到 ${utxos.length} 个金额大于1500聪的UTXO`);
        }
      } else {
        console.error('Mempool API返回错误:', response.status);
        setUtxos([]);
        setUtxoError(`获取UTXO失败 (${response.status})`);
      }
    } catch (error) {
      console.error('获取UTXO网络错误:', error);
      setUtxos([]);
      setUtxoError("获取UTXO失败，请检查网络连接");
    } finally {
      setIsLoadingUtxos(false);
    }
  };

  // 移除自动刷新UTXO的useEffect，改为手动刷新

  // 点击外部关闭下拉列表
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (utxoDropdownRef.current && !utxoDropdownRef.current.contains(event.target as Node)) {
        setShowUtxoDropdown(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // 选择UTXO
  const handleUtxoSelect = (utxo: { txid: string; vout: number; value: number; address: string }) => {
    setSelectedUtxo(utxo);
  };

  function handleConnect(addr: string) {
    setAddress(addr);
  }

  function handleDisconnect() {
    setAddress(null);
  }

  // 修改 handleSubmit 签名，分别处理两种类型
  async function handleSubmit(orderData: Order | { type: string; amount: number; price: number; rune_id?: string; rune_name?: string }) {
    // 如果传入的是旧表单数据
    if ('type' in orderData) {
      if (!address) {
        alert("请先连接钱包");
        return;
      }
      try {
        setLoading(true);
        const apiOrderData = {
          order_type: orderData.type as 'buy' | 'sell',
          rune_amount: orderData.amount,
          price_btc: orderData.price,
          btc_address: address,
          rune_id: orderData.rune_id || '',
          rune_name: orderData.rune_name || undefined,
        };
        const newOrder = await orderApi.createOrder(apiOrderData);
        setOrders(prev => [newOrder, ...prev]);
      } catch (error) {
        console.error('创建挂单失败:', error);
        alert('创建挂单失败，请重试');
      } finally {
        setLoading(false);
      }
    } else {
      // 只允许添加 Order 类型
      setOrders(prev => [orderData, ...prev]);
    }
  }

  async function handleCancel(orderId: string) {
    try {
      setLoading(true);
      
      // 调用后端 API 删除挂单
      await orderApi.deleteOrder(orderId);
      
      // 更新本地状态
      setOrders(prev => prev.filter(order => order.id !== orderId));
      
      // 不再弹窗提示已取消
    } catch (error) {
      console.error('取消挂单失败:', error);
      alert('取消挂单失败，请重试');
    } finally {
      setLoading(false);
    }
  }

  const handleExecute = async (order: Order) => {
    if (!address) {
      alert("请先连接钱包");
      return;
    }
    
    // 计算需要的金额（订单总价，已包含手续费）
    const requiredAmount = order.price_btc;
    
    console.log('【准备买入】', {
      order,
      buyerAddress: address,
      requiredAmount,
      totalRequired: requiredAmount
    });
    
    // 设置当前买入订单并打开UTXO选择器
    setCurrentBuyOrder(order);
    setUtxoSelectorOpen(true);
  };
  
  // 获取买家UTXO的辅助函数
  async function fetchBuyerUtxos(buyerAddress: string) {
    try {
      const isTestnet = buyerAddress.startsWith('tb1') || buyerAddress.startsWith('bcrt1');
      const baseUrl = isTestnet ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
      
      const response = await fetch(`${baseUrl}/address/${buyerAddress}/utxo`);
      if (response.ok) {
        const utxoData = await response.json();
        return utxoData
          .filter((utxo: any) => utxo.status?.confirmed && utxo.value > 0)
          .map((utxo: any) => ({
            txid: utxo.txid,
            vout: utxo.vout,
            value: utxo.value / 100000000, // 转换为BTC
            address: buyerAddress,
            scriptPubKey: utxo.scriptpubkey,
          }))
          .slice(0, 10); // 限制数量
      }
      return [];
    } catch (error) {
      console.error('获取买家UTXO失败:', error);
      return [];
    }
  }

  // 铸造表单处理函数 - 移到RuneMintForm组件中
  async function handleMintSubmit(mintData: any) {
    try {
      // 调用后端API进行符文铸造（包含签名和广播）
      const response = await fetch('http://localhost:8000/mint', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(mintData),
      });

      if (response.ok) {
        const result = await response.json();
        alert(`🎉 Bitcoin Runes 符文铸造成功！\n\n符文ID: ${result.rune_id}\n交易ID: ${result.txid}\n接收地址: ${result.recipient_address}\n\n${result.message}`);
      } else {
        const error = await response.json();
        throw new Error(error.detail || '铸造失败');
      }
    } catch (error) {
      console.error("Runes铸造失败:", error);
      alert(`Bitcoin Runes 铸造失败: ${error instanceof Error ? error.message : '未知错误'}`);
      throw error;
    }
  }

  // handleCancelSigning function removed as per edit hint

  // 过滤UTXO：铸造页面显示所有金额大于1500聪的UTXO（最多5条）
  const filteredUtxos = utxos.slice(0, 5);

  const [selectedUtxoForBuy, setSelectedUtxoForBuy] = useState<any>(null);
  const [utxoSelectorOpen, setUtxoSelectorOpen] = useState(false);
  const [currentBuyOrder, setCurrentBuyOrder] = useState<Order | null>(null);

  const handleUtxoSelected = async (selectedUtxo: any) => {
    if (!currentBuyOrder || !address) return;
    
    try {
      setLoading(true);
      
      console.log('【UTXO已选择】', {
        selectedUtxo,
        order: currentBuyOrder,
        buyerAddress: address
      });
      
      // 执行买入交易
      const result = await fetch(`http://localhost:8000/orders/${currentBuyOrder.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyer_address: address,
          buyer_utxo: selectedUtxo,
        }),
      });
      
      if (result.ok) {
        const resultData = await result.json();
        console.log('【买入交易成功】', resultData);
        
        // 更新本地状态 - 移除已成交的订单
        setOrders(prev => prev.filter(o => o.id !== currentBuyOrder.id));
        
        alert(`买入交易成功！\n交易ID: ${resultData.txid || '待广播'}\n状态: ${resultData.status}`);
      } else {
        const error = await result.json();
        throw new Error(error.detail || '买入交易失败');
      }
    } catch (error) {
      console.error('执行买入交易失败:', error);
      alert(`执行买入交易失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setLoading(false);
      setCurrentBuyOrder(null);
      setSelectedUtxoForBuy(null);
    }
  };

  // 广播订单的回调
  const handleBroadcast = async (order: any) => {
    if (!order.final_psbt) {
      alert('没有最终签名的PSBT');
      return;
    }
    try {
      console.log('【广播用PSBT】', order.final_psbt);
      let psbt;
      if (/^[0-9a-fA-F]+$/.test(order.final_psbt)) {
        psbt = bitcoin.Psbt.fromHex(order.final_psbt, { network: bitcoin.networks.testnet });
      } else {
        psbt = bitcoin.Psbt.fromBase64(order.final_psbt, { network: bitcoin.networks.testnet });
      }
      const rawTxHex = psbt.extractTransaction().toHex();
      console.log('【要广播的rawTx】', rawTxHex);
      // 1. 广播到 mempool.space
      const res = await fetch('https://mempool.space/testnet/api/tx', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: rawTxHex,
      });
      const txid = await res.text();
      if (res.ok) {
        alert('广播成功！txid: ' + txid);
        // 广播成功后插入交易记录
        await fetch('http://localhost:8000/insert_transaction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            order_id: order.id,
            txid,
            final_psbt: order.final_psbt,
          }),
        });
        loadOrders();
      } else {
        alert('广播失败: ' + txid);
      }
    } catch (e) {
      alert('广播异常: ' + e);
    }
  };

  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    async function loadTransactions() {
      try {
        const txs = await transactionApi.list();
        setTransactions(txs);
      } catch (e) {
        setTransactions([]);
      }
    }
    loadTransactions();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900">
      {/* 顶部菜单区域 */}
      <header className="bg-white/10 backdrop-blur-md border-b border-white/20">
        <div className="flex justify-between items-center h-16 px-4">
          {/* 左侧品牌图标 */}
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg">
              <Hash className="text-white" size={18} />
            </div>
            <span className="text-white font-bold text-lg">Runes平台</span>
          </div>

          {/* 中间菜单按钮 */}
          <div className="flex space-x-4">
            <Button
              variant={activeTab === "order" ? "default" : "ghost"}
              onClick={() => setActiveTab("order")}
              className="flex items-center gap-2 text-white hover:bg-white/20"
            >
              <BadgeDollarSign size={18} />
              挂单
            </Button>
            <Button
              variant={activeTab === "trade" ? "default" : "ghost"}
              onClick={() => setActiveTab("trade")}
              className="flex items-center gap-2 text-white hover:bg-white/20"
            >
              <Sparkles size={18} />
              交易
            </Button>
            <Button
              variant={activeTab === "mint" ? "default" : "ghost"}
              onClick={() => setActiveTab("mint")}
              className="flex items-center gap-2 text-white hover:bg-white/20"
            >
              <FileText size={18} />
              铸造
            </Button>
          </div>
          
          {/* 右侧钱包连接 */}
          <WalletConnectButton onConnect={handleConnect} onDisconnect={handleDisconnect} />
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="px-4 sm:px-6 lg:px-8 py-8">
        {loading && (
          <div className="fixed top-0 left-0 w-full z-50">
            <div className="h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-500 animate-pulse" />
          </div>
        )}
        {activeTab === "order" ? (
          <div className="space-y-8">
            {/* 创建挂单表单和信息区域 */}
            <div className="flex gap-8">
              {/* 左侧：创建挂单表单 */}
              <div className="flex-1">
                <OrderForm onSubmit={handleSubmit} walletAddress={address} onUtxoSelect={handleUtxoSelect} />
              </div>
              
              {/* 右侧：信息区域 */}
              <div className="w-126">
                <Card className="bg-gradient-to-br from-white to-blue-50 shadow-xl border-0">
                  <CardContent className="space-y-4">
                    
                    {address && (
                      <div className="pt-4 border-t border-gray-200">
                        <h4 className="font-medium text-gray-900 mb-2">当前钱包</h4>
                        <p className="text-xs text-gray-600 break-all">{address}</p>
                      </div>
                    )}
                    
                                      {/* UTXO详细信息 */}
                  <div className="pt-4 border-t border-gray-200">
                    <h4 className="font-medium text-gray-900 mb-2">UTXO信息</h4>
                    {selectedUtxo ? (
                      <div className="text-xs text-gray-700 space-y-2">
                        <div>
                          <span className="font-semibold text-blue-700">交易ID：</span>
                          <p className="font-mono break-words mt-1">{selectedUtxo.txid}</p>
                        </div>
                        <div>
                          <span className="font-semibold text-blue-700">输出序号：</span>
                          <span className="font-mono">{selectedUtxo.vout}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-blue-700">金额：</span>
                          <span className="font-mono text-green-600">{selectedUtxo.value} BTC</span>
                        </div>
                        <div>
                          <span className="font-semibold text-blue-700">OP_RETURN：</span>
                          <p className="font-mono break-words mt-1">{selectedUtxo.op_return || '无'}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-gray-600 space-y-1">
                        <p>• 选择包含OP_RETURN的UTXO</p>
                        <p>• 确保UTXO有足够的余额</p>
                        <p>• 支持测试网络和主网络</p>
                      </div>
                    )}
                  </div>
                  </CardContent>
                </Card>
              </div>
            </div>
            
            {/* 订单列表 */}
            <OrderList 
              orders={orders.filter(order => order.order_type === "sell")} 
              currentAddress={address} 
              onCancel={handleCancel}
              onExecute={handleExecute}
              onlySell={true}
              showBuyButton={true}
              onOrderExecuted={loadOrders}
              onBroadcast={handleBroadcast}
              transactions={transactions} // 新增
            />
          </div>
        ) : activeTab === "mint" ? (
          <div className="flex flex-col items-center gap-8">
            <RuneMintForm
              address={address}
              onSubmit={handleMintSubmit}
              utxos={utxos}
              isLoadingUtxos={isLoadingUtxos}
              utxoError={utxoError}
              showUtxoDropdown={showUtxoDropdown}
              setShowUtxoDropdown={setShowUtxoDropdown}
              onRefreshUtxos={loadUtxos}
              utxoDropdownRef={utxoDropdownRef}
            />
          </div>
        ) : activeTab === "trade" ? (
          <div className="flex flex-col items-center gap-8">
            <TransactionList currentAddress={address} />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="text-center text-white/80">
              <Sparkles size={64} className="mx-auto mb-4 text-white/60" />
              <h2 className="text-2xl font-bold mb-2">选择功能</h2>
              <p className="text-lg">请从上方菜单选择要使用的功能</p>
            </div>
          </div>
        )}
      </main>
      
      {/* UTXO选择器 */}
      {currentBuyOrder && (
        <UtxoSelector
          isOpen={utxoSelectorOpen}
          onClose={() => {
            setUtxoSelectorOpen(false);
            setCurrentBuyOrder(null);
          }}
          onSelect={handleUtxoSelected}
          buyerAddress={address || ''}
          requiredAmount={currentBuyOrder.price_btc}
          fee={0}
        />
      )}
    </div>
  );
}
