const API_BASE_URL = 'http://localhost:8000';

export interface OrderFormValues {
  rune_id: string;
  rune_name?: string;
  amount: number;
  price: number;
  type: "buy" | "sell";
}

export interface Order {
  id: string;
  order_type: "buy" | "sell";
  rune_amount: number;
  price_btc: number;
  btc_address: string;
  status: "open" | "filled" | "cancelled";
  rune_id: string;
  rune_name?: string;
  psbt?: string; // 卖家PSBT数据
  buyer_address?: string;
  collaborative_psbt?: string;
  seller_signed_psbt?: string;
  final_psbt?: string;
}

export interface OrderCreate {
  order_type: "buy" | "sell";
  rune_amount: number;
  price_btc: number;
  btc_address: string;
  rune_id: string;
  rune_name?: string;
}

export interface OrderUpdate {
  rune_amount?: number;
  price_btc?: number;
  status?: "open" | "filled" | "cancelled";
}

export interface Utxo {
  txid: string;
  vout: number;
  value: number;
  address: string;
  op_return?: string | null;
}

// API 错误处理
class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

// 通用请求函数
async function apiRequest<T>(
  endpoint: string, 
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new ApiError(response.status, errorText);
  }

  return response.json();
}

// 订单相关 API
export const orderApi = {
  // 创建挂单
  async createOrder(orderData: OrderCreate): Promise<Order> {
    return apiRequest<Order>('/orders/', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  },

  // 获取挂单列表
  async getOrders(params?: {
    address?: string;
    order_type?: string;
    status?: string;
  }): Promise<Order[]> {
    const searchParams = new URLSearchParams();
    if (params?.address) searchParams.append('address', params.address);
    if (params?.order_type) searchParams.append('order_type', params.order_type);
    if (params?.status) searchParams.append('status', params.status);

    const queryString = searchParams.toString();
    const endpoint = queryString ? `/orders/?${queryString}` : '/orders/';
    
    return apiRequest<Order[]>(endpoint);
  },

  // 获取单个挂单
  async getOrder(orderId: string): Promise<Order> {
    return apiRequest<Order>(`/orders/${orderId}`);
  },

  // 更新挂单
  async updateOrder(orderId: string, updateData: OrderUpdate): Promise<Order> {
    return apiRequest<Order>(`/orders/${orderId}`, {
      method: 'PUT',
      body: JSON.stringify(updateData),
    });
  },

  // 删除挂单
  async deleteOrder(orderId: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/orders/${orderId}`, {
      method: 'DELETE',
    });
  },

  // 执行挂单交易
  async executeOrder(orderId: string, buyerAddress: string): Promise<{
    message: string;
    order_id: string;
    buyer_address: string;
    seller_address: string;
    rune_amount: number;
    price_btc: number;
  }> {
    return apiRequest(`/orders/${orderId}/execute?buyer_address=${buyerAddress}`, {
      method: 'POST',
    });
  },
};

export const utxoApi = {
  async getUtxos(address: string): Promise<Utxo[]> {
    return apiRequest<Utxo[]>(`/utxos/${address}`);
  },
};

// 健康检查
export const healthApi = {
  async checkHealth(): Promise<{ status: string; service: string }> {
    return apiRequest<{ status: string; service: string }>('/health');
  },
}; 

// 交易记录接口
export interface Transaction {
  id: string;
  order_id: string;
  buyer_address: string;
  seller_address: string;
  rune_amount: number;
  price_btc: number;
  rune_id: string;
  txid?: string;
  status: string;
  created_at: string;
  completed_at?: string;
}

// 交易记录API
export const transactionApi = {
  // 获取交易记录列表
  list: async (params?: {
    buyer_address?: string;
    seller_address?: string;
    status?: string;
  }): Promise<Transaction[]> => {
    const searchParams = new URLSearchParams();
    if (params?.buyer_address) searchParams.append('buyer_address', params.buyer_address);
    if (params?.seller_address) searchParams.append('seller_address', params.seller_address);
    if (params?.status) searchParams.append('status', params.status);
    
    const response = await fetch(`${API_BASE_URL}/transactions/?${searchParams.toString()}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch transactions: ${response.statusText}`);
    }
    return response.json();
  },

  // 获取单个交易记录详情
  get: async (transactionId: string): Promise<Transaction> => {
    const response = await fetch(`${API_BASE_URL}/transactions/${transactionId}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch transaction: ${response.statusText}`);
    }
    return response.json();
  }
}; 