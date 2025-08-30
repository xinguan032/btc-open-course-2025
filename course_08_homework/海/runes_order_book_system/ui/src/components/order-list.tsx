import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, List } from "lucide-react";
import { useState, useMemo } from "react";
import { Order } from "@/lib/api";
import { BuyOrderModal } from "./buy-order-modal";
import { OrderStatus } from "./order-status";
import { Transaction } from "@/lib/api";

interface OrderWithName extends Order {
  name?: string;
}

interface OrderListProps {
  orders: OrderWithName[];
  currentAddress?: string | null;
  onCancel: (id: string) => void;
  onlySell?: boolean; // 是否只显示卖出挂单
  hideAddressDropdown?: boolean; // 是否隐藏挂单地址下拉框
  showBuyButton?: boolean; // 是否显示买入按钮（在挂单页面）
  onOrderExecuted?: () => void; // 订单执行成功后的回调
  onBroadcast?: (order: Order) => void; // 广播订单的回调
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
}

export function OrderList({ orders, currentAddress, onCancel, onlySell = true, hideAddressDropdown = false, showBuyButton = false, onOrderExecuted, onBroadcast, transactions }: OrderListProps & { transactions: Transaction[] }) {
  const [filterAddress, setFilterAddress] = useState<string>("all");
  const [filterAmount, setFilterAmount] = useState<string>("all");
  const [confirmOrderId, setConfirmOrderId] = useState<string | null>(null);
  const [buyOrder, setBuyOrder] = useState<Order | null>(null);
  const [orderStatusOrder, setOrderStatusOrder] = useState<Order | null>(null);
  const [broadcastingOrderId, setBroadcastingOrderId] = useState<string | null>(null);
  // 生成已广播订单ID集合
  const broadcastedOrderIds = new Set(transactions.filter(tx => !!tx.txid).map(tx => tx.order_id));

  // 广播回调包装，广播成功后禁用按钮
  const handleBroadcast = async (order: OrderWithName) => {
    setBroadcastingOrderId(order.id);
    try {
      await onBroadcast?.(order);
      // setBroadcastedOrderIds(prev => new Set(prev).add(order.id)); // 移除此行，改为使用 transactions 中的广播订单
    } finally {
      setBroadcastingOrderId(null);
    }
  };

  // 获取所有不同的地址
  const allAddresses = useMemo(() => {
    const addresses = [...new Set(orders.map(order => order.btc_address))];
    return addresses;
  }, [orders]);

  // 根据 onlySell 控制过滤逻辑
  const filteredOrders = useMemo(() => {
    let filtered = onlySell ? orders.filter(order => order.order_type === "sell") : orders;
    // 地址筛选
    if (filterAddress !== "all") {
      filtered = filtered.filter(order => order.btc_address === filterAddress);
    }
    // 数量筛选
    if (filterAmount !== "all") {
      filtered = filtered.filter(order => order.rune_amount === parseInt(filterAmount));
    }
    return filtered;
  }, [orders, filterAddress, filterAmount, onlySell]);

  return (
    <>
      {/* 撤单确认弹窗 */}
      {confirmOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl p-6 min-w-[300px] text-center">
            <div className="text-lg font-semibold mb-4">确定要撤销该挂单吗？</div>
            <div className="flex justify-center gap-6 mt-2">
              <button
                className="px-6 py-2 rounded bg-red-500 text-white font-bold hover:bg-red-600"
                onClick={() => {
                  onCancel(confirmOrderId);
                  setConfirmOrderId(null);
                }}
              >确认撤销</button>
              <button
                className="px-6 py-2 rounded bg-gray-200 text-gray-700 font-bold hover:bg-gray-300"
                onClick={() => setConfirmOrderId(null)}
              >取消</button>
            </div>
          </div>
        </div>
      )}
      {/* 原表格内容 */}
      <Card className="w-full bg-gradient-to-br from-blue-50 to-purple-100 shadow-xl border-0">
        <CardHeader className="flex flex-row items-center gap-2 pb-4">
          <List className="text-blue-500" size={22} />
          <CardTitle className="text-lg font-bold tracking-wide">
            {onlySell ? (showBuyButton ? "卖出挂单列表" : "卖出挂单记录") : "交易记录"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full rounded bg-white/80">
              <thead>
                <tr className="bg-gradient-to-r from-blue-100 to-purple-100 text-left">
                  <th className="p-2 font-semibold w-1/6">
                    <span>数量</span>
                  </th>
                  <th className="p-3 font-semibold w-1/6">Runes</th>
                  <th className="p-3 font-semibold w-1/6">单价</th>
                  <th className="p-3 font-semibold w-1/6">
                    <div className="flex flex-col gap-2">
                      <span>挂单地址</span>
                      {!hideAddressDropdown && allAddresses.length > 1 && (
                        <select
                          value={filterAddress}
                          onChange={(e) => setFilterAddress(e.target.value)}
                          className="border rounded px-2 py-1 text-xs bg-white/80 w-24"
                        >
                          <option value="all">全部</option>
                          {allAddresses.map((address) => (
                            <option key={address} value={address}>
                              {address.slice(0, 6)}...{address.slice(-4)}
                              {address === currentAddress ? " (当前)" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </th>
                  <th className="p-3 font-semibold w-1/6">操作</th>
                  <th className="p-3 font-semibold w-1/6">状态</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center p-8 text-gray-400 text-lg">
                      {filterAddress === "all" && filterAmount === "all" 
                        ? (showBuyButton ? "暂无卖出挂单" : "暂无卖出挂单记录")
                        : "没有符合条件的卖出挂单"}
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order, idx) => (
                    <tr key={order.id} className={"border-t transition hover:bg-blue-50/60 " + (idx % 2 === 0 ? "bg-white" : "bg-blue-50/30") }>
                      <td className="p-3 w-1/6">{order.rune_amount} <span className="text-xs text-gray-400">枚</span></td>
                      <td className="p-3 w-1/6 font-mono text-sm">
                        {order.rune_id || "-"}
                      </td>
                      <td className="p-3 w-1/6">{Math.ceil(order.price_btc / order.rune_amount)} <span className="text-xs text-gray-400">sats/枚</span></td>
                      <td className="p-3 w-1/6 text-xs text-gray-500 flex items-center gap-1">
                        <span className={order.btc_address === currentAddress ? "text-blue-600 font-semibold" : ""}>
                          {order.btc_address.slice(0, 6)}...{order.btc_address.slice(-4)}
                        </span>
                        <Button type="button" size="icon" variant="ghost" onClick={() => copyToClipboard(order.btc_address)} title="复制地址">
                          <Copy className="w-4 h-4" />
                        </Button>
                      </td>
                      <td className="p-3 w-1/6 text-xs">
                        {order.status === 'open' && <span className="text-green-600">开放</span>}
                        {order.status === 'pending_seller_signature' && <span className="text-yellow-600">待卖家签名</span>}
                        {order.status === 'pending_buyer_signature' && <span className="text-blue-600">待买家签名</span>}
                        {order.status === 'completed' && <span className="text-gray-600">已完成</span>}
                        {order.status === 'cancelled' && <span className="text-gray-400">已取消</span>}
                      </td>
                      <td className="p-3 w-1/6">
                        {/* 操作按钮区，根据订单状态和用户身份动态渲染 */}
                        {order.status === 'open' && order.btc_address === currentAddress && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs px-3 py-1 border-red-500 text-red-600 hover:bg-red-50 hover:border-red-600 transition-all"
                            onClick={() => setConfirmOrderId(order.id)}
                          >撤单</Button>
                        )}
                        {order.status === 'open' && order.btc_address !== currentAddress && showBuyButton && (
                          <Button
                            variant="default"
                            size="sm"
                            className="text-xs px-3 py-1 bg-green-500 text-white hover:bg-green-600 transition-all"
                            onClick={() => setBuyOrder(order)}
                          >买入</Button>
                        )}
                        {order.status === 'pending_seller_signature' && order.btc_address === currentAddress && (
                          <Button
                            variant="default"
                            size="sm"
                            className="text-xs px-3 py-1 bg-yellow-500 text-white hover:bg-yellow-600 transition-all"
                            onClick={() => setOrderStatusOrder(order)}
                          >卖家签名</Button>
                        )}
                        {order.status === 'pending_seller_signature' && order.btc_address !== currentAddress && (
                          <span className="text-xs text-gray-400">等待卖家签名</span>
                        )}
                        {order.status === 'pending_buyer_signature' && order.buyer_address === currentAddress && (
                          <Button
                            variant="default"
                            size="sm"
                            className="text-xs px-3 py-1 bg-blue-500 text-white hover:bg-blue-600 transition-all"
                            onClick={() => setOrderStatusOrder(order)}
                          >买家签名</Button>
                        )}
                        {order.status === 'pending_buyer_signature' && order.buyer_address !== currentAddress && (
                          <span className="text-xs text-gray-400">等待买家签名</span>
                        )}
                        {order.status === 'completed' && (
                          <>
                            <span className="text-green-600 text-xs">已完成</span>
                            <Button
                              variant="outline"
                              size="sm"
                              className="ml-2 text-xs px-3 py-1 border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 transition-all"
                              onClick={() => handleBroadcast(order)}
                              disabled={broadcastingOrderId === order.id || broadcastedOrderIds.has(order.id)}
                            >广播</Button>
                          </>
                        )}
                        {order.status === 'cancelled' && (
                          <span className="text-gray-400 text-xs">已取消</span>
                        )}
                        {/* 通用操作：复制ID、详情 */}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      
      {/* 买入订单模态框 */}
      {buyOrder && (
        <BuyOrderModal
          order={buyOrder}
          buyerAddress={currentAddress || null}
          onClose={() => setBuyOrder(null)}
          onSuccess={() => {
            setBuyOrder(null);
            onOrderExecuted?.(); // 买入成功后自动刷新订单列表
          }}
        />
      )}
      {/* 订单状态模态框（卖家签名/买家签名/详情） */}
      {orderStatusOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-xl mx-auto">
            <OrderStatus
              order={orderStatusOrder}
              currentAddress={currentAddress || ''}
              onStatusUpdate={() => {
                setOrderStatusOrder(null);
                onOrderExecuted?.();
              }}
            />
            <Button
              className="absolute top-4 right-4 z-10"
              variant="ghost"
              size="icon"
              onClick={() => setOrderStatusOrder(null)}
            >
              <span className="text-lg">×</span>
            </Button>
          </div>
        </div>
      )}
    </>
  );
} 