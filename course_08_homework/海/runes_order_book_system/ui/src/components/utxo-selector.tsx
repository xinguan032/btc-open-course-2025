"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Coins, AlertCircle } from "lucide-react";

// 假设 Utxo 类型如下（如有更准确定义请替换）
interface Utxo {
  txid: string;
  vout: number;
  value: number;
  address?: string;
  op_return?: string;
}

export function UtxoSelector({ 
  isOpen, 
  onClose, 
  onSelect, 
  buyerAddress, 
  requiredAmount, 
  fee 
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (utxo: Utxo) => void;
  buyerAddress: string;
  requiredAmount: number;
  fee: number;
}) {
  const [utxos, setUtxos] = useState<Utxo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedUtxo, setSelectedUtxo] = useState<Utxo | null>(null);

  const totalRequired = requiredAmount + fee;

  // 加载UTXO
  const loadUtxos = async () => {
    if (!buyerAddress) return;
    
    setLoading(true);
    setError(null);
    try {
      const isTestnet = buyerAddress.startsWith('tb1') || buyerAddress.startsWith('bcrt1');
      const baseUrl = isTestnet ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
      const utxosUrl = `${baseUrl}/address/${buyerAddress}/utxo`;
      
      const response = await fetch(utxosUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch UTXOs: ${response.statusText}`);
      }
      
      const data: any[] = await response.json();
      // 过滤出金额足够的UTXO，并按金额排序
      const validUtxos: Utxo[] = data
        .filter((utxo) => utxo.value >= totalRequired)
        .sort((a, b) => b.value - a.value)
        .map((utxo) => ({
          txid: utxo.txid,
          vout: utxo.vout,
          value: utxo.value,
          address: utxo.address,
          op_return: utxo.op_return
        }));
      
      setUtxos(validUtxos);
      
      if (validUtxos.length === 0) {
        setError(`没有找到金额足够的UTXO。需要至少 ${totalRequired.toLocaleString()} 聪，当前最大UTXO金额为 ${Math.max(...data.map((u) => u.value)).toLocaleString()} 聪`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载UTXO失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUtxos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buyerAddress, totalRequired]);

  const handleSelect = () => {
    if (selectedUtxo) {
      onSelect(selectedUtxo);
      onClose();
    }
  };

  const formatValue = (value: number) => {
    return value.toLocaleString();
  };

  const formatBtc = (sats: number) => {
    return (sats / 100000000).toFixed(8);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <Card className="w-full max-w-4xl max-h-[80vh] bg-white shadow-xl">
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="flex items-center gap-2">
            <Coins className="text-blue-500" size={20} />
            选择支付UTXO
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            <X size={16} />
          </Button>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* 需求信息 */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="grid grid-cols-1 gap-4 text-sm">
              <div>
                <span className="text-gray-600">需要金额：</span>
                <span className="font-mono font-medium">{formatValue(requiredAmount)} 聪</span>
                <span className="text-gray-500 ml-2">({formatBtc(requiredAmount)} BTC)</span>
              </div>
            </div>
          </div>

          {/* 错误信息 */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-red-600">
                <AlertCircle size={16} />
                <span className="text-sm">{error}</span>
              </div>
            </div>
          )}

          {/* 加载状态 */}
          {loading && (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-2 text-gray-500">加载UTXO中...</p>
            </div>
          )}

          {/* UTXO列表 */}
          {!loading && !error && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-gray-700">
                可用UTXO ({utxos.length}个)
              </h3>
              <div className="max-h-96 overflow-y-auto space-y-2">
                {utxos.map((utxo) => {
                  const isSelected = selectedUtxo?.txid === utxo.txid && selectedUtxo?.vout === utxo.vout;
                  const change = utxo.value - totalRequired;
                  
                  return (
                    <div
                      key={`${utxo.txid}:${utxo.vout}`}
                      className={`p-4 border rounded-lg cursor-pointer transition-all ${
                        isSelected 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                      onClick={() => setSelectedUtxo(utxo)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-mono text-xs text-gray-500">
                              {utxo.txid.substring(0, 8)}...{utxo.txid.substring(utxo.txid.length - 6)}:{utxo.vout}
                            </span>
                            {isSelected && (
                              <Badge variant="default" className="text-xs">
                                已选择
                              </Badge>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">UTXO金额：</span>
                              <span className="font-mono font-medium">{formatValue(utxo.value)} 聪</span>
                            </div>
                            <div>
                              <span className="text-gray-600">支付金额：</span>
                              <span className="font-mono font-medium text-red-600">{formatValue(totalRequired)} 聪</span>
                            </div>
                            <div>
                              <span className="text-gray-600">找零：</span>
                              <span className="font-mono font-medium text-green-600">{formatValue(change)} 聪</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button 
              onClick={handleSelect}
              disabled={!selectedUtxo}
              className="bg-blue-500 hover:bg-blue-600"
            >
              确认选择
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 