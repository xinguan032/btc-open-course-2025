import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState } from "react";
import { Order } from "@/lib/api";

interface OrderStatusProps {
  order: Order;
  currentAddress: string;
  onStatusUpdate: () => void;
}

export function OrderStatus({ order, currentAddress, onStatusUpdate }: OrderStatusProps) {
  const [isSigning, setIsSigning] = useState(false);

  // 判断当前用户是卖家还是买家
  const isSeller = order.btc_address === currentAddress;
  const isBuyer = order.buyer_address === currentAddress;

  // 获取当前状态
  const getStatusInfo = () => {
    switch (order.status) {
      case 'open':
        return {
          text: '订单开放',
          color: 'bg-green-100 text-green-800',
          description: '等待买家购买'
        };
      case 'pending_seller_signature':
        return {
          text: '等待卖家签名',
          color: 'bg-yellow-100 text-yellow-800',
          description: '买家已创建协作PSBT，等待卖家签名'
        };
      case 'pending_buyer_signature':
        return {
          text: '等待买家签名',
          color: 'bg-blue-100 text-blue-800',
          description: '卖家已签名，等待买家签名完成交易'
        };
      case 'completed':
        return {
          text: '交易完成',
          color: 'bg-green-100 text-green-800',
          description: '交易已成功完成'
        };
      default:
        return {
          text: '未知状态',
          color: 'bg-gray-100 text-gray-800',
          description: '状态未知'
        };
    }
  };

  const statusInfo = getStatusInfo();

  // 卖家签名
  const handleSellerSign = async () => {
    if (!order.collaborative_psbt) {
      alert('协作PSBT不存在');
      return;
    }
    setIsSigning(true);
    try {
      // 卖家直接对 collaborative_psbt 签名
      const signedPsbt = await window.unisat?.signPsbt(order.collaborative_psbt);
      // POST 卖家签名后的PSBT到后端
      const response = await fetch(`http://localhost:8000/orders/${order.id}/seller_signed_psbt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seller_signed_psbt: signedPsbt })
      });
      if (response.ok) {
        alert('卖家签名成功！等待买家签名');
        onStatusUpdate();
      } else {
        alert('更新订单状态失败');
      }
    } catch (error) {
      alert('签名失败: ' + error);
    } finally {
      setIsSigning(false);
    }
  };

  // 买家签名
  const handleBuyerSign = async () => {
    if (!order.seller_signed_psbt) {
      alert('卖家签名PSBT不存在');
      return;
    }
    setIsSigning(true);
    try {
      const signedPsbt = await window.unisat.signPsbt(order.seller_signed_psbt);
      // POST 最终PSBT到后端
      const response = await fetch(`http://localhost:8000/orders/${order.id}/final_psbt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          final_psbt: signedPsbt
        })
      });
      if (response.ok) {
        alert('买家签名成功！交易完成');
        setTimeout(() => {
          onStatusUpdate();
        }, 300); // 确保提示后刷新
      } else {
        alert('更新订单状态失败');
      }
    } catch (error) {
      alert('签名失败: ' + error);
    } finally {
      setIsSigning(false);
    }
  };

  return (
    <div className="relative">
      {/* 右上角关闭按钮 */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 z-10"
        onClick={onStatusUpdate}
        aria-label="关闭"
      >
        <span className="text-lg">×</span>
      </Button>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            订单状态
            <Badge className={statusInfo.color}>
              {statusInfo.text}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">{statusInfo.description}</p>
            {/* 卖家签名按钮，仅卖家可见 */}
            {order.status === 'pending_seller_signature' && (
              isSeller ? (
                <div className="p-4 bg-yellow-50 rounded-lg">
                  <h4 className="font-semibold text-yellow-800 mb-2">卖家操作</h4>
                  <Button 
                    onClick={handleSellerSign}
                    disabled={isSigning}
                    className="bg-yellow-500 hover:bg-yellow-600"
                  >
                    {isSigning ? '签名中...' : '卖家签名'}
                  </Button>
                </div>
              ) : (
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">
                    等待卖家签名，请稍后...
                  </p>
                </div>
              )
            )}
            {/* 买家签名按钮，仅买家可见 */}
            {order.status === 'pending_buyer_signature' && isBuyer && (
              <div className="p-4 bg-blue-50 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">买家操作</h4>
                <Button 
                  onClick={handleBuyerSign}
                  disabled={isSigning}
                  className="bg-blue-500 hover:bg-blue-600"
                >
                  {isSigning ? '签名中...' : '买家签名'}
                </Button>
              </div>
            )}
            {/* 只读提示：等待买家签名 */}
            {order.status === 'pending_buyer_signature' && !isBuyer && (
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  等待买家签名，请稍后...
                </p>
              </div>
            )}
            {/* 交易信息 */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500">卖家地址:</span>
                <p className="font-mono">{order.btc_address.length > 14 ? `${order.btc_address.slice(0, 6)}...${order.btc_address.slice(-4)}` : order.btc_address}</p>
              </div>
              {order.buyer_address && (
                <div>
                  <span className="text-gray-500">买家地址:</span>
                  <p className="font-mono">{order.buyer_address.length > 14 ? `${order.buyer_address.slice(0, 6)}...${order.buyer_address.slice(-4)}` : order.buyer_address}</p>
                </div>
              )}
              <div>
                <span className="text-gray-500">符文数量:</span>
                <p>{order.rune_amount} 枚</p>
              </div>
              <div>
                <span className="text-gray-500">总价:</span>
                <p>{order.price_btc} sats</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 