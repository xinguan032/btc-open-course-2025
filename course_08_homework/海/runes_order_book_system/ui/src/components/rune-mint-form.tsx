"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BadgeDollarSign, Hash, Sparkles, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { validateRuneId } from "@/lib/utils";
import { generateRuneMintPushdata } from '@/lib/utils';

interface RuneMintFormProps {
  address: string | null;
  onSubmit: (mintData: any) => Promise<void>;
  utxos: Array<{
    txid: string;
    vout: number;
    value: number;
    address: string;
  }>;
  isLoadingUtxos: boolean;
  utxoError: string | null;
  showUtxoDropdown: boolean;
  setShowUtxoDropdown: (show: boolean) => void;
  onRefreshUtxos: () => void;
  utxoDropdownRef: React.RefObject<HTMLDivElement | null>;
}

export function RuneMintForm({
  address,
  onSubmit,
  utxos,
  isLoadingUtxos,
  utxoError,
  showUtxoDropdown,
  setShowUtxoDropdown,
  onRefreshUtxos,
  utxoDropdownRef
}: RuneMintFormProps) {
  const [mintForm, setMintForm] = useState({
    rune_id: "",
    amount: 1,
    recipient_address: "",
    utxo_txid: "",
    utxo_index: 0,
    input_amount: 0.00004000
  });
  const [isMinting, setIsMinting] = useState(false);

  const handleMintChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setMintForm((prev) => ({
      ...prev,
      [name]: name === "amount" || name === "utxo_index" || name === "input_amount" ? Number(value) : value,
    }));
  };

  // 处理UTXO选择
  const handleUtxoSelect = (txid: string, vout: number, value: number) => {
    setMintForm(prev => ({
      ...prev,
      utxo_txid: txid,
      utxo_index: vout,
      input_amount: value
    }));
    setShowUtxoDropdown(false);
  };

  const handleMintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!address) {
      alert("请先连接钱包");
      return;
    }

    if (!mintForm.rune_id || mintForm.amount <= 0) {
      alert("请填写完整的铸造信息");
      return;
    }

    // 验证符文ID格式
    if (!validateRuneId(mintForm.rune_id)) {
      alert("符文ID格式错误，请使用格式：blockHeight:txIndex");
      return;
    }

    setIsMinting(true);
    
    try {
      // 在前端生成pushdata
      let pushdata: string;
      try {
        pushdata = generateRuneMintPushdata(mintForm.rune_id, mintForm.amount);
      } catch (error) {
        console.error("生成pushdata失败:", error);
        alert("生成pushdata失败，请确保在浏览器环境中运行");
        return;
      }
      
      // 构建符文铸造数据
      const mintData = {
        rune_id: mintForm.rune_id,
        amount: mintForm.amount,
        recipient_address: mintForm.recipient_address || address,
        address: address,
        utxo_txid: mintForm.utxo_txid,
        utxo_index: mintForm.utxo_index,
        input_amount: mintForm.input_amount,
        pushdata: pushdata
      };

      await onSubmit(mintData);
      
      // 重置表单
      setMintForm({
        rune_id: "",
        amount: 1,
        recipient_address: "",
        utxo_txid: "",
        utxo_index: 0,
        input_amount: 0.00004000
      });
    } catch (error) {
      console.error("Runes铸造失败:", error);
      alert(`Bitcoin Runes 铸造失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setIsMinting(false);
    }
  };

  // 过滤UTXO：铸造页面显示所有金额大于1500聪的UTXO（最多5条）
  const filteredUtxos = utxos.slice(0, 5);

  return (
    <Card className="w-full max-w-4xl bg-gradient-to-br from-white to-blue-50 shadow-xl border-0">
      <CardHeader className="flex flex-row items-center gap-3 pb-4">
        <Sparkles className="text-purple-500" size={24} />
        <CardTitle className="text-xl font-bold tracking-wide">Runes铸造</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleMintSubmit} className="space-y-6">
          {/* 基本信息 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <Hash className="w-4 h-4" />
                符文ID *
              </label>
              <Input
                name="rune_id"
                type="text"
                value={mintForm.rune_id}
                onChange={handleMintChange}
                placeholder="例如: 2584333:39"
                className="h-12 border-gray-300 focus:border-purple-400 focus:ring-purple-400"
              />
              <p className="text-xs text-gray-500">格式: 2584333:39</p>
            </div>
          </div>

          {/* 接收地址 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <BadgeDollarSign className="w-4 h-4" />
              接收地址 (可选)
            </label>
                          <Input
                name="recipient_address"
                type="text"
                value={mintForm.recipient_address}
                onChange={handleMintChange}
                placeholder="留空则发送到当前钱包地址"
                className="h-12 border-gray-300 focus:border-purple-400 focus:ring-purple-400"
              />
            <p className="text-xs text-gray-500">铸造的符文将发送到此地址，留空则发送到当前钱包</p>
          </div>

          {/* UTXO信息 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-6 space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <Hash className="w-4 h-4" />
                UTXO交易ID
              </label>
              <div className="flex flex-row gap-2 items-center w-full">
                <div className="relative flex-1" ref={utxoDropdownRef}>
                  <Input
                    name="utxo_txid"
                    type="text"
                    value={mintForm.utxo_txid}
                    onChange={handleMintChange}
                    onFocus={() => setShowUtxoDropdown(true)}
                    placeholder="选择或输入UTXO交易ID"
                    className="h-12 border-gray-300 focus:border-purple-400 focus:ring-purple-400"
                  />
                  {address && showUtxoDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto z-10">
                      {isLoadingUtxos ? (
                        <div className="p-3 text-center text-gray-500">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-500 mx-auto"></div>
                          <p className="mt-1 text-xs">从比特币网络加载UTXO中...</p>
                        </div>
                      ) : utxoError ? (
                        <div className="p-3 text-center text-red-500 text-sm">
                          {utxoError}
                        </div>
                      ) : filteredUtxos.length > 0 ? (
                        <div className="py-2">
                          <div className="px-3 py-1 text-xs font-medium text-gray-500 border-b">
                            可用的UTXO ({filteredUtxos.length}个)
                          </div>
                          {filteredUtxos.map((utxo) => (
                                                                                     <button
                              key={`${utxo.txid}-${utxo.vout}`}
                              type="button"
                              onClick={() => handleUtxoSelect(utxo.txid, utxo.vout, utxo.value)}
                              className="w-full px-3 py-2 text-left hover:bg-gray-50 focus:bg-gray-50 focus:outline-none border-b border-gray-100 last:border-b-0"
                            >
                              <div className="text-sm font-medium text-gray-900 truncate">
                                {utxo.txid.substring(0, 16)}...{utxo.txid.substring(utxo.txid.length - 8)}
                              </div>
                              <div className="text-xs text-gray-500 flex justify-between">
                                <span>输出: {utxo.vout}</span>
                                <span className="font-medium text-green-600">
                                  {utxo.value.toFixed(8)} BTC
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 text-center text-gray-500 text-sm">
                          没有可用的UTXO
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1 px-2 py-1 text-xs whitespace-nowrap"
                  onClick={onRefreshUtxos}
                  disabled={!address || isLoadingUtxos}
                  style={{ minWidth: 70 }}
                >
                  <RefreshCw className={isLoadingUtxos ? "animate-spin" : ""} size={14} />
                  刷新UTXO
                </Button>
              </div>
              <p className="text-xs text-gray-500">用于铸造的UTXO交易ID</p>
            </div>

            <div className="md:col-span-3 space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <Hash className="w-4 h-4" />
                UTXO索引
              </label>
              <Input
                name="utxo_index"
                type="number"
                min={0}
                value={mintForm.utxo_index}
                onChange={handleMintChange}
                placeholder="0"
                className="h-12 border-gray-300 focus:border-purple-400 focus:ring-purple-400"
              />
              <p className="text-xs text-gray-500">UTXO输出索引</p>
            </div>

            <div className="md:col-span-3 space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <BadgeDollarSign className="w-4 h-4" />
                输入金额 (BTC)
              </label>
              <Input
                name="input_amount"
                type="number"
                min={0.00000546}
                step={0.00000001}
                value={mintForm.input_amount}
                onChange={handleMintChange}
                placeholder="0.00004000"
                className="h-12 border-gray-300 focus:border-purple-400 focus:ring-purple-400"
              />
              <p className="text-xs text-gray-500">UTXO的比特币金额</p>
            </div>
          </div>

          {/* 预览信息 */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <h3 className="font-medium text-gray-800">铸造预览</h3>
            <div className="grid grid-cols-2 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">符文ID:</span>
                <span className="ml-2 font-medium">{mintForm.rune_id || "未设置"}</span>
              </div>

              <div className="col-span-2">
                <span className="text-gray-600">接收地址:</span>
                <div className="mt-1 font-medium break-all">
                  {mintForm.recipient_address || address || "当前钱包"}
                </div>
              </div>
            </div>
          </div>

          {/* 提交按钮 */}
          <div className="flex gap-4 pt-4">
            <Button
              type="submit"
              disabled={isMinting}
              className="flex-1 h-12 bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white font-medium"
            >
              {isMinting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  构建交易中...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  构建铸造交易
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
} 