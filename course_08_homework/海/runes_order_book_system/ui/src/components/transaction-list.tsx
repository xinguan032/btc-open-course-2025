"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Transaction, transactionApi } from "@/lib/api";
import { ShoppingCart, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { OrderStatus } from "./order-status";

interface TransactionListProps {
  currentAddress?: string | null;
}

export function TransactionList({ currentAddress }: TransactionListProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  // 加载交易记录
  const loadTransactions = async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (currentAddress) {
        // 显示所有相关交易（作为买方或卖方）
        const buyerTransactions = await transactionApi.list({ 
          buyer_address: currentAddress,
          ...(filterStatus !== "all" && { status: filterStatus })
        });
        const sellerTransactions = await transactionApi.list({ 
          seller_address: currentAddress,
          ...(filterStatus !== "all" && { status: filterStatus })
        });
        setTransactions([...buyerTransactions, ...sellerTransactions].sort((a, b) => 
          parseInt(b.created_at) - parseInt(a.created_at)
        ));
        return;
      }
      
      // 没有指定地址时，只按状态筛选
      const params: Record<string, string> = {};
      if (filterStatus !== "all") {
        params.status = filterStatus;
      }
      
      const data = await transactionApi.list(params);
      setTransactions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载交易记录失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAddress, filterStatus]);

  // 获取状态图标和颜色
  const getStatusInfo = (status: string) => {
    switch (status) {
      case "pending_seller_signature":
        return { icon: Clock, color: "bg-yellow-100 text-yellow-800", text: "等待卖家签名" };
      case "pending_buyer_signature":
        return { icon: Clock, color: "bg-blue-100 text-blue-800", text: "等待买家签名" };
      case "completed":
        return { icon: CheckCircle, color: "bg-green-100 text-green-800", text: "已完成" };
      case "failed":
        return { icon: XCircle, color: "bg-red-100 text-red-800", text: "失败" };
      default:
        return { icon: AlertCircle, color: "bg-gray-100 text-gray-800", text: status };
    }
  };

  // 格式化时间
  const formatTime = (timestamp: string) => {
    const date = new Date(parseInt(timestamp) * 1000);
    return date.toLocaleString("zh-CN");
  };

  // 计算单位价格
  const getUnitPrice = (totalPrice: number, amount: number) => {
    const unitPrice = Math.floor(totalPrice / amount);
    return unitPrice.toLocaleString();
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
        <p className="mt-2 text-gray-500">加载交易记录中...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500 mb-2" />
        <p className="text-red-500">{error}</p>
        <Button onClick={loadTransactions} className="mt-2">重试</Button>
      </div>
    );
  }

  return (
    <Card className="w-full bg-gradient-to-br from-white to-green-50 shadow-xl border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="text-green-500" size={22} />
          交易记录
        </CardTitle>
        
        {/* 筛选器 */}
        <div className="flex gap-2 mt-4">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1 border border-gray-300 rounded-md text-sm"
          >
            <option value="all">全部状态</option>
            <option value="pending_seller_signature">等待卖家签名</option>
            <option value="pending_buyer_signature">等待买家签名</option>
            <option value="completed">已完成</option>
            <option value="failed">失败</option>
          </select>
        </div>
      </CardHeader>
      
      <CardContent>
        {transactions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <ShoppingCart size={48} className="mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium mb-2">暂无交易记录</h3>
            <p className="text-sm">您还没有任何交易记录</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left p-3 font-medium text-gray-600">交易ID</th>
                  <th className="text-left p-3 font-medium text-gray-600">角色</th>
                  <th className="text-left p-3 font-medium text-gray-600">买方地址</th>
                  <th className="text-left p-3 font-medium text-gray-600">卖方地址</th>
                  <th className="text-left p-3 font-medium text-gray-600">符文ID</th>
                  <th className="text-left p-3 font-medium text-gray-600">数量</th>
                  <th className="text-left p-3 font-medium text-gray-600">总价(聪)</th>
                  <th className="text-left p-3 font-medium text-gray-600">单价(聪)</th>
                  <th className="text-left p-3 font-medium text-gray-600">状态</th>
                  <th className="text-left p-3 font-medium text-gray-600">时间</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const isBuyer = tx.buyer_address === currentAddress;
                  const isSeller = tx.seller_address === currentAddress;
                  const statusInfo = getStatusInfo(tx.status);
                  const StatusIcon = statusInfo.icon;
                  
                  return (
                    <React.Fragment key={tx.id}>
                      <tr className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="p-3">
                          <div className="text-sm">
                            <div className="font-mono text-xs text-gray-500">
                              {tx.id.substring(0, 8)}...
                            </div>
                            {tx.txid && (
                              <div className="font-mono text-xs text-blue-500">
                                TX: {tx.txid.substring(0, 8)}...
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge variant={isBuyer ? "default" : "secondary"}>
                            {isBuyer ? "买方" : "卖方"}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <div 
                            className="font-mono text-xs text-gray-600 cursor-help"
                            title={tx.buyer_address}
                          >
                            {tx.buyer_address.substring(0, 8)}...{tx.buyer_address.substring(tx.buyer_address.length - 6)}
                          </div>
                        </td>
                        <td className="p-3">
                          <div 
                            className="font-mono text-xs text-gray-600 cursor-help"
                            title={tx.seller_address}
                          >
                            {tx.seller_address.substring(0, 8)}...{tx.seller_address.substring(tx.seller_address.length - 6)}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="font-mono text-sm">{tx.rune_id}</span>
                        </td>
                        <td className="p-3">
                          <span className="text-sm">{tx.rune_amount.toLocaleString()}</span>
                        </td>
                        <td className="p-3">
                          <span className="text-sm font-mono">{Math.floor(tx.price_btc).toLocaleString()}</span>
                        </td>
                        <td className="p-3">
                          <span className="text-sm font-mono">{getUnitPrice(tx.price_btc, tx.rune_amount)}</span>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <Badge className={statusInfo.color}>
                              <StatusIcon size={12} className="mr-1" />
                              {statusInfo.text}
                            </Badge>
                            {/* 如果是协作式签名状态，显示展开按钮 */}
                            {(tx.status === 'pending_seller_signature' || tx.status === 'pending_buyer_signature') && 
                             (isBuyer || isSeller) && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setExpandedOrder(expandedOrder === tx.id ? null : tx.id)}
                                className="text-xs px-2 py-1"
                              >
                                {expandedOrder === tx.id ? '收起' : '签名'}
                              </Button>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="text-xs text-gray-500">
                            {formatTime(tx.created_at)}
                          </div>
                        </td>
                      </tr>
                      {/* 展开的签名状态 */}
                      {expandedOrder === tx.id && (isBuyer || isSeller) && 
                       (tx.status === 'pending_seller_signature' || tx.status === 'pending_buyer_signature') && (
                        <tr>
                          <td colSpan={10} className="p-4 bg-gray-50">
                            <OrderStatus
                              order={tx}
                              currentAddress={currentAddress || ""}
                              onStatusUpdate={loadTransactions}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
} 